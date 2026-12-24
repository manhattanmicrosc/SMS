import * as shared from '../app.ts';
import type { AuthRequest } from '../app.ts';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

const { app, pool, generateId, requireAuth, requireRole, appendAudit, buildStudentAttendanceSummary, recomputeDueStatus } = shared;

app.get('/api/attendance/sheet', requireAuth, requireRole('teacher','faculty','admin','super_admin'), async (req: AuthRequest,res) => {
  const courseId=String(req.query.course_id||'');
  const date=String(req.query.date||new Date().toISOString().slice(0,10));
  if(!courseId){res.status(400).json({error:'course_id is required.'});return;}
  try{
    const [courses]=await pool.execute<RowDataPacket[]>('SELECT * FROM courses WHERE id=?',[courseId]);
    const course=courses[0];
    if(!course){res.status(404).json({error:'Course not found.'});return;}
    if(req.user!.role==='teacher'&&course.teacher_id!==req.user!.id){res.status(403).json({error:'You are not assigned to this course.'});return;}
    const [students]=await pool.execute<RowDataPacket[]>(
      `SELECT u.id AS student_id,u.full_name,u.full_name_ur,u.roll_number,u.class_name,u.section,
              a.status,a.remarks,a.id AS attendance_id
       FROM enrollments e JOIN users u ON u.id=e.student_id
       LEFT JOIN attendance a ON a.course_id=e.course_id AND a.student_id=e.student_id AND a.attendance_date=?
       WHERE e.course_id=? ORDER BY u.roll_number`,
      [date,courseId]
    );
    const roster=[];
    for(const s of students){
      const summary=await buildStudentAttendanceSummary(String(s.student_id),courseId);
      roster.push({student_id:s.student_id,full_name:s.full_name,full_name_ur:s.full_name_ur,roll_number:s.roll_number,class_name:s.class_name,section:s.section,status:s.status||'present',remarks:s.remarks||'',already_marked:Boolean(s.attendance_id),summary});
    }
    res.json({course,date,roster});
  }catch(error){console.error('Attendance sheet error:',error);res.status(500).json({error:'Unable to load attendance sheet.'});}
});

app.post('/api/attendance/bulk', requireAuth, requireRole('teacher','faculty','admin','super_admin'), async (req:AuthRequest,res) => {
  const courseId=String(req.body?.course_id||'');
  const date=String(req.body?.date||new Date().toISOString().slice(0,10));
  const records=Array.isArray(req.body?.records)?req.body.records:[];
  if(!courseId||!/^\d{4}-\d{2}-\d{2}$/.test(date)||records.length===0){res.status(400).json({error:'Valid course_id, date (YYYY-MM-DD), and records array are required.'});return;}
  const connection=await pool.getConnection();
  try{
    await connection.beginTransaction();
    const [courses]=await connection.execute<RowDataPacket[]>('SELECT id,code,teacher_id FROM courses WHERE id=? FOR UPDATE',[courseId]);
    const course=courses[0];
    if(!course){await connection.rollback();res.status(404).json({error:'Course not found.'});return;}
    if(req.user!.role==='teacher'&&course.teacher_id!==req.user!.id){await connection.rollback();res.status(403).json({error:'You are not assigned to this course.'});return;}
    let savedCount=0;
    for(const r of records){
      const studentId=String(r?.student_id||'');
      const status=String(r?.status||'present');
      const remarks=String(r?.remarks||'').slice(0,200);
      if(!studentId||!['present','absent','late'].includes(status))continue;
      const [enrolled]=await connection.execute<RowDataPacket[]>('SELECT id FROM enrollments WHERE course_id=? AND student_id=? LIMIT 1',[courseId,studentId]);
      if(!enrolled.length)continue;
      await connection.execute(
'INSERT INTO attendance (id,course_id,student_id,attendance_date,status,remarks,marked_by,marked_at) VALUES (?,?,?,?,?,?,?,CURRENT_TIMESTAMP)ON CONFLICT(course_id, student_id, attendance_date) DO UPDATE SET status=excluded.status,remarks=excluded.remarks,marked_by=excluded.marked_by, marked_at=CURRENT_TIMESTAMP',
        [generateId('att'),courseId,studentId,date,status,remarks,req.user!.id]
      );
      savedCount++;
    }
    await connection.execute('INSERT INTO audit_logs (id,actor_id,actor_email,actor_role,action,target_summary) VALUES (?,?,?,?,?,?)',
      [generateId('aud'),req.user!.id,req.user!.email,req.user!.role,'ATTENDANCE_SAVED',`${course.code} on ${date} (${savedCount} students)`]);
    await connection.commit();
    res.json({ok:true,saved_count:savedCount});
  }catch(error){await connection.rollback().catch(()=>undefined);console.error('Attendance save error:',error);res.status(500).json({error:'Unable to save attendance.'});}
  finally{connection.release();}
});

app.get('/api/attendance/summary', requireAuth, requireRole('faculty','admin','super_admin','teacher'), async (req:AuthRequest,res) => {
  try{
    const courseId=String(req.query.course_id||'');
    const classFilter=String(req.query.class_name||'');
    const params:unknown[]=[];
    const where=["u.role='student'"];
    if(classFilter){where.push('u.class_name=?');params.push(classFilter);}
    if(courseId){where.push('EXISTS (SELECT 1 FROM enrollments e WHERE e.student_id=u.id AND e.course_id=?)');params.push(courseId);}
    if(req.user!.role==='teacher'){where.push('EXISTS (SELECT 1 FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE e.student_id=u.id AND c.teacher_id=?)');params.push(req.user!.id);}
    const [students]=await pool.execute<RowDataPacket[]>(
      `SELECT u.id,u.full_name,u.full_name_ur,u.roll_number,u.class_name,u.section
       FROM users u WHERE ${where.join(' AND ')} ORDER BY u.roll_number`,params
    );
    const summary=[];
    for(const s of students){
      const stats=await buildStudentAttendanceSummary(String(s.id),courseId||undefined);
      summary.push({student_id:s.id,full_name:s.full_name,full_name_ur:s.full_name_ur,roll_number:s.roll_number,class_name:s.class_name,section:s.section,...stats});
    }
    const avgPercentage=summary.length?Math.round((summary.reduce((a,s)=>a+s.percentage,0)/summary.length)*10)/10:0;
    res.json({avg_percentage:avgPercentage,students:summary});
  }catch(error){console.error('Attendance summary error:',error);res.status(500).json({error:'Unable to load attendance summary.'});}
});

app.get('/api/dues/alerts', requireAuth, requireRole('teacher','faculty','admin','super_admin'), async (req:AuthRequest,res) => {
  try{
    const [rows]=await pool.execute<RowDataPacket[]>(
      `SELECT DISTINCT d.*,u.full_name AS student_name,u.full_name_ur AS student_name_ur,u.roll_number
       FROM dues d JOIN users u ON u.id=d.student_id
       ${req.user!.role==='teacher'?'JOIN enrollments e ON e.student_id=u.id JOIN courses c ON c.id=e.course_id':''}
       WHERE d.amount_paid<d.amount_due ${req.user!.role==='teacher'?'AND c.teacher_id=?':''}
       ORDER BY (d.due_date < CURRENT_DATE) DESC,(d.amount_due-d.amount_paid) DESC`,
      req.user!.role==='teacher'?[req.user!.id]:[]
    );
    const alerts=rows.map(d=>{
      const amount_due=Number(d.amount_due),amount_paid=Number(d.amount_paid);
      const due={...d,amount_due,amount_paid} as any;
      return {...d,amount_due,amount_paid,status:recomputeDueStatus(due),remaining:Math.max(0,amount_due-amount_paid),student_name:d.student_name||'Unknown',student_name_ur:d.student_name_ur||d.student_name||'',roll_number:d.roll_number||''};
    });
    res.json(alerts);
  }catch(error){console.error('Dues alerts error:',error);res.status(500).json({error:'Unable to load dues alerts.'});}
});

app.get('/api/paper-bank', requireAuth, async (req,res) => {
  try{
    const where:string[]=[];const params:unknown[]=[];
    if(req.query.course_id){where.push('q.course_id=?');params.push(String(req.query.course_id));}
    if(req.query.category){where.push('q.category=?');params.push(String(req.query.category));}
    if(req.query.class_name){where.push('q.class_name=?');params.push(String(req.query.class_name));}
    const [rows]=await pool.execute<RowDataPacket[]>(
      `SELECT q.*,c.code AS course_code,c.title_en AS course_title_en,c.title_ur AS course_title_ur
       FROM paper_bank q LEFT JOIN courses c ON c.id=q.course_id
       ${where.length?'WHERE '+where.join(' AND '):''} ORDER BY q.created_at DESC`,params
    );
    res.json(rows.map(q=>{
      const { options_json, ...rest } = q;
      return { ...rest, options: options_json ? JSON.parse(String(options_json)) : null };
    }));
  }catch(error){console.error('Paper bank load error:',error);res.status(500).json({error:'Unable to load question bank.'});}
});

app.post('/api/paper-bank', requireAuth, requireRole('faculty','admin','super_admin','teacher'), async (req:AuthRequest,res) => {
  const b=req.body||{};const courseId=String(b.course_id||'');const category=String(b.category||'mcq');
  const questionUr=String(b.question_ur||'').trim(),questionEn=String(b.question_en||'').trim();
  if(!['mcq','short','long'].includes(category)){res.status(400).json({error:'Category must be mcq, short, or long.'});return;}
  if(!questionUr&&!questionEn){res.status(400).json({error:'Please provide question text in Urdu or English.'});return;}
  try{
    const [courses]=await pool.execute<RowDataPacket[]>('SELECT id,code,class_name FROM courses WHERE id=?',[courseId]);
    const course=courses[0];if(!course){res.status(404).json({error:'Selected course not found.'});return;}
    const options=category==='mcq'?[0,1,2,3].map(i=>({ur:String(b.options?.[i]?.ur||'').trim(),en:String(b.options?.[i]?.en||'').trim()})):null;
    const correctIdx=category==='mcq'?Math.min(3,Math.max(0,Number(b.correct_option_idx)||0)):null;
    const item={id:generateId('q'),course_id:course.id,class_name:course.class_name,category,difficulty:['easy','medium','hard'].includes(b.difficulty)?b.difficulty:'medium',marks:Math.max(1,Number(b.marks)||(category==='mcq'?1:category==='short'?4:8)),question_ur:questionUr||questionEn,question_en:questionEn||questionUr,options,correct_option_idx:correctIdx,created_by:req.user!.id};
    await pool.execute(
      `INSERT INTO paper_bank (id,course_id,class_name,category,difficulty,marks,question_ur,question_en,options_json,correct_option_idx,created_by)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [item.id,item.course_id,item.class_name,item.category,item.difficulty,item.marks,item.question_ur,item.question_en,options?JSON.stringify(options):null,item.correct_option_idx,item.created_by]
    );
    await appendAudit({id:req.user!.id,email:req.user!.email,role:req.user!.role},'QUESTION_ADDED',`${course.code} (${category})`);
    res.status(201).json({...item,created_at:new Date().toISOString()});
  }catch(error){console.error('Question create error:',error);res.status(500).json({error:'Unable to add question.'});}
});

app.delete('/api/paper-bank/:id', requireAuth, requireRole('faculty','admin','super_admin'), async (req,res) => {
  const connection=await pool.getConnection();
  try{
    await connection.beginTransaction();
    const [rows]=await connection.execute<RowDataPacket[]>('SELECT id FROM paper_bank WHERE id=? FOR UPDATE',[req.params.id]);
    if(!rows[0]){await connection.rollback();res.status(404).json({error:'Question not found.'});return;}
    await connection.execute('DELETE FROM exam_questions WHERE question_id=?',[req.params.id]);
    await connection.execute('DELETE FROM paper_bank WHERE id=?',[req.params.id]);
    await connection.commit();
    res.json({ok:true});
  }catch(error){await connection.rollback().catch(()=>undefined);console.error('Question delete error:',error);res.status(500).json({error:'Unable to delete question.'});}
  finally{connection.release();}
});

app.get('/api/exams', requireAuth, async (_req,res) => {
  try{
    const [exams]=await pool.execute<RowDataPacket[]>(
      `SELECT ex.*,c.code AS course_code,c.title_en AS course_title_en,c.title_ur AS course_title_ur
       FROM exams ex LEFT JOIN courses c ON c.id=ex.course_id ORDER BY ex.created_at DESC`
    );
    const result=[];
    for(const ex of exams){
      const [questions]=await pool.execute<RowDataPacket[]>(
        `SELECT q.*,eq.sort_order FROM exam_questions eq JOIN paper_bank q ON q.id=eq.question_id
         WHERE eq.exam_id=? ORDER BY eq.sort_order`,[ex.id]
      );
      result.push({...ex,question_ids:questions.map(q=>q.id),questions:questions.map(q=>({...q,options:q.options_json?JSON.parse(String(q.options_json)):null}))});
    }
    res.json(result);
  }catch(error){console.error('Exam list error:',error);res.status(500).json({error:'Unable to load exams.'});}
});

app.post('/api/exams', requireAuth, requireRole('teacher','faculty','admin','super_admin'), async (req:AuthRequest,res) => {
  const b=req.body||{};const courseId=String(b.course_id||'');
  const qIds:string[]=Array.isArray(b.question_ids)?Array.from(new Set(b.question_ids.map((id:unknown)=>String(id)))):[];
  if(!qIds.length){res.status(400).json({error:'Select at least one question to generate an exam paper.'});return;}
  const connection=await pool.getConnection();
  try{
    await connection.beginTransaction();
    const [courses]=await connection.execute<RowDataPacket[]>('SELECT * FROM courses WHERE id=? FOR UPDATE',[courseId]);
    const course=courses[0];if(!course){await connection.rollback();res.status(404).json({error:'Selected course not found.'});return;}
    const [settingsRows]=await connection.execute<RowDataPacket[]>('SELECT default_time_ur,default_time_en,instructions_ur,instructions_en FROM school_settings WHERE id=1');
    const settings=settingsRows[0]||{};
    const placeholders=qIds.map(()=>'?').join(',');
    const [questions]=await connection.execute<RowDataPacket[]>(
      `SELECT id,marks FROM paper_bank WHERE course_id=? AND id IN (${placeholders})`,
      [courseId,...qIds]
    );
    if(questions.length!==qIds.length){await connection.rollback();res.status(400).json({error:'One or more selected questions do not belong to the selected course.'});return;}
    const totalMarks=questions.reduce((sum,q)=>sum+Number(q.marks),0);
    const exam={
      id:generateId('exm'),title_ur:String(b.title_ur||`${course.title_ur} امتحان`).trim(),
      title_en:String(b.title_en||`${course.title_en} Examination`).trim(),course_id:course.id,
      class_name:course.class_name,section:course.section,exam_date:String(b.exam_date||new Date().toISOString().slice(0,10)),
      duration_ur:String(b.duration_ur||settings.default_time_ur||'2 گھنٹے'),
      duration_en:String(b.duration_en||settings.default_time_en||'2 Hours'),total_marks:totalMarks,
      language_mode:['ur','en','bilingual'].includes(b.language_mode)?b.language_mode:'bilingual',
      instructions_ur:String(b.instructions_ur??settings.instructions_ur??''),
      instructions_en:String(b.instructions_en??settings.instructions_en??''),
      header_override_ur:String(b.header_override_ur||''),header_override_en:String(b.header_override_en||''),
      created_by:req.user!.id
    };
    await connection.execute(
      `INSERT INTO exams (id,title_ur,title_en,course_id,class_name,section,exam_date,duration_ur,duration_en,total_marks,language_mode,instructions_ur,instructions_en,header_override_ur,header_override_en,created_by)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [exam.id,exam.title_ur,exam.title_en,exam.course_id,exam.class_name,exam.section,exam.exam_date,exam.duration_ur,exam.duration_en,exam.total_marks,exam.language_mode,exam.instructions_ur,exam.instructions_en,exam.header_override_ur,exam.header_override_en,exam.created_by]
    );
    for(let i=0;i<qIds.length;i++){
      await connection.execute('INSERT INTO exam_questions (exam_id,question_id,sort_order) VALUES (?,?,?)',[exam.id,qIds[i],i]);
    }
    await connection.execute('INSERT INTO audit_logs (id,actor_id,actor_email,actor_role,action,target_summary) VALUES (?,?,?,?,?,?)',[generateId('aud'),req.user!.id,req.user!.email,req.user!.role,'EXAM_GENERATED',`${exam.title_en} (${totalMarks} marks)`]);
    await connection.commit();
    res.status(201).json({...exam,question_ids:qIds,created_at:new Date().toISOString()});
  }catch(error){await connection.rollback().catch(()=>undefined);console.error('Exam create error:',error);res.status(500).json({error:'Unable to generate exam.'});}
  finally{connection.release();}
});

app.delete('/api/exams/:id', requireAuth, requireRole('teacher','faculty','admin','super_admin'), async (req,res) => {
  const connection=await pool.getConnection();
  try{
    await connection.beginTransaction();
    const [rows]=await connection.execute<RowDataPacket[]>('SELECT id FROM exams WHERE id=? FOR UPDATE',[req.params.id]);
    if(!rows[0]){await connection.rollback();res.status(404).json({error:'Exam not found.'});return;}
    await connection.execute('DELETE FROM exam_questions WHERE exam_id=?',[req.params.id]);
    await connection.execute('DELETE FROM exams WHERE id=?',[req.params.id]);
    await connection.commit();
    res.json({ok:true});
  }catch(error){await connection.rollback().catch(()=>undefined);console.error('Exam delete error:',error);res.status(500).json({error:'Unable to delete exam.'});}
  finally{connection.release();}
});

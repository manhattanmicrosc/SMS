import * as shared from '../app.ts';
import type { AuthRequest, DbUser, DbDue } from '../app.ts';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

const {
  app, pool, generateId, requireAuth, requireRole, sanitizeUser,
  DEFAULT_LOGO_PATH, hashPassword, computeGrade, recomputeDueStatus,
  buildStudentAttendanceSummary, appendAudit, isValidImageUrlOrDataUrl,
} = shared;

app.get('/api/settings', requireAuth, async (_req, res) => {
  try {
    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT * FROM school_settings WHERE id = 1 LIMIT 1'
    );
    res.json(rows[0] || null);
  } catch (error) {
    console.error('Settings load error:', error);
    res.status(500).json({ error: 'Unable to load school settings.' });
  }
});

app.put('/api/settings', requireAuth, requireRole('faculty', 'admin', 'super_admin'), async (req: AuthRequest, res) => {
  try {
    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT * FROM school_settings WHERE id = 1 LIMIT 1'
    );
    const current = rows[0];
    if (!current) {
      res.status(500).json({ error: 'School settings record is missing.' });
      return;
    }
    const b = req.body || {};
    if (b.logo_url !== undefined && b.logo_url !== '' && !isValidImageUrlOrDataUrl(String(b.logo_url))) {
      res.status(400).json({ error: 'Logo must be a PNG, JPEG, or WebP image under 1.5MB.' });
      return;
    }
    const values = {
      school_name_ur: String(b.school_name_ur ?? current.school_name_ur).slice(0, 200),
      school_name_en: String(b.school_name_en ?? current.school_name_en).slice(0, 200),
      tagline_ur: String(b.tagline_ur ?? current.tagline_ur).slice(0, 255),
      tagline_en: String(b.tagline_en ?? current.tagline_en).slice(0, 255),
      address_ur: String(b.address_ur ?? current.address_ur).slice(0, 255),
      address_en: String(b.address_en ?? current.address_en).slice(0, 255),
      exam_header_ur: String(b.exam_header_ur ?? current.exam_header_ur).slice(0, 255),
      exam_header_en: String(b.exam_header_en ?? current.exam_header_en).slice(0, 255),
      default_time_ur: String(b.default_time_ur ?? current.default_time_ur).slice(0, 100),
      default_time_en: String(b.default_time_en ?? current.default_time_en).slice(0, 100),
      instructions_ur: String(b.instructions_ur ?? current.instructions_ur).slice(0, 1000),
      instructions_en: String(b.instructions_en ?? current.instructions_en).slice(0, 1000),
      logo_url: b.logo_url === '' ? DEFAULT_LOGO_PATH : String(b.logo_url ?? current.logo_url),
    };
    await pool.execute(
      `UPDATE school_settings SET
       school_name_ur=?, school_name_en=?, tagline_ur=?, tagline_en=?,
       address_ur=?, address_en=?, exam_header_ur=?, exam_header_en=?,
       default_time_ur=?, default_time_en=?, instructions_ur=?, instructions_en=?,
       logo_url=?, updated_at=CURRENT_TIMESTAMP WHERE id=1`,
      Object.values(values)
    );
    await appendAudit({ id: req.user!.id, email: req.user!.email, role: req.user!.role }, 'SETTINGS_UPDATED', 'Updated school header and logo');
    const [updated] = await pool.execute<RowDataPacket[]>('SELECT * FROM school_settings WHERE id=1');
    res.json(updated[0]);
  } catch (error) {
    console.error('Settings update error:', error);
    res.status(500).json({ error: 'Unable to update school settings.' });
  }
});

app.get('/api/teachers', requireAuth, requireRole('faculty', 'admin', 'super_admin', 'teacher'), async (_req, res) => {
  try {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT id, full_name, full_name_ur, email, role, status, roll_number,
              class_name, section, phone, guardian_name, subject_specialty,
              created_at, approved_at
       FROM users WHERE role IN ('teacher','faculty') AND status='approved'
       ORDER BY full_name`
    );
    res.json(rows.map((r) => sanitizeUser(r as DbUser)));
  } catch (error) {
    console.error('Teacher list error:', error);
    res.status(500).json({ error: 'Unable to load teachers.' });
  }
});

app.get('/api/students', requireAuth, requireRole('faculty', 'admin', 'super_admin', 'teacher'), async (req: AuthRequest, res) => {
  try {
    const courseFilter = String(req.query.course_id || '');
    const classFilter = String(req.query.class_name || '');
    const search = String(req.query.search || '').trim().toLowerCase();
    const sortBy = String(req.query.sort_by || 'roll_number');
    const sortDir = String(req.query.sort_dir || 'asc') === 'desc' ? -1 : 1;

    const conditions = ["u.role='student'"];
    const params: unknown[] = [];
    if (classFilter) { conditions.push('u.class_name=?'); params.push(classFilter); }
    if (courseFilter) { conditions.push('EXISTS (SELECT 1 FROM enrollments ef WHERE ef.student_id=u.id AND ef.course_id=?)'); params.push(courseFilter); }
    if (req.user!.role === 'teacher') {
      conditions.push('EXISTS (SELECT 1 FROM enrollments et JOIN courses ct ON ct.id=et.course_id WHERE et.student_id=u.id AND ct.teacher_id=?)');
      params.push(req.user!.id);
    }
    if (search) {
      conditions.push('(LOWER(u.full_name) LIKE ? OR u.full_name_ur LIKE ? OR LOWER(COALESCE(u.roll_number,\'\')) LIKE ? OR LOWER(u.email) LIKE ?)');
      const term = `%${search}%`; params.push(term, `%${search}%`, term, term);
    }

    const [students] = await pool.execute<RowDataPacket[]>(
      `SELECT u.id,u.full_name,u.full_name_ur,u.email,u.role,u.status,u.roll_number,
              u.class_name,u.section,u.phone,u.guardian_name,u.subject_specialty,
              u.created_at,u.approved_at,
              COALESCE((SELECT ROUND(AVG(e.marks_obtained),1) FROM enrollments e WHERE e.student_id=u.id ${courseFilter ? 'AND e.course_id=?' : ''}),0) AS avg_marks,
              COALESCE((SELECT SUM(d.amount_due) FROM dues d WHERE d.student_id=u.id),0) AS total_due,
              COALESCE((SELECT SUM(d.amount_paid) FROM dues d WHERE d.student_id=u.id),0) AS total_paid
       FROM users u WHERE ${conditions.join(' AND ')}`,
      courseFilter ? [courseFilter, ...params] : params
    );

    const result = [];
    for (const student of students) {
      const [enrollments] = await pool.execute<RowDataPacket[]>(
        `SELECT e.id AS enrollment_id,e.course_id,c.code,c.title_en,c.title_ur,
                e.marks_obtained,e.total_marks,e.grade
         FROM enrollments e JOIN courses c ON c.id=e.course_id
         WHERE e.student_id=? ${courseFilter ? 'AND e.course_id=?' : ''}
         ORDER BY c.code`,
        courseFilter ? [student.id, courseFilter] : [student.id]
      );
      const attendance = await buildStudentAttendanceSummary(String(student.id), courseFilter || undefined);
      const totalDue = Number(student.total_due || 0);
      const totalPaid = Number(student.total_paid || 0);
      result.push({
        ...sanitizeUser(student as DbUser),
        avg_marks: Number(student.avg_marks || 0),
        grade: computeGrade(Number(student.avg_marks || 0), 100),
        attendance,
        total_due: totalDue,
        total_paid: totalPaid,
        pending_dues: Math.max(0, totalDue - totalPaid),
        enrollments,
      });
    }
    const sortKey = sortBy === 'marks' ? 'avg_marks' : sortBy === 'attendance' ? 'attendance' : sortBy === 'name' ? 'full_name' : 'roll_number';
    result.sort((a: any, b: any) => {
      if (sortKey === 'attendance') return (a.attendance.percentage - b.attendance.percentage) * sortDir;
      if (sortKey === 'avg_marks') return (a.avg_marks - b.avg_marks) * sortDir;
      return String(a[sortKey] || '').localeCompare(String(b[sortKey] || '')) * sortDir;
    });
    res.json(result);
  } catch (error) {
    console.error('Student list error:', error);
    res.status(500).json({ error: 'Unable to load students.' });
  }
});

app.post('/api/students', requireAuth, requireRole('faculty', 'admin', 'super_admin'), async (req: AuthRequest, res) => {
  const fullName = String(req.body?.full_name || '').trim();
  const fullNameUr = String(req.body?.full_name_ur || '').trim();
  const rollNumber = String(req.body?.roll_number || '').trim().toUpperCase();
  const className = String(req.body?.class_name || '').trim();
  const section = String(req.body?.section || 'A').trim().toUpperCase();
  const guardianName = String(req.body?.guardian_name || '').trim();
  const phone = String(req.body?.phone || '').trim();
  if (!fullName || !rollNumber || !className) {
    res.status(400).json({ error: 'Student name, roll number, and class are required.' }); return;
  }
  const email = `${rollNumber.toLowerCase().replace(/[^a-z0-9-]/g, '')}@student.alqalam.edu.pk`;
  const student: DbUser = {
    id: generateId('stu'), full_name: fullName, full_name_ur: fullNameUr || fullName,
    email, password_hash: hashPassword('Student@123'), role: 'student', status: 'approved',
    roll_number: rollNumber, class_name: className, section, phone: phone || null,
    guardian_name: guardianName || null, subject_specialty: null, token_version: 1,
    created_at: new Date().toISOString(), approved_at: new Date().toISOString(), approved_by: req.user!.id,
  };
  try {
    await pool.execute(
      `INSERT INTO users (id,full_name,full_name_ur,email,password_hash,role,status,roll_number,class_name,section,phone,guardian_name,subject_specialty,token_version,approved_at,approved_by)
       VALUES (?,?,?,?,?,'student','approved',?,?,?,?,?,?,1,CURRENT_TIMESTAMP,?)`,
      [student.id,student.full_name,student.full_name_ur,student.email,student.password_hash,student.roll_number,student.class_name,student.section,student.phone,student.guardian_name,student.subject_specialty,student.approved_by]
    );
    await appendAudit({ id: req.user!.id, email: req.user!.email, role: req.user!.role }, 'STUDENT_CREATED', `${rollNumber} (${fullName})`);
    res.status(201).json(sanitizeUser(student));
  } catch (error) {
    const e = error as { code?: string };
    res.status(e.code === 'ER_DUP_ENTRY' ? 409 : 500).json({ error: e.code === 'ER_DUP_ENTRY' ? 'A student with this roll number or email already exists.' : 'Unable to create student.' });
  }
});

app.get('/api/courses', requireAuth, async (req: AuthRequest, res) => {
  try {
    const mineOnly = req.query.mine === 'true' && req.user!.role === 'teacher';
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT c.*,u.full_name AS teacher_name,u.full_name_ur AS teacher_name_ur,
              (SELECT COUNT(*) FROM enrollments e WHERE e.course_id=c.id) AS enrolled_count,
              (SELECT COUNT(*) FROM paper_bank q WHERE q.course_id=c.id) AS question_count
       FROM courses c LEFT JOIN users u ON u.id=c.teacher_id
       ${mineOnly ? 'WHERE c.teacher_id=?' : ''}
       ORDER BY c.class_name,c.section,c.code`,
      mineOnly ? [req.user!.id] : []
    );
    res.json(rows);
  } catch (error) {
    console.error('Course list error:', error);
    res.status(500).json({ error: 'Unable to load courses.' });
  }
});

app.post('/api/courses', requireAuth, requireRole('faculty', 'admin', 'super_admin'), async (req: AuthRequest, res) => {
  const b = req.body || {};
  const code = String(b.code || '').trim().toUpperCase();
  const titleEn = String(b.title_en || '').trim();
  const titleUr = String(b.title_ur || '').trim();
  const className = String(b.class_name || '').trim();
  const section = String(b.section || 'A').trim().toUpperCase();
  if (!code || !titleEn || !className) { res.status(400).json({ error: 'Course code, English title, and class are required.' }); return; }
  const course = {
    id: generateId('crs'), code, title_en: titleEn, title_ur: titleUr || titleEn,
    class_name: className, section, credit_hours: Math.min(8, Math.max(1, Number(b.credit_hours) || 3)),
    schedule_day: String(b.schedule_day || 'Mon - Fri').trim(),
    schedule_time: String(b.schedule_time || '09:00 - 09:50').trim(),
    room: String(b.room || 'Room 101').trim(), teacher_id: b.teacher_id ? String(b.teacher_id) : null,
  };
  try {
    await pool.execute(
      `INSERT INTO courses (id,code,title_en,title_ur,class_name,section,credit_hours,schedule_day,schedule_time,room,teacher_id)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [course.id,course.code,course.title_en,course.title_ur,course.class_name,course.section,course.credit_hours,course.schedule_day,course.schedule_time,course.room,course.teacher_id]
    );
    await appendAudit({ id: req.user!.id,email: req.user!.email,role: req.user!.role }, 'COURSE_CREATED', `${code} - ${titleEn}`);
    res.status(201).json(course);
  } catch (error) {
    const e = error as { code?: string };
    res.status(e.code === 'ER_DUP_ENTRY' ? 409 : 500).json({ error: e.code === 'ER_DUP_ENTRY' ? 'A course with this code already exists.' : 'Unable to create course.' });
  }
});

app.put('/api/courses/:id', requireAuth, requireRole('faculty', 'admin', 'super_admin'), async (req: AuthRequest, res) => {
  try {
    const [rows] = await pool.execute<RowDataPacket[]>('SELECT * FROM courses WHERE id=?', [req.params.id]);
    if (!rows[0]) { res.status(404).json({ error: 'Course not found.' }); return; }
    const old = rows[0], b = req.body || {};
    const c = {
      code: b.code !== undefined ? String(b.code).trim().toUpperCase() : old.code,
      title_en: b.title_en !== undefined ? String(b.title_en).trim() : old.title_en,
      title_ur: b.title_ur !== undefined ? String(b.title_ur).trim() : old.title_ur,
      class_name: b.class_name !== undefined ? String(b.class_name).trim() : old.class_name,
      section: b.section !== undefined ? String(b.section).trim().toUpperCase() : old.section,
      credit_hours: b.credit_hours !== undefined ? Math.min(8,Math.max(1,Number(b.credit_hours)||3)) : old.credit_hours,
      schedule_day: b.schedule_day !== undefined ? String(b.schedule_day).trim() : old.schedule_day,
      schedule_time: b.schedule_time !== undefined ? String(b.schedule_time).trim() : old.schedule_time,
      room: b.room !== undefined ? String(b.room).trim() : old.room,
      teacher_id: b.teacher_id !== undefined ? (b.teacher_id ? String(b.teacher_id) : null) : old.teacher_id,
    };
    await pool.execute(
      `UPDATE courses SET code=?,title_en=?,title_ur=?,class_name=?,section=?,credit_hours=?,schedule_day=?,schedule_time=?,room=?,teacher_id=? WHERE id=?`,
      [...Object.values(c), req.params.id]
    );
    await appendAudit({ id:req.user!.id,email:req.user!.email,role:req.user!.role }, 'COURSE_UPDATED', c.code);
    res.json({ ...old, ...c });
  } catch (error) {
    console.error('Course update error:', error);
    res.status(500).json({ error: 'Unable to update course.' });
  }
});

app.delete('/api/courses/:id', requireAuth, requireRole('faculty', 'admin', 'super_admin'), async (req: AuthRequest, res) => {
  try {
    const [rows] = await pool.execute<RowDataPacket[]>('SELECT code FROM courses WHERE id=?', [req.params.id]);
    if (!rows[0]) { res.status(404).json({ error: 'Course not found.' }); return; }
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute('DELETE FROM exam_questions WHERE exam_id IN (SELECT id FROM exams WHERE course_id=?)', [req.params.id]);
      await connection.execute('DELETE FROM exams WHERE course_id=?', [req.params.id]);
      await connection.execute('DELETE FROM paper_bank WHERE course_id=?', [req.params.id]);
      await connection.execute('DELETE FROM attendance WHERE course_id=?', [req.params.id]);
      await connection.execute('DELETE FROM enrollments WHERE course_id=?', [req.params.id]);
      await connection.execute('DELETE FROM courses WHERE id=?', [req.params.id]);
      await connection.execute(
        `INSERT INTO audit_logs (id,actor_id,actor_email,actor_role,action,target_summary) VALUES (?,?,?,?,?,?)`,
        [generateId('aud'),req.user!.id,req.user!.email,req.user!.role,'COURSE_DELETED',String(rows[0].code)]
      );
      await connection.commit();
    } catch (e) { await connection.rollback(); throw e; }
    finally { connection.release(); }
    res.json({ ok: true });
  } catch (error) {
    console.error('Course delete error:', error);
    res.status(500).json({ error: 'Unable to delete course.' });
  }
});

app.get('/api/enrollments', requireAuth, async (req, res) => {
  try {
    const courseId = String(req.query.course_id || '');
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT e.*,u.id AS u_id,u.full_name,u.full_name_ur,u.email,u.role,u.status,u.roll_number,u.class_name AS u_class,u.section AS u_section,u.phone,u.guardian_name,u.subject_specialty,u.created_at AS u_created,u.approved_at AS u_approved,
              c.id AS c_id,c.code,c.title_en,c.title_ur,c.class_name,c.section,c.credit_hours,c.schedule_day,c.schedule_time,c.room,c.teacher_id
       FROM enrollments e JOIN users u ON u.id=e.student_id JOIN courses c ON c.id=e.course_id
       ${courseId ? 'WHERE e.course_id=?' : ''} ORDER BY u.roll_number`,
      courseId ? [courseId] : []
    );
    const result = [];
    for (const r of rows) {
      const student = sanitizeUser({
        id:r.u_id,full_name:r.full_name,full_name_ur:r.full_name_ur,email:r.email,role:r.role,status:r.status,
        roll_number:r.roll_number,class_name:r.u_class,section:r.u_section,phone:r.phone,guardian_name:r.guardian_name,
        subject_specialty:r.subject_specialty,created_at:r.u_created,approved_at:r.u_approved,
      } as DbUser);
      const {u_id,u_created,u_approved,c_id,...enrollment}=r;
      const attendance = await buildStudentAttendanceSummary(String(r.u_id),String(r.course_id));
      result.push({ ...enrollment, student, course:{id:c_id,code:r.code,title_en:r.title_en,title_ur:r.title_ur,class_name:r.class_name,section:r.section,credit_hours:r.credit_hours,schedule_day:r.schedule_day,schedule_time:r.schedule_time,room:r.room,teacher_id:r.teacher_id}, attendance });
    }
    res.json(result);
  } catch (error) {
    console.error('Enrollment list error:', error);
    res.status(500).json({ error: 'Unable to load enrollments.' });
  }
});

app.post('/api/enrollments', requireAuth, requireRole('faculty', 'admin', 'super_admin'), async (req: AuthRequest, res) => {
  const studentId = String(req.body?.student_id || '');
  const courseId = String(req.body?.course_id || '');
  if (!studentId || !courseId) { res.status(400).json({ error: 'student_id and course_id are required.' }); return; }
  try {
    const [students] = await pool.execute<RowDataPacket[]>("SELECT id,roll_number FROM users WHERE id=? AND role='student'",[studentId]);
    const [courses] = await pool.execute<RowDataPacket[]>('SELECT id,code FROM courses WHERE id=?',[courseId]);
    if (!students[0] || !courses[0]) { res.status(404).json({ error: 'Student or course not found.' }); return; }
    const total = Math.max(1,Number(req.body?.total_marks)||100);
    const obtained = Math.min(total,Math.max(0,Number(req.body?.marks_obtained)||0));
    const enr = { id:generateId('enr'),student_id:studentId,course_id:courseId,marks_obtained:obtained,total_marks:total,grade:computeGrade(obtained,total) };
    await pool.execute('INSERT INTO enrollments (id,student_id,course_id,marks_obtained,total_marks,grade) VALUES (?,?,?,?,?,?)',[enr.id,enr.student_id,enr.course_id,enr.marks_obtained,enr.total_marks,enr.grade]);
    await appendAudit({id:req.user!.id,email:req.user!.email,role:req.user!.role},'STUDENT_ENROLLED',`${students[0].roll_number} -> ${courses[0].code}`);
    res.status(201).json({ ...enr, enrolled_at:new Date().toISOString() });
  } catch (error) {
    const e=error as {code?:string};
    res.status(e.code==='ER_DUP_ENTRY'?409:500).json({error:e.code==='ER_DUP_ENTRY'?'Student is already enrolled in this course.':'Unable to enroll student.'});
  }
});

app.patch('/api/enrollments/:id', requireAuth, requireRole('faculty', 'teacher', 'admin', 'super_admin'), async (req: AuthRequest, res) => {
  try {
    const [rows] = await pool.execute<RowDataPacket[]>('SELECT * FROM enrollments WHERE id=?',[req.params.id]);
    if (!rows[0]) { res.status(404).json({error:'Enrollment not found.'}); return; }
    const old=rows[0], total=req.body?.total_marks!==undefined?Math.max(1,Number(req.body.total_marks)||100):Number(old.total_marks);
    const obtained=req.body?.marks_obtained!==undefined?Math.min(total,Math.max(0,Number(req.body.marks_obtained)||0)):Number(old.marks_obtained);
    const grade=computeGrade(obtained,total);
    await pool.execute('UPDATE enrollments SET total_marks=?,marks_obtained=?,grade=? WHERE id=?',[total,obtained,grade,req.params.id]);
    res.json({...old,total_marks:total,marks_obtained:obtained,grade});
  } catch(error) { console.error(error); res.status(500).json({error:'Unable to update enrollment.'}); }
});

app.delete('/api/enrollments/:id', requireAuth, requireRole('faculty', 'admin', 'super_admin'), async (req, res) => {
  try {
    const [result] = await pool.execute<ResultSetHeader>('DELETE FROM enrollments WHERE id=?',[req.params.id]);
    if (!result.affectedRows) { res.status(404).json({error:'Enrollment not found.'}); return; }
    res.json({ok:true});
  } catch(error) { console.error(error); res.status(500).json({error:'Unable to delete enrollment.'}); }
});

app.get('/api/dues', requireAuth, requireRole('faculty', 'admin', 'super_admin'), async (_req, res) => {
  try {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT d.*,u.full_name AS student_name,u.full_name_ur AS student_name_ur,
              u.roll_number,u.guardian_name
       FROM dues d LEFT JOIN users u ON u.id=d.student_id
       ORDER BY d.class_name,d.section,u.roll_number`
    );
    const classMap = new Map<string, any>();
    let totalDue=0,totalCollected=0,totalPending=0,overdueCount=0;
    for (const d of rows) {
      const amountDue=Number(d.amount_due)||0, amountPaid=Number(d.amount_paid)||0;
      const remaining=Math.max(0,amountDue-amountPaid);
      const status=recomputeDueStatus({ ...d, amount_due:amountDue,amount_paid:amountPaid } as DbDue);
      totalDue+=amountDue; totalCollected+=amountPaid; totalPending+=remaining;
      if(status==='overdue') overdueCount++;
      if(!classMap.has(d.class_name)) classMap.set(d.class_name,{class_name:d.class_name,total_due:0,total_collected:0,total_pending:0,sections:new Map()});
      const cls=classMap.get(d.class_name);
      cls.total_due+=amountDue;cls.total_collected+=amountPaid;cls.total_pending+=remaining;
      if(!cls.sections.has(d.section)) cls.sections.set(d.section,{section:d.section,total_due:0,total_collected:0,total_pending:0,students:[]});
      const sec=cls.sections.get(d.section);
      sec.total_due+=amountDue;sec.total_collected+=amountPaid;sec.total_pending+=remaining;
      sec.students.push({...d,status,remaining,student_name:d.student_name||'Unknown',student_name_ur:d.student_name_ur||'نامعلوم',roll_number:d.roll_number||'',guardian_name:d.guardian_name||''});
    }
    const tree=Array.from(classMap.values()).sort((a,b)=>a.class_name.localeCompare(b.class_name)).map(cls=>({
      class_name:cls.class_name,total_due:cls.total_due,total_collected:cls.total_collected,total_pending:cls.total_pending,
      sections:Array.from(cls.sections.values()).sort((a:any,b:any)=>a.section.localeCompare(b.section)).map((s:any)=>({...s,students:s.students.sort((a:any,b:any)=>String(a.roll_number).localeCompare(String(b.roll_number)))}))
    }));
    res.json({totals:{total_due:totalDue,total_collected:totalCollected,total_pending:totalPending,overdue_count:overdueCount},tree});
  } catch(error) { console.error('Dues load error:',error);res.status(500).json({error:'Unable to load dues.'}); }
});

app.post('/api/dues', requireAuth, requireRole('faculty', 'admin', 'super_admin'), async (req: AuthRequest, res) => {
  const studentId=String(req.body?.student_id||'');
  const amountDue=Math.max(0,Number(req.body?.amount_due)||0);
  const amountPaid=Math.min(amountDue,Math.max(0,Number(req.body?.amount_paid)||0));
  const dueDate=String(req.body?.due_date||new Date().toISOString().slice(0,10));
  if(amountDue<=0){res.status(400).json({error:'Fee amount must be greater than zero.'});return;}
  try{
    const [students]=await pool.execute<RowDataPacket[]>("SELECT id,roll_number,class_name,section FROM users WHERE id=? AND role='student'",[studentId]);
    const stu=students[0];if(!stu){res.status(404).json({error:'Student not found.'});return;}
    const due:DbDue={id:generateId('due'),student_id:stu.id,class_name:stu.class_name||'Grade 9',section:stu.section||'A',title_en:String(req.body?.title_en||'Tuition Fee Challan').trim(),title_ur:String(req.body?.title_ur||'ٹیوشن فیس چالان').trim(),amount_due:amountDue,amount_paid:amountPaid,due_date:dueDate,status:'pending',paid_at:amountPaid>=amountDue?new Date().toISOString():null,created_at:new Date().toISOString()};
    due.status=recomputeDueStatus(due);
    await pool.execute('INSERT INTO dues (id,student_id,class_name,section,title_en,title_ur,amount_due,amount_paid,due_date,status,paid_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',[due.id,due.student_id,due.class_name,due.section,due.title_en,due.title_ur,due.amount_due,due.amount_paid,due.due_date,due.status,due.paid_at]);
    await appendAudit({id:req.user!.id,email:req.user!.email,role:req.user!.role},'DUE_CREATED',`${stu.roll_number}: PKR ${amountDue}`);
    res.status(201).json(due);
  }catch(error){console.error(error);res.status(500).json({error:'Unable to create fee record.'});}
});

app.patch('/api/dues/:id/pay', requireAuth, requireRole('faculty', 'admin', 'super_admin'), async (req: AuthRequest, res) => {
  const payment=Number(req.body?.amount);
  if(!Number.isFinite(payment)||payment<=0){res.status(400).json({error:'Payment amount must be a positive number.'});return;}
  try{
    const connection=await pool.getConnection();
    let due:any;
    try{
      await connection.beginTransaction();
      const [rows]=await connection.execute<RowDataPacket[]>('SELECT * FROM dues WHERE id=? FOR UPDATE',[req.params.id]);
      if(!rows[0]){await connection.rollback();res.status(404).json({error:'Fee record not found.'});return;}
      const old=rows[0], amountPaid=Math.min(Number(old.amount_due),Number(old.amount_paid)+payment);
      const next:DbDue={...old,amount_due:Number(old.amount_due),amount_paid:amountPaid} as DbDue;
      next.status=recomputeDueStatus(next);next.paid_at=next.status==='paid'?new Date().toISOString():old.paid_at;
      await connection.execute('UPDATE dues SET amount_paid=?,status=?,paid_at=? WHERE id=?',[next.amount_paid,next.status,next.paid_at,req.params.id]);
      await connection.execute('INSERT INTO audit_logs (id,actor_id,actor_email,actor_role,action,target_summary) VALUES (?,?,?,?,?,?)',[generateId('aud'),req.user!.id,req.user!.email,req.user!.role,'FEE_PAYMENT_RECORDED',`${req.params.id}: +PKR ${payment}`]);
      await connection.commit();due=next;
    }catch(e){await connection.rollback();throw e;}finally{connection.release();}
    res.json(due);
  }catch(error){console.error(error);res.status(500).json({error:'Unable to record payment.'});}
});

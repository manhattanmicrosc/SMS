import 'dotenv/config';
import { pool, closeDatabaseConnection } from './database.js';
import { hashPassword } from './auth.js';
import type { RowDataPacket } from 'mysql2/promise';

async function seedMockData() {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // 1. Ensure system_state & school_settings row id=1 exist
    await connection.execute(
      `INSERT IGNORE INTO system_state (id, logins_blocked, db_dropped, system_destroyed)
       VALUES (1, FALSE, FALSE, FALSE)`
    );

    await connection.execute(
      `INSERT INTO school_settings (
         id, school_name_ur, school_name_en, tagline_ur, tagline_en,
         address_ur, address_en, exam_header_ur, exam_header_en,
         default_time_ur, default_time_en, instructions_ur, instructions_en, logo_url
       ) VALUES (
         1,
         'القلم اکیڈمی ہائر سیکنڈری اسکول',
         'Al-Qalam Academy Higher Secondary School',
         'علم، کردار اور جدید تحقیق کا مرکز',
         'Excellence in Knowledge, Character & Modern Inquiry',
         'مین جی ٹی روڈ، گوجرانوالہ، پاکستان',
         'Main G.T. Road, Gujranwala, Pakistan',
         'وسط سالہ امتحانات 2026',
         'Mid-Term Examinations 2026',
         '2 گھنٹے',
         '2 Hours',
         'تمام سوالات لازمی ہیں۔ صاف اور خوشخط تحریر کریں۔',
         'All questions are compulsory. Write neatly and legibly.',
         '/src/assets/images/default_school_crest_1797661240180.jpg'
       )
       ON DUPLICATE KEY UPDATE
         school_name_en = VALUES(school_name_en),
         exam_header_en = VALUES(exam_header_en)`
    );

    // Resolve teacher_id (use existing teacher@alqalam.edu.pk if present, else create mock teacher)
    const [teacherRows] = await connection.execute<RowDataPacket[]>(
      `SELECT id FROM users WHERE role = 'teacher' AND status = 'approved' LIMIT 1`
    );

    let teacherId = teacherRows[0]?.id as string | undefined;
    if (!teacherId) {
      teacherId = 'usr_mock_teacher_01';
      await connection.execute(
        `INSERT INTO users (
           id, full_name, full_name_ur, email, password_hash,
           role, status, subject_specialty, token_version, approved_at
         ) VALUES (?, 'Ustad Tariq Mahmood', 'استاد طارق محمود', 'tariq.teacher@alqalam.edu.pk', ?, 'teacher', 'approved', 'Physics & Mathematics', 1, NOW())`,
        [teacherId, hashPassword('Teacher@123')]
      );
    }

    // Also add 1 pending signup request so Admin approval queue can be tested
    await connection.execute(
      `INSERT IGNORE INTO users (
         id, full_name, full_name_ur, email, password_hash,
         role, status, phone, subject_specialty, token_version
       ) VALUES (
         'usr_mock_pending_01',
         'Ayesha Siddiqui',
         'عائشہ صدیقی',
         'ayesha.pending@alqalam.edu.pk',
         ?,
         'teacher',
         'pending',
         '0300-4112233',
         'Biology & Chemistry',
         1
       )`,
      [hashPassword('Teacher@123')]
    );

    // 2. Mock Students across Grade 9 (A & B) and Grade 10 (A)
    const studentPassHash = hashPassword('Student@123');
    const students = [
      { id: 'usr_stu_01', name: 'Ahmed Raza', ur: 'احمد رضا', email: 'ahmed.raza@student.alqalam.edu.pk', roll: 'AQ-9A-01', cls: 'Grade 9', sec: 'A', phone: '0301-1112201', guardian: 'Muhammad Raza' },
      { id: 'usr_stu_02', name: 'Fatima Zahra', ur: 'فاطمہ زہرا', email: 'fatima.zahra@student.alqalam.edu.pk', roll: 'AQ-9A-02', cls: 'Grade 9', sec: 'A', phone: '0301-1112202', guardian: 'Syed Ali Haider' },
      { id: 'usr_stu_03', name: 'Bilal Hassan', ur: 'بلال حسن', email: 'bilal.hassan@student.alqalam.edu.pk', roll: 'AQ-9A-03', cls: 'Grade 9', sec: 'A', phone: '0301-1112203', guardian: 'Hassan Mahmood' },
      { id: 'usr_stu_04', name: 'Zainab Bibi', ur: 'زینب بی بی', email: 'zainab.bibi@student.alqalam.edu.pk', roll: 'AQ-9B-01', cls: 'Grade 9', sec: 'B', phone: '0301-1112204', guardian: 'Abdul Rehman' },
      { id: 'usr_stu_05', name: 'Usman Ghani', ur: 'عثمان غنی', email: 'usman.ghani@student.alqalam.edu.pk', roll: 'AQ-9B-02', cls: 'Grade 9', sec: 'B', phone: '0301-1112205', guardian: 'Ghulam Mustafa' },
      { id: 'usr_stu_06', name: 'Hafsa Noor', ur: 'حفصہ نور', email: 'hafsa.noor@student.alqalam.edu.pk', roll: 'AQ-10A-01', cls: 'Grade 10', sec: 'A', phone: '0301-1112206', guardian: 'Noor Muhammad' },
      { id: 'usr_stu_07', name: 'Hamza Tariq', ur: 'حمزہ طارق', email: 'hamza.tariq@student.alqalam.edu.pk', roll: 'AQ-10A-02', cls: 'Grade 10', sec: 'A', phone: '0301-1112207', guardian: 'Tariq Jamil' },
      { id: 'usr_stu_08', name: 'Maryam Nawaz', ur: 'مریم نواز', email: 'maryam.nawaz@student.alqalam.edu.pk', roll: 'AQ-10A-03', cls: 'Grade 10', sec: 'A', phone: '0301-1112208', guardian: 'Muhammad Nawaz' },
    ];

    for (const s of students) {
      await connection.execute(
        `INSERT INTO users (
           id, full_name, full_name_ur, email, password_hash,
           role, status, roll_number, class_name, section, phone, guardian_name,
           token_version, approved_at
         ) VALUES (?, ?, ?, ?, ?, 'student', 'approved', ?, ?, ?, ?, ?, 1, NOW())
         ON DUPLICATE KEY UPDATE
           full_name = VALUES(full_name),
           full_name_ur = VALUES(full_name_ur),
           class_name = VALUES(class_name),
           section = VALUES(section)`,
        [s.id, s.name, s.ur, s.email, studentPassHash, s.roll, s.cls, s.sec, s.phone, s.guardian]
      );
    }

    // 3. Courses assigned to teacherId
    const courses = [
      { id: 'crs_math_9a', code: 'MATH-901', en: 'Mathematics', ur: 'ریاضی', cls: 'Grade 9', sec: 'A', credits: 4, day: 'Mon - Fri', time: '08:30 AM - 09:15 AM', room: 'Room 101' },
      { id: 'crs_phys_9a', code: 'PHYS-902', en: 'Physics', ur: 'طبیعیات', cls: 'Grade 9', sec: 'A', credits: 4, day: 'Mon, Wed, Fri', time: '09:30 AM - 10:15 AM', room: 'Lab 02' },
      { id: 'crs_chem_9b', code: 'CHEM-903', en: 'Chemistry', ur: 'کیمیاء', cls: 'Grade 9', sec: 'B', credits: 3, day: 'Tue, Thu, Sat', time: '10:30 AM - 11:15 AM', room: 'Lab 01' },
      { id: 'crs_urdu_10a', code: 'URDU-101', en: 'Urdu Literature', ur: 'اردو ادب', cls: 'Grade 10', sec: 'A', credits: 3, day: 'Mon - Thu', time: '11:30 AM - 12:15 PM', room: 'Room 204' },
    ];

    for (const c of courses) {
      await connection.execute(
        `INSERT INTO courses (
           id, code, title_en, title_ur, class_name, section,
           credit_hours, schedule_day, schedule_time, room, teacher_id
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           title_en = VALUES(title_en),
           title_ur = VALUES(title_ur),
           teacher_id = VALUES(teacher_id)`,
        [c.id, c.code, c.en, c.ur, c.cls, c.sec, c.credits, c.day, c.time, c.room, teacherId]
      );
    }

    // 4. Enrollments with marks & grades
    const enrollments = [
      { id: 'enr_01', stu: 'usr_stu_01', crs: 'crs_math_9a', obt: 88, tot: 100, grd: 'A' },
      { id: 'enr_02', stu: 'usr_stu_02', crs: 'crs_math_9a', obt: 94, tot: 100, grd: 'A+' },
      { id: 'enr_03', stu: 'usr_stu_03', crs: 'crs_math_9a', obt: 72, tot: 100, grd: 'B' },
      { id: 'enr_04', stu: 'usr_stu_01', crs: 'crs_phys_9a', obt: 81, tot: 100, grd: 'A' },
      { id: 'enr_05', stu: 'usr_stu_02', crs: 'crs_phys_9a', obt: 91, tot: 100, grd: 'A+' },
      { id: 'enr_06', stu: 'usr_stu_03', crs: 'crs_phys_9a', obt: 65, tot: 100, grd: 'C' },
      { id: 'enr_07', stu: 'usr_stu_04', crs: 'crs_chem_9b', obt: 79, tot: 100, grd: 'B' },
      { id: 'enr_08', stu: 'usr_stu_05', crs: 'crs_chem_9b', obt: 84, tot: 100, grd: 'A' },
      { id: 'enr_09', stu: 'usr_stu_06', crs: 'crs_urdu_10a', obt: 92, tot: 100, grd: 'A+' },
      { id: 'enr_10', stu: 'usr_stu_07', crs: 'crs_urdu_10a', obt: 76, tot: 100, grd: 'B' },
      { id: 'enr_11', stu: 'usr_stu_08', crs: 'crs_urdu_10a', obt: 85, tot: 100, grd: 'A' },
    ];

    for (const e of enrollments) {
      await connection.execute(
        `INSERT INTO enrollments (id, student_id, course_id, marks_obtained, total_marks, grade)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           marks_obtained = VALUES(marks_obtained),
           grade = VALUES(grade)`,
        [e.id, e.stu, e.crs, e.obt, e.tot, e.grd]
      );
    }

    // 5. Daily Attendance records (past 3 days)
    const dates = ['2026-12-19', '2026-12-20', '2026-12-21'];
    const attendanceRows = [
      { id: 'att_01', crs: 'crs_math_9a', stu: 'usr_stu_01', dt: dates[0], st: 'present', rem: '' },
      { id: 'att_02', crs: 'crs_math_9a', stu: 'usr_stu_02', dt: dates[0], st: 'present', rem: '' },
      { id: 'att_03', crs: 'crs_math_9a', stu: 'usr_stu_03', dt: dates[0], st: 'absent', rem: 'Sick leave' },
      { id: 'att_04', crs: 'crs_math_9a', stu: 'usr_stu_01', dt: dates[1], st: 'present', rem: '' },
      { id: 'att_05', crs: 'crs_math_9a', stu: 'usr_stu_02', dt: dates[1], st: 'late', rem: 'Bus delay' },
      { id: 'att_06', crs: 'crs_math_9a', stu: 'usr_stu_03', dt: dates[1], st: 'present', rem: '' },
      { id: 'att_07', crs: 'crs_math_9a', stu: 'usr_stu_01', dt: dates[2], st: 'present', rem: '' },
      { id: 'att_08', crs: 'crs_math_9a', stu: 'usr_stu_02', dt: dates[2], st: 'present', rem: '' },
      { id: 'att_09', crs: 'crs_math_9a', stu: 'usr_stu_03', dt: dates[2], st: 'present', rem: '' },
      { id: 'att_10', crs: 'crs_phys_9a', stu: 'usr_stu_01', dt: dates[2], st: 'present', rem: '' },
      { id: 'att_11', crs: 'crs_phys_9a', stu: 'usr_stu_02', dt: dates[2], st: 'present', rem: '' },
      { id: 'att_12', crs: 'crs_phys_9a', stu: 'usr_stu_03', dt: dates[2], st: 'late', rem: '' },
      { id: 'att_13', crs: 'crs_chem_9b', stu: 'usr_stu_04', dt: dates[2], st: 'present', rem: '' },
      { id: 'att_14', crs: 'crs_chem_9b', stu: 'usr_stu_05', dt: dates[2], st: 'absent', rem: '' },
      { id: 'att_15', crs: 'crs_urdu_10a', stu: 'usr_stu_06', dt: dates[2], st: 'present', rem: '' },
      { id: 'att_16', crs: 'crs_urdu_10a', stu: 'usr_stu_07', dt: dates[2], st: 'present', rem: '' },
      { id: 'att_17', crs: 'crs_urdu_10a', stu: 'usr_stu_08', dt: dates[2], st: 'present', rem: '' },
    ];

    for (const a of attendanceRows) {
      await connection.execute(
        `INSERT INTO attendance (id, course_id, student_id, attendance_date, status, remarks, marked_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           status = VALUES(status),
           remarks = VALUES(remarks)`,
        [a.id, a.crs, a.stu, a.dt, a.st, a.rem, teacherId]
      );
    }

    // 6. Fee Dues across paid, partial, pending, and overdue states
    const dues = [
      { id: 'due_01', stu: 'usr_stu_01', cls: 'Grade 9', sec: 'A', en: 'December Tuition Fee', ur: 'ماہانہ فیس دسمبر', due: 4500, paid: 4500, dt: '2026-12-10', st: 'paid' },
      { id: 'due_02', stu: 'usr_stu_02', cls: 'Grade 9', sec: 'A', en: 'December Tuition Fee', ur: 'ماہانہ فیس دسمبر', due: 4500, paid: 2500, dt: '2026-12-28', st: 'partial' },
      { id: 'due_03', stu: 'usr_stu_03', cls: 'Grade 9', sec: 'A', en: 'December Tuition & Lab Fee', ur: 'ماہانہ و لیب فیس', due: 5500, paid: 0, dt: '2026-12-05', st: 'overdue' },
      { id: 'due_04', stu: 'usr_stu_04', cls: 'Grade 9', sec: 'B', en: 'December Tuition Fee', ur: 'ماہانہ فیس دسمبر', due: 4500, paid: 0, dt: '2026-12-30', st: 'pending' },
      { id: 'due_05', stu: 'usr_stu_05', cls: 'Grade 9', sec: 'B', en: 'Annual Exam Fee', ur: 'سالانہ امتحانی فیس', due: 3000, paid: 1500, dt: '2026-12-01', st: 'overdue' },
      { id: 'due_06', stu: 'usr_stu_06', cls: 'Grade 10', sec: 'A', en: 'Board Registration & Tuition', ur: 'بورڈ رجسٹریشن و فیس', due: 6500, paid: 6500, dt: '2026-12-12', st: 'paid' },
      { id: 'due_07', stu: 'usr_stu_07', cls: 'Grade 10', sec: 'A', en: 'December Tuition Fee', ur: 'ماہانہ فیس دسمبر', due: 5000, paid: 0, dt: '2026-12-29', st: 'pending' },
      { id: 'due_08', stu: 'usr_stu_08', cls: 'Grade 10', sec: 'A', en: 'Science Practical Fee', ur: 'سائنس پریکٹیکل فیس', due: 2500, paid: 1000, dt: '2026-12-08', st: 'overdue' },
    ];

    for (const d of dues) {
      await connection.execute(
        `INSERT INTO dues (
           id, student_id, class_name, section, title_en, title_ur,
           amount_due, amount_paid, due_date, status, paid_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           amount_due = VALUES(amount_due),
           amount_paid = VALUES(amount_paid),
           status = VALUES(status)`,
        [d.id, d.stu, d.cls, d.sec, d.en, d.ur, d.due, d.paid, d.dt, d.st, d.st === 'paid' ? new Date() : null]
      );
    }

    // 7. Bilingual Paper Bank (MCQs, Short & Long Questions with Superscript/Subscript)
    const questions = [
      {
        id: 'pb_phys_mcq_01',
        crs: 'crs_phys_9a',
        cls: 'Grade 9',
        cat: 'mcq',
        diff: 'easy',
        marks: 1,
        ur: 'رفتار (Velocity) کی ایس آئی اکائی کیا ہے؟',
        en: 'What is the SI unit of velocity?',
        opts: JSON.stringify([
          { ur: 'm s<sup>-1</sup>', en: 'm s<sup>-1</sup>' },
          { ur: 'm s<sup>-2</sup>', en: 'm s<sup>-2</sup>' },
          { ur: 'kg m s<sup>-1</sup>', en: 'kg m s<sup>-1</sup>' },
          { ur: 'N s', en: 'N s' },
        ]),
        ans: 0,
      },
      {
        id: 'pb_phys_mcq_02',
        crs: 'crs_phys_9a',
        cls: 'Grade 9',
        cat: 'mcq',
        diff: 'medium',
        marks: 1,
        ur: 'آئن سٹائن کی مساوات توانائی اور کمیت کا تعلق کیا ہے؟',
        en: 'Which equation represents Einstein’s mass-energy equivalence?',
        opts: JSON.stringify([
          { ur: 'E = mc', en: 'E = mc' },
          { ur: 'E = mc<sup>2</sup>', en: 'E = mc<sup>2</sup>' },
          { ur: 'F = ma', en: 'F = ma' },
          { ur: 'P = mv', en: 'P = mv' },
        ]),
        ans: 1,
      },
      {
        id: 'pb_phys_short_01',
        crs: 'crs_phys_9a',
        cls: 'Grade 9',
        cat: 'short',
        diff: 'medium',
        marks: 3,
        ur: 'نیوٹن کے حرکت کے دوسرے قانون کی تعریف کریں اور <b>F = ma</b> اخذ کریں۔',
        en: 'Define Newton’s second law of motion and derive <b>F = ma</b>.',
        opts: null,
        ans: null,
      },
      {
        id: 'pb_phys_long_01',
        crs: 'crs_phys_9a',
        cls: 'Grade 9',
        cat: 'long',
        diff: 'hard',
        marks: 5,
        ur: 'حرکت کی دوسری مساوات <b>S = v<sub>i</sub>t + ½at<sup>2</sup></b> گراف کی مدد سے اخذ کریں۔',
        en: 'Derive the second equation of motion <b>S = v<sub>i</sub>t + ½at<sup>2</sup></b> graphically.',
        opts: null,
        ans: null,
      },
      {
        id: 'pb_chem_short_01',
        crs: 'crs_chem_9b',
        cls: 'Grade 9',
        cat: 'short',
        diff: 'easy',
        marks: 2,
        ur: 'پانی (<b>H<sub>2</sub>O</b>) اور کاربن ڈائی آکسائیڈ (<b>CO<sub>2</sub></b>) کا مالیکیولر ماس معلوم کریں۔',
        en: 'Calculate the molecular mass of water (<b>H<sub>2</sub>O</b>) and carbon dioxide (<b>CO<sub>2</sub></b>).',
        opts: null,
        ans: null,
      },
      {
        id: 'pb_math_mcq_01',
        crs: 'crs_math_9a',
        cls: 'Grade 9',
        cat: 'mcq',
        diff: 'medium',
        marks: 1,
        ur: '<b>(a + b)<sup>2</sup></b> کس کے برابر ہے؟',
        en: 'What is the expansion of <b>(a + b)<sup>2</sup></b>?',
        opts: JSON.stringify([
          { ur: 'a<sup>2</sup> + b<sup>2</sup>', en: 'a<sup>2</sup> + b<sup>2</sup>' },
          { ur: 'a<sup>2</sup> + 2ab + b<sup>2</sup>', en: 'a<sup>2</sup> + 2ab + b<sup>2</sup>' },
          { ur: 'a<sup>2</sup> - 2ab + b<sup>2</sup>', en: 'a<sup>2</sup> - 2ab + b<sup>2</sup>' },
          { ur: '2a + 2b', en: '2a + 2b' },
        ]),
        ans: 1,
      },
    ];

    for (const q of questions) {
      await connection.execute(
        `INSERT INTO paper_bank (
           id, course_id, class_name, category, difficulty, marks,
           question_ur, question_en, options_json, correct_option_idx, created_by
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           question_ur = VALUES(question_ur),
           question_en = VALUES(question_en),
           options_json = VALUES(options_json)`,
        [q.id, q.crs, q.cls, q.cat, q.diff, q.marks, q.ur, q.en, q.opts, q.ans, teacherId]
      );
    }

    // 8. Sample Saved Exam + Exam Questions mapping
    await connection.execute(
      `INSERT INTO exams (
         id, title_ur, title_en, course_id, class_name, section,
         exam_date, duration_ur, duration_en, total_marks, language_mode,
         instructions_ur, instructions_en, created_by
       ) VALUES (
         'exm_phys_mid_01',
         'وسط سالہ امتحانی پرچہ - طبیعیات',
         'Mid-Term Examination Paper - Physics',
         'crs_phys_9a',
         'Grade 9',
         'A',
         '2026-12-26',
         '2 گھنٹے',
         '2 Hours',
         10,
         'bilingual',
         'تمام سوالات لازمی ہیں۔',
         'Attempt all questions.',
         ?
       )
       ON DUPLICATE KEY UPDATE total_marks = 10`,
      [teacherId]
    );

    const examQuestionIds = [
      'pb_phys_mcq_01',
      'pb_phys_mcq_02',
      'pb_phys_short_01',
      'pb_phys_long_01',
    ];

    for (let i = 0; i < examQuestionIds.length; i += 1) {
      await connection.execute(
        `INSERT INTO exam_questions (exam_id, question_id, sort_order)
         VALUES ('exm_phys_mid_01', ?, ?)
         ON DUPLICATE KEY UPDATE sort_order = VALUES(sort_order)`,
        [examQuestionIds[i], i + 1]
      );
    }

    // 9. Sample Audit Log Entry
    await connection.execute(
      `INSERT IGNORE INTO audit_logs (id, actor_id, actor_email, actor_role, action, target_summary)
       VALUES ('aud_mock_seed_01', ?, 'supersuper@super.com', 'super_admin', 'MOCK_DATA_SEEDED', 'Populated mock students, courses, attendance, dues, and exam questions')`,
      [teacherId]
    );

    await connection.commit();
    console.log('Mock academic dataset seeded successfully across all tables!');
  } catch (error) {
    await connection.rollback().catch(() => undefined);
    console.error('Mock data seeding failed:', error);
    process.exitCode = 1;
  } finally {
    connection.release();
    await closeDatabaseConnection();
  }
}

seedMockData();

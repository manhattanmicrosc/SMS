import fs from 'fs';
import path from 'path';
import { hashPassword, generateId } from './auth.ts';

export type UserRole = 'super_admin' | 'admin' | 'faculty' | 'teacher' | 'student';
export type UserStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export interface DbUser {
  id: string;
  full_name: string;
  full_name_ur: string;
  email: string;
  password_hash: string;
  role: UserRole;
  status: UserStatus;
  roll_number: string | null;
  class_name: string | null;
  section: string | null;
  phone: string | null;
  guardian_name: string | null;
  subject_specialty: string | null;
  token_version: number;
  created_at: string;
  approved_at: string | null;
  approved_by: string | null;
}

export interface DbCourse {
  id: string;
  code: string;
  title_en: string;
  title_ur: string;
  class_name: string;
  section: string;
  credit_hours: number;
  schedule_day: string;
  schedule_time: string;
  room: string;
  teacher_id: string | null;
  created_at: string;
}

export interface DbEnrollment {
  id: string;
  student_id: string;
  course_id: string;
  marks_obtained: number;
  total_marks: number;
  grade: string;
  enrolled_at: string;
}

export interface DbAttendance {
  id: string;
  course_id: string;
  student_id: string;
  attendance_date: string;
  status: 'present' | 'absent' | 'late';
  remarks: string;
  marked_by: string | null;
  marked_at: string;
}

export interface DbDue {
  id: string;
  student_id: string;
  class_name: string;
  section: string;
  title_en: string;
  title_ur: string;
  amount_due: number;
  amount_paid: number;
  due_date: string;
  status: 'paid' | 'partial' | 'pending' | 'overdue';
  paid_at: string | null;
  created_at: string;
}

export interface DbPaperQuestion {
  id: string;
  course_id: string;
  class_name: string;
  category: 'mcq' | 'short' | 'long';
  difficulty: 'easy' | 'medium' | 'hard';
  marks: number;
  question_ur: string;
  question_en: string;
  options: Array<{ ur: string; en: string }> | null;
  correct_option_idx: number | null;
  created_by: string | null;
  created_at: string;
}

export interface DbExam {
  id: string;
  title_ur: string;
  title_en: string;
  course_id: string;
  class_name: string;
  section: string;
  exam_date: string;
  duration_ur: string;
  duration_en: string;
  total_marks: number;
  language_mode: 'ur' | 'en' | 'bilingual';
  instructions_ur: string;
  instructions_en: string;
  header_override_ur: string;
  header_override_en: string;
  question_ids: string[];
  created_by: string | null;
  created_at: string;
}

export interface DbSchoolSettings {
  id: number;
  school_name_ur: string;
  school_name_en: string;
  tagline_ur: string;
  tagline_en: string;
  address_ur: string;
  address_en: string;
  exam_header_ur: string;
  exam_header_en: string;
  default_time_ur: string;
  default_time_en: string;
  instructions_ur: string;
  instructions_en: string;
  logo_url: string;
  updated_at: string;
}

export interface DbSystemState {
  id: number;
  logins_blocked: boolean;
  db_dropped: boolean;
  system_destroyed: boolean;
  lock_reason_ur: string;
  lock_reason_en: string;
  updated_by: string | null;
  updated_at: string;
}

export interface DbAuditLog {
  id: string;
  actor_id: string | null;
  actor_email: string;
  actor_role: string;
  action: string;
  target_summary: string;
  created_at: string;
}

export interface DatabaseSchema {
  system_state: DbSystemState;
  school_settings: DbSchoolSettings;
  users: DbUser[];
  courses: DbCourse[];
  enrollments: DbEnrollment[];
  attendance: DbAttendance[];
  dues: DbDue[];
  paper_bank: DbPaperQuestion[];
  exams: DbExam[];
  audit_logs: DbAuditLog[];
}

const DATA_DIR = path.resolve(process.cwd(), 'database');
const DEFAULT_DB_FILE = path.resolve(DATA_DIR, 'sms-db.json');

function resolveDbPath(): string {
  const override = process.env.SMS_DB_PATH;
  if (!override) return DEFAULT_DB_FILE;
  const resolved = path.resolve(process.cwd(), override);
  if (!resolved.startsWith(DATA_DIR + path.sep) && resolved !== DEFAULT_DB_FILE) {
    return DEFAULT_DB_FILE;
  }
  return resolved;
}

export const DB_PATH = resolveDbPath();

export const DEFAULT_LOGO_PATH = '/src/assets/images/default_school_crest_1797661240180.jpg';

export function computeGrade(obtained: number, total: number): string {
  if (!total || total <= 0) return 'N/A';
  const pct = (obtained / total) * 100;
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B';
  if (pct >= 60) return 'C';
  if (pct >= 50) return 'D';
  return 'F';
}

export function getSuperAdminConfig() {
  return {
    email: (process.env.SUPER_ADMIN_EMAIL || 'supersuper@super.com').trim().toLowerCase(),
    password: process.env.SUPER_ADMIN_PASSWORD || 'supersuper',
  };
}

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

function daysFromNow(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

export function createSeedDatabase(existingSuperAdmin?: DbUser): DatabaseSchema {
  const now = new Date().toISOString();
  const saConfig = getSuperAdminConfig();

  const superAdmin: DbUser = existingSuperAdmin
    ? { ...existingSuperAdmin, role: 'super_admin', status: 'approved' }
    : {
        id: 'usr_super_admin',
        full_name: 'Super Administrator',
        full_name_ur: 'سپر منتظمِ اعلیٰ',
        email: saConfig.email,
        password_hash: hashPassword(saConfig.password),
        role: 'super_admin',
        status: 'approved',
        roll_number: null,
        class_name: null,
        section: null,
        phone: '+92-300-0000001',
        guardian_name: null,
        subject_specialty: 'Platform Governance',
        token_version: 1,
        created_at: now,
        approved_at: now,
        approved_by: null,
      };

  const adminUser: DbUser = {
    id: 'usr_admin_1',
    full_name: 'Dr. Kamran Siddiqui',
    full_name_ur: 'ڈاکٹر کامران صدیقی',
    email: 'admin@alqalam.edu.pk',
    password_hash: hashPassword('Admin@123'),
    role: 'admin',
    status: 'approved',
    roll_number: null,
    class_name: null,
    section: null,
    phone: '+92-300-5551001',
    guardian_name: null,
    subject_specialty: 'Administration',
    token_version: 1,
    created_at: now,
    approved_at: now,
    approved_by: superAdmin.id,
  };

  const facultyUser: DbUser = {
    id: 'usr_faculty_1',
    full_name: 'Prof. Ayesha Mahmood',
    full_name_ur: 'پروفیسر عائشہ محمود',
    email: 'faculty@alqalam.edu.pk',
    password_hash: hashPassword('Faculty@123'),
    role: 'faculty',
    status: 'approved',
    roll_number: null,
    class_name: null,
    section: null,
    phone: '+92-300-5551002',
    guardian_name: null,
    subject_specialty: 'Academic Coordinator',
    token_version: 1,
    created_at: now,
    approved_at: now,
    approved_by: adminUser.id,
  };

  const teacher1: DbUser = {
    id: 'usr_teacher_1',
    full_name: 'Tariq Jamil Qureshi',
    full_name_ur: 'طارق جمیل قریشی',
    email: 'teacher@alqalam.edu.pk',
    password_hash: hashPassword('Teacher@123'),
    role: 'teacher',
    status: 'approved',
    roll_number: null,
    class_name: null,
    section: null,
    phone: '+92-301-5552001',
    guardian_name: null,
    subject_specialty: 'Mathematics & Physics',
    token_version: 1,
    created_at: now,
    approved_at: now,
    approved_by: adminUser.id,
  };

  const teacher2: DbUser = {
    id: 'usr_teacher_2',
    full_name: 'Saima Farooq',
    full_name_ur: 'صائمہ فاروق',
    email: 'saima@alqalam.edu.pk',
    password_hash: hashPassword('Teacher@123'),
    role: 'teacher',
    status: 'approved',
    roll_number: null,
    class_name: null,
    section: null,
    phone: '+92-301-5552002',
    guardian_name: null,
    subject_specialty: 'Urdu Literature & Islamiyat',
    token_version: 1,
    created_at: now,
    approved_at: now,
    approved_by: adminUser.id,
  };

  const teacher3: DbUser = {
    id: 'usr_teacher_3',
    full_name: 'Bilal Hassan',
    full_name_ur: 'بلال حسن',
    email: 'bilal@alqalam.edu.pk',
    password_hash: hashPassword('Teacher@123'),
    role: 'teacher',
    status: 'approved',
    roll_number: null,
    class_name: null,
    section: null,
    phone: '+92-301-5552003',
    guardian_name: null,
    subject_specialty: 'Computer Science & English',
    token_version: 1,
    created_at: now,
    approved_at: now,
    approved_by: adminUser.id,
  };

  // Pending signup requests for Admin Approval Queue
  const pending1: DbUser = {
    id: 'usr_pending_1',
    full_name: 'Hina Khalid',
    full_name_ur: 'حنا خالد',
    email: 'hina.khalid@alqalam.edu.pk',
    password_hash: hashPassword('Welcome@123'),
    role: 'teacher',
    status: 'pending',
    roll_number: null,
    class_name: null,
    section: null,
    phone: '+92-333-4445511',
    guardian_name: null,
    subject_specialty: 'Chemistry',
    token_version: 1,
    created_at: daysAgo(1) + 'T09:15:00.000Z',
    approved_at: null,
    approved_by: null,
  };

  const pending2: DbUser = {
    id: 'usr_pending_2',
    full_name: 'Zeeshan Anwar',
    full_name_ur: 'ذیشان انور',
    email: 'zeeshan.anwar@alqalam.edu.pk',
    password_hash: hashPassword('Welcome@123'),
    role: 'faculty',
    status: 'pending',
    roll_number: null,
    class_name: null,
    section: null,
    phone: '+92-321-8899004',
    guardian_name: null,
    subject_specialty: 'Exams Coordinator',
    token_version: 1,
    created_at: daysAgo(0) + 'T08:00:00.000Z',
    approved_at: null,
    approved_by: null,
  };

  const studentSeeds = [
    { id: 'stu_1', roll: 'AQ-09A-01', name: 'Ahmed Raza', ur: 'احمد رضا', cls: 'Grade 9', sec: 'A', guardian: 'M. Raza' },
    { id: 'stu_2', roll: 'AQ-09A-02', name: 'Fatima Zahra', ur: 'فاطمہ زہرا', cls: 'Grade 9', sec: 'A', guardian: 'Syed Ali' },
    { id: 'stu_3', roll: 'AQ-09A-03', name: 'Hamza Tariq', ur: 'حمزہ طارق', cls: 'Grade 9', sec: 'A', guardian: 'Tariq Mehmood' },
    { id: 'stu_4', roll: 'AQ-09A-04', name: 'Maryam Noor', ur: 'مریم نور', cls: 'Grade 9', sec: 'A', guardian: 'Noorul Huda' },
    { id: 'stu_5', roll: 'AQ-09B-01', name: 'Usman Ghani', ur: 'عثمان غنی', cls: 'Grade 9', sec: 'B', guardian: 'Abdul Ghani' },
    { id: 'stu_6', roll: 'AQ-09B-02', name: 'Zainab Bibi', ur: 'زینب بی بی', cls: 'Grade 9', sec: 'B', guardian: 'Faisal Khan' },
    { id: 'stu_7', roll: 'AQ-09B-03', name: 'Omar Farooq', ur: 'عمر فاروق', cls: 'Grade 9', sec: 'B', guardian: 'Farooq Ahmed' },
    { id: 'stu_8', roll: 'AQ-10A-01', name: 'Amina Malik', ur: 'آمنہ ملک', cls: 'Grade 10', sec: 'A', guardian: 'Malik Nadeem' },
    { id: 'stu_9', roll: 'AQ-10A-02', name: 'Saad Abdullah', ur: 'سعد عبداللہ', cls: 'Grade 10', sec: 'A', guardian: 'Abdullah Shah' },
    { id: 'stu_10', roll: 'AQ-10A-03', name: 'Iqra Saleem', ur: 'اقراء سلیم', cls: 'Grade 10', sec: 'A', guardian: 'M. Saleem' },
    { id: 'stu_11', roll: 'AQ-10B-01', name: 'Danish Akram', ur: 'دانش اکرم', cls: 'Grade 10', sec: 'B', guardian: 'Akram Butt' },
    { id: 'stu_12', roll: 'AQ-10B-02', name: 'Sana Mir', ur: 'ثناء میر', cls: 'Grade 10', sec: 'B', guardian: 'Imran Mir' },
  ];

  const students: DbUser[] = studentSeeds.map((s) => ({
    id: s.id,
    full_name: s.name,
    full_name_ur: s.ur,
    email: `${s.roll.toLowerCase()}@student.alqalam.edu.pk`,
    password_hash: hashPassword('Student@123'),
    role: 'student',
    status: 'approved',
    roll_number: s.roll,
    class_name: s.cls,
    section: s.sec,
    phone: '+92-300-700' + s.roll.slice(-2) + '00',
    guardian_name: s.guardian,
    subject_specialty: null,
    token_version: 1,
    created_at: daysAgo(60) + 'T10:00:00.000Z',
    approved_at: daysAgo(60) + 'T10:00:00.000Z',
    approved_by: adminUser.id,
  }));

  const courses: DbCourse[] = [
    {
      id: 'crs_math_9a',
      code: 'MTH-09A',
      title_en: 'Mathematics (Algebra & Geometry)',
      title_ur: 'ریاضی (الجبرا اور جیومیٹری)',
      class_name: 'Grade 9',
      section: 'A',
      credit_hours: 4,
      schedule_day: 'Mon - Fri',
      schedule_time: '08:30 - 09:20',
      room: 'Hall 101',
      teacher_id: teacher1.id,
      created_at: now,
    },
    {
      id: 'crs_phy_9a',
      code: 'PHY-09A',
      title_en: 'Physics Fundamentals',
      title_ur: 'بنیادی طبیعیات',
      class_name: 'Grade 9',
      section: 'A',
      credit_hours: 4,
      schedule_day: 'Mon - Thu',
      schedule_time: '09:30 - 10:20',
      room: 'Lab 2',
      teacher_id: teacher1.id,
      created_at: now,
    },
    {
      id: 'crs_urd_9b',
      code: 'URD-09B',
      title_en: 'Urdu Literature & Grammar',
      title_ur: 'اردو ادب اور قواعد',
      class_name: 'Grade 9',
      section: 'B',
      credit_hours: 3,
      schedule_day: 'Mon - Fri',
      schedule_time: '10:30 - 11:15',
      room: 'Room 104',
      teacher_id: teacher2.id,
      created_at: now,
    },
    {
      id: 'crs_cs_10a',
      code: 'CSC-10A',
      title_en: 'Computer Science & Algorithms',
      title_ur: 'کمپیوٹر سائنس اور الگورتھم',
      class_name: 'Grade 10',
      section: 'A',
      credit_hours: 4,
      schedule_day: 'Tue - Fri',
      schedule_time: '11:30 - 12:20',
      room: 'CS Lab 1',
      teacher_id: teacher3.id,
      created_at: now,
    },
    {
      id: 'crs_math_10a',
      code: 'MTH-10A',
      title_en: 'Advanced Mathematics',
      title_ur: 'اعلیٰ ریاضی',
      class_name: 'Grade 10',
      section: 'A',
      credit_hours: 4,
      schedule_day: 'Mon - Fri',
      schedule_time: '12:30 - 13:20',
      room: 'Hall 201',
      teacher_id: teacher1.id,
      created_at: now,
    },
    {
      id: 'crs_eng_10b',
      code: 'ENG-10B',
      title_en: 'English Composition',
      title_ur: 'انگریزی ادب و انشاء',
      class_name: 'Grade 10',
      section: 'B',
      credit_hours: 3,
      schedule_day: 'Mon - Thu',
      schedule_time: '09:30 - 10:20',
      room: 'Room 205',
      teacher_id: teacher3.id,
      created_at: now,
    },
  ];

  const enrollments: DbEnrollment[] = [
    // Grade 9A in Math & Physics
    { id: 'enr_1', student_id: 'stu_1', course_id: 'crs_math_9a', marks_obtained: 88, total_marks: 100, grade: 'A', enrolled_at: now },
    { id: 'enr_2', student_id: 'stu_2', course_id: 'crs_math_9a', marks_obtained: 94, total_marks: 100, grade: 'A+', enrolled_at: now },
    { id: 'enr_3', student_id: 'stu_3', course_id: 'crs_math_9a', marks_obtained: 67, total_marks: 100, grade: 'C', enrolled_at: now },
    { id: 'enr_4', student_id: 'stu_4', course_id: 'crs_math_9a', marks_obtained: 82, total_marks: 100, grade: 'A', enrolled_at: now },
    { id: 'enr_5', student_id: 'stu_1', course_id: 'crs_phy_9a', marks_obtained: 79, total_marks: 100, grade: 'B', enrolled_at: now },
    { id: 'enr_6', student_id: 'stu_2', course_id: 'crs_phy_9a', marks_obtained: 91, total_marks: 100, grade: 'A+', enrolled_at: now },
    { id: 'enr_7', student_id: 'stu_3', course_id: 'crs_phy_9a', marks_obtained: 58, total_marks: 100, grade: 'D', enrolled_at: now },
    { id: 'enr_8', student_id: 'stu_4', course_id: 'crs_phy_9a', marks_obtained: 85, total_marks: 100, grade: 'A', enrolled_at: now },
    // Grade 9B in Urdu
    { id: 'enr_9', student_id: 'stu_5', course_id: 'crs_urd_9b', marks_obtained: 76, total_marks: 100, grade: 'B', enrolled_at: now },
    { id: 'enr_10', student_id: 'stu_6', course_id: 'crs_urd_9b', marks_obtained: 89, total_marks: 100, grade: 'A', enrolled_at: now },
    { id: 'enr_11', student_id: 'stu_7', course_id: 'crs_urd_9b', marks_obtained: 71, total_marks: 100, grade: 'B', enrolled_at: now },
    // Grade 10A in CS & Adv Math
    { id: 'enr_12', student_id: 'stu_8', course_id: 'crs_cs_10a', marks_obtained: 95, total_marks: 100, grade: 'A+', enrolled_at: now },
    { id: 'enr_13', student_id: 'stu_9', course_id: 'crs_cs_10a', marks_obtained: 84, total_marks: 100, grade: 'A', enrolled_at: now },
    { id: 'enr_14', student_id: 'stu_10', course_id: 'crs_cs_10a', marks_obtained: 73, total_marks: 100, grade: 'B', enrolled_at: now },
    { id: 'enr_15', student_id: 'stu_8', course_id: 'crs_math_10a', marks_obtained: 92, total_marks: 100, grade: 'A+', enrolled_at: now },
    { id: 'enr_16', student_id: 'stu_9', course_id: 'crs_math_10a', marks_obtained: 78, total_marks: 100, grade: 'B', enrolled_at: now },
    { id: 'enr_17', student_id: 'stu_10', course_id: 'crs_math_10a', marks_obtained: 64, total_marks: 100, grade: 'C', enrolled_at: now },
    // Grade 10B in English
    { id: 'enr_18', student_id: 'stu_11', course_id: 'crs_eng_10b', marks_obtained: 80, total_marks: 100, grade: 'A', enrolled_at: now },
    { id: 'enr_19', student_id: 'stu_12', course_id: 'crs_eng_10b', marks_obtained: 87, total_marks: 100, grade: 'A', enrolled_at: now },
  ];

  // Deterministic varied attendance across last 8 days
  const attendance: DbAttendance[] = [];
  let attIdx = 1;
  enrollments.forEach((enr, eIdx) => {
    for (let d = 1; d <= 8; d++) {
      let status: 'present' | 'absent' | 'late' = 'present';
      const mod = (eIdx * 3 + d * 7) % 13;
      if (enr.student_id === 'stu_3' && d % 3 === 0) status = 'absent';
      else if (enr.student_id === 'stu_10' && d % 4 === 0) status = 'absent';
      else if (mod === 0) status = 'absent';
      else if (mod === 1 || mod === 5) status = 'late';

      attendance.push({
        id: `att_${attIdx++}`,
        course_id: enr.course_id,
        student_id: enr.student_id,
        attendance_date: daysAgo(d),
        status,
        remarks: status === 'late' ? 'Arrived 10 min late' : status === 'absent' ? 'Uninformed absence' : '',
        marked_by: teacher1.id,
        marked_at: daysAgo(d) + 'T09:00:00.000Z',
      });
    }
  });

  const dues: DbDue[] = [
    { id: 'due_1', student_id: 'stu_1', class_name: 'Grade 9', section: 'A', title_en: 'Term 2 Tuition Fee', title_ur: 'دوسری سہ ماہی ٹیوشن فیس', amount_due: 15000, amount_paid: 15000, due_date: daysAgo(10), status: 'paid', paid_at: daysAgo(12) + 'T11:00:00.000Z', created_at: now },
    { id: 'due_2', student_id: 'stu_2', class_name: 'Grade 9', section: 'A', title_en: 'Term 2 Tuition Fee', title_ur: 'دوسری سہ ماہی ٹیوشن فیس', amount_due: 15000, amount_paid: 15000, due_date: daysAgo(10), status: 'paid', paid_at: daysAgo(15) + 'T10:30:00.000Z', created_at: now },
    { id: 'due_3', student_id: 'stu_3', class_name: 'Grade 9', section: 'A', title_en: 'Term 2 Tuition Fee', title_ur: 'دوسری سہ ماہی ٹیوشن فیس', amount_due: 15000, amount_paid: 6000, due_date: daysAgo(5), status: 'overdue', paid_at: null, created_at: now },
    { id: 'due_4', student_id: 'stu_4', class_name: 'Grade 9', section: 'A', title_en: 'Term 2 Tuition & Lab Fee', title_ur: 'ٹیوشن اور لیب فیس', amount_due: 18500, amount_paid: 10000, due_date: daysFromNow(10), status: 'partial', paid_at: null, created_at: now },
    { id: 'due_5', student_id: 'stu_5', class_name: 'Grade 9', section: 'B', title_en: 'Term 2 Tuition Fee', title_ur: 'دوسری سہ ماہی ٹیوشن فیس', amount_due: 15000, amount_paid: 0, due_date: daysAgo(3), status: 'overdue', paid_at: null, created_at: now },
    { id: 'due_6', student_id: 'stu_6', class_name: 'Grade 9', section: 'B', title_en: 'Term 2 Tuition Fee', title_ur: 'دوسری سہ ماہی ٹیوشن فیس', amount_due: 15000, amount_paid: 15000, due_date: daysAgo(10), status: 'paid', paid_at: daysAgo(11) + 'T14:00:00.000Z', created_at: now },
    { id: 'due_7', student_id: 'stu_7', class_name: 'Grade 9', section: 'B', title_en: 'Term 2 Tuition Fee', title_ur: 'دوسری سہ ماہی ٹیوشن فیس', amount_due: 15000, amount_paid: 0, due_date: daysFromNow(7), status: 'pending', paid_at: null, created_at: now },
    { id: 'due_8', student_id: 'stu_8', class_name: 'Grade 10', section: 'A', title_en: 'Board Registration & Tuition', title_ur: 'بورڈ رجسٹریشن اور ٹیوشن فیس', amount_due: 22000, amount_paid: 22000, due_date: daysAgo(8), status: 'paid', paid_at: daysAgo(10) + 'T09:45:00.000Z', created_at: now },
    { id: 'due_9', student_id: 'stu_9', class_name: 'Grade 10', section: 'A', title_en: 'Board Registration & Tuition', title_ur: 'بورڈ رجسٹریشن اور ٹیوشن فیس', amount_due: 22000, amount_paid: 12000, due_date: daysFromNow(5), status: 'partial', paid_at: null, created_at: now },
    { id: 'due_10', student_id: 'stu_10', class_name: 'Grade 10', section: 'A', title_en: 'Board Registration & Tuition', title_ur: 'بورڈ رجسٹریشن اور ٹیوشن فیس', amount_due: 22000, amount_paid: 0, due_date: daysAgo(4), status: 'overdue', paid_at: null, created_at: now },
    { id: 'due_11', student_id: 'stu_11', class_name: 'Grade 10', section: 'B', title_en: 'Term 2 Tuition Fee', title_ur: 'دوسری سہ ماہی ٹیوشن فیس', amount_due: 19500, amount_paid: 19500, due_date: daysAgo(10), status: 'paid', paid_at: daysAgo(11) + 'T16:10:00.000Z', created_at: now },
    { id: 'due_12', student_id: 'stu_12', class_name: 'Grade 10', section: 'B', title_en: 'Term 2 Tuition Fee', title_ur: 'دوسری سہ ماہی ٹیوشن فیس', amount_due: 19500, amount_paid: 5000, due_date: daysFromNow(12), status: 'partial', paid_at: null, created_at: now },
  ];

  const paper_bank: DbPaperQuestion[] = [
    // MCQs - Math 9A
    {
      id: 'q_1',
      course_id: 'crs_math_9a',
      class_name: 'Grade 9',
      category: 'mcq',
      difficulty: 'easy',
      marks: 1,
      question_ur: 'درج ذیل میں سے کون سا قالب (Matrix) وحدانی قالب ہے؟',
      question_en: 'Which of the following represents a 2×2 identity matrix?',
      options: [
        { ur: '[1 0 ; 0 1]', en: '[1 0 ; 0 1]' },
        { ur: '[0 0 ; 0 0]', en: '[0 0 ; 0 0]' },
        { ur: '[1 1 ; 1 1]', en: '[1 1 ; 1 1]' },
        { ur: '[2 0 ; 0 2]', en: '[2 0 ; 0 2]' },
      ],
      correct_option_idx: 0,
      created_by: facultyUser.id,
      created_at: now,
    },
    {
      id: 'q_2',
      course_id: 'crs_math_9a',
      class_name: 'Grade 9',
      category: 'mcq',
      difficulty: 'medium',
      marks: 1,
      question_ur: 'اگر log₁₀(x) = 2 ہو تو x کی قیمت کیا ہوگی؟',
      question_en: 'If log₁₀(x) = 2, what is the value of x?',
      options: [
        { ur: '20', en: '20' },
        { ur: '100', en: '100' },
        { ur: '10', en: '10' },
        { ur: '1000', en: '1000' },
      ],
      correct_option_idx: 1,
      created_by: facultyUser.id,
      created_at: now,
    },
    {
      id: 'q_3',
      course_id: 'crs_math_9a',
      class_name: 'Grade 9',
      category: 'mcq',
      difficulty: 'easy',
      marks: 1,
      question_ur: 'مثلث کے اندرونی زاویوں کا مجموعہ کتنا ہوتا ہے؟',
      question_en: 'What is the sum of interior angles of a triangle?',
      options: [
        { ur: '90°', en: '90°' },
        { ur: '180°', en: '180°' },
        { ur: '270°', en: '270°' },
        { ur: '360°', en: '360°' },
      ],
      correct_option_idx: 1,
      created_by: facultyUser.id,
      created_at: now,
    },
    // Short Questions - Math 9A
    {
      id: 'q_4',
      course_id: 'crs_math_9a',
      class_name: 'Grade 9',
      category: 'short',
      difficulty: 'easy',
      marks: 4,
      question_ur: 'مساوات 3x - 5 = 16 کو حل کریں اور اپنے جواب کی تصدیق کریں۔',
      question_en: 'Solve the linear equation 3x - 5 = 16 and verify your solution.',
      options: null,
      correct_option_idx: null,
      created_by: facultyUser.id,
      created_at: now,
    },
    {
      id: 'q_5',
      course_id: 'crs_math_9a',
      class_name: 'Grade 9',
      category: 'short',
      difficulty: 'medium',
      marks: 4,
      question_ur: 'متوازی الاضلاع (Parallelogram) کی دو بنیادی خصوصیات بیان کریں۔',
      question_en: 'State any two fundamental properties of a parallelogram.',
      options: null,
      correct_option_idx: null,
      created_by: facultyUser.id,
      created_at: now,
    },
    {
      id: 'q_6',
      course_id: 'crs_math_9a',
      class_name: 'Grade 9',
      category: 'short',
      difficulty: 'medium',
      marks: 4,
      question_ur: 'تجزی کریں: x² - 9x + 20',
      question_en: 'Factorize the quadratic expression: x² - 9x + 20.',
      options: null,
      correct_option_idx: null,
      created_by: facultyUser.id,
      created_at: now,
    },
    // Long Questions - Math 9A
    {
      id: 'q_7',
      course_id: 'crs_math_9a',
      class_name: 'Grade 9',
      category: 'long',
      difficulty: 'hard',
      marks: 8,
      question_ur: 'کریمر کے اصول (Cramer’s Rule) کی مدد سے درج ذیل ہم زاد مساواتوں کو حل کریں: 2x + y = 5 اور x - 3y = -1۔',
      question_en: 'Solve the following simultaneous linear equations using Cramer’s Rule: 2x + y = 5 and x - 3y = -1.',
      options: null,
      correct_option_idx: null,
      created_by: facultyUser.id,
      created_at: now,
    },
    {
      id: 'q_8',
      course_id: 'crs_math_9a',
      class_name: 'Grade 9',
      category: 'long',
      difficulty: 'hard',
      marks: 8,
      question_ur: 'ثابت کریں کہ اگر کسی قطعہ خط کے دونوں سروں سے مساوی فاصلے پر کوئی نقطہ ہو تو وہ اس قطعہ خط کے عمودی ناصف پر واقع ہوتا ہے۔',
      question_en: 'Prove that any point equidistant from the end points of a line segment lies on the right bisector of that line segment.',
      options: null,
      correct_option_idx: null,
      created_by: facultyUser.id,
      created_at: now,
    },
    // Physics 9A
    {
      id: 'q_9',
      course_id: 'crs_phy_9a',
      class_name: 'Grade 9',
      category: 'mcq',
      difficulty: 'easy',
      marks: 1,
      question_ur: 'طبیعیات میں قوت (Force) کی SI اکائی کیا ہے؟',
      question_en: 'What is the SI unit of Force?',
      options: [
        { ur: 'جول (Joule)', en: 'Joule' },
        { ur: 'نیوٹن (Newton)', en: 'Newton' },
        { ur: 'واٹ (Watt)', en: 'Watt' },
        { ur: 'پاسکل (Pascal)', en: 'Pascal' },
      ],
      correct_option_idx: 1,
      created_by: facultyUser.id,
      created_at: now,
    },
    {
      id: 'q_10',
      course_id: 'crs_phy_9a',
      class_name: 'Grade 9',
      category: 'short',
      difficulty: 'easy',
      marks: 4,
      question_ur: 'سکیلر اور ویکٹر مقداروں میں مثالوں کے ساتھ فرق بیان کریں۔',
      question_en: 'Differentiate between scalar and vector quantities with two examples each.',
      options: null,
      correct_option_idx: null,
      created_by: facultyUser.id,
      created_at: now,
    },
    {
      id: 'q_11',
      course_id: 'crs_phy_9a',
      class_name: 'Grade 9',
      category: 'long',
      difficulty: 'hard',
      marks: 8,
      question_ur: 'نیوٹن کے حرکت کے دوسرے قانون کی وضاحت کریں اور F = ma کا ضابطہ اخذ کریں۔',
      question_en: 'Explain Newton’s Second Law of Motion and derive the mathematical relation F = ma.',
      options: null,
      correct_option_idx: null,
      created_by: facultyUser.id,
      created_at: now,
    },
    // CS 10A
    {
      id: 'q_12',
      course_id: 'crs_cs_10a',
      class_name: 'Grade 10',
      category: 'mcq',
      difficulty: 'medium',
      marks: 1,
      question_ur: 'درج ذیل میں سے کون سا لوپ کم از کم ایک بار ضرور چلتا ہے؟',
      question_en: 'Which loop is guaranteed to execute at least once?',
      options: [
        { ur: 'for loop', en: 'for loop' },
        { ur: 'while loop', en: 'while loop' },
        { ur: 'do-while loop', en: 'do-while loop' },
        { ur: 'switch', en: 'switch' },
      ],
      correct_option_idx: 2,
      created_by: facultyUser.id,
      created_at: now,
    },
    {
      id: 'q_13',
      course_id: 'crs_cs_10a',
      class_name: 'Grade 10',
      category: 'short',
      difficulty: 'medium',
      marks: 4,
      question_ur: 'الگورتھم اور فلو چارٹ میں بنیادی فرق کیا ہے؟',
      question_en: 'What is the fundamental difference between an algorithm and a flowchart?',
      options: null,
      correct_option_idx: null,
      created_by: facultyUser.id,
      created_at: now,
    },
    {
      id: 'q_14',
      course_id: 'crs_cs_10a',
      class_name: 'Grade 10',
      category: 'long',
      difficulty: 'hard',
      marks: 8,
      question_ur: 'ڈیٹا بیس نارملائزیشن کی پہلی تین صورتوں (1NF, 2NF, 3NF) کو مثال سے واضح کریں۔',
      question_en: 'Explain the first three normal forms of relational database normalization (1NF, 2NF, 3NF) with examples.',
      options: null,
      correct_option_idx: null,
      created_by: facultyUser.id,
      created_at: now,
    },
  ];

  const exams: DbExam[] = [
    {
      id: 'exm_1',
      title_ur: 'وسط سالہ امتحان - ریاضی',
      title_en: 'Mid-Term Examination - Mathematics',
      course_id: 'crs_math_9a',
      class_name: 'Grade 9',
      section: 'A',
      exam_date: daysFromNow(7),
      duration_ur: '2 گھنٹے',
      duration_en: '2 Hours',
      total_marks: 19,
      language_mode: 'bilingual',
      instructions_ur: 'تمام سوالات کے جوابات خوش خط تحریر کریں۔ کثیر الانتخابی سوالات پر صرف ایک نشان لگائیں۔',
      instructions_en: 'Attempt all sections neatly. Mark only one option for each multiple-choice question.',
      header_override_ur: '',
      header_override_en: '',
      question_ids: ['q_1', 'q_2', 'q_3', 'q_4', 'q_5', 'q_7'],
      created_by: teacher1.id,
      created_at: now,
    },
  ];

  const school_settings: DbSchoolSettings = {
    id: 1,
    school_name_ur: 'القلم اکیڈمی ہائر سیکنڈری اسکول',
    school_name_en: 'Al-Qalam Academy Higher Secondary School',
    tagline_ur: 'علم، کردار اور جدید تحقیق کا مرکز',
    tagline_en: 'Excellence in Knowledge, Character & Modern Inquiry',
    address_ur: 'گلبرگ III، لاہور، پاکستان',
    address_en: 'Gulberg III, Lahore, Pakistan',
    exam_header_ur: 'سالیانہ / وسط سالہ امتحانی پرچہ',
    exam_header_en: 'Terminal Examination Paper',
    default_time_ur: '2 گھنٹے',
    default_time_en: '2 Hours',
    instructions_ur: 'تمام سوالات لازمی ہیں۔ ہر سوال کے نمبر سامنے درج ہیں۔',
    instructions_en: 'All questions are compulsory. Marks are indicated alongside each question.',
    logo_url: DEFAULT_LOGO_PATH,
    updated_at: now,
  };

  const system_state: DbSystemState = {
    id: 1,
    logins_blocked: false,
    db_dropped: false,
    system_destroyed: false,
    lock_reason_ur: 'سپر ایڈمن کی جانب سے عارضی طور پر لاگ ان معطل کر دیا گیا ہے',
    lock_reason_en: 'Logins are temporarily suspended by the Super Administrator',
    updated_by: null,
    updated_at: now,
  };

  const audit_logs: DbAuditLog[] = [
    {
      id: generateId('aud'),
      actor_id: superAdmin.id,
      actor_email: superAdmin.email,
      actor_role: 'super_admin',
      action: 'SYSTEM_INITIALIZED',
      target_summary: 'Seeded bilingual SMS relational store with initial tables',
      created_at: now,
    },
  ];

  return {
    system_state,
    school_settings,
    users: [superAdmin, adminUser, facultyUser, teacher1, teacher2, teacher3, pending1, pending2, ...students],
    courses,
    enrollments,
    attendance,
    dues,
    paper_bank,
    exams,
    audit_logs,
  };
}

let cachedDb: DatabaseSchema | null = null;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadDb(): DatabaseSchema {
  if (cachedDb) return cachedDb;
  ensureDir();

  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseSchema;
      if (parsed && parsed.system_state && Array.isArray(parsed.users)) {
        cachedDb = parsed;
        return cachedDb;
      }
    } catch {
      // Fallback to fresh seed if file corrupted
    }
  }

  cachedDb = createSeedDatabase();
  saveDb(cachedDb);
  return cachedDb;
}

export function saveDb(db: DatabaseSchema): void {
  ensureDir();
  cachedDb = db;
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

export function appendAudit(
  db: DatabaseSchema,
  actor: { id: string | null; email: string; role: string },
  action: string,
  targetSummary: string
): void {
  db.audit_logs.unshift({
    id: generateId('aud'),
    actor_id: actor.id,
    actor_email: actor.email,
    actor_role: actor.role,
    action,
    target_summary: targetSummary,
    created_at: new Date().toISOString(),
  });
  if (db.audit_logs.length > 200) {
    db.audit_logs = db.audit_logs.slice(0, 200);
  }
}

export function sanitizeUser(u: DbUser) {
  return {
    id: u.id,
    full_name: u.full_name,
    full_name_ur: u.full_name_ur || u.full_name,
    email: u.email,
    role: u.role,
    status: u.status,
    roll_number: u.roll_number,
    class_name: u.class_name,
    section: u.section,
    phone: u.phone,
    guardian_name: u.guardian_name,
    subject_specialty: u.subject_specialty,
    created_at: u.created_at,
    approved_at: u.approved_at,
  };
}

export function getTableCounts(db: DatabaseSchema) {
  return {
    users: db.users.length,
    courses: db.courses.length,
    enrollments: db.enrollments.length,
    attendance: db.attendance.length,
    dues: db.dues.length,
    paper_bank: db.paper_bank.length,
    exams: db.exams.length,
    audit_logs: db.audit_logs.length,
  };
}

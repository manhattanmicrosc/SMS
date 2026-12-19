import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import {
  loadDb,
  saveDb,
  createSeedDatabase,
  appendAudit,
  sanitizeUser,
  computeGrade,
  getTableCounts,
  DEFAULT_LOGO_PATH,
  type DbUser,
  type UserRole,
  type DbDue,
} from './server/db.ts';
import { hashPassword, verifyPassword, signJwt, verifyJwt, generateId } from './server/auth.ts';

dotenv.config();

interface AuthRequest extends Request {
  user?: DbUser;
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '4mb' }));

// Security headers (no X-Frame-Options to preserve iframe preview)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Initialize store cleanly
loadDb();

function isValidImageUrlOrDataUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/src/assets/images/') && !url.includes('..')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(url)) {
    return url.length <= 2_200_000;
  }
  return false;
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required', code: 'AUTH_REQUIRED' });
    return;
  }
  const payload = verifyJwt(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired session token', code: 'TOKEN_INVALID' });
    return;
  }

  const db = loadDb();
  const user = db.users.find((u) => u.id === payload.sub);
  if (!user || user.token_version !== payload.tv) {
    res.status(401).json({ error: 'Session revoked. Please sign in again.', code: 'SESSION_REVOKED' });
    return;
  }

  if (user.role !== 'super_admin') {
    if (db.system_state.system_destroyed) {
      res.status(503).json({
        error: 'System has been destroyed and taken offline by Super Admin.',
        code: 'SYSTEM_DESTROYED',
      });
      return;
    }
    if (db.system_state.logins_blocked) {
      res.status(403).json({
        error: db.system_state.lock_reason_en || 'Login is currently blocked by Super Admin.',
        code: 'LOGINS_BLOCKED',
      });
      return;
    }
    if (user.status !== 'approved') {
      res.status(403).json({ error: 'Account is not approved or is suspended.', code: 'ACCOUNT_DISABLED' });
      return;
    }
  }

  req.user = user;
  next();
}

function requireRole(...roles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Access denied for your role', code: 'FORBIDDEN' });
      return;
    }
    next();
  };
}

function recomputeDueStatus(due: DbDue): DbDue['status'] {
  if (due.amount_paid >= due.amount_due) return 'paid';
  const today = new Date().toISOString().slice(0, 10);
  if (due.due_date < today) return 'overdue';
  if (due.amount_paid > 0) return 'partial';
  return 'pending';
}

function buildStudentAttendanceSummary(db: ReturnType<typeof loadDb>, studentId: string, courseId?: string) {
  const records = db.attendance.filter(
    (a) => a.student_id === studentId && (!courseId || a.course_id === courseId)
  );
  const present = records.filter((r) => r.status === 'present').length;
  const late = records.filter((r) => r.status === 'late').length;
  const absent = records.filter((r) => r.status === 'absent').length;
  const total = records.length;
  const percentage = total > 0 ? Math.round(((present + late * 0.5) / total) * 1000) / 10 : 0;
  return { total, present, late, absent, percentage };
}

// ============================================================================
// Public System & Auth Routes
// ============================================================================

app.get('/api/auth/status', (_req, res) => {
  const db = loadDb();
  res.json({
    logins_blocked: db.system_state.logins_blocked,
    db_dropped: db.system_state.db_dropped,
    system_destroyed: db.system_state.system_destroyed,
    lock_reason_ur: db.system_state.lock_reason_ur,
    lock_reason_en: db.system_state.lock_reason_en,
    school_settings: {
      school_name_ur: db.school_settings.school_name_ur,
      school_name_en: db.school_settings.school_name_en,
      tagline_ur: db.school_settings.tagline_ur,
      tagline_en: db.school_settings.tagline_en,
      logo_url: db.school_settings.logo_url || DEFAULT_LOGO_PATH,
    },
  });
});

app.post('/api/auth/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const db = loadDb();
  const user = db.users.find((u) => u.email.toLowerCase() === email);

  if (!user || !verifyPassword(password, user.password_hash)) {
    // Still give system status context if non-super admin tries during lockdown
    if (db.system_state.system_destroyed && !user) {
      res.status(503).json({
        error: 'System has been destroyed and taken offline by Super Admin.',
        code: 'SYSTEM_DESTROYED',
      });
      return;
    }
    res.status(401).json({ error: 'Invalid email or password.', code: 'INVALID_CREDENTIALS' });
    return;
  }

  if (user.role !== 'super_admin') {
    if (db.system_state.system_destroyed) {
      res.status(503).json({
        error: 'System has been destroyed by Super Admin. Only Super Admin may sign in.',
        code: 'SYSTEM_DESTROYED',
      });
      return;
    }
    if (db.system_state.logins_blocked) {
      res.status(403).json({
        error: db.system_state.lock_reason_en || 'All logins are currently blocked by Super Admin.',
        code: 'LOGINS_BLOCKED',
      });
      return;
    }
    if (user.status === 'pending') {
      res.status(403).json({
        error: 'Your account is pending approval by the Administrator.',
        code: 'PENDING_APPROVAL',
      });
      return;
    }
    if (user.status === 'rejected') {
      res.status(403).json({
        error: 'Your sign-up request was declined by the Administrator.',
        code: 'ACCOUNT_REJECTED',
      });
      return;
    }
    if (user.status === 'suspended') {
      res.status(403).json({
        error: 'Your account has been suspended. Please contact Administration.',
        code: 'ACCOUNT_SUSPENDED',
      });
      return;
    }
  }

  const token = signJwt(user);
  appendAudit(db, { id: user.id, email: user.email, role: user.role }, 'USER_LOGIN', `Authenticated via JWT`);
  saveDb(db);

  res.json({
    token,
    user: sanitizeUser(user),
    system_state: db.system_state,
  });
});

app.post('/api/auth/register', (req, res) => {
  const db = loadDb();
  if (db.system_state.system_destroyed) {
    res.status(503).json({ error: 'System is offline. Registration is unavailable.', code: 'SYSTEM_DESTROYED' });
    return;
  }
  if (db.system_state.logins_blocked) {
    res.status(403).json({ error: 'System is currently locked by Super Admin.', code: 'LOGINS_BLOCKED' });
    return;
  }

  const fullName = String(req.body?.full_name || '').trim();
  const fullNameUr = String(req.body?.full_name_ur || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const requestedRole = String(req.body?.role || 'teacher');
  const phone = String(req.body?.phone || '').trim();
  const subjectSpecialty = String(req.body?.subject_specialty || '').trim();

  if (!fullName || !email || !password) {
    res.status(400).json({ error: 'Full name, email, and password are required.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    return;
  }
  if (!['teacher', 'faculty'].includes(requestedRole)) {
    res.status(400).json({ error: 'Public registration is available for Teacher and Faculty roles only.' });
    return;
  }
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const newUser: DbUser = {
    id: generateId('usr'),
    full_name: fullName,
    full_name_ur: fullNameUr || fullName,
    email,
    password_hash: hashPassword(password),
    role: requestedRole as UserRole,
    status: 'pending',
    roll_number: null,
    class_name: null,
    section: null,
    phone: phone || null,
    guardian_name: null,
    subject_specialty: subjectSpecialty || null,
    token_version: 1,
    created_at: new Date().toISOString(),
    approved_at: null,
    approved_by: null,
  };

  db.users.push(newUser);
  appendAudit(db, { id: newUser.id, email: newUser.email, role: newUser.role }, 'SIGNUP_REQUEST', `Pending ${requestedRole} approval`);
  saveDb(db);

  res.status(201).json({
    message: 'Registration submitted. Your account awaits Admin approval before login.',
    user: sanitizeUser(newUser),
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
  const db = loadDb();
  res.json({
    user: sanitizeUser(req.user!),
    system_state: db.system_state,
  });
});

app.post('/api/auth/change-password', requireAuth, (req: AuthRequest, res) => {
  const currentPassword = String(req.body?.current_password || '');
  const newPassword = String(req.body?.new_password || '');

  if (!currentPassword || !newPassword) {
    res.status(400).json({ error: 'Current password and new password are required.' });
    return;
  }
  if (newPassword.length < 6) {
    res.status(400).json({ error: 'New password must be at least 6 characters long.' });
    return;
  }
  if (currentPassword === newPassword) {
    res.status(400).json({ error: 'New password must differ from current password.' });
    return;
  }

  const db = loadDb();
  const user = db.users.find((u) => u.id === req.user!.id);
  if (!user || !verifyPassword(currentPassword, user.password_hash)) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }

  user.password_hash = hashPassword(newPassword);
  user.token_version += 1;
  appendAudit(db, { id: user.id, email: user.email, role: user.role }, 'PASSWORD_CHANGED', 'Updated password and rotated JWT version');
  saveDb(db);

  const freshToken = signJwt(user);
  res.json({
    message: 'Password updated successfully.',
    token: freshToken,
    user: sanitizeUser(user),
  });
});

// ============================================================================
// School Settings & Exam Header / Logo
// ============================================================================

app.get('/api/settings', requireAuth, (_req, res) => {
  const db = loadDb();
  res.json(db.school_settings);
});

app.put('/api/settings', requireAuth, requireRole('faculty', 'admin', 'super_admin'), (req: AuthRequest, res) => {
  const db = loadDb();
  const b = req.body || {};

  if (b.logo_url !== undefined && b.logo_url !== '' && !isValidImageUrlOrDataUrl(String(b.logo_url))) {
    res.status(400).json({ error: 'Logo must be a PNG, JPEG, or WebP image under 1.5MB.' });
    return;
  }

  db.school_settings = {
    ...db.school_settings,
    school_name_ur: String(b.school_name_ur ?? db.school_settings.school_name_ur).slice(0, 200),
    school_name_en: String(b.school_name_en ?? db.school_settings.school_name_en).slice(0, 200),
    tagline_ur: String(b.tagline_ur ?? db.school_settings.tagline_ur).slice(0, 255),
    tagline_en: String(b.tagline_en ?? db.school_settings.tagline_en).slice(0, 255),
    address_ur: String(b.address_ur ?? db.school_settings.address_ur).slice(0, 255),
    address_en: String(b.address_en ?? db.school_settings.address_en).slice(0, 255),
    exam_header_ur: String(b.exam_header_ur ?? db.school_settings.exam_header_ur).slice(0, 255),
    exam_header_en: String(b.exam_header_en ?? db.school_settings.exam_header_en).slice(0, 255),
    default_time_ur: String(b.default_time_ur ?? db.school_settings.default_time_ur).slice(0, 100),
    default_time_en: String(b.default_time_en ?? db.school_settings.default_time_en).slice(0, 100),
    instructions_ur: String(b.instructions_ur ?? db.school_settings.instructions_ur).slice(0, 1000),
    instructions_en: String(b.instructions_en ?? db.school_settings.instructions_en).slice(0, 1000),
    logo_url: b.logo_url === '' ? DEFAULT_LOGO_PATH : String(b.logo_url ?? db.school_settings.logo_url),
    updated_at: new Date().toISOString(),
  };

  appendAudit(db, { id: req.user!.id, email: req.user!.email, role: req.user!.role }, 'SETTINGS_UPDATED', 'Updated school header and logo');
  saveDb(db);
  res.json(db.school_settings);
});

// ============================================================================
// Teachers & Students
// ============================================================================

app.get('/api/teachers', requireAuth, requireRole('faculty', 'admin', 'super_admin', 'teacher'), (_req, res) => {
  const db = loadDb();
  const teachers = db.users
    .filter((u) => (u.role === 'teacher' || u.role === 'faculty') && u.status === 'approved')
    .map(sanitizeUser);
  res.json(teachers);
});

app.get('/api/students', requireAuth, requireRole('faculty', 'admin', 'super_admin', 'teacher'), (req: AuthRequest, res) => {
  const db = loadDb();
  const courseFilter = String(req.query.course_id || '');
  const classFilter = String(req.query.class_name || '');
  const search = String(req.query.search || '').trim().toLowerCase();
  const sortBy = String(req.query.sort_by || 'roll_number');
  const sortDir = String(req.query.sort_dir || 'asc') === 'desc' ? -1 : 1;

  // Teachers only see students in their assigned courses when requesting scoped list
  const teacherCourseIds =
    req.user!.role === 'teacher'
      ? new Set(db.courses.filter((c) => c.teacher_id === req.user!.id).map((c) => c.id))
      : null;

  let rows = db.users
    .filter((u) => u.role === 'student')
    .map((student) => {
      const enrs = db.enrollments.filter(
        (e) => e.student_id === student.id && (!courseFilter || e.course_id === courseFilter)
      );
      if (teacherCourseIds && !enrs.some((e) => teacherCourseIds.has(e.course_id))) {
        return null;
      }
      if (courseFilter && enrs.length === 0) return null;
      if (classFilter && student.class_name !== classFilter) return null;

      const avgMarks =
        enrs.length > 0
          ? Math.round((enrs.reduce((acc, e) => acc + Number(e.marks_obtained), 0) / enrs.length) * 10) / 10
          : 0;
      const att = buildStudentAttendanceSummary(db, student.id, courseFilter || undefined);
      const studentDues = db.dues.filter((d) => d.student_id === student.id);
      const totalDue = studentDues.reduce((s, d) => s + Number(d.amount_due), 0);
      const totalPaid = studentDues.reduce((s, d) => s + Number(d.amount_paid), 0);

      const courseNames = enrs.map((e) => {
        const c = db.courses.find((x) => x.id === e.course_id);
        return {
          enrollment_id: e.id,
          course_id: e.course_id,
          code: c?.code || '',
          title_en: c?.title_en || '',
          title_ur: c?.title_ur || '',
          marks_obtained: e.marks_obtained,
          total_marks: e.total_marks,
          grade: e.grade,
        };
      });

      return {
        ...sanitizeUser(student),
        avg_marks: avgMarks,
        grade: computeGrade(avgMarks, 100),
        attendance: att,
        total_due: totalDue,
        total_paid: totalPaid,
        pending_dues: Math.max(0, totalDue - totalPaid),
        enrollments: courseNames,
      };
    })
    .filter(Boolean) as Array<any>;

  if (search) {
    rows = rows.filter(
      (r) =>
        r.full_name.toLowerCase().includes(search) ||
        (r.full_name_ur || '').includes(search) ||
        (r.roll_number || '').toLowerCase().includes(search) ||
        r.email.toLowerCase().includes(search)
    );
  }

  rows.sort((a, b) => {
    if (sortBy === 'marks') {
      return (a.avg_marks - b.avg_marks) * sortDir;
    }
    if (sortBy === 'name') {
      return a.full_name.localeCompare(b.full_name) * sortDir;
    }
    if (sortBy === 'attendance') {
      return (a.attendance.percentage - b.attendance.percentage) * sortDir;
    }
    return String(a.roll_number || '').localeCompare(String(b.roll_number || '')) * sortDir;
  });

  res.json(rows);
});

app.post('/api/students', requireAuth, requireRole('faculty', 'admin', 'super_admin'), (req: AuthRequest, res) => {
  const db = loadDb();
  const fullName = String(req.body?.full_name || '').trim();
  const fullNameUr = String(req.body?.full_name_ur || '').trim();
  const rollNumber = String(req.body?.roll_number || '').trim().toUpperCase();
  const className = String(req.body?.class_name || '').trim();
  const section = String(req.body?.section || 'A').trim().toUpperCase();
  const guardianName = String(req.body?.guardian_name || '').trim();
  const phone = String(req.body?.phone || '').trim();

  if (!fullName || !rollNumber || !className) {
    res.status(400).json({ error: 'Student name, roll number, and class are required.' });
    return;
  }
  if (db.users.some((u) => u.roll_number === rollNumber)) {
    res.status(409).json({ error: 'A student with this roll number already exists.' });
    return;
  }

  const email = `${rollNumber.toLowerCase().replace(/[^a-z0-9-]/g, '')}@student.alqalam.edu.pk`;
  const student: DbUser = {
    id: generateId('stu'),
    full_name: fullName,
    full_name_ur: fullNameUr || fullName,
    email,
    password_hash: hashPassword('Student@123'),
    role: 'student',
    status: 'approved',
    roll_number: rollNumber,
    class_name: className,
    section,
    phone: phone || null,
    guardian_name: guardianName || null,
    subject_specialty: null,
    token_version: 1,
    created_at: new Date().toISOString(),
    approved_at: new Date().toISOString(),
    approved_by: req.user!.id,
  };

  db.users.push(student);
  appendAudit(db, { id: req.user!.id, email: req.user!.email, role: req.user!.role }, 'STUDENT_CREATED', `${rollNumber} (${fullName})`);
  saveDb(db);
  res.status(201).json(sanitizeUser(student));
});

// ============================================================================
// Courses & Enrollments
// ============================================================================

app.get('/api/courses', requireAuth, (req: AuthRequest, res) => {
  const db = loadDb();
  const mineOnly = req.query.mine === 'true' && req.user!.role === 'teacher';

  const courses = db.courses
    .filter((c) => !mineOnly || c.teacher_id === req.user!.id)
    .map((c) => {
      const teacher = db.users.find((u) => u.id === c.teacher_id);
      const enrolledCount = db.enrollments.filter((e) => e.course_id === c.id).length;
      const questionCount = db.paper_bank.filter((q) => q.course_id === c.id).length;
      return {
        ...c,
        teacher_name: teacher?.full_name || null,
        teacher_name_ur: teacher?.full_name_ur || teacher?.full_name || null,
        enrolled_count: enrolledCount,
        question_count: questionCount,
      };
    });

  res.json(courses);
});

app.post('/api/courses', requireAuth, requireRole('faculty', 'admin', 'super_admin'), (req: AuthRequest, res) => {
  const db = loadDb();
  const b = req.body || {};
  const code = String(b.code || '').trim().toUpperCase();
  const titleEn = String(b.title_en || '').trim();
  const titleUr = String(b.title_ur || '').trim();
  const className = String(b.class_name || '').trim();
  const section = String(b.section || 'A').trim().toUpperCase();

  if (!code || !titleEn || !className) {
    res.status(400).json({ error: 'Course code, English title, and class are required.' });
    return;
  }
  if (db.courses.some((c) => c.code === code)) {
    res.status(409).json({ error: 'A course with this code already exists.' });
    return;
  }

  const course = {
    id: generateId('crs'),
    code,
    title_en: titleEn,
    title_ur: titleUr || titleEn,
    class_name: className,
    section,
    credit_hours: Math.min(8, Math.max(1, Number(b.credit_hours) || 3)),
    schedule_day: String(b.schedule_day || 'Mon - Fri').trim(),
    schedule_time: String(b.schedule_time || '09:00 - 09:50').trim(),
    room: String(b.room || 'Room 101').trim(),
    teacher_id: b.teacher_id ? String(b.teacher_id) : null,
    created_at: new Date().toISOString(),
  };

  db.courses.push(course);
  appendAudit(db, { id: req.user!.id, email: req.user!.email, role: req.user!.role }, 'COURSE_CREATED', `${code} - ${titleEn}`);
  saveDb(db);
  res.status(201).json(course);
});

app.put('/api/courses/:id', requireAuth, requireRole('faculty', 'admin', 'super_admin'), (req: AuthRequest, res) => {
  const db = loadDb();
  const course = db.courses.find((c) => c.id === req.params.id);
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }
  const b = req.body || {};
  if (b.code !== undefined) course.code = String(b.code).trim().toUpperCase();
  if (b.title_en !== undefined) course.title_en = String(b.title_en).trim();
  if (b.title_ur !== undefined) course.title_ur = String(b.title_ur).trim();
  if (b.class_name !== undefined) course.class_name = String(b.class_name).trim();
  if (b.section !== undefined) course.section = String(b.section).trim().toUpperCase();
  if (b.credit_hours !== undefined) course.credit_hours = Math.min(8, Math.max(1, Number(b.credit_hours) || 3));
  if (b.schedule_day !== undefined) course.schedule_day = String(b.schedule_day).trim();
  if (b.schedule_time !== undefined) course.schedule_time = String(b.schedule_time).trim();
  if (b.room !== undefined) course.room = String(b.room).trim();
  if (b.teacher_id !== undefined) course.teacher_id = b.teacher_id ? String(b.teacher_id) : null;

  appendAudit(db, { id: req.user!.id, email: req.user!.email, role: req.user!.role }, 'COURSE_UPDATED', course.code);
  saveDb(db);
  res.json(course);
});

app.delete('/api/courses/:id', requireAuth, requireRole('faculty', 'admin', 'super_admin'), (req: AuthRequest, res) => {
  const db = loadDb();
  const idx = db.courses.findIndex((c) => c.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }
  const removed = db.courses[idx];
  db.courses.splice(idx, 1);
  db.enrollments = db.enrollments.filter((e) => e.course_id !== removed.id);
  db.attendance = db.attendance.filter((a) => a.course_id !== removed.id);
  db.paper_bank = db.paper_bank.filter((q) => q.course_id !== removed.id);
  db.exams = db.exams.filter((x) => x.course_id !== removed.id);
  appendAudit(db, { id: req.user!.id, email: req.user!.email, role: req.user!.role }, 'COURSE_DELETED', removed.code);
  saveDb(db);
  res.json({ ok: true });
});

app.get('/api/enrollments', requireAuth, (req, res) => {
  const db = loadDb();
  const courseId = String(req.query.course_id || '');
  const list = db.enrollments
    .filter((e) => !courseId || e.course_id === courseId)
    .map((e) => {
      const stu = db.users.find((u) => u.id === e.student_id);
      const crs = db.courses.find((c) => c.id === e.course_id);
      return {
        ...e,
        student: stu ? sanitizeUser(stu) : null,
        course: crs || null,
        attendance: buildStudentAttendanceSummary(db, e.student_id, e.course_id),
      };
    });
  res.json(list);
});

app.post('/api/enrollments', requireAuth, requireRole('faculty', 'admin', 'super_admin'), (req: AuthRequest, res) => {
  const db = loadDb();
  const studentId = String(req.body?.student_id || '');
  const courseId = String(req.body?.course_id || '');
  if (!studentId || !courseId) {
    res.status(400).json({ error: 'student_id and course_id are required.' });
    return;
  }
  const stu = db.users.find((u) => u.id === studentId && u.role === 'student');
  const crs = db.courses.find((c) => c.id === courseId);
  if (!stu || !crs) {
    res.status(404).json({ error: 'Student or course not found.' });
    return;
  }
  if (db.enrollments.some((e) => e.student_id === studentId && e.course_id === courseId)) {
    res.status(409).json({ error: 'Student is already enrolled in this course.' });
    return;
  }

  const total = Math.max(1, Number(req.body?.total_marks) || 100);
  const obtained = Math.min(total, Math.max(0, Number(req.body?.marks_obtained) || 0));
  const enr = {
    id: generateId('enr'),
    student_id: studentId,
    course_id: courseId,
    marks_obtained: obtained,
    total_marks: total,
    grade: computeGrade(obtained, total),
    enrolled_at: new Date().toISOString(),
  };
  db.enrollments.push(enr);
  appendAudit(db, { id: req.user!.id, email: req.user!.email, role: req.user!.role }, 'STUDENT_ENROLLED', `${stu.roll_number} -> ${crs.code}`);
  saveDb(db);
  res.status(201).json(enr);
});

app.patch('/api/enrollments/:id', requireAuth, requireRole('faculty', 'teacher', 'admin', 'super_admin'), (req: AuthRequest, res) => {
  const db = loadDb();
  const enr = db.enrollments.find((e) => e.id === req.params.id);
  if (!enr) {
    res.status(404).json({ error: 'Enrollment not found.' });
    return;
  }
  if (req.body?.total_marks !== undefined) {
    enr.total_marks = Math.max(1, Number(req.body.total_marks) || 100);
  }
  if (req.body?.marks_obtained !== undefined) {
    enr.marks_obtained = Math.min(enr.total_marks, Math.max(0, Number(req.body.marks_obtained) || 0));
  }
  enr.grade = computeGrade(enr.marks_obtained, enr.total_marks);
  saveDb(db);
  res.json(enr);
});

app.delete('/api/enrollments/:id', requireAuth, requireRole('faculty', 'admin', 'super_admin'), (req: AuthRequest, res) => {
  const db = loadDb();
  const idx = db.enrollments.findIndex((e) => e.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Enrollment not found.' });
    return;
  }
  db.enrollments.splice(idx, 1);
  saveDb(db);
  res.json({ ok: true });
});

// ============================================================================
// Attendance
// ============================================================================

app.get('/api/attendance/sheet', requireAuth, requireRole('teacher', 'faculty', 'admin', 'super_admin'), (req: AuthRequest, res) => {
  const db = loadDb();
  const courseId = String(req.query.course_id || '');
  const date = String(req.query.date || new Date().toISOString().slice(0, 10));

  if (!courseId) {
    res.status(400).json({ error: 'course_id is required.' });
    return;
  }

  const course = db.courses.find((c) => c.id === courseId);
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }

  if (req.user!.role === 'teacher' && course.teacher_id !== req.user!.id) {
    res.status(403).json({ error: 'You are not assigned to this course.' });
    return;
  }

  const enrolled = db.enrollments.filter((e) => e.course_id === courseId);
  const roster = enrolled
    .map((e) => {
      const stu = db.users.find((u) => u.id === e.student_id);
      if (!stu) return null;
      const existing = db.attendance.find(
        (a) => a.course_id === courseId && a.student_id === stu.id && a.attendance_date === date
      );
      const summary = buildStudentAttendanceSummary(db, stu.id, courseId);
      return {
        student_id: stu.id,
        full_name: stu.full_name,
        full_name_ur: stu.full_name_ur,
        roll_number: stu.roll_number,
        class_name: stu.class_name,
        section: stu.section,
        status: existing?.status || 'present',
        remarks: existing?.remarks || '',
        already_marked: Boolean(existing),
        summary,
      };
    })
    .filter(Boolean) as Array<any>;

  roster.sort((a, b) => String(a.roll_number || '').localeCompare(String(b.roll_number || '')));
  res.json({ course, date, roster });
});

app.post('/api/attendance/bulk', requireAuth, requireRole('teacher', 'faculty', 'admin', 'super_admin'), (req: AuthRequest, res) => {
  const db = loadDb();
  const courseId = String(req.body?.course_id || '');
  const date = String(req.body?.date || new Date().toISOString().slice(0, 10));
  const records = Array.isArray(req.body?.records) ? req.body.records : [];

  if (!courseId || !/^\d{4}-\d{2}-\d{2}$/.test(date) || records.length === 0) {
    res.status(400).json({ error: 'Valid course_id, date (YYYY-MM-DD), and records array are required.' });
    return;
  }

  const course = db.courses.find((c) => c.id === courseId);
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }
  if (req.user!.role === 'teacher' && course.teacher_id !== req.user!.id) {
    res.status(403).json({ error: 'You are not assigned to this course.' });
    return;
  }

  let savedCount = 0;
  const now = new Date().toISOString();

  for (const r of records) {
    const studentId = String(r?.student_id || '');
    const status = String(r?.status || 'present');
    const remarks = String(r?.remarks || '').slice(0, 200);
    if (!studentId || !['present', 'absent', 'late'].includes(status)) continue;

    const existing = db.attendance.find(
      (a) => a.course_id === courseId && a.student_id === studentId && a.attendance_date === date
    );
    if (existing) {
      existing.status = status as 'present' | 'absent' | 'late';
      existing.remarks = remarks;
      existing.marked_by = req.user!.id;
      existing.marked_at = now;
    } else {
      db.attendance.push({
        id: generateId('att'),
        course_id: courseId,
        student_id: studentId,
        attendance_date: date,
        status: status as 'present' | 'absent' | 'late',
        remarks,
        marked_by: req.user!.id,
        marked_at: now,
      });
    }
    savedCount += 1;
  }

  appendAudit(db, { id: req.user!.id, email: req.user!.email, role: req.user!.role }, 'ATTENDANCE_SAVED', `${course.code} on ${date} (${savedCount} students)`);
  saveDb(db);
  res.json({ ok: true, saved_count: savedCount });
});

app.get('/api/attendance/summary', requireAuth, requireRole('faculty', 'admin', 'super_admin', 'teacher'), (req: AuthRequest, res) => {
  const db = loadDb();
  const courseId = String(req.query.course_id || '');
  const classFilter = String(req.query.class_name || '');

  const students = db.users.filter(
    (u) => u.role === 'student' && (!classFilter || u.class_name === classFilter)
  );

  const summary = students
    .map((s) => {
      const enrolledInCourse = courseId
        ? db.enrollments.some((e) => e.student_id === s.id && e.course_id === courseId)
        : true;
      if (!enrolledInCourse) return null;
      const stats = buildStudentAttendanceSummary(db, s.id, courseId || undefined);
      return {
        student_id: s.id,
        full_name: s.full_name,
        full_name_ur: s.full_name_ur,
        roll_number: s.roll_number,
        class_name: s.class_name,
        section: s.section,
        ...stats,
      };
    })
    .filter(Boolean) as Array<any>;

  const avgPercentage =
    summary.length > 0
      ? Math.round((summary.reduce((acc, s) => acc + s.percentage, 0) / summary.length) * 10) / 10
      : 0;

  res.json({ avg_percentage: avgPercentage, students: summary });
});

// ============================================================================
// Dues Management & Hierarchical Dues Tree (Class -> Section -> Student)
// ============================================================================

app.get('/api/dues', requireAuth, requireRole('faculty', 'admin', 'super_admin'), (_req, res) => {
  const db = loadDb();
  let totalDue = 0;
  let totalCollected = 0;
  let totalPending = 0;
  let overdueCount = 0;

  const classMap = new Map<string, any>();

  for (const d of db.dues) {
    const stu = db.users.find((u) => u.id === d.student_id);
    const amountDue = Number(d.amount_due) || 0;
    const amountPaid = Number(d.amount_paid) || 0;
    const remaining = Math.max(0, amountDue - amountPaid);
    const effectiveStatus = recomputeDueStatus(d);

    totalDue += amountDue;
    totalCollected += amountPaid;
    totalPending += remaining;
    if (effectiveStatus === 'overdue') overdueCount += 1;

    if (!classMap.has(d.class_name)) {
      classMap.set(d.class_name, {
        class_name: d.class_name,
        total_due: 0,
        total_collected: 0,
        total_pending: 0,
        sections: new Map<string, any>(),
      });
    }
    const clsNode = classMap.get(d.class_name);
    clsNode.total_due += amountDue;
    clsNode.total_collected += amountPaid;
    clsNode.total_pending += remaining;

    if (!clsNode.sections.has(d.section)) {
      clsNode.sections.set(d.section, {
        section: d.section,
        total_due: 0,
        total_collected: 0,
        total_pending: 0,
        students: [],
      });
    }
    const secNode = clsNode.sections.get(d.section);
    secNode.total_due += amountDue;
    secNode.total_collected += amountPaid;
    secNode.total_pending += remaining;
    secNode.students.push({
      ...d,
      status: effectiveStatus,
      remaining,
      student_name: stu?.full_name || 'Unknown',
      student_name_ur: stu?.full_name_ur || stu?.full_name || 'نامعلوم',
      roll_number: stu?.roll_number || '',
      guardian_name: stu?.guardian_name || '',
    });
  }

  const tree = Array.from(classMap.values())
    .sort((a, b) => a.class_name.localeCompare(b.class_name))
    .map((cls) => ({
      class_name: cls.class_name,
      total_due: cls.total_due,
      total_collected: cls.total_collected,
      total_pending: cls.total_pending,
      sections: Array.from(cls.sections.values())
        .sort((a: any, b: any) => a.section.localeCompare(b.section))
        .map((sec: any) => ({
          ...sec,
          students: sec.students.sort((a: any, b: any) =>
            String(a.roll_number).localeCompare(String(b.roll_number))
          ),
        })),
    }));

  res.json({
    totals: { total_due: totalDue, total_collected: totalCollected, total_pending: totalPending, overdue_count: overdueCount },
    tree,
  });
});

app.get('/api/dues/alerts', requireAuth, requireRole('teacher', 'faculty', 'admin', 'super_admin'), (req: AuthRequest, res) => {
  const db = loadDb();
  let studentIds: Set<string> | null = null;
  if (req.user!.role === 'teacher') {
    const courseIds = new Set(db.courses.filter((c) => c.teacher_id === req.user!.id).map((c) => c.id));
    studentIds = new Set(db.enrollments.filter((e) => courseIds.has(e.course_id)).map((e) => e.student_id));
  }

  const alerts = db.dues
    .filter((d) => (!studentIds || studentIds.has(d.student_id)) && d.amount_paid < d.amount_due)
    .map((d) => {
      const stu = db.users.find((u) => u.id === d.student_id);
      return {
        ...d,
        status: recomputeDueStatus(d),
        remaining: Math.max(0, d.amount_due - d.amount_paid),
        student_name: stu?.full_name || 'Unknown',
        student_name_ur: stu?.full_name_ur || stu?.full_name || '',
        roll_number: stu?.roll_number || '',
      };
    })
    .sort((a, b) => (a.status === 'overdue' ? -1 : b.status === 'overdue' ? 1 : b.remaining - a.remaining));

  res.json(alerts);
});

app.post('/api/dues', requireAuth, requireRole('faculty', 'admin', 'super_admin'), (req: AuthRequest, res) => {
  const db = loadDb();
  const studentId = String(req.body?.student_id || '');
  const stu = db.users.find((u) => u.id === studentId && u.role === 'student');
  if (!stu) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }

  const amountDue = Math.max(0, Number(req.body?.amount_due) || 0);
  const amountPaid = Math.min(amountDue, Math.max(0, Number(req.body?.amount_paid) || 0));
  const dueDate = String(req.body?.due_date || new Date().toISOString().slice(0, 10));

  if (amountDue <= 0) {
    res.status(400).json({ error: 'Fee amount must be greater than zero.' });
    return;
  }

  const due: DbDue = {
    id: generateId('due'),
    student_id: stu.id,
    class_name: stu.class_name || 'Grade 9',
    section: stu.section || 'A',
    title_en: String(req.body?.title_en || 'Tuition Fee Challan').trim(),
    title_ur: String(req.body?.title_ur || 'ٹیوشن فیس چالان').trim(),
    amount_due: amountDue,
    amount_paid: amountPaid,
    due_date: dueDate,
    status: 'pending',
    paid_at: amountPaid >= amountDue ? new Date().toISOString() : null,
    created_at: new Date().toISOString(),
  };
  due.status = recomputeDueStatus(due);
  db.dues.push(due);
  appendAudit(db, { id: req.user!.id, email: req.user!.email, role: req.user!.role }, 'DUE_CREATED', `${stu.roll_number}: PKR ${amountDue}`);
  saveDb(db);
  res.status(201).json(due);
});

app.patch('/api/dues/:id/pay', requireAuth, requireRole('faculty', 'admin', 'super_admin'), (req: AuthRequest, res) => {
  const db = loadDb();
  const due = db.dues.find((d) => d.id === req.params.id);
  if (!due) {
    res.status(404).json({ error: 'Fee record not found.' });
    return;
  }
  const payment = Number(req.body?.amount);
  if (!Number.isFinite(payment) || payment <= 0) {
    res.status(400).json({ error: 'Payment amount must be a positive number.' });
    return;
  }
  due.amount_paid = Math.min(due.amount_due, due.amount_paid + payment);
  due.status = recomputeDueStatus(due);
  if (due.status === 'paid') {
    due.paid_at = new Date().toISOString();
  }
  appendAudit(db, { id: req.user!.id, email: req.user!.email, role: req.user!.role }, 'FEE_PAYMENT_RECORDED', `${due.id}: +PKR ${payment}`);
  saveDb(db);
  res.json(due);
});

// ============================================================================
// Paper Bank & Exam Generator
// ============================================================================

app.get('/api/paper-bank', requireAuth, (req, res) => {
  const db = loadDb();
  const courseId = String(req.query.course_id || '');
  const category = String(req.query.category || '');
  const className = String(req.query.class_name || '');

  const list = db.paper_bank
    .filter(
      (q) =>
        (!courseId || q.course_id === courseId) &&
        (!category || q.category === category) &&
        (!className || q.class_name === className)
    )
    .map((q) => {
      const course = db.courses.find((c) => c.id === q.course_id);
      return {
        ...q,
        course_code: course?.code || '',
        course_title_en: course?.title_en || '',
        course_title_ur: course?.title_ur || '',
      };
    });

  res.json(list);
});

app.post('/api/paper-bank', requireAuth, requireRole('faculty', 'admin', 'super_admin', 'teacher'), (req: AuthRequest, res) => {
  const db = loadDb();
  const b = req.body || {};
  const courseId = String(b.course_id || '');
  const course = db.courses.find((c) => c.id === courseId);
  if (!course) {
    res.status(404).json({ error: 'Selected course not found.' });
    return;
  }
  const category = String(b.category || 'mcq');
  if (!['mcq', 'short', 'long'].includes(category)) {
    res.status(400).json({ error: 'Category must be mcq, short, or long.' });
    return;
  }
  const questionUr = String(b.question_ur || '').trim();
  const questionEn = String(b.question_en || '').trim();
  if (!questionUr && !questionEn) {
    res.status(400).json({ error: 'Please provide question text in Urdu or English.' });
    return;
  }

  let options: Array<{ ur: string; en: string }> | null = null;
  let correctIdx: number | null = null;
  if (category === 'mcq') {
    const rawOpts = Array.isArray(b.options) ? b.options : [];
    options = [0, 1, 2, 3].map((i) => ({
      ur: String(rawOpts[i]?.ur || '').trim(),
      en: String(rawOpts[i]?.en || '').trim(),
    }));
    correctIdx = Math.min(3, Math.max(0, Number(b.correct_option_idx) || 0));
  }

  const item = {
    id: generateId('q'),
    course_id: course.id,
    class_name: course.class_name,
    category: category as 'mcq' | 'short' | 'long',
    difficulty: (['easy', 'medium', 'hard'].includes(b.difficulty) ? b.difficulty : 'medium') as 'easy' | 'medium' | 'hard',
    marks: Math.max(1, Number(b.marks) || (category === 'mcq' ? 1 : category === 'short' ? 4 : 8)),
    question_ur: questionUr || questionEn,
    question_en: questionEn || questionUr,
    options,
    correct_option_idx: correctIdx,
    created_by: req.user!.id,
    created_at: new Date().toISOString(),
  };

  db.paper_bank.unshift(item);
  appendAudit(db, { id: req.user!.id, email: req.user!.email, role: req.user!.role }, 'QUESTION_ADDED', `${course.code} (${category})`);
  saveDb(db);
  res.status(201).json(item);
});

app.delete('/api/paper-bank/:id', requireAuth, requireRole('faculty', 'admin', 'super_admin'), (req: AuthRequest, res) => {
  const db = loadDb();
  const idx = db.paper_bank.findIndex((q) => q.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Question not found.' });
    return;
  }
  db.paper_bank.splice(idx, 1);
  saveDb(db);
  res.json({ ok: true });
});

app.get('/api/exams', requireAuth, (_req, res) => {
  const db = loadDb();
  const list = db.exams.map((ex) => {
    const course = db.courses.find((c) => c.id === ex.course_id);
    const questions = ex.question_ids
      .map((qid) => db.paper_bank.find((q) => q.id === qid))
      .filter(Boolean);
    return {
      ...ex,
      course_code: course?.code || '',
      course_title_en: course?.title_en || '',
      course_title_ur: course?.title_ur || '',
      questions,
    };
  });
  res.json(list);
});

app.post('/api/exams', requireAuth, requireRole('teacher', 'faculty', 'admin', 'super_admin'), (req: AuthRequest, res) => {
  const db = loadDb();
  const b = req.body || {};
  const course = db.courses.find((c) => c.id === b.course_id);
  if (!course) {
    res.status(404).json({ error: 'Selected course not found.' });
    return;
  }
  const qIds: string[] = Array.isArray(b.question_ids)
    ? b.question_ids.map((id: any) => String(id)).filter((id: string) => db.paper_bank.some((q) => q.id === id))
    : [];
  if (qIds.length === 0) {
    res.status(400).json({ error: 'Select at least one question to generate an exam paper.' });
    return;
  }

  const totalMarks = qIds.reduce((sum, qid) => {
    const q = db.paper_bank.find((x) => x.id === qid);
    return sum + (q ? Number(q.marks) : 0);
  }, 0);

  const exam = {
    id: generateId('exm'),
    title_ur: String(b.title_ur || `${course.title_ur} امتحان`).trim(),
    title_en: String(b.title_en || `${course.title_en} Examination`).trim(),
    course_id: course.id,
    class_name: course.class_name,
    section: course.section,
    exam_date: String(b.exam_date || new Date().toISOString().slice(0, 10)),
    duration_ur: String(b.duration_ur || db.school_settings.default_time_ur),
    duration_en: String(b.duration_en || db.school_settings.default_time_en),
    total_marks: totalMarks,
    language_mode: (['ur', 'en', 'bilingual'].includes(b.language_mode) ? b.language_mode : 'bilingual') as 'ur' | 'en' | 'bilingual',
    instructions_ur: String(b.instructions_ur ?? db.school_settings.instructions_ur),
    instructions_en: String(b.instructions_en ?? db.school_settings.instructions_en),
    header_override_ur: String(b.header_override_ur || ''),
    header_override_en: String(b.header_override_en || ''),
    question_ids: qIds,
    created_by: req.user!.id,
    created_at: new Date().toISOString(),
  };

  db.exams.unshift(exam);
  appendAudit(db, { id: req.user!.id, email: req.user!.email, role: req.user!.role }, 'EXAM_GENERATED', `${exam.title_en} (${totalMarks} marks)`);
  saveDb(db);
  res.status(201).json(exam);
});

app.delete('/api/exams/:id', requireAuth, requireRole('teacher', 'faculty', 'admin', 'super_admin'), (req: AuthRequest, res) => {
  const db = loadDb();
  const idx = db.exams.findIndex((e) => e.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Exam not found.' });
    return;
  }
  db.exams.splice(idx, 1);
  saveDb(db);
  res.json({ ok: true });
});

// ============================================================================
// Admin Routes (Approvals, Role Management, Analytics, SQL Schema)
// ============================================================================

app.get('/api/admin/users', requireAuth, requireRole('admin', 'super_admin'), (_req, res) => {
  const db = loadDb();
  const users = db.users
    .filter((u) => u.role !== 'student')
    .sort((a, b) => (a.status === 'pending' ? -1 : b.status === 'pending' ? 1 : a.full_name.localeCompare(b.full_name)))
    .map(sanitizeUser);
  res.json(users);
});

app.patch('/api/admin/users/:id/approve', requireAuth, requireRole('admin', 'super_admin'), (req: AuthRequest, res) => {
  const db = loadDb();
  const target = db.users.find((u) => u.id === req.params.id);
  if (!target || target.role === 'super_admin') {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  const assignedRole = req.body?.role ? String(req.body.role) : target.role;
  if (!['teacher', 'faculty', 'admin'].includes(assignedRole)) {
    res.status(400).json({ error: 'Invalid role assignment.' });
    return;
  }
  target.role = assignedRole as UserRole;
  target.status = 'approved';
  target.approved_at = new Date().toISOString();
  target.approved_by = req.user!.id;
  appendAudit(db, { id: req.user!.id, email: req.user!.email, role: req.user!.role }, 'USER_APPROVED', `${target.email} as ${assignedRole}`);
  saveDb(db);
  res.json(sanitizeUser(target));
});

app.patch('/api/admin/users/:id/reject', requireAuth, requireRole('admin', 'super_admin'), (req: AuthRequest, res) => {
  const db = loadDb();
  const target = db.users.find((u) => u.id === req.params.id);
  if (!target || target.role === 'super_admin') {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  target.status = 'rejected';
  target.token_version += 1;
  appendAudit(db, { id: req.user!.id, email: req.user!.email, role: req.user!.role }, 'USER_REJECTED', target.email);
  saveDb(db);
  res.json(sanitizeUser(target));
});

app.patch('/api/admin/users/:id/role', requireAuth, requireRole('admin', 'super_admin'), (req: AuthRequest, res) => {
  const db = loadDb();
  const target = db.users.find((u) => u.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (target.role === 'super_admin') {
    res.status(403).json({ error: 'Cannot modify the Super Admin role.' });
    return;
  }
  if (target.id === req.user!.id && req.user!.role !== 'super_admin') {
    res.status(400).json({ error: 'You cannot change your own role.' });
    return;
  }
  const newRole = String(req.body?.role || '');
  if (!['teacher', 'faculty', 'admin'].includes(newRole)) {
    res.status(400).json({ error: 'Role must be teacher, faculty, or admin.' });
    return;
  }
  const prevRole = target.role;
  target.role = newRole as UserRole;
  target.token_version += 1;
  appendAudit(db, { id: req.user!.id, email: req.user!.email, role: req.user!.role }, 'ROLE_CHANGED', `${target.email}: ${prevRole} -> ${newRole}`);
  saveDb(db);
  res.json(sanitizeUser(target));
});

app.patch('/api/admin/users/:id/status', requireAuth, requireRole('admin', 'super_admin'), (req: AuthRequest, res) => {
  const db = loadDb();
  const target = db.users.find((u) => u.id === req.params.id);
  if (!target || target.role === 'super_admin') {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (target.id === req.user!.id) {
    res.status(400).json({ error: 'Cannot suspend your own active account.' });
    return;
  }
  const status = String(req.body?.status || '');
  if (!['approved', 'suspended'].includes(status)) {
    res.status(400).json({ error: 'Status must be approved or suspended.' });
    return;
  }
  target.status = status as 'approved' | 'suspended';
  if (status === 'suspended') target.token_version += 1;
  appendAudit(db, { id: req.user!.id, email: req.user!.email, role: req.user!.role }, 'STATUS_CHANGED', `${target.email} -> ${status}`);
  saveDb(db);
  res.json(sanitizeUser(target));
});

app.get('/api/admin/analytics', requireAuth, requireRole('admin', 'super_admin', 'faculty'), (_req, res) => {
  const db = loadDb();
  const counts = getTableCounts(db);
  const pendingSignups = db.users.filter((u) => u.status === 'pending').length;
  const studentCount = db.users.filter((u) => u.role === 'student').length;
  const teacherCount = db.users.filter((u) => u.role === 'teacher' && u.status === 'approved').length;
  const facultyCount = db.users.filter((u) => u.role === 'faculty' && u.status === 'approved').length;
  const totalDue = db.dues.reduce((s, d) => s + Number(d.amount_due), 0);
  const totalCollected = db.dues.reduce((s, d) => s + Number(d.amount_paid), 0);

  const attPresent = db.attendance.filter((a) => a.status === 'present').length;
  const attLate = db.attendance.filter((a) => a.status === 'late').length;
  const avgAttendance =
    db.attendance.length > 0 ? Math.round(((attPresent + attLate * 0.5) / db.attendance.length) * 1000) / 10 : 0;

  res.json({
    counts,
    pending_signups: pendingSignups,
    student_count: studentCount,
    teacher_count: teacherCount,
    faculty_count: facultyCount,
    total_due: totalDue,
    total_collected: totalCollected,
    total_pending: Math.max(0, totalDue - totalCollected),
    avg_attendance: avgAttendance,
  });
});

app.get('/api/admin/schema', requireAuth, requireRole('admin', 'super_admin', 'faculty'), (_req, res) => {
  const schemaPath = path.resolve(process.cwd(), 'database', 'schema.sql');
  try {
    const sql = fs.readFileSync(schemaPath, 'utf8');
    res.json({ filename: 'schema.sql', sql });
  } catch {
    res.status(404).json({ error: 'SQL schema file not found.' });
  }
});

// ============================================================================
// Super Admin Exclusive Danger Zone & Governance Controls
// ============================================================================

app.get('/api/super/overview', requireAuth, requireRole('super_admin'), (_req, res) => {
  const db = loadDb();
  res.json({
    system_state: db.system_state,
    counts: getTableCounts(db),
    audit_logs: db.audit_logs.slice(0, 40),
  });
});

app.post('/api/super/lockdown', requireAuth, requireRole('super_admin'), (req: AuthRequest, res) => {
  const db = loadDb();
  const block = Boolean(req.body?.blocked);
  db.system_state.logins_blocked = block;
  db.system_state.updated_by = req.user!.email;
  db.system_state.updated_at = new Date().toISOString();

  if (req.body?.reason_en) db.system_state.lock_reason_en = String(req.body.reason_en).slice(0, 200);
  if (req.body?.reason_ur) db.system_state.lock_reason_ur = String(req.body.reason_ur).slice(0, 200);

  // Immediately invalidate active tokens for all non-super-admin users when locking
  if (block) {
    for (const u of db.users) {
      if (u.role !== 'super_admin') {
        u.token_version += 1;
      }
    }
  }

  appendAudit(
    db,
    { id: req.user!.id, email: req.user!.email, role: req.user!.role },
    block ? 'LOGINS_BLOCKED' : 'LOGINS_RESTORED',
    block ? 'Blocked all non-Super-Admin logins & revoked active JWTs' : 'Re-opened platform login access'
  );
  saveDb(db);
  res.json({ system_state: db.system_state, counts: getTableCounts(db) });
});

app.post('/api/super/drop-database', requireAuth, requireRole('super_admin'), (req: AuthRequest, res) => {
  if (String(req.body?.confirm_phrase || '').trim() !== 'DROP DATABASE') {
    res.status(400).json({ error: 'Confirmation phrase must equal "DROP DATABASE".' });
    return;
  }
  const db = loadDb();
  const superAdmin = db.users.find((u) => u.id === req.user!.id)!;

  db.users = [superAdmin];
  db.courses = [];
  db.enrollments = [];
  db.attendance = [];
  db.dues = [];
  db.paper_bank = [];
  db.exams = [];
  db.system_state.db_dropped = true;
  db.system_state.updated_by = req.user!.email;
  db.system_state.updated_at = new Date().toISOString();

  appendAudit(
    db,
    { id: req.user!.id, email: req.user!.email, role: req.user!.role },
    'DATABASE_DROPPED',
    'Dropped all academic tables and removed non-Super-Admin users'
  );
  saveDb(db);
  res.json({ ok: true, system_state: db.system_state, counts: getTableCounts(db) });
});

app.post('/api/super/destroy-system', requireAuth, requireRole('super_admin'), (req: AuthRequest, res) => {
  if (String(req.body?.confirm_phrase || '').trim() !== 'DESTROY SYSTEM') {
    res.status(400).json({ error: 'Confirmation phrase must equal "DESTROY SYSTEM".' });
    return;
  }
  const db = loadDb();
  const superAdmin = db.users.find((u) => u.id === req.user!.id)!;

  db.users = [superAdmin];
  db.courses = [];
  db.enrollments = [];
  db.attendance = [];
  db.dues = [];
  db.paper_bank = [];
  db.exams = [];
  db.audit_logs = [];
  db.system_state.db_dropped = true;
  db.system_state.logins_blocked = true;
  db.system_state.system_destroyed = true;
  db.system_state.lock_reason_en = 'This system has been permanently dismantled by the Super Administrator.';
  db.system_state.lock_reason_ur = 'یہ نظام سپر منتظمِ اعلیٰ کی جانب سے مکمل طور پر ختم کر دیا گیا ہے۔';
  db.system_state.updated_by = req.user!.email;
  db.system_state.updated_at = new Date().toISOString();

  appendAudit(
    db,
    { id: req.user!.id, email: req.user!.email, role: req.user!.role },
    'SYSTEM_DESTROYED',
    'Executed full system destruction and lockdown'
  );
  saveDb(db);
  res.json({ ok: true, system_state: db.system_state, counts: getTableCounts(db) });
});

app.post('/api/super/restore-database', requireAuth, requireRole('super_admin'), (req: AuthRequest, res) => {
  const currentDb = loadDb();
  const superAdmin = currentDb.users.find((u) => u.id === req.user!.id);
  const fresh = createSeedDatabase(superAdmin);
  appendAudit(
    fresh,
    { id: req.user!.id, email: req.user!.email, role: req.user!.role },
    'DATABASE_RESTORED',
    'Re-initialized relational tables and bilingual seed dataset'
  );
  saveDb(fresh);
  res.json({ ok: true, system_state: fresh.system_state, counts: getTableCounts(fresh) });
});

// Unknown API route fallback
app.all('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// ============================================================================
// Vite Dev Middleware / Production Static Serving
// ============================================================================

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT || 3000);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // Preserve Vite client exports (updateStyle, removeStyle, createHotContext, etc.)
    // while preventing WebSocket connect errors in non-HMR reverse-proxy previews.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code.replace(
          /transport\.connect\s*\(\s*createHMRHandler\s*\(\s*handleMessage\s*\)\s*\)\s*;/g,
          '/* HMR WebSocket transport disabled */'
        );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Al-Qalam Academy SMS listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

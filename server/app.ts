import 'dotenv/config';
import express, {
  type Request,
  type Response,
  type NextFunction,
} from 'express';
import { createServer as createViteServer } from 'vite';

import fs from 'fs';
import path from 'path';

import {
  pool,
  testDatabaseConnection,
  closeDatabaseConnection,
} from './database.ts';

import type {
  RowDataPacket,
  ResultSetHeader,
  PoolConnection,
} from 'mysql2/promise';

import type { DbUser, UserRole, DbDue } from './types.ts';

import {
  hashPassword,
  verifyPassword,
  signJwt,
  verifyJwt,
  generateId,
} from './auth.ts';

export interface AuthRequest extends Request {
  user?: DbUser;
}

export const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '4mb' }));

// Security headers (no X-Frame-Options to preserve iframe preview)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
export async function withMysqlUserTransaction<T>(
  work: (connection: PoolConnection) => Promise<T>
): Promise<T> {
  const connection = await pool.getConnection();
  let transactionStarted = false;

  try {
    await connection.beginTransaction();
    transactionStarted = true;

    const result = await work(connection);

    await connection.commit();
    transactionStarted = false;

    return result;
  } catch (error) {
    if (transactionStarted) {
      await connection.rollback();
    }
    throw error;
  } finally {
    connection.release();
  }
}

export async function getMysqlUserForUpdate(
  connection: PoolConnection,
  userId: string
): Promise<MysqlUserRow | undefined> {
  const [rows] = await connection.execute<MysqlUserRow[]>(
    `SELECT id, full_name, full_name_ur, email, password_hash,
            role, status, roll_number, class_name, section, phone,
            guardian_name, subject_specialty, token_version, created_at,
            approved_at, approved_by
     FROM users
     WHERE id = ?
     FOR UPDATE`,
    [userId]
  );

  return rows[0];
}

export async function writeUserManagementAudit(
  connection: PoolConnection,
  actor: DbUser,
  action: string,
  targetSummary: string
): Promise<void> {
  await connection.execute(
    `INSERT INTO audit_logs
      (id, actor_id, actor_email, actor_role, action, target_summary)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      generateId('aud'),
      actor.id,
      actor.email,
      actor.role,
      action,
      targetSummary,
    ]
  );
}
export async function getMysqlTableCounts() {
  const tables = [
    'users',
    'courses',
    'enrollments',
    'attendance',
    'dues',
    'paper_bank',
    'exams',
    'exam_questions',
    'audit_logs',
    'school_settings',
    'system_state',
  ] as const;

  const counts: Record<string, number> = {};

  for (const table of tables) {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS total FROM \`${table}\``
    );

    counts[table] = Number(rows[0].total);
  }

  return counts;
}


export interface MysqlUserRow extends RowDataPacket {
  id: string;
  full_name: string;
  full_name_ur: string | null;
  email: string;
  password_hash: string;
  role: UserRole;
  status: DbUser['status'];
  roll_number: string | null;
  class_name: string | null;
  section: string | null;
  phone: string | null;
  guardian_name: string | null;
  subject_specialty: string | null;
  token_version: number;
  created_at: Date | string;
  approved_at: Date | string | null;
  approved_by: string | null;
}

export interface MysqlSystemStateRow extends RowDataPacket {
  id: number;
  logins_blocked: number | boolean;
  db_dropped: number | boolean;
  system_destroyed: number | boolean;
  lock_reason_ur: string;
  lock_reason_en: string;
  updated_by: string | null;
  updated_at: Date | string;
}

export function toIsoString(value: Date | string | null): string | null {
  if (value === null) return null;

  const date = value instanceof Date ? value : new Date(value);

  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString();
}

export function mapMysqlUser(row: MysqlUserRow): DbUser {
  return {
    id: row.id,
    full_name: row.full_name,
    full_name_ur: row.full_name_ur || row.full_name,
    email: row.email,
    password_hash: row.password_hash,
    role: row.role,
    status: row.status,
    roll_number: row.roll_number,
    class_name: row.class_name,
    section: row.section,
    phone: row.phone,
    guardian_name: row.guardian_name,
    subject_specialty: row.subject_specialty,
    token_version: Number(row.token_version),
    created_at: toIsoString(row.created_at) || new Date().toISOString(),
    approved_at: toIsoString(row.approved_at),
    approved_by: row.approved_by,
  };
}

export async function getMysqlSystemState(): Promise<MysqlSystemStateRow> {
  const [rows] = await pool.execute<MysqlSystemStateRow[]>(
    `SELECT
       id,
       logins_blocked,
       db_dropped,
       system_destroyed,
       lock_reason_ur,
       lock_reason_en,
       updated_by,
       updated_at
     FROM system_state
     WHERE id = 1
     LIMIT 1`
  );

  if (!rows[0]) {
    throw new Error('System state record is missing from MySQL.');
  }

  return rows[0];
}

export function serializeSystemState(state: MysqlSystemStateRow) {
  return {
    logins_blocked: Boolean(state.logins_blocked),
    db_dropped: Boolean(state.db_dropped),
    system_destroyed: Boolean(state.system_destroyed),
    lock_reason_ur: state.lock_reason_ur,
    lock_reason_en: state.lock_reason_en,
    updated_by: state.updated_by,
    updated_at: toIsoString(state.updated_at),
  };
}

export async function writeMysqlAudit(
  actor: Pick<DbUser, 'id' | 'email' | 'role'>,
  action: string,
  targetSummary: string
): Promise<void> {
  await pool.execute<ResultSetHeader>(
    `INSERT INTO audit_logs
       (id, actor_id, actor_email, actor_role, action, target_summary)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      generateId('aud'),
      actor.id,
      actor.email,
      actor.role,
      action,
      targetSummary.slice(0, 255),
    ]
  );
}
export function isValidImageUrlOrDataUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/src/assets/images/') && !url.includes('..')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(url)) {
    return url.length <= 2_200_000;
  }
  return false;
}

export function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}
export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = getBearerToken(req);

    if (!token) {
      res.status(401).json({
        error: 'Authentication required',
        code: 'AUTH_REQUIRED',
      });
      return;
    }

    const payload = verifyJwt(token);

    if (!payload) {
      res.status(401).json({
        error: 'Invalid or expired session token',
        code: 'TOKEN_INVALID',
      });
      return;
    }

    const [userRows] = await pool.execute<MysqlUserRow[]>(
      `SELECT
         id, full_name, full_name_ur, email, password_hash,
         role, status, roll_number, class_name, section,
         phone, guardian_name, subject_specialty,
         token_version, created_at, approved_at, approved_by
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [payload.sub]
    );

    const user = userRows[0] ? mapMysqlUser(userRows[0]) : null;

    if (!user || user.token_version !== payload.tv) {
      res.status(401).json({
        error: 'Session revoked. Please sign in again.',
        code: 'SESSION_REVOKED',
      });
      return;
    }

    const systemState = await getMysqlSystemState();

    if (user.role !== 'super_admin') {
      if (Boolean(systemState.system_destroyed)) {
        res.status(503).json({
          error: 'System has been destroyed and taken offline by Super Admin.',
          code: 'SYSTEM_DESTROYED',
        });
        return;
      }

      if (Boolean(systemState.logins_blocked)) {
        res.status(403).json({
          error: systemState.lock_reason_en ||
            'Login is currently blocked by Super Admin.',
          code: 'LOGINS_BLOCKED',
        });
        return;
      }

      if (user.status !== 'approved') {
        res.status(403).json({
          error: 'Account is not approved or is suspended.',
          code: 'ACCOUNT_DISABLED',
        });
        return;
      }
    }

    req.user = user;
    next();
  } catch (error) {
    console.error('Authentication middleware database error:', error);

    res.status(500).json({
      error: 'Unable to validate your session. Please try again.',
      code: 'AUTH_DATABASE_ERROR',
    });
  }
}

export function requireRole(...roles: UserRole[]) {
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
export function recomputeDueStatus(due: DbDue): DbDue['status'] {
  if (due.amount_paid >= due.amount_due) return 'paid';
  const today = new Date().toISOString().slice(0, 10);
  const dueDateStr =
    (due.due_date as unknown) instanceof Date
      ? (due.due_date as unknown as Date).toISOString().slice(0, 10)
      : String(due.due_date).slice(0, 10);
  if (dueDateStr < today) return 'overdue';
  if (due.amount_paid > 0) return 'partial';
  return 'pending';
}


export async function buildStudentAttendanceSummary(studentId: string, courseId?: string) {
  const params: unknown[] = [studentId];
  let courseClause = '';
  if (courseId) {
    courseClause = ' AND course_id = ?';
    params.push(courseId);
  }
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT
       COUNT(*) AS total,
       SUM(status = 'present') AS present,
       SUM(status = 'late') AS late,
       SUM(status = 'absent') AS absent
     FROM attendance
     WHERE student_id = ?${courseClause}`,
    params
  );
  const row = rows[0] || {};
  const total = Number(row.total || 0);
  const present = Number(row.present || 0);
  const late = Number(row.late || 0);
  const absent = Number(row.absent || 0);
  const percentage = total > 0
    ? Math.round(((present + late * 0.5) / total) * 1000) / 10
    : 0;
  return { total, present, late, absent, percentage };
}

// ============================================================================
// Public System & Auth Routes
// ============================================================================
app.get('/api/auth/status', async (_req, res) => {
  try {
    const state = await getMysqlSystemState();

    const [settingsRows] = await pool.execute<RowDataPacket[]>(
      `SELECT
         school_name_ur,
         school_name_en,
         tagline_ur,
         tagline_en,
         logo_url
       FROM school_settings
       WHERE id = 1
       LIMIT 1`
    );

    const settings = settingsRows[0];

    res.json({
      ...serializeSystemState(state),
      school_settings: {
        school_name_ur: settings?.school_name_ur ?? '',
        school_name_en: settings?.school_name_en ?? '',
        tagline_ur: settings?.tagline_ur ?? '',
        tagline_en: settings?.tagline_en ?? '',
        logo_url: settings?.logo_url || DEFAULT_LOGO_PATH,
      },
    });
  } catch (error) {
    console.error('Auth status error:', error);
    res.status(500).json({
      error: 'Unable to retrieve system status.',
      code: 'SYSTEM_STATUS_ERROR',
    });
  }
});
app.post('/api/auth/login', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      res.status(400).json({
        error: 'Email and password are required.',
      });
      return;
    }
    
    const systemState = await getMysqlSystemState();

    const [rows] = await pool.execute<MysqlUserRow[]>(
      `SELECT
         id, full_name, full_name_ur, email, password_hash,
         role, status, roll_number, class_name, section,
         phone, guardian_name, subject_specialty,
         token_version, created_at, approved_at, approved_by
       FROM users
       WHERE email = ?
       LIMIT 1`,
      [email]
    );

    const user = rows[0] ? mapMysqlUser(rows[0]) : null;

    if (!user || !verifyPassword(password, user.password_hash)) {
      if (Boolean(systemState.system_destroyed) && !user) {
        res.status(503).json({
          error: 'System has been destroyed and taken offline by Super Admin.',
          code: 'SYSTEM_DESTROYED',
        });
        return;
      } 
    

      res.status(401).json({
        error: 'Invalid email or password.',
        code: 'INVALID_CREDENTIALS',
      });
      return;
    }
    if (user.role !== 'super_admin') {
      if (Boolean(systemState.system_destroyed)) {
        res.status(503).json({
          error: 'System has been destroyed by Super Admin. Only Super Admin may sign in.',
          code: 'SYSTEM_DESTROYED',
        });
        return;
      }

      if (Boolean(systemState.logins_blocked)) {
        res.status(403).json({
          error: systemState.lock_reason_en ||
            'All logins are currently blocked by Super Admin.',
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

      if (user.status !== 'approved') {
        res.status(403).json({
          error: 'Your account is not approved.',
          code: 'ACCOUNT_DISABLED',
        });
        return;
      }
    }

    await writeMysqlAudit(
      user,
      'USER_LOGIN',
      'Authenticated via JWT'
    );

    const token = signJwt(user);

    res.json({
      token,
      user: sanitizeUser(user),
      system_state: serializeSystemState(systemState),
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      error: 'Unable to process login. Please try again.',
      code: 'LOGIN_ERROR',
    });
  }
});
app.post('/api/auth/register', async (req, res) => {
  const connection = await pool.getConnection();

  try {
    const systemState = await getMysqlSystemState();

    if (Boolean(systemState.system_destroyed)) {
      res.status(503).json({
        error: 'System is offline. Registration is unavailable.',
        code: 'SYSTEM_DESTROYED',
      });
      return;
    }

    if (Boolean(systemState.logins_blocked)) {
      res.status(403).json({
        error: 'System is currently locked by Super Admin.',
        code: 'LOGINS_BLOCKED',
      });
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
      res.status(400).json({
        error: 'Full name, email, and password are required.',
      });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({
        error: 'Please provide a valid email address.',
      });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({
        error: 'Password must be at least 6 characters long.',
      });
      return;
    }

    if (!['teacher', 'faculty'].includes(requestedRole)) {
      res.status(400).json({
        error: 'Public registration is available for Teacher and Faculty roles only.',
      });
      return;
    }

    const [existingRows] = await connection.execute<RowDataPacket[]>(
      'SELECT id FROM users WHERE email = ? LIMIT 1',
      [email]
    );

    if (existingRows.length > 0) {
      res.status(409).json({
        error: 'An account with this email already exists.',
      });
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

    await connection.beginTransaction();

    await connection.execute<ResultSetHeader>(
      `INSERT INTO users (
         id, full_name, full_name_ur, email, password_hash,
         role, status, roll_number, class_name, section,
         phone, guardian_name, subject_specialty, token_version
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        newUser.id,
        newUser.full_name,
        newUser.full_name_ur,
        newUser.email,
        newUser.password_hash,
        newUser.role,
        newUser.status,
        newUser.roll_number,
        newUser.class_name,
        newUser.section,
        newUser.phone,
        newUser.guardian_name,
        newUser.subject_specialty,
        newUser.token_version,
      ]
    );

    await connection.execute<ResultSetHeader>(
      `INSERT INTO audit_logs (
         id, actor_id, actor_email, actor_role, action, target_summary
       )
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        generateId('aud'),
        newUser.id,
        newUser.email,
        newUser.role,
        'SIGNUP_REQUEST',
        `Pending ${requestedRole} approval`,
      ]
    );

    await connection.commit();

    res.status(201).json({
      message: 'Registration submitted. Your account awaits Admin approval before login.',
      user: sanitizeUser(newUser),
    });
  } catch (error) {
    await connection.rollback().catch(() => undefined);

    const mysqlError = error as { code?: string };

    if (mysqlError.code === 'ER_DUP_ENTRY') {
      res.status(409).json({
        error: 'An account with this email already exists.',
      });
      return;
    }

    console.error('Registration error:', error);

    res.status(500).json({
      error: 'Unable to complete registration. Please try again.',
      code: 'REGISTRATION_ERROR',
    });
  } finally {
    connection.release();
  }
});
app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const state = await getMysqlSystemState();

    res.json({
      user: sanitizeUser(req.user!),
      system_state: serializeSystemState(state),
    });
  } catch (error) {
    console.error('Current user error:', error);
    res.status(500).json({
      error: 'Unable to retrieve account information.',
      code: 'CURRENT_USER_ERROR',
    });
  }
});
app.post('/api/auth/forgot-password', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();

  if (!email) {
    res.status(400).json({
      error: 'Please enter your registered email address.',
    });
    return;
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [users] = await connection.execute<RowDataPacket[]>(
      `SELECT id, role, status
       FROM users
       WHERE LOWER(email) = ?
       LIMIT 1
       FOR UPDATE`,
      [email]
    );

    if (!users.length) {
      await connection.rollback();
      res.status(404).json({
        error: 'No account was found with this email address.',
      });
      return;
    }

    const user = users[0];

    const roleMap: Record<string, string> = {
      admin: 'Admin',
      faculty: 'Faculty Coordinator',
      teacher: 'Teacher',
    };

    const defaultRole = roleMap[String(user.role).toLowerCase()];

    if (!defaultRole) {
      await connection.rollback();
      res.status(400).json({
        error: 'Password recovery is not configured for this account role.',
      });
      return;
    }

    const [passwordRows] = await connection.execute<RowDataPacket[]>(
      `SELECT pass
       FROM domain_default_pass
       WHERE role = ?
       LIMIT 1`,
      [defaultRole]
    );

    if (!passwordRows.length) {
      await connection.rollback();
      res.status(500).json({
        error: 'Default password configuration was not found.',
      });
      return;
    }

    const defaultPassword = String(passwordRows[0].pass);
    const passwordHash = hashPassword(defaultPassword);

    await connection.execute(
      `UPDATE users
       SET password_hash = ?,
           token_version = token_version + 1
       WHERE id = ?`,
      [passwordHash, user.id]
    );

    await connection.commit();

    res.json({
      message: 'Password reset successfully. Sign in using your role default password.',
    });
  } catch (error) {
    await connection.rollback().catch(() => undefined);
    console.error('Forgot password error:', error);

    res.status(500).json({
      error: 'Unable to reset password. Please try again.',
    });
  } finally {
    connection.release();
  }
});
app.post(
  '/api/auth/change-password',
  requireAuth,
  async (req: AuthRequest, res) => {
    const connection = await pool.getConnection();

    try {
      const currentPassword = String(req.body?.current_password || '');
      const newPassword = String(req.body?.new_password || '');

      if (!currentPassword || !newPassword) {
        res.status(400).json({
          error: 'Current password and new password are required.',
        });
        return;
      }

      if (newPassword.length < 6) {
        res.status(400).json({
          error: 'New password must be at least 6 characters long.',
        });
        return;
      }

      if (currentPassword === newPassword) {
        res.status(400).json({
          error: 'New password must differ from current password.',
        });
        return;
      }

      const currentUser = req.user!;

      if (!verifyPassword(currentPassword, currentUser.password_hash)) {
        res.status(400).json({
          error: 'Current password is incorrect.',
        });
        return;
      }

      await connection.beginTransaction();

      const newHash = hashPassword(newPassword);

      const [updateResult] = await connection.execute<ResultSetHeader>(
        `UPDATE users
         SET password_hash = ?,
             token_version = token_version + 1
         WHERE id = ?
           AND token_version = ?`,
        [
          newHash,
          currentUser.id,
          currentUser.token_version,
        ]
      );

      if (updateResult.affectedRows !== 1) {
        await connection.rollback();

        res.status(409).json({
          error: 'Your account changed during this request. Please sign in again.',
          code: 'ACCOUNT_CHANGED',
        });
        return;
      }

      await connection.execute<ResultSetHeader>(
        `INSERT INTO audit_logs (
           id, actor_id, actor_email, actor_role, action, target_summary
         )
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          generateId('aud'),
          currentUser.id,
          currentUser.email,
          currentUser.role,
          'PASSWORD_CHANGED',
          'Updated password and rotated JWT version',
        ]
      );
    await connection.commit();

    res.json({
      message: 'Password updated successfully. Please sign in again.',
    });
    } catch (error) {
      await connection.rollback().catch(() => undefined);

      console.error('Change password error:', error);

      res.status(500).json({
        error: 'Unable to update password. Please try again.',
        code: 'PASSWORD_UPDATE_ERROR',
      });
    } finally {
      connection.release();
    }
  }
);
// ============================================================================
// School Settings & Exam Header / Logo
// ============================================================================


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

export const DEFAULT_LOGO_PATH = '/src/assets/images/default_school_crest_1797661240180.jpg';

export async function appendAudit(
  actor: { id: string | null; email: string; role: string },
  action: string,
  targetSummary: string
): Promise<void> {
  await pool.execute(
    `INSERT INTO audit_logs
      (id, actor_id, actor_email, actor_role, action, target_summary)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [generateId('aud'), actor.id, actor.email, actor.role, action, targetSummary.slice(0, 255)]
  );
}

export {
  pool, testDatabaseConnection, closeDatabaseConnection, createViteServer,
  fs, path, hashPassword, verifyPassword, signJwt, verifyJwt, generateId,
};
export type { Request, Response, NextFunction } from 'express';
export type { RowDataPacket, ResultSetHeader, PoolConnection } from 'mysql2/promise';
export type { DbUser, UserRole, DbDue } from './types.ts';

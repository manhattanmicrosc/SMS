import * as shared from '../app.ts';
import type { AuthRequest, MysqlUserRow } from '../app.ts';
import type { Response } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
const { app, pool, sanitizeUser, requireAuth, requireRole, withMysqlUserTransaction, getMysqlUserForUpdate, writeUserManagementAudit, getMysqlTableCounts, toIsoString, mapMysqlUser, getMysqlSystemState, serializeSystemState, fs, path } = shared;

app.get(
  '/api/admin/users',
  requireAuth,
  requireRole('admin', 'super_admin'),
  async (_req: AuthRequest, res: Response) => {
    try {
      const [rows] = await pool.execute<MysqlUserRow[]>(
        `SELECT id, full_name, full_name_ur, email, password_hash,
                role, status, roll_number, class_name, section, phone,
                guardian_name, subject_specialty, token_version, created_at,
                approved_at, approved_by
         FROM users
         WHERE role <> 'student'
         ORDER BY
           CASE WHEN status = 'pending' THEN 0 ELSE 1 END,
           full_name ASC`
      );

      res.json(rows.map(row => sanitizeUser(mapMysqlUser(row))));
    } catch (error) {
      console.error('Admin user list error:', error);
      res.status(500).json({
        error: 'Unable to load users.',
        code: 'ADMIN_USERS_LOAD_FAILED',
      });
    }
  }
);


// Approve user
app.patch(
  '/api/admin/users/:id/approve',
  requireAuth,
  requireRole('admin', 'super_admin'),
  async (req: AuthRequest, res: Response) => {
    try {
      const result = await withMysqlUserTransaction(async connection => {
        const target = await getMysqlUserForUpdate(connection, req.params.id);

        if (!target || target.role === 'super_admin') {
          return { status: 404 as const, body: { error: 'User not found.' } };
        }

        const assignedRole = req.body?.role || target.role;

        if (!['teacher', 'faculty', 'admin'].includes(assignedRole)) {
          return {
            status: 400 as const,
            body: { error: 'Invalid role.' },
          };
        }

        await connection.execute(
          `UPDATE users
           SET role = ?,
               status = 'approved',
               approved_at = CURRENT_TIMESTAMP,
               approved_by = ?,
               token_version = token_version + 1
           WHERE id = ?`,
          [assignedRole, req.user!.id, target.id]
        );

        await writeUserManagementAudit(
          connection,
          req.user!,
          'USER_APPROVED',
          `${target.email} as ${assignedRole}`
        );

        const [updatedRows] = await connection.execute<MysqlUserRow[]>(
          `SELECT id, full_name, full_name_ur, email, password_hash,
                  role, status, roll_number, class_name, section, phone,
                  guardian_name, subject_specialty, token_version, created_at,
                  approved_at, approved_by
           FROM users
           WHERE id = ?`,
          [target.id]
        );

        return {
          status: 200 as const,
          body: sanitizeUser(mapMysqlUser(updatedRows[0])),
        };
      });

      res.status(result.status).json(result.body);
    } catch (error) {
      console.error('Approve user error:', error);
      res.status(500).json({
        error: 'Unable to approve user.',
        code: 'USER_APPROVE_FAILED',
      });
    }
  }
);


// Reject user
app.patch(
  '/api/admin/users/:id/reject',
  requireAuth,
  requireRole('admin', 'super_admin'),
  async (req: AuthRequest, res: Response) => {
    try {
      const result = await withMysqlUserTransaction(async connection => {
        const target = await getMysqlUserForUpdate(connection, req.params.id);

        if (!target || target.role === 'super_admin') {
          return { status: 404 as const, body: { error: 'User not found.' } };
        }

        await connection.execute(
          `UPDATE users
           SET status = 'rejected',
               token_version = token_version + 1
           WHERE id = ?`,
          [target.id]
        );

        await writeUserManagementAudit(
          connection,
          req.user!,
          'USER_REJECTED',
          target.email
        );

        const [updatedRows] = await connection.execute<MysqlUserRow[]>(
          `SELECT id, full_name, full_name_ur, email, password_hash,
                  role, status, roll_number, class_name, section, phone,
                  guardian_name, subject_specialty, token_version, created_at,
                  approved_at, approved_by
           FROM users
           WHERE id = ?`,
          [target.id]
        );

        return {
          status: 200 as const,
          body: sanitizeUser(mapMysqlUser(updatedRows[0])),
        };
      });

      res.status(result.status).json(result.body);
    } catch (error) {
      console.error('Reject user error:', error);
      res.status(500).json({
        error: 'Unable to reject user.',
        code: 'USER_REJECT_FAILED',
      });
    }
  }
);


// Change user role
app.patch(
  '/api/admin/users/:id/role',
  requireAuth,
  requireRole('admin', 'super_admin'),
  async (req: AuthRequest, res: Response) => {
    try {
      const result = await withMysqlUserTransaction(async connection => {
        const target = await getMysqlUserForUpdate(connection, req.params.id);

        if (!target) {
          return { status: 404 as const, body: { error: 'User not found.' } };
        }

        if (target.role === 'super_admin') {
          return {
            status: 403 as const,
            body: { error: 'Super Admin role cannot be modified.' },
          };
        }

        if (target.id === req.user!.id && req.user!.role !== 'super_admin') {
          return {
            status: 400 as const,
            body: { error: 'You cannot change your own role.' },
          };
        }

        const newRole = req.body?.role;

        if (!['teacher', 'faculty', 'admin'].includes(newRole)) {
          return {
            status: 400 as const,
            body: { error: 'Invalid role.' },
          };
        }

        await connection.execute(
          `UPDATE users
           SET role = ?,
               token_version = token_version + 1
           WHERE id = ?`,
          [newRole, target.id]
        );

        await writeUserManagementAudit(
          connection,
          req.user!,
          'ROLE_CHANGED',
          `${target.email}: ${target.role} -> ${newRole}`
        );

        const [updatedRows] = await connection.execute<MysqlUserRow[]>(
          `SELECT id, full_name, full_name_ur, email, password_hash,
                  role, status, roll_number, class_name, section, phone,
                  guardian_name, subject_specialty, token_version, created_at,
                  approved_at, approved_by
           FROM users
           WHERE id = ?`,
          [target.id]
        );

        return {
          status: 200 as const,
          body: sanitizeUser(mapMysqlUser(updatedRows[0])),
        };
      });

      res.status(result.status).json(result.body);
    } catch (error) {
      console.error('Change user role error:', error);
      res.status(500).json({
        error: 'Unable to change user role.',
        code: 'USER_ROLE_CHANGE_FAILED',
      });
    }
  }
);


// Change user status
app.patch(
  '/api/admin/users/:id/status',
  requireAuth,
  requireRole('admin', 'super_admin'),
  async (req: AuthRequest, res: Response) => {
    try {
      const result = await withMysqlUserTransaction(async connection => {
        const target = await getMysqlUserForUpdate(connection, req.params.id);

        if (!target || target.role === 'super_admin') {
          return { status: 404 as const, body: { error: 'User not found.' } };
        }

        if (target.id === req.user!.id) {
          return {
            status: 400 as const,
            body: { error: 'You cannot change your own account status.' },
          };
        }

        const newStatus = req.body?.status;

        if (!['approved', 'suspended'].includes(newStatus)) {
          return {
            status: 400 as const,
            body: { error: 'Invalid status.' },
          };
        }

        await connection.execute(
          `UPDATE users
           SET status = ?,
               token_version = token_version + 1
           WHERE id = ?`,
          [newStatus, target.id]
        );

        await writeUserManagementAudit(
          connection,
          req.user!,
          'STATUS_CHANGED',
          `${target.email} -> ${newStatus}`
        );

        const [updatedRows] = await connection.execute<MysqlUserRow[]>(
          `SELECT id, full_name, full_name_ur, email, password_hash,
                  role, status, roll_number, class_name, section, phone,
                  guardian_name, subject_specialty, token_version, created_at,
                  approved_at, approved_by
           FROM users
           WHERE id = ?`,
          [target.id]
        );

        return {
          status: 200 as const,
          body: sanitizeUser(mapMysqlUser(updatedRows[0])),
        };
      });

      res.status(result.status).json(result.body);
    } catch (error) {
      console.error('Change user status error:', error);
      res.status(500).json({
        error: 'Unable to change user status.',
        code: 'USER_STATUS_CHANGE_FAILED',
      });
    }
  }
);
app.get('/api/admin/analytics', requireAuth, requireRole('admin', 'super_admin', 'faculty'), async (_req, res) => {
  try {
    const counts = await getMysqlTableCounts();
    const [[userStats]] = await pool.query<RowDataPacket[]>(
      `SELECT
         SUM(status='pending') AS pending_signups,
         SUM(role='student') AS student_count,
         SUM(role='teacher' AND status='approved') AS teacher_count,
         SUM(role='faculty' AND status='approved') AS faculty_count
       FROM users`
    );
    const [[dueStats]] = await pool.query<RowDataPacket[]>(
      `SELECT COALESCE(SUM(amount_due),0) AS total_due,
              COALESCE(SUM(amount_paid),0) AS total_collected
       FROM dues`
    );
    const [[attendanceStats]] = await pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(status='present'),0) AS present,
              COALESCE(SUM(status='late'),0) AS late
       FROM attendance`
    );
    const totalDue = Number(dueStats.total_due || 0);
    const totalCollected = Number(dueStats.total_collected || 0);
    const attendanceTotal = Number(attendanceStats.total || 0);
    const avgAttendance = attendanceTotal
      ? Math.round(((Number(attendanceStats.present || 0) + Number(attendanceStats.late || 0) * 0.5) / attendanceTotal) * 1000) / 10
      : 0;
    res.json({
      counts,
      pending_signups: Number(userStats.pending_signups || 0),
      student_count: Number(userStats.student_count || 0),
      teacher_count: Number(userStats.teacher_count || 0),
      faculty_count: Number(userStats.faculty_count || 0),
      total_due: totalDue,
      total_collected: totalCollected,
      total_pending: Math.max(0, totalDue - totalCollected),
      avg_attendance: avgAttendance,
    });
  } catch (error) {
    console.error('Admin analytics error:', error);
    res.status(500).json({ error: 'Unable to load analytics.' });
  }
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
app.get(
  '/api/super/overview',
  requireAuth,
  requireRole('super_admin'),
  async (_req, res) => {
    try {
      const state = await getMysqlSystemState();

      const [logs] = await pool.execute<RowDataPacket[]>(
        `SELECT id, actor_id, actor_email, actor_role,
                action, target_summary, created_at
         FROM audit_logs
         ORDER BY created_at DESC
         LIMIT 40`
      );

      res.json({
        system_state: serializeSystemState(state),
        counts: await getMysqlTableCounts(),
        audit_logs: logs.map(log => ({
          ...log,
          created_at: toIsoString(log.created_at),
        })),
      });
    } catch (error) {
      console.error('Super Admin overview error:', error);
      res.status(500).json({
        error: 'Unable to load system overview.',
      });
    }
  }
);
app.post(
  '/api/super/lockdown',
  requireAuth,
  requireRole('super_admin'),
  async (req: AuthRequest, res) => {
    try {
      const block = req.body?.blocked;

      if (typeof block !== 'boolean') {
        res.status(400).json({
          error: 'The blocked field must be a boolean.',
        });
        return;
      }

      const reasonEn = req.body?.reason_en
        ? String(req.body.reason_en).slice(0, 200)
        : null;

      const reasonUr = req.body?.reason_ur
        ? String(req.body.reason_ur).slice(0, 200)
        : null;

      await withMysqlUserTransaction(async connection => {
        await connection.execute(
          `UPDATE system_state
           SET logins_blocked = ?,
               updated_by = ?,
               updated_at = CURRENT_TIMESTAMP,
               lock_reason_en = COALESCE(?, lock_reason_en),
               lock_reason_ur = COALESCE(?, lock_reason_ur)
           WHERE id = 1`,
          [block, req.user!.id, reasonEn, reasonUr]
        );

        if (block) {
          // Revoke all existing non-Super-Admin JWTs.
          await connection.execute(
            `UPDATE users
             SET token_version = token_version + 1
             WHERE role <> 'super_admin'`
          );
        }

        await writeUserManagementAudit(
          connection,
          req.user!,
          block ? 'LOGINS_BLOCKED' : 'LOGINS_RESTORED',
          block
            ? 'Blocked non-Super-Admin logins and revoked active JWTs'
            : 'Re-opened platform login access'
        );
      });

      const state = await getMysqlSystemState();
      const counts = await getMysqlTableCounts();

      res.json({
        system_state: serializeSystemState(state),
        counts,
      });
    } catch (error) {
      console.error('Super Admin lockdown error:', error);
      res.status(500).json({
        error: 'Unable to update system lockdown.',
        code: 'SUPER_LOCKDOWN_FAILED',
      });
    }
  }
);
app.post(
  '/api/super/drop-database',
  requireAuth,
  requireRole('super_admin'),
  (_req, res) => {
    res.status(501).json({
      error: 'Database deletion is temporarily unavailable during migration.',
    });
  }
);

app.post(
  '/api/super/destroy-system',
  requireAuth,
  requireRole('super_admin'),
  (_req, res) => {
    res.status(501).json({
      error: 'System destruction is temporarily unavailable during migration.',
    });
  }
);

app.post(
  '/api/super/restore-database',
  requireAuth,
  requireRole('super_admin'),
  (_req, res) => {
    res.status(501).json({
      error: 'Database restoration is temporarily unavailable during migration.',
    });
  }
);

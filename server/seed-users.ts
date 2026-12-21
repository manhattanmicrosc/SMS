import 'dotenv/config';
import { pool } from './database.js';
import { hashPassword, generateId } from './auth.js';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';

interface SeedAccount {
  full_name: string;
  full_name_ur: string;
  email: string;
  password: string;
  role: 'super_admin' | 'admin' | 'faculty' | 'teacher';
  subject_specialty: string | null;
}

interface ExistingUser extends RowDataPacket {
  id: string;
}

const defaultUsers: SeedAccount[] = [
  {
    full_name: 'Super Administrator',
    full_name_ur: 'سپر منتظمِ اعلیٰ',
    email: 'supersuper@super.com',
    password: process.env.SEED_SUPER_ADMIN_PASSWORD || '',
    role: 'super_admin',
    subject_specialty: null,
  },
  {
    full_name: 'Academy Admin',
    full_name_ur: 'اکیڈمی منتظم',
    email: 'admin@alqalam.edu.pk',
    password: process.env.SEED_ADMIN_PASSWORD || '',
    role: 'admin',
    subject_specialty: null,
  },
  {
    full_name: 'Faculty Coordinator',
    full_name_ur: 'فیکلٹی کوآرڈینیٹر',
    email: 'faculty@alqalam.edu.pk',
    password: process.env.SEED_FACULTY_PASSWORD || '',
    role: 'faculty',
    subject_specialty: 'Academic Coordination',
  },
  {
    full_name: 'Senior Teacher',
    full_name_ur: 'سینئر استاد',
    email: 'teacher@alqalam.edu.pk',
    password: process.env.SEED_TEACHER_PASSWORD || '',
    role: 'teacher',
    subject_specialty: 'Mathematics & Science',
  },
];

async function seedUsers(): Promise<void> {
  let connection: PoolConnection | undefined;

  try {
    for (const account of defaultUsers) {
      if (account.password.length < 8) {
        throw new Error(
          `A password of at least 8 characters is required for ${account.email}`
        );
      }
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [superAdminRows] = await connection.execute<ExistingUser[]>(
      'SELECT id FROM users WHERE email = ? LIMIT 1',
      ['supersuper@super.com']
    );

    let superAdminId = superAdminRows[0]?.id;

    for (const account of defaultUsers) {
      const [existingRows] = await connection.execute<ExistingUser[]>(
        'SELECT id FROM users WHERE email = ? LIMIT 1',
        [account.email]
      );

      const passwordHash = hashPassword(account.password);
      const existing = existingRows[0];

      if (existing) {
        await connection.execute(
          `UPDATE users
           SET full_name = ?,
               full_name_ur = ?,
               password_hash = ?,
               role = ?,
               status = 'approved',
               subject_specialty = ?,
               token_version = token_version + 1,
               approved_at = COALESCE(approved_at, CURRENT_TIMESTAMP),
               approved_by = ?
           WHERE id = ?`,
          [
            account.full_name,
            account.full_name_ur,
            passwordHash,
            account.role,
            account.subject_specialty,
            account.role === 'super_admin' ? null : superAdminId ?? null,
            existing.id,
          ]
        );

        if (account.role === 'super_admin') {
          superAdminId = existing.id;
        }

        console.log(`Updated: ${account.email}`);
      } else {
        const userId = generateId('usr');

        await connection.execute(
          `INSERT INTO users (
            id, full_name, full_name_ur, email, password_hash,
            role, status, subject_specialty, token_version,
            approved_at, approved_by
          ) VALUES (?, ?, ?, ?, ?, ?, 'approved', ?, 1,
                    CURRENT_TIMESTAMP, ?)`,
          [
            userId,
            account.full_name,
            account.full_name_ur,
            account.email,
            passwordHash,
            account.role,
            account.subject_specialty,
            account.role === 'super_admin' ? null : superAdminId ?? null,
          ]
        );

        if (account.role === 'super_admin') {
          superAdminId = userId;
        }

        console.log(`Created: ${account.email}`);
      }
    }

    await connection.execute(
      `INSERT INTO audit_logs
       (id, actor_id, actor_email, actor_role, action, target_summary)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        generateId('aud'),
        superAdminId ?? null,
        'supersuper@super.com',
        'super_admin',
        'USERS_SEEDED',
        'Seeded default Super Admin, Admin, Faculty and Teacher accounts',
      ]
    );

    await connection.commit();
    console.log('MySQL user seeding completed successfully.');
  } catch (error) {
    if (connection) {
      await connection.rollback().catch(() => undefined);
    }

    console.error('MySQL user seeding failed:', error);
    process.exitCode = 1;
  } finally {
    connection?.release();
    await pool.end();
  }
}

seedUsers();


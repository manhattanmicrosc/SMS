import 'dotenv/config';
import Database from 'better-sqlite3';
import path from 'path';

const dbPath = path.resolve(
  process.cwd(),
  process.env.SQLITE_DB_PATH || 'database/al_qalam_sms.db'
);

const sqlite = new Database(dbPath);
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');

// Normalize MySQL-specific clauses & JS values (booleans/Dates) for SQLite
function normalizeSqlAndParams(sql: string, params: unknown[] = []) {
  const cleanSql = sql
    .replace(/\bFOR UPDATE\b/gi, '')
    .replace(/\bDATABASE\(\)/gi, "'al_qalam_sms'")
    .replace(/\bVERSION\(\)/gi, 'sqlite_version()')
    .trim();

  const cleanParams = params.map((p) => {
    if (typeof p === 'boolean') return p ? 1 : 0;
    if (p instanceof Date) return p.toISOString();
    if (p === undefined) return null;
    return p;
  });

  return { cleanSql, cleanParams };
}

function runStatement<T = any>(sql: string, params: unknown[] = []): [T, unknown[]] {
  const { cleanSql, cleanParams } = normalizeSqlAndParams(sql, params);
  const isRead = /^(SELECT|PRAGMA|WITH|EXPLAIN)\b/i.test(cleanSql);

  try {
    const stmt = sqlite.prepare(cleanSql);

    if (isRead) {
      const rows = stmt.all(...cleanParams);
      return [rows as T, []];
    } else {
      const info = stmt.run(...cleanParams);
      const header = {
        affectedRows: info.changes,
        insertId: Number(info.lastInsertRowid || 0),
        warningStatus: 0,
      };
      return [header as T, []];
    }
  } catch (err: any) {
    // Map SQLite unique constraint errors to MySQL's ER_DUP_ENTRY so catch blocks work
    if (err?.code === 'SQLITE_CONSTRAINT_UNIQUE' || err?.code === 'SQLITE_CONSTRAINT_PRIMARYKEY') {
      err.code = 'ER_DUP_ENTRY';
    }
    throw err;
  }
}

class SqliteConnection {
  async execute<T = any>(sql: string, params?: unknown[]): Promise<[T, unknown[]]> {
    return runStatement<T>(sql, params);
  }

  async query<T = any>(sql: string, params?: unknown[]): Promise<[T, unknown[]]> {
    return runStatement<T>(sql, params);
  }

  async beginTransaction(): Promise<void> {
    sqlite.exec('BEGIN IMMEDIATE');
  }

  async commit(): Promise<void> {
    sqlite.exec('COMMIT');
  }

  async rollback(): Promise<void> {
    if (sqlite.inTransaction) {
      sqlite.exec('ROLLBACK');
    }
  }

  release(): void {
    // No-op for single-file SQLite
  }
}

export const pool = {
  async execute<T = any>(sql: string, params?: unknown[]): Promise<[T, unknown[]]> {
    return runStatement<T>(sql, params);
  },

  async query<T = any>(sql: string, params?: unknown[]): Promise<[T, unknown[]]> {
    return runStatement<T>(sql, params);
  },

  async getConnection(): Promise<SqliteConnection> {
    return new SqliteConnection();
  },

  async end(): Promise<void> {
    if (sqlite.open) {
      sqlite.close();
    }
  },
};

export async function testDatabaseConnection(): Promise<void> {
  const connection = await pool.getConnection();

  try {
    const [rows] = await connection.query(
      'SELECT DATABASE() AS database_name, VERSION() AS sqlite_version'
    );
    console.log('SQLite connection successful:', rows);
  } finally {
    connection.release();
  }
}

export async function closeDatabaseConnection(): Promise<void> {
  await pool.end();
}


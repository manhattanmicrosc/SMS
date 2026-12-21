import 'dotenv/config';
import mysql from 'mysql2/promise';

const requiredEnv = [
  'DB_HOST',
  'DB_NAME',
  'DB_USER',
  'DB_PASSWORD',
] as const;

for (const key of requiredEnv) {
  if (!process.env[key]) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

const port = Number(process.env.DB_PORT || 3306);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('DB_PORT must be a valid port number.');
}

export const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,

  waitForConnections: true,
  connectionLimit: 10,
  maxIdle: 10,
  idleTimeout: 60000,
  queueLimit: 0,

  charset: 'utf8mb4',
  timezone: 'Z',
  decimalNumbers: true,
});

export async function testDatabaseConnection(): Promise<void> {
  const connection = await pool.getConnection();

  try {
    const [rows] = await connection.query(
      'SELECT DATABASE() AS database_name, VERSION() AS mysql_version'
    );

    console.log('MySQL connection successful:', rows);
  } finally {
    connection.release();
  }
}

export async function closeDatabaseConnection(): Promise<void> {
  await pool.end();
}

import pool from '../config/db.js';

const connection = await pool.getConnection();
try {
  await connection.query(
    "ALTER TABLE users MODIFY COLUMN role ENUM('citizen','authority','admin') NOT NULL DEFAULT 'citizen'"
  );
  console.log('Users role migration complete');
} finally {
  connection.release();
  await pool.end();
}

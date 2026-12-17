import bcrypt from 'bcryptjs';
import pool from '../config/db.js';
const { ADMIN_NAME = 'City Authority', ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 8) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD (8+ characters) in .env');
  process.exit(1);
}
const email = ADMIN_EMAIL.trim().toLowerCase();
const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
const [r] = await pool.execute(
  `INSERT INTO users (name,email,password,role) VALUES (?,?,?, 'authority')
   ON DUPLICATE KEY UPDATE name=VALUES(name), password=VALUES(password), role='authority'`,
  [ADMIN_NAME, email, passwordHash]);
console.log(r.affectedRows ? 'Authority account created or updated' : 'Authority account unchanged');
await pool.end();

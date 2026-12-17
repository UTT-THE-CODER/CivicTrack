import bcrypt from 'bcryptjs';
import pool from '../config/db.js';
const { ADMIN_NAME = 'City Authority', ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 8) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD (8+ characters) in .env');
  process.exit(1);
}
const [r] = await pool.execute(
  "INSERT IGNORE INTO users (name,email,password,role) VALUES (?,?,?,'authority')",
  [ADMIN_NAME, ADMIN_EMAIL.trim().toLowerCase(), await bcrypt.hash(ADMIN_PASSWORD, 12)]);
console.log(r.affectedRows ? 'Authority account created' : 'Email already exists; nothing changed');
await pool.end();

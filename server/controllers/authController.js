import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';
import { HttpError } from '../middleware/error.js';

const str = (v) => (typeof v === 'string' ? v.trim() : '');
const session = ({ id, name, email, role }) => ({
  token: jwt.sign({ id, role }, process.env.JWT_SECRET, { expiresIn: '1d' }),
  user: { id, name, email, role },
});

export async function register(req, res) {
  const name = str(req.body?.name), email = str(req.body?.email).toLowerCase();
  const password = req.body?.password;
  if (name.length < 2 || name.length > 100) throw new HttpError(400, 'Name must be 2–100 characters');
  if (email.length > 190 || !/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'Enter a valid email');
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72)
    throw new HttpError(400, 'Password must be 8–72 characters');
  try {
    const [r] = await pool.execute('INSERT INTO users (name,email,password) VALUES (?,?,?)',
      [name, email, await bcrypt.hash(password, 12)]);
    res.status(201).json(session({ id: r.insertId, name, email, role: 'citizen' }));
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'Email is already registered');
    throw e;
  }
}

export async function login(req, res) {
  const [[user]] = await pool.execute('SELECT * FROM users WHERE email = ?',
    [str(req.body?.email).toLowerCase()]);
  if (!user || !(await bcrypt.compare(String(req.body?.password ?? ''), user.password)))
    throw new HttpError(401, 'Invalid email or password');
  res.json(session(user));
}

export async function me(req, res) {
  const [[user]] = await pool.execute('SELECT id,name,email,role,created_at FROM users WHERE id = ?', [req.user.id]);
  if (!user) throw new HttpError(404, 'User not found');
  res.json({ user });
}

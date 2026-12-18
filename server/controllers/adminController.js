import pool from '../config/db.js';
import { HttpError } from '../middleware/error.js';

const str = (value) => typeof value === 'string' ? value.trim() : '';

export async function listUsers(req, res) {
  const search = str(req.query.search);
  const role = str(req.query.role);
  if (role && !['citizen', 'authority', 'admin'].includes(role)) {
    throw new HttpError(400, 'Invalid role filter');
  }
  const clauses = [];
  const params = [];
  if (search) {
    clauses.push('(name LIKE ? OR email LIKE ?)');
    const term = `%${search}%`;
    params.push(term, term);
  }
  if (role) {
    clauses.push('role = ?');
    params.push(role);
  }
  const where = clauses.length ? ` WHERE ${clauses.join(' AND ')}` : '';
  const [users] = await pool.execute(
    `SELECT id, name, email, role, created_at
     FROM users${where}
     ORDER BY created_at DESC`,
    params
  );
  res.json({ users });
}

export async function updateUserRole(req, res) {
  const userId = Number(req.params.id);
  const role = str(req.body?.role);
  if (!Number.isInteger(userId) || userId < 1) throw new HttpError(400, 'Invalid user ID');
  if (!['citizen', 'authority'].includes(role)) {
    throw new HttpError(400, 'Role must be citizen or authority');
  }
  if (userId === req.user.id) throw new HttpError(403, 'You cannot change your own role');

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[target]] = await connection.execute(
      'SELECT id, role FROM users WHERE id = ? FOR UPDATE',
      [userId]
    );
    if (!target) throw new HttpError(404, 'User not found');
    if (target.role === 'admin') throw new HttpError(403, 'Another admin role cannot be changed');
    if (target.role === role) throw new HttpError(409, `User is already ${role}`);
    await connection.execute('UPDATE users SET role = ? WHERE id = ?', [role, userId]);
    await connection.commit();
    res.json({ id: userId, role });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

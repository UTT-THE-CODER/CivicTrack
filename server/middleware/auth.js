import jwt from 'jsonwebtoken';
import pool from '../config/db.js';
export async function requireAuth(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  try {
    if (scheme !== 'Bearer') throw new Error();
    req.user = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return res.status(401).json({ message: 'Please log in again' });
  }
  try {
    const [[user]] = await pool.execute(
      'SELECT id, role FROM users WHERE id = ?',
      [req.user.id]
    );
    if (!user) return res.status(401).json({ message: 'Please log in again' });
    req.user.role = user.role;
    next();
  } catch (error) {
    next(error);
  }
}
export const requireRole = (role) => (req, res, next) =>
  req.user.role === role ? next() : res.status(403).json({ message: 'Access denied' });

export const requireAnyRole = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ message: 'Access denied' });

export async function optionalAuth(req, _res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) return next();
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    const [[user]] = await pool.execute('SELECT id, role FROM users WHERE id = ?', [decoded.id]);
    if (user) req.user = { id: user.id, role: user.role };
  } catch {
    req.user = null;
  }
  next();
}

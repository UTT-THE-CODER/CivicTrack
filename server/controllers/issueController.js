import pool from '../config/db.js';
import { HttpError } from '../middleware/error.js';
import { removeCloudinaryImage, uploadIssueImageToCloudinary } from '../middleware/upload.js';

const categories = new Set(['pothole', 'garbage', 'streetlight', 'water_leakage', 'drainage', 'other']);
const statuses = ['Submitted', 'Under Review', 'In Progress', 'Resolved'];
const str = (value) => typeof value === 'string' ? value.trim() : '';

function issueWhere(filters) {
  const clauses = [];
  const params = [];
  if (filters.includeDeleted) {
    // Dedicated trash queries opt in explicitly.
  } else if (filters.deletedOnly) {
    clauses.push('i.deleted_at IS NOT NULL');
  } else {
    clauses.push('i.deleted_at IS NULL');
  }
  if (filters.status) { clauses.push('i.status = ?'); params.push(filters.status); }
  if (filters.category) { clauses.push('i.category = ?'); params.push(filters.category); }
  if (filters.mine) { clauses.push('i.user_id = ?'); params.push(filters.userId); }
  if (filters.search) {
    clauses.push('(i.title LIKE ? OR i.description LIKE ? OR i.address LIKE ?)');
    const term = `%${filters.search}%`;
    params.push(term, term, term);
  }
  return { sql: clauses.length ? ` WHERE ${clauses.join(' AND ')}` : '', params };
}

export async function listIssues(req, res) {
  const status = str(req.query.status);
  const category = str(req.query.category);
  const search = str(req.query.search);
  if (status && !statuses.includes(status)) throw new HttpError(400, 'Invalid status');
  if (category && !categories.has(category)) throw new HttpError(400, 'Invalid category');
  const mine = req.query.mine === 'true';
  const userId = req.user?.id;
  const where = issueWhere({ status, category, search, mine, userId });
  if (mine && !userId) throw new HttpError(401, 'Please log in again');
  const [issues] = await pool.execute(
    `SELECT i.*, u.name AS reporter_name,
      (SELECT COUNT(*) FROM issue_votes v WHERE v.issue_id = i.id) AS vote_count,
      EXISTS(SELECT 1 FROM issue_votes v WHERE v.issue_id = i.id AND v.user_id = ?) AS has_voted
     FROM issues i JOIN users u ON u.id = i.user_id${where.sql}
     ORDER BY i.created_at DESC`,
    [userId || 0, ...where.params]
  );
  res.json({ issues });
}

export async function createIssue(req, res) {
  const failValidation = (message) => {
    throw new HttpError(400, message);
  };
  const title = str(req.body?.title);
  const description = str(req.body?.description);
  const category = str(req.body?.category);
  const address = str(req.body?.address);
  const latitude = Number(req.body?.latitude);
  const longitude = Number(req.body?.longitude);
  if (title.length < 5 || title.length > 150) failValidation('Title must be 5–150 characters');
  if (description.length < 10 || description.length > 3000) failValidation('Description must be 10–3000 characters');
  if (!categories.has(category)) failValidation('Invalid category');
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) failValidation('Valid latitude is required');
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) failValidation('Valid longitude is required');
  let uploadedImage = null;
  try {
    uploadedImage = await uploadIssueImageToCloudinary(req.file);
  } catch (error) {
    throw error;
  }
  const imageUrl = uploadedImage?.secureUrl || null;
  let connection = null;
  let transactionStarted = false;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;
    const [result] = await connection.execute(
      `INSERT INTO issues (user_id,title,description,category,image_url,latitude,longitude,address)
       VALUES (?,?,?,?,?,?,?,?)`,
      [req.user.id, title, description, category, imageUrl, latitude, longitude, address || null]
    );
    await connection.execute(
      `INSERT INTO issue_updates (issue_id,authority_id,old_status,new_status,remarks)
       VALUES (?,NULL,'Submitted','Submitted','Issue submitted')`,
      [result.insertId]
    );
    await connection.commit();
    transactionStarted = false;
    res.status(201).json({ id: result.insertId });
  } catch (error) {
    if (connection && transactionStarted) {
      await connection.rollback();
    }
    if (uploadedImage?.publicId) await removeCloudinaryImage(uploadedImage.publicId);
    throw error;
  } finally {
    if (connection) connection.release();
  }
}

export async function getIssue(req, res) {
  const issueId = Number(req.params.id);
  if (!Number.isInteger(issueId)) throw new HttpError(400, 'Invalid issue ID');
  const [[issue]] = await pool.execute(
    `SELECT i.*, u.name AS reporter_name,
      (SELECT COUNT(*) FROM issue_votes v WHERE v.issue_id = i.id) AS vote_count,
      EXISTS(SELECT 1 FROM issue_votes v WHERE v.issue_id = i.id AND v.user_id = ?) AS has_voted
     FROM issues i JOIN users u ON u.id = i.user_id WHERE i.id = ? AND i.deleted_at IS NULL`,
    [req.user?.id || 0, issueId]
  );
  if (!issue) throw new HttpError(404, 'Issue not found');
  const [history] = await pool.execute(
    `SELECT u.id,u.name AS updated_by,u.role,iu.old_status,iu.new_status,iu.remarks,iu.created_at
     FROM issue_updates iu LEFT JOIN users u ON u.id = iu.authority_id
     WHERE iu.issue_id = ? ORDER BY iu.created_at ASC, iu.id ASC`,
    [issueId]
  );
  res.json({ issue, history });
}

export async function toggleVote(req, res) {
  const issueId = Number(req.params.id);
  if (!Number.isInteger(issueId)) throw new HttpError(400, 'Invalid issue ID');
  const [[issue]] = await pool.execute('SELECT id FROM issues WHERE id = ? AND deleted_at IS NULL', [issueId]);
  if (!issue) throw new HttpError(404, 'Issue not found');
  try {
    await pool.execute('INSERT INTO issue_votes (issue_id,user_id) VALUES (?,?)', [issueId, req.user.id]);
    res.json({ has_voted: true });
  } catch (error) {
    if (error.code !== 'ER_DUP_ENTRY') throw error;
    await pool.execute('DELETE FROM issue_votes WHERE issue_id = ? AND user_id = ?', [issueId, req.user.id]);
    res.json({ has_voted: false });
  }
}

export async function updateIssueStatus(req, res) {
  const issueId = Number(req.params.id);
  const status = str(req.body?.status);
  const remarks = str(req.body?.remarks);
  if (!Number.isInteger(issueId)) throw new HttpError(400, 'Invalid issue ID');
  if (!statuses.includes(status)) throw new HttpError(400, 'Invalid status');
  if (remarks.length > 2000) throw new HttpError(400, 'Remarks must be 2000 characters or fewer');
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[issue]] = await connection.execute(
      'SELECT status FROM issues WHERE id = ? AND deleted_at IS NULL FOR UPDATE',
      [issueId]
    );
    if (!issue) throw new HttpError(404, 'Issue not found');
    const statusChanged = issue.status !== status;
    if (statusChanged) {
      await connection.execute('UPDATE issues SET status = ? WHERE id = ?', [status, issueId]);
    }
    if (statusChanged || remarks) {
      await connection.execute(
        `INSERT INTO issue_updates (issue_id,authority_id,old_status,new_status,remarks)
         VALUES (?,?,?,?,?)`,
        [issueId, req.user.id, issue.status, status, remarks || null]
      );
    }
    await connection.commit();
    res.json({ status, remarksSaved: Boolean(remarks), statusChanged: statusChanged });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function adminDashboard(_req, res) {
  const [[stats]] = await pool.execute(
    `SELECT
      COUNT(*) AS total,
      SUM(status='Submitted') AS submitted,
      SUM(status='Under Review') AS under_review,
      SUM(status='In Progress') AS in_progress,
      SUM(status='Resolved') AS resolved,
      SUM(status IN ('Submitted','Under Review')) AS attention
     FROM issues
     WHERE deleted_at IS NULL`
  );
  const [recent] = await pool.execute(
    `SELECT i.*, u.name AS reporter_name     FROM issues i
     JOIN users u ON u.id=i.user_id
     WHERE i.deleted_at IS NULL
     ORDER BY i.created_at DESC LIMIT 8`
  );
  res.json({ stats, recent });
}

export async function adminIssues(req, res) {
  const status = str(req.query.status);
  const category = str(req.query.category);
  if (status && !statuses.includes(status)) throw new HttpError(400, 'Invalid status');
  if (category && !categories.has(category)) throw new HttpError(400, 'Invalid category');
  const where = issueWhere({ status, category });
  const [issues] = await pool.execute(
    `SELECT i.*,u.name AS reporter_name,
      (SELECT COUNT(*) FROM issue_votes v WHERE v.issue_id=i.id) AS vote_count
     FROM issues i JOIN users u ON u.id=i.user_id${where.sql} ORDER BY i.created_at DESC`,
    where.params
  );
  res.json({ issues });
}

export async function softDeleteIssue(req, res) {
  const issueId = Number(req.params.id);
  if (!Number.isInteger(issueId) || issueId < 1) throw new HttpError(400, 'Invalid issue ID');
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[issue]] = await connection.execute(
      'SELECT id, deleted_at FROM issues WHERE id = ? FOR UPDATE',
      [issueId]
    );
    if (!issue) throw new HttpError(404, 'Issue not found');
    if (issue.deleted_at) throw new HttpError(409, 'Issue is already deleted');
    await connection.execute(
      'UPDATE issues SET deleted_at = CURRENT_TIMESTAMP, deleted_by = ? WHERE id = ?',
      [req.user.id, issueId]
    );
    await connection.commit();
    res.json({ id: issueId, deleted: true });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function restoreIssue(req, res) {
  const issueId = Number(req.params.id);
  if (!Number.isInteger(issueId) || issueId < 1) throw new HttpError(400, 'Invalid issue ID');
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[issue]] = await connection.execute(
      'SELECT id, deleted_at FROM issues WHERE id = ? FOR UPDATE',
      [issueId]
    );
    if (!issue) throw new HttpError(404, 'Issue not found');
    if (!issue.deleted_at) throw new HttpError(409, 'Issue is not deleted');
    await connection.execute(
      'UPDATE issues SET deleted_at = NULL, deleted_by = NULL WHERE id = ?',
      [issueId]
    );
    await connection.commit();
    res.json({ id: issueId, restored: true });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function listDeletedIssues(_req, res) {
  const [issues] = await pool.execute(
    `SELECT i.*, u.name AS reporter_name,
      deleter.name AS deleted_by_name,
      (SELECT COUNT(*) FROM issue_votes v WHERE v.issue_id = i.id) AS vote_count
     FROM issues i
     JOIN users u ON u.id = i.user_id
     LEFT JOIN users deleter ON deleter.id = i.deleted_by
     WHERE i.deleted_at IS NOT NULL
     ORDER BY i.deleted_at DESC`
  );
  res.json({ issues });
}

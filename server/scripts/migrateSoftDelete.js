import pool from '../config/db.js';

const connection = await pool.getConnection();
try {
  const [deletedAt] = await connection.execute(
    `SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'issues' AND COLUMN_NAME = 'deleted_at'`
  );
  if (!deletedAt.length) {
    await connection.query('ALTER TABLE issues ADD COLUMN deleted_at DATETIME NULL');
  }

  const [deletedBy] = await connection.execute(
    `SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'issues' AND COLUMN_NAME = 'deleted_by'`
  );
  if (!deletedBy.length) {
    await connection.query('ALTER TABLE issues ADD COLUMN deleted_by INT NULL');
  }

  const [foreignKey] = await connection.execute(
    `SELECT 1 FROM information_schema.TABLE_CONSTRAINTS
     WHERE CONSTRAINT_SCHEMA = DATABASE()
       AND TABLE_NAME = 'issues'
       AND CONSTRAINT_TYPE = 'FOREIGN KEY'
       AND CONSTRAINT_NAME = 'fk_issues_deleted_by'`
  );
  if (!foreignKey.length) {
    await connection.query(
      'ALTER TABLE issues ADD CONSTRAINT fk_issues_deleted_by FOREIGN KEY (deleted_by) REFERENCES users(id) ON DELETE SET NULL'
    );
  }

  const [index] = await connection.execute(
    `SELECT 1 FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'issues' AND INDEX_NAME = 'idx_issues_deleted_at'`
  );
  if (!index.length) {
    await connection.query('CREATE INDEX idx_issues_deleted_at ON issues (deleted_at)');
  }
  console.log('Issue soft-delete migration complete');
} finally {
  connection.release();
  await pool.end();
}

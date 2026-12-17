import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import mysql from 'mysql2/promise';
import 'dotenv/config';

const randomSecret = (bytes = 48) => crypto.randomBytes(bytes).toString('hex');
const envPath = new URL('../.env', import.meta.url);

const root = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_ADMIN_USER || 'root',
  password: process.env.DB_ADMIN_PASSWORD || process.env.DB_PASSWORD,
  allowPublicKeyRetrieval: true,
});

const appUser = 'civictrack_app';
const appPassword = randomSecret();
const dbName = process.env.DB_NAME;
const escapedDb = mysql.escapeId(dbName);
const escapedUser = mysql.escape(appUser);

await root.query(`CREATE USER IF NOT EXISTS ${escapedUser}@'127.0.0.1' IDENTIFIED BY ${mysql.escape(appPassword)}`);
await root.query(`ALTER USER ${escapedUser}@'127.0.0.1' IDENTIFIED BY ${mysql.escape(appPassword)}`);
await root.query(`CREATE USER IF NOT EXISTS ${escapedUser}@'localhost' IDENTIFIED BY ${mysql.escape(appPassword)}`);
await root.query(`ALTER USER ${escapedUser}@'localhost' IDENTIFIED BY ${mysql.escape(appPassword)}`);
await root.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON ${escapedDb}.* TO ${escapedUser}@'127.0.0.1'`);
await root.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON ${escapedDb}.* TO ${escapedUser}@'localhost'`);
await root.query('FLUSH PRIVILEGES');
await root.end();

const jwtSecret = randomSecret();
const adminPassword = randomSecret(24);
let envText = await fs.readFile(envPath, 'utf8');
const replacements = {
  DB_USER: appUser,
  DB_PASSWORD: appPassword,
  JWT_SECRET: jwtSecret,
  ADMIN_PASSWORD: adminPassword,
};
for (const [key, value] of Object.entries(replacements)) {
  if (new RegExp(`^${key}=.*$`, 'm').test(envText)) {
    envText = envText.replace(new RegExp(`^${key}=.*$`, 'm'), `${key}=${value}`);
  } else {
    envText += `\n${key}=${value}\n`;
  }
}
await fs.writeFile(envPath, envText);
console.log('Local database application credentials, JWT secret, and authority password have been rotated.');

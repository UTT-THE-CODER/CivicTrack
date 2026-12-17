import fs from 'node:fs/promises';
import mysql from 'mysql2/promise';
import { dbConfig } from '../config/db.js';
const db = await mysql.createConnection({ ...dbConfig, multipleStatements: true });
const name = mysql.escapeId(process.env.DB_NAME);
await db.query(`CREATE DATABASE IF NOT EXISTS ${name} CHARACTER SET utf8mb4; USE ${name};`);
await db.query(await fs.readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
await db.end();
console.log('Database ready');

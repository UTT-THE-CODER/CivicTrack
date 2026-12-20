import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import routes from './routes/index.js';
import { errorHandler } from './middleware/error.js';
if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is missing');
const app = express();
const allowedOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((origin) => origin.trim())
  .map((origin) => origin.replace(/\/$/, ''))
  .filter(Boolean);
app.use((req, res, next) => {
  const origin = req.get('origin');
  const forwardedProto = req.get('x-forwarded-proto');
  const protocol = (forwardedProto ? forwardedProto.split(',')[0].trim() : req.protocol);
  const host = req.get('x-forwarded-host')?.split(',')[0].trim() || req.get('host');
  const normalizedOrigin = origin?.replace(/\/$/, '');
  const sameOrigin = normalizedOrigin && host
    ? normalizedOrigin === `${protocol}://${host}`
    : false;
  const allowed = !origin || allowedOrigins.length === 0
    || allowedOrigins.includes(normalizedOrigin)
    || sameOrigin;

  cors({
    origin: allowed ? (origin ? origin : false) : (origin, callback) => {
      const error = new Error('Origin is not allowed');
      error.status = 403;
      callback(error);
    },
  })(req, res, next);
});
app.use(express.json({ limit: '20kb' }));
app.use('/api', routes);
app.use((req, res) => res.status(404).json({ message: 'Not found' }));
app.use(errorHandler);

const entrypoint = process.argv[1] ? path.resolve(process.argv[1]) : '';
const currentFile = fileURLToPath(import.meta.url);
if (entrypoint === currentFile) {
  app.listen(process.env.PORT || 5000, () => console.log('API running'));
}

export default app;

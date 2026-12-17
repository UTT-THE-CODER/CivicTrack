import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import routes from './routes/index.js';
import { errorHandler } from './middleware/error.js';
import { uploadDirectory } from './middleware/upload.js';
if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is missing');
const app = express();
const allowedOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Origin is not allowed'));
    }
  },
}));
app.use(express.json({ limit: '20kb' }));
app.use('/uploads', express.static(uploadDirectory));
app.use('/api', routes);
app.use((req, res) => res.status(404).json({ message: 'Not found' }));
app.use(errorHandler);

const entrypoint = process.argv[1] ? path.resolve(process.argv[1]) : '';
const currentFile = fileURLToPath(import.meta.url);
if (entrypoint === currentFile) {
  app.listen(process.env.PORT || 5000, () => console.log('API running'));
}

export default app;

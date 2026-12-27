import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { apiRouter } from './routes/api.js';
import { connectDatabase } from './services/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDistDir = path.resolve(__dirname, '../../client/dist');
const hasClientDist = fs.existsSync(path.join(clientDistDir, 'index.html'));

const app = express();
const PORT = Number(process.env.PORT || 4000);

const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter((o) => o && o !== '*');

app.use(
  cors((req, callback) => {
    const origin = req.headers.origin;
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const sameOrigin = origin && host && origin === `${proto}://${host}`;

    if (!origin || sameOrigin || allowedOrigins.includes(origin)) {
      return callback(null, { origin: true });
    }
    const err = new Error(`Origin ${origin} is not allowed by CORS.`);
    err.status = 403;
    return callback(err);
  })
);

app.use(express.json({ limit: '100kb' }));

app.use('/api', apiRouter);

if (hasClientDist) {
  app.use(express.static(clientDistDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDistDir, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.json({
      name: 'OpenSource Bridge API',
      tagline: 'Better contributors. Happier maintainers.',
      health: '/api/health',
    });
  });
}

app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status >= 500) {
    console.error('[server] Unhandled error:', err.message);
  }
  res.status(status).json({
    error: status === 403 ? err.message : 'Unexpected server error.',
  });
});

async function start() {
  await connectDatabase();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[server] OpenSource Bridge listening on http://localhost:${PORT}`);
  });
}

start();

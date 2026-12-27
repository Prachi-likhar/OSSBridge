import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { apiRouter } from './routes/api.js';
import { connectDatabase } from './services/db.js';

const app = express();
const PORT = Number(process.env.PORT || 4000);

const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin / curl / health checks without Origin header
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} is not allowed by CORS.`));
    },
  })
);

app.use(express.json({ limit: '100kb' }));

app.get('/', (_req, res) => {
  res.json({
    name: 'OpenSource Bridge API',
    tagline: 'Better contributors. Happier maintainers.',
    health: '/api/health',
  });
});

app.use('/api', apiRouter);

app.use((err, _req, res, _next) => {
  console.error('[server] Unhandled error:', err.message);
  res.status(500).json({ error: 'Unexpected server error.' });
});

async function start() {
  await connectDatabase();
  app.listen(PORT, () => {
    console.log(`[server] OpenSource Bridge API listening on http://localhost:${PORT}`);
  });
}

start();

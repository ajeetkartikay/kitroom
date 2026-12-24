import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import morgan from 'morgan';
import { requireAuth, requireRole } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { validate } from './middleware/validate.js';
import { authRoutes } from './routes/auth.js';
import { equipmentRoutes } from './routes/equipment.js';
import { loanRoutes } from './routes/loans.js';
import { peopleRoutes } from './routes/people.js';
import { listActivity } from './services/activityService.js';
import { subscribe } from './services/liveUpdates.js';
import { getStats } from './services/statsService.js';
import { activityQuery } from './validation/schemas.js';

const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');

/** Builds the app without opening a port, so tests can use it directly. */
export function createApp({ jwtSecret, sendCode, nodeEnv = 'development', authLimit = 20, demo = false }) {
  const app = express();
  const production = nodeEnv === 'production';
  const auth = requireAuth(jwtSecret);

  if (production) app.set('trust proxy', 1); // hosts such as Render put one proxy in front
  app.use(helmet());
  if (nodeEnv !== 'test') app.use(morgan(production ? 'combined' : 'dev'));
  app.use(express.json({ limit: '20kb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    const up = mongoose.connection.readyState === 1;
    res.status(up ? 200 : 503).json({ status: up ? 'ok' : 'database unavailable', demo });
  });
  app.use('/api/auth', authRoutes({ auth, jwtSecret, secureCookie: production, authLimit, sendCode, demo }));
  const approved = requireRole('member', 'manager'); // not people whose application is pending
  const manager = requireRole('manager');
  app.use('/api/equipment', auth, approved, equipmentRoutes);
  app.use('/api/loans', auth, approved, loanRoutes);
  app.use('/api/people', auth, manager, peopleRoutes);
  app.get('/api/activity', auth, manager, validate({ query: activityQuery }), async (req, res) => {
    res.json(await listActivity(req.valid.query));
  });
  app.get('/api/stats', auth, manager, async (_req, res) => res.json(await getStats()));
  app.get('/api/events', auth, subscribe);
  app.use('/api', notFoundHandler);

  // In production one server handles both the API and the built React app.
  if (production && fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('/{*path}', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}

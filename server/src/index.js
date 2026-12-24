import { createApp } from './app.js';
import { connectDb, disconnectDb } from './config/db.js';
import { loadEnv } from './config/env.js';

try {
  const env = loadEnv();
  await connectDb(env.MONGODB_URI);
  const app = createApp({ jwtSecret: env.JWT_SECRET, nodeEnv: env.NODE_ENV });
  const server = app.listen(env.PORT, (err) => {
    if (err) throw err;
    console.log(`API ready on http://localhost:${env.PORT}`);
  });

  // Finish requests that are in progress before closing the database.
  const stop = () => server.close(() => disconnectDb().then(() => process.exit(0)));
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
} catch (err) {
  console.error(`Could not start: ${err.message}`);
  process.exit(1);
}

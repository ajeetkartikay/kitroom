import { createApp } from './app.js';
import { connectDb, disconnectDb } from './config/db.js';
import { loadEnv } from './config/env.js';
import { createMailer } from './services/mailer.js';
import { startSweeper } from './services/waitlistService.js';

try {
  const env = loadEnv();
  // The demo starts fresh every time. It always uses its own database, so it can never erase real data.
  await connectDb(env.MONGODB_URI, env.DEMO_MODE ? 'kitroom-demo' : undefined);
  if (env.DEMO_MODE) await (await import('../scripts/seedData.js')).seed();
  const app = createApp({
    jwtSecret: env.JWT_SECRET,
    nodeEnv: env.NODE_ENV,
    demo: env.DEMO_MODE,
    ...(env.DEMO_MODE && { authLimit: 200 }), // many people share the demo accounts
    sendCode: createMailer({ smtpUrl: env.SMTP_URL, from: env.MAIL_FROM }),
  });
  const stopSweeper = startSweeper();
  const server = app.listen(env.PORT, (err) => {
    if (err) throw err;
    console.log(`API ready on http://localhost:${env.PORT}`);
  });

  // Finish requests that are in progress before closing the database.
  const stop = () => {
    stopSweeper();
    server.close(() => disconnectDb().then(() => process.exit(0)));
    // Live update connections never end by themselves, so close whatever is left after 3 seconds.
    setTimeout(() => server.closeAllConnections(), 3000).unref();
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
} catch (err) {
  console.error(`Could not start: ${err.message}`);
  process.exit(1);
}

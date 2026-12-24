// Runs the API on a temporary in-memory MongoDB with sample data. Nothing to install or configure.
import { randomBytes } from 'node:crypto';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { connectDb } from '../src/config/db.js';
import { createMailer } from '../src/services/mailer.js';
import { startSweeper } from '../src/services/waitlistService.js';
import { DEMO_PASSWORD, seed } from './seedData.js';

console.log('Starting a temporary MongoDB (the first run downloads it)...');
const mongo = await MongoMemoryServer.create();
await connectDb(mongo.getUri('kitroom'));
await seed();
startSweeper();

createApp({ jwtSecret: randomBytes(32).toString('hex'), authLimit: 200, demo: true, sendCode: createMailer({}) }).listen(5000, (err) => {
  if (err) throw err;
  console.log(`API ready. Manager: manager@kitroom.test  Member: asha@kitroom.test  Password: ${DEMO_PASSWORD}`);
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => mongo.stop().then(() => process.exit(0)));

import { connectDb, disconnectDb } from '../src/config/db.js';
import { loadEnv } from '../src/config/env.js';
import { User } from '../src/models/User.js';
import { DEMO_PASSWORD, seed } from './seedData.js';

const env = loadEnv();
await connectDb(env.MONGODB_URI);
if (env.NODE_ENV === 'production') {
  console.error('Refusing to seed a production database.');
  process.exitCode = 1;
} else if ((await User.exists({})) && !process.argv.includes('--reset')) {
  console.error('This database already has data. To replace it, run: npm run seed -- --reset');
  process.exitCode = 1;
} else {
  await seed();
  console.log(`Sample data ready. Sign in as manager@kitroom.test or asha@kitroom.test, password ${DEMO_PASSWORD}`);
}
await disconnectDb();

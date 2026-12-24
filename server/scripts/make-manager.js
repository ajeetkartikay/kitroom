import { connectDb, disconnectDb } from '../src/config/db.js';
import { loadEnv } from '../src/config/env.js';
import { User } from '../src/models/User.js';

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error('Usage: npm run make-manager -- someone@example.com');
  process.exit(1);
}
await connectDb(loadEnv().MONGODB_URI);
const user = await User.findOneAndUpdate({ email }, { role: 'manager' });
console.log(user ? `${email} is now a manager.` : `No account with the email ${email}.`);
if (!user) process.exitCode = 1;
await disconnectDb();

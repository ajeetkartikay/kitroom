import { connectDb, disconnectDb } from '../src/config/db.js';
import { loadEnv } from '../src/config/env.js';
import { findStockDrift } from '../src/services/statsService.js';

await connectDb(loadEnv().MONGODB_URI);
const drift = await findStockDrift();
if (drift.length) {
  console.table(drift);
  process.exitCode = 1;
} else {
  console.log('Stock counts match the loans.');
}
await disconnectDb();

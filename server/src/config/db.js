import mongoose from 'mongoose';
import { Activity } from '../models/Activity.js';
import { Equipment } from '../models/Equipment.js';
import { Loan } from '../models/Loan.js';
import { Signup } from '../models/Signup.js';
import { User } from '../models/User.js';

/** Uses the database named in the address, unless another name is given. */
export async function connectDb(uri, dbName) {
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 8000 });
  // Some business rules rely on unique indexes, so they must exist before we accept traffic.
  await Promise.all([User.init(), Equipment.init(), Loan.init(), Signup.init(), Activity.init()]);
}

export const disconnectDb = () => mongoose.disconnect();

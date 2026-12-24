import mongoose from 'mongoose';

/**
 * Someone who filled in the form but has not proved the email is theirs yet. It becomes a
 * User only after the right code, so the users collection never holds unverified people.
 */
const signupSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true },
  phone: { type: String, required: true },
  address: { type: String, required: true },
  as: { type: String, enum: ['member', 'manager'], required: true },
  rollNumber: String,
  staffId: String,
  position: String,
  passwordHash: { type: String, required: true },
  codeHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
});

// MongoDB deletes each document by itself once expiresAt has passed.
signupSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Signup = mongoose.model('Signup', signupSchema);

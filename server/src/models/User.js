import mongoose from 'mongoose';

export const ROLES = ['member', 'manager'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'member' },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, { _id, name, email, role }) => ({ id: _id, name, email, role }),
    },
  },
);

export const User = mongoose.model('User', userSchema);

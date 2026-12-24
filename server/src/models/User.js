import mongoose from 'mongoose';

export const ROLES = ['member', 'manager'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true },
    address: { type: String, required: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'member' },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, { _id, name, email, role, phone, address }) => ({ id: _id, name, email, role, phone, address }),
    },
  },
);

export const User = mongoose.model('User', userSchema);

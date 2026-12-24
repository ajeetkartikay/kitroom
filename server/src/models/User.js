import mongoose from 'mongoose';

// `pending` is someone who asked to be a manager. They can sign in, but do nothing yet.
export const ROLES = ['member', 'manager', 'pending'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true },
    address: { type: String, required: true },
    rollNumber: String, // members
    staffId: String, // managers
    position: String, // managers
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'member' },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, { _id, name, email, role, phone, address, rollNumber, staffId, position }) => ({
        id: _id, name, email, role, phone, address, rollNumber, staffId, position,
      }),
    },
  },
);

export const User = mongoose.model('User', userSchema);

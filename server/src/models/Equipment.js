import mongoose from 'mongoose';

export const CATEGORIES = ['Football', 'Cricket', 'Badminton', 'Basketball', 'Volleyball', 'Table tennis', 'Athletics', 'Fitness', 'Other'];

/**
 * `available` is stored instead of being computed from loans, because one atomic update on
 * this document can then check stock and take it. See services/loanService.js.
 *
 * Invariant: available + (units on issued and held loans) === total
 */
const equipmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, enum: CATEGORIES, required: true },
    location: { type: String, trim: true, default: '' },
    total: { type: Number, required: true, min: 0 },
    available: { type: Number, required: true, min: 0 },
    maxPerLoan: { type: Number, required: true, min: 1 },
    maxDays: { type: Number, required: true, min: 1 },
    archived: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, { _id, __v, ...rest }) => ({ id: _id, ...rest }),
    },
  },
);

// Names are unique ignoring case, but an archived item does not block reusing its name.
equipmentSchema.index(
  { name: 1 },
  {
    unique: true,
    collation: { locale: 'en', strength: 2 },
    partialFilterExpression: { archived: false },
  },
);

export const Equipment = mongoose.model('Equipment', equipmentSchema);

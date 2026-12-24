import mongoose from 'mongoose';

export const LOAN_STATUSES = ['requested', 'issued', 'returned', 'rejected', 'cancelled'];

const { ObjectId } = mongoose.Schema.Types;

const loanSchema = new mongoose.Schema(
  {
    borrower: { type: ObjectId, ref: 'User', required: true },
    equipment: { type: ObjectId, ref: 'Equipment', required: true },
    qty: { type: Number, required: true, min: 1 },
    days: { type: Number, required: true, min: 1 },
    purpose: { type: String, trim: true, default: '' },
    status: { type: String, enum: LOAN_STATUSES, default: 'requested' },
    // True while requested or issued. It exists so the partial unique index below can use it.
    open: { type: Boolean, default: true },
    dueAt: Date,
    damaged: { type: Number, default: 0, min: 0 },
    history: [
      {
        _id: false,
        status: { type: String, enum: LOAN_STATUSES },
        by: { type: ObjectId, ref: 'User' },
        at: { type: Date, default: Date.now },
        note: String,
      },
    ],
  },
  { timestamps: true },
);

// One open loan per member per item. The database enforces it, so a double click cannot beat it.
loanSchema.index(
  { borrower: 1, equipment: 1 },
  { unique: true, partialFilterExpression: { open: true } },
);
loanSchema.index({ status: 1, dueAt: 1 });
loanSchema.index({ borrower: 1, createdAt: -1 });

// Overdue is worked out from the due date, never stored, so it can never be out of date.
loanSchema.virtual('overdue').get(function overdue() {
  return this.status === 'issued' && this.dueAt < new Date();
});

loanSchema.set('toJSON', {
  virtuals: ['overdue'],
  transform: (_doc, { _id, __v, open: _open, id: _id2, ...rest }) => ({ id: _id, ...rest }),
});

export const Loan = mongoose.model('Loan', loanSchema);

import mongoose from 'mongoose';

/**
 * One line in the activity log. The summary is a plain sentence with the names as they were at
 * the time, so it stays true if an item or person is renamed later. Nothing in the app
 * updates or deletes these.
 */
const activitySchema = new mongoose.Schema({
  action: { type: String, required: true, immutable: true }, // group.verb, e.g. "loan.issued"
  by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', immutable: true }, // empty: done by the system
  summary: { type: String, required: true, immutable: true },
  changes: [{ _id: false, field: String, before: mongoose.Schema.Types.Mixed, after: mongoose.Schema.Types.Mixed }],
  at: { type: Date, default: Date.now, immutable: true },
});
activitySchema.index({ at: -1 });

activitySchema.set('toJSON', {
  transform: (_doc, { _id, __v, ...rest }) => ({ id: _id, ...rest }),
});

export const Activity = mongoose.model('Activity', activitySchema);

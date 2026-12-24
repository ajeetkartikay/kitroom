import { Activity } from '../models/Activity.js';
import { paginate } from '../utils/paginate.js';
import { escapeRegex } from '../utils/escapeRegex.js';

/** Adds a line to the log. The action itself already succeeded, so a failure here must not undo it. */
export async function record({ action, by, summary, changes }) {
  try {
    await Activity.create({ action, by, summary, changes });
  } catch (err) {
    console.error('Could not write to the activity log:', err);
  }
}

/** Lists the fields that differ between two versions of a document. */
export const diff = (before, after, fields) =>
  fields
    .filter((field) => before[field] !== after[field])
    .map((field) => ({ field, before: before[field], after: after[field] }));

export function listActivity({ group, search, from, to, page, limit }) {
  const filter = {};
  if (group) filter.action = { $regex: `^${group}\\.` };
  if (search) filter.summary = { $regex: escapeRegex(search), $options: 'i' };
  if (from || to) filter.at = { ...(from && { $gte: from }), ...(to && { $lt: to }) };
  return paginate(Activity, filter, { page, limit, sort: { at: -1, _id: -1 }, populate: [{ path: 'by', select: 'name' }] });
}

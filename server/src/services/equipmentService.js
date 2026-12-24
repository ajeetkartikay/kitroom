import { Equipment } from '../models/Equipment.js';
import { Loan } from '../models/Loan.js';
import { conflict, notFound } from '../utils/errors.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { paginate } from '../utils/paginate.js';
import { diff } from './activityService.js';
import { serveQueue } from './waitlistService.js';

export async function listEquipment({ search, category, inStock, page, limit }) {
  const filter = { archived: false };
  if (search) filter.name = { $regex: escapeRegex(search), $options: 'i' };
  if (category) filter.category = category;
  if (inStock) filter.available = { $gt: 0 };
  const result = await paginate(Equipment, filter, { page, limit, sort: { category: 1, name: 1, _id: 1 } });

  // How many people are in line for each item on this page.
  const lines = await Loan.aggregate([
    { $match: { status: 'waiting', equipment: { $in: result.items.map((i) => i._id) } } },
    { $group: { _id: '$equipment', people: { $sum: 1 } } },
  ]);
  const waiting = new Map(lines.map((l) => [String(l._id), l.people]));
  return { ...result, items: result.items.map((i) => ({ ...i.toJSON(), waiting: waiting.get(i.id) ?? 0 })) };
}

export const createEquipment = (data) => Equipment.create({ ...data, available: data.total });

/** Returns the updated item and a list of what changed. */
export async function updateEquipment(id, { total, ...fields }) {
  const item = await Equipment.findOne({ _id: id, archived: false });
  if (!item) throw notFound('Equipment');

  const filter = { _id: id, archived: false };
  const update = { $set: fields };
  if (total !== undefined) {
    // Move `available` by the same amount as `total`. The filter makes sure nobody else
    // changed the total meanwhile, and that we are not removing units that are on loan.
    const delta = total - item.total;
    filter.total = item.total;
    filter.available = { $gte: -delta };
    update.$inc = { total: delta, available: delta };
  }

  const updated = await Equipment.findOneAndUpdate(filter, update, { returnDocument: 'after', runValidators: true });
  if (!updated) {
    throw conflict('STOCK_IN_USE', 'Total cannot go below the number of units currently on loan');
  }
  // New units go to the people in line first. With fewer units, some may have to leave the line.
  if (updated.total !== item.total) await serveQueue(id);
  return { item: updated, changes: diff(item, updated, ['name', 'category', 'location', 'total', 'maxPerLoan', 'maxDays']) };
}

/** Archived rather than deleted, so old loans still show what was borrowed. */
export async function archiveEquipment(id) {
  if (await Loan.exists({ equipment: id, status: { $in: ['requested', 'waiting'] } })) {
    throw conflict('HAS_REQUESTS', 'Answer the pending requests for this item first');
  }
  const archived = await Equipment.findOneAndUpdate(
    { _id: id, archived: false, $expr: { $eq: ['$available', '$total'] } },
    { archived: true },
  );
  if (archived) return archived;
  if (await Equipment.exists({ _id: id, archived: false })) {
    throw conflict('STOCK_IN_USE', 'Some units are still on loan or held for someone');
  }
  throw notFound('Equipment');
}

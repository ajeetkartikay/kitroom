import { Equipment } from '../models/Equipment.js';
import { Loan } from '../models/Loan.js';
import { conflict, notFound } from '../utils/errors.js';
import { paginate } from '../utils/paginate.js';

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function listEquipment({ search, category, inStock, page, limit }) {
  const filter = { archived: false };
  if (search) filter.name = { $regex: escapeRegex(search), $options: 'i' };
  if (category) filter.category = category;
  if (inStock) filter.available = { $gt: 0 };
  return paginate(Equipment, filter, { page, limit, sort: { category: 1, name: 1, _id: 1 } });
}

export const createEquipment = (data) => Equipment.create({ ...data, available: data.total });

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
  return updated;
}

/** Archived rather than deleted, so old loans still show what was borrowed. */
export async function archiveEquipment(id) {
  if (await Loan.exists({ equipment: id, status: 'requested' })) {
    throw conflict('HAS_REQUESTS', 'Answer the pending requests for this item first');
  }
  const archived = await Equipment.findOneAndUpdate(
    { _id: id, archived: false, $expr: { $eq: ['$available', '$total'] } },
    { archived: true },
  );
  if (archived) return;
  if (await Equipment.exists({ _id: id, archived: false })) {
    throw conflict('STOCK_IN_USE', 'Some units are still on loan');
  }
  throw notFound('Equipment');
}

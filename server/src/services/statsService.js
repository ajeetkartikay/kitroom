import { Equipment } from '../models/Equipment.js';
import { Loan } from '../models/Loan.js';

export async function getStats() {
  const [stock, requested, issued, overdue, topItems] = await Promise.all([
    Equipment.aggregate([
      { $match: { archived: false } },
      { $group: { _id: null, total: { $sum: '$total' }, available: { $sum: '$available' } } },
    ]),
    Loan.countDocuments({ status: 'requested' }),
    Loan.countDocuments({ status: 'issued' }),
    Loan.countDocuments({ status: 'issued', dueAt: { $lt: new Date() } }),
    Loan.aggregate([
      { $match: { status: { $in: ['issued', 'returned'] } } },
      { $group: { _id: '$equipment', loans: { $sum: 1 }, units: { $sum: '$qty' } } },
      { $sort: { loans: -1, units: -1, _id: 1 } },
      { $limit: 5 },
      { $lookup: { from: Equipment.collection.name, localField: '_id', foreignField: '_id', as: 'item' } },
      { $unwind: '$item' },
      { $project: { _id: 0, id: '$_id', name: '$item.name', loans: 1, units: 1 } },
    ]),
  ]);
  const { total = 0, available = 0 } = stock[0] ?? {};
  return { units: { total, available, out: total - available }, requested, issued, overdue, topItems };
}

/** Lists items that break the rule: available + units on issued loans === total. */
export async function findStockDrift() {
  const out = await Loan.aggregate([
    { $match: { status: 'issued' } },
    { $group: { _id: '$equipment', qty: { $sum: '$qty' } } },
  ]);
  const onLoan = new Map(out.map((o) => [String(o._id), o.qty]));
  const items = await Equipment.find();
  return items
    .map((e) => ({ id: e.id, name: e.name, available: e.available, expected: e.total - (onLoan.get(e.id) ?? 0) }))
    .filter((e) => e.available !== e.expected);
}

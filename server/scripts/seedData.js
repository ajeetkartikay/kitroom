import { Activity } from '../src/models/Activity.js';
import { Equipment } from '../src/models/Equipment.js';
import { Loan } from '../src/models/Loan.js';
import { User } from '../src/models/User.js';
import { hashPassword } from '../src/services/authService.js';

const DAY = 24 * 60 * 60 * 1000;
export const DEMO_PASSWORD = 'demo1234';

// name, category, location, total, maxPerLoan, maxDays
const ITEMS = [
  ['Match football, size 5', 'Football', 'Rack A, shelf 1', 12, 4, 3],
  ['Training bibs', 'Football', 'Rack A, shelf 2', 20, 20, 2],
  ['Marker cones', 'Football', 'Rack A, shelf 3', 40, 20, 3],
  ['Cricket bat, English willow', 'Cricket', 'Locker 2', 6, 2, 2],
  ['Leather cricket ball', 'Cricket', 'Locker 2', 18, 6, 3],
  ['Batting pads, pair', 'Cricket', 'Locker 3', 5, 2, 2],
  ['Badminton racket', 'Badminton', 'Rack B, shelf 1', 10, 4, 2],
  ['Shuttlecock tube', 'Badminton', 'Rack B, shelf 2', 15, 3, 1],
  ['Basketball, size 7', 'Basketball', 'Rack C', 8, 3, 2],
  ['Volleyball', 'Volleyball', 'Rack C', 6, 2, 2],
  ['Table tennis bat', 'Table tennis', 'Drawer 1', 8, 4, 1],
  ['Stopwatch', 'Athletics', 'Drawer 2', 3, 1, 5],
  ['Javelin', 'Athletics', 'Rack D', 1, 1, 2],
];

/** Replaces everything in the database with sample data. */
export async function seed() {
  await Promise.all([User.deleteMany(), Equipment.deleteMany(), Loan.deleteMany(), Activity.deleteMany()]);

  // These phone numbers are from a range reserved for fiction, so nobody real gets called.
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const [manager, asha, rohan, meera] = await User.create([
    { name: 'Kit Manager', email: 'manager@kitroom.test', phone: '+12025550100', address: 'Equipment room, sports block', staffId: 'SP-01', position: 'Sports officer', passwordHash, role: 'manager' },
    { name: 'Asha Nair', email: 'asha@kitroom.test', phone: '+12025550101', address: 'Hostel A, room 112', rollNumber: '2023BCS0901', passwordHash },
    { name: 'Rohan Das', email: 'rohan@kitroom.test', phone: '+12025550102', address: 'Hostel B, room 204', rollNumber: '2023BCS0902', passwordHash },
    { name: 'Meera Iyer', email: 'meera@kitroom.test', phone: '+12025550103', address: 'Hostel A, room 305', rollNumber: '2024BEC0903', passwordHash },
    { name: 'Dev Menon', email: 'dev@kitroom.test', phone: '+12025550104', address: 'Sports office', staffId: 'SP-07', position: 'Cricket captain', passwordHash, role: 'pending' },
  ]);

  const items = await Equipment.create(
    ITEMS.map(([name, category, location, total, maxPerLoan, maxDays]) => ({
      name, category, location, total, available: total, maxPerLoan, maxDays,
    })),
  );
  const find = (start) => items.find((i) => i.name.startsWith(start));
  const ago = (days) => new Date(Date.now() - days * DAY);

  async function loan(borrower, item, qty, days, purpose, status, startedDaysAgo) {
    const issued = status === 'issued' || status === 'returned';
    const start = ago(startedDaysAgo);
    const history = [{ status: status === 'waiting' ? status : 'requested', by: borrower, at: ago(startedDaysAgo + 0.1), note: purpose }];
    if (issued) history.push({ status: 'issued', by: manager, at: start });
    if (status === 'returned') history.push({ status, by: manager, at: ago(startedDaysAgo - days * 0.8) });
    if (status === 'rejected') history.push({ status, by: manager, at: start, note: 'Needed for the inter-college match' });
    await Loan.create({
      borrower, equipment: item, qty, days, purpose, status, history,
      createdAt: history[0].at,
      open: ['requested', 'waiting', 'issued'].includes(status),
      dueAt: issued ? new Date(+start + days * DAY) : undefined,
    });
    if (status === 'issued') await Equipment.updateOne({ _id: item }, { $inc: { available: -qty } });
  }

  await loan(asha, find('Match football'), 3, 3, 'Evening practice', 'issued', 1);
  await loan(asha, find('Badminton racket'), 2, 2, 'Doubles with hostel friends', 'requested', 0.05);
  await loan(rohan, find('Cricket bat'), 2, 2, 'Net session', 'issued', 4);
  await loan(rohan, find('Leather cricket'), 4, 3, 'Net session', 'issued', 1);
  await loan(meera, find('Basketball'), 2, 2, 'Intramural trials', 'requested', 0.2);
  await loan(meera, find('Marker cones'), 16, 3, 'Fitness drills', 'issued', 2);
  await loan(meera, find('Stopwatch'), 1, 5, '400 m time trials', 'returned', 9);
  await loan(rohan, find('Match football'), 2, 3, 'Freshers match', 'returned', 12);
  await loan(meera, find('Match football'), 4, 2, 'Weekend game', 'returned', 16);
  await loan(asha, find('Batting pads'), 2, 2, 'Friendly', 'rejected', 6);
  await loan(meera, find('Javelin'), 1, 2, 'Throwing practice', 'issued', 1);
  await loan(asha, find('Javelin'), 1, 2, 'Trials for the athletics meet', 'waiting', 0.3);
  await loan(asha, find('Marker cones'), 10, 2, 'Agility session', 'returned', 20);

  // Build the activity log from the loans above, so both tell the same story.
  const words = { requested: 'asked for', waiting: 'joined the waitlist for' };
  const loans = await Loan.find().populate('borrower equipment');
  await Activity.create(loans.flatMap((l) => l.history.map(({ status, by, at }) => {
    const what = `${l.qty} × ${l.equipment.name}`;
    const summary = words[status]
      ? `${l.borrower.name} ${words[status]} ${what}`
      : { issued: `${what} issued to`, returned: `${what} returned by`, rejected: `${what} refused to` }[status] + ` ${l.borrower.name}`;
    return { action: `loan.${status === 'waiting' ? 'requested' : status}`, by, at, summary };
  })));
}

import { describe, expect, it } from 'vitest';
import { toQuery } from '../api/client.js';
import { groupByDueDay } from './dueBoard.js';
import { dueLabel, plural } from './format.js';

describe('dueLabel', () => {
  const now = new Date(2026, 0, 10, 18, 0);
  it.each([
    [new Date(2026, 0, 13, 9, 0), 'Due in 3 days'],
    [new Date(2026, 0, 11, 1, 0), 'Due tomorrow'], // 7 hours away, but on the next calendar day
    [new Date(2026, 0, 10, 23, 0), 'Due today'],
    [new Date(2026, 0, 10, 9, 0), 'Overdue since today'],
    [new Date(2026, 0, 9, 23, 0), '1 day overdue'],
    [new Date(2026, 0, 7, 12, 0), '3 days overdue'],
  ])('%s is "%s"', (due, label) => expect(dueLabel(due, now)).toBe(label));
});

it('groupByDueDay sorts loans into late, the next seven days, and later', () => {
  const now = new Date(2026, 0, 10, 18, 0);
  const loan = (id, ...due) => ({ id, dueAt: new Date(2026, 0, ...due) });
  const { late, days, later } = groupByDueDay(
    [loan('late', 10, 9), loan('tonight', 10, 23), loan('tomorrow', 11, 1), loan('last', 16, 12), loan('far', 17, 1)],
    now,
  );
  const ids = (list) => list.map((l) => l.id);
  expect(ids(late)).toEqual(['late']);
  expect(days.map((d) => ids(d.loans))).toEqual([['tonight'], ['tomorrow'], [], [], [], [], ['last']]);
  expect(ids(later)).toEqual(['far']);
});

it('plural handles one and many', () => {
  expect([plural(1, 'unit'), plural(0, 'unit'), plural(3, 'unit')]).toEqual(['1 unit', '0 units', '3 units']);
});

it('toQuery drops empty filters and escapes values', () => {
  expect(toQuery({ search: 'a&b', category: '', inStock: false, page: 2 })).toBe('search=a%26b&page=2');
});

import { z } from 'zod';
import { CATEGORIES } from '../models/Equipment.js';
import { LOAN_STATUSES } from '../models/Loan.js';

const page = z.coerce.number().int().min(1).default(1);
const limit = z.coerce.number().int().min(1).max(100).default(24);

export const idParams = z.object({ id: z.string().regex(/^[0-9a-f]{24}$/i, 'Invalid id') });

const person = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(60),
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email')),
  // Spaces, dashes and brackets are fine to type, but are not stored.
  phone: z
    .string()
    .transform((v) => v.replace(/[\s()-]/g, ''))
    .pipe(z.string().regex(/^\+?\d{10,15}$/, 'Enter a valid phone number')),
  address: z.string().trim().min(5, 'Enter where we can find you').max(160),
  // bcrypt only reads the first 72 bytes, so longer passwords are refused, not silently cut.
  password: z
    .string()
    .min(8, 'Use at least 8 characters')
    .refine((v) => Buffer.byteLength(v) <= 72, 'Use at most 72 bytes'),
});

// Members and managers give different details. `as` decides which set is checked.
export const registerBody = z.discriminatedUnion('as', [
  person.extend({
    as: z.literal('member'),
    rollNumber: z.string().trim().toUpperCase().regex(/^[A-Z0-9/-]{4,20}$/, 'Enter your roll number'),
  }),
  person.extend({
    as: z.literal('manager'),
    staffId: z.string().trim().toUpperCase().regex(/^[A-Z0-9/-]{3,20}$/, 'Enter your staff or club ID'),
    position: z.string().trim().min(3, 'Enter your position, such as Sports secretary').max(60),
  }),
]);

export const verifyBody = z.object({
  signupId: idParams.shape.id,
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6 digits from the email'),
});

export const loginBody = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Enter your email'),
  password: z.string().min(1, 'Enter your password'),
});

const equipmentFields = z.strictObject({
  name: z.string().trim().min(2, 'Enter a name').max(80),
  category: z.enum(CATEGORIES),
  location: z.string().trim().max(80),
  total: z.number().int().min(0).max(1000),
  maxPerLoan: z.number().int().min(1).max(100),
  maxDays: z.number().int().min(1).max(60),
});

export const createEquipmentBody = equipmentFields.extend({
  location: equipmentFields.shape.location.default(''),
  total: z.number().int().min(1, 'Add at least one unit').max(1000),
});
export const updateEquipmentBody = equipmentFields
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const equipmentQuery = z.object({
  search: z.string().trim().max(80).default(''),
  category: z.enum(CATEGORIES).optional(),
  inStock: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
  page,
  limit,
});

export const createLoanBody = z.strictObject({
  equipment: idParams.shape.id,
  qty: z.number().int().min(1),
  days: z.number().int().min(1),
  purpose: z.string().trim().max(200).default(''),
  waitlist: z.boolean().default(false), // join the line if there is not enough stock
});

export const loanQuery = z.object({
  // The last three are views made from several statuses or dates, not stored statuses.
  view: z.enum([...LOAN_STATUSES, 'overdue', 'waitlist', 'closed']).optional(),
  page,
  limit,
});

export const loanExportQuery = loanQuery.pick({ view: true });

export const activityQuery = z.object({
  group: z.enum(['loan', 'equipment', 'people']).optional(),
  search: z.string().trim().max(80).default(''),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page,
  limit,
});

const note = z.string().trim().max(300).default('');
export const noteBody = z.strictObject({ note }).prefault({});
export const returnBody = z.strictObject({ damaged: z.number().int().min(0).default(0), note }).prefault({});

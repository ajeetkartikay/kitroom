import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { record } from '../services/activityService.js';
import { announce } from '../services/liveUpdates.js';
import * as loans from '../services/loanService.js';
import { toCsv } from '../utils/csv.js';
import { createLoanBody, idParams, loanExportQuery, loanQuery, noteBody, returnBody } from '../validation/schemas.js';

export const loanRoutes = Router();
const manager = requireRole('manager');
const member = requireRole('member');
const what = (loan) => `${loan.qty} × ${loan.equipment.name}`;

loanRoutes.get('/', validate({ query: loanQuery }), async (req, res) => {
  res.json(await loans.listLoans(req.user, req.valid.query));
});

loanRoutes.get('/export', manager, validate({ query: loanExportQuery }), async (req, res) => {
  const csv = toCsv(await loans.exportLoans(req.user, req.valid.query));
  // The file has names and emails in it, so no browser or proxy should keep a copy.
  res.set('Cache-Control', 'no-store').attachment(`loans-${req.valid.query.view ?? 'all'}.csv`).send(csv);
});

loanRoutes.post('/', member, validate({ body: createLoanBody }), async (req, res) => {
  const loan = await loans.requestLoan(req.user, req.valid.body);
  const summary = `${req.user.name} ${loan.status === 'requested' ? 'asked for' : 'joined the waitlist for'} ${what(loan)}`;
  await record({ action: 'loan.requested', by: req.user._id, summary });
  announce({ to: 'manager', message: summary });
  res.status(201).json(loan);
});

loanRoutes.post('/:id/cancel', member, validate({ params: idParams }), async (req, res) => {
  const loan = await loans.cancelLoan(req.valid.params.id, req.user);
  await record({ action: 'loan.cancelled', by: req.user._id, summary: `${req.user.name} cancelled ${what(loan)}` });
  announce();
  res.json(loan);
});

loanRoutes.post('/:id/issue', manager, validate({ params: idParams, body: noteBody }), async (req, res) => {
  const loan = await loans.issueLoan(req.valid.params.id, req.user, req.valid.body);
  await record({ action: 'loan.issued', by: req.user._id, summary: `${what(loan)} issued to ${loan.borrower?.name}` });
  announce({ to: String(loan.borrower?._id), message: `Approved: ${what(loan)}. It is yours now.` });
  res.json(loan);
});

loanRoutes.post('/:id/reject', manager, validate({ params: idParams, body: noteBody }), async (req, res) => {
  const loan = await loans.rejectLoan(req.valid.params.id, req.user, req.valid.body);
  await record({ action: 'loan.rejected', by: req.user._id, summary: `${what(loan)} refused to ${loan.borrower?.name}` });
  announce({ to: String(loan.borrower?._id), message: `Not approved: ${what(loan)}. See My loans for the reason.` });
  res.json(loan);
});

loanRoutes.post('/:id/return', manager, validate({ params: idParams, body: returnBody }), async (req, res) => {
  const loan = await loans.returnLoan(req.valid.params.id, req.user, req.valid.body);
  await record({ action: 'loan.returned', by: req.user._id, summary: `${what(loan)} returned by ${loan.borrower?.name}${loan.damaged ? `, ${loan.damaged} damaged or lost` : ''}` });
  announce({ to: String(loan.borrower?._id), message: `Returned: ${what(loan)}. Thank you.` });
  res.json(loan);
});

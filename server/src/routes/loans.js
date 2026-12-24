import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { announce } from '../services/liveUpdates.js';
import * as loans from '../services/loanService.js';
import { createLoanBody, idParams, loanQuery, noteBody, returnBody } from '../validation/schemas.js';

export const loanRoutes = Router();
const manager = requireRole('manager');
const member = requireRole('member');
const what = (loan) => `${loan.qty} × ${loan.equipment.name}`;

loanRoutes.get('/', validate({ query: loanQuery }), async (req, res) => {
  res.json(await loans.listLoans(req.user, req.valid.query));
});

loanRoutes.post('/', member, validate({ body: createLoanBody }), async (req, res) => {
  const loan = await loans.requestLoan(req.user, req.valid.body);
  announce({ to: 'manager', message: `${req.user.name} asked for ${what(loan)}` });
  res.status(201).json(loan);
});

loanRoutes.post('/:id/cancel', member, validate({ params: idParams }), async (req, res) => {
  const loan = await loans.cancelLoan(req.valid.params.id, req.user);
  announce();
  res.json(loan);
});

loanRoutes.post('/:id/issue', manager, validate({ params: idParams, body: noteBody }), async (req, res) => {
  const loan = await loans.issueLoan(req.valid.params.id, req.user, req.valid.body);
  announce({ to: String(loan.borrower?._id), message: `Approved: ${what(loan)}. It is yours now.` });
  res.json(loan);
});

loanRoutes.post('/:id/reject', manager, validate({ params: idParams, body: noteBody }), async (req, res) => {
  const loan = await loans.rejectLoan(req.valid.params.id, req.user, req.valid.body);
  announce({ to: String(loan.borrower?._id), message: `Not approved: ${what(loan)}. See My loans for the reason.` });
  res.json(loan);
});

loanRoutes.post('/:id/return', manager, validate({ params: idParams, body: returnBody }), async (req, res) => {
  const loan = await loans.returnLoan(req.valid.params.id, req.user, req.valid.body);
  announce({ to: String(loan.borrower?._id), message: `Returned: ${what(loan)}. Thank you.` });
  res.json(loan);
});

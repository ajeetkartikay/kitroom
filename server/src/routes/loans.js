import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as loans from '../services/loanService.js';
import { createLoanBody, idParams, loanQuery, noteBody, returnBody } from '../validation/schemas.js';

export const loanRoutes = Router();
const manager = requireRole('manager');
const member = requireRole('member');

loanRoutes.get('/', validate({ query: loanQuery }), async (req, res) => {
  res.json(await loans.listLoans(req.user, req.valid.query));
});

loanRoutes.post('/', member, validate({ body: createLoanBody }), async (req, res) => {
  res.status(201).json(await loans.requestLoan(req.user, req.valid.body));
});

loanRoutes.post('/:id/cancel', member, validate({ params: idParams }), async (req, res) => {
  res.json(await loans.cancelLoan(req.valid.params.id, req.user));
});

loanRoutes.post('/:id/issue', manager, validate({ params: idParams, body: noteBody }), async (req, res) => {
  res.json(await loans.issueLoan(req.valid.params.id, req.user, req.valid.body));
});

loanRoutes.post('/:id/reject', manager, validate({ params: idParams, body: noteBody }), async (req, res) => {
  res.json(await loans.rejectLoan(req.valid.params.id, req.user, req.valid.body));
});

loanRoutes.post('/:id/return', manager, validate({ params: idParams, body: returnBody }), async (req, res) => {
  res.json(await loans.returnLoan(req.valid.params.id, req.user, req.valid.body));
});

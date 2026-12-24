import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { record } from '../services/activityService.js';
import { announce } from '../services/liveUpdates.js';
import * as people from '../services/peopleService.js';
import { idParams } from '../validation/schemas.js';

/** Manager applications. app.js lets only managers reach these. */
export const peopleRoutes = Router();

peopleRoutes.get('/applicants', async (_req, res) => {
  res.json({ items: await people.listApplicants() });
});

const answer = (role, verb, message) => async (req, res) => {
  const user = await people.answerApplicant(req.valid.params.id, role);
  await record({ action: `people.${verb}`, by: req.user._id, summary: `${user.name}'s application to be a manager was ${verb}` });
  announce({ to: user.id, message, account: true });
  res.json({ user });
};

peopleRoutes.post('/:id/approve', validate({ params: idParams }), answer('manager', 'approved', 'You are now a manager'));
peopleRoutes.post(
  '/:id/decline', validate({ params: idParams }),
  answer('member', 'declined', 'Your manager application was declined. You can still borrow equipment'),
);

import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { record } from '../services/activityService.js';
import * as equipment from '../services/equipmentService.js';
import { announce } from '../services/liveUpdates.js';
import { createEquipmentBody, equipmentQuery, idParams, updateEquipmentBody } from '../validation/schemas.js';

export const equipmentRoutes = Router();
const manager = requireRole('manager');

equipmentRoutes.get('/', validate({ query: equipmentQuery }), async (req, res) => {
  res.json(await equipment.listEquipment(req.valid.query));
});

equipmentRoutes.post('/', manager, validate({ body: createEquipmentBody }), async (req, res) => {
  const item = await equipment.createEquipment(req.valid.body);
  await record({ action: 'equipment.added', by: req.user._id, summary: `${item.total} × ${item.name} added` });
  announce();
  res.status(201).json(item);
});

equipmentRoutes.patch('/:id', manager, validate({ params: idParams, body: updateEquipmentBody }), async (req, res) => {
  const { item, changes } = await equipment.updateEquipment(req.valid.params.id, req.valid.body);
  if (changes.length) await record({ action: 'equipment.updated', by: req.user._id, summary: `${item.name} changed`, changes });
  announce();
  res.json(item);
});

equipmentRoutes.delete('/:id', manager, validate({ params: idParams }), async (req, res) => {
  const item = await equipment.archiveEquipment(req.valid.params.id);
  await record({ action: 'equipment.archived', by: req.user._id, summary: `${item.name} archived` });
  announce();
  res.status(204).end();
});

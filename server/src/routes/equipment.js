import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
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
  announce();
  res.status(201).json(item);
});

equipmentRoutes.patch('/:id', manager, validate({ params: idParams, body: updateEquipmentBody }), async (req, res) => {
  const item = await equipment.updateEquipment(req.valid.params.id, req.valid.body);
  announce();
  res.json(item);
});

equipmentRoutes.delete('/:id', manager, validate({ params: idParams }), async (req, res) => {
  await equipment.archiveEquipment(req.valid.params.id);
  announce();
  res.status(204).end();
});

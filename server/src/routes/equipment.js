import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as equipment from '../services/equipmentService.js';
import { createEquipmentBody, equipmentQuery, idParams, updateEquipmentBody } from '../validation/schemas.js';

export const equipmentRoutes = Router();
const manager = requireRole('manager');

equipmentRoutes.get('/', validate({ query: equipmentQuery }), async (req, res) => {
  res.json(await equipment.listEquipment(req.valid.query));
});

equipmentRoutes.post('/', manager, validate({ body: createEquipmentBody }), async (req, res) => {
  res.status(201).json(await equipment.createEquipment(req.valid.body));
});

equipmentRoutes.patch('/:id', manager, validate({ params: idParams, body: updateEquipmentBody }), async (req, res) => {
  res.json(await equipment.updateEquipment(req.valid.params.id, req.valid.body));
});

equipmentRoutes.delete('/:id', manager, validate({ params: idParams }), async (req, res) => {
  await equipment.archiveEquipment(req.valid.params.id);
  res.status(204).end();
});

import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import {
  createOrderSchema,
  createProductSchema,
  updateOrderStatusSchema,
  updateProductSchema,
} from './catalog.schemas';
import * as catalog from './catalog.service';

export const catalogRoutes = Router();

catalogRoutes.use(requireAuth);

// Stats
catalogRoutes.get('/catalog/stats', async (req, res) => {
  res.json(await catalog.catalogStats(req.user!.orgId));
});

// Products
catalogRoutes.get('/products', async (req, res) => {
  res.json(await catalog.listProducts(req.user!.orgId));
});
catalogRoutes.post('/products', requireRole('ADMIN', 'MANAGER'), validate(createProductSchema), async (req, res) => {
  res.status(201).json(await catalog.createProduct(req.user!.orgId, req.body));
});
catalogRoutes.put('/products/:id', requireRole('ADMIN', 'MANAGER'), validate(updateProductSchema), async (req, res) => {
  res.json(await catalog.updateProduct(req.user!.orgId, String(req.params.id), req.body));
});
catalogRoutes.delete('/products/:id', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  res.json(await catalog.deleteProduct(req.user!.orgId, String(req.params.id)));
});

// Orders
catalogRoutes.get('/orders', async (req, res) => {
  res.json(await catalog.listOrders(req.user!.orgId));
});
catalogRoutes.post('/orders', validate(createOrderSchema), async (req, res) => {
  res.status(201).json(await catalog.createOrder(req.user!.orgId, req.body));
});
catalogRoutes.patch('/orders/:id/status', validate(updateOrderStatusSchema), async (req, res) => {
  res.json(await catalog.setOrderStatus(req.user!.orgId, String(req.params.id), req.body.status));
});

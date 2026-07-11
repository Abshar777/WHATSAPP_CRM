import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { loginSchema, refreshSchema, registerSchema } from './auth.schemas';
import * as auth from './auth.service';

// Express 5 forwards rejected promises from async handlers to the error middleware.
export const authRoutes = Router();

authRoutes.post('/register', validate(registerSchema), async (req, res) => {
  res.status(201).json(await auth.register(req.body));
});

authRoutes.post('/login', validate(loginSchema), async (req, res) => {
  res.json(await auth.login(req.body));
});

authRoutes.post('/refresh', validate(refreshSchema), async (req, res) => {
  res.json(await auth.refresh(req.body.refreshToken));
});

authRoutes.post('/logout', requireAuth, async (req, res) => {
  res.json(await auth.logout(req.user!.userId));
});

import { Router } from 'express';
import { HttpError } from '../../lib/errors';
import { requireAuth, requireRole } from '../../middleware/auth';
import { Organization } from '../../models/organization.model';
import { User } from '../../models/user.model';

export const usersRoutes = Router();

usersRoutes.use(requireAuth);

/** Current authenticated user + organization (shape matches the frontend AuthUser). */
usersRoutes.get('/me', async (req, res) => {
  const user = await User.findById(req.user!.userId);
  if (!user) throw new HttpError(404, 'User not found');
  const org = await Organization.findById(user.orgId);

  res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    organization: org ? { id: org.id, name: org.name, plan: org.plan } : null,
  });
});

/** List teammates in the current org (admin/manager only). */
usersRoutes.get('/team', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  const team = await User.find({ orgId: req.user!.orgId }).sort({ createdAt: 1 });
  res.json(
    team.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, createdAt: u.createdAt })),
  );
});

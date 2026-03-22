import { Router, Response } from 'express';
import { Db, ObjectId } from 'mongodb';
import { z, type Project, type Membership } from '@tracker-0/shared';
import { AuthRequest, createAuthMiddleware } from '../middleware/auth.middleware.js';
import { ApiKeyRequest, createApiKeyMiddleware } from '../middleware/api-key.js';
import type { NextFunction, Request } from 'express';
import { createProjectRoleMiddleware } from '../middleware/rbac.js';
import type { User } from '@tracker-0/shared';

const createProjectSchema = z.object({
  name: z.string().min(1, 'Project name is required').max(100),
  authorizedDomains: z.array(z.string()).default([]),
});

export function projectsRouter(db: Db): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(db);
  const projects = db.collection<Project<ObjectId>>('projects');
  const memberships = db.collection<Membership<ObjectId>>('memberships');

  const requireApiKey = createApiKeyMiddleware(db);
  const requireAuthOrApiKey = (req: Request, res: Response, next: NextFunction) => {
    if (req.get('x-api-key')) {
      return requireApiKey(req, res, next);
    }
    return requireAuth(req, res, next);
  };

  // ─── GET /api/projects — List all projects for user ───────────────
  router.get('/', requireAuthOrApiKey, async (req: AuthRequest & ApiKeyRequest, res: Response): Promise<void> => {
    try {
      const isApiKey = Boolean(req.reporterId);
      const userId = req.user?._id ?? (req.reporterId ? new ObjectId(req.reporterId) : undefined);

      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      if (isApiKey && !req.apiScopes?.includes('projects:read')) {
        res.status(403).json({ error: 'Forbidden: Missing projects:read scope' });
        return;
      }

      // Find all memberships for this user
      const query: { userId: ObjectId; role?: { $in: ('owner' | 'editor' | 'viewer')[] } } = { userId };
      if (isApiKey) {
        query.role = { $in: ['owner', 'editor', 'viewer'] };
      }

      const userMemberships = await memberships.find(query).toArray();
      const projectIds = userMemberships.map(m => m.projectId);

      if (projectIds.length === 0) {
        res.json([]);
        return;
      }

      // Find all projects matching the projectIds
      const userProjects = await projects
        .find({ _id: { $in: projectIds } })
        .sort({ createdAt: -1 })
        .toArray();

      // Attach roles to the response
      const projectsWithRoles = userProjects.map(proj => {
        const mem = userMemberships.find(m => m.projectId.toString() === proj._id.toString());
        return {
          ...proj,
          role: mem?.role,
        };
      });

      res.json(projectsWithRoles);
    } catch (error) {
      console.error('[projects]: Failed to fetch projects', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // ─── POST /api/projects — Create a new project ────────────────────
  router.post('/', requireAuth, async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const userId = req.user?._id;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const parseResult = createProjectSchema.safeParse(req.body);
      if (!parseResult.success) {
        res.status(400).json({ error: 'Validation failed', details: z.treeifyError(parseResult.error) });
        return;
      }

      const { name, authorizedDomains } = parseResult.data;

      // Check if project name already exists for this owner
      const existingProject = await projects.findOne({ ownerId: userId, name });
      if (existingProject) {
        res.status(409).json({ error: 'A project with this name already exists' });
        return;
      }

      const newProjectDoc: Omit<Project<ObjectId>, '_id'> = {
        name,
        ownerId: userId,
        authorizedDomains,
        createdAt: new Date().toISOString(),
      };

      const projectResult = await projects.insertOne(newProjectDoc as Project<ObjectId>);

      const membershipDoc: Omit<Membership<ObjectId>, '_id'> = {
        projectId: projectResult.insertedId,
        userId: userId,
        role: 'owner',
        createdAt: new Date().toISOString(),
      };

      // In tandem, create the associated owner Membership
      await memberships.insertOne(membershipDoc as Membership<ObjectId>);

      const finalProject = {
        ...newProjectDoc,
        _id: projectResult.insertedId,
        role: 'owner',
      };

      res.status(201).json(finalProject);
    } catch (error) {
      console.error('[projects]: Failed to create project', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  const checkViewer = createProjectRoleMiddleware(db)('viewer');
  const checkOwner = createProjectRoleMiddleware(db)('owner');

  // ─── GET /api/projects/:projectId — Get project details & members ──
  router.get('/:projectId', requireAuth, checkViewer, async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const projectId = req.params.projectId as string;
      const projectDoc = await projects.findOne({ _id: new ObjectId(projectId) });
      if (!projectDoc) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }

      // Fetch memberships + user details
      const projectMemberships = (await memberships
        .aggregate([
          { $match: { projectId: new ObjectId(projectId) } },
          {
            $lookup: {
              from: 'users',
              localField: 'userId',
              foreignField: '_id',
              as: 'user',
            },
          },
          { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
          {
            $project: {
              _id: 1,
              userId: 1,
              role: 1,
              createdAt: 1,
              name: '$user.name',
              email: '$user.email',
            },
          },
        ])
        .toArray()) as {
        _id: ObjectId;
        userId: ObjectId;
        role: string;
        createdAt: string;
        name?: string;
        email: string;
      }[];

      const callerMembership = projectMemberships.find(m => String(m.userId) === String(req.user?._id));

      res.json({
        ...projectDoc,
        role: callerMembership?.role,
        members: projectMemberships,
      });
    } catch (error) {
      console.error('[projects]: Failed to fetch project details', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // ─── POST /api/projects/:projectId/members — Add/Invite a member ──
  router.post(
    '/:projectId/members',
    requireAuth,
    checkOwner,
    async (req: AuthRequest, res: Response): Promise<void> => {
      try {
        const { email, role } = req.body as { email?: string; role?: 'owner' | 'editor' | 'viewer' };
        if (!email || !role || !['owner', 'editor', 'viewer'].includes(role)) {
          res.status(400).json({ error: 'Valid email and role are required' });
          return;
        }

        const user = (await db.collection<User<ObjectId>>('users').findOne({
          email: { $regex: new RegExp(`^${email}$`, 'i') },
        })) as User<ObjectId> | null;

        if (!user) {
          // Not found -> return template text
          const inviteTemplate = `Hi there,\n\nYou have been invited to join the project as an ${role}!\nPlease sign up at our portal to access your new workspace.\n\nThanks,\nTracker-0 Team`;
          res.status(404).json({ error: 'User not found.', template: inviteTemplate });
          return;
        }

        // Upsert membership
        const targetUserId = user._id;
        const projectIdObj = new ObjectId(req.params.projectId as string);

        await memberships.updateOne(
          { projectId: projectIdObj, userId: targetUserId },
          {
            $set: { role, updatedAt: new Date().toISOString() },
            $setOnInsert: { createdAt: new Date().toISOString() },
          },
          { upsert: true },
        );

        res.json({
          message: 'Member updated effectively',
          userId: targetUserId,
          role,
          name: user.name,
          email: user.email,
        });
      } catch (error) {
        console.error('[projects]: Failed to add member', error);
        res.status(500).json({ error: 'Internal server error' });
      }
    },
  );

  // ─── DELETE /api/projects/:projectId/members/:memberId — Remove member ──
  router.delete(
    '/:projectId/members/:memberId',
    requireAuth,
    checkOwner,
    async (req: AuthRequest, res: Response): Promise<void> => {
      try {
        const memberId = req.params.memberId as string;
        if (!ObjectId.isValid(memberId)) {
          res.status(400).json({ error: 'Invalid member ID' });
          return;
        }

        // Prevent removing oneself if they are the last owner (basic safeguard, or just let them)
        if (memberId === req.user?._id.toString()) {
          res.status(400).json({ error: 'You cannot remove yourself via this endpoint.' });
          return;
        }

        await memberships.deleteOne({
          projectId: new ObjectId(req.params.projectId as string),
          userId: new ObjectId(memberId),
        });

        res.json({ message: 'Member removed successfully' });
      } catch (error) {
        console.error('[projects]: Failed to remove member', error);
        res.status(500).json({ error: 'Internal server error' });
      }
    },
  );

  // ─── PUT /api/projects/:projectId/domains — Update origins ──
  router.put('/:projectId/domains', requireAuth, checkOwner, async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { authorizedDomains } = req.body as { authorizedDomains?: string[] };
      if (!Array.isArray(authorizedDomains)) {
        res.status(400).json({ error: 'authorizedDomains must be an array of strings' });
        return;
      }

      const result = await projects.findOneAndUpdate(
        { _id: new ObjectId(req.params.projectId as string) },
        { $set: { authorizedDomains } },
        { returnDocument: 'after' },
      );

      res.json(result);
    } catch (error) {
      console.error('[projects]: Failed to update domains', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // ─── DELETE /api/projects/:projectId — Delete Project ───────────
  router.delete('/:projectId', requireAuth, checkOwner, async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const projectIdObj = new ObjectId(req.params.projectId as string);

      // Verify no bugs associated with this project
      const bugsCount = await db.collection('bugs').countDocuments({ projectId: projectIdObj });
      if (bugsCount > 0) {
        res
          .status(400)
          .json({ error: 'Cannot delete project because it has existing bugs. Move or delete them first.' });
        return;
      }

      await memberships.deleteMany({ projectId: projectIdObj });
      await projects.deleteOne({ _id: projectIdObj });

      res.json({ message: 'Project deleted successfully' });
    } catch (error) {
      console.error('[projects]: Failed to delete project', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
}

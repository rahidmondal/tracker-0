import { Router, Response } from 'express';
import { Db, ObjectId } from 'mongodb';
import { z, type Project, type Membership } from '@tracker-0/shared';
import { AuthRequest, createAuthMiddleware } from '../middleware/auth.middleware.js';
import { ApiKeyRequest, createApiKeyMiddleware } from '../middleware/api-key.js';
import type { NextFunction, Request } from 'express';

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
        query.role = { $in: ['owner', 'editor'] };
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

  return router;
}

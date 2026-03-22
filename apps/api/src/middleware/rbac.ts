import type { NextFunction, Response } from 'express';
import { Db, ObjectId } from 'mongodb';
import type { Membership } from '@tracker-0/shared';
import type { AuthRequest } from './auth.middleware.js';

const roleHierarchy = {
  owner: 3,
  editor: 2,
  viewer: 1,
};

interface ExtendedRequest extends AuthRequest {
  reporterId?: string;
  membership?: Membership<ObjectId>;
}

export function createProjectRoleMiddleware(db: Db) {
  const memberships = db.collection<Membership<ObjectId>>('memberships');

  return (minRole: 'owner' | 'editor' | 'viewer') => {
    return async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
      try {
        const extReq = req as ExtendedRequest;
        const userIdStr = extReq.user?._id.toString() ?? extReq.reporterId;
        if (!userIdStr || !ObjectId.isValid(userIdStr)) {
          res.status(401).json({ error: 'Unauthorized' });
          return;
        }

        const payloadBody = extReq.body as Record<string, unknown> | undefined;
        let projectIdRaw: unknown = extReq.params.projectId;
        projectIdRaw ??= extReq.query.projectId;
        if (!projectIdRaw && payloadBody) projectIdRaw = payloadBody.projectId;
        const projectIdStr =
          typeof projectIdRaw === 'string'
            ? projectIdRaw
            : Array.isArray(projectIdRaw) && typeof projectIdRaw[0] === 'string'
              ? projectIdRaw[0]
              : null;

        if (!projectIdStr || typeof projectIdStr !== 'string' || !ObjectId.isValid(projectIdStr)) {
          res.status(400).json({ error: 'Project ID is required and must be a valid ObjectId' });
          return;
        }

        const membership = await memberships.findOne({
          projectId: new ObjectId(projectIdStr),
          userId: new ObjectId(userIdStr),
        });

        if (!membership) {
          res.status(403).json({ error: 'Forbidden: You do not have access to this project.' });
          return;
        }

        const userRoleLevel = roleHierarchy[membership.role];
        const minRoleLevel = roleHierarchy[minRole];

        if (userRoleLevel < minRoleLevel) {
          res.status(403).json({ error: `Forbidden: Requires at least '${minRole}' role.` });
          return;
        }

        // Attach the validated membership to the request for downstream use if needed
        extReq.membership = membership;

        next();
      } catch (error) {
        console.error('[rbac]: Error in role middleware', error);
        res.status(500).json({ error: 'Internal server error' });
      }
    };
  };
}

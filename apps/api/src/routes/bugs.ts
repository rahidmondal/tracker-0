import { Router } from 'express';
import type { Db, GridFSBucket } from 'mongodb';
import { ObjectId } from 'mongodb';
import multer from 'multer';

import type { Bug, BugStatus, UpdateBugPayload, Project, Membership } from '@tracker-0/shared';

import { uploadToGridFS } from '../lib/upload.js';
import { createApiKeyMiddleware } from '../middleware/api-key.js';
import { createAuthMiddleware, type AuthRequest } from '../middleware/auth.middleware.js';
import { getOrCreateDefaultProject } from '../utils/project.util.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

const fileFields = upload.fields([
  { name: 'screenshot', maxCount: 1 },
  { name: 'recording', maxCount: 1 },
]);

interface Counter {
  _id: string;
  seq: number;
}

const VALID_STATUSES: BugStatus[] = ['open', 'in-progress', 'resolved', 'closed'];

export function bugsRouter(db: Db, bucket: GridFSBucket): Router {
  const router = Router();
  const bugsCollection = db.collection('bugs');
  const countersCollection = db.collection<Counter>('counters');
  const requireAuth = createAuthMiddleware(db);
  const requireApiKey = createApiKeyMiddleware(db);

  const getReporterPipeline = (
    currentUserIdObj: ObjectId | undefined,
    currentUserIdStr: string | undefined,
    match?: object,
  ): Record<string, unknown>[] => {
    const pipeline: Record<string, unknown>[] = [];
    if (match) pipeline.push({ $match: match });
    pipeline.push(
      { $sort: { createdAt: -1 } },
      {
        $addFields: {
          reporterObjectId: {
            $cond: {
              if: {
                $and: [
                  { $ne: ['$reporterId', 'unknown'] },
                  { $ne: ['$reporterId', null] },
                  {
                    $or: [
                      { $eq: [{ $type: '$reporterId' }, 'objectId'] },
                      {
                        $and: [
                          { $eq: [{ $type: '$reporterId' }, 'string'] },
                          { $eq: [{ $strLenCP: '$reporterId' }, 24] },
                        ],
                      },
                    ],
                  },
                ],
              },
              then: { $toObjectId: '$reporterId' },
              else: null,
            },
          },
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: 'reporterObjectId',
          foreignField: '_id',
          as: 'reporter',
        },
      },
      { $unwind: { path: '$reporter', preserveNullAndEmptyArrays: true } },
      {
        $addFields: {
          reporterName: { $toString: { $ifNull: ['$reporter.name', '$reporterId'] } },
        },
      },
      {
        $lookup: {
          from: 'projects',
          localField: 'projectId',
          foreignField: '_id',
          as: 'projectDoc',
        },
      },
      { $unwind: { path: '$projectDoc', preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: 'memberships',
          let: { pId: '$projectId' },
          pipeline: currentUserIdObj
            ? [
                {
                  $match: {
                    $expr: {
                      $and: [{ $eq: ['$projectId', '$$pId'] }, { $eq: ['$userId', currentUserIdObj] }],
                    },
                  },
                },
              ]
            : [{ $match: { _id: null } }],
          as: 'userMem',
        },
      },
      { $unwind: { path: '$userMem', preserveNullAndEmptyArrays: true } },
      {
        $addFields: {
          projectName: '$projectDoc.name',
          permissions: {
            canEdit: {
              $or: [
                { $in: ['$userMem.role', ['owner', 'editor']] },
                { $eq: [{ $toString: '$reporterId' }, currentUserIdStr] },
                {
                  $in: [
                    currentUserIdObj,
                    {
                      $map: {
                        input: { $ifNull: ['$assignees', []] },
                        as: 'a',
                        in: {
                          $cond: {
                            if: { $eq: [{ $type: '$$a' }, 'string'] },
                            then: { $toObjectId: '$$a' },
                            else: '$$a',
                          },
                        },
                      },
                    },
                  ],
                },
              ],
            },
            canDelete: {
              $eq: ['$userMem.role', 'owner'],
            },
          },
        },
      },
      { $project: { reporter: 0, reporterObjectId: 0, projectDoc: 0, userMem: 0 } },
    );
    return pipeline;
  };

  // ─── GET /api/bugs — List all bugs ────────────────────────────────
  router.get('/', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user?._id;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const memberships = await db.collection<Membership<ObjectId>>('memberships').find({ userId }).toArray();
      const projectIds = memberships.map((m: Membership<ObjectId>) => m.projectId);

      const bugs = await bugsCollection
        .aggregate(getReporterPipeline(userId, userId.toString(), { projectId: { $in: projectIds } }))
        .toArray();
      res.json(bugs);
    } catch (error) {
      console.error('[bugs]: Failed to fetch bugs', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // ─── GET /api/bugs/:bugId — Get single bug ───────────────────────
  router.get('/:bugId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user?._id;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const memberships = await db.collection<Membership<ObjectId>>('memberships').find({ userId }).toArray();
      const projectIds = memberships.map((m: Membership<ObjectId>) => m.projectId);

      const bugArray = await bugsCollection
        .aggregate(
          getReporterPipeline(userId, userId.toString(), {
            bugId: req.params.bugId,
            projectId: { $in: projectIds },
          }),
        )
        .toArray();

      if (bugArray.length === 0) {
        res.status(404).json({ error: 'Bug not found' });
        return;
      }
      res.json(bugArray[0]);
    } catch (error) {
      console.error('[bugs]: Failed to fetch bug', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // ─── POST /api/bugs — Create a bug (Extension: API key auth) ──────
  router.post('/', requireApiKey, fileFields, async (req, res) => {
    try {
      const bugJson = (req.body as Record<string, unknown>).bug as string | undefined;
      if (!bugJson) {
        res.status(400).json({ error: 'Missing "bug" field in form data' });
        return;
      }

      let bugData: Partial<Bug>;
      try {
        bugData = JSON.parse(bugJson) as Partial<Bug>;
      } catch {
        res.status(400).json({ error: 'Invalid JSON in "bug" field' });
        return;
      }

      if (!bugData.title?.trim()) {
        res.status(400).json({ error: 'Title is required' });
        return;
      }

      const counter = await countersCollection.findOneAndUpdate(
        { _id: 'bugId' },
        { $inc: { seq: 1 } },
        { returnDocument: 'after', upsert: true },
      );
      if (!counter) {
        res.status(500).json({ error: 'Failed to generate bug ID' });
        return;
      }

      const bugId = `TRK-${String(counter.seq)}`;

      const attachments: Bug['attachments'] = {};
      const files = req.files as Record<string, Express.Multer.File[]> | undefined;

      if (files?.screenshot) {
        const file = files.screenshot[0];
        attachments.screenshotId = await uploadToGridFS(bucket, file.buffer, `${bugId}-screenshot.png`, file.mimetype);
      }

      if (files?.recording) {
        const file = files.recording[0];
        attachments.recordingId = await uploadToGridFS(bucket, file.buffer, `${bugId}-recording.webm`, file.mimetype);
      }

      const userId = req.reporterId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized: missing api key user' });
        return;
      }

      // New routing logic
      let finalProjectId: string | undefined;
      let finalProjectName: string | undefined;

      if (bugData.projectId) {
        // Verify member permissions (owner/editor/viewer all allowed)
        const membership = await db.collection<Membership<ObjectId>>('memberships').findOne({
          projectId: new ObjectId(bugData.projectId as string),
          userId: new ObjectId(userId),
          role: { $in: ['owner', 'editor', 'viewer'] },
        });
        if (!membership) {
          res.status(403).json({ error: 'Forbidden: You do not have editor access to the specified project.' });
          return;
        }
        finalProjectId = bugData.projectId as string;
        const proj = await db.collection<Project<ObjectId>>('projects').findOne({ _id: new ObjectId(finalProjectId) });
        if (proj) {
          finalProjectName = proj.name;
        }
      } else {
        // Match domain
        const origin = bugData.location?.origin;

        if (origin) {
          // Find all projects where user is owner, editor, or viewer
          const userMemberships = await db
            .collection<Membership<ObjectId>>('memberships')
            .find({
              userId: new ObjectId(userId),
              role: { $in: ['owner', 'editor', 'viewer'] },
            })
            .toArray();

          if (userMemberships.length > 0) {
            const projectIds = userMemberships.map((m: Membership<ObjectId>) => m.projectId);
            const matchingProject = await db.collection<Project<ObjectId>>('projects').findOne({
              _id: { $in: projectIds },
              authorizedDomains: origin,
            });
            if (matchingProject) {
              finalProjectId = matchingProject._id.toString();
              finalProjectName = matchingProject.name;
            }
          }
        }

        if (!finalProjectId) {
          // Fallback to General using project.util.ts
          const defaultProject = await getOrCreateDefaultProject(db, userId);
          finalProjectId = defaultProject._id.toString();
          finalProjectName = defaultProject.name;
        }
      }

      const bugDocument: Omit<Bug, '_id'> = {
        bugId,
        projectId: new ObjectId(finalProjectId),
        title: bugData.title.trim(),
        description: bugData.description?.trim() ?? '',
        location: bugData.location ?? { origin: '', pathname: '', search: '', href: '' },
        context: bugData.context ?? {
          consoleLogs: [],
          networkLogs: [],
          userAgent: '',
          screenSize: { width: 0, height: 0 },
        },
        reproductionSteps: bugData.reproductionSteps ?? [],
        attachments,
        reporterId: userId,
        status: 'open',
        assignees: [],
        createdAt: new Date().toISOString(),
      };

      const result = await bugsCollection.insertOne(bugDocument as Bug);

      console.info(`[bugs]: Created bug ${bugId} (${result.insertedId.toString()})`);

      res.status(201).json({
        bugId,
        _id: result.insertedId,
        projectId: finalProjectId,
        projectName: finalProjectName ?? 'Unknown Project',
      });
    } catch (error) {
      console.error('[bugs]: Failed to create bug report', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // ─── PUT /api/bugs/:bugId — Update a bug ─────────────────────────
  router.put('/:bugId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const payload = req.body as UpdateBugPayload;
      const updateFields: Record<string, string> = {};

      if (payload.title !== undefined) {
        if (typeof payload.title !== 'string') {
          res.status(400).json({ error: 'Title must be a string' });
          return;
        }
        const trimmed = payload.title.trim();
        if (!trimmed) {
          res.status(400).json({ error: 'Title cannot be empty' });
          return;
        }
        updateFields.title = trimmed;
      }

      if (payload.description !== undefined) {
        if (typeof payload.description !== 'string') {
          res.status(400).json({ error: 'Description must be a string' });
          return;
        }
        updateFields.description = payload.description.trim();
      }

      if (payload.status !== undefined) {
        if (typeof payload.status !== 'string') {
          res.status(400).json({ error: 'Status must be a string' });
          return;
        }
        if (!VALID_STATUSES.includes(payload.status)) {
          res.status(400).json({ error: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}` });
          return;
        }
        updateFields.status = payload.status;
      }

      // Handle assignees separately (array of user ID strings)
      let assigneeObjectIds: ObjectId[] | undefined;
      if (payload.assignees !== undefined) {
        if (!Array.isArray(payload.assignees)) {
          res.status(400).json({ error: 'Assignees must be an array' });
          return;
        }
        const ids = payload.assignees as unknown[];
        const invalid = ids.find(id => typeof id !== 'string' || !ObjectId.isValid(id));
        if (invalid) {
          res.status(400).json({ error: 'All assignee IDs must be valid ObjectId strings' });
          return;
        }
        assigneeObjectIds = ids.map(id => new ObjectId(id as string));
      }

      if (Object.keys(updateFields).length === 0 && assigneeObjectIds === undefined) {
        res.status(400).json({ error: 'No valid fields to update' });
        return;
      }

      const bug = (await bugsCollection.findOne({ bugId: req.params.bugId })) as unknown as Bug | null;
      if (!bug) {
        res.status(404).json({ error: 'Bug not found' });
        return;
      }

      const userIdObj = req.user?._id;
      if (!userIdObj) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const userIdStr = userIdObj.toString();

      // Check edit permissions manually
      let canEdit = false;
      if (String(bug.reporterId) === userIdStr) {
        canEdit = true;
      } else if (bug.assignees?.some((a: unknown) => String(a) === userIdStr)) {
        canEdit = true;
      } else if (bug.projectId) {
        const membership = await db.collection<Membership<ObjectId>>('memberships').findOne({
          projectId: new ObjectId(bug.projectId as string),
          userId: userIdObj,
        });
        if (membership && (membership.role === 'owner' || membership.role === 'editor')) {
          canEdit = true;
        }
      }

      if (!canEdit) {
        res.status(403).json({ error: 'Forbidden: You do not have permission to edit this bug.' });
        return;
      }

      const $setPayload: Record<string, unknown> = { ...updateFields };
      if (assigneeObjectIds !== undefined) {
        $setPayload.assignees = assigneeObjectIds;
      }

      const result = await bugsCollection.findOneAndUpdate(
        { bugId: req.params.bugId },
        { $set: $setPayload },
        { returnDocument: 'after' },
      );

      if (!result) {
        res.status(404).json({ error: 'Bug not found' });
        return;
      }

      // Fetch the updated bug with reporter name
      const bugArray = await bugsCollection
        .aggregate(getReporterPipeline(req.user?._id, req.user?._id.toString(), { bugId: req.params.bugId }))
        .toArray();

      console.info(`[bugs]: Updated bug ${String(req.params.bugId)}`);
      res.json(bugArray[0]);
    } catch (error) {
      console.error('[bugs]: Failed to update bug', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // ─── DELETE /api/bugs/:bugId — Delete a bug + attachments ─────────
  router.delete('/:bugId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const bug = (await bugsCollection.findOne({ bugId: req.params.bugId })) as unknown as Bug | null;
      if (!bug) {
        res.status(404).json({ error: 'Bug not found' });
        return;
      }

      const userId = req.user?._id;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const isOwner = bug.projectId
        ? await db.collection<Membership<ObjectId>>('memberships').findOne({
            projectId: new ObjectId(bug.projectId as string),
            userId: userId,
            role: 'owner',
          })
        : false;

      if (!isOwner) {
        res.status(403).json({ error: 'Forbidden: You must be a project owner to delete this bug.' });
        return;
      }

      // Delete GridFS attachments
      const screenshotId = bug.attachments.screenshotId as string | undefined;
      if (screenshotId) {
        try {
          await bucket.delete(new ObjectId(screenshotId));
        } catch (err) {
          console.warn(`[bugs]: Failed to delete screenshot for ${String(req.params.bugId)}`, err);
        }
      }
      const recordingId = bug.attachments.recordingId as string | undefined;
      if (recordingId) {
        try {
          await bucket.delete(new ObjectId(recordingId));
        } catch (err) {
          console.warn(`[bugs]: Failed to delete recording for ${String(req.params.bugId)}`, err);
        }
      }

      await bugsCollection.deleteOne({ _id: new ObjectId(bug._id as string) });

      console.info(`[bugs]: Deleted bug ${String(req.params.bugId)}`);
      res.json({ message: `Bug ${String(req.params.bugId)} deleted` });
    } catch (error) {
      console.error('[bugs]: Failed to delete bug', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // ─── PUT /api/bugs/:bugId/move — Move a bug to another project ──
  router.put('/:bugId/move', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { projectId: targetProjectId } = req.body as { projectId: string };
      if (!targetProjectId || !ObjectId.isValid(targetProjectId)) {
        res.status(400).json({ error: 'Valid target projectId is required' });
        return;
      }

      const bug = (await bugsCollection.findOne({ bugId: req.params.bugId })) as unknown as Bug | null;
      if (!bug) {
        res.status(404).json({ error: 'Bug not found' });
        return;
      }

      const userIdObj = req.user?._id;
      if (!userIdObj) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      // Must be owner of current project
      const sourceMembership = bug.projectId
        ? await db.collection<Membership<ObjectId>>('memberships').findOne({
            projectId: new ObjectId(bug.projectId as string),
            userId: userIdObj,
            role: 'owner',
          })
        : null;

      if (!sourceMembership) {
        res
          .status(403)
          .json({ error: 'Forbidden: You must be a project owner of the current project to move this bug.' });
        return;
      }

      // Must be owner or editor of target project
      const targetMembership = await db.collection<Membership<ObjectId>>('memberships').findOne({
        projectId: new ObjectId(targetProjectId),
        userId: userIdObj,
        role: { $in: ['owner', 'editor'] },
      });

      if (!targetMembership) {
        res
          .status(403)
          .json({ error: 'Forbidden: You must be an owner or editor of the target project to move a bug there.' });
        return;
      }

      await bugsCollection.updateOne(
        { bugId: req.params.bugId },
        { $set: { projectId: new ObjectId(targetProjectId) } },
      );

      const updatedBugArr = await bugsCollection
        .aggregate(getReporterPipeline(userIdObj, userIdObj.toString(), { bugId: req.params.bugId }))
        .toArray();

      res.json(updatedBugArr[0]);
    } catch (error) {
      console.error('[bugs]: Failed to move bug', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
}

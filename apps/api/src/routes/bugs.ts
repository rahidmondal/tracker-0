import { Router } from 'express';
import type { Db, GridFSBucket } from 'mongodb';
import multer from 'multer';

import type { Bug } from '@tracker-0/shared';

import { uploadToGridFS } from '../lib/upload.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

const fileFields = upload.fields([
  { name: 'screenshot', maxCount: 1 },
  { name: 'recording', maxCount: 1 },
]);

interface Counter {
  _id: string;
  seq: number;
}

export function bugsRouter(db: Db, bucket: GridFSBucket): Router {
  const router = Router();
  const bugsCollection = db.collection('bugs');
  const countersCollection = db.collection<Counter>('counters');

  router.post('/', fileFields, async (req, res) => {
    try {
      const bugJson = req.body.bug;
      if (!bugJson) {
        res.status(400).json({ error: 'Missing "bug" field in form data' });
        return;
      }

      let bugData: Partial<Bug>;
      try {
        bugData = JSON.parse(bugJson as string);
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
      const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;

      if (files?.screenshot?.[0]) {
        const file = files.screenshot[0];
        attachments.screenshotId = await uploadToGridFS(bucket, file.buffer, `${bugId}-screenshot.png`, file.mimetype);
      }

      if (files?.recording?.[0]) {
        const file = files.recording[0];
        attachments.recordingId = await uploadToGridFS(bucket, file.buffer, `${bugId}-recording.webm`, file.mimetype);
      }

      const bugDocument: Omit<Bug, '_id'> = {
        bugId,
        title: bugData.title.trim(),
        description: bugData.description?.trim() ?? '',
        location: bugData.location ?? { origin: '', pathname: '', search: '', href: '' },
        context: bugData.context ?? {
          consoleLogs: [],
          userAgent: '',
          screenSize: { width: 0, height: 0 },
        },
        reproductionSteps: bugData.reproductionSteps ?? [],
        attachments,
        reporterId: req.reporterId ?? 'unknown',
        status: 'open',
        createdAt: new Date().toISOString(),
      };

      const result = await bugsCollection.insertOne(bugDocument as Bug);

      console.info(`[bugs]: Created bug ${bugId} (${result.insertedId.toString()})`);

      res.status(201).json({
        bugId,
        _id: result.insertedId,
      });
    } catch (error) {
      console.error('[bugs]: Failed to create bug report', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
}

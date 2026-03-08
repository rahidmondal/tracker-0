import cors from 'cors';
import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import { GridFSBucket, MongoClient, ObjectId } from 'mongodb';
import { pipeline } from 'node:stream/promises';
import { initializeDatabase } from './lib/db-init.js';
import { createApiKeyMiddleware } from './middleware/api-key.js';
import { apiKeysRouter } from './routes/api-keys.js';
import { authRouter } from './routes/auth.js';
import { bugsRouter } from './routes/bugs.js';

dotenv.config();

const app = express();
const port = process.env.PORT ?? 3001;
const uri = process.env.MONGODB_URI ?? 'mongodb://localhost:27017';
const dbName = process.env.DB_NAME ?? 'tracker-0-db1';

const client = new MongoClient(uri);

app.use(cors());
app.use(express.json());

async function startServer() {
  try {
    console.info('[server]: Connecting to MongoDB...');
    await client.connect();

    const db = client.db(dbName);

    const bucket = new GridFSBucket(db, { bucketName: 'attachments' });

    await initializeDatabase(db);

    console.info('[server]: Connected successfully to MongoDB Atlas');

    app.get('/', (_req: Request, res: Response) => {
      res.json({ status: 'online', database: 'connected' });
    });

    const apiKeyMiddleware = createApiKeyMiddleware(db);

    app.use('/api/bugs', apiKeyMiddleware, bugsRouter(db, bucket));
    app.use('/api/auth', authRouter(db));
    app.use('/api/settings/keys', apiKeysRouter(db));

    // ─── GET /api/attachments/:id — Serve GridFS files ────────────
    app.get('/api/attachments/:id', apiKeyMiddleware, async (req: Request, res: Response) => {
      try {
        const rawId = req.params.id as string;
        if (!ObjectId.isValid(rawId)) {
          res.status(400).json({ error: 'Invalid attachment ID' });
          return;
        }

        const fileId = new ObjectId(rawId);
        const filesCollection = db.collection('attachments.files');
        const file = await filesCollection.findOne({ _id: fileId });

        if (!file) {
          res.status(404).json({ error: 'Attachment not found' });
          return;
        }

        const contentType =
          (file.metadata as { contentType?: string } | undefined)?.contentType ?? 'application/octet-stream';
        res.set('Content-Type', contentType);

        const downloadStream = bucket.openDownloadStream(fileId);
        await pipeline(downloadStream, res);
      } catch (error) {
        console.error('[attachments]: Failed to serve attachment', error);
        if (!res.headersSent) {
          res.status(500).json({ error: 'Internal server error' });
        }
      }
    });

    app.listen(port, () => {
      console.info(`[server]: API is running at http://localhost:${String(port)}`);
    });
  } catch (error) {
    console.error('[server]: Failed to start', error);
    process.exit(1);
  }
}

await startServer();

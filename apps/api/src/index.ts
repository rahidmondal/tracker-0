import cors from 'cors';
import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import { GridFSBucket, MongoClient } from 'mongodb';
import { initializeDatabase } from './lib/db-init.js';
import { apiKeyMiddleware } from './middleware/api-key.js';
import { bugsRouter } from './routes/bugs.js';

dotenv.config();

const app = express();
const port = process.env.PORT ?? 3000;
const uri = process.env.MONGODB_URI ?? 'mongodb://localhost:27017';
const dbName = process.env.DB_NAME ?? 'tracker-0-db1';

const client = new MongoClient(uri);
export let bucket: GridFSBucket;

app.use(cors());
app.use(express.json());

async function startServer() {
  try {
    console.info('[server]: Connecting to MongoDB...');
    await client.connect();

    const db = client.db(dbName);

    bucket = new GridFSBucket(db, { bucketName: 'attachments' });

    await initializeDatabase(db);

    console.info('[server]: Connected successfully to MongoDB Atlas');

    app.get('/', (_req: Request, res: Response) => {
      res.json({ status: 'online', database: 'connected' });
    });

    app.use('/api/bugs', apiKeyMiddleware, bugsRouter(db));

    app.listen(port, () => {
      console.info(`[server]: API is running at http://localhost:${String(port)}`);
    });
  } catch (error) {
    console.error('[server]: Failed to start', error);
    process.exit(1);
  }
}

await startServer();

import cors from 'cors';
import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import { MongoClient } from 'mongodb';

dotenv.config();

const app = express();
const port = process.env.PORT || 3001;
const uri = process.env.MONGODB_URI!;

const client = new MongoClient(uri);

app.use(cors());
app.use(express.json());

app.get('/', (_req: Request, res: Response) => {
  res.json({
    status: 'online',
    message: 'Tracker-0 API is running',
  });
});

async function startServer() {
  try {
    console.info('[server]: Connecting to MongoDB...');
    await client.connect();
    console.info('[server]: Connected successfully to MongoDB Atlas');

    app.listen(port, () => {
      console.info(`[server]: API is running at http://localhost:${port}`);
    });
  } catch (error) {
    console.error('[server]: Error starting server:', error);
    process.exit(1);
  }
}

startServer();

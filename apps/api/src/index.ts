import cors from 'cors';
import dotenv from 'dotenv';
import express, { Request, Response } from 'express';

dotenv.config();

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.get('/', (_req: Request, res: Response) => {
  res.json({
    status: 'online',
    message: 'Tracker-0 API is running',
  });
});

app.listen(port, () => {
  console.info(`[server]: API is running at http://localhost:${port}`);
});

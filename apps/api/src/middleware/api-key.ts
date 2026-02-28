import type { NextFunction, Request, Response } from 'express';

declare global {
  namespace Express {
    interface Request {
      reporterId?: string;
    }
  }
}

export function apiKeyMiddleware(req: Request, res: Response, next: NextFunction) {
  const apiKey = (req.headers['x-api-key'] as string | undefined) ?? (req.query.apiKey as string | undefined);
  const validKey = process.env.PLACEHOLDER_API_KEY;

  if (!validKey) {
    console.error('[auth]: PLACEHOLDER_API_KEY not set in environment');
    res.status(500).json({ error: 'Server misconfiguration' });
    return;
  }

  if (!apiKey || apiKey !== validKey) {
    res.status(401).json({ error: 'Invalid or missing API key' });
    return;
  }

  req.reporterId = 'placeholder-reporter-id';
  next();
}

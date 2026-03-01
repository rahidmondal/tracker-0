import type { NextFunction, Request, Response } from 'express';

declare global {
  namespace Express {
    interface Request {
      reporterId?: string;
    }
  }
}

/**
 * API key middleware — accepts the key from the `x-api-key` header only.
 * API keys must never be transmitted via query strings (they are logged, cached,
 * and stored in browser history).
 */
export function apiKeyMiddleware(req: Request, res: Response, next: NextFunction) {
  const validKey = process.env.PLACEHOLDER_API_KEY;

  if (!validKey) {
    console.error('[auth]: PLACEHOLDER_API_KEY not set in environment');
    res.status(500).json({ error: 'Server misconfiguration' });
    return;
  }

  const apiKey = req.get('x-api-key');

  if (!apiKey || apiKey !== validKey) {
    res.status(401).json({ error: 'Invalid or missing API key' });
    return;
  }

  req.reporterId = 'placeholder-reporter-id';
  next();
}

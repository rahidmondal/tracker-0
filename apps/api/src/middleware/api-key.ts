import type { NextFunction, Request, Response } from 'express';

declare global {
  namespace Express {
    interface Request {
      reporterId?: string;
    }
  }
}

export function apiKeyMiddleware(req: Request, res: Response, next: NextFunction) {
  // Always accept API key from the header.
  let apiKey = req.headers['x-api-key'] as string | undefined;

  // Only fall back to query-string key for GET requests (e.g. <img>/<video> src
  // that cannot set custom headers). Reject arrays — take the first value.
  if (!apiKey && req.method === 'GET') {
    const queryKey = req.query.apiKey;
    apiKey = Array.isArray(queryKey)
      ? (queryKey[0] as string | undefined)
      : typeof queryKey === 'string'
        ? queryKey
        : undefined;
  }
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

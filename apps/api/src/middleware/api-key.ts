import type { NextFunction, Request, Response } from 'express';

declare global {
  namespace Express {
    interface Request {
      reporterId?: string;
    }
  }
}

/**
 * Resolve apiKey from the query string, handling the string[] edge case.
 */
function queryApiKey(req: Request): string | undefined {
  const queryKey = req.query.apiKey;
  return Array.isArray(queryKey)
    ? (queryKey[0] as string | undefined)
    : typeof queryKey === 'string'
      ? queryKey
      : undefined;
}

/**
 * Shared validation logic used by both middleware variants.
 */
function validateApiKey(apiKey: string | undefined, res: Response): boolean {
  const validKey = process.env.PLACEHOLDER_API_KEY;

  if (!validKey) {
    console.error('[auth]: PLACEHOLDER_API_KEY not set in environment');
    res.status(500).json({ error: 'Server misconfiguration' });
    return false;
  }

  if (!apiKey || apiKey !== validKey) {
    res.status(401).json({ error: 'Invalid or missing API key' });
    return false;
  }

  return true;
}

/**
 * Standard API key middleware — accepts the key from the `x-api-key` header only.
 */
export function apiKeyMiddleware(req: Request, res: Response, next: NextFunction) {
  const apiKey = req.headers['x-api-key'] as string | undefined;

  if (!validateApiKey(apiKey, res)) return;

  req.reporterId = 'placeholder-reporter-id';
  next();
}

/**
 * Opt-in variant that also accepts the key from the `apiKey` query parameter.
 * Use ONLY on routes where clients cannot set custom headers (e.g. <img>/<video> src).
 */
export function apiKeyWithQueryMiddleware(req: Request, res: Response, next: NextFunction) {
  const apiKey = (req.headers['x-api-key'] as string | undefined) ?? queryApiKey(req);

  if (!validateApiKey(apiKey, res)) return;

  req.reporterId = 'placeholder-reporter-id';
  next();
}

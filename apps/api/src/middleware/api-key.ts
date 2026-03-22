import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { Db, ObjectId } from 'mongodb';
import { hashKey } from '../utils/api-key.util.js';

export interface ApiKeyDocument {
  _id: ObjectId;
  user_id: ObjectId;
  key_hash: string;
  name: string;
  scopes: string[];
  is_active: boolean;
  last_used?: Date;
  created_at: Date;
}

export interface ApiKeyRequest extends Request {
  reporterId?: string;
  apiScopes?: string[];
}

/**
 * Factory that returns an API key middleware bound to the active MongoDB instance.
 * Accepts the raw key from the `x-api-key` header only (never query strings —
 * they are logged, cached, and stored in browser history).
 *
 * On success, sets `req.reporterId` to the owning user's ObjectId string and
 * updates `last_used` on the key document.
 */
export function createApiKeyMiddleware(db: Db): RequestHandler {
  const apiKeys = db.collection<ApiKeyDocument>('api_keys');

  return async (req: ApiKeyRequest, res: Response, next: NextFunction): Promise<void> => {
    const rawKey = req.get('x-api-key');

    if (!rawKey) {
      res.status(401).json({ error: 'API key required' });
      return;
    }

    const hashed = hashKey(rawKey);
    const keyDoc = await apiKeys.findOne({ key_hash: hashed, is_active: true });

    if (!keyDoc) {
      res.status(403).json({ error: 'Invalid or revoked API key' });
      return;
    }

    req.reporterId = keyDoc.user_id.toString();
    req.apiScopes = keyDoc.scopes;

    void apiKeys.updateOne({ _id: keyDoc._id }, { $set: { last_used: new Date() } });

    next();
  };
}

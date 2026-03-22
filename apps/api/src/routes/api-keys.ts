import { Response, Router } from 'express';
import { Db, ObjectId } from 'mongodb';
import type { ApiKeyDocument } from '../middleware/api-key.js';
import { AuthRequest, createAuthMiddleware } from '../middleware/auth.middleware.js';
import { generateRawKey, hashKey } from '../utils/api-key.util.js';

export function apiKeysRouter(db: Db): Router {
  const router = Router();
  const apiKeys = db.collection<ApiKeyDocument>('api_keys');
  const requireAuth = createAuthMiddleware(db);

  // ─── GET / — List all keys for the authenticated user ────────────
  router.get('/', requireAuth, async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const keys = await apiKeys
        .find({ user_id: req.user._id }, { projection: { key_hash: 0 } })
        .sort({ created_at: -1 })
        .toArray();

      res.json(keys);
    } catch (error) {
      console.error('[api-keys]: Failed to list keys', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // ─── POST /generate — Create a new API key ───────────────────────
  router.post('/generate', requireAuth, async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const { name, scopes } = req.body as { name?: string; scopes?: string[] };

      if (!name?.trim()) {
        res.status(400).json({ error: 'Key name is required' });
        return;
      }

      let validScopes = ['bugs:write'];
      if (Array.isArray(scopes)) {
        validScopes = scopes.filter(s => typeof s === 'string');
        if (validScopes.length === 0) validScopes = ['bugs:write'];
      }

      const rawKey = generateRawKey();
      const keyHash = hashKey(rawKey);

      const doc: Omit<ApiKeyDocument, '_id'> = {
        user_id: req.user._id,
        key_hash: keyHash,
        name: name.trim(),
        scopes: validScopes,
        is_active: true,
        created_at: new Date(),
      };

      const result = await apiKeys.insertOne(doc as ApiKeyDocument);

      console.info(`[api-keys]: Created key "${name.trim()}" for user ${req.user._id.toString()}`);

      // Return the raw key once — it is never stored and cannot be retrieved again
      res.status(201).json({
        _id: result.insertedId,
        name: doc.name,
        scopes: doc.scopes,
        is_active: doc.is_active,
        created_at: doc.created_at,
        rawKey,
      });
    } catch (error) {
      console.error('[api-keys]: Failed to generate key', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // ─── DELETE /:id — Revoke / delete a key ─────────────────────────
  router.delete('/:id', requireAuth, async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const rawId = req.params.id as string;

      if (!ObjectId.isValid(rawId)) {
        res.status(400).json({ error: 'Invalid key ID' });
        return;
      }

      const result = await apiKeys.deleteOne({
        _id: new ObjectId(rawId),
        user_id: req.user._id,
      });

      if (result.deletedCount === 0) {
        res.status(404).json({ error: 'Key not found' });
        return;
      }

      console.info(`[api-keys]: Revoked key ${rawId} for user ${req.user._id.toString()}`);
      res.json({ message: 'API key revoked' });
    } catch (error) {
      console.error('[api-keys]: Failed to revoke key', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
}

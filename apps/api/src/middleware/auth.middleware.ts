import { User } from '@tracker-0/shared';
import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { Db, ObjectId } from 'mongodb';
export interface AuthRequest extends Request {
  user?: User<ObjectId>;
}

interface JwtPayload {
  userId: string;
}

export function createAuthMiddleware(db: Db) {
  const users = db.collection<User<ObjectId>>('users');

  return async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Missing or invalid authorization header' });
        return;
      }

      const token = authHeader.split(' ')[1];
      if (!token) {
        res.status(401).json({ error: 'Token missing' });
        return;
      }

      const jwtSecret = process.env.JWT_SECRET;
      if (!jwtSecret) {
        console.error('[auth.middleware]: Missing JWT_SECRET');
        res.status(500).json({ error: 'Internal server error' });
        return;
      }

      try {
        const decoded = jwt.verify(token, jwtSecret) as JwtPayload;

        if (!ObjectId.isValid(decoded.userId)) {
          res.status(401).json({ error: 'Invalid token payload' });
          return;
        }

        const user = await users.findOne({ _id: new ObjectId(decoded.userId) });
        if (!user) {
          res.status(401).json({ error: 'User no longer exists' });
          return;
        }

        req.user = user;
        next();
      } catch (err) {
        if (err instanceof jwt.TokenExpiredError) {
          res.status(401).json({ error: 'Token expired', code: 'TOKEN_EXPIRED' });
        } else {
          res.status(401).json({ error: 'Invalid token' });
        }
        return;
      }
    } catch (error) {
      console.error('[auth.middleware]: Authentication failed', error);
      res.status(500).json({ error: 'Internal server error' });
      return;
    }
  };
}

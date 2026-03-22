import { changePasswordSchema, userLoginSchema, userRegistrationSchema, z } from '@tracker-0/shared';
import bcrypt from 'bcrypt';
import { Request, Response, Router } from 'express';
import jwt from 'jsonwebtoken';
import { Db } from 'mongodb';
import { AuthRequest, createAuthMiddleware } from '../middleware/auth.middleware.js';

export function authRouter(db: Db): Router {
  const router = Router();
  const users = db.collection('users');
  const requireAuth = createAuthMiddleware(db);

  router.post('/register', async (req: Request, res: Response): Promise<void> => {
    try {
      // 1. Validate payload
      const parseResult = userRegistrationSchema.safeParse(req.body);
      if (!parseResult.success) {
        res.status(400).json({
          error: 'Validation failed',
          details: z.treeifyError(parseResult.error),
        });
        return;
      }

      const email = parseResult.data.email;
      const password = parseResult.data.password;
      const name = parseResult.data.name;

      // 2. Check if user exists
      const existingUser = await users.findOne({ email });
      if (existingUser) {
        res.status(409).json({ error: 'A user with this email already exists' });
        return;
      }

      // 3. Hash password
      const hashedPassword = await bcrypt.hash(password, 10);

      // 4. Save to database
      const newUser = {
        email,
        password: hashedPassword,
        name,
        role: 'developer',
        createdAt: new Date().toISOString(),
      };

      const result = await users.insertOne(newUser);

      // 5. Issue JWT for automatic login
      const jwtSecret = process.env.JWT_SECRET;
      if (!jwtSecret) {
        console.error('[auth]: Missing JWT_SECRET environment variable!');
        res.status(500).json({ error: 'Internal server error' });
        return;
      }

      const token = jwt.sign({ userId: result.insertedId.toString() }, jwtSecret, { expiresIn: '7d' });

      res.status(201).json({
        message: 'Registration successful',
        token,
        user: {
          _id: result.insertedId,
          email: newUser.email,
          name: newUser.name,
          role: newUser.role,
        },
      });
      return;
    } catch (error) {
      console.error('[auth]: Registration failed', error);
      res.status(500).json({ error: 'Internal server error' });
      return;
    }
  });

  router.post('/login', async (req: Request, res: Response): Promise<void> => {
    try {
      // 1. Validate payload
      const parseResult = userLoginSchema.safeParse(req.body);
      if (!parseResult.success) {
        res.status(400).json({
          error: 'Validation failed',
          details: z.treeifyError(parseResult.error),
        });
        return;
      }

      const email = parseResult.data.email;
      const password = parseResult.data.password;

      // 2. Fetch User
      const user = await users.findOne({ email });
      if (!user) {
        res.status(401).json({ error: 'Invalid credentials' });
        return;
      }

      // 3. Verify Password
      const isValidPassword = await bcrypt.compare(password, user.password as string);
      if (!isValidPassword) {
        res.status(401).json({ error: 'Invalid credentials' });
        return;
      }

      // 4. Issue JWT
      const jwtSecret = process.env.JWT_SECRET;
      if (!jwtSecret) {
        console.error('[auth]: Missing JWT_SECRET environment variable!');
        res.status(500).json({ error: 'Internal server error' });
        return;
      }

      const token = jwt.sign({ userId: user._id.toString() }, jwtSecret, { expiresIn: '7d' });

      res.status(200).json({
        message: 'Login successful',
        token,
        user: {
          _id: user._id,
          email: user.email as string,
          name: user.name as string,
          role: user.role as string,
        },
      });
      return;
    } catch (error) {
      console.error('[auth]: Login failed', error);
      res.status(500).json({ error: 'Internal server error' });
      return;
    }
  });

  router.get('/me', requireAuth, (req: AuthRequest, res: Response): void => {
    res.status(200).json({
      message: 'Authenticated',
      user: {
        _id: req.user?._id,
        email: req.user?.email,
        name: req.user?.name,
        role: req.user?.role,
      },
    });
  });

  router.post('/change-password', requireAuth, async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      // 1. Validate payload
      const parseResult = changePasswordSchema.safeParse(req.body);
      if (!parseResult.success) {
        res.status(400).json({
          error: 'Validation failed',
          details: z.treeifyError(parseResult.error),
        });
        return;
      }

      const { currentPassword, newPassword } = parseResult.data;

      // 2. Fetch the full user document (req.user is stripped)
      const user = await users.findOne({ _id: req.user?._id });
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      // 3. Verify current password
      const isValidPassword = await bcrypt.compare(currentPassword, user.password as string);
      if (!isValidPassword) {
        res.status(401).json({ error: 'Current password is incorrect' });
        return;
      }

      // 4. Hash the new password and update
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      const updateResult = await users.updateOne({ _id: user._id }, { $set: { password: hashedPassword } });

      if (updateResult.modifiedCount !== 1) {
        console.error(`[auth]: Failed to update password for user ${String(user._id)}`);
        res.status(500).json({ error: 'Failed to update password' });
        return;
      }

      console.info(`[auth]: Password updated successfully for user ${String(user._id)}`);
      res.status(200).json({ message: 'Password changed successfully. Please log in again.' });
      return;
    } catch (error) {
      console.error('[auth]: Change password failed', error);
      res.status(500).json({ error: 'Internal server error' });
      return;
    }
  });

  return router;
}

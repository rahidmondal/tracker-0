import { userRegistrationSchema, z } from '@tracker-0/shared';
import bcrypt from 'bcrypt';
import { Request, Response, Router } from 'express';
import { Db } from 'mongodb';

export function authRouter(db: Db): Router {
  const router = Router();
  const users = db.collection('users');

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

      const { email, password, name } = parseResult.data;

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

      res.status(201).json({
        message: 'Registration successful',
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

  return router;
}

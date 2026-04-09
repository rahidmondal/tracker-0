import { z } from 'zod';
export { z };

export type BugStatus = 'open' | 'in-progress' | 'resolved' | 'closed';

export interface Project<T = any> {
  _id: T;
  name: string;
  ownerId: T;
  authorizedDomains: string[];
  createdAt: string;
}

export interface Membership<T = any> {
  _id: T;
  projectId: T;
  userId: T;
  role: 'owner' | 'editor' | 'viewer';
  createdAt: string;
}

export interface BugLocation {
  origin: string;
  pathname: string;
  search: string;
  href: string;
}

export interface ConsoleLog {
  level: string;
  message: string;
  timestamp: string;
}

export interface NetworkLog {
  method: string;
  url: string;
  status: number;
  duration: number;
  timestamp: string;
}

export interface BugContext {
  consoleLogs: ConsoleLog[];
  networkLogs: NetworkLog[];
  userAgent: string;
  screenSize: { width: number; height: number };
}

export interface Bug<T = any> {
  _id: T;
  bugId: string; // Human-readable (e.g., TRK-101)
  projectId: T;
  title: string;
  description: string;
  location: BugLocation;
  context: BugContext;
  reproductionSteps: string[];
  assignees?: T[];
  permissions?: {
    canEdit: boolean;
    canDelete: boolean;
  };
  projectName?: string;
  attachments: {
    screenshotId?: T; // GridFS file reference
    recordingId?: T; // GridFS file reference
  };
  reporterId: T;
  reporterName?: string;
  status: BugStatus;
  createdAt: string;
}

export interface User<T = any> {
  _id: T;
  email: string;
  name: string;
  role: 'admin' | 'developer' | 'tester';
  githubToken?: string;
  createdAt: string;
}

export interface ApiKey<T = any> {
  _id: T;
  name: string;
  scopes: string[];
  is_active: boolean;
  last_used?: string;
  created_at: string;
}

export interface GithubRepo {
  id: number;
  name: string;
  full_name: string;
}

export interface UpdateBugPayload {
  title?: string;
  description?: string;
  status?: BugStatus;
  /** Array of user ObjectId strings */
  assignees?: string[];
}

export const userRegistrationSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z
    .string()
    .min(10, 'Password must be at least 10 characters')
    .regex(
      /^[a-zA-Z0-9_!@#$%^&*()\-+=[\]{}|;':",./<>?~` ]+$/,
      'Password can only contain letters, numbers, and common symbols: _!@#$%^&*()\-+=[\]{}|;:\'",./<>?~`',
    ),
  name: z.string().min(2, 'Name must be at least 2 characters'),
});

export type UserRegistrationPayload = z.infer<typeof userRegistrationSchema>;

export const userLoginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export type UserLoginPayload = z.infer<typeof userLoginSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(10, 'Password must be at least 10 characters')
      .regex(
        /^[a-zA-Z0-9_!@#$%^&*()\-+=[\]{}|;':",./<>?~` ]+$/,
        'Password can only contain letters, numbers, and common symbols: _!@#$%^&*()\-+=[\]{}|;:\'",./<>?~`',
      ),
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine(data => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type ChangePasswordPayload = z.infer<typeof changePasswordSchema>;

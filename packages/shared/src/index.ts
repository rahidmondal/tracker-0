export type BugStatus = 'open' | 'in-progress' | 'resolved' | 'closed';

export interface BugLocation {
  origin: string;
  pathname: string;
  search: string;
  href: string;
}

export interface BugContext {
  consoleLogs: Array<{ level: string; message: string; timestamp: string }>;
  userAgent: string;
  screenSize: { width: number; height: number };
}

export interface Bug<T = any> {
  _id: T;
  bugId: string; // Human-readable (e.g., TRK-101)
  title: string;
  description: string;
  location: BugLocation;
  context: BugContext;
  reproductionSteps: string[];
  attachments: {
    screenshotId?: T; // GridFS file reference
    recordingId?: T; // GridFS file reference
  };
  reporterId: T;
  status: BugStatus;
  createdAt: string;
}

export interface User<T = any> {
  _id: T;
  email: string;
  name: string;
  role: 'admin' | 'developer' | 'tester';
  apiKey: string;
  createdAt: string;
}

export interface UpdateBugPayload {
  title?: string;
  description?: string;
  status?: BugStatus;
}

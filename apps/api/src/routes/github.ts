import { Bug, GithubRepo } from '@tracker-0/shared';
import { Response, Router } from 'express';
import { Db, ObjectId } from 'mongodb';
import { AuthRequest, createAuthMiddleware } from '../middleware/auth.middleware.js';

const GITHUB_API = 'https://api.github.com';

// ─── Markdown builder ──────────────────────────────────────────────
function buildIssueBody(bug: Bug<ObjectId>, frontendUrl: string): string {
  const lines: string[] = [];

  lines.push(`## ${bug.title}`, '');

  if (bug.description) {
    lines.push('### Description', '', bug.description, '');
  }

  if (bug.reproductionSteps.length > 0) {
    lines.push('### Reproduction Steps', '');
    bug.reproductionSteps.forEach((step, i) => {
      lines.push(`${String(i + 1)}. ${step}`);
    });
    lines.push('');
  }

  lines.push('### Environment', '');
  lines.push(`- **User Agent:** ${bug.context.userAgent || '—'}`);
  if (bug.context.screenSize.width > 0) {
    lines.push(`- **Screen Size:** ${String(bug.context.screenSize.width)} × ${String(bug.context.screenSize.height)}`);
  }
  lines.push('');

  if (bug.location.href) {
    lines.push('### Page Info', '');
    lines.push(`- **URL:** ${bug.location.href}`);
    if (bug.location.pathname) lines.push(`- **Path:** \`${bug.location.pathname}\``);
    lines.push('');
  }


  if (bug.context.consoleLogs.length > 0) {
    lines.push('### Console Logs', '');
    lines.push('```');
    bug.context.consoleLogs.forEach(log => {
      lines.push(`[${log.level.toUpperCase()}] ${log.message}`);
    });
    lines.push('```', '');
  }

  const dashboardBugUrl = `${frontendUrl}/bugs/${bug.bugId}`;
  lines.push('### Attachments & Details', '');
  lines.push(`🔗 [View complete bug details, screenshots, and recordings in Tracker](${dashboardBugUrl})`, '');

  lines.push('---', `*Exported from Tracker-0 — Bug ID: ${bug.bugId}*`);

  return lines.join('\n');
}

// ─── Router factory ────────────────────────────────────────────────
export function githubRouter(db: Db): Router {
  const router = Router();
  const users = db.collection('users');
  const bugs = db.collection<Bug<ObjectId>>('bugs');
  const requireAuth = createAuthMiddleware(db);

  // ─── POST /token — Link a GitHub PAT ──────────────────────────────
  router.post('/token', requireAuth, async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const { token } = req.body as { token?: string };
      if (!token?.trim()) {
        res.status(400).json({ error: 'Token is required' });
        return;
      }

      // Verify token against GitHub
      const ghRes = await fetch(`${GITHUB_API}/user`, {
        headers: {
          Authorization: `Bearer ${token.trim()}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'Tracker-0',
        },
      });

      if (!ghRes.ok) {
        res.status(400).json({ error: 'Invalid GitHub token. Please check and try again.' });
        return;
      }

      await users.updateOne({ _id: req.user._id }, { $set: { githubToken: token.trim() } });

      console.info(`[github]: Linked GitHub token for user ${req.user._id.toString()}`);
      res.json({ message: 'GitHub account linked successfully' });
    } catch (error) {
      console.error('[github]: Failed to link token', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // ─── DELETE /token — Unlink GitHub ────────────────────────────────
  router.delete('/token', requireAuth, async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      await users.updateOne({ _id: req.user._id }, { $unset: { githubToken: '' } });

      console.info(`[github]: Unlinked GitHub token for user ${req.user._id.toString()}`);
      res.json({ message: 'GitHub account disconnected' });
    } catch (error) {
      console.error('[github]: Failed to unlink token', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // ─── GET /repos — List user repos ─────────────────────────────────
  router.get('/repos', requireAuth, async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const user = await users.findOne({ _id: req.user._id }, { projection: { githubToken: 1 } });
      if (!user?.githubToken) {
        res.status(404).json({ error: 'GitHub account not linked' });
        return;
      }

      const ghRes = await fetch(`${GITHUB_API}/user/repos?sort=updated&per_page=100`, {
        headers: {
          Authorization: `Bearer ${user.githubToken as string}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'Tracker-0',
        },
      });

      if (!ghRes.ok) {
        res.status(ghRes.status === 401 ? 401 : 502).json({ error: 'Failed to fetch repositories from GitHub' });
        return;
      }

      const repos = (await ghRes.json()) as Array<{ id: number; name: string; full_name: string }>;
      const mapped: GithubRepo[] = repos.map(r => ({ id: r.id, name: r.name, full_name: r.full_name }));

      res.json(mapped);
    } catch (error) {
      console.error('[github]: Failed to fetch repos', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // ─── POST /issues — Create a GitHub issue from a bug ──────────────
  router.post('/issues', requireAuth, async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const { repoFullName, bugId } = req.body as { repoFullName?: string; bugId?: string };
      if (!repoFullName || !bugId) {
        res.status(400).json({ error: 'repoFullName and bugId are required' });
        return;
      }

      const user = await users.findOne({ _id: req.user._id }, { projection: { githubToken: 1 } });
      if (!user?.githubToken) {
        res.status(404).json({ error: 'GitHub account not linked' });
        return;
      }

      const bug = await bugs.findOne({ bugId });
      if (!bug) {
        res.status(404).json({ error: 'Bug not found' });
        return;
      }

      // Build the frontend URL from the request or env
      const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:5173';

      const body = buildIssueBody(bug, frontendUrl);

      const ghRes = await fetch(`${GITHUB_API}/repos/${repoFullName}/issues`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user.githubToken as string}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'Tracker-0',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: `[${bug.bugId}] ${bug.title}`,
          body,
          labels: ['bug'],
        }),
      });

      if (!ghRes.ok) {
        const errBody = (await ghRes.json().catch(() => ({}))) as { message?: string };
        res
          .status(ghRes.status === 401 ? 401 : 502)
          .json({ error: errBody.message ?? 'Failed to create GitHub issue' });
        return;
      }

      const issue = (await ghRes.json()) as { html_url: string };

      console.info(`[github]: Created issue for ${bugId} → ${issue.html_url}`);
      res.json({ issueUrl: issue.html_url });
    } catch (error) {
      console.error('[github]: Failed to create issue', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
}

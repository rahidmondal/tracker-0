import { AlertCircle, CheckCircle2, Github, Loader2, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ApiError, fetchGithubRepos, linkGithubToken, unlinkGithubToken } from '../lib/api';

type LinkState = 'checking' | 'linked' | 'not-linked';
type ActionState = 'idle' | 'loading' | 'success' | 'error';

export function GithubIntegrationSettings() {
  const [linkState, setLinkState] = useState<LinkState>('checking');
  const [actionState, setActionState] = useState<ActionState>('idle');
  const [message, setMessage] = useState('');
  const [token, setToken] = useState('');

  // Check if GitHub is already linked on mount
  useEffect(() => {
    let isMounted = true;
    fetchGithubRepos()
      .then(() => {
        if (isMounted) setLinkState('linked');
      })
      .catch(() => {
        if (isMounted) setLinkState('not-linked');
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const handleLink = useCallback(() => {
    if (!token.trim()) return;
    setActionState('loading');
    setMessage('');
    linkGithubToken(token.trim())
      .then(res => {
        setActionState('success');
        setMessage(res.message);
        setLinkState('linked');
        setToken('');
      })
      .catch((err: unknown) => {
        setActionState('error');
        setMessage(err instanceof ApiError ? err.message : 'Failed to link GitHub account');
      });
  }, [token]);

  const handleUnlink = useCallback(() => {
    setActionState('loading');
    setMessage('');
    unlinkGithubToken()
      .then(res => {
        setActionState('success');
        setMessage(res.message);
        setLinkState('not-linked');
      })
      .catch((err: unknown) => {
        setActionState('error');
        setMessage(err instanceof ApiError ? err.message : 'Failed to disconnect GitHub');
      });
  }, []);

  return (
    <div className="rounded-xl border border-border bg-card text-card-foreground shadow-sm overflow-hidden mt-8">
      {/* Header */}
      <div className="flex flex-col space-y-1.5 p-6 pb-4 border-b border-border bg-secondary/20">
        <h3 className="text-lg font-semibold leading-none tracking-tight flex items-center gap-2 justify-between w-full">
          GitHub Integration
          <Github size={18} className="text-muted-foreground" />
        </h3>
      </div>

      {/* Body */}
      <div className="p-6">
        <p className="text-sm text-muted-foreground mb-6">
          Link your GitHub account using a Personal Access Token to export bug reports directly as GitHub Issues.
        </p>

        {/* Feedback banners */}
        {actionState === 'success' && (
          <div className="flex items-start gap-3 p-4 mb-5 rounded-lg border border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-400 text-sm">
            <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
            <span>{message}</span>
          </div>
        )}
        {actionState === 'error' && (
          <div className="flex items-start gap-3 p-4 mb-5 rounded-lg border border-destructive/30 bg-destructive/10 text-destructive text-sm">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>{message}</span>
          </div>
        )}

        {linkState === 'checking' ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
            <Loader2 size={16} className="animate-spin" /> Checking GitHub status…
          </div>
        ) : linkState === 'linked' ? (
          /* ── Linked state ───────────────────────────────── */
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold border uppercase tracking-wider bg-green-500/10 text-green-600 border-green-500/20">
                Linked
              </span>
              <span className="text-sm text-muted-foreground">
                Your GitHub account is connected.
              </span>
            </div>
            <button
              id="disconnect-github-btn"
              className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive hover:text-destructive-foreground h-10 px-4 py-2"
              onClick={handleUnlink}
              disabled={actionState === 'loading'}
            >
              {actionState === 'loading' ? (
                <Loader2 size={16} className="mr-2 animate-spin" />
              ) : (
                <Trash2 size={16} className="mr-2" />
              )}
              Disconnect GitHub
            </button>
          </div>
        ) : (
          /* ── Not-linked state ───────────────────────────── */
          <div className="space-y-4 max-w-md">
            <div className="space-y-1.5">
              <label htmlFor="github-pat-input" className="text-sm font-medium text-foreground">
                GitHub Personal Access Token
              </label>
              <input
                id="github-pat-input"
                type="password"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 font-mono"
                placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                value={token}
                onChange={e => {
                  setToken(e.target.value);
                }}
                disabled={actionState === 'loading'}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Generate a token at{' '}
                <a
                  href="https://github.com/settings/tokens"
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary hover:underline"
                >
                  github.com/settings/tokens
                </a>{' '}
                with <code className="text-xs bg-secondary px-1 py-0.5 rounded">repo</code> scope.
              </p>
            </div>
            <button
              id="link-github-btn"
              className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-5 py-2 shadow-sm"
              onClick={handleLink}
              disabled={actionState === 'loading' || !token.trim()}
            >
              {actionState === 'loading' ? (
                <>
                  <Loader2 size={16} className="mr-2 animate-spin" /> Linking…
                </>
              ) : (
                <>
                  <Github size={16} className="mr-2" /> Link Account
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

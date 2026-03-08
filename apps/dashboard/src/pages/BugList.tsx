import type { Bug } from '@tracker-0/shared';
import { AlertCircle, Bug as BugIcon, Inbox, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError, fetchBugs } from '../lib/api';
import { useAuthStore } from '../store/auth';

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function StatusBadge({ status }: { status: string }) {
  let styles = 'bg-secondary text-foreground border-border';
  if (status === 'open') styles = 'bg-red-500/10 text-red-600 border-red-500/20';
  if (status === 'in_progress' || status === 'in-progress')
    styles = 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20';
  if (status === 'resolved') styles = 'bg-green-500/10 text-green-600 border-green-500/20';

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold border uppercase tracking-wider ${styles}`}
    >
      {status.replace(/[_-]/g, ' ')}
    </span>
  );
}

export function BugList() {
  const navigate = useNavigate();
  const token = useAuthStore(state => state.token);
  const [bugs, setBugs] = useState<Bug[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let isMounted = true;
    if (!token) {
      setTimeout(() => {
        if (isMounted) setLoading(false);
      }, 0);
      return () => undefined;
    }
    fetchBugs()
      .then(data => {
        if (isMounted) setBugs(data);
      })
      .catch((err: unknown) => {
        if (isMounted) setError(err instanceof ApiError ? err.message : 'Failed to load bugs');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [token]);

  if (!token) {
    return (
      <div className="flex items-center gap-2 p-4 bg-destructive/10 text-destructive border border-destructive/20 rounded-lg text-sm mb-6">
        <AlertCircle size={16} />
        You are not authenticated. Please log in.
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-muted-foreground gap-4">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span className="text-sm font-medium">Loading bugs…</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border text-left">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Bug Reports</h2>
          <p className="text-sm text-muted-foreground mt-1">
            {bugs.length} report{bugs.length === 1 ? '' : 's'} captured
          </p>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-4 bg-destructive/10 text-destructive border border-destructive/20 rounded-lg text-sm">
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      {!error && bugs.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 px-4 text-center border-2 border-dashed border-border rounded-xl bg-secondary/30">
          <div className="w-16 h-16 bg-secondary flex items-center justify-center rounded-full mb-4 text-muted-foreground border border-border">
            <Inbox size={32} />
          </div>
          <h3 className="text-lg font-semibold text-foreground mb-1">No bugs captured yet</h3>
          <p className="text-sm text-muted-foreground max-w-sm">
            Use the Tracker-0 browser extension to report your first bug.
          </p>
        </div>
      )}

      {bugs.length > 0 && (
        <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left whitespace-nowrap" id="bugs-table">
              <thead className="bg-secondary/50 text-muted-foreground uppercase text-xs font-semibold">
                <tr>
                  <th className="px-6 py-3 border-b border-border">ID</th>
                  <th className="px-6 py-3 border-b border-border">Title</th>
                  <th className="px-6 py-3 border-b border-border">Status</th>
                  <th className="px-6 py-3 border-b border-border">Reporter</th>
                  <th className="px-6 py-3 border-b border-border text-right">Reported</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {bugs.map(bug => (
                  <tr
                    key={bug.bugId}
                    id={`bug-row-${bug.bugId}`}
                    role="link"
                    tabIndex={0}
                    aria-label={`View bug ${bug.bugId}: ${bug.title}`}
                    className="group hover:bg-secondary cursor-pointer transition-colors outline-none focus-visible:bg-secondary"
                    onClick={() => navigate(`/bugs/${bug.bugId}`)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        void navigate(`/bugs/${bug.bugId}`);
                      }
                    }}
                  >
                    <td className="px-6 py-4 font-medium text-foreground">{bug.bugId}</td>
                    <td className="px-6 py-4 text-foreground flex items-center min-w-[200px]">
                      <BugIcon
                        size={14}
                        className="mr-2 text-muted-foreground opacity-50 group-hover:opacity-100 transition-opacity"
                      />
                      <span className="truncate max-w-[300px]">{bug.title}</span>
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={bug.status} />
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">{bug.reporterName ?? String(bug.reporterId)}</td>
                    <td className="px-6 py-4 text-muted-foreground text-right">{formatDate(bug.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

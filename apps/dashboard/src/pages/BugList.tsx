import type { Bug } from '@tracker-0/shared';
import { AlertCircle, Bug as BugIcon, Inbox } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError, fetchBugs } from '../lib/api';
import { useAuthStore } from '../store/auth';

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function statusClass(status: string): string {
  return `badge badge-${status}`;
}

export function BugList() {
  const navigate = useNavigate();
  const token = useAuthStore(state => state.token);
  const [bugs, setBugs] = useState<Bug[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) {
      setTimeout(() => {
        setLoading(false);
      }, 0);
      return;
    }
    fetchBugs()
      .then(setBugs)
      .catch((err: unknown) => {
        setError(err instanceof ApiError ? err.message : 'Failed to load bugs');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [token]);

  if (!token) {
    return (
      <div className="error-banner">
        <AlertCircle size={16} />
        You are not authenticated. Please log in.
      </div>
    );
  }

  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner" />
        Loading bugs…
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div className="page-header-row">
          <div>
            <h2>Bug Reports</h2>
            <p>
              {bugs.length} report{bugs.length === 1 ? '' : 's'} captured
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="error-banner">
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      {!error && bugs.length === 0 && (
        <div className="empty-state">
          <Inbox size={48} />
          <h3>No bugs captured yet</h3>
          <p>Use the Tracker-0 browser extension to report your first bug.</p>
        </div>
      )}

      {bugs.length > 0 && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <table className="bug-table" id="bugs-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Title</th>
                <th>Status</th>
                <th>Reporter</th>
                <th>Reported</th>
              </tr>
            </thead>
            <tbody>
              {bugs.map(bug => (
                <tr
                  key={bug.bugId}
                  id={`bug-row-${bug.bugId}`}
                  role="link"
                  tabIndex={0}
                  aria-label={`View bug ${bug.bugId}: ${bug.title}`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => navigate(`/bugs/${bug.bugId}`)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      void navigate(`/bugs/${bug.bugId}`);
                    }
                  }}
                >
                  <td className="bug-id">{bug.bugId}</td>
                  <td className="bug-title">
                    <BugIcon size={14} style={{ marginRight: 6, verticalAlign: -2, opacity: 0.5 }} />
                    {bug.title}
                  </td>
                  <td>
                    <span className={statusClass(bug.status)}>{bug.status}</span>
                  </td>
                  <td className="bug-reporter">{String(bug.reporterId)}</td>
                  <td className="bug-date">{formatDate(bug.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

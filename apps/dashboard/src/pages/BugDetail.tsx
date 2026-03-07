import type { Bug, BugStatus } from '@tracker-0/shared';
import {
  AlertCircle,
  ArrowLeft,
  Globe,
  Image,
  ListOrdered,
  Monitor,
  Save,
  Terminal,
  Trash2,
  Video,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError, deleteBug, fetchAttachmentBlobUrl, fetchBug, updateBug } from '../lib/api';

// ─── Toast ─────────────────────────────────────────────────────
interface Toast {
  id: number;
  type: 'success' | 'error';
  message: string;
}

let toastId = 0;

function ToastContainer({ toasts }: { toasts: Toast[] }) {
  if (toasts.length === 0) return null;
  return (
    <div className="toast-container">
      {toasts.map(t => (
        <div key={t.id} className={`toast toast-${t.type}`}>
          {t.message}
        </div>
      ))}
    </div>
  );
}

// ─── Confirm Dialog ────────────────────────────────────────────
function ConfirmDialog({
  title,
  message,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  // Focus the cancel button on mount so keyboard users start in a safe position
  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  // Close on Escape key
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('keydown', handleKey);
    };
  }, [onCancel]);

  return (
    <div className="dialog-overlay" onClick={onCancel}>
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-message"
        onClick={e => {
          e.stopPropagation();
        }}
      >
        <h3 id="confirm-dialog-title">{title}</h3>
        <p id="confirm-dialog-message">{message}</p>
        <div className="dialog-actions">
          <button ref={cancelRef} className="btn btn-secondary" onClick={onCancel} id="cancel-delete-btn">
            Cancel
          </button>
          <button className="btn btn-danger" onClick={onConfirm} id="confirm-delete-btn">
            <Trash2 size={14} />
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Status Options ────────────────────────────────────────────
const STATUS_OPTIONS: { value: BugStatus; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'in-progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

/** Only allow http(s) links — blocks javascript:, data:, etc. */
function isSafeUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

// ─── Main Component ────────────────────────────────────────────
export function BugDetail() {
  const { bugId } = useParams<{ bugId: string }>();
  const navigate = useNavigate();

  const [bug, setBug] = useState<Bug | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Editable fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<BugStatus>('open');
  const [dirty, setDirty] = useState(false);

  const [saving, setSaving] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Attachment blob URLs — must be declared here (before any returns) to satisfy Rules of Hooks
  const [screenshotUrl, setScreenshotUrl] = useState<string | null>(null);
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null);

  const toastTimers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const deleteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const addToast = useCallback((type: 'success' | 'error', message: string) => {
    const id = ++toastId;
    setToasts(prev => [...prev, { id, type, message }]);
    const timer = setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
      toastTimers.current.delete(timer);
    }, 3500);
    toastTimers.current.add(timer);
  }, []);

  // Clear pending timers on unmount
  useEffect(() => {
    const timers = toastTimers.current;
    return () => {
      timers.forEach(t => {
        clearTimeout(t);
      });
      timers.clear();
      if (deleteTimer.current) clearTimeout(deleteTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!bugId) return;
    fetchBug(bugId)
      .then(data => {
        setBug(data);
        setTitle(data.title);
        setDescription(data.description);
        setStatus(data.status);
      })
      .catch((err: unknown) => {
        setError(err instanceof ApiError ? err.message : 'Failed to load bug');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [bugId]);

  // Track dirty state
  useEffect(() => {
    if (!bug) return;
    setDirty(title !== bug.title || description !== bug.description || status !== bug.status);
  }, [bug, title, description, status]);

  const handleSave = async () => {
    if (!bugId || !dirty) return;
    setSaving(true);
    try {
      const updated = await updateBug(bugId, { title, description, status });
      setBug(updated);
      addToast('success', 'Bug updated successfully');
    } catch (err) {
      addToast('error', err instanceof ApiError ? err.message : 'Failed to update');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!bugId) return;
    setShowDelete(false);
    try {
      await deleteBug(bugId);
      addToast('success', `Deleted ${bugId}`);
      deleteTimer.current = setTimeout(() => navigate('/'), 500);
    } catch (err) {
      addToast('error', err instanceof ApiError ? err.message : 'Failed to delete');
    }
  };

  // Fetch attachment blob URLs via header-based auth (no query-string keys)
  useEffect(() => {
    if (!bug) return;
    const urls: string[] = [];

    if (bug.attachments.screenshotId) {
      fetchAttachmentBlobUrl(String(bug.attachments.screenshotId))
        .then(url => {
          urls.push(url);
          setScreenshotUrl(url);
        })
        .catch(() => {
          /* attachment load failure is non-fatal */
        });
    }
    if (bug.attachments.recordingId) {
      fetchAttachmentBlobUrl(String(bug.attachments.recordingId))
        .then(url => {
          urls.push(url);
          setRecordingUrl(url);
        })
        .catch(() => {
          /* attachment load failure is non-fatal */
        });
    }

    return () => {
      urls.forEach(u => {
        URL.revokeObjectURL(u);
      });
    };
  }, [bug]);

  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner" />
        Loading bug details…
      </div>
    );
  }

  if (error || !bug) {
    return (
      <div className="error-banner">
        <AlertCircle size={16} />
        {error || 'Bug not found'}
      </div>
    );
  }

  return (
    <>
      <ToastContainer toasts={toasts} />

      {showDelete && (
        <ConfirmDialog
          title="Delete Bug Report"
          message={`Are you sure you want to delete ${bug.bugId}? This will also delete all associated screenshots and recordings. This action cannot be undone.`}
          onConfirm={() => void handleDelete()}
          onCancel={() => {
            setShowDelete(false);
          }}
        />
      )}

      <Link to="/" className="back-link">
        <ArrowLeft size={16} />
        Back to all bugs
      </Link>

      <div className="page-header">
        <div className="page-header-row">
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4 }}>
              <span className="bug-id" style={{ fontSize: '0.9rem' }}>
                {bug.bugId}
              </span>
              <span className={`badge badge-${bug.status}`}>{bug.status}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="detail-grid">
        {/* ── Left Column: Main content ──────────────────────────── */}
        <div>
          {/* Editable Title & Description */}
          <div className="card" style={{ marginBottom: 24 }}>
            <div className="form-group">
              <label htmlFor="bug-title">Title</label>
              <input
                id="bug-title"
                className="input"
                value={title}
                onChange={e => {
                  setTitle(e.target.value);
                }}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="bug-description">Description</label>
              <textarea
                id="bug-description"
                className="input"
                rows={3}
                value={description}
                onChange={e => {
                  setDescription(e.target.value);
                }}
              />
            </div>
          </div>

          {/* Reproduction Steps */}
          {bug.reproductionSteps.length > 0 && (
            <div className="card detail-section">
              <div className="card-header">
                <h3>
                  <ListOrdered size={14} style={{ marginRight: 6, verticalAlign: -2 }} />
                  Reproduction Steps
                </h3>
              </div>
              <ol className="steps-list">
                {bug.reproductionSteps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>
          )}

          {/* Console Logs */}
          {bug.context.consoleLogs.length > 0 && (
            <div className="card detail-section">
              <div className="card-header">
                <h3>
                  <Terminal size={14} style={{ marginRight: 6, verticalAlign: -2 }} />
                  Console Output
                </h3>
                <span style={{ fontSize: '0.75rem', color: 'var(--color-text-dim)' }}>
                  {bug.context.consoleLogs.length} entries
                </span>
              </div>
              <div className="console-container">
                {bug.context.consoleLogs.map((log, i) => (
                  <div key={i} className="console-line">
                    <span className={`console-level console-level-${log.level}`}>{log.level}</span>
                    <span className="console-message">{log.message}</span>
                    <span className="console-time">{new Date(log.timestamp).toLocaleTimeString()}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Media */}
          {(screenshotUrl ?? recordingUrl) && (
            <div className="card detail-section">
              <div className="card-header">
                <h3>Attachments</h3>
              </div>
              {screenshotUrl && (
                <div className="detail-section">
                  <h3>
                    <Image size={14} style={{ marginRight: 6, verticalAlign: -2 }} />
                    Screenshot
                  </h3>
                  <div className="media-preview">
                    <img src={screenshotUrl} alt={`Screenshot for ${bug.bugId}`} loading="lazy" />
                  </div>
                </div>
              )}
              {recordingUrl && (
                <div className="detail-section">
                  <h3>
                    <Video size={14} style={{ marginRight: 6, verticalAlign: -2 }} />
                    Recording
                  </h3>
                  <div className="media-preview">
                    <video src={recordingUrl} controls preload="metadata" />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Right Column: Sidebar ──────────────────────────────── */}
        <div>
          {/* Status */}
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="bug-status">Status</label>
              <select
                id="bug-status"
                className="input"
                value={status}
                onChange={e => {
                  setStatus(e.target.value as BugStatus);
                }}
              >
                {STATUS_OPTIONS.map(o => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Page info */}
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="card-header">
              <h3>
                <Globe size={14} style={{ marginRight: 6, verticalAlign: -2 }} />
                Page Info
              </h3>
            </div>
            <div className="meta-item" style={{ marginBottom: 8 }}>
              <label>URL</label>
              <p>
                {bug.location.href && isSafeUrl(bug.location.href) ? (
                  <a href={bug.location.href} target="_blank" rel="noreferrer">
                    {bug.location.href}
                  </a>
                ) : (
                  <span>{bug.location.href || '—'}</span>
                )}
              </p>
            </div>
            <div className="meta-item">
              <label>Path</label>
              <p>{bug.location.pathname || '—'}</p>
            </div>
          </div>

          {/* Environment */}
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="card-header">
              <h3>
                <Monitor size={14} style={{ marginRight: 6, verticalAlign: -2 }} />
                Environment
              </h3>
            </div>
            <div className="meta-item" style={{ marginBottom: 8 }}>
              <label>User Agent</label>
              <p style={{ fontSize: '0.78rem' }}>{bug.context.userAgent || '—'}</p>
            </div>
            <div className="meta-item" style={{ marginBottom: 8 }}>
              <label>Screen Size</label>
              <p>
                {bug.context.screenSize.width > 0
                  ? `${String(bug.context.screenSize.width)} × ${String(bug.context.screenSize.height)}`
                  : '—'}
              </p>
            </div>
            <div className="meta-item">
              <label>Reported</label>
              <p>
                {new Date(bug.createdAt).toLocaleDateString('en-US', {
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="action-bar" style={{ borderTop: 'none', marginTop: 0 }}>
            <button
              id="save-bug-btn"
              className="btn btn-primary"
              onClick={() => void handleSave()}
              disabled={!dirty || saving}
              style={{ flex: 1 }}
            >
              <Save size={14} />
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
          <button
            id="delete-bug-btn"
            className="btn btn-danger"
            onClick={() => {
              setShowDelete(true);
            }}
            style={{ width: '100%' }}
          >
            <Trash2 size={14} />
            Delete Bug
          </button>
        </div>
      </div>
    </>
  );
}

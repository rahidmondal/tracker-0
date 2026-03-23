import type { Bug, BugStatus, GithubRepo } from '@tracker-0/shared';
import {
  AlertCircle,
  ArrowLeft,
  ExternalLink,
  Github,
  Globe,
  Image,
  ListOrdered,
  Loader2,
  Monitor,
  Save,
  Terminal,
  Trash2,
  Users,
  Video,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ApiError,
  createGithubIssue,
  deleteBug,
  fetchAttachmentBlobUrl,
  fetchBug,
  fetchGithubRepos,
  updateBug,
  fetchProjects,
  ProjectDetailed,
  fetchProjectDetails,
} from '../lib/api';
import { useNetworkStore } from '../store/network';
import { ConfirmModal } from '../components/Modal';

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
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map(t => (
        <div
          key={t.id}
          className={`px-4 py-3 rounded-md shadow-lg border text-sm font-medium flex items-center gap-2 pointer-events-auto transform transition-all duration-300 translate-y-0 opacity-100 ${
            t.type === 'success'
              ? 'bg-green-50 text-green-800 border-green-200 dark:bg-green-900/40 dark:text-green-300 dark:border-green-800'
              : 'bg-destructive/10 text-destructive border-destructive/20'
          }`}
        >
          {t.message}
        </div>
      ))}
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

function statusBadgeStyles(status: string) {
  if (status === 'open') return 'bg-red-500/10 text-red-600 border-red-500/20';
  if (status === 'in_progress' || status === 'in-progress')
    return 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20';
  if (status === 'resolved') return 'bg-green-500/10 text-green-600 border-green-500/20';
  return 'bg-secondary text-foreground border-border';
}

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
  const isOffline = useNetworkStore(state => state.isOffline);

  // Moving Bugs
  const [projectsList, setProjectsList] = useState<ProjectDetailed[]>([]);
  const [moving, setMoving] = useState(false);
  const [selectedTargetProject, setSelectedTargetProject] = useState<string>('');

  // Assignees
  const [projectMembers, setProjectMembers] = useState<ProjectDetailed['members']>([]);
  const [assignees, setAssignees] = useState<string[]>([]);

  // Attachment blob URLs
  const [screenshotUrl, setScreenshotUrl] = useState<string | null>(null);
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null);

  // GitHub integration
  const [githubRepos, setGithubRepos] = useState<GithubRepo[]>([]);
  const [githubLinked, setGithubLinked] = useState(false);
  const [selectedRepo, setSelectedRepo] = useState('');
  const [isFetchingRepos, setIsFetchingRepos] = useState(true);
  const [isCreatingIssue, setIsCreatingIssue] = useState(false);
  const [showIssuePreview, setShowIssuePreview] = useState(false);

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
    let isMounted = true;
    if (!bugId) return () => undefined;
    fetchBug(bugId)
      .then(data => {
        if (isMounted) {
          setBug(data);
          setTitle(data.title);
          setDescription(data.description);
          setStatus(data.status);
          setAssignees(data.assignees?.map(String) ?? []);

          if (data.projectId) {
            fetchProjectDetails(String(data.projectId))
              .then(proj => {
                if (isMounted) setProjectMembers(proj.members ?? []);
              })
              .catch(console.error);
          }

          if (data.permissions?.canDelete) {
            // Fetch potential target projects where user is owner or editor
            fetchProjects()
              .then(projs => {
                if (isMounted) {
                  setProjectsList(projs.filter(p => ['owner', 'editor'].includes(p.role)));
                }
              })
              .catch(console.error);
          }
        }
      })
      .catch((err: unknown) => {
        if (isMounted) setError(err instanceof ApiError ? err.message : 'Failed to load bug');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [bugId]);

  // Fetch GitHub repos on mount (fail silently if not linked)
  useEffect(() => {
    let isMounted = true;
    fetchGithubRepos()
      .then(repos => {
        if (isMounted) {
          setGithubRepos(repos);
          setGithubLinked(true);
          if (repos.length > 0) setSelectedRepo(repos[0].full_name);
        }
      })
      .catch(() => {
        if (isMounted) setGithubLinked(false);
      })
      .finally(() => {
        if (isMounted) setIsFetchingRepos(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Build a preview of the issue body (mirrors backend logic)
  const buildPreviewBody = useCallback((): string => {
    if (!bug) return '';
    const lines: string[] = [];
    lines.push(`## ${bug.title}`, '');

    if (bug.description) lines.push('### Description', '', bug.description, '');

    if (bug.attachments.screenshotId || bug.attachments.recordingId) {
      lines.push('### Attachments', '');
      if (bug.attachments.screenshotId) lines.push(`- 📸 Screenshot (will be linked)`);
      if (bug.attachments.recordingId) lines.push(`- 🎥 Recording (will be linked)`);
      lines.push('');
    }

    if (bug.reproductionSteps.length > 0) {
      lines.push('### Reproduction Steps', '');
      bug.reproductionSteps.forEach((step, i) => lines.push(`${String(i + 1)}. ${step}`));
      lines.push('');
    }

    if (bug.location.href) {
      lines.push('### Page Info', '', `- **URL:** ${bug.location.href}`);
      if (bug.location.pathname) lines.push(`- **Path:** \`${bug.location.pathname}\``);
      lines.push('');
    }

    lines.push('### Environment', '');
    lines.push(`- **User Agent:** ${bug.context.userAgent || '—'}`);
    if (bug.context.screenSize.width > 0)
      lines.push(`- **Screen Size:** ${String(bug.context.screenSize.width)} × ${String(bug.context.screenSize.height)}`);
    lines.push('');

    if (bug.context.consoleLogs.length > 0) {
      lines.push('### Console Logs', '', '```');
      bug.context.consoleLogs.forEach(log => lines.push(`[${log.level.toUpperCase()}] ${log.message}`));
      lines.push('```', '');
    }

    lines.push('---', `*Exported from Tracker-0 — Bug ID: ${bug.bugId}*`);
    return lines.join('\n');
  }, [bug]);

  const handleCreateIssue = async () => {
    if (!bugId || !selectedRepo) return;
    setIsCreatingIssue(true);
    try {
      const result = await createGithubIssue(bugId, selectedRepo);
      setShowIssuePreview(false);
      addToast('success', 'GitHub issue created successfully!');
      window.open(result.issueUrl, '_blank');
    } catch (err) {
      addToast('error', err instanceof ApiError ? err.message : 'Failed to create GitHub issue');
    } finally {
      setIsCreatingIssue(false);
    }
  };

  useEffect(() => {
    if (!bug) return;
    setDirty(
      title !== bug.title ||
        description !== bug.description ||
        status !== bug.status ||
        JSON.stringify(assignees.sort()) !== JSON.stringify(bug.assignees?.map(String).sort()),
    );
  }, [bug, title, description, status, assignees]);

  const handleSave = async () => {
    if (!bugId || !dirty) return;
    setSaving(true);
    try {
      const payload = {
        title,
        description,
        status,
        assignees,
      };
      const updatedBug = await updateBug(bugId, payload);
      setBug(updatedBug);
      addToast('success', 'Bug updated successfully');
    } catch (err) {
      addToast('error', err instanceof ApiError ? err.message : 'Failed to update');
    } finally {
      setSaving(false);
    }
  };

  const handleMove = async () => {
    if (!bugId || !selectedTargetProject) return;
    setMoving(true);
    try {
      const { apiClient } = await import('../lib/api');
      const { data } = await apiClient.put<Bug>(`/bugs/${bugId}/move`, { projectId: selectedTargetProject });
      setBug(data);
      addToast('success', 'Bug moved successfully');
      setSelectedTargetProject('');
    } catch (err) {
      addToast('error', err instanceof ApiError ? err.message : 'Failed to move');
    } finally {
      setMoving(false);
    }
  };

  const handleDelete = async () => {
    if (!bugId) return;
    setShowDelete(false);
    try {
      await deleteBug(bugId);
      addToast('success', `Deleted ${bugId}`);
      deleteTimer.current = setTimeout(() => {
        void navigate('/bugs');
      }, 500);
    } catch (err) {
      addToast('error', err instanceof ApiError ? err.message : 'Failed to delete');
    }
  };

  useEffect(() => {
    let isMounted = true;
    if (!bug) return () => undefined;
    const urls: string[] = [];

    if (bug.attachments.screenshotId) {
      fetchAttachmentBlobUrl(String(bug.attachments.screenshotId))
        .then(url => {
          if (isMounted) {
            urls.push(url);
            setScreenshotUrl(url);
          }
        })
        .catch(() => {
          /* non-fatal */
        });
    }
    if (bug.attachments.recordingId) {
      fetchAttachmentBlobUrl(String(bug.attachments.recordingId))
        .then(url => {
          if (isMounted) {
            urls.push(url);
            setRecordingUrl(url);
          }
        })
        .catch(() => {
          /* non-fatal */
        });
    }

    return () => {
      isMounted = false;
      urls.forEach(u => {
        URL.revokeObjectURL(u);
      });
    };
  }, [bug]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-muted-foreground gap-4">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span className="text-sm font-medium">Loading bug details…</span>
      </div>
    );
  }

  if (error || !bug) {
    return (
      <div className="flex items-center gap-2 p-4 bg-destructive/10 text-destructive border border-destructive/20 rounded-lg text-sm mb-6">
        <AlertCircle size={16} />
        {error || 'Bug not found'}
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12 w-full text-left">
      <ToastContainer toasts={toasts} />

      {showDelete && (
        <ConfirmModal
          title="Delete Bug Report"
          message={`Are you sure you want to delete ${bug.bugId}? This will also delete all associated screenshots and recordings. This action cannot be undone.`}
          confirmLabel="Delete"
          destructive
          onConfirm={() => void handleDelete()}
          onCancel={() => {
            setShowDelete(false);
          }}
        />
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <Link
            to="/bugs"
            className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors hover:bg-secondary hover:text-foreground h-9 w-9 text-muted-foreground self-start sm:self-auto"
          >
            <ArrowLeft size={18} />
            <span className="sr-only">Back to all bugs</span>
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">{bug.bugId}</h2>
              <span className="bg-secondary px-2 py-1 rounded-md text-sm font-medium">
                {bug.projectName ?? 'Unknown'}
              </span>
              <span
                className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold border uppercase tracking-wider ${statusBadgeStyles(bug.status)}`}
              >
                {bug.status.replace(/[_-]/g, ' ')}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* ── Left Column: Main content ──────────────────────────── */}
        <div className="lg:col-span-2 space-y-6">
          {/* Editable Title & Description */}
          <div className="rounded-xl border border-border bg-card text-card-foreground shadow-sm p-6 space-y-4">
            <div className="space-y-2">
              <label
                htmlFor="bug-title"
                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
              >
                Title
              </label>
              <input
                id="bug-title"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 font-medium"
                value={title}
                onChange={e => {
                  setTitle(e.target.value);
                }}
                disabled={!bug.permissions?.canEdit}
              />
            </div>
            <div className="space-y-2">
              <label
                htmlFor="bug-description"
                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
              >
                Description
              </label>
              <textarea
                id="bug-description"
                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 resize-y"
                rows={4}
                value={description}
                onChange={e => {
                  setDescription(e.target.value);
                }}
                disabled={!bug.permissions?.canEdit}
              />
            </div>
          </div>

          {/* Reproduction Steps */}
          {bug.reproductionSteps.length > 0 && (
            <div className="rounded-xl border border-border bg-card text-card-foreground shadow-sm overflow-hidden">
              <div className="flex flex-col space-y-1.5 p-6 pb-4 border-b border-border bg-secondary/20">
                <h3 className="text-sm font-semibold leading-none tracking-tight flex items-center gap-2">
                  <ListOrdered size={16} className="text-muted-foreground" />
                  Reproduction Steps
                </h3>
              </div>
              <div className="p-6">
                <ol className="list-decimal list-inside space-y-3 text-sm text-foreground">
                  {bug.reproductionSteps.map((step, i) => (
                    <li key={i} className="pl-2 marker:text-muted-foreground leading-relaxed">
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}

          {/* Console Logs */}
          {bug.context.consoleLogs.length > 0 && (
            <div className="rounded-xl border border-border bg-card text-card-foreground shadow-sm overflow-hidden flex flex-col">
              <div className="flex items-center justify-between p-6 pb-4 border-b border-border bg-secondary/20">
                <h3 className="text-sm font-semibold leading-none tracking-tight flex items-center gap-2">
                  <Terminal size={16} className="text-muted-foreground" />
                  Console Output
                </h3>
                <span className="text-xs font-medium text-muted-foreground px-2.5 py-1 bg-secondary rounded-full border border-border/50">
                  {bug.context.consoleLogs.length} entries
                </span>
              </div>
              <div className="p-4 bg-background font-mono text-xs overflow-auto max-h-[400px]">
                <div className="space-y-1">
                  {bug.context.consoleLogs.map((log, i) => (
                    <div
                      key={i}
                      className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4 py-1.5 border-b border-border/40 last:border-0 hover:bg-secondary/30 rounded px-2 transition-colors"
                    >
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase w-fit sm:min-w-[50px] text-center shrink-0 ${
                          log.level === 'error'
                            ? 'bg-red-500/20 text-red-600'
                            : log.level === 'warn'
                              ? 'bg-yellow-500/20 text-yellow-600'
                              : 'bg-blue-500/20 text-blue-600'
                        }`}
                      >
                        {log.level}
                      </span>
                      <span
                        className={`flex-1 break-all ${log.level === 'error' ? 'text-red-600 dark:text-red-400 font-medium' : log.level === 'warn' ? 'text-yellow-600 dark:text-yellow-400' : 'text-foreground/80'}`}
                      >
                        {log.message}
                      </span>
                      <span className="text-[10px] text-muted-foreground whitespace-nowrap opacity-60 sm:shrink-0 text-right">
                        {new Date(log.timestamp).toLocaleTimeString([], {
                          hour12: false,
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Media */}
          {(screenshotUrl ?? recordingUrl) && (
            <div className="rounded-xl border border-border bg-card text-card-foreground shadow-sm overflow-hidden">
              <div className="p-6 pb-4 border-b border-border bg-secondary/20">
                <h3 className="text-sm font-semibold leading-none tracking-tight">Attachments</h3>
              </div>
              <div className="divide-y divide-border">
                {screenshotUrl && (
                  <div className="p-6 space-y-4">
                    <h4 className="text-sm font-semibold flex items-center gap-2 text-foreground">
                      <Image size={16} className="text-muted-foreground" />
                      Screenshot
                    </h4>
                    <div className="rounded-lg overflow-hidden border border-border bg-muted/30 flex items-center justify-center relative group">
                      <img
                        src={screenshotUrl}
                        alt={`Screenshot for ${bug.bugId}`}
                        className="max-h-[500px] w-auto h-auto object-contain"
                        loading="lazy"
                      />
                    </div>
                  </div>
                )}
                {recordingUrl && (
                  <div className="p-6 space-y-4">
                    <h4 className="text-sm font-semibold flex items-center gap-2 text-foreground">
                      <Video size={16} className="text-muted-foreground" />
                      Recording
                    </h4>
                    <div className="rounded-lg overflow-hidden border border-border bg-black shadow-inner flex items-center justify-center">
                      <video src={recordingUrl} controls preload="metadata" className="max-h-[500px] w-auto h-auto" />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ── Right Column: Sidebar ──────────────────────────────── */}
        <div className="lg:col-span-1 space-y-6">
          {/* Status */}
          <div className="rounded-xl border border-border bg-card text-card-foreground shadow-sm p-6 space-y-4">
            <label
              htmlFor="bug-status"
              className="text-sm font-semibold text-foreground flex items-center justify-between"
            >
              Status updates
            </label>
            <select
              id="bug-status"
              className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 capitalize"
              value={status}
              onChange={e => {
                setStatus(e.target.value as BugStatus);
              }}
              disabled={isOffline || !bug.permissions?.canEdit}
              title={
                isOffline
                  ? 'Go online to change status'
                  : !bug.permissions?.canEdit
                    ? 'You do not have permission to edit this bug'
                    : undefined
              }
            >
              {STATUS_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          {/* Assignees */}
          <div className="rounded-xl border border-border bg-card text-card-foreground shadow-sm p-6 space-y-4">
            <h3 className="text-sm font-semibold leading-none tracking-tight flex items-center gap-2 text-foreground">
              <Users size={16} className="text-muted-foreground" />
              Assignees
            </h3>
            {assignees.length === 0 ? (
              <p className="text-sm text-muted-foreground italic">No assignees</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {assignees.map(a => {
                  const m = projectMembers?.find(mem => mem.userId === a);
                  return (
                    <span key={a} className="inline-flex items-center px-2 py-1 rounded bg-secondary text-xs">
                      {m ? (m.name ?? m.email) : a}
                    </span>
                  );
                })}
              </div>
            )}

            {bug.permissions?.canEdit && projectMembers && projectMembers.length > 0 && (
              <div className="pt-2">
                <select
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                  onChange={e => {
                    if (e.target.value && !assignees.includes(e.target.value)) {
                      setAssignees([...assignees, e.target.value]);
                    }
                  }}
                  value=""
                >
                  <option value="">Add Assignee...</option>
                  {projectMembers
                    .filter(m => !assignees.includes(m.userId))
                    .map(m => (
                      <option key={m.userId} value={m.userId}>
                        {m.name ?? m.email}
                      </option>
                    ))}
                </select>
                {assignees.length > 0 && (
                  <button
                    className="text-xs text-destructive hover:underline mt-2 block"
                    onClick={() => {
                      setAssignees([]);
                    }}
                  >
                    Clear Assignees
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Page info */}
          <div className="rounded-xl border border-border bg-card text-card-foreground shadow-sm p-6 space-y-5">
            <h3 className="text-sm font-semibold leading-none tracking-tight flex items-center gap-2 text-foreground">
              <Globe size={16} className="text-muted-foreground" />
              Page Info
            </h3>
            <div className="space-y-4">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1 block">
                  URL
                </span>
                <p className="text-sm break-all">
                  {bug.location.href && isSafeUrl(bug.location.href) ? (
                    <a
                      href={bug.location.href}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary hover:underline font-medium"
                    >
                      {bug.location.href}
                    </a>
                  ) : (
                    <span className="text-muted-foreground">{bug.location.href || '—'}</span>
                  )}
                </p>
              </div>
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1 block">
                  Path
                </span>
                <p className="text-sm font-mono text-muted-foreground bg-secondary/50 px-2 py-1 rounded inline-block break-all border border-border/50">
                  {bug.location.pathname || '—'}
                </p>
              </div>
            </div>
          </div>

          {/* Environment */}
          <div className="rounded-xl border border-border bg-card text-card-foreground shadow-sm p-6 space-y-5">
            <h3 className="text-sm font-semibold leading-none tracking-tight flex items-center gap-2 text-foreground">
              <Monitor size={16} className="text-muted-foreground" />
              Environment
            </h3>
            <div className="space-y-4">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1 block">
                  User Agent
                </span>
                <p className="text-xs text-muted-foreground leading-relaxed wrap-break-word">
                  {bug.context.userAgent || '—'}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1 block">
                    Screen Size
                  </span>
                  <p className="text-xs font-mono tracking-tight bg-secondary/50 px-2 py-1 rounded inline-block border border-border/50">
                    {bug.context.screenSize.width > 0
                      ? `${String(bug.context.screenSize.width)} × ${String(bug.context.screenSize.height)}`
                      : '—'}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1 block">
                    Reported
                  </span>
                  <p className="text-xs text-foreground font-medium flex flex-col gap-0.5">
                    <span className="text-muted-foreground font-normal">
                      {bug.reporterName ?? String(bug.reporterId)}
                    </span>
                    <span>
                      {new Date(bug.createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </span>
                    <span className="text-muted-foreground leading-none">
                      {new Date(bug.createdAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="space-y-3">
            {bug.permissions?.canEdit && (
              <button
                id="save-bug-btn"
                className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 w-full shadow-sm"
                onClick={() => void handleSave()}
                disabled={!dirty || saving || isOffline}
                title={isOffline ? 'Go online to save changes' : undefined}
              >
                {saving ? <Loader2 size={16} className="mr-2 animate-spin" /> : <Save size={16} className="mr-2" />}
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
            )}

            {/* ── Export to GitHub ──────────────────────────────── */}
            <div className="rounded-xl border border-border bg-card text-card-foreground shadow-sm p-4 space-y-3">
              <h3 className="text-sm font-semibold leading-none tracking-tight flex items-center gap-2 text-foreground">
                <Github size={16} className="text-muted-foreground" />
                Export to GitHub
              </h3>

              {isFetchingRepos ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 size={14} className="animate-spin" /> Checking GitHub…
                </div>
              ) : githubLinked ? (
                <div className="space-y-3">
                  <select
                    id="github-repo-select"
                    className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    value={selectedRepo}
                    onChange={e => {
                      setSelectedRepo(e.target.value);
                    }}
                  >
                    {githubRepos.map(r => (
                      <option key={r.id} value={r.full_name}>
                        {r.full_name}
                      </option>
                    ))}
                  </select>
                  <button
                    id="create-github-issue-btn"
                    className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 w-full shadow-sm"
                    onClick={() => {
                      setShowIssuePreview(true);
                    }}
                    disabled={!selectedRepo || isOffline}
                    title={isOffline ? 'Go online to create issues' : undefined}
                  >
                    <ExternalLink size={16} className="mr-2" />
                    Create GitHub Issue
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    Link your GitHub account in Settings to create issues.
                  </p>
                  <Link
                    to="/settings"
                    className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 bg-secondary text-secondary-foreground hover:bg-secondary/80 h-9 px-4 py-2"
                  >
                    <Github size={14} className="mr-2" />
                    Go to Settings
                  </Link>
                </div>
              )}
            </div>

            {/* GitHub Issue Preview Modal */}
            {showIssuePreview && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                <div className="bg-card border border-border rounded-xl shadow-xl w-full max-w-2xl mx-4 max-h-[80vh] flex flex-col">
                  <div className="flex items-center justify-between p-5 border-b border-border">
                    <h3 className="text-lg font-semibold flex items-center gap-2">
                      <Github size={18} />
                      Issue Preview
                    </h3>
                    <span className="text-xs text-muted-foreground bg-secondary px-2 py-1 rounded-md">
                      {selectedRepo}
                    </span>
                  </div>
                  <div className="p-5 overflow-y-auto flex-1">
                    <div className="mb-3">
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Title</span>
                      <p className="text-sm font-semibold text-foreground mt-1">[{bug.bugId}] {bug.title}</p>
                    </div>
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Body</span>
                      <pre className="mt-2 p-4 rounded-lg bg-secondary/30 border border-border text-xs text-foreground/80 whitespace-pre-wrap font-mono overflow-x-auto leading-relaxed">
                        {buildPreviewBody()}
                      </pre>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-3 p-5 border-t border-border">
                    <button
                      className="inline-flex items-center justify-center rounded-md text-sm font-medium bg-secondary hover:bg-secondary/80 h-10 px-4 py-2"
                      onClick={() => {
                        setShowIssuePreview(false);
                      }}
                      disabled={isCreatingIssue}
                    >
                      Cancel
                    </button>
                    <button
                      id="confirm-create-issue-btn"
                      className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 shadow-sm"
                      onClick={() => void handleCreateIssue()}
                      disabled={isCreatingIssue}
                    >
                      {isCreatingIssue ? (
                        <>
                          <Loader2 size={16} className="mr-2 animate-spin" /> Creating…
                        </>
                      ) : (
                        <>
                          <ExternalLink size={16} className="mr-2" /> Confirm & Create
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {bug.permissions?.canDelete && projectsList.length > 0 && (
              <div className="rounded-xl border border-border bg-card text-card-foreground shadow-sm p-4 space-y-3">
                <label className="text-sm font-semibold text-foreground">Move Bug</label>
                <div className="flex gap-2">
                  <select
                    className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    value={selectedTargetProject}
                    onChange={e => {
                      setSelectedTargetProject(e.target.value);
                    }}
                  >
                    <option value="">Select Project</option>
                    {projectsList
                      .filter(p => p._id !== bug.projectId)
                      .map(p => (
                        <option key={p._id} value={p._id}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                  <button
                    className="inline-flex items-center justify-center rounded-md text-sm font-medium bg-secondary hover:bg-secondary/80 h-10 px-4 py-2 disabled:opacity-50"
                    onClick={() => void handleMove()}
                    disabled={!selectedTargetProject || moving}
                  >
                    {moving ? <Loader2 size={16} className="animate-spin" /> : 'Move'}
                  </button>
                </div>
              </div>
            )}

            {bug.permissions?.canDelete && (
              <button
                id="delete-bug-btn"
                className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive hover:text-destructive-foreground h-10 px-4 py-2 w-full"
                onClick={() => {
                  setShowDelete(true);
                }}
                disabled={isOffline}
                title={isOffline ? 'Go online to delete bugs' : undefined}
              >
                <Trash2 size={16} className="mr-2" />
                Delete Bug
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

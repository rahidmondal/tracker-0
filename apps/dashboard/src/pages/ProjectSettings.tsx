import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Globe, Loader2, Plus, Shield, Trash2, Users, AlertTriangle } from 'lucide-react';
import {
  ApiError,
  fetchProjectDetails,
  inviteMember,
  ProjectDetailed,
  removeMember,
  updateDomains,
  deleteProject,
} from '../lib/api';
import { ConfirmModal, DangerInputModal } from '../components/Modal';

// ─── Toast ────────────────────────────────────────────────────────
interface Toast {
  id: number;
  type: 'success' | 'error';
  message: string;
}
let toastIdPs = 0;
function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const add = (type: 'success' | 'error', message: string) => {
    const id = ++toastIdPs;
    setToasts(prev => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3500);
  };
  return { toasts, add };
}

function ToastContainer({ toasts }: { toasts: Toast[] }) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map(t => (
        <div
          key={t.id}
          className={`px-4 py-3 rounded-md shadow-lg border text-sm font-medium flex items-center gap-2 pointer-events-auto ${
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

// ─── Modal state ──────────────────────────────────────────────────
type ModalState =
  | { type: 'remove-domain'; domain: string }
  | { type: 'remove-member'; memberId: string; memberName: string }
  | { type: 'delete-project' }
  | null;

export function ProjectSettings() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const [project, setProject] = useState<ProjectDetailed | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { toasts, add: addToast } = useToasts();

  const [newDomain, setNewDomain] = useState('');
  const [savingDomain, setSavingDomain] = useState(false);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'editor' | 'viewer'>('viewer');
  const [inviting, setInviting] = useState(false);
  const [inviteMessage, setInviteMessage] = useState('');

  const [modalState, setModalState] = useState<ModalState>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [savingRoles, setSavingRoles] = useState<Set<string>>(new Set());

  const closeModal = () => {
    setModalState(null);
  };

  const handleChangeRole = async (memberId: string, memberEmail: string, newRole: 'editor' | 'viewer') => {
    if (!projectId) return;
    setSavingRoles(prev => new Set([...prev, memberId]));
    try {
      await inviteMember(projectId, { email: memberEmail, role: newRole });
      addToast('success', 'Role updated.');
      loadProject();
    } catch (err) {
      addToast('error', err instanceof ApiError ? err.message : 'Error updating role');
    } finally {
      setSavingRoles(prev => {
        const next = new Set(prev);
        next.delete(memberId);
        return next;
      });
    }
  };

  const loadProject = () => {
    if (!projectId) return;
    setLoading(true);
    fetchProjectDetails(projectId)
      .then(setProject)
      .catch((err: unknown) => {
        setError(err instanceof ApiError ? err.message : 'Failed to load project');
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    loadProject();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const handleAddDomain = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (!newDomain.trim() || !project || !projectId) return;
    setSavingDomain(true);
    try {
      const updatedDomains = [...project.authorizedDomains, newDomain.trim()];
      await updateDomains(projectId, updatedDomains);
      setProject({ ...project, authorizedDomains: updatedDomains });
      setNewDomain('');
      addToast('success', 'Domain added.');
    } catch (err) {
      addToast('error', err instanceof ApiError ? err.message : 'Error adding domain');
    } finally {
      setSavingDomain(false);
    }
  };

  const confirmRemoveDomain = async () => {
    if (modalState?.type !== 'remove-domain' || !project || !projectId) return;
    setModalLoading(true);
    try {
      const updatedDomains = project.authorizedDomains.filter(d => d !== modalState.domain);
      await updateDomains(projectId, updatedDomains);
      setProject({ ...project, authorizedDomains: updatedDomains });
      addToast('success', 'Domain removed.');
    } catch (err) {
      addToast('error', err instanceof ApiError ? err.message : 'Error removing domain');
    } finally {
      setModalLoading(false);
      closeModal();
    }
  };

  const handleInviteMember = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || !projectId) return;
    setInviting(true);
    setInviteMessage('');
    try {
      const res = await inviteMember(projectId, { email: inviteEmail, role: inviteRole });
      setInviteMessage(
        res.template ? 'User not found. Give them this message: ' + res.template : 'Member updated successfully!',
      );
      setInviteEmail('');
      loadProject();
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setInviteMessage('User not found. They must sign up first.');
      } else {
        addToast('error', err instanceof ApiError ? err.message : 'Error inviting member');
      }
    } finally {
      setInviting(false);
    }
  };

  const confirmRemoveMember = async () => {
    if (modalState?.type !== 'remove-member' || !projectId) return;
    setModalLoading(true);
    try {
      await removeMember(projectId, modalState.memberId);
      addToast('success', `${modalState.memberName} removed from project.`);
      loadProject();
    } catch (err) {
      addToast('error', err instanceof ApiError ? err.message : 'Error removing member');
    } finally {
      setModalLoading(false);
      closeModal();
    }
  };

  const confirmDeleteProject = async () => {
    if (!projectId) return;
    setModalLoading(true);
    try {
      await deleteProject(projectId);
      closeModal();
      void navigate('/projects');
    } catch (err) {
      addToast('error', err instanceof ApiError ? err.message : 'Error deleting project');
      setModalLoading(false);
      closeModal();
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    );
  }

  if (error || !project) {
    return <div className="p-4 bg-destructive/10 text-destructive rounded-lg">{error || 'Project not found'}</div>;
  }

  const isOwner = project.role === 'owner';

  return (
    <div className="space-y-8 pb-12 w-full text-left max-w-4xl mx-auto">
      <ToastContainer toasts={toasts} />

      {/* ── Modals ─────────────────────────────────────────── */}
      {modalState?.type === 'remove-domain' && (
        <ConfirmModal
          title="Remove Domain"
          message={`Remove "${modalState.domain}" from authorized domains? The extension will stop routing bugs from this origin.`}
          confirmLabel="Remove"
          destructive
          loading={modalLoading}
          onConfirm={() => void confirmRemoveDomain()}
          onCancel={closeModal}
        />
      )}
      {modalState?.type === 'remove-member' && (
        <ConfirmModal
          title="Remove Member"
          message={`Remove ${modalState.memberName} from this project? They will lose access immediately.`}
          confirmLabel="Remove Member"
          destructive
          loading={modalLoading}
          onConfirm={() => void confirmRemoveMember()}
          onCancel={closeModal}
        />
      )}
      {modalState?.type === 'delete-project' && (
        <DangerInputModal
          title="Delete Project"
          message={`This action permanently deletes "${project.name}" and all its memberships. The project must have zero bugs. This cannot be undone.`}
          confirmMatch={project.name}
          confirmLabel="Delete Project"
          loading={modalLoading}
          onConfirm={() => void confirmDeleteProject()}
          onCancel={closeModal}
        />
      )}

      <div className="flex items-center gap-4 border-b border-border pb-4">
        <Link
          to="/projects"
          className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors hover:bg-secondary hover:text-foreground h-9 w-9 text-muted-foreground"
        >
          <ArrowLeft size={18} />
        </Link>
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">{project.name} Settings</h2>
          <p className="text-sm text-muted-foreground mt-1">Manage domains and access control for this workspace.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Domains List */}
        <div className="rounded-xl border border-border bg-card text-card-foreground shadow-sm overflow-hidden flex flex-col">
          <div className="p-6 border-b border-border bg-secondary/10 flex flex-col gap-1">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <Globe size={18} className="text-muted-foreground" /> Authorized Domains
            </h3>
            <p className="text-sm text-muted-foreground">
              Origins where the Tracker-0 extension will route bugs to this project automatically.
            </p>
          </div>

          <div className="p-6 space-y-4">
            <ul className="space-y-2">
              {project.authorizedDomains.map(domain => (
                <li
                  key={domain}
                  className="flex items-center justify-between p-3 border border-border rounded-md bg-background"
                >
                  <span className="text-sm font-mono text-foreground">{domain}</span>
                  {isOwner && (
                    <button
                      onClick={() => {
                        setModalState({ type: 'remove-domain', domain });
                      }}
                      className="text-destructive hover:bg-destructive/10 p-1.5 rounded-md transition-colors"
                      title="Remove domain"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </li>
              ))}
              {project.authorizedDomains.length === 0 && (
                <li className="text-sm text-muted-foreground italic text-center py-4 border border-dashed border-border rounded-md">
                  No domains added.
                </li>
              )}
            </ul>

            {isOwner && (
              <form onSubmit={handleAddDomain} className="flex gap-2 pt-2 border-t border-border">
                <input
                  type="text"
                  placeholder="e.g. https://example.com"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  value={newDomain}
                  onChange={e => {
                    setNewDomain(e.target.value);
                  }}
                  disabled={savingDomain}
                />
                <button
                  type="submit"
                  disabled={!newDomain.trim() || savingDomain}
                  className="inline-flex items-center justify-center rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 disabled:opacity-50"
                >
                  {savingDomain ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} className="mr-2" />}
                  Add
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Member Management */}
        <div className="rounded-xl border border-border bg-card text-card-foreground shadow-sm overflow-hidden flex flex-col">
          <div className="p-6 border-b border-border bg-secondary/10 flex flex-col gap-1">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <Users size={18} className="text-muted-foreground" /> Project Members
            </h3>
            <p className="text-sm text-muted-foreground">
              Add users to allow them to capture and manage bugs in this workspace.
            </p>
          </div>

          <div className="p-6 space-y-6">
            <div className="space-y-3">
              {(project.members ?? []).map(member => (
                <div
                  key={member.userId}
                  className="flex items-center justify-between p-3 border border-border rounded-md bg-background"
                >
                  <div className="flex flex-col">
                    <span className="text-sm font-medium text-foreground">{member.name ?? member.email}</span>
                    {member.name && <span className="text-xs text-muted-foreground">{member.email}</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    {isOwner && member.role !== 'owner' ? (
                      <div className="relative flex items-center gap-1">
                        {savingRoles.has(member.userId) ? (
                          <Loader2 size={14} className="animate-spin text-muted-foreground" />
                        ) : null}
                        <select
                          value={member.role}
                          onChange={e => {
                            void handleChangeRole(
                              member.userId,
                              member.email,
                              e.target.value as 'editor' | 'viewer',
                            );
                          }}
                          disabled={savingRoles.has(member.userId)}
                          className="h-8 rounded-md border border-input bg-background px-2 py-1 text-xs font-semibold ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 cursor-pointer"
                          title="Change member role"
                          aria-label={`Role for ${member.name ?? member.email}`}
                        >
                          <option value="editor">Editor</option>
                          <option value="viewer">Viewer</option>
                        </select>
                      </div>
                    ) : (
                      <span
                        className={`text-xs font-semibold px-2 py-1 rounded-md uppercase tracking-wider flex items-center gap-1 ${member.role === 'owner' ? 'bg-purple-500/10 text-purple-600' : member.role === 'editor' ? 'bg-blue-500/10 text-blue-600' : 'bg-secondary text-muted-foreground'}`}
                      >
                        {member.role === 'owner' && <Shield size={12} />}
                        {member.role}
                      </span>
                    )}
                    {isOwner && member.role !== 'owner' && (
                      <button
                        onClick={() => {
                          setModalState({
                            type: 'remove-member',
                            memberId: member.userId,
                            memberName: member.name ?? member.email,
                          });
                        }}
                        className="text-destructive hover:bg-destructive/10 p-1.5 rounded-md transition-colors"
                        title="Remove member"
                        disabled={savingRoles.has(member.userId)}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {isOwner && (
              <form onSubmit={handleInviteMember} className="space-y-3 pt-4 border-t border-border">
                <h4 className="text-sm font-semibold">Invite User</h4>
                {inviteMessage && (
                  <div
                    className={`p-3 text-sm rounded-md border ${inviteMessage.includes('successfully') ? 'bg-green-500/10 text-green-600 border-green-500/20' : 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20 whitespace-pre-wrap'}`}
                  >
                    {inviteMessage}
                  </div>
                )}
                <div className="flex gap-2">
                  <input
                    type="email"
                    placeholder="User's email address"
                    required
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    value={inviteEmail}
                    onChange={e => {
                      setInviteEmail(e.target.value);
                    }}
                    disabled={inviting}
                  />
                  <select
                    className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background disabled:opacity-50"
                    value={inviteRole}
                    onChange={e => {
                      setInviteRole(e.target.value as 'editor' | 'viewer');
                    }}
                    disabled={inviting}
                  >
                    <option value="editor">Editor</option>
                    <option value="viewer">Viewer</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={!inviteEmail.trim() || inviting}
                  className="inline-flex w-full items-center justify-center rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 disabled:opacity-50"
                >
                  {inviting ? <Loader2 size={16} className="animate-spin" /> : 'Add Member'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {isOwner && (
        <div className="rounded-xl border border-destructive/20 bg-destructive/5 text-destructive shadow-sm overflow-hidden flex flex-col mt-8">
          <div className="p-6 border-b border-destructive/10 flex flex-col gap-1">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <AlertTriangle size={18} /> Danger Zone
            </h3>
            <p className="text-sm opacity-90">Irreversible, destructive actions for this workspace.</p>
          </div>
          <div className="p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <p className="font-medium">Delete Project</p>
              <p className="text-sm opacity-80 mt-1 max-w-sm">
                Permanently delete this project and all its memberships. You can only delete a project if it has no
                active or archived bugs.
              </p>
            </div>
            <button
              onClick={() => {
                setModalState({ type: 'delete-project' });
              }}
              className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-destructive text-destructive-foreground hover:bg-destructive/90 h-10 px-4 py-2 shrink-0 border border-destructive"
              id="delete-project-btn"
            >
              Delete Project
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

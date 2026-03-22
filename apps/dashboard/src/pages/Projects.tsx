import { motion } from 'framer-motion';
import { FolderGit2, Loader2, Plus, Settings, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { createProject, fetchProjects, ProjectDetailed } from '../lib/api';

export function Projects() {
  const [projects, setProjects] = useState<ProjectDetailed[]>([]);
  const [loading, setLoading] = useState(true);

  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [createStatus, setCreateStatus] = useState<'idle' | 'loading' | 'error'>('idle');

  useEffect(() => {
    fetchProjects()
      .then(setProjects)
      .catch(console.error)
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const handleCreateProject = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;
    setCreateStatus('loading');
    try {
      const proj = await createProject({ name: newProjectName.trim() });
      setProjects(prev => [proj, ...prev]);
      setNewProjectName('');
      setIsCreatingProject(false);
      setCreateStatus('idle');
    } catch (err) {
      console.error('Failed to create project', err);
      setCreateStatus('error');
    }
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.08 } },
  };
  const itemVariants = { hidden: { y: 16, opacity: 0 }, visible: { y: 0, opacity: 1 } };

  return (
    <motion.div initial="hidden" animate="visible" variants={containerVariants} className="space-y-8 pb-12">
      {/* Page header */}
      <motion.div variants={itemVariants} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-3">
            <FolderGit2 size={28} className="text-muted-foreground" />
            Projects
          </h2>
          <p className="text-muted-foreground mt-1">
            Workspaces you have access to. Each project has its own domains, members, and bug inbox.
          </p>
        </div>
        <button
          onClick={() => {
            setIsCreatingProject(true);
          }}
          className="inline-flex items-center gap-2 justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-9 px-4 py-2 shrink-0"
          disabled={isCreatingProject}
          id="new-project-btn"
        >
          <Plus size={16} />
          New Project
        </button>
      </motion.div>

      {/* Create Project Form */}
      {isCreatingProject && (
        <motion.form
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-5 border border-border rounded-xl bg-secondary/20 flex flex-col sm:flex-row gap-3 items-start sm:items-center"
          onSubmit={handleCreateProject}
        >
          <div className="flex-1 w-full">
            <input
              type="text"
              autoFocus
              placeholder="Project name…"
              value={newProjectName}
              onChange={e => {
                setNewProjectName(e.target.value);
              }}
              disabled={createStatus === 'loading'}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              id="new-project-name-input"
            />
            {createStatus === 'error' && (
              <p className="text-xs text-destructive mt-1">Failed to create project. Please try again.</p>
            )}
          </div>
          <div className="flex gap-2 w-full sm:w-auto">
            <button
              type="submit"
              disabled={!newProjectName.trim() || createStatus === 'loading'}
              className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 w-full sm:w-auto"
              id="create-project-submit-btn"
            >
              {createStatus === 'loading' ? <Loader2 size={16} className="animate-spin mr-2" /> : null}
              Create
            </button>
            <button
              type="button"
              onClick={() => {
                setIsCreatingProject(false);
                setCreateStatus('idle');
                setNewProjectName('');
              }}
              disabled={createStatus === 'loading'}
              className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2 w-full sm:w-auto"
            >
              <X size={16} className="mr-1" />
              Cancel
            </button>
          </div>
        </motion.form>
      )}

      {/* Project list */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-28 bg-secondary/20 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <motion.div
          variants={itemVariants}
          className="h-52 flex flex-col items-center justify-center text-center gap-3 text-muted-foreground border border-dashed border-border rounded-2xl"
        >
          <FolderGit2 size={32} className="opacity-20" />
          <div>
            <p className="text-sm font-medium">No projects yet</p>
            <p className="text-xs mt-1">Create your first project to start routing bugs.</p>
          </div>
        </motion.div>
      ) : (
        <motion.div variants={containerVariants} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map(proj => (
            <motion.div
              key={proj._id}
              variants={itemVariants}
              className="group border border-border rounded-xl p-5 flex flex-col bg-card hover:shadow-md hover:border-primary/30 transition-all"
            >
              <div className="flex items-start justify-between mb-3 gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <FolderGit2 size={16} className="text-primary" />
                  </div>
                  <h3 className="font-bold text-foreground truncate text-sm" title={proj.name}>
                    {proj.name}
                  </h3>
                </div>
                <span
                  className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold tracking-wide uppercase ${
                    proj.role === 'owner'
                      ? 'bg-purple-500/10 text-purple-600'
                      : proj.role === 'editor'
                        ? 'bg-blue-500/10 text-blue-600'
                        : 'bg-secondary text-muted-foreground'
                  }`}
                >
                  {proj.role}
                </span>
              </div>

              <div className="text-xs text-muted-foreground space-y-1 mb-4 flex-1">
                <p>
                  <span className="font-medium text-foreground/70">{proj.authorizedDomains.length}</span> authorized
                  domain{proj.authorizedDomains.length !== 1 ? 's' : ''}
                </p>
                <p>
                  <span className="font-medium text-foreground/70">{proj.members?.length ?? 1}</span> member
                  {(proj.members?.length ?? 1) !== 1 ? 's' : ''}
                </p>
              </div>

              <div className="mt-auto border-t border-border pt-3">
                <Link
                  to={`/projects/${proj._id}/settings`}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors group-hover:text-primary"
                >
                  <Settings size={13} />
                  Manage Settings
                </Link>
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}
    </motion.div>
  );
}

import type { Bug as BugType } from '@tracker-0/shared';
import { motion } from 'framer-motion';
import { Bug, CheckCircle2, CircleDot, Clock, Loader2, ShieldCheck } from 'lucide-react';
import { DateTime } from 'luxon';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { createProject, fetchBugs, fetchProjects, ProjectDetailed } from '../lib/api';
import { FolderGit2, Settings } from 'lucide-react';

export function Home() {
  const [stats, setStats] = useState({
    total: 0,
    open: 0,
    inProgress: 0,
    resolved: 0,
    closed: 0,
  });
  const [recentBugs, setRecentBugs] = useState<BugType[]>([]);
  const [projects, setProjects] = useState<ProjectDetailed[]>([]);
  const [loading, setLoading] = useState(true);

  // Create Project State
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [createProjectStatus, setCreateProjectStatus] = useState<'idle' | 'loading' | 'error'>('idle');

  const handleCreateProject = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;
    setCreateProjectStatus('loading');
    try {
      const proj = await createProject({ name: newProjectName.trim() });
      setProjects(prev => [proj, ...prev]);
      setNewProjectName('');
      setIsCreatingProject(false);
      setCreateProjectStatus('idle');
    } catch (err: unknown) {
      console.error('Failed to create project', err);
      setCreateProjectStatus('error');
    }
  };

  useEffect(() => {
    Promise.all([fetchBugs(), fetchProjects()])
      .then(([bugs, projs]) => {
        const counts = bugs.reduce<Record<string, number | undefined>>((acc, bug) => {
          const status = bug.status.replace('_', '-');
          acc[status] = (acc[status] ?? 0) + 1;
          return acc;
        }, {});

        setStats({
          total: bugs.length,
          open: counts.open ?? 0,
          inProgress: counts['in-progress'] ?? 0,
          resolved: counts.resolved ?? 0,
          closed: counts.closed ?? 0,
        });

        // Get 5 most recent bugs
        const sorted = [...bugs].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setRecentBugs(sorted.slice(0, 5));
        setProjects(projs);
      })
      .catch(console.error)
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const getPercentage = (value: number) => {
    if (stats.total === 0) return 0;
    return (value / stats.total) * 100;
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
      },
    },
  };

  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    visible: { y: 0, opacity: 1 },
  };

  return (
    <motion.div initial="hidden" animate="visible" variants={containerVariants} className="space-y-10 pb-12">
      <div className="flex flex-col gap-2">
        <h2 className="text-3xl font-bold tracking-tight text-foreground">Workspace Overview</h2>
        <p className="text-muted-foreground">Detailed metrics and bug tracking status for your active projects.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Total', value: stats.total, color: 'text-primary', bg: 'bg-primary/10', icon: <Bug size={20} /> },
          {
            label: 'Open',
            value: stats.open,
            color: 'text-yellow-600',
            bg: 'bg-yellow-500/10',
            icon: <CircleDot size={20} />,
          },
          {
            label: 'In Progress',
            value: stats.inProgress,
            color: 'text-blue-600',
            bg: 'bg-blue-500/10',
            icon: <Clock size={20} />,
          },
          {
            label: 'Resolved',
            value: stats.resolved,
            color: 'text-green-600',
            bg: 'bg-green-500/10',
            icon: <CheckCircle2 size={20} />,
          },
          {
            label: 'Closed',
            value: stats.closed,
            color: 'text-purple-600',
            bg: 'bg-purple-500/10',
            icon: <ShieldCheck size={20} />,
          },
        ].map(item => (
          <motion.div
            key={item.label}
            variants={itemVariants}
            className="bg-card border border-border p-4 rounded-xl shadow-sm hover:shadow-md transition-all group overflow-hidden relative"
          >
            <div
              className={`absolute top-0 right-0 w-16 h-16 ${item.bg} opacity-20 rounded-full -mr-6 -mt-6 transition-transform group-hover:scale-110`}
            />
            <div className="flex flex-col gap-1 relative">
              <div className={`p-2 w-fit rounded-lg ${item.bg} ${item.color} mb-1`}>{item.icon}</div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{item.label}</p>
              <h3 className="text-xl font-bold">
                {loading ? <Loader2 className="animate-spin" size={16} /> : item.value}
              </h3>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Distribution Chart */}
        <motion.div
          variants={itemVariants}
          className="lg:col-span-2 bg-card border border-border rounded-2xl shadow-sm p-6 lg:p-8"
        >
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-lg font-bold">Status Distribution</h3>
              <p className="text-sm text-muted-foreground">
                Visual breakdown of all reported bugs by their current state.
              </p>
            </div>
          </div>

          {loading ? (
            <div className="h-48 flex items-center justify-center">
              <Loader2 className="animate-spin text-primary" size={32} />
            </div>
          ) : stats.total === 0 ? (
            <div className="h-48 flex items-center justify-center text-muted-foreground italic border border-dashed border-border rounded-xl">
              No data to display yet.
            </div>
          ) : (
            <div className="space-y-8">
              <div className="h-6 w-full flex rounded-full overflow-hidden bg-secondary shadow-inner">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${getPercentage(stats.open).toFixed(2)}%` }}
                  transition={{ duration: 1, ease: 'easeOut' }}
                  className="h-full bg-yellow-500 relative group"
                >
                  <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                </motion.div>
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${getPercentage(stats.inProgress).toFixed(2)}%` }}
                  transition={{ duration: 1, ease: 'easeOut', delay: 0.1 }}
                  className="h-full bg-blue-500 relative group border-l border-white/10"
                >
                  <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                </motion.div>
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${getPercentage(stats.resolved).toFixed(2)}%` }}
                  transition={{ duration: 1, ease: 'easeOut', delay: 0.2 }}
                  className="h-full bg-green-500 relative group border-l border-white/10"
                >
                  <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                </motion.div>
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${getPercentage(stats.closed).toFixed(2)}%` }}
                  transition={{ duration: 1, ease: 'easeOut', delay: 0.3 }}
                  className="h-full bg-purple-500 relative group border-l border-white/10"
                >
                  <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                </motion.div>
              </div>

              <div className="grid grid-cols-2 gap-y-6 gap-x-12">
                {[
                  { label: 'Open', value: stats.open, color: 'bg-yellow-500', desc: 'Awaiting triaging' },
                  { label: 'In Progress', value: stats.inProgress, color: 'bg-blue-500', desc: 'Actively being fixed' },
                  { label: 'Resolved', value: stats.resolved, color: 'bg-green-500', desc: 'Fix verified by reporter' },
                  { label: 'Closed', value: stats.closed, color: 'bg-purple-500', desc: 'Finalized and archived' },
                ].map(item => (
                  <div key={item.label} className="flex items-center gap-4">
                    <div className={`w-3 h-3 rounded-full ${item.color} shadow-[0_0_8px_rgba(0,0,0,0.1)]`} />
                    <div className="flex flex-col">
                      <div className="flex items-baseline gap-2">
                        <span className="text-sm font-bold">{item.label}</span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {item.value} ({Math.round(getPercentage(item.value))}%)
                        </span>
                      </div>
                      <span className="text-[10px] text-muted-foreground">{item.desc}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </motion.div>

        {/* Recent Activity */}
        <motion.div variants={itemVariants} className="bg-card border border-border rounded-2xl shadow-sm p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold">Recent Activity</h3>
            <Link to="/bugs" className="text-xs text-primary hover:underline font-medium">
              View All
            </Link>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-16 bg-secondary/20 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : recentBugs.length === 0 ? (
            <div className="h-48 flex flex-col items-center justify-center text-center gap-2 text-muted-foreground border border-dashed border-border rounded-xl">
              <Clock size={24} className="opacity-20" />
              <p className="text-xs">No recent activity</p>
            </div>
          ) : (
            <div className="space-y-4">
              {recentBugs.map(bug => (
                <Link
                  key={bug.bugId}
                  to={`/bugs/${bug.bugId}`}
                  className="flex items-center gap-3 p-3 rounded-xl hover:bg-secondary/50 transition-colors border border-transparent hover:border-border group"
                >
                  <div
                    className={`shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-[10px] font-bold ${
                      bug.status === 'open'
                        ? 'bg-yellow-500/10 text-yellow-600'
                        : (bug.status as string) === 'in-progress' || (bug.status as string) === 'in_progress'
                          ? 'bg-blue-500/10 text-blue-600'
                          : bug.status === 'resolved'
                            ? 'bg-green-500/10 text-green-600'
                            : 'bg-purple-500/10 text-purple-600'
                    }`}
                  >
                    {bug.bugId.split('-')[1] || bug.bugId.slice(-3)}
                  </div>
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="text-sm font-semibold truncate group-hover:text-primary transition-colors">
                      {bug.title}
                    </span>
                    <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                      <span className="font-medium text-foreground/70">{bug.reporterName ?? 'Unknown'}</span>
                      <span>•</span>
                      <span>{DateTime.fromISO(bug.createdAt).toRelative()}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </motion.div>
      </div>

      {/* Projects Overview */}
      <motion.div
        variants={itemVariants}
        className="bg-card border border-border rounded-2xl shadow-sm p-6 lg:p-8 mt-8"
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 gap-4">
          <div className="flex flex-col">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <FolderGit2 size={18} className="text-muted-foreground" /> Your Projects
            </h3>
            <p className="text-sm text-muted-foreground mt-1">Workspaces you have access to.</p>
          </div>
          <button
            onClick={() => { setIsCreatingProject(true); }}
            className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-9 px-4 py-2 shrink-0"
            disabled={isCreatingProject}
          >
            + New Project
          </button>
        </div>

        {isCreatingProject && (
          <motion.form
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 p-4 border border-border rounded-xl bg-secondary/20 flex flex-col sm:flex-row gap-3 items-start sm:items-center"
            onSubmit={handleCreateProject}
          >
            <div className="flex-1 w-full">
              <input
                type="text"
                autoFocus
                placeholder="Project Name..."
                value={newProjectName}
                onChange={e => { setNewProjectName(e.target.value); }}
                disabled={createProjectStatus === 'loading'}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              />
              {createProjectStatus === 'error' && (
                <p className="text-xs text-destructive mt-1">Failed to create project. Please try again.</p>
              )}
            </div>
            <div className="flex gap-2 w-full sm:w-auto mt-2 sm:mt-0">
              <button
                type="submit"
                disabled={!newProjectName.trim() || createProjectStatus === 'loading'}
                className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 whitespace-nowrap w-full sm:w-auto"
              >
                {createProjectStatus === 'loading' ? <Loader2 size={16} className="animate-spin mr-2" /> : null}
                Create
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsCreatingProject(false);
                  setCreateProjectStatus('idle');
                  setNewProjectName('');
                }}
                disabled={createProjectStatus === 'loading'}
                className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2 w-full sm:w-auto"
              >
                Cancel
              </button>
            </div>
          </motion.form>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-24 bg-secondary/20 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="h-40 flex flex-col items-center justify-center text-center gap-2 text-muted-foreground border border-dashed border-border rounded-xl">
            <FolderGit2 size={24} className="opacity-20" />
            <p className="text-xs">No projects found. Create a project in the API to get started.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map(proj => (
              <div
                key={proj._id}
                className="border border-border rounded-xl p-5 flex flex-col hover:bg-secondary/10 transition-colors"
              >
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-bold text-foreground truncate mr-2" title={proj.name}>
                    {proj.name}
                  </h4>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold tracking-wide uppercase ${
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
                <div className="mt-auto flex items-center justify-end border-t border-border pt-3">
                  <Link
                    to={`/projects/${proj._id}/settings`}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <Settings size={14} /> Settings
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

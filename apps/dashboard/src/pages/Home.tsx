import type { Bug as BugType } from '@tracker-0/shared';
import { motion } from 'framer-motion';
import { ArrowRight, Bug, CheckCircle2, CircleDot, Clock, FolderGit2, Loader2, ShieldCheck } from 'lucide-react';
import { DateTime } from 'luxon';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchBugs, fetchProjects } from '../lib/api';

export function Home() {
  const [stats, setStats] = useState({
    total: 0,
    open: 0,
    inProgress: 0,
    resolved: 0,
    closed: 0,
  });
  const [recentBugs, setRecentBugs] = useState<BugType[]>([]);
  const [projectCount, setProjectCount] = useState(0);
  const [loading, setLoading] = useState(true);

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
        setProjectCount(projs.length);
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

      {/* Projects Summary */}
      <motion.div
        variants={itemVariants}
        className="bg-card border border-border rounded-2xl shadow-sm p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
      >
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0">
            <FolderGit2 size={20} />
          </div>
          <div>
            <h3 className="text-base font-bold">
              {loading ? <Loader2 className="animate-spin inline" size={14} /> : projectCount} Project
              {projectCount !== 1 ? 's' : ''}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">Manage domains, members, and settings</p>
          </div>
        </div>
        <Link
          to="/projects"
          className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:text-primary/80 transition-colors shrink-0"
          id="go-to-projects-link"
        >
          Manage Projects
          <ArrowRight size={16} />
        </Link>
      </motion.div>
    </motion.div>
  );
}

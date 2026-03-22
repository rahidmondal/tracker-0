import type { Bug } from '@tracker-0/shared';
import { AlertCircle, Bug as BugIcon, Filter, Inbox, Loader2, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError, fetchBugs } from '../lib/api';
import { useAuthStore } from '../store/auth';

// ─── Helpers ──────────────────────────────────────────────────────────────────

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
  if (status === 'closed') styles = 'bg-secondary text-muted-foreground border-border';

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold border uppercase tracking-wider ${styles}`}
    >
      {status.replace(/[_-]/g, ' ')}
    </span>
  );
}

// ─── Filter bar ──────────────────────────────────────────────────────────────

interface Filters {
  search: string;
  status: string;
  project: string;
}

const INITIAL_FILTERS: Filters = { search: '', status: '', project: '' };

function FilterBar({
  filters,
  projects,
  activeCount,
  onChange,
  onReset,
}: {
  filters: Filters;
  projects: string[];
  activeCount: number;
  onChange: (f: Partial<Filters>) => void;
  onReset: () => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row gap-2 w-full lg:w-auto">
      {/* Text search */}
      <div className="relative flex-1 sm:w-60">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <Search size={15} className="text-muted-foreground" />
        </div>
        <input
          type="text"
          className="flex h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          placeholder="Search title, ID…"
          value={filters.search}
          onChange={e => {
            onChange({ search: e.target.value });
          }}
          id="bug-search-input"
        />
        {filters.search && (
          <button
            className="absolute inset-y-0 right-2 flex items-center text-muted-foreground hover:text-foreground"
            onClick={() => {
              onChange({ search: '' });
            }}
            aria-label="Clear search"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Status filter */}
      <select
        className="h-9 rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-40"
        value={filters.status}
        onChange={e => {
          onChange({ status: e.target.value });
        }}
        id="bug-filter-status"
        aria-label="Filter by status"
      >
        <option value="">All Statuses</option>
        <option value="open">Open</option>
        <option value="in-progress">In Progress</option>
        <option value="resolved">Resolved</option>
        <option value="closed">Closed</option>
      </select>

      {/* Project filter */}
      <select
        className="h-9 rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-44"
        value={filters.project}
        onChange={e => {
          onChange({ project: e.target.value });
        }}
        id="bug-filter-project"
        aria-label="Filter by project"
      >
        <option value="">All Projects</option>
        {projects.map(p => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>

      {/* Reset */}
      {activeCount > 0 && (
        <button
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-input bg-background text-sm text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
          onClick={onReset}
          id="bug-filter-reset"
        >
          <Filter size={14} />
          Clear ({activeCount})
        </button>
      )}
    </div>
  );
}

// ─── BugList ─────────────────────────────────────────────────────────────────

export function BugList() {
  const navigate = useNavigate();
  const token = useAuthStore(state => state.token);
  const [bugs, setBugs] = useState<Bug[]>([]);
  const [filters, setFilters] = useState<Filters>(INITIAL_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const updateFilter = (partial: Partial<Filters>) => {
    setFilters(prev => ({ ...prev, ...partial }));
  };

  const resetFilters = () => {
    setFilters(INITIAL_FILTERS);
  };

  const activeFilterCount = useMemo(
    () => (filters.search ? 1 : 0) + (filters.status ? 1 : 0) + (filters.project ? 1 : 0),
    [filters],
  );

  // Derived: unique project names from loaded bugs
  const projectNames = useMemo(
    () => [...new Set(bugs.map(b => b.projectName ?? 'Unknown').filter(Boolean))].sort(),
    [bugs],
  );

  const filteredBugs = useMemo(() => {
    return bugs.filter(bug => {
      if (filters.status) {
        const normalised = bug.status.replace('_', '-');
        if (normalised !== filters.status) return false;
      }
      if (filters.project) {
        if ((bug.projectName ?? 'Unknown') !== filters.project) return false;
      }
      if (filters.search) {
        const q = filters.search.toLowerCase();
        const matches =
          bug.title.toLowerCase().includes(q) ||
          bug.bugId.toLowerCase().includes(q) ||
          (bug.projectName?.toLowerCase() ?? '').includes(q) ||
          (bug.reporterName?.toLowerCase() ?? '').includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [bugs, filters]);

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
    <div className="space-y-5">
      {/* Header + filters */}
      <div className="flex flex-col gap-4 pb-4 border-b border-border text-left">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground">Bug Reports</h2>
            <p className="text-sm text-muted-foreground mt-1">
              {filteredBugs.length} of {bugs.length} report{bugs.length === 1 ? '' : 's'}
              {activeFilterCount > 0 ? ' matching filters' : ''}
            </p>
          </div>
        </div>
        <FilterBar
          filters={filters}
          projects={projectNames}
          activeCount={activeFilterCount}
          onChange={updateFilter}
          onReset={resetFilters}
        />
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

      {!error && bugs.length > 0 && filteredBugs.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center border border-dashed border-border rounded-xl">
          <Filter size={24} className="text-muted-foreground opacity-30 mb-3" />
          <p className="text-sm font-medium text-foreground">No bugs match the current filters</p>
          <button
            className="mt-3 text-xs text-primary hover:underline"
            onClick={resetFilters}
          >
            Clear all filters
          </button>
        </div>
      )}

      {bugs.length > 0 && filteredBugs.length > 0 && (
        <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left whitespace-nowrap" id="bugs-table">
              <thead className="bg-secondary/50 text-muted-foreground uppercase text-xs font-semibold">
                <tr>
                  <th className="px-6 py-3 border-b border-border">ID</th>
                  <th className="px-6 py-3 border-b border-border">Title</th>
                  <th className="px-6 py-3 border-b border-border">Project</th>
                  <th className="px-6 py-3 border-b border-border">Status</th>
                  <th className="px-6 py-3 border-b border-border">Reporter</th>
                  <th className="px-6 py-3 border-b border-border text-right">Reported</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredBugs.map(bug => (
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
                        className="mr-2 text-muted-foreground opacity-50 group-hover:opacity-100 transition-opacity shrink-0"
                      />
                      <span className="truncate max-w-[300px]" title={bug.title}>
                        {bug.title}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-foreground text-sm font-medium">
                      <span className="bg-secondary px-2.5 py-1 rounded-md">{bug.projectName ?? 'Unknown'}</span>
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

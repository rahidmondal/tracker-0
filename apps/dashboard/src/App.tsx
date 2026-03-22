import {
  Bug,
  FolderGit2,
  Home as HomeIcon,
  LogOut,
  Menu,
  Moon,
  Settings as SettingsIcon,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, Route, Routes, useNavigate } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { PublicRoute } from './components/PublicRoute';
import { APP_VERSION } from './constants/version';
import { BugDetail } from './pages/BugDetail';
import { BugList } from './pages/BugList';
import { Home } from './pages/Home';
import { Landing } from './pages/Landing';
import { Login } from './pages/Login';
import { ProjectSettings } from './pages/ProjectSettings';
import { Projects } from './pages/Projects';
import { Register } from './pages/Register';
import { Settings } from './pages/Settings';
import { useAuthStore } from './store/auth';
import { initNetworkListeners, useNetworkStore } from './store/network';
import { useThemeStore } from './store/theme';

function DashboardLayout() {
  const navigate = useNavigate();
  const theme = useThemeStore(state => state.theme);
  const toggleTheme = useThemeStore(state => state.toggleTheme);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const clearAuth = useAuthStore(state => state.clearAuth);
  const user = useAuthStore(state => state.user);
  const isOffline = useNetworkStore(state => state.isOffline);

  const handleLogout = useCallback(() => {
    clearAuth();
    void navigate('/');
  }, [clearAuth, navigate]);

  return (
    <div className="flex h-screen w-full bg-background text-foreground overflow-hidden flex-col">
      {/* Offline Banner */}
      {isOffline && (
        <div className="flex items-center gap-2 px-4 py-2 bg-amber-500/10 border-b border-amber-500/30 text-amber-700 dark:text-amber-400 text-xs font-medium w-full shrink-0 z-50">
          <WifiOff size={13} className="shrink-0" />
          <span>You are offline — showing cached data. Go online to make changes.</span>
        </div>
      )}

      {/* ── Row: sidebar + main ──────────────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* ── Mobile Header ────────────────────────────────────────────── */}
        <div className="md:hidden flex items-center justify-between p-4 border-b border-border absolute top-0 w-full bg-background z-40">
          <div className="flex items-center gap-2">
            <img src="/icon.png" alt="Tracker-0 Logo" className="w-8 h-8 rounded" />
            <h1 className="font-bold text-lg">Tracker-0</h1>
          </div>
          <button
            onClick={() => {
              setIsSidebarOpen(!isSidebarOpen);
            }}
            className="p-2"
          >
            {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {/* ── Sidebar ──────────────────────────────────────────────────── */}
        <aside
          className={`fixed inset-y-0 left-0 z-30 flex flex-col w-64 border-r border-border bg-card transform transition-transform duration-200 ease-in-out md:relative md:translate-x-0 ${isSidebarOpen ? 'translate-x-0 pt-16' : '-translate-x-full pt-16'} md:pt-0`}
        >
          <Link
            to="/home"
            className="hidden md:flex p-6 items-center gap-3 border-b border-border hover:bg-secondary/20 transition-colors"
          >
            <img src="/icon.png" alt="Tracker-0 Logo" className="w-10 h-10 rounded-xl" />
            <div className="flex flex-col">
              <h1 className="font-bold text-xl leading-tight">Tracker-0</h1>
              <span className="text-[10px] text-muted-foreground font-semibold px-1.5 py-0.5 bg-secondary rounded-full w-fit">
                v{APP_VERSION}
              </span>
            </div>
          </Link>

          <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
            <NavLink
              to="/home"
              id="nav-home"
              onClick={() => {
                setIsSidebarOpen(false);
              }}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'}`
              }
            >
              <HomeIcon size={18} />
              Home
            </NavLink>

            <NavLink
              to="/bugs"
              id="nav-bugs"
              onClick={() => {
                setIsSidebarOpen(false);
              }}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'}`
              }
            >
              <Bug size={18} />
              Bug Reports
            </NavLink>

            <NavLink
              to="/projects"
              id="nav-projects"
              onClick={() => {
                setIsSidebarOpen(false);
              }}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'}`
              }
            >
              <FolderGit2 size={18} />
              Projects
            </NavLink>
          </nav>

          <div className="p-4 border-t border-border mt-auto flex flex-col gap-1">
            {user && (
              <div className="px-3 py-2 text-xs text-muted-foreground mb-2 truncate border-b border-border pb-3">
                Signed in as <span className="font-medium text-foreground">{user.name}</span>
              </div>
            )}

            <NavLink
              to="/settings"
              id="nav-settings"
              onClick={() => {
                setIsSidebarOpen(false);
              }}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'}`
              }
            >
              <SettingsIcon size={18} />
              Settings
            </NavLink>

            <button
              id="theme-toggle"
              className="flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors w-full text-left"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            >
              {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
              {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
            </button>

            <button
              id="logout-btn"
              className="flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors w-full text-left"
              onClick={handleLogout}
              aria-label="Log out"
            >
              <LogOut size={18} />
              Log Out
            </button>
          </div>
        </aside>

        {/* Mobile Overlay */}
        {isSidebarOpen && (
          <div
            className="fixed inset-0 bg-background/80 backdrop-blur-sm z-20 md:hidden"
            onClick={() => {
              setIsSidebarOpen(false);
            }}
          />
        )}

        {/* ── Main ─────────────────────────────────────────────────────── */}
        <main className="flex-1 flex flex-col overflow-y-auto w-full pt-16 md:pt-0 relative">
          {/* Background glow elements adopted from Landing */}
          <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-primary/10 blur-[100px] pointer-events-none z-0" />
          <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-blue-500/10 blur-[100px] pointer-events-none z-0" />

          <div className="flex-1 w-full p-4 md:p-8 max-w-7xl mx-auto z-10 relative">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

export const App = () => {
  const theme = useThemeStore(state => state.theme);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    initNetworkListeners();
  }, []);

  return (
    <Routes>
      <Route element={<PublicRoute />}>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          <Route path="/bugs" element={<BugList />} />
          <Route path="/bugs/:bugId" element={<BugDetail />} />
          <Route path="/home" element={<Home />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/projects/:projectId/settings" element={<ProjectSettings />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Route>
    </Routes>
  );
};

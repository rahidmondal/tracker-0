import { Bug, Home as HomeIcon, LogOut, Moon, Settings as SettingsIcon, Sun } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, Route, Routes, useNavigate } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { PublicRoute } from './components/PublicRoute';
import { BugDetail } from './pages/BugDetail';
import { BugList } from './pages/BugList';
import { Home } from './pages/Home';
import { Landing } from './pages/Landing';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Settings } from './pages/Settings';
import { useAuthStore } from './store/auth';

type Theme = 'light' | 'dark';

const THEME_KEY = 'tracker0-theme';

function getInitialTheme(): Theme {
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === 'light' || stored === 'dark') return stored;
  if (window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
  return 'light';
}

function DashboardLayout() {
  const navigate = useNavigate();
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const clearAuth = useAuthStore(state => state.clearAuth);
  const user = useAuthStore(state => state.user);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const handleLogout = useCallback(() => {
    clearAuth();
    void navigate('/');
  }, [clearAuth, navigate]);

  return (
    <>
      {/* ── Sidebar ────────────────────────────────────────────── */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <img src="/icon.png" alt="Tracker-0 Logo" className="sidebar-logo" />
          <div className="sidebar-brand-text">
            <h1>Tracker-0</h1>
            <span>Bug Tracker</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          <NavLink to="/home" id="nav-home" className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}>
            <HomeIcon size={18} />
            Home
          </NavLink>

          <NavLink to="/bugs" id="nav-bugs" className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}>
            <Bug size={18} />
            Bug Reports
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          {user && (
            <div
              style={{
                padding: '8px 12px',
                fontSize: '0.78rem',
                color: 'var(--color-text-muted)',
                borderTop: '1px solid var(--color-border)',
                marginBottom: 8,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {user.name}
            </div>
          )}

          <NavLink
            to="/settings"
            id="nav-settings"
            className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
          >
            <SettingsIcon size={18} />
            Settings
          </NavLink>

          <button
            id="theme-toggle"
            className="theme-toggle-btn"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          >
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
          </button>

          <button
            id="logout-btn"
            className="theme-toggle-btn"
            onClick={handleLogout}
            aria-label="Log out"
            style={{ color: 'var(--color-danger)' }}
          >
            <LogOut size={18} />
            Log Out
          </button>
        </div>
      </aside>

      {/* ── Main ───────────────────────────────────────────────── */}
      <main className="main-content">
        <Outlet />
      </main>
    </>
  );
}

export const App = () => {
  return (
    <Routes>
      {/* ── Landing (unauthenticated home) ────────────────────── */}
      <Route path="/" element={<Landing />} />

      {/* ── Public Routes (Login/Signup) ─────────────────────── */}
      <Route element={<PublicRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      {/* ── Protected Routes (Dashboard) ─────────────────────── */}
      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          <Route path="/bugs" element={<BugList />} />
          <Route path="/bugs/:bugId" element={<BugDetail />} />
          <Route path="/home" element={<Home />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Route>
    </Routes>
  );
};

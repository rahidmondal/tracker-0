import { Bug, Moon, Settings as SettingsIcon, Sun } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { PublicRoute } from './components/PublicRoute';
import { BugDetail } from './pages/BugDetail';
import { BugList } from './pages/BugList';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Settings } from './pages/Settings';

type Theme = 'light' | 'dark';

const THEME_KEY = 'tracker0-theme';

function getInitialTheme(): Theme {
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === 'light' || stored === 'dark') return stored;
  if (window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
  return 'light';
}

function DashboardLayout() {
  const location = useLocation();
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
  }, []);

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
          <NavLink
            to="/"
            id="nav-bugs"
            className={({ isActive }) => `sidebar-link${isActive && location.pathname === '/' ? ' active' : ''}`}
            end
          >
            <Bug size={18} />
            Bug Reports
          </NavLink>
        </nav>

        <div className="sidebar-footer">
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
      {/* ── Public Routes (Login/Signup) ─────────────────────── */}
      <Route element={<PublicRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      {/* ── Protected Routes (Dashboard) ─────────────────────── */}
      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          <Route path="/" element={<BugList />} />
          <Route path="/bugs/:bugId" element={<BugDetail />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Route>
    </Routes>
  );
};

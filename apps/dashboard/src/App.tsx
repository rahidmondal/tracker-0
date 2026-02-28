import { Bug, Settings as SettingsIcon } from 'lucide-react';
import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { BugDetail } from './pages/BugDetail';
import { BugList } from './pages/BugList';
import { Settings } from './pages/Settings';

export const App = () => {
  const location = useLocation();

  return (
    <>
      {/* ── Sidebar ────────────────────────────────────────────── */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <h1>Tracker-0</h1>
          <span>Bug Tracker</span>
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
        </div>
      </aside>

      {/* ── Main ───────────────────────────────────────────────── */}
      <main className="main-content">
        <Routes>
          <Route path="/" element={<BugList />} />
          <Route path="/bugs/:bugId" element={<BugDetail />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </main>
    </>
  );
};

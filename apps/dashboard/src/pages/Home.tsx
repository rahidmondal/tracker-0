import { Bug, Plus, Settings } from 'lucide-react';
import { Link } from 'react-router-dom';

export function Home() {
  return (
    <div className="card" style={{ textAlign: 'center', padding: '40px 20px', marginTop: 40 }}>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
        <div style={{ background: 'var(--color-bg-alt)', padding: 16, borderRadius: '50%' }}>
          <Bug size={48} style={{ color: 'var(--color-accent)' }} />
        </div>
      </div>

      <h2 style={{ marginBottom: 10 }}>Welcome to Tracker-0</h2>
      <p style={{ color: 'var(--color-text-muted)', maxWidth: 400, margin: '0 auto 30px' }}>
        The minimalist bug tracking command center. Capture console logs, network errors, and visual feedback
        automatically using the secure extension.
      </p>

      <div style={{ display: 'flex', gap: 16, justifyContent: 'center', flexWrap: 'wrap' }}>
        <Link to="/settings" className="btn btn-primary" style={{ display: 'inline-flex', gap: 8 }}>
          <Settings size={16} />
          Generate API Key
        </Link>
        <Link to="/" className="btn btn-secondary" style={{ display: 'inline-flex', gap: 8 }}>
          <Plus size={16} />
          View Reports
        </Link>
      </div>
    </div>
  );
}

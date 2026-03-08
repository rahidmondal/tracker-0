import { CheckCircle, KeyRound, Loader, XCircle } from 'lucide-react';
import { useState } from 'react';
import { ApiKeySettings } from '../components/ApiKeySettings';
import { ApiError, fetchBugs } from '../lib/api';
import { useAuthStore } from '../store/auth';

export function Settings() {
  const token = useAuthStore(state => state.token);
  const [status, setStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const testConnection = async () => {
    setStatus('testing');
    setMessage('');
    try {
      const bugs = await fetchBugs();
      setStatus('success');
      setMessage(`Connected! Found ${String(bugs.length)} bug${bugs.length === 1 ? '' : 's'} in the database.`);
    } catch (err) {
      setStatus('error');
      setMessage(err instanceof ApiError ? err.message : 'Connection failed');
    }
  };

  return (
    <>
      <div className="page-header">
        <h2>Settings</h2>
        <p>Configure your API connection to the Tracker-0 backend.</p>
      </div>

      <div className="card settings-card">
        <div className="card-header">
          <h3>API Connection Info</h3>
          <KeyRound size={16} style={{ color: 'var(--color-text-dim)' }} />
        </div>

        <div className="form-group">
          <label htmlFor="api-key-input">Current Session Token</label>
          <input
            id="api-key-input"
            type="password"
            className="input"
            value={token ?? ''}
            readOnly
            disabled
            placeholder="Log in to generate a session token"
          />
        </div>

        <button
          id="test-connection-btn"
          className="btn btn-primary"
          onClick={() => void testConnection()}
          disabled={!token || status === 'testing'}
        >
          {status === 'testing' ? (
            <>
              <Loader size={16} className="spinner" /> Testing…
            </>
          ) : (
            'Test Connection'
          )}
        </button>

        {status === 'success' && (
          <div className="connection-status connection-success">
            <CheckCircle size={16} />
            {message}
          </div>
        )}

        {status === 'error' && (
          <div className="connection-status connection-error">
            <XCircle size={16} />
            {message}
          </div>
        )}
      </div>

      <ApiKeySettings />
    </>
  );
}

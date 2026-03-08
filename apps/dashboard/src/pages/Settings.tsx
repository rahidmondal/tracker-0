import { CheckCircle, KeyRound, Loader2, XCircle } from 'lucide-react';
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
    <div className="space-y-8 pb-12 w-full text-left max-w-3xl mx-auto">
      <div className="border-b border-border pb-4">
        <h2 className="text-2xl font-bold tracking-tight text-foreground">Settings</h2>
        <p className="text-sm text-muted-foreground mt-1">Configure your API connection to the Tracker-0 backend.</p>
      </div>

      <div className="rounded-xl border border-border bg-card text-card-foreground shadow-sm overflow-hidden">
        <div className="flex flex-col space-y-1.5 p-6 pb-4 border-b border-border bg-secondary/20">
          <h3 className="text-lg font-semibold leading-none tracking-tight flex items-center gap-2 justify-between w-full">
            API Connection Info
            <KeyRound size={18} className="text-muted-foreground" />
          </h3>
        </div>

        <div className="p-6 space-y-6">
          <div className="space-y-2">
            <label
              htmlFor="api-key-input"
              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
            >
              Current Session Token
            </label>
            <input
              id="api-key-input"
              type="password"
              className="flex h-10 w-full rounded-md border border-input bg-muted px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 font-mono text-muted-foreground"
              value={token ?? ''}
              readOnly
              disabled
              placeholder="Log in to generate a session token"
            />
          </div>

          <button
            id="test-connection-btn"
            className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 shadow-sm w-full sm:w-auto"
            onClick={() => void testConnection()}
            disabled={!token || status === 'testing'}
          >
            {status === 'testing' ? (
              <>
                <Loader2 size={16} className="mr-2 animate-spin" /> Testing…
              </>
            ) : (
              'Test Connection'
            )}
          </button>

          {status === 'success' && (
            <div className="flex items-center gap-2 p-4 bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20 rounded-lg text-sm mt-4">
              <CheckCircle size={16} className="shrink-0" />
              {message}
            </div>
          )}

          {status === 'error' && (
            <div className="flex items-center gap-2 p-4 bg-destructive/10 text-destructive border border-destructive/20 rounded-lg text-sm mt-4">
              <XCircle size={16} className="shrink-0" />
              {message}
            </div>
          )}
        </div>
      </div>

      <ApiKeySettings />
    </div>
  );
}

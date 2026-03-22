import type { ApiKey } from '@tracker-0/shared';
import { CheckCircle, Copy, KeyRound, Loader2, Plus, Trash2, XCircle } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, fetchApiKeys, generateApiKey, revokeApiKey } from '../lib/api';
import { useNetworkStore } from '../store/network';

// ─── Key List ────────────────────────────────────────────────────────────────

interface KeyListProps {
  keys: ApiKey[];
  revoking: string | null;
  onRevoke: (id: string) => void;
  isOffline: boolean;
}

function KeyList({ keys, revoking, onRevoke, isOffline }: KeyListProps) {
  if (keys.length === 0) {
    return (
      <div className="flex items-center justify-center p-8 border border-dashed border-border rounded-lg bg-secondary/20">
        <p className="text-sm text-muted-foreground text-center">
          No API keys yet. Generate one below to connect the extension.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-auto rounded-lg border border-border bg-card">
      <table className="w-full text-sm text-left">
        <thead className="bg-secondary/50 text-muted-foreground uppercase text-[10px] font-semibold tracking-wider">
          <tr>
            <th className="px-4 py-3 border-b border-border font-medium">Name</th>
            <th className="px-4 py-3 border-b border-border font-medium">Created</th>
            <th className="px-4 py-3 border-b border-border font-medium">Last Used</th>
            <th className="px-4 py-3 border-b border-border font-medium">Status</th>
            <th className="px-4 py-3 border-b border-border font-medium text-right pr-4"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {keys.map(key => (
            <tr key={String(key._id)} className="hover:bg-secondary/30 transition-colors">
              <td className="px-4 py-3 font-medium text-foreground">{key.name}</td>
              <td className="px-4 py-3 text-muted-foreground tabular-nums">
                {new Date(key.created_at).toLocaleDateString()}
              </td>
              <td className="px-4 py-3 text-muted-foreground tabular-nums">
                {key.last_used ? new Date(key.last_used).toLocaleDateString() : '—'}
              </td>
              <td className="px-4 py-3">
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border uppercase tracking-widest ${
                    key.is_active
                      ? 'bg-green-500/10 text-green-600 border-green-500/20'
                      : 'bg-secondary text-muted-foreground border-border'
                  }`}
                >
                  {key.is_active ? 'Active' : 'Inactive'}
                </span>
              </td>
              <td className="px-4 py-3 text-right">
                <button
                  id={`revoke-key-${String(key._id)}`}
                  className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 hover:bg-destructive/10 text-destructive hover:text-destructive h-8 w-8"
                  onClick={() => {
                    onRevoke(String(key._id));
                  }}
                  disabled={revoking === String(key._id) || isOffline}
                  title={isOffline ? 'Go online to revoke keys' : 'Revoke key'}
                >
                  {revoking === String(key._id) ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                  <span className="sr-only">Revoke key</span>
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── One-Time Key Display ─────────────────────────────────────────────────────

interface NewKeyBannerProps {
  rawKey: string;
  onDismiss: () => void;
}

function NewKeyBanner({ rawKey, onDismiss }: NewKeyBannerProps) {
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleCopy = useCallback(() => {
    navigator.clipboard
      .writeText(rawKey)
      .then(() => {
        setCopied(true);
        setTimeout(() => {
          setCopied(false);
        }, 2000);
      })
      .catch(() => {
        inputRef.current?.select();
      });
  }, [rawKey]);

  return (
    <div className="mb-6 rounded-lg border border-yellow-500/30 bg-yellow-500/10 p-5 shadow-sm">
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between mb-4">
        <div className="flex items-start gap-3 text-yellow-800 dark:text-yellow-500">
          <XCircle size={18} className="mt-0.5 shrink-0" />
          <div>
            <h4 className="font-semibold text-sm">Save this key — it will not be shown again.</h4>
            <p className="text-xs opacity-80 mt-1">
              Copy the key below and store it securely. Once you close this notice, it is gone forever.
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2 mt-4 max-w-lg">
        <input
          ref={inputRef}
          id="new-api-key-value"
          type="text"
          className="flex h-10 w-full rounded-md border border-yellow-500/30 bg-background/50 px-3 py-2 text-sm font-mono text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-500"
          value={rawKey}
          readOnly
        />
        <button
          id="copy-api-key-btn"
          className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-yellow-500 hover:bg-yellow-600 text-white shadow-sm h-10 px-4 py-2 shrink-0 w-full sm:w-auto mt-2 sm:mt-0"
          onClick={handleCopy}
        >
          {copied ? <CheckCircle size={16} className="mr-2" /> : <Copy size={16} className="mr-2" />}
          {copied ? 'Copied!' : 'Copy Key'}
        </button>
      </div>

      <button
        id="dismiss-key-banner-btn"
        className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-yellow-500/20 text-yellow-800 dark:text-yellow-500 h-8 px-3 py-1 mt-4"
        onClick={onDismiss}
      >
        I&apos;ve saved it, dismiss
      </button>
    </div>
  );
}

// ─── Generate Form ────────────────────────────────────────────────────────────

interface GenerateFormProps {
  onGenerated: (rawKey: string, key: ApiKey) => void;
  isOffline: boolean;
}

function GenerateForm({ onGenerated, isOffline }: GenerateFormProps) {
  const [name, setName] = useState('');
  const [scopes, setScopes] = useState<string[]>(['bugs:write']);
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const toggleScope = useCallback((scope: string) => {
    if (scope === 'bugs:write') return; // Cannot toggle mandatory scope
    setScopes(prev => (prev.includes(scope) ? prev.filter(s => s !== scope) : [...prev, scope]));
  }, []);

  const handleSubmit = useCallback(
    (e: React.SyntheticEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (!name.trim() || scopes.length === 0) {
        return;
      }
      setStatus('loading');
      setErrorMsg('');
      generateApiKey(name.trim(), scopes)
        .then(result => {
          const { rawKey, ...keyMeta } = result;
          onGenerated(rawKey, keyMeta);
          setName('');
          setScopes(['bugs:write']);
          setStatus('idle');
        })
        .catch((err: unknown) => {
          setStatus('error');
          setErrorMsg(err instanceof ApiError ? err.message : 'Failed to generate key');
        });
    },
    [name, scopes, onGenerated],
  );

  return (
    <form className="mt-2 space-y-3" onSubmit={handleSubmit}>
      <div className="flex flex-col sm:flex-row gap-3 items-start">
        <div className="flex-1 w-full space-y-3">
          <input
            id="new-key-name-input"
            type="text"
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            placeholder='e.g. "Home PC" or "Work Browser"'
            value={name}
            onChange={e => {
              setName(e.target.value);
            }}
            disabled={status === 'loading' || isOffline}
            maxLength={64}
          />
          <div className="flex gap-4">
            <label
              className="flex items-center gap-2 text-sm opacity-70 cursor-not-allowed"
              title="This scope is required for the extension to capture bugs."
            >
              <input
                type="checkbox"
                checked={true}
                disabled={true}
                className="rounded border-input text-primary focus:ring-primary"
              />
              bugs:write <span className="text-xs text-muted-foreground">(required)</span>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={scopes.includes('projects:read')}
                onChange={() => {
                  toggleScope('projects:read');
                }}
                disabled={status === 'loading' || isOffline}
                className="rounded border-input text-primary focus:ring-primary"
              />
              projects:read
            </label>
          </div>
        </div>
        <button
          id="generate-key-btn"
          type="submit"
          className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 shadow-sm shrink-0"
          disabled={status === 'loading' || !name.trim() || scopes.length === 0 || isOffline}
          title={isOffline ? 'Go online to generate keys' : undefined}
        >
          {status === 'loading' ? (
            <>
              <Loader2 size={16} className="mr-2 animate-spin" /> Generating…
            </>
          ) : (
            <>
              <Plus size={16} className="mr-2" /> Generate Key
            </>
          )}
        </button>
      </div>
      {status === 'error' && (
        <div className="flex items-center gap-2 p-3 text-sm rounded-md bg-destructive/10 text-destructive border border-destructive/20 w-fit">
          <XCircle size={14} />
          {errorMsg}
        </div>
      )}
    </form>
  );
}

// ─── Main Section ─────────────────────────────────────────────────────────────

export function ApiKeySettings() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [newRawKey, setNewRawKey] = useState<string | null>(null);
  const isOffline = useNetworkStore(state => state.isOffline);

  useEffect(() => {
    let isMounted = true;
    fetchApiKeys()
      .then(fetchedKeys => {
        if (isMounted) setKeys(fetchedKeys);
      })
      .catch(console.error)
      .finally(() => {
        if (isMounted) setLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const handleGenerated = useCallback((rawKey: string, keyMeta: ApiKey) => {
    setKeys(prev => [keyMeta, ...prev]);
    setNewRawKey(rawKey);
  }, []);

  const handleRevoke = useCallback((id: string) => {
    setRevoking(id);
    revokeApiKey(id)
      .then(() => {
        setKeys(prev => prev.filter(k => String(k._id) !== id));
      })
      .catch((err: unknown) => {
        console.error('[api-keys]: Revoke failed', err);
      })
      .finally(() => {
        setRevoking(null);
      });
  }, []);

  return (
    <div className="rounded-xl border border-border bg-card text-card-foreground shadow-sm overflow-hidden mt-8">
      <div className="flex flex-col space-y-1.5 p-6 pb-4 border-b border-border bg-secondary/20">
        <h3 className="text-lg font-semibold leading-none tracking-tight flex items-center gap-2 justify-between w-full">
          API Keys
          <KeyRound size={18} className="text-muted-foreground" />
        </h3>
      </div>

      <div className="p-6">
        <p className="text-sm text-muted-foreground mb-6">
          Generate API keys to authenticate the Tracker-0 Extension. You can choose to grant permissions dynamically to
          create bugs or read eligible projects.
        </p>

        {newRawKey && (
          <NewKeyBanner
            rawKey={newRawKey}
            onDismiss={() => {
              setNewRawKey(null);
            }}
          />
        )}

        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
            <Loader2 size={16} className="animate-spin" /> Loading keys…
          </div>
        ) : (
          <KeyList keys={keys} revoking={revoking} onRevoke={handleRevoke} isOffline={isOffline} />
        )}

        <div className="mt-8 pt-6 border-t border-border">
          <label className="text-sm font-semibold text-foreground mb-2 block">Create a New Key</label>
          <GenerateForm onGenerated={handleGenerated} isOffline={isOffline} />
        </div>
      </div>
    </div>
  );
}

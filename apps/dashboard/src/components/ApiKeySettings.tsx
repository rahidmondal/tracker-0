import type { ApiKey } from '@tracker-0/shared';
import { CheckCircle, Copy, KeyRound, Loader, Plus, Trash2, XCircle } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, fetchApiKeys, generateApiKey, revokeApiKey } from '../lib/api';

// ─── Key List ────────────────────────────────────────────────────────────────

interface KeyListProps {
  keys: ApiKey[];
  revoking: string | null;
  onRevoke: (id: string) => void;
}

function KeyList({ keys, revoking, onRevoke }: KeyListProps) {
  if (keys.length === 0) {
    return (
      <p style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem', padding: '12px 0' }}>
        No API keys yet. Generate one below to connect the extension.
      </p>
    );
  }

  return (
    <div className="api-key-table-wrapper">
      <table className="api-key-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Created</th>
            <th>Last Used</th>
            <th>Status</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {keys.map(key => (
            <tr key={String(key._id)}>
              <td className="api-key-name">{key.name}</td>
              <td>{new Date(key.created_at).toLocaleDateString()}</td>
              <td>{key.last_used ? new Date(key.last_used).toLocaleDateString() : '—'}</td>
              <td>
                <span className={`api-key-badge ${key.is_active ? 'badge-active' : 'badge-inactive'}`}>
                  {key.is_active ? 'Active' : 'Inactive'}
                </span>
              </td>
              <td>
                <button
                  id={`revoke-key-${String(key._id)}`}
                  className="btn btn-danger-ghost btn-sm"
                  onClick={() => {
                    onRevoke(String(key._id));
                  }}
                  disabled={revoking === String(key._id)}
                  title="Revoke key"
                >
                  {revoking === String(key._id) ? <Loader size={14} className="spinner" /> : <Trash2 size={14} />}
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
    <div className="new-key-banner">
      <div className="new-key-banner-header">
        <XCircle size={16} style={{ color: 'var(--color-warning)' }} />
        <strong>Save this key — it will not be shown again.</strong>
      </div>
      <p className="new-key-banner-hint">
        Copy the key below and store it securely. Once you close this notice, it is gone forever.
      </p>
      <div className="new-key-copy-row">
        <input ref={inputRef} id="new-api-key-value" type="text" className="input input-mono" value={rawKey} readOnly />
        <button id="copy-api-key-btn" className="btn btn-primary btn-sm" onClick={handleCopy}>
          {copied ? <CheckCircle size={14} /> : <Copy size={14} />}
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
      <button id="dismiss-key-banner-btn" className="btn btn-ghost btn-sm" style={{ marginTop: 8 }} onClick={onDismiss}>
        I&apos;ve saved it, dismiss
      </button>
    </div>
  );
}

// ─── Generate Form ────────────────────────────────────────────────────────────

interface GenerateFormProps {
  onGenerated: (rawKey: string, key: ApiKey) => void;
}

function GenerateForm({ onGenerated }: GenerateFormProps) {
  const [name, setName] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = useCallback(
    (e: React.SyntheticEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (!name.trim()) {
        return;
      }
      setStatus('loading');
      setErrorMsg('');
      generateApiKey(name.trim())
        .then(result => {
          const { rawKey, ...keyMeta } = result;
          onGenerated(rawKey, keyMeta);
          setName('');
          setStatus('idle');
        })
        .catch((err: unknown) => {
          setStatus('error');
          setErrorMsg(err instanceof ApiError ? err.message : 'Failed to generate key');
        });
    },
    [name, onGenerated],
  );

  return (
    <form className="generate-key-form" onSubmit={handleSubmit}>
      <div className="generate-key-row">
        <input
          id="new-key-name-input"
          type="text"
          className="input"
          placeholder='e.g. "Home PC" or "Work Browser"'
          value={name}
          onChange={e => {
            setName(e.target.value);
          }}
          disabled={status === 'loading'}
          maxLength={64}
        />
        <button
          id="generate-key-btn"
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={status === 'loading' || !name.trim()}
        >
          {status === 'loading' ? (
            <>
              <Loader size={14} className="spinner" /> Generating…
            </>
          ) : (
            <>
              <Plus size={14} /> Generate Key
            </>
          )}
        </button>
      </div>
      {status === 'error' && (
        <div className="connection-status connection-error" style={{ marginTop: 8 }}>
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

  useEffect(() => {
    fetchApiKeys()
      .then(setKeys)
      .catch(console.error)
      .finally(() => {
        setLoading(false);
      });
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
    <div className="card settings-card" style={{ marginTop: 24 }}>
      <div className="card-header">
        <h3>API Keys</h3>
        <KeyRound size={16} style={{ color: 'var(--color-text-dim)' }} />
      </div>

      <p style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)', marginBottom: 16 }}>
        Generate API keys to authenticate the Chrome Extension. Each key has the <code>bug:create</code> scope only.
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
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', color: 'var(--color-text-muted)' }}>
          <Loader size={14} className="spinner" /> Loading keys…
        </div>
      ) : (
        <KeyList keys={keys} revoking={revoking} onRevoke={handleRevoke} />
      )}

      <div style={{ marginTop: 20 }}>
        <label
          style={{
            fontSize: '0.8rem',
            fontWeight: 600,
            color: 'var(--color-text-dim)',
            marginBottom: 6,
            display: 'block',
          }}
        >
          New Key Name
        </label>
        <GenerateForm onGenerated={handleGenerated} />
      </div>
    </div>
  );
}

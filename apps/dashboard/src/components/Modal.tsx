import { AlertTriangle, Loader2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// ─── Shared Modal backdrop / shell ────────────────────────────────────────────

interface BaseModalProps {
  onCancel: () => void;
  children: React.ReactNode;
}

function ModalShell({ onCancel, children }: BaseModalProps) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('keydown', handleKey);
    };
  }, [onCancel]);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm"
      onClick={onCancel}
      aria-modal="true"
      role="dialog"
    >
      <div
        className="bg-card w-full max-w-md rounded-xl border border-border shadow-xl p-6 flex flex-col gap-4 relative"
        onClick={e => {
          e.stopPropagation();
        }}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

// ─── Confirm Modal ─────────────────────────────────────────────────────────────

export interface ConfirmModalProps {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** When true, the confirm button uses destructive styling */
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  return (
    <ModalShell onCancel={onCancel}>
      <button
        className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors"
        onClick={onCancel}
        aria-label="Close"
      >
        <X size={18} />
      </button>

      <div className="flex flex-col gap-2 text-left pr-6">
        {destructive && (
          <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center text-destructive mb-1">
            <AlertTriangle size={20} />
          </div>
        )}
        <h3 className="text-lg font-semibold leading-none tracking-tight">{title}</h3>
        <p className="text-sm text-muted-foreground leading-relaxed">{message}</p>
      </div>

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 mt-1">
        <button
          ref={cancelRef}
          className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2 disabled:opacity-50"
          onClick={onCancel}
          disabled={loading}
          id="modal-cancel-btn"
        >
          {cancelLabel}
        </button>
        <button
          className={`inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 h-10 px-4 py-2 disabled:opacity-50 ${
            destructive
              ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
              : 'bg-primary text-primary-foreground hover:bg-primary/90'
          }`}
          onClick={onConfirm}
          disabled={loading}
          id="modal-confirm-btn"
        >
          {loading && <Loader2 size={16} className="mr-2 animate-spin" />}
          {confirmLabel}
        </button>
      </div>
    </ModalShell>
  );
}

// ─── Danger Input Modal ────────────────────────────────────────────────────────
// Requires the user to type a specific string before enabling the confirm button.

export interface DangerInputModalProps {
  title: string;
  message: string;
  /** The exact string the user must type to unlock the confirm button */
  confirmMatch: string;
  confirmLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function DangerInputModal({
  title,
  message,
  confirmMatch,
  confirmLabel = 'Delete',
  loading = false,
  onConfirm,
  onCancel,
}: DangerInputModalProps) {
  const [inputValue, setInputValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const isMatch = inputValue === confirmMatch;

  return (
    <ModalShell onCancel={onCancel}>
      <button
        className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors"
        onClick={onCancel}
        aria-label="Close"
      >
        <X size={18} />
      </button>

      <div className="flex flex-col gap-2 text-left pr-6">
        <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center text-destructive mb-1">
          <AlertTriangle size={20} />
        </div>
        <h3 className="text-lg font-semibold leading-none tracking-tight">{title}</h3>
        <p className="text-sm text-muted-foreground leading-relaxed">{message}</p>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-muted-foreground">
          Type{' '}
          <span className="font-mono font-bold text-foreground px-1 py-0.5 bg-secondary rounded">{confirmMatch}</span>{' '}
          to confirm:
        </label>
        <input
          ref={inputRef}
          type="text"
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          placeholder={confirmMatch}
          value={inputValue}
          onChange={e => {
            setInputValue(e.target.value);
          }}
          onKeyDown={e => {
            if (e.key === 'Enter' && isMatch && !loading) onConfirm();
          }}
          id="modal-danger-input"
        />
      </div>

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 mt-1">
        <button
          className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2 disabled:opacity-50"
          onClick={onCancel}
          disabled={loading}
          id="modal-cancel-btn"
        >
          Cancel
        </button>
        <button
          className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 bg-destructive text-destructive-foreground hover:bg-destructive/90 h-10 px-4 py-2 disabled:opacity-50 disabled:cursor-not-allowed"
          onClick={onConfirm}
          disabled={!isMatch || loading}
          id="modal-confirm-btn"
        >
          {loading && <Loader2 size={16} className="mr-2 animate-spin" />}
          {confirmLabel}
        </button>
      </div>
    </ModalShell>
  );
}

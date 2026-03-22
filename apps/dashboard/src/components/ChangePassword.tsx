import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Loader2, WifiOff } from 'lucide-react';
import { useCallback, useState } from 'react';
import { ApiError, changePassword } from '../lib/api';
import { useAuthStore } from '../store/auth';
import { useNetworkStore } from '../store/network';

type FormState = 'idle' | 'loading' | 'success' | 'error';

export function ChangePassword() {
  const clearAuth = useAuthStore(state => state.clearAuth);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formState, setFormState] = useState<FormState>('idle');
  const [message, setMessage] = useState('');

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const isOffline = useNetworkStore(state => state.isOffline);

  const handleSubmit = useCallback(
    (e: React.SyntheticEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (!currentPassword || !newPassword || !confirmPassword) return;

      if (newPassword !== confirmPassword) {
        setFormState('error');
        setMessage('New passwords do not match.');
        return;
      }

      if (newPassword.length < 10) {
        setFormState('error');
        setMessage('New password must be at least 10 characters.');
        return;
      }

      setFormState('loading');
      setMessage('');

      changePassword({ currentPassword, newPassword, confirmPassword })
        .then(res => {
          setFormState('success');
          setMessage(res.message);
          setCurrentPassword('');
          setNewPassword('');
          setConfirmPassword('');
          // Force re-login after password change
          setTimeout(() => {
            clearAuth();
          }, 2500);
        })
        .catch((err: unknown) => {
          setFormState('error');
          setMessage(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
        });
    },
    [currentPassword, newPassword, confirmPassword, clearAuth],
  );

  const isLoading = formState === 'loading';

  return (
    <div className="rounded-xl border border-border bg-card text-card-foreground shadow-sm overflow-hidden">
      {/* Header */}
      <div className="flex flex-col space-y-1.5 p-6 pb-4 border-b border-border bg-secondary/20">
        <h3 className="text-lg font-semibold leading-none tracking-tight flex items-center gap-2 justify-between w-full">
          Change Password
          <KeyRound size={18} className="text-muted-foreground" />
        </h3>
      </div>

      {/* Body */}
      <div className="p-6">
        <p className="text-sm text-muted-foreground mb-6">
          Choose a strong password of at least 10 characters. You will be logged out immediately after a successful
          change.
        </p>

        {/* Feedback banners */}
        {formState === 'success' && (
          <div className="flex items-start gap-3 p-4 mb-5 rounded-lg border border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-400 text-sm">
            <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
            <span>{message}</span>
          </div>
        )}
        {formState === 'error' && (
          <div className="flex items-start gap-3 p-4 mb-5 rounded-lg border border-destructive/30 bg-destructive/10 text-destructive text-sm">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>{message}</span>
          </div>
        )}

        <form id="change-password-form" className="space-y-4 max-w-sm" onSubmit={handleSubmit} autoComplete="off">
          {/* Current Password */}
          <div className="space-y-1.5">
            <label htmlFor="current-password" className="text-sm font-medium text-foreground">
              Current Password
            </label>
            <div className="relative">
              <input
                id="current-password"
                type={showCurrentPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 pr-10"
                placeholder="Enter your current password"
                value={currentPassword}
                onChange={e => {
                  setCurrentPassword(e.target.value);
                }}
                disabled={isLoading}
                required
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                onClick={() => {
                  setShowCurrentPassword(!showCurrentPassword);
                }}
                aria-label={showCurrentPassword ? 'Hide password' : 'Show password'}
              >
                {showCurrentPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* New Password */}
          <div className="space-y-1.5">
            <label htmlFor="new-password" className="text-sm font-medium text-foreground">
              New Password
            </label>
            <div className="relative">
              <input
                id="new-password"
                type={showNewPassword ? 'text' : 'password'}
                autoComplete="new-password"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 pr-10"
                placeholder="At least 10 characters"
                value={newPassword}
                onChange={e => {
                  setNewPassword(e.target.value);
                }}
                disabled={isLoading}
                required
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                onClick={() => {
                  setShowNewPassword(!showNewPassword);
                }}
                aria-label={showNewPassword ? 'Hide password' : 'Show password'}
              >
                {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* Confirm Password */}
          <div className="space-y-1.5">
            <label htmlFor="confirm-password" className="text-sm font-medium text-foreground">
              Confirm New Password
            </label>
            <div className="relative">
              <input
                id="confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 pr-10"
                placeholder="Repeat your new password"
                value={confirmPassword}
                onChange={e => {
                  setConfirmPassword(e.target.value);
                }}
                disabled={isLoading}
                required
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                onClick={() => {
                  setShowConfirmPassword(!showConfirmPassword);
                }}
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
              >
                {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {isOffline && (
            <div className="flex items-center gap-2 p-3 rounded-md bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-400 text-sm">
              <WifiOff size={14} className="shrink-0" />
              <span>You are offline. Go online to change your password.</span>
            </div>
          )}

          <button
            id="change-password-btn"
            type="submit"
            className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-5 py-2 shadow-sm mt-1"
            disabled={isLoading || !currentPassword || !newPassword || !confirmPassword || isOffline}
            title={isOffline ? 'Go online to change your password' : undefined}
          >
            {isLoading ? (
              <>
                <Loader2 size={16} className="mr-2 animate-spin" />
                Changing…
              </>
            ) : (
              'Change Password'
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

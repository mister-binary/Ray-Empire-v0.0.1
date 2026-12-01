import React, { useEffect, useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { X, Eye, EyeOff, ArrowRight, ShieldCheck } from 'lucide-react';
import { auth, googleAuthProvider } from '../lib/firebase';
import { apiRequest, setAuthToken } from '../lib/api';
import { Profile } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'register' | 'reset' | 'admin';
  onClose: () => void;
  onAuthenticated: (profile: Profile) => void;
}

export function AuthModal({
  isOpen,
  initialMode = 'login',
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'reset' | 'admin'>(
    initialMode,
  );
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Reset password state
  const [resetRequested, setResetRequested] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Admin status
  const [adminStatus, setAdminStatus] = useState<{
    claimed: boolean;
    envConfigured: boolean;
  } | null>(null);
  const [claimPassword, setClaimPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setError(null);
      setNotice(null);
    }
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (isOpen && mode === 'admin') {
      apiRequest<{ claimed: boolean; envConfigured: boolean }>('/api/auth/admin-status')
        .then(setAdminStatus)
        .catch(() => setAdminStatus(null));
    }
  }, [isOpen, mode]);

  if (!isOpen) return null;

  async function handleGoogleSignIn() {
    setError(null);
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await cred.user.getIdToken();
      setAuthToken(idToken);
      const { profile } = await apiRequest<{ profile: Profile }>('/api/auth/me');
      onAuthenticated(profile);
      onClose();
    } catch (err: unknown) {
      setAuthToken(null);
      const msg =
        err instanceof Error
          ? err.message
          : 'Google Sign-In could not be completed. Please try email sign-in.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; profile: Profile }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        },
      );
      setAuthToken(res.token);
      onAuthenticated(res.profile);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; profile: Profile }>(
        '/api/auth/register',
        {
          method: 'POST',
          body: JSON.stringify({ fullName, email, phone, password }),
        },
      );
      setAuthToken(res.token);
      onAuthenticated(res.profile);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to register account.');
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setNotice(res.message);
      setResetRequested(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to request reset.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResetSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, code: resetCode, newPassword }),
      });
      setNotice(res.message);
      setResetRequested(false);
      setMode('login');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setLoading(false);
    }
  }

  async function handleAdminClaim(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; profile: Profile }>(
        '/api/auth/admin-claim',
        {
          method: 'POST',
          body: JSON.stringify({ password: claimPassword }),
        },
      );
      setAuthToken(res.token);
      onAuthenticated(res.profile);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to claim admin access.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#2C201B]/60 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="relative w-full max-w-md bg-[#FAF7F2] border-t sm:border border-[#E2D6C8] shadow-2xl p-5 sm:p-8 pb-safe max-h-[92dvh] sm:max-h-[92vh] rounded-t-2xl sm:rounded-none overflow-y-auto">
        <div className="sm:hidden w-10 h-1 bg-[#D8CBB8] rounded-full mx-auto mb-3" />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close authentication dialog"
          className="absolute right-3 top-3 sm:right-5 sm:top-5 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#6B584E] hover:text-[#2C201B] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-5 sm:mb-6">
          <img
            src="/assets/aistudio/Ray_Empire_Beauty_Salon_Logo_fe196b1b.png"
            alt="Ray Empire Beauty Salon"
            className="h-12 sm:h-14 w-auto object-contain mb-3"
          />
          <p className="text-xs tracking-widest uppercase text-[#9D6B67] mb-1">
            Ray Empire Sanctuary
          </p>
          <h2
            id="auth-modal-title"
            className="font-serif-display text-2xl sm:text-3xl font-medium text-[#2C201B]"
          >
            {mode === 'login' && 'Welcome Back'}
            {mode === 'register' && 'Create Your Profile'}
            {mode === 'reset' && 'Recover Password'}
            {mode === 'admin' && 'Sanctuary Administration'}
          </h2>
        </div>

        {/* Mode Switcher */}
        <div
          className="grid grid-cols-3 gap-1 p-1 bg-[#F2ECE3] border border-[#E2D6C8] mb-5 sm:mb-6"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`min-h-[40px] py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              mode === 'login'
                ? 'bg-[#FAF7F2] text-[#2C201B] shadow-xs'
                : 'text-[#6B584E] hover:text-[#2C201B]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`min-h-[40px] py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              mode === 'register'
                ? 'bg-[#FAF7F2] text-[#2C201B] shadow-xs'
                : 'text-[#6B584E] hover:text-[#2C201B]'
            }`}
          >
            Register
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'admin'}
            onClick={() => {
              setMode('admin');
              setError(null);
            }}
            className={`min-h-[40px] py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              mode === 'admin'
                ? 'bg-[#FAF7F2] text-[#2C201B] shadow-xs'
                : 'text-[#6B584E] hover:text-[#2C201B]'
            }`}
          >
            Admin
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 p-3 bg-[#F9EAE8] border border-[#D8B4B0] text-xs text-[#7D3632]"
          >
            {error}
          </div>
        )}

        {notice && (
          <div className="mb-4 p-3 bg-[#F2ECE3] border border-[#C9B39B] text-xs text-[#2C201B]">
            {notice}
          </div>
        )}

        {(mode === 'login' || mode === 'register') && (
          <>
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full min-h-[44px] flex items-center justify-center gap-3 py-2.5 px-4 bg-white border border-[#D8CBB8] text-sm font-medium text-[#2C201B] hover:bg-[#F2ECE3] transition-colors disabled:opacity-50"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              Continue with Google
            </button>

            <div className="relative my-5 flex items-center">
              <div className="grow border-t border-[#E2D6C8]" />
              <span className="mx-3 text-xs text-[#6B584E]">or with email</span>
              <div className="grow border-t border-[#E2D6C8]" />
            </div>
          </>
        )}

        {mode === 'login' && (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-medium text-[#2C201B] mb-1.5"
              >
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="adaora@example.com"
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-[#D8CBB8] text-base sm:text-sm text-[#2C201B] focus:outline-none focus:border-[#2C201B]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-medium text-[#2C201B]"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setMode('reset');
                    setError(null);
                  }}
                  className="text-xs text-[#9D6B67] hover:text-[#2C201B] underline py-1"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 pr-12 bg-white border border-[#D8CBB8] text-base sm:text-sm text-[#2C201B] focus:outline-none focus:border-[#2C201B]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-[#6B584E]"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] py-3 px-5 bg-[#2C201B] text-[#FAF7F2] text-sm font-medium hover:bg-[#3F2E27] transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <span>{loading ? 'Signing in...' : 'Sign In'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {mode === 'register' && (
          <form onSubmit={handleRegisterSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="reg-name"
                className="block text-xs font-medium text-[#2C201B] mb-1.5"
              >
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Adaora Nwosu"
                className="w-full px-3.5 py-2.5 bg-white border border-[#D8CBB8] text-base sm:text-sm text-[#2C201B] focus:outline-none focus:border-[#2C201B]"
              />
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="block text-xs font-medium text-[#2C201B] mb-1.5"
              >
                Email Address
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="adaora@example.com"
                className="w-full px-3.5 py-2.5 bg-white border border-[#D8CBB8] text-base sm:text-sm text-[#2C201B] focus:outline-none focus:border-[#2C201B]"
              />
            </div>

            <div>
              <label
                htmlFor="reg-phone"
                className="block text-xs font-medium text-[#2C201B] mb-1.5"
              >
                Phone / WhatsApp (Optional)
              </label>
              <input
                id="reg-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+234 803 000 0000"
                className="w-full px-3.5 py-2.5 bg-white border border-[#D8CBB8] text-base sm:text-sm text-[#2C201B] focus:outline-none focus:border-[#2C201B]"
              />
            </div>

            <div>
              <label
                htmlFor="reg-password"
                className="block text-xs font-medium text-[#2C201B] mb-1.5"
              >
                Password (minimum 8 characters)
              </label>
              <input
                id="reg-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-[#D8CBB8] text-base sm:text-sm text-[#2C201B] focus:outline-none focus:border-[#2C201B]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-5 bg-[#2C201B] text-[#FAF7F2] text-sm font-medium hover:bg-[#3F2E27] transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <span>{loading ? 'Creating Profile...' : 'Create Account'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {mode === 'reset' && (
          <div className="space-y-4">
            {!resetRequested ? (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <p className="text-xs text-[#6B584E] leading-relaxed">
                  Enter the email address associated with your Ray Empire account
                  to receive a 6-digit password recovery code.
                </p>
                <div>
                  <label
                    htmlFor="reset-email"
                    className="block text-xs font-medium text-[#2C201B] mb-1.5"
                  >
                    Email Address
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border border-[#D8CBB8] text-base sm:text-sm text-[#2C201B] focus:outline-none focus:border-[#2C201B]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-5 bg-[#2C201B] text-[#FAF7F2] text-sm font-medium hover:bg-[#3F2E27] transition-colors"
                >
                  {loading ? 'Sending...' : 'Send Recovery Code'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="reset-code"
                    className="block text-xs font-medium text-[#2C201B] mb-1.5"
                  >
                    6-Digit Recovery Code
                  </label>
                  <input
                    id="reset-code"
                    type="text"
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border border-[#D8CBB8] text-base sm:text-sm text-[#2C201B] focus:outline-none focus:border-[#2C201B]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="reset-new-pw"
                    className="block text-xs font-medium text-[#2C201B] mb-1.5"
                  >
                    New Password
                  </label>
                  <input
                    id="reset-new-pw"
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border border-[#D8CBB8] text-base sm:text-sm text-[#2C201B] focus:outline-none focus:border-[#2C201B]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-5 bg-[#2C201B] text-[#FAF7F2] text-sm font-medium hover:bg-[#3F2E27] transition-colors"
                >
                  {loading ? 'Updating...' : 'Reset Password'}
                </button>
              </form>
            )}
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setResetRequested(false);
              }}
              className="text-xs text-[#6B584E] hover:text-[#2C201B] underline"
            >
              Back to Sign In
            </button>
          </div>
        )}

        {mode === 'admin' && (
          <div className="space-y-4">
            <div className="p-3.5 bg-[#F2ECE3] border border-[#E2D6C8] text-xs text-[#6B584E] flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#9D6B67] shrink-0 mt-0.5" />
              <span>
                Administrator access is restricted to authorized Ray Empire
                directors. Sign in with your verified Google account or director
                credentials.
              </span>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full py-2.5 px-4 bg-white border border-[#D8CBB8] text-sm font-medium text-[#2C201B] hover:bg-[#F2ECE3] transition-colors"
            >
              Sign in with Director Google Account
            </button>

            {adminStatus && !adminStatus.claimed && !adminStatus.envConfigured ? (
              <form
                onSubmit={handleAdminClaim}
                className="space-y-3 pt-3 border-t border-[#E2D6C8]"
              >
                <p className="text-xs font-medium text-[#2C201B]">
                  First-Time Administrator Setup
                </p>
                <p className="text-xs text-[#6B584E]">
                  Create a sanctuary director password to manage appointments,
                  services, and settings directly.
                </p>
                <div>
                  <label
                    htmlFor="admin-claim-pw"
                    className="block text-xs font-medium text-[#2C201B] mb-1.5"
                  >
                    Set Administrator Password (8+ characters)
                  </label>
                  <input
                    id="admin-claim-pw"
                    type="password"
                    required
                    minLength={8}
                    value={claimPassword}
                    onChange={(e) => setClaimPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border border-[#D8CBB8] text-base sm:text-sm text-[#2C201B]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 bg-[#2C201B] text-[#FAF7F2] text-sm font-medium hover:bg-[#3F2E27]"
                >
                  {loading ? 'Activating...' : 'Activate Director Account'}
                </button>
              </form>
            ) : (
              <form
                onSubmit={handleLoginSubmit}
                className="space-y-3 pt-3 border-t border-[#E2D6C8]"
              >
                <div>
                  <label
                    htmlFor="admin-email"
                    className="block text-xs font-medium text-[#2C201B] mb-1.5"
                  >
                    Director Email
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="director@rayempire.ng"
                    className="w-full px-3.5 py-2.5 bg-white border border-[#D8CBB8] text-base sm:text-sm text-[#2C201B]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-medium text-[#2C201B] mb-1.5"
                  >
                    Password
                  </label>
                  <input
                    id="admin-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border border-[#D8CBB8] text-base sm:text-sm text-[#2C201B]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 bg-[#2C201B] text-[#FAF7F2] text-sm font-medium hover:bg-[#3F2E27]"
                >
                  {loading ? 'Verifying...' : 'Sign In to Admin Console'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

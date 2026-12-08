import React, { useState, useEffect, useRef } from 'react';
import { LogIn, UserPlus, LogOut, AlertCircle, CheckCircle2, X } from 'lucide-react';
import { auth, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile, signInWithPopup, GoogleAuthProvider, sendEmailVerification, signOut } from '../firebase/config';
import { useToast } from '../context/ToastContext';
import { useModalFocusTrap } from '../utils/useModalFocusTrap';

export default function AccountModal({
  isOpen,
  onClose,
  user,
  pendingJoinCode = ''
}) {
  const { showToast } = useToast();
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [isSignUp, setIsSignUp] = useState(true);
  const [authError, setAuthError] = useState('');
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const modalPanelRef = useRef(null);

  useModalFocusTrap(isOpen, modalPanelRef);

  const isUserVerified = user?.emailVerified || user?.providerData?.some(p => p.providerId === 'google.com');
  const isGoogleUser = user?.providerData?.some(p => p.providerId === 'google.com');

  // Reset form when modal opens/closes
  useEffect(() => {
    if (!isOpen) {
      setAuthEmail('');
      setAuthPassword('');
      setAuthName('');
      setAuthError('');
      setIsSignUp(true);
    }
  }, [isOpen]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    setIsAuthLoading(true);
    try {
      if (isSignUp) {
        const res = await createUserWithEmailAndPassword(auth, authEmail, authPassword);
        if (authName) {
          await updateProfile(res.user, { displayName: authName });
        }
        try {
          await sendEmailVerification(res.user);
          showToast("Account created! Check your email to verify.", 'success');
        } catch (verifErr) {
          console.warn("Email verification could not be sent:", verifErr);
          showToast("Account created! Please verify your email.", 'warning');
        }
      } else {
        await signInWithEmailAndPassword(auth, authEmail, authPassword);
        showToast("Logged in successfully!", 'success');
      }
      onClose();
    } catch (err) {
      setAuthError(err.message || 'Authentication error');
      showToast(err.message || 'Authentication error', 'error');
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setIsAuthLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      showToast("Signed in with Google successfully!", 'success');
      onClose();
    } catch (err) {
      setAuthError(err.message || 'Google authentication error');
      showToast(err.message || 'Google authentication error', 'error');
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!user) return;
    try {
      await sendEmailVerification(user);
      showToast("Verification email sent! Check your inbox.", 'success');
    } catch (err) {
      setAuthError("Failed to send verification: " + err.message);
      showToast("Failed to send verification: " + err.message, 'error');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Account modal"
    >
      <div
        ref={modalPanelRef}
        tabIndex={-1}
        className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-4 sm:p-6 relative max-h-[90vh] overflow-y-auto focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close account modal"
          className="absolute top-3.5 right-3.5 text-gray-400 hover:text-gray-600 p-1.5 rounded-lg"
        >
          <X className="w-5 h-5" />
        </button>

        {user ? (
          // Logged in view
          <div className="space-y-4">
            <div className="text-center mb-2">
              <div className="w-14 h-14 sm:w-16 sm:h-16 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <span className="text-xl sm:text-2xl font-bold text-white">{user.displayName?.[0] || user.email?.[0]?.toUpperCase()}</span>
              </div>
              <h3 className="font-bold text-gray-900 text-lg sm:text-xl">{user.displayName || 'User'}</h3>
              <p className="text-xs sm:text-sm text-gray-500">{user.email}</p>
            </div>

            <div className="p-3 sm:p-4 bg-gray-50 rounded-xl border border-gray-100">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full flex items-center justify-center text-white text-xs sm:text-sm font-bold flex-shrink-0">
                  {user.displayName?.[0] || user.email?.[0]?.toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-gray-900 truncate text-sm">{user.displayName || 'User'}</p>
                  <p className="text-xs text-gray-500 truncate">{user.email}</p>
                </div>
                {isUserVerified ? (
                  <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-green-500 flex-shrink-0" title="Email Verified" />
                ) : (
                  <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5 text-amber-500 flex-shrink-0" title="Email Not Verified" />
                )}
              </div>
              
              {!isUserVerified && !isGoogleUser && (
                <button
                  onClick={handleResendVerification}
                  disabled={isAuthLoading}
                  className="mt-3 w-full text-xs sm:text-sm text-amber-600 hover:text-amber-700 font-medium flex items-center justify-center space-x-1"
                >
                  <AlertCircle className="w-3 h-3 sm:w-4 sm:h-4" />
                  <span>Resend verification email</span>
                </button>
              )}
              
              {isGoogleUser && (
                <p className="mt-2 text-xs sm:text-sm text-emerald-600 font-medium flex items-center justify-center space-x-1">
                  <CheckCircle2 className="w-3 h-3 sm:w-4 sm:h-4" />
                  <span>Signed in with Google - verified</span>
                </p>
              )}
            </div>

            <div className="space-y-2 pt-2 border-t border-gray-100">
              <button
                onClick={handleSignOut}
                className="w-full py-3 bg-red-50 hover:bg-red-100 text-red-700 font-bold rounded-xl shadow-sm transition-colors text-sm flex items-center justify-center space-x-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        ) : (
          // Logged out view - Auth forms
          <div className="space-y-4">
            <div className="text-center mb-4 sm:mb-6">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-emerald-100 text-emerald-600 rounded-xl flex items-center justify-center mx-auto mb-3">
                <LogIn className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <h3 className="font-bold text-gray-900 text-lg sm:text-xl">{isSignUp ? 'Create Account' : 'Welcome Back'}</h3>
              <p className="text-xs sm:text-sm text-gray-500">
                {pendingJoinCode
                  ? `Sign in or create an account to join trip ${pendingJoinCode}.`
                  : isSignUp
                    ? 'Join TripSplit to start planning with friends.'
                    : 'Log in to access your planned trips.'}
              </p>
            </div>

            {pendingJoinCode && (
              <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-xs text-indigo-800 font-semibold text-center">
                Invite Code Ready: <span className="font-mono font-bold">{pendingJoinCode}</span>
              </div>
            )}

            <button
              onClick={handleGoogleSignIn}
              disabled={isAuthLoading}
              className="w-full py-3 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 font-bold rounded-xl shadow-sm transition-all text-sm flex items-center justify-center space-x-3 mb-4"
            >
              <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-4 h-4" alt="Google" />
              <span>{isSignUp ? 'Sign up with Google' : 'Log in with Google'}</span>
            </button>

            <div className="relative my-4 sm:my-6 text-center">
              <hr className="border-gray-200" />
              <span className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-3 sm:px-4 text-[10px] font-bold text-gray-500 uppercase">Or continue with email</span>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3 sm:space-y-4">
              {authError && (
                <div className="p-3 bg-red-50 text-red-700 rounded-xl text-xs sm:text-sm font-semibold border border-red-200">
                  {authError}
                </div>
              )}

              {isSignUp && (
                <div>
                  <label htmlFor="account-auth-name" className="block text-xs font-semibold text-gray-700 uppercase mb-1">Full Name</label>
                  <input
                    id="account-auth-name"
                    type="text"
                    required
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    placeholder="e.g. Aman Sharma"
                    className="w-full px-4 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label htmlFor="account-auth-email" className="block text-xs font-semibold text-gray-700 uppercase mb-1">Email</label>
                <input
                  id="account-auth-email"
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="user@example.com"
                  className="w-full px-4 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="account-auth-password" className="block text-xs font-semibold text-gray-700 uppercase mb-1">Password</label>
                <input
                  id="account-auth-password"
                  type="password"
                  required
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isAuthLoading}
                className={`w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md transition-colors text-sm ${isAuthLoading ? 'opacity-70 cursor-not-allowed' : ''}`}
              >
                {isAuthLoading ? 'Please wait...' : isSignUp ? 'Create Account' : 'Log In'}
              </button>

              <div className="text-center text-xs sm:text-sm text-gray-600 pt-2">
                {isSignUp ? 'Already have an account?' : "Don't have an account?"}{' '}
                <button
                  type="button"
                  onClick={() => setIsSignUp(!isSignUp)}
                  className="text-blue-600 font-bold underline"
                >
                  {isSignUp ? 'Log In' : 'Sign Up'}
                </button>
              </div>
            </form>
          </div>
        )}

      </div>
    </div>
  );
}
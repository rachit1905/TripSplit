import React, { useState, useEffect, useRef } from 'react';
import { Users, Key, LogIn, UserPlus, Compass, ArrowRight, X, Trash2, FolderOpen, AlertCircle, CheckCircle2 } from 'lucide-react';
import { auth, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile, signInWithPopup, GoogleAuthProvider, sendEmailVerification, signOut } from '../firebase/config';

export default function JoinTripModal({ 
  isOpen, 
  onClose, 
  onJoinTripWithCode, 
  onCreateNewTrip, 
  userTrips = [], 
  onLoadTrip, 
  onDeleteTrip,
  defaultActiveTab = 'join',
  user
}) {
  const [activeTab, setActiveTab] = useState(defaultActiveTab);
  const [joinCode, setJoinCode] = useState('');
  
  // Trip creation states
  const [tripName, setTripName] = useState('');
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState('2026-03-01');
  const [endDate, setEndDate] = useState('2026-03-06');
  const [baseCurrency, setBaseCurrency] = useState('₹');

  // Auth states
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [isSignUp, setIsSignUp] = useState(true);
  const [authError, setAuthError] = useState('');
  const [isAuthLoading, setIsAuthLoading] = useState(false);

  const prevIsOpenRef = useRef(isOpen);
  const prevDefaultTabRef = useRef(defaultActiveTab);

  const isUserVerified = user?.emailVerified || user?.providerData?.some(p => p.providerId === 'google.com');

  // Sync activeTab when modal opens or defaultActiveTab changes while open
  useEffect(() => {
    const wasClosed = !prevIsOpenRef.current;
    const tabChanged = prevDefaultTabRef.current !== defaultActiveTab;
    
    if (isOpen && (wasClosed || tabChanged)) {
      setActiveTab(defaultActiveTab);
    }
    
    prevIsOpenRef.current = isOpen;
    prevDefaultTabRef.current = defaultActiveTab;
  }, [isOpen, defaultActiveTab]);

  if (!isOpen) return null;

  const handleJoinSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      alert("Please sign in to join a trip!");
      setActiveTab('auth');
      return;
    }
    if (!isUserVerified) {
      alert("Please verify your email address before joining trips. Check your inbox for the verification link.");
      return;
    }
    if (!joinCode.trim()) return;

    await onJoinTripWithCode(joinCode.toUpperCase());
    onClose();
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      alert("Please sign in to create a trip!");
      setActiveTab('auth');
      return;
    }
    if (!isUserVerified) {
      alert("Please verify your email address before creating trips. Check your inbox for the verification link.");
      return;
    }
    if (!tripName.trim() || !origin.trim() || !destination.trim()) return;

    await onCreateNewTrip({
      name: tripName,
      origin,
      destination,
      startDate,
      endDate,
      baseCurrency
    });
    onClose();
  };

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
          alert("Account created successfully! A verification email has been sent to your inbox. Please verify your email before creating or joining trips.");
        } catch (verifErr) {
          console.warn("Email verification could not be sent:", verifErr);
          alert("Account created successfully! Please verify your email before creating or joining trips.");
        }
      } else {
        await signInWithEmailAndPassword(auth, authEmail, authPassword);
        alert("Logged in successfully!");
      }
      setActiveTab('join');
    } catch (err) {
      setAuthError(err.message || 'Authentication error');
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
      alert("Signed in with Google successfully!");
      setActiveTab('join');
    } catch (err) {
      setAuthError(err.message || 'Google authentication error');
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!user) return;
    try {
      await sendEmailVerification(user);
      alert("Verification email sent! Check your inbox.");
    } catch (err) {
      alert("Failed to send verification: " + err.message);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    onClose();
  };

  // Render account header showing verification status
  const renderAccountHeader = () => {
    if (!user) return null;
    
    const isGoogleUser = user.providerData?.some(p => p.providerId === 'google.com');
    
    return (
      <div className="mb-4 p-4 bg-gray-50 rounded-xl border border-gray-100">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full flex items-center justify-center text-white text-sm font-bold">
            {user.displayName?.[0] || user.email?.[0]?.toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-gray-900 truncate text-sm">{user.displayName || 'User'}</p>
            <p className="text-xs text-gray-500 truncate">{user.email}</p>
          </div>
          {isUserVerified ? (
            <CheckCircle2 className="w-5 h-5 text-green-500" title="Email Verified" />
          ) : (
            <AlertCircle className="w-5 h-5 text-amber-500" title="Email Not Verified" />
          )}
        </div>
        
        {!isUserVerified && !isGoogleUser && (
          <button
            onClick={handleResendVerification}
            disabled={isAuthLoading}
            className="mt-3 w-full text-xs text-amber-600 hover:text-amber-700 font-medium flex items-center justify-center space-x-1"
          >
            <span>Resend verification email</span>
          </button>
        )}
        
        {isGoogleUser && (
          <p className="mt-2 text-xs text-emerald-600 font-medium flex items-center justify-center space-x-1">
            <CheckCircle2 className="w-3 h-3" />
            <span>Signed in with Google - verified</span>
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 animate-in fade-in zoom-in duration-200 relative">
        
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 p-1 rounded-lg"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Tab Headers */}
        <div className="flex border-b border-gray-100 mb-6 font-semibold text-[10px] sm:text-xs">
          <button
            onClick={() => setActiveTab('join')}
            className={`flex-1 py-3 border-b-2 text-center transition-colors ${
              activeTab === 'join' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            Join Trip
          </button>
          <button
            onClick={() => setActiveTab('create')}
            className={`flex-1 py-3 border-b-2 text-center transition-colors ${
              activeTab === 'create' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            Create Trip
          </button>
          <button
            onClick={() => setActiveTab('my-trips')}
            className={`flex-1 py-3 border-b-2 text-center transition-colors ${
              activeTab === 'my-trips' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            My Trips
          </button>
          <button
            onClick={() => setActiveTab('auth')}
            className={`flex-1 py-3 border-b-2 text-center transition-colors ${
              activeTab === 'auth' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            Account
          </button>
        </div>

        {/* Account Header (shown in all tabs when logged in) */}
        {user && activeTab !== 'auth' && renderAccountHeader()}

        {/* Tab 1: Join Trip with Code */}
        {activeTab === 'join' && (
          <form onSubmit={handleJoinSubmit} className="space-y-4 text-center">
            <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-2">
              <Users className="w-8 h-8" />
            </div>
            <h3 className="font-bold text-gray-900">Join a Trip</h3>
            <p className="text-xs text-gray-500">Enter the unique trip code to join your group.</p>
            
            <div className="text-left mt-4">
              <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1 tracking-wider">Join Code</label>
              <input
                type="text"
                required
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="e.g. RAJ2026"
                className="w-full px-4 py-3 border border-gray-200 rounded-xl font-mono text-center tracking-[0.3em] text-xl font-black uppercase focus:ring-2 focus:ring-blue-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            {user ? (
              isUserVerified ? (
                <div className="p-3 bg-gray-50 rounded-xl flex items-center space-x-3 text-left border border-gray-100">
                  <div className="w-10 h-10 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-sm">
                    {user.displayName?.[0] || user.email?.[0]?.toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-gray-900 truncate">Joining as {user.displayName || user.email?.split('@')[0]}</div>
                    <div className="text-[10px] text-gray-500 truncate">{user.email}</div>
                  </div>
                </div>
              ) : (
                <div className="p-4 bg-amber-50 text-amber-700 rounded-xl text-xs font-semibold border border-amber-100 flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>Verify your email to join trips. <button onClick={handleResendVerification} className="underline ml-1">Resend</button></span>
                </div>
              )
            ) : (
              <div className="p-4 bg-blue-50 text-blue-700 rounded-xl text-xs font-semibold border border-blue-100 flex items-center space-x-2">
                <LogIn className="w-4 h-4 flex-shrink-0" />
                <span>Please sign in to join a trip.</span>
              </div>
            )}

            <button
              type="submit"
              disabled={!user || !isUserVerified}
              className={`w-full py-4 rounded-xl font-bold shadow-lg transition-all flex items-center justify-center space-x-2 text-sm ${
                user && isUserVerified ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-200' : 'bg-gray-200 text-gray-400 cursor-not-allowed'
              }`}
            >
              <span>Join Group Trip</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {/* Tab 2: Create Trip */}
        {activeTab === 'create' && (
          <form onSubmit={handleCreateSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Trip Name</label>
              <input
                type="text"
                required
                value={tripName}
                onChange={(e) => setTripName(e.target.value)}
                placeholder="e.g. Goa Beach Vacation 2026"
                className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Origin</label>
                <input
                  type="text"
                  required
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  placeholder="e.g. Mumbai"
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Destination</label>
                <input
                  type="text"
                  required
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="e.g. Goa"
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={!user || !isUserVerified}
              className={`w-full py-3 rounded-xl font-bold shadow-md transition-colors text-sm flex items-center justify-center space-x-2 ${
                user && isUserVerified ? 'bg-indigo-600 hover:bg-indigo-700 text-white' : 'bg-gray-200 text-gray-400 cursor-not-allowed'
              }`}
            >
              <span>Create New Trip</span>
              <Compass className="w-4 h-4" />
            </button>
            
            {!user && (
              <p className="text-[10px] text-center text-blue-600 font-medium">Please sign in to create a trip.</p>
            )}
            {user && !isUserVerified && (
              <div className="p-3 bg-amber-50 text-amber-700 rounded-xl text-xs font-semibold border border-amber-100 text-center">
                Verify your email to create trips.
              </div>
            )}
          </form>
        )}

        {/* Tab 3: My Trips */}
        {activeTab === 'my-trips' && (
          <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
            <h3 className="text-xs font-semibold text-gray-700 uppercase mb-2">Your Saved Trips</h3>
            {!user ? (
               <div className="text-center py-10">
                 <LogIn className="w-10 h-10 text-gray-200 mx-auto mb-2" />
                 <p className="text-sm text-gray-500">Sign in to see your trips.</p>
                 <button onClick={() => setActiveTab('auth')} className="text-xs text-blue-600 font-bold mt-2">Go to Login</button>
               </div>
            ) : userTrips.length === 0 ? (
              <div className="text-center py-10">
                <FolderOpen className="w-10 h-10 text-gray-200 mx-auto mb-2" />
                <p className="text-sm text-gray-500">No trips created yet.</p>
                <button onClick={() => setActiveTab('create')} className="text-xs text-blue-600 font-bold mt-2">Create your first trip</button>
              </div>
            ) : (
              userTrips.map(trip => (
                <div key={trip.id} className="p-3 border border-gray-100 bg-gray-50 rounded-xl flex items-center justify-between group hover:border-blue-200 transition-colors">
                  <button 
                    onClick={() => { onLoadTrip(trip.id); onClose(); }}
                    className="flex-1 text-left min-w-0"
                  >
                    <div className="font-bold text-gray-900 text-sm truncate">{trip.name}</div>
                    <div className="text-[10px] text-gray-500 truncate">{trip.origin} → {trip.destination}</div>
                  </button>
                  <button 
                    onClick={(e) => { e.stopPropagation(); onDeleteTrip(trip.id); }}
                    className="p-1.5 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 4: Account */}
        {activeTab === 'auth' && (
          <div className="space-y-4">
            {user ? (
              // Logged in view
              <div className="space-y-4">
                <div className="text-center mb-2">
                  <div className="w-16 h-16 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-3">
                    <span className="text-2xl font-bold text-white">{user.displayName?.[0] || user.email?.[0]?.toUpperCase()}</span>
                  </div>
                  <h3 className="font-bold text-gray-900">{user.displayName || 'User'}</h3>
                  <p className="text-xs text-gray-500">{user.email}</p>
                </div>

                {renderAccountHeader()}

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
                <div className="text-center mb-6">
                  <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-xl flex items-center justify-center mx-auto mb-3">
                    <LogIn className="w-6 h-6" />
                  </div>
                  <h3 className="font-bold text-gray-900">{isSignUp ? 'Create Account' : 'Welcome Back'}</h3>
                  <p className="text-xs text-gray-500">{isSignUp ? 'Join TripSplit to start planning with friends.' : 'Log in to access your planned trips.'}</p>
                </div>

                <button
                  onClick={handleGoogleSignIn}
                  disabled={isAuthLoading}
                  className="w-full py-3 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 font-bold rounded-xl shadow-sm transition-all text-sm flex items-center justify-center space-x-3 mb-4"
                >
                  <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-4 h-4" alt="Google" />
                  <span>{isSignUp ? 'Sign up with Google' : 'Log in with Google'}</span>
                </button>

                <div className="relative my-6 text-center">
                  <hr className="border-gray-200" />
                  <span className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-4 text-[10px] font-bold text-gray-400 uppercase">Or continue with email</span>
                </div>

                <form onSubmit={handleAuthSubmit} className="space-y-4">
                  {authError && (
                    <div className="p-3 bg-red-50 text-red-700 rounded-xl text-xs font-semibold border border-red-200">
                      {authError}
                    </div>
                  )}

                  {isSignUp && (
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Full Name</label>
                      <input
                        type="text"
                        required
                        value={authName}
                        onChange={(e) => setAuthName(e.target.value)}
                        placeholder="e.g. Aman Sharma"
                        className="w-full px-4 py-2 border border-gray-300 rounded-xl text-sm"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Email</label>
                    <input
                      type="email"
                      required
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      placeholder="user@example.com"
                      className="w-full px-4 py-2 border border-gray-300 rounded-xl text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Password</label>
                    <input
                      type="password"
                      required
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-4 py-2 border border-gray-300 rounded-xl text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isAuthLoading}
                    className={`w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md transition-colors text-sm ${isAuthLoading ? 'opacity-70 cursor-not-allowed' : ''}`}
                  >
                    {isAuthLoading ? 'Please wait...' : isSignUp ? 'Create Account' : 'Log In'}
                  </button>

                  <div className="text-center text-xs text-gray-600 pt-2">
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
        )}

      </div>
    </div>
  );
}
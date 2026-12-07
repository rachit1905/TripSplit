import React, { useState, useEffect } from 'react';
import { Users, Key, LogIn, UserPlus, Compass, ArrowRight, X, Trash2, FolderOpen } from 'lucide-react';
import { auth, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile } from '../firebase/config';

export default function JoinTripModal({ 
  isOpen, 
  onClose, 
  onJoinTripWithCode, 
  onCreateNewTrip, 
  userTrips = [], 
  onLoadTrip, 
  onDeleteTrip,
  defaultActiveTab = 'join'
}) {
  const [activeTab, setActiveTab] = useState(defaultActiveTab);
  const [joinCode, setJoinCode] = useState('');
  const [joinName, setJoinName] = useState('');
  const [joinEmail, setJoinEmail] = useState('');
  const [tripName, setTripName] = useState('');
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState('2026-03-01');
  const [endDate, setEndDate] = useState('2026-03-06');
  const [baseCurrency, setBaseCurrency] = useState('₹');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [isSignUp, setIsSignUp] = useState(true);
  const [authError, setAuthError] = useState('');

  // Sync with defaultActiveTab when modal opens
  useEffect(() => {
    if (isOpen) {
      setActiveTab(defaultActiveTab);
    }
  }, [isOpen, defaultActiveTab]);

  if (!isOpen) return null;

  const handleJoinSubmit = async (e) => {
    e.preventDefault();
    if (!joinCode.trim() || !joinName.trim()) return;

    await onJoinTripWithCode(joinCode.toUpperCase(), {
      name: joinName,
      email: joinEmail || `${joinName.toLowerCase().replace(/\s+/g, '')}@example.com`,
      role: 'member',
      intervals: [
        {
          intervalId: 'int_' + Math.random().toString(36).substr(2, 6),
          joinedAt: new Date().toISOString(),
          leftAt: null
        }
      ]
    });
    onClose();
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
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
    try {
      if (isSignUp) {
        const res = await createUserWithEmailAndPassword(auth, authEmail, authPassword);
        if (authName) {
          await updateProfile(res.user, { displayName: authName });
        }
        alert("Account created successfully!");
      } else {
        await signInWithEmailAndPassword(auth, authEmail, authPassword);
        alert("Logged in successfully!");
      }
      setActiveTab('join');
    } catch (err) {
      setAuthError(err.message || 'Authentication error');
    }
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

        {/* Tab 1: Join Trip with Code */}
        {activeTab === 'join' && (
          <form onSubmit={handleJoinSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Trip Join Code</label>
              <input
                type="text"
                required
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="e.g. RAJ2026"
                className="w-full px-4 py-2 border border-gray-300 rounded-xl font-mono text-center tracking-widest text-lg font-bold uppercase focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Your Full Name</label>
              <input
                type="text"
                required
                value={joinName}
                onChange={(e) => setJoinName(e.target.value)}
                placeholder="e.g. Neha Sharma"
                className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md transition-colors text-sm flex items-center justify-center space-x-2"
            >
              <span>Join Trip Now</span>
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
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md transition-colors text-sm flex items-center justify-center space-x-2"
            >
              <span>Create New Trip</span>
              <Compass className="w-4 h-4" />
            </button>
          </form>
        )}

        {/* Tab 3: My Trips */}
        {activeTab === 'my-trips' && (
          <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
            <h3 className="text-xs font-semibold text-gray-700 uppercase mb-2">Saved Trips</h3>
            {userTrips.length === 0 ? (
              <div className="text-center py-10">
                <FolderOpen className="w-10 h-10 text-gray-200 mx-auto mb-2" />
                <p className="text-sm text-gray-500">No trips created yet.</p>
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
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md transition-colors text-sm"
            >
              {isSignUp ? 'Create Firebase Account' : 'Log In'}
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
        )}

      </div>
    </div>
  );
}
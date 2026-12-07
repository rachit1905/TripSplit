import React, { useState, useEffect, useRef } from 'react';
import { Users, Key, LogIn, UserPlus, Compass, ArrowRight, X, Trash2, FolderOpen, AlertCircle, CheckCircle2, Plus, Calendar } from 'lucide-react';
import { auth, signOut } from '../firebase/config';
import { useToast } from '../context/ToastContext';

// Helper to get today's date and 7 days from now in YYYY-MM-DD format
const getDefaultDates = () => {
  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];
  const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
  const nextWeekStr = nextWeek.toISOString().split('T')[0];
  return { todayStr, nextWeekStr };
};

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
  const [baseCurrency, setBaseCurrency] = useState('₹');
  
  const { todayStr, nextWeekStr } = getDefaultDates();
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(nextWeekStr);

  const { showToast } = useToast();

  const prevIsOpenRef = useRef(isOpen);
  const prevDefaultTabRef = useRef(defaultActiveTab);

  const isUserVerified = user?.emailVerified || user?.providerData?.some(p => p.providerId === 'google.com');
  const isGoogleUser = user?.providerData?.some(p => p.providerId === 'google.com');

  // Sync activeTab when modal opens or defaultActiveTab changes while open
  useEffect(() => {
    const wasClosed = !prevIsOpenRef.current;
    const tabChanged = prevDefaultTabRef.current !== defaultActiveTab;
    
    if (isOpen && (wasClosed || tabChanged)) {
      setActiveTab(defaultActiveTab);
      // Reset dates to defaults when opening Create tab
      if (defaultActiveTab === 'create') {
        const { todayStr, nextWeekStr } = getDefaultDates();
        setStartDate(todayStr);
        setEndDate(nextWeekStr);
      }
    }
    
    prevIsOpenRef.current = isOpen;
    prevDefaultTabRef.current = defaultActiveTab;
  }, [isOpen, defaultActiveTab]);

  if (!isOpen) return null;

  const handleJoinSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      showToast("Please sign in to join a trip!", 'warning');
      return;
    }
    if (!isUserVerified) {
      showToast("Please verify your email address before joining trips.", 'warning');
      return;
    }
    if (!joinCode.trim()) return;

    await onJoinTripWithCode(joinCode.toUpperCase());
    onClose();
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      showToast("Please sign in to create a trip!", 'warning');
      return;
    }
    if (!isUserVerified) {
      showToast("Please verify your email address before creating trips.", 'warning');
      return;
    }
    if (!tripName.trim() || !origin.trim() || !destination.trim()) return;
    if (!startDate || !endDate) {
      showToast("Please select both start and end dates.", 'warning');
      return;
    }
    if (new Date(endDate) < new Date(startDate)) {
      showToast("End date must be after start date.", 'warning');
      return;
    }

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

  // Render verification status banner
  const renderVerificationBanner = () => {
    if (!user) return null;
    
    if (isUserVerified) return null;
    
    return (
      <div className="p-4 bg-amber-50 text-amber-700 rounded-xl text-xs font-semibold border border-amber-100 flex items-center space-x-2 mb-4">
        <AlertCircle className="w-4 h-4 flex-shrink-0" />
        <span>Verify your email to create/join trips.</span>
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

        {/* Tab Headers - Only Join, Create, My Trips */}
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
        </div>

        {/* Verification Banner */}
        {renderVerificationBanner()}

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
              ) : null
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

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Start Date</label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">End Date</label>
                <input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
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

      </div>
    </div>
  );
}
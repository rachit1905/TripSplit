import React, { useState, useEffect, useRef } from 'react';
import { Users, Key, LogIn, UserPlus, Compass, ArrowRight, X, AlertCircle, CheckCircle2, Plus, Calendar } from 'lucide-react';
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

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
    if (submittingRef.current) return;
    if (!user) {
      showToast("Please sign in to join a trip!", 'warning');
      return;
    }
    if (!isUserVerified) {
      showToast("Please verify your email address before joining trips.", 'warning');
      return;
    }
    if (!joinCode.trim()) return;

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      await onJoinTripWithCode(joinCode.toUpperCase());
      onClose();
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;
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

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      await onCreateNewTrip({
        name: tripName,
        origin,
        destination,
        startDate,
        endDate,
        baseCurrency
      });
      onClose();
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-2 sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-4 sm:p-6 animate-in fade-in zoom-in duration-200 relative max-h-[90vh] overflow-y-auto sm:max-h-[calc(100vh-2rem)] mx-auto">
        
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 p-1 rounded-lg"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Tab Headers - Join Trip & Create Trip */}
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
                  <div className="w-10 h-10 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0">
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
              disabled={!user || !isUserVerified || isSubmitting}
              className={`w-full py-4 rounded-xl font-bold shadow-lg transition-all flex items-center justify-center space-x-2 text-sm ${
                user && isUserVerified && !isSubmitting ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-200' : 'bg-gray-200 text-gray-400 cursor-not-allowed'
              }`}
            >
              <span>{isSubmitting ? 'Joining...' : 'Join Group Trip'}</span>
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
              disabled={!user || !isUserVerified || isSubmitting}
              className={`w-full py-3 rounded-xl font-bold shadow-md transition-colors text-sm flex items-center justify-center space-x-2 ${
                user && isUserVerified && !isSubmitting ? 'bg-indigo-600 hover:bg-indigo-700 text-white' : 'bg-gray-200 text-gray-400 cursor-not-allowed'
              }`}
            >
              <span>{isSubmitting ? 'Creating...' : 'Create New Trip'}</span>
              <Compass className="w-4 h-4" />
            </button>
            
            {!user && (
              <p className="text-[10px] text-center text-blue-600 font-medium">Please sign in to create a trip.</p>
            )}
          </form>
        )}

      </div>
    </div>
  );
}
import React, { useState, useEffect, useRef } from 'react';
import { Users, LogIn, Compass, ArrowRight, X, AlertCircle, Save } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { useModalFocusTrap } from '../utils/useModalFocusTrap';

const CURRENCIES = [
  { symbol: '₹', label: '₹ INR' },
  { symbol: '$', label: '$ USD' },
  { symbol: '€', label: '€ EUR' },
  { symbol: '£', label: '£ GBP' }
];

const getDefaultDates = () => {
  const today = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const formatLocal = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayStr = formatLocal(today);
  const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
  const nextWeekStr = formatLocal(nextWeek);
  return { todayStr, nextWeekStr };
};

export default function JoinTripModal({
  isOpen,
  onClose,
  onJoinTripWithCode,
  onCreateNewTrip,
  onUpdateTrip,
  editingTrip = null,
  initialJoinCode = '',
  defaultActiveTab = 'join',
  user
}) {
  const [activeTab, setActiveTab] = useState(defaultActiveTab);
  const [joinCode, setJoinCode] = useState('');

  // Trip creation / editing states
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
  const modalPanelRef = useRef(null);

  useModalFocusTrap(isOpen, modalPanelRef);

  const isUserVerified = user?.emailVerified || user?.providerData?.some(p => p.providerId === 'google.com');

  // Sync form state when modal opens, switches mode, or receives an invite code
  useEffect(() => {
    const wasClosed = !prevIsOpenRef.current;
    const tabChanged = prevDefaultTabRef.current !== defaultActiveTab;

    if (isOpen) {
      if (editingTrip) {
        setActiveTab('create');
        setTripName(editingTrip.name || '');
        setOrigin(editingTrip.origin || '');
        setDestination(editingTrip.destination || '');
        setBaseCurrency(editingTrip.baseCurrency || '₹');
        const defaults = getDefaultDates();
        setStartDate(editingTrip.startDate || defaults.todayStr);
        setEndDate(editingTrip.endDate || defaults.nextWeekStr);
      } else if (wasClosed || tabChanged) {
        setActiveTab(defaultActiveTab);
        if (defaultActiveTab === 'join' && initialJoinCode) {
          setJoinCode(initialJoinCode);
        }
        if (defaultActiveTab === 'create') {
          const defaults = getDefaultDates();
          setTripName('');
          setOrigin('');
          setDestination('');
          setBaseCurrency('₹');
          setStartDate(defaults.todayStr);
          setEndDate(defaults.nextWeekStr);
        }
      } else if (initialJoinCode && !joinCode) {
        setJoinCode(initialJoinCode);
      }
    }

    prevIsOpenRef.current = isOpen;
    prevDefaultTabRef.current = defaultActiveTab;
  }, [isOpen, defaultActiveTab, editingTrip, initialJoinCode, joinCode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !submittingRef.current) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSafeClose = () => {
    if (submittingRef.current) return;
    onClose();
  };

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
      const joined = await onJoinTripWithCode(joinCode.trim().toUpperCase());
      if (joined !== false) {
        setJoinCode('');
        onClose();
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleCreateOrEditSubmit = async (e) => {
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
      showToast("End date must be on or after start date.", 'warning');
      return;
    }

    const payload = {
      name: tripName.trim(),
      origin: origin.trim(),
      destination: destination.trim(),
      startDate,
      endDate,
      baseCurrency
    };

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const ok = editingTrip
        ? await onUpdateTrip(editingTrip.id, payload)
        : await onCreateNewTrip(payload);

      if (ok !== false) {
        if (!editingTrip) {
          setTripName('');
          setOrigin('');
          setDestination('');
        }
        onClose();
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4"
      onClick={handleSafeClose}
      role="dialog"
      aria-modal="true"
      aria-label={editingTrip ? 'Edit Trip Details' : activeTab === 'join' ? 'Join a Trip' : 'Create a Trip'}
    >
      <div
        ref={modalPanelRef}
        tabIndex={-1}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-4 sm:p-6 relative max-h-[90vh] overflow-y-auto mx-auto focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={handleSafeClose}
          disabled={isSubmitting}
          aria-label="Close modal"
          className="absolute top-3.5 right-3.5 text-gray-400 hover:text-gray-600 p-1.5 rounded-lg disabled:opacity-50"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header / Tabs */}
        {editingTrip ? (
          <div className="mb-5 pr-8">
            <h3 className="text-lg font-bold text-gray-900">Edit Trip Details</h3>
            <p className="text-xs text-gray-500 mt-0.5">Update trip info, dates, or base currency.</p>
          </div>
        ) : (
          <div className="flex border-b border-gray-100 mb-5 font-semibold text-xs pr-6">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setActiveTab('join')}
              className={`flex-1 py-3 border-b-2 text-center transition-colors ${
                activeTab === 'join' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-800'
              }`}
            >
              Join Trip
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setActiveTab('create')}
              className={`flex-1 py-3 border-b-2 text-center transition-colors ${
                activeTab === 'create' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-800'
              }`}
            >
              Create Trip
            </button>
          </div>
        )}

        {/* Verification Banner */}
        {user && !isUserVerified && (
          <div className="p-3.5 bg-amber-50 text-amber-700 rounded-xl text-xs font-semibold border border-amber-100 flex items-center space-x-2 mb-4">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>Verify your email to create/join trips.</span>
          </div>
        )}

        {/* Tab 1: Join Trip with Code */}
        {!editingTrip && activeTab === 'join' && (
          <form onSubmit={handleJoinSubmit} className="space-y-4 text-center">
            <div className="w-14 h-14 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-1">
              <Users className="w-7 h-7" />
            </div>
            <h3 className="font-bold text-gray-900">Join a Trip</h3>
            <p className="text-xs text-gray-500">Enter the unique trip code to join your group.</p>

            <div className="text-left mt-3">
              <label htmlFor="join-trip-code" className="block text-[10px] font-bold text-gray-600 uppercase mb-1 tracking-wider">Join Code</label>
              <input
                id="join-trip-code"
                type="text"
                required
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="e.g. RAJ2026"
                className="w-full px-4 py-3 border border-gray-200 rounded-xl font-mono text-center tracking-[0.2em] text-lg sm:text-xl font-black uppercase focus:ring-2 focus:ring-blue-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            {user ? (
              isUserVerified ? (
                <div className="p-3 bg-gray-50 rounded-xl flex items-center space-x-3 text-left border border-gray-100">
                  <div className="w-10 h-10 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0">
                    {user.displayName?.[0] || user.email?.[0]?.toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-gray-900 truncate">
                      Joining as {user.displayName || user.email?.split('@')[0]}
                    </div>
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
              className={`w-full py-3.5 rounded-xl font-bold shadow-lg transition-all flex items-center justify-center space-x-2 text-sm ${
                user && isUserVerified && !isSubmitting
                  ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-200'
                  : 'bg-gray-200 text-gray-400 cursor-not-allowed'
              }`}
            >
              <span>{isSubmitting ? 'Joining...' : 'Join Group Trip'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {/* Tab 2: Create / Edit Trip */}
        {(editingTrip || activeTab === 'create') && (
          <form onSubmit={handleCreateOrEditSubmit} className="space-y-4">
            <div>
              <label htmlFor="create-trip-name" className="block text-xs font-semibold text-gray-700 uppercase mb-1">Trip Name</label>
              <input
                id="create-trip-name"
                type="text"
                required
                value={tripName}
                onChange={(e) => setTripName(e.target.value)}
                placeholder="e.g. Goa Beach Vacation 2026"
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="create-trip-origin" className="block text-xs font-semibold text-gray-700 uppercase mb-1">Origin</label>
                <input
                  id="create-trip-origin"
                  type="text"
                  required
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  placeholder="e.g. Mumbai"
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="create-trip-destination" className="block text-xs font-semibold text-gray-700 uppercase mb-1">Destination</label>
                <input
                  id="create-trip-destination"
                  type="text"
                  required
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="e.g. Goa"
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="create-trip-start-date" className="block text-xs font-semibold text-gray-700 uppercase mb-1">Start Date</label>
                <input
                  id="create-trip-start-date"
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="create-trip-end-date" className="block text-xs font-semibold text-gray-700 uppercase mb-1">End Date</label>
                <input
                  id="create-trip-end-date"
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Base Currency</label>
              <div className="grid grid-cols-4 gap-2">
                {CURRENCIES.map((c) => (
                  <button
                    key={c.symbol}
                    type="button"
                    onClick={() => setBaseCurrency(c.symbol)}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border transition-colors ${
                      baseCurrency === c.symbol
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={!user || !isUserVerified || isSubmitting}
              className={`w-full py-3.5 rounded-xl font-bold shadow-md transition-colors text-sm flex items-center justify-center space-x-2 ${
                user && isUserVerified && !isSubmitting
                  ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                  : 'bg-gray-200 text-gray-400 cursor-not-allowed'
              }`}
            >
              <span>
                {isSubmitting
                  ? (editingTrip ? 'Saving...' : 'Creating...')
                  : (editingTrip ? 'Save Trip Changes' : 'Create New Trip')}
              </span>
              {editingTrip ? <Save className="w-4 h-4" /> : <Compass className="w-4 h-4" />}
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

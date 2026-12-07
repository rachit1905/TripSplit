import React, { useState, useRef, useEffect } from 'react';
import {
  Compass,
  Users,
  MapPin,
  Receipt,
  BarChart3,
  Copy,
  Check,
  LogOut,
  Share2,
  ChevronDown,
  Trash2,
  FolderOpen,
  Plus,
  LogIn,
  AlertCircle,
  Edit3,
  Link2
} from 'lucide-react';
import { useToast } from '../context/ToastContext';

export default function Navbar({
  trip,
  members,
  currentTab,
  setCurrentTab,
  onOpenJoinModal,
  onOpenEditTrip,
  onOpenAccountModal,
  user,
  onSignOut,
  userTrips = [],
  tripStatusMap = {},
  onHandleLoadTrip,
  onHandleDeleteTrip,
  onHandleLeaveTrip,
  onHandleRemoveFromMyTrips
}) {
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isTripMenuOpen, setIsTripMenuOpen] = useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [isMobileActionMenuOpen, setIsMobileActionMenuOpen] = useState(false);

  const tripMenuRef = useRef(null);
  const accountMenuRef = useRef(null);
  const mobileActionMenuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (tripMenuRef.current && !tripMenuRef.current.contains(event.target)) {
        setIsTripMenuOpen(false);
      }
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target)) {
        setIsAccountMenuOpen(false);
      }
      if (mobileActionMenuRef.current && !mobileActionMenuRef.current.contains(event.target)) {
        setIsMobileActionMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const copyJoinCode = () => {
    if (!trip?.joinCode) return;
    navigator.clipboard.writeText(trip.joinCode);
    setCopied(true);
    showToast(`Join code ${trip.joinCode} copied!`, 'success', 2000);
    setTimeout(() => setCopied(false), 2000);
  };

  const copyInviteLink = () => {
    if (!trip?.joinCode) return;
    const url = `${window.location.origin}${window.location.pathname}?join=${encodeURIComponent(trip.joinCode)}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    showToast('Invite link copied!', 'success', 2000);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const isUserVerified = user?.emailVerified || user?.providerData?.some(p => p.providerId === 'google.com');

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-40 shadow-sm">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-14 sm:h-16 gap-2">
          {/* Logo & Trip Selector */}
          <div className="flex items-center space-x-2 sm:space-x-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setCurrentTab('route')}
              className="flex items-center space-x-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-2.5 sm:px-3 py-2 rounded-xl shadow-md flex-shrink-0"
              aria-label="TripSplit Home"
            >
              <Compass className="w-5 h-5 sm:w-6 sm:h-6" />
              <span className="font-bold text-base sm:text-lg tracking-wide hidden sm:inline">TripSplit</span>
            </button>

            {user && (
              <div ref={tripMenuRef} className="relative min-w-0 flex-1 max-w-xs sm:max-w-sm">
                <button
                  type="button"
                  onClick={() => setIsTripMenuOpen(!isTripMenuOpen)}
                  aria-expanded={isTripMenuOpen}
                  aria-label="Select trip"
                  className="flex items-center space-x-1.5 sm:space-x-2 px-2 sm:px-3 py-1.5 hover:bg-gray-50 rounded-xl transition-colors border border-transparent hover:border-gray-200 min-w-0 w-full"
                >
                  <div className="flex flex-col text-left min-w-0 flex-1">
                    <div className="flex items-center space-x-1.5">
                      <span className="font-bold text-gray-900 text-xs sm:text-sm truncate">
                        {trip?.name || "Select a Trip"}
                      </span>
                      <ChevronDown className={`w-4 h-4 text-gray-500 transition-transform flex-shrink-0 ${isTripMenuOpen ? 'rotate-180' : ''}`} />
                    </div>
                    {trip && (
                      <span className="text-[10px] text-gray-500 truncate">
                        {trip.origin} → {trip.destination}
                      </span>
                    )}
                  </div>
                  {trip?.joinCode && (
                    <div className="hidden md:block ml-2 px-2 py-1 bg-gray-100 rounded-lg text-xs font-mono text-gray-700 border border-gray-200 flex-shrink-0">
                      {trip.joinCode}
                    </div>
                  )}
                </button>

                {isTripMenuOpen && (
                  <div className="absolute top-full mt-2 left-0 w-72 max-w-[calc(100vw-1.5rem)] bg-white border border-gray-100 rounded-2xl shadow-2xl py-3 z-50">
                    <div className="px-4 mb-2 flex items-center justify-between">
                      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">My Trips</span>
                      <button
                        type="button"
                        onClick={() => { onOpenJoinModal('join'); setIsTripMenuOpen(false); }}
                        className="text-[11px] font-bold text-blue-600 hover:underline"
                      >
                        + Create / Join
                      </button>
                    </div>

                    <div className="max-h-64 overflow-y-auto px-2 space-y-1">
                      {userTrips.length === 0 ? (
                        <div className="text-center py-6">
                          <FolderOpen className="w-8 h-8 text-gray-300 mx-auto mb-1" />
                          <p className="text-xs text-gray-400">No saved trips</p>
                        </div>
                      ) : (
                        userTrips.map(t => {
                          const isCreator = !t.creatorUid || t.creatorUid === user.uid;
                          const hasLeft = Array.isArray(t.leftUids) && t.leftUids.includes(user.uid);
                          const status = tripStatusMap[t.id] || { isAllSettled: false, hasEnded: false };
                          const canCreatorDelete = isCreator && status.hasEnded && status.isAllSettled;
                          return (
                            <div
                              key={t.id}
                              className={`group flex items-center justify-between p-2 rounded-xl transition-colors ${
                                trip?.id === t.id ? 'bg-blue-50 border border-blue-100' : 'hover:bg-gray-50 border border-transparent'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => { onHandleLoadTrip(t.id); setIsTripMenuOpen(false); }}
                                className="flex-1 text-left min-w-0 pr-1"
                              >
                                <div className="flex items-center space-x-1.5 min-w-0">
                                  <span className={`font-bold text-xs truncate ${trip?.id === t.id ? 'text-blue-700' : 'text-gray-700'}`}>
                                    {t.name}
                                  </span>
                                  {hasLeft && (
                                    <span className="text-[9px] font-semibold bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded flex-shrink-0">
                                      Left
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-gray-400 truncate">
                                  {t.origin} → {t.destination}
                                </div>
                              </button>

                              <div className="flex items-center space-x-0.5 flex-shrink-0">
                                {isCreator && onOpenEditTrip && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setIsTripMenuOpen(false);
                                      onOpenEditTrip(t);
                                    }}
                                    aria-label={`Edit ${t.name}`}
                                    title="Edit Trip Details"
                                    className="p-1.5 text-gray-400 hover:text-blue-600 sm:opacity-0 sm:group-hover:opacity-100 transition-all rounded-lg"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {!hasLeft && (
                                  <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); onHandleLeaveTrip(t.id); }}
                                    aria-label={`Leave ${t.name}`}
                                    title={isCreator ? 'Leave Trip Early' : 'Leave Trip'}
                                    className="p-1.5 text-gray-400 hover:text-amber-600 sm:opacity-0 sm:group-hover:opacity-100 transition-all rounded-lg"
                                  >
                                    <LogOut className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {isCreator ? (
                                  canCreatorDelete ? (
                                    <button
                                      type="button"
                                      onClick={(e) => { e.stopPropagation(); onHandleDeleteTrip(t.id); }}
                                      aria-label={`Delete ${t.name}`}
                                      title="Delete Trip"
                                      className="p-1.5 text-gray-400 hover:text-red-500 sm:opacity-0 sm:group-hover:opacity-100 transition-all rounded-lg"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  ) : hasLeft ? (
                                    <span
                                      title={!status.hasEnded ? 'Trip has not ended yet' : 'Settle all dues before deleting'}
                                      className="text-[9px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded"
                                    >
                                      {!status.hasEnded ? 'Ongoing' : 'Unsettled'}
                                    </span>
                                  ) : null
                                ) : hasLeft ? (
                                  status.isAllSettled ? (
                                    <button
                                      type="button"
                                      onClick={(e) => { e.stopPropagation(); onHandleRemoveFromMyTrips(t.id); }}
                                      aria-label={`Remove ${t.name} from My Trips`}
                                      title="Remove from My Trips"
                                      className="p-1.5 text-gray-400 hover:text-red-500 transition-all rounded-lg"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  ) : (
                                    <span
                                      title="Settle all pending balances to remove this trip"
                                      className="text-[9px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded"
                                    >
                                      Unsettled
                                    </span>
                                  )
                                ) : null}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Side Actions */}
          <div className="flex items-center space-x-1.5 sm:space-x-2.5 flex-shrink-0">
            {/* Desktop: Join Trip & Create Trip buttons */}
            <div className="hidden sm:flex items-center space-x-2">
              <button
                type="button"
                onClick={() => onOpenJoinModal('join')}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-xs font-semibold transition-colors border border-indigo-200"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Join Trip</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenJoinModal('create')}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Trip</span>
              </button>
            </div>

            {/* Mobile dropdown for Join/Create/Share */}
            <div ref={mobileActionMenuRef} className="sm:hidden relative">
              <button
                type="button"
                onClick={() => setIsMobileActionMenuOpen(!isMobileActionMenuOpen)}
                aria-label="Trip actions"
                className="flex items-center space-x-1 px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold transition-colors border border-gray-300"
              >
                <Plus className="w-3.5 h-3.5" />
                <ChevronDown className={`w-3.5 h-3.5 text-gray-500 transition-transform ${isMobileActionMenuOpen ? 'rotate-180' : ''}`} />
              </button>
              {isMobileActionMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white border border-gray-100 rounded-xl shadow-2xl py-2 z-50">
                  <button
                    type="button"
                    onClick={() => { onOpenJoinModal('join'); setIsMobileActionMenuOpen(false); }}
                    className="w-full flex items-center space-x-2 px-3 py-2.5 text-left text-gray-700 hover:bg-gray-50 text-xs font-medium"
                  >
                    <Users className="w-4 h-4 text-indigo-600" />
                    <span>Join Trip</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { onOpenJoinModal('create'); setIsMobileActionMenuOpen(false); }}
                    className="w-full flex items-center space-x-2 px-3 py-2.5 text-left text-gray-700 hover:bg-gray-50 text-xs font-medium"
                  >
                    <Plus className="w-4 h-4 text-blue-600" />
                    <span>Create Trip</span>
                  </button>
                  {trip?.joinCode && (
                    <>
                      <div className="my-1 border-t border-gray-100" />
                      <button
                        type="button"
                        onClick={() => { copyJoinCode(); setIsMobileActionMenuOpen(false); }}
                        className="w-full flex items-center justify-between px-3 py-2.5 text-left text-gray-700 hover:bg-gray-50 text-xs font-medium"
                      >
                        <span className="flex items-center space-x-2">
                          <Copy className="w-4 h-4 text-blue-600" />
                          <span>Copy Code: <strong>{trip.joinCode}</strong></span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { copyInviteLink(); setIsMobileActionMenuOpen(false); }}
                        className="w-full flex items-center space-x-2 px-3 py-2.5 text-left text-gray-700 hover:bg-gray-50 text-xs font-medium"
                      >
                        <Link2 className="w-4 h-4 text-indigo-600" />
                        <span>Copy Invite Link</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Desktop: Copy Join Code & Invite Link */}
            {trip?.joinCode && (
              <div className="hidden sm:flex items-center space-x-1">
                <button
                  type="button"
                  onClick={copyJoinCode}
                  className="flex items-center space-x-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-medium transition-colors border border-gray-300"
                  title="Copy Join Code"
                >
                  <Share2 className="w-3.5 h-3.5 text-blue-600" />
                  <span className="hidden lg:inline">Code: </span>
                  <strong className="text-gray-900 font-bold">{trip.joinCode}</strong>
                  {copied ? <Check className="w-3.5 h-3.5 text-green-600 ml-1" /> : <Copy className="w-3.5 h-3.5 ml-1 text-gray-400" />}
                </button>
                <button
                  type="button"
                  onClick={copyInviteLink}
                  className="p-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors border border-gray-300"
                  title="Copy Shareable Invite Link"
                  aria-label="Copy shareable invite link"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Link2 className="w-3.5 h-3.5 text-indigo-600" />}
                </button>
              </div>
            )}

            {/* Account Menu */}
            <div ref={accountMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setIsAccountMenuOpen(!isAccountMenuOpen)}
                aria-label="Account menu"
                className="flex items-center space-x-1.5 px-2 sm:px-3 py-1.5 bg-gray-50 hover:bg-gray-100 text-gray-700 rounded-lg text-xs font-semibold transition-colors border border-gray-200"
              >
                {user ? (
                  <>
                    <div className="w-6 h-6 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full flex items-center justify-center text-white text-xs font-bold overflow-hidden">
                      {user.photoURL ? (
                        <img src={user.photoURL} alt={user.displayName || 'User'} className="w-full h-full object-cover" />
                      ) : (
                        user.displayName?.[0] || user.email?.[0]?.toUpperCase()
                      )}
                    </div>
                    <span className="hidden md:inline max-w-[100px] truncate">{user.displayName || user.email?.split('@')[0]}</span>
                    <ChevronDown className={`w-3.5 h-3.5 text-gray-500 transition-transform ${isAccountMenuOpen ? 'rotate-180' : ''}`} />
                  </>
                ) : (
                  <>
                    <LogIn className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Account</span>
                    <ChevronDown className={`w-3.5 h-3.5 text-gray-500 transition-transform ${isAccountMenuOpen ? 'rotate-180' : ''}`} />
                  </>
                )}
              </button>

              {isAccountMenuOpen && (
                <div className="absolute right-0 mt-2 w-52 bg-white border border-gray-100 rounded-xl shadow-2xl py-2 z-50">
                  {user ? (
                    <>
                      <div className="px-3 py-2 border-b border-gray-100">
                        <p className="text-xs font-bold text-gray-900 truncate">{user.displayName || 'User'}</p>
                        <p className="text-[10px] text-gray-500 truncate">{user.email}</p>
                        {!isUserVerified && (
                          <button
                            type="button"
                            onClick={() => { setIsAccountMenuOpen(false); onOpenAccountModal(); }}
                            className="text-[11px] text-amber-600 hover:text-amber-700 font-semibold mt-1.5 flex items-center space-x-1"
                          >
                            <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                            <span>Verify email</span>
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => { setIsAccountMenuOpen(false); onOpenAccountModal(); }}
                        className="w-full flex items-center space-x-2 px-3 py-2 text-left text-gray-700 hover:bg-gray-50 text-xs font-medium"
                      >
                        <Users className="w-4 h-4 text-blue-600" />
                        <span>Account Settings</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => { setIsAccountMenuOpen(false); onSignOut(); }}
                        className="w-full flex items-center space-x-2 px-3 py-2 text-left text-red-600 hover:bg-red-50 text-xs font-medium"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => { onOpenAccountModal(); setIsAccountMenuOpen(false); }}
                      className="w-full flex items-center space-x-2 px-3 py-2 text-left text-gray-700 hover:bg-gray-50 text-xs font-medium"
                    >
                      <LogIn className="w-4 h-4 text-indigo-600" />
                      <span>Sign In / Sign Up</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        {trip && (
          <nav aria-label="Trip sections" className="flex space-x-1 sm:space-x-6 border-t border-gray-100 overflow-x-auto py-1.5 sm:py-2 no-scrollbar">
            <button
              type="button"
              onClick={() => setCurrentTab('route')}
              className={`flex-1 sm:flex-initial flex items-center justify-center sm:justify-start space-x-1.5 sm:space-x-2 px-2.5 sm:px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                currentTab === 'route'
                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <MapPin className="w-4 h-4 text-blue-600 flex-shrink-0" />
              <span>Route</span>
            </button>

            <button
              type="button"
              onClick={() => setCurrentTab('expenses')}
              className={`flex-1 sm:flex-initial flex items-center justify-center sm:justify-start space-x-1.5 sm:space-x-2 px-2.5 sm:px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                currentTab === 'expenses'
                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Receipt className="w-4 h-4 text-blue-600 flex-shrink-0" />
              <span>Expenses</span>
            </button>

            <button
              type="button"
              onClick={() => setCurrentTab('members')}
              className={`flex-1 sm:flex-initial flex items-center justify-center sm:justify-start space-x-1.5 sm:space-x-2 px-2.5 sm:px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                currentTab === 'members'
                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Users className="w-4 h-4 text-blue-600 flex-shrink-0" />
              <span>Group ({members.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setCurrentTab('settlement')}
              className={`flex-1 sm:flex-initial flex items-center justify-center sm:justify-start space-x-1.5 sm:space-x-2 px-2.5 sm:px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                currentTab === 'settlement'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <BarChart3 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>Settlement</span>
            </button>
          </nav>
        )}
      </div>
    </header>
  );
}

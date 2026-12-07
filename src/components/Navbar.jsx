import React, { useState } from 'react';
import { Compass, Users, MapPin, Receipt, BarChart3, Sparkles, Copy, Check, LogOut, Share2, ChevronDown, Trash2, FolderOpen, Plus, LogIn, UserPlus } from 'lucide-react';

export default function Navbar({ 
  trip, 
  members, 
  currentTab, 
  setCurrentTab, 
  onLoadDemo, 
  onOpenJoinModal, 
  user, 
  onSignOut,
  userTrips = [],
  onHandleLoadTrip,
  onHandleDeleteTrip
}) {
  const [copied, setCopied] = useState(false);
  const [isTripMenuOpen, setIsTripMenuOpen] = useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);

  const copyJoinCode = () => {
    if (!trip?.joinCode) return;
    navigator.clipboard.writeText(trip.joinCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isUserVerified = user?.emailVerified || user?.providerData?.some(p => p.providerId === 'google.com');

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-40 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          
          {/* Logo & Trip Selector */}
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-3 py-2 rounded-xl shadow-md cursor-pointer" onClick={() => setCurrentTab('route')}>
              <Compass className="w-6 h-6 animate-pulse" />
              <span className="font-bold text-lg tracking-wide hidden sm:inline">TripSplit</span>
            </div>

            {user && (
              <div className="relative">
                <button 
                  onClick={() => setIsTripMenuOpen(!isTripMenuOpen)}
                  className="flex items-center space-x-2 px-3 py-1.5 hover:bg-gray-50 rounded-xl transition-colors border border-transparent hover:border-gray-200"
                >
                  <div className="flex flex-col text-left">
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-gray-900 text-sm max-w-[150px] truncate">
                        {trip?.name || "Select a Trip"}
                      </span>
                      <ChevronDown className={`w-4 h-4 text-gray-500 transition-transform ${isTripMenuOpen ? 'rotate-180' : ''}`} />
                    </div>
                    {trip && (
                      <span className="text-[10px] text-gray-500 truncate">
                        {trip.origin} → {trip.destination}
                      </span>
                    )}
                  </div>
                </button>

                {isTripMenuOpen && (
                  <div className="absolute top-full mt-2 left-0 w-64 bg-white border border-gray-100 rounded-2xl shadow-2xl py-3 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                    <div className="px-4 mb-2 flex items-center justify-between">
                      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">My Trips</span>
                      <button 
                        onClick={() => { onOpenJoinModal('join'); setIsTripMenuOpen(false); }}
                        className="text-[10px] font-bold text-blue-600 hover:underline"
                      >
                        + Create/Join
                      </button>
                    </div>
                    
                    <div className="max-h-60 overflow-y-auto px-2 space-y-1">
                      {userTrips.length === 0 ? (
                        <div className="text-center py-6">
                          <FolderOpen className="w-8 h-8 text-gray-100 mx-auto mb-1" />
                          <p className="text-xs text-gray-400">No saved trips</p>
                        </div>
                      ) : (
                        userTrips.map(t => (
                          <div key={t.id} className={`group flex items-center justify-between p-2 rounded-xl transition-colors ${trip?.id === t.id ? 'bg-blue-50 border border-blue-100' : 'hover:bg-gray-50 border border-transparent'}`}>
                            <button 
                              onClick={() => { onHandleLoadTrip(t.id); setIsTripMenuOpen(false); }}
                              className="flex-1 text-left min-w-0"
                            >
                              <div className={`font-bold text-xs truncate ${trip?.id === t.id ? 'text-blue-700' : 'text-gray-700'}`}>{t.name}</div>
                              <div className="text-[9px] text-gray-400 truncate">{t.origin} → {t.destination}</div>
                            </button>
                            <button 
                              onClick={(e) => { e.stopPropagation(); onHandleDeleteTrip(t.id); }}
                              className="p-1.5 text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Side Actions */}
          <div className="flex items-center space-x-2 sm:space-x-3">
            {/* Trip-specific actions (only when trip is selected) */}
            {trip?.joinCode && (
              <button
                onClick={copyJoinCode}
                className="hidden lg:flex items-center space-x-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-medium transition-colors border border-gray-300"
                title="Copy Join Code"
              >
                <Share2 className="w-3.5 h-3.5 text-blue-600" />
                <span>Code: <strong className="text-gray-900 font-bold">{trip.joinCode}</strong></span>
                {copied ? <Check className="w-3.5 h-3.5 text-green-600 ml-1" /> : <Copy className="w-3.5 h-3.5 ml-1 text-gray-400" />}
              </button>
            )}

            {/* Always visible: Join Trip & Create Trip buttons */}
            <div className="hidden sm:flex items-center space-x-2">
              <button
                onClick={() => onOpenJoinModal('join')}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-xs font-semibold transition-colors border border-indigo-200"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Join Trip</span>
              </button>

              <button
                onClick={() => onOpenJoinModal('create')}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Trip</span>
              </button>
            </div>

            {/* Mobile dropdown for Join/Create */}
            <div className="sm:hidden relative">
              <button
                onClick={() => setIsAccountMenuOpen(!isAccountMenuOpen)}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold transition-colors border border-gray-300"
              >
                <Users className="w-3.5 h-3.5" />
                <ChevronDown className={`w-3.5 h-3.5 text-gray-500 transition-transform ${isAccountMenuOpen ? 'rotate-180' : ''}`} />
              </button>
              {isAccountMenuOpen && (
                <div className="absolute right-0 mt-2 w-40 bg-white border border-gray-100 rounded-xl shadow-2xl py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                  <button
                    onClick={() => { onOpenJoinModal('join'); setIsAccountMenuOpen(false); }}
                    className="w-full flex items-center space-x-2 px-3 py-2 text-left text-gray-700 hover:bg-gray-50 text-xs font-medium"
                  >
                    <Users className="w-4 h-4 text-indigo-600" />
                    <span>Join Trip</span>
                  </button>
                  <button
                    onClick={() => { onOpenJoinModal('create'); setIsAccountMenuOpen(false); }}
                    className="w-full flex items-center space-x-2 px-3 py-2 text-left text-gray-700 hover:bg-gray-50 text-xs font-medium"
                  >
                    <Plus className="w-4 h-4 text-blue-600" />
                    <span>Create Trip</span>
                  </button>
                </div>
              )}
            </div>

            {onLoadDemo && (
              <button
                onClick={onLoadDemo}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white rounded-lg text-xs font-semibold shadow-sm transition-all"
                title="Load Rajasthan Demo Trip Scenario"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Load Demo Trip</span>
              </button>
            )}

            {/* Account Menu - Separated from Join/Create */}
            <div className="relative">
              <button
                onClick={() => setIsAccountMenuOpen(!isAccountMenuOpen)}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-gray-50 hover:bg-gray-100 text-gray-700 rounded-lg text-xs font-semibold transition-colors border border-gray-200"
              >
                {user ? (
                  <>
                    <div className="w-6 h-6 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full flex items-center justify-center text-white text-xs font-bold">
                      {user.displayName?.[0] || user.email?.[0]?.toUpperCase()}
                    </div>
                    <span className="hidden sm:inline max-w-[100px] truncate">{user.displayName || user.email?.split('@')[0]}</span>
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
                <div className="absolute right-0 mt-2 w-48 bg-white border border-gray-100 rounded-xl shadow-2xl py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                  {user ? (
                    <>
                      <div className="px-3 py-2 border-b border-gray-100">
                        <p className="text-xs font-bold text-gray-900 truncate">{user.displayName || 'User'}</p>
                        <p className="text-[10px] text-gray-500 truncate">{user.email}</p>
                        {!user.emailVerified && !user.providerData?.some(p => p.providerId === 'google.com') && (
                          <p className="text-[10px] text-amber-600 mt-1 flex items-center space-x-1">
                            <span className="w-2.5 h-2.5" /> Email not verified
                          </p>
                        )}
                      </div>
                      
                      <button
                        onClick={() => { onOpenJoinModal('join'); setIsAccountMenuOpen(false); }}
                        className="w-full flex items-center space-x-2 px-3 py-2 text-left text-gray-700 hover:bg-gray-50 text-xs font-medium"
                        disabled={!isUserVerified}
                      >
                        <Users className={`w-4 h-4 ${!isUserVerified ? 'text-gray-300' : 'text-indigo-600'}`} />
                        <span className={!isUserVerified ? 'text-gray-400' : ''}>Join Trip</span>
                        {!isUserVerified && <span className="text-[10px] text-amber-500 ml-auto">Verify email</span>}
                      </button>
                      
                      <button
                        onClick={() => { onOpenJoinModal('create'); setIsAccountMenuOpen(false); }}
                        className="w-full flex items-center space-x-2 px-3 py-2 text-left text-gray-700 hover:bg-gray-50 text-xs font-medium"
                        disabled={!isUserVerified}
                      >
                        <Plus className={`w-4 h-4 ${!isUserVerified ? 'text-gray-300' : 'text-blue-600'}`} />
                        <span className={!isUserVerified ? 'text-gray-400' : ''}>Create Trip</span>
                        {!isUserVerified && <span className="text-[10px] text-amber-500 ml-auto">Verify email</span>}
                      </button>
                      
                      <div className="border-t border-gray-100 my-1" />
                      
                      <button
                        onClick={onSignOut}
                        className="w-full flex items-center space-x-2 px-3 py-2 text-left text-red-600 hover:bg-red-50 text-xs font-medium"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => { onOpenJoinModal('auth'); setIsAccountMenuOpen(false); }}
                        className="w-full flex items-center space-x-2 px-3 py-2 text-left text-gray-700 hover:bg-gray-50 text-xs font-medium"
                      >
                        <LogIn className="w-4 h-4 text-indigo-600" />
                        <span>Sign In / Sign Up</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

          </div>

        </div>

        {trip && (
          <div className="flex space-x-1 sm:space-x-8 border-t border-gray-100 overflow-x-auto py-2">
            <button
              onClick={() => setCurrentTab('route')}
              className={`flex items-center space-x-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                currentTab === 'route'
                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <MapPin className="w-4 h-4 text-blue-600" />
              <span>Route</span>
            </button>

            <button
              onClick={() => setCurrentTab('expenses')}
              className={`flex items-center space-x-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                currentTab === 'expenses'
                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Receipt className="w-4 h-4 text-blue-600" />
              <span>Expenses</span>
            </button>

            <button
              onClick={() => setCurrentTab('members')}
              className={`flex items-center space-x-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                currentTab === 'members'
                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Users className="w-4 h-4 text-blue-600" />
              <span>Group ({members.length})</span>
            </button>

            <button
              onClick={() => setCurrentTab('settlement')}
              className={`flex items-center space-x-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                currentTab === 'settlement'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <BarChart3 className="w-4 h-4 text-emerald-600" />
              <span>Settlement</span>
            </button>
          </div>
        )}

      </div>
    </header>
  );
}
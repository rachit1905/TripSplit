import React, { useState } from 'react';
import { Compass, Users, MapPin, Receipt, BarChart3, Sparkles, Copy, Check, LogOut, Share2 } from 'lucide-react';

export default function Navbar({ trip, members, currentTab, setCurrentTab, onResetDemo, onOpenJoinModal, user, onSignOut }) {
  const [copied, setCopied] = useState(false);

  const copyJoinCode = () => {
    if (!trip?.joinCode) return;
    navigator.clipboard.writeText(trip.joinCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-40 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          
          {/* Logo & Trip Name */}
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-3 py-2 rounded-xl shadow-md">
              <Compass className="w-6 h-6 animate-pulse" />
              <span className="font-bold text-lg tracking-wide">TripSplit</span>
            </div>

            {trip && (
              <div className="hidden md:flex flex-col border-l border-gray-200 pl-4">
                <div className="flex items-center space-x-2">
                  <span className="font-semibold text-gray-900 text-base">
                    {trip?.name || "Loading Trip..."}
                  </span>
                  <span className="text-xs px-2 py-0.5 bg-blue-50 text-blue-700 rounded-full font-medium border border-blue-200">
                    {trip?.baseCurrency || "₹"} INR
                  </span>
                </div>
                <span className="text-xs text-gray-500">
                  {trip?.origin} → {trip?.destination} ({trip?.startDate} to {trip?.endDate})
                </span>
              </div>
            )}
          </div>

          {/* Quick Actions & Demo Loader */}
          <div className="flex items-center space-x-3">
            {trip?.joinCode && (
              <button
                onClick={copyJoinCode}
                className="hidden sm:flex items-center space-x-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-medium transition-colors border border-gray-300"
                title="Copy Join Code"
              >
                <Share2 className="w-3.5 h-3.5 text-blue-600" />
                <span>Code: <strong className="text-gray-900 font-bold">{trip.joinCode}</strong></span>
                {copied ? <Check className="w-3.5 h-3.5 text-green-600 ml-1" /> : <Copy className="w-3.5 h-3.5 ml-1 text-gray-400" />}
              </button>
            )}

            <button
              onClick={onOpenJoinModal}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-xs font-semibold transition-colors border border-indigo-200"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Join Trip</span>
            </button>

            {onResetDemo && (
              <button
                onClick={onResetDemo}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white rounded-lg text-xs font-semibold shadow-sm transition-all"
                title="Load Rajasthan Demo Trip Scenario"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Load Demo Trip</span>
              </button>
            )}

            {user && (
              <button
                onClick={onSignOut}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 rounded-lg text-xs font-semibold transition-colors border border-red-200"
                title="Sign Out"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            )}
          </div>

        </div>

        {trip && (
          <>
            {/* Navigation Tabs */}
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
                <span>Route & Stops</span>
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
                <span>Expenses & Split</span>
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
                <span>Group & Intervals ({members.length})</span>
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
                <span>Balances & Settlement</span>
              </button>
            </div>
          </>
        )}

      </div>
    </header>
  );
}
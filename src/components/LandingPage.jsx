import React from 'react';
import { Compass, Users, MapPin, Receipt, BarChart3, Shield, ArrowRight, Sparkles, CheckCircle2, DollarSign, Route, Calculator, Handshake, Globe } from 'lucide-react';

export default function LandingPage({ onSignIn, pendingJoinCode = '', onDismissInvite }) {
  const useCases = [
    {
      icon: Route,
      title: 'Plan Multi-Stop Routes',
      description: 'Add unlimited stops to your trip with arrival times, travel modes (train, bus, flight, cab, bike, walking), and detailed notes for each location. Visualize your entire journey on one screen.'
    },
    {
      icon: Users,
      title: 'Flexible Group Collaboration',
      description: 'Track each member\'s entry and exit time automatically so everyone pays their fair share — whether they stay for the full trip or just a weekend.'
    },
    {
      icon: Receipt,
      title: 'Smart Expense Splitting',
      description: 'Split expenses equally or by exact amounts. Late joiners are automatically excluded from past expenses unless an admin manually includes them. Zero-loss rounding ensures every cent is accounted for.'
    },
    {
      icon: Calculator,
      title: 'Category & Day-wise Analytics',
      description: 'See spending breakdown by category (food, transport, stay, activities) and by day. Track who paid what vs. who consumed what with clear visual charts.'
    },
    {
      icon: Handshake,
      title: 'Minimized Debt Settlement',
      description: 'Our greedy algorithm eliminates circular debts (A→B→C→A) to generate the fewest possible transactions. Mark settlements complete with confetti celebration and export WhatsApp-ready summaries.'
    },
    {
      icon: Globe,
      title: 'Multi-Currency & Real-time Sync',
      description: 'Support for ₹, $, €, £ with Firebase real-time sync across all devices. Works offline with LocalStorage fallback for instant evaluation.'
    }
  ];

  const problems = [
    'Friends arguing over who paid for what on the last group trip',
    'Late joiners unfairly paying for expenses before they arrived',
    'Complex spreadsheets that nobody updates in real-time',
    'Circular debts where A owes B, B owes C, and C owes A',
    'No clear record of who was present for which expenses'
  ];

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {pendingJoinCode && (
        <div className="bg-indigo-600 text-white px-4 py-3 border-b border-indigo-500">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <div className="flex items-center space-x-2 text-xs sm:text-sm font-medium">
              <Users className="w-4 h-4 text-amber-300 flex-shrink-0" />
              <span>
                You&apos;ve been invited to join a trip (Code: <strong className="font-mono tracking-wider">{pendingJoinCode}</strong>). Sign in or create an account to join.
              </span>
            </div>
            <div className="flex items-center space-x-2 self-end sm:self-auto">
              <button
                type="button"
                onClick={onSignIn}
                className="px-3.5 py-1.5 bg-white text-indigo-700 hover:bg-indigo-50 rounded-lg text-xs font-bold shadow-sm transition-colors"
              >
                Sign In to Join
              </button>
              {onDismissInvite && (
                <button
                  type="button"
                  onClick={onDismissInvite}
                  className="px-2.5 py-1.5 text-indigo-100 hover:text-white text-xs font-medium"
                >
                  Dismiss
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Hero Section */}
      <header className="bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-blue-500/20 via-transparent to-transparent" />
        <div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width=%2260%22 height=%2260%22 viewBox=%220 0 60 60%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cg fill=%22none%22 fill-rule=%22evenodd%22%3E%3Cg fill=%22%23ffffff%22 fill-opacity=%220.05%22%3E%3Cpath d=%22M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z%22/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-50" />
        
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-20 lg:py-32">
          <div className="max-w-3xl">
            <div className="flex items-center space-x-3 mb-6">
              <div className="flex items-center space-x-2 bg-white/20 backdrop-blur-sm px-4 py-2 rounded-xl border border-white/30">
                <Compass className="w-7 h-7 sm:w-8 sm:h-8 text-amber-300 animate-pulse" />
                <span className="font-bold text-lg sm:text-xl tracking-wide">TripSplit</span>
              </div>
              <span className="px-3 py-1 bg-amber-400/20 text-amber-200 text-xs font-bold rounded-full border border-amber-400/30">Group Trip Planner</span>
            </div>
            
            <h1 className="text-3xl sm:text-4xl lg:text-5xl xl:text-6xl font-extrabold leading-tight mb-6">
              Plan Together.{' '}
              <span className="block text-amber-300">Split Fairly.</span>
              <span className="block text-amber-200">Travel Stress-Free.</span>
            </h1>
            
            <p className="text-base sm:text-lg lg:text-xl text-blue-100 mb-8 max-w-2xl leading-relaxed">
              The collaborative trip planner that handles multi-stop routes, smart expense splitting with late-joiner logic, 
              and minimized debt settlements — all in real-time across your group.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 mb-12">
              <button
                onClick={onSignIn}
                className="flex items-center justify-center space-x-2 bg-white text-blue-700 hover:bg-blue-50 px-6 sm:px-8 py-3 sm:py-4 rounded-xl font-bold text-base sm:text-lg shadow-xl transition-all duration-200 hover:shadow-2xl border border-white/30"
              >
                <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5" />
                <span>{pendingJoinCode ? `Sign In / Sign Up to Join ${pendingJoinCode}` : 'Get Started — Create Account'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-blue-100 text-xs sm:text-sm">
              <div className="flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-amber-300" />
                <span>Email/Password authentication</span>
              </div>
              <div className="flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-amber-300" />
                <span>Real-time collaboration</span>
              </div>
              <div className="flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-amber-300" />
                <span>Works offline</span>
              </div>
            </div>
          </div>
        </div>

        {/* Decorative floating elements */}
        <div className="absolute bottom-10 left-10 w-32 h-32 bg-amber-400/20 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-20 right-10 w-24 h-24 bg-emerald-400/20 rounded-full blur-3xl animate-pulse delay-500" />
      </header>

      {/* Problems Section */}
      <section className="py-12 sm:py-20 lg:py-28 bg-white border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10 sm:mb-16">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-gray-900 mb-4">
              Sound Familiar?
            </h2>
            <p className="text-base sm:text-lg text-gray-600 max-w-2xl mx-auto">
              Group trips are fun. Managing them isn't.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 max-w-4xl mx-auto">
            {problems.map((problem, index) => (
              <div
                key={index}
                className="group bg-red-50 border border-red-100 rounded-2xl p-4 sm:p-6 hover:border-red-200 hover:shadow-lg transition-all duration-300"
              >
                <div className="flex items-start space-x-3">
                  <div className="w-8 h-8 sm:w-10 sm:h-10 bg-red-100 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:bg-red-200 transition-colors">
                    <span className="text-red-600 text-lg sm:text-xl font-bold">✕</span>
                  </div>
                  <p className="text-sm sm:text-base text-gray-700 leading-relaxed mt-0.5">{problem}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Solution/Features Section */}
      <section id="features" className="py-12 sm:py-20 lg:py-28 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10 sm:mb-16">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-gray-900 mb-4">
              How TripSplit Solves It
            </h2>
            <p className="text-base sm:text-lg text-gray-600 max-w-2xl mx-auto">
              From planning the route to settling the final rupee — TripSplit handles the complexity so you can enjoy the journey.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {useCases.map((useCase, index) => (
              <div
                key={index}
                className="group bg-white rounded-2xl p-6 sm:p-8 border border-gray-100 hover:border-blue-200 hover:shadow-xl transition-all duration-300 hover:-translate-y-1"
              >
                <div className="w-12 h-12 sm:w-14 sm:h-14 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                  <useCase.icon className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-3">{useCase.title}</h3>
                <p className="text-sm sm:text-base text-gray-600 leading-relaxed">{useCase.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Real-world Scenario */}
      <section className="py-12 sm:py-20 lg:py-28 bg-white border-t border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-blue-600 rounded-3xl p-6 sm:p-8 lg:p-12 text-white relative overflow-hidden">
            <div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width=%2260%22 height=%2260%22 viewBox=%220 0 60 60%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cg fill=%22none%22 fill-rule=%22evenodd%22%3E%3Cg fill=%22%23ffffff%22 fill-opacity=%220.05%22%3E%3Cpath d=%22M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z%22/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-50" />
            
            <div className="relative max-w-3xl">
              <div className="flex items-center space-x-2 mb-4 sm:mb-6">
                <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300" />
                <span className="text-amber-200 font-semibold text-sm sm:text-base">Real-World Example</span>
              </div>
              
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold mb-4 sm:mb-6">
                <span className="text-amber-300">Rajasthan Road Trip</span> with Friends
              </h2>
              
              <p className="text-blue-100 text-base sm:text-lg mb-6 sm:mb-8 leading-relaxed">
                See how TripSplit handles a realistic group trip scenario:
              </p>

              <div className="space-y-3 sm:space-y-4 mb-6 sm:mb-8 text-xs sm:text-sm">
                <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 sm:p-4 border border-white/20">
                  <p className="font-semibold text-amber-200 mb-2 flex items-center space-x-2">
                    <MapPin className="w-4 h-4" />
                    <span>Route: Delhi → Jaipur → Ajmer → Pushkar → Udaipur → Delhi</span>
                  </p>
                  <p className="text-blue-100">6 stops, 5 days, mixed travel modes (train, cab, bus)</p>
                </div>
                <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 sm:p-4 border border-white/20">
                  <p className="font-semibold text-amber-200 mb-2 flex items-center space-x-2">
                    <Users className="w-4 h-4" />
                    <span>4 Friends: You (Organizer), Priya, Rahul, Neha (joins Day 3)</span>
                  </p>
                  <p className="text-blue-100">Neha automatically excluded from Day 1-2 hotel & food costs</p>
                </div>
                <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 sm:p-4 border border-white/20">
                  <p className="font-semibold text-amber-200 mb-2 flex items-center space-x-2">
                    <Receipt className="w-4 h-4" />
                    <span>Expenses: Hotels ₹18,000, Meals ₹8,000, Transport ₹6,000, Activities ₹4,000</span>
                  </p>
                  <p className="text-blue-100">Equal splits, fixed costs, late-joiner auto-detection</p>
                </div>
                <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 sm:p-4 border border-white/20">
                  <p className="font-semibold text-amber-200 mb-2 flex items-center space-x-2">
                    <Handshake className="w-4 h-4" />
                    <span>Settlement: 3 transactions instead of 12</span>
                  </p>
                  <p className="text-blue-100">Category charts, day-wise trends, paid vs consumed ledger</p>
                </div>
              </div>

              <button
                onClick={onSignIn}
                className="flex items-center justify-center space-x-2 bg-amber-400 hover:bg-amber-300 text-gray-900 px-6 sm:px-8 py-3 sm:py-4 rounded-xl font-bold text-base sm:text-lg shadow-xl transition-all"
              >
                <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" />
                <span>Start Your Trip Free</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-8 sm:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="flex items-center justify-center space-x-2 mb-4">
            <Compass className="w-6 h-6 sm:w-8 sm:h-8 text-amber-400" />
            <span className="font-bold text-lg sm:text-xl tracking-wide">TripSplit</span>
          </div>
          <p className="text-gray-400 mb-4 text-sm sm:text-base">
            Collaborative Group Trip Planner & Smart Expense Settlement Engine
          </p>
          <p className="text-gray-500 text-xs sm:text-sm">
            Built for group travelers who want to focus on memories, not math.
          </p>
        </div>
      </footer>
    </div>
  );
}
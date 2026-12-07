import React from 'react';
import { Compass, Users, MapPin, Receipt, BarChart3, Shield, ArrowRight, Sparkles, CheckCircle2, DollarSign } from 'lucide-react';

export default function LandingPage({ onSignIn }) {
  const features = [
    {
      icon: MapPin,
      title: 'Multi-Stop Route Planning',
      description: 'Plan complex trips with unlimited stops, travel modes (train, bus, flight, cab, bike, walking), arrival/departure times, and detailed notes for each location.'
    },
    {
      icon: Users,
      title: 'Smart Group Collaboration',
      description: 'Members can join and leave multiple times during the trip. Automatic presence detection ensures fair expense splitting with manual override options for admins.'
    },
    {
      icon: Receipt,
      title: 'Intelligent Expense Splitting',
      description: 'Equal and exact split types with zero-loss rounding. Late joiners are automatically excluded from past expenses unless explicitly included by admin.'
    },
    {
      icon: BarChart3,
      title: 'Minimized Debt Settlement',
      description: 'Greedy algorithm eliminates circular debts (A→B→C→A) to generate the fewest possible transactions. Visual charts for category breakdown and spending trends.'
    },
    {
      icon: Shield,
      title: 'Role-Based Access Control',
      description: 'Trip Admins manage members, trip settings, and can manually adjust expense participation. Members collaborate on route and expenses in real-time.'
    },
    {
      icon: DollarSign,
      title: 'Multi-Currency & Real-time Sync',
      description: 'Support for ₹, $, €, £ with Firebase Firestore real-time synchronization across all devices. Works offline with LocalStorage fallback.'
    }
  ];

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Hero Section */}
      <header className="bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-blue-500/20 via-transparent to-transparent" />
        <div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width=%2260%22 height=%2260%22 viewBox=%220 0 60 60%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cg fill=%22none%22 fill-rule=%22evenodd%22%3E%3Cg fill=%22%23ffffff%22 fill-opacity=%220.05%22%3E%3Cpath d=%22M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z%22/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-50" />
        
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-32">
          <div className="max-w-3xl">
            <div className="flex items-center space-x-3 mb-6">
              <div className="flex items-center space-x-2 bg-white/20 backdrop-blur-sm px-4 py-2 rounded-xl border border-white/30">
                <Compass className="w-8 h-8 text-amber-300 animate-pulse" />
                <span className="font-bold text-xl tracking-wide">TripSplit</span>
              </div>
              <span className="px-3 py-1 bg-amber-400/20 text-amber-200 text-xs font-bold rounded-full border border-amber-400/30">Hackathon Edition</span>
            </div>
            
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-tight mb-6">
              Collaborative Group Trip{' '}
              <span className="block text-amber-300">Planner & Smart Settlement</span>
            </h1>
            
            <p className="text-lg sm:text-xl text-blue-100 mb-8 max-w-2xl leading-relaxed">
              Plan multi-stop routes, track shared expenses with smart late-joiner logic, 
              and get fair, minimized settlements automatically. Built for real trips with real complexity.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 mb-12">
              <button
                onClick={onSignIn}
                className="flex items-center justify-center space-x-2 bg-white text-blue-700 hover:bg-blue-50 px-8 py-4 rounded-xl font-bold text-lg shadow-xl transition-all duration-200 hover:shadow-2xl border border-white/30"
              >
                <ArrowRight className="w-5 h-5" />
                <span>Get Started — Sign In / Join Trip</span>
              </button>
              <button
                onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}
                className="flex items-center justify-center space-x-2 bg-white/10 hover:bg-white/20 text-white px-8 py-4 rounded-xl font-bold text-lg transition-all duration-200 border border-white/20 backdrop-blur-sm"
              >
                <Sparkles className="w-5 h-5" />
                <span>Explore Features</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-blue-100 text-sm">
              <div className="flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-amber-300" />
                <span>No anonymous guests — real Firebase Auth</span>
              </div>
              <div className="flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-amber-300" />
                <span>Multi-interval join/leave support</span>
              </div>
              <div className="flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-amber-300" />
                <span>Instant demo trip for evaluators</span>
              </div>
            </div>
          </div>
        </div>

        {/* Decorative floating elements */}
        <div className="absolute bottom-10 left-10 w-32 h-32 bg-amber-400/20 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-20 right-10 w-24 h-24 bg-emerald-400/20 rounded-full blur-3xl animate-pulse delay-500" />
      </header>

      {/* Features Section */}
      <section id="features" className="py-20 sm:py-28 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-gray-900 mb-4">
              Everything You Need for{' '}
              <span className="text-blue-600">Stress-Free Group Trips</span>
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              From planning the route to settling the final rupee — TripSplit handles the complexity so you can enjoy the journey.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <div
                key={index}
                className="group bg-gray-50 rounded-2xl p-8 border border-gray-100 hover:border-blue-200 hover:shadow-xl transition-all duration-300 hover:-translate-y-1"
              >
                <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                  <feature.icon className="w-7 h-7 text-white" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-3">{feature.title}</h3>
                <p className="text-gray-600 leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Demo Scenario Section */}
      <section className="py-20 sm:py-28 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-blue-600 rounded-3xl p-8 sm:p-12 text-white relative overflow-hidden">
            <div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width=%2260%22 height=%2260%22 viewBox=%220 0 60 60%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cg fill=%22none%22 fill-rule=%22evenodd%22%3E%3Cg fill=%22%23ffffff%22 fill-opacity=%220.05%22%3E%3Cpath d=%22M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z%22/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-50" />
            
            <div className="relative max-w-3xl">
              <div className="flex items-center space-x-2 mb-6">
                <Sparkles className="w-5 h-5 text-amber-300" />
                <span className="text-amber-200 font-semibold">Ready-to-Test Demo Scenario</span>
              </div>
              
              <h2 className="text-3xl sm:text-4xl font-extrabold mb-6">
                One-Click <span className="text-amber-300">Rajasthan Trip</span> Demo
              </h2>
              
              <p className="text-blue-100 text-lg mb-8 leading-relaxed">
                Evaluators can instantly test all features with a pre-filled trip matching the hackathon sample scenario:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8 text-sm">
                <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
                  <p className="font-semibold text-amber-200 mb-2 flex items-center space-x-2">
                    <MapPin className="w-4 h-4" />
                    <span>Route: Delhi → Jaipur → Ajmer → Pushkar → Udaipur</span>
                  </p>
                  <p className="text-blue-100">Multi-stop with travel modes (train, cab, bus)</p>
                </div>
                <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
                  <p className="font-semibold text-amber-200 mb-2 flex items-center space-x-2">
                    <Users className="w-4 h-4" />
                    <span>4 Members: Aman (Admin), Riya, Karan, Neha (late joiner)</span>
                  </p>
                  <p className="text-blue-100">Neha joins Day 4 — auto-excluded from Day 1-3 expenses</p>
                </div>
                <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
                  <p className="font-semibold text-amber-200 mb-2 flex items-center space-x-2">
                    <Receipt className="w-4 h-4" />
                    <span>Expenses: Hotel ₹9,000, Dinner ₹2,400, Scooter ₹1,200, Boat ₹2,000</span>
                  </p>
                  <p className="text-blue-100">Fixed costs, equal splits, late-joiner logic</p>
                </div>
                <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
                  <p className="font-semibold text-amber-200 mb-2 flex items-center space-x-2">
                    <BarChart3 className="w-4 h-4" />
                    <span>Settlement: Minimized transactions with confetti celebration</span>
                  </p>
                  <p className="text-blue-100">Category charts, day-wise trends, paid vs consumed</p>
                </div>
              </div>

              <button
                onClick={onSignIn}
                className="flex items-center justify-center space-x-2 bg-amber-400 hover:bg-amber-300 text-gray-900 px-8 py-4 rounded-xl font-bold text-lg shadow-xl transition-all"
              >
                <Sparkles className="w-5 h-5" />
                <span>Sign In & Load Demo Trip</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Tech Stack */}
      <section className="py-20 bg-white border-t border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-extrabold text-gray-900 mb-2">Modern Tech Stack</h2>
            <p className="text-gray-600">Built with production-ready technologies</p>
          </div>
          
          <div className="flex flex-wrap justify-center gap-4 text-sm">
            {[
              { name: 'React 18', color: 'bg-cyan-100 text-cyan-800' },
              { name: 'Vite', color: 'bg-purple-100 text-purple-800' },
              { name: 'Tailwind CSS', color: 'bg-sky-100 text-sky-800' },
              { name: 'Firebase Auth', color: 'bg-amber-100 text-amber-800' },
              { name: 'Firestore', color: 'bg-orange-100 text-orange-800' },
              { name: 'Recharts', color: 'bg-emerald-100 text-emerald-800' },
              { name: 'Lucide Icons', color: 'bg-rose-100 text-rose-800' },
              { name: 'Canvas Confetti', color: 'bg-pink-100 text-pink-800' }
            ].map((tech, i) => (
              <span key={i} className={`px-4 py-2 rounded-full font-semibold ${tech.color} border border-transparent`}>
                {tech.name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="flex items-center justify-center space-x-2 mb-4">
            <Compass className="w-8 h-8 text-amber-400" />
            <span className="font-bold text-xl tracking-wide">TripSplit</span>
          </div>
          <p className="text-gray-400 mb-4">
            Collaborative Group Trip Planner & Smart Expense Settlement Engine
          </p>
          <p className="text-gray-500 text-sm">
            Built for PromptWars Hackathon — React.js + Firebase
          </p>
        </div>
      </footer>
    </div>
  );
}
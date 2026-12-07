import React, { useState, useEffect, useCallback, useRef } from 'react';
import { auth, onAuthStateChanged, signOut } from './firebase/config';
import { Compass, Users, Sparkles, MapPin, ArrowRight } from 'lucide-react';
import Navbar from './components/Navbar';
import RouteManager from './components/RouteManager';
import ExpenseTracker from './components/ExpenseTracker';
import MemberManager from './components/MemberManager';
import SettlementView from './components/SettlementView';
import JoinTripModal from './components/JoinTripModal';
import LandingPage from './components/LandingPage';
import { dbService } from './services/db';
import { defaultDemoTrip, defaultDemoStops, defaultDemoExpenses } from './utils/demoData';

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [currentTripId, setCurrentTripId] = useState(null);
  const [trip, setTrip] = useState(null);
  const [stops, setStops] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [members, setMembers] = useState([]);
  const [currentTab, setCurrentTab] = useState('route');
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [joinModalActiveTab, setJoinModalActiveTab] = useState('join');
  const [dataLoaded, setDataLoaded] = useState(false);
  
  // Track created trips to show in user's trip list
  const [userTrips, setUserTrips] = useState([]);
  const tripsRef = useRef(new Set());

  // Init trips list for authenticated users
  useEffect(() => {
    if (user) {
      const initializeUserTrips = async () => {
        const docs = await dbService.getAllTrips();
        const myTrips = docs.filter(t => t.creatorUid === user.uid || t.members?.some(m => m.uid === user.uid));
        setUserTrips(myTrips);
        myTrips.forEach(t => tripsRef.current.add(t.id));
        if (myTrips.length > 0 && !currentTripId) {
          setCurrentTripId(myTrips[0].id);
        }
      };
      initializeUserTrips();
    }
  }, [user]);

  // Watch for deleted trips
  useEffect(() => {
    const unsubscribe = dbService.onDocumentChange('trips', (trips) => {
      if (!user) return;
      
      const deletedIds = [...tripsRef.current];
      const currentIds = trips.map(t => t.id);
      const deletedTripIds = deletedIds.filter(id => !currentIds.includes(id));
      
      const myTrips = trips.filter(t => t.creatorUid === user.uid || t.members?.some(m => m.uid === user.uid));
      setUserTrips(myTrips);
      tripsRef.current = new Set(currentIds);

      if (deletedTripIds.includes(currentTripId)) {
        if (myTrips.length > 0) {
          setCurrentTripId(myTrips[0].id);
        } else {
          setCurrentTripId(null);
        }
      }
    });
    return () => unsubscribe();
  }, [user, currentTripId]);

  // Auth state listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
      
      // Reset trip state on logout
      if (!currentUser) {
        setCurrentTripId(null);
        setTrip(null);
        setStops([]);
        setExpenses([]);
        setMembers([]);
        setDataLoaded(false);
      }
    });
    return unsubscribe;
  }, []);

  // Initialize demo data on first load if missing (only for demo trip)
  const initializeDemoData = useCallback(async (tripId) => {
    let existingTrip = await dbService.getTrip(tripId);
    if (!existingTrip && tripId.startsWith('demo_')) {
      await dbService.saveTrip(tripId, defaultDemoTrip);
      for (const s of defaultDemoStops) {
        await dbService.saveStop(tripId, s.id, s);
      }
      for (const e of defaultDemoExpenses) {
        await dbService.saveExpense(tripId, e.id, e);
      }
      existingTrip = defaultDemoTrip;
    }
    return existingTrip;
  }, []);

  // Load trip data when tripId changes or user logs in
  useEffect(() => {
    if (!currentTripId) {
      setDataLoaded(true);
      return;
    }
    
    let mounted = true;
    setDataLoaded(false);
    setTrip(null); // Reset trip to show loader
    
    const loadTripData = async () => {
      await initializeDemoData(currentTripId);
      
      const unsubMembers = dbService.subscribeMembers(currentTripId, (data) => {
        if (mounted) setMembers(data || []);
      });

      const unsubStops = dbService.subscribeStops(currentTripId, (data) => {
        if (mounted) setStops(data || []);
      });

      const unsubExpenses = dbService.subscribeExpenses(currentTripId, (data) => {
        if (mounted) setExpenses(data || []);
      });

      const tripData = await dbService.getTrip(currentTripId);
      if (mounted) {
        if (tripData) {
          setTrip(tripData);
        }
        setDataLoaded(true);
      }

      return () => {
        if (unsubMembers) unsubMembers();
        if (unsubStops) unsubStops();
        if (unsubExpenses) unsubExpenses();
      };
    };

    const cleanup = loadTripData();
    return () => {
      mounted = false;
      cleanup.then(fn => fn && fn());
    };
  }, [currentTripId, initializeDemoData]);

  // Load sample Rajasthan Trip scenario with ONLY the logged-in user
  const handleLoadDemoTrip = async () => {
    if (!user) {
      alert("Please sign in first to load the demo trip.");
      setJoinModalActiveTab('auth');
      setIsJoinModalOpen(true);
      return;
    }
    
    if (!window.confirm("Load sample 'Rajasthan Trip' scenario with your account as the organizer?")) {
      return;
    }
    
    const timestamp = Date.now();
    const randomStr = Math.random().toString(36).substr(2, 6);
    const demoId = `demo_trip_rajasthan_${timestamp}_${randomStr}`;
    
    await dbService.saveTrip(demoId, defaultDemoTrip);
    
    // Add ONLY the logged-in user as admin (no fake users)
    const adminMember = {
      name: user.displayName || user.email?.split('@')[0] || 'Trip Organizer',
      email: user.email,
      uid: user.uid,
      role: 'admin',
      avatarColor: user.photoURL || '#2563eb',
      intervals: [
        { intervalId: 'int_1', joinedAt: new Date().toISOString(), leftAt: null }
      ]
    };
    await dbService.addMember(demoId, adminMember);
    
    for (const s of defaultDemoStops) {
      await dbService.saveStop(demoId, s.id, s);
    }
    for (const e of defaultDemoExpenses) {
      await dbService.saveExpense(demoId, e.id, e);
    }
    
    setCurrentTripId(demoId);
    setIsJoinModalOpen(false);
    alert("Demo Trip Loaded! You're the organizer. Add stops, expenses, and invite friends with the join code.");
  };

  // Trip Actions
  const handleSaveStop = async (stopId, stopData) => {
    await dbService.saveStop(currentTripId, stopId, stopData);
  };

  const handleDeleteStop = async (stopId) => {
    await dbService.deleteStop(currentTripId, stopId);
  };

  const handleReorderStops = async (reorderedStops) => {
    setStops(reorderedStops);
    await dbService.reorderStops(currentTripId, reorderedStops);
  };

  // Expense Actions
  const handleSaveExpense = async (expenseId, expenseData) => {
    await dbService.saveExpense(currentTripId, expenseId, expenseData);
  };

  const handleDeleteExpense = async (expenseId) => {
    await dbService.deleteExpense(currentTripId, expenseId);
  };

  // Member Actions
  const handleAddMember = async (memberData) => {
    await dbService.addMember(currentTripId, memberData);
  };

  const handleUpdateMember = async (memberId, updateData) => {
    await dbService.updateMember(currentTripId, memberId, updateData);
  };

  // Join Code & Create Trip Modal Actions
  const handleJoinTripWithCode = async (code) => {
    if (!user) {
      alert("Please sign in first.");
      return;
    }
    const allTrips = await dbService.getAllTrips();
    const targetTrip = allTrips.find(t => t.joinCode?.toUpperCase() === code.trim());
    
    if (!targetTrip) {
      alert(`Trip with code '${code}' not found!`);
      return;
    }

    const memberData = {
      name: user.displayName || user.email?.split('@')[0] || 'Traveler',
      email: user.email,
      uid: user.uid,
      role: 'member',
      avatarColor: user.photoURL || '#2563eb',
      intervals: [
        {
          intervalId: 'int_' + Math.random().toString(36).substr(2, 6),
          joinedAt: new Date().toISOString(),
          leftAt: null
        }
      ]
    };

    await dbService.addMember(targetTrip.id, memberData);
    alert(`Successfully joined ${targetTrip.name}!`);
    
    setCurrentTripId(targetTrip.id);
  };

  const handleCreateNewTrip = async (newTripData) => {
    if (!user) return;
    const timestamp = Date.now();
    const randomStr = Math.random().toString(36).substr(2, 6);
    const newId = `trip_${timestamp}_${randomStr}`;
    const code = 'TRIP' + Math.floor(1000 + Math.random() * 9000);
    const fullTrip = { 
      ...newTripData, 
      id: newId, 
      joinCode: code, 
      creatorUid: user.uid,
      status: 'active',
      createdAt: new Date().toISOString()
    };

    await dbService.saveTrip(newId, fullTrip);
    
    const adminMember = {
      name: user.displayName || user.email?.split('@')[0] || 'Trip Creator',
      email: user.email,
      uid: user.uid,
      role: 'admin',
      avatarColor: user.photoURL || '#2563eb',
      intervals: [
        { intervalId: 'int_1', joinedAt: new Date().toISOString(), leftAt: null }
      ]
    };
    await dbService.addMember(newId, adminMember);

    setCurrentTripId(newId);
    alert(`Created trip '${newTripData.name}'! Join Code: ${code}`);
    
    const updatedUserTrips = [...userTrips, fullTrip];
    setUserTrips(updatedUserTrips);
    tripsRef.current.add(newId);
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setCurrentTripId(null);
    setTrip(null);
    setStops([]);
    setExpenses([]);
    setMembers([]);
    setDataLoaded(false);
  };

  const handleLoadTrip = async (tripId) => {
    setCurrentTripId(tripId);
    setIsJoinModalOpen(false);
  };

  const handleDeleteTrip = async (tripId) => {
    if (!window.confirm(`Delete this trip? All data will be permanently deleted.`)) return;
    await dbService.deleteTrip(tripId);
    const updatedUserTrips = userTrips.filter(t => t.id !== tripId);
    setUserTrips(updatedUserTrips);
    tripsRef.current.delete(tripId);
    if (currentTripId === tripId) {
      if (updatedUserTrips.length > 0) {
        setCurrentTripId(updatedUserTrips[0].id);
      } else {
        setCurrentTripId(null);
      }
    }
  };

  // Show loading state while auth is initializing
  if (authLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-gray-600">Loading TripSplit...</p>
        </div>
      </div>
    );
  }

  // Show landing page for logged out users
  if (!user) {
    return (
      <>
        <LandingPage onSignIn={() => { setJoinModalActiveTab('auth'); setIsJoinModalOpen(true); }} />
        <JoinTripModal
          isOpen={isJoinModalOpen}
          onClose={() => setIsJoinModalOpen(false)}
          onJoinTripWithCode={handleJoinTripWithCode}
          onCreateNewTrip={handleCreateNewTrip}
          userTrips={userTrips}
          onLoadTrip={handleLoadTrip}
          onDeleteTrip={handleDeleteTrip}
          defaultActiveTab={joinModalActiveTab}
          user={user}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans selection:bg-blue-500 selection:text-white">
      
      {/* Top Navbar */}
      <Navbar
        trip={trip}
        members={members}
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        onLoadDemo={handleLoadDemoTrip}
        onOpenJoinModal={(tab) => { setJoinModalActiveTab(tab || 'join'); setIsJoinModalOpen(true); }}
        user={user}
        onSignOut={handleSignOut}
        userTrips={userTrips}
        onHandleLoadTrip={handleLoadTrip}
        onHandleDeleteTrip={handleDeleteTrip}
      />

      {/* Main Content Area */}
      <main className="flex-1">
        {/* Empty State / No Trip Selected */}
        {!currentTripId && (
          <div className="max-w-4xl mx-auto px-4 py-16 text-center">
            <div className="bg-white rounded-3xl p-8 sm:p-12 shadow-xl border border-gray-100">
              <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-inner">
                <Compass className="w-8 h-8" />
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mb-3">
                Welcome, {user.displayName || user.email?.split('@')[0] || 'Traveler'}!
              </h2>
              <p className="text-gray-600 max-w-lg mx-auto mb-8 text-base leading-relaxed">
                You don't have any active trips right now. Get started by creating a new trip, joining an existing trip with a code, or trying our sample Rajasthan trip scenario.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <button
                  onClick={() => { setJoinModalActiveTab('create'); setIsJoinModalOpen(true); }}
                  className="p-6 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold shadow-lg transition-all flex flex-col items-center space-y-2 group"
                >
                  <Compass className="w-6 h-6 group-hover:scale-110 transition-transform" />
                  <span>Create New Trip</span>
                </button>
                <button
                  onClick={() => { setJoinModalActiveTab('join'); setIsJoinModalOpen(true); }}
                  className="p-6 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold shadow-lg transition-all flex flex-col items-center space-y-2 group"
                >
                  <Users className="w-6 h-6 group-hover:scale-110 transition-transform" />
                  <span>Join with Code</span>
                </button>
                <button
                  onClick={handleLoadDemoTrip}
                  className="p-6 bg-amber-500 hover:bg-amber-600 text-white rounded-2xl font-bold shadow-lg transition-all flex flex-col items-center space-y-2 group"
                >
                  <Sparkles className="w-6 h-6 group-hover:scale-110 transition-transform" />
                  <span>Load Demo Trip</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Loading Spinner for Selected Trip */}
        {currentTripId && !dataLoaded && !trip && (
          <div className="max-w-5xl mx-auto px-4 py-20 text-center">
            <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-gray-600">Loading trip data...</p>
          </div>
        )}

        {/* Selected Trip Not Found */}
        {currentTripId && !trip && dataLoaded && (
          <div className="max-w-xl mx-auto px-4 py-20 text-center">
            <div className="bg-white rounded-2xl p-8 shadow-md border border-gray-100">
              <h3 className="text-lg font-bold text-gray-900 mb-2">Trip Not Found</h3>
              <p className="text-gray-600 text-sm mb-6">The selected trip could not be loaded or may have been deleted.</p>
              <button
                onClick={() => {
                  if (userTrips.length > 0) setCurrentTripId(userTrips[0].id);
                  else setCurrentTripId(null);
                }}
                className="px-6 py-2.5 bg-blue-600 text-white rounded-xl font-bold text-sm"
              >
                Select Another Trip
              </button>
            </div>
          </div>
        )}
        
        {trip && currentTab === 'route' && (
          <RouteManager
            trip={trip}
            stops={stops}
            onSaveStop={handleSaveStop}
            onDeleteStop={handleDeleteStop}
            onReorderStops={handleReorderStops}
          />
        )}

        {trip && currentTab === 'expenses' && (
          <ExpenseTracker
            trip={trip}
            members={members}
            expenses={expenses}
            onSaveExpense={handleSaveExpense}
            onDeleteExpense={handleDeleteExpense}
          />
        )}

        {trip && currentTab === 'members' && (
          <MemberManager
            trip={trip}
            members={members}
            onAddMember={handleAddMember}
            onUpdateMember={handleUpdateMember}
          />
        )}

        {trip && currentTab === 'settlement' && (
          <SettlementView
            trip={trip}
            members={members}
            expenses={expenses}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 py-6 text-center text-xs text-gray-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-2">
          <span>
            <strong>TripSplit</strong> — Collaborative Group Trip Planner & Smart Expense Settlement Engine
          </span>
        </div>
      </footer>

      {/* Join / Create Trip Modal */}
      <JoinTripModal
        isOpen={isJoinModalOpen}
        onClose={() => setIsJoinModalOpen(false)}
        onJoinTripWithCode={handleJoinTripWithCode}
        onCreateNewTrip={handleCreateNewTrip}
        userTrips={userTrips}
        onLoadTrip={handleLoadTrip}
        onDeleteTrip={handleDeleteTrip}
        defaultActiveTab={joinModalActiveTab}
        user={user}
      />

    </div>
  );
}

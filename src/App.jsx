import React, { useState, useEffect, useCallback, useRef } from 'react';
import { auth, onAuthStateChanged, signOut } from './firebase/config';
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
        const myTrips = docs.filter(t => t.creatorUid === user.uid);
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
      const deletedIds = [...tripsRef.current];
      const currentIds = trips.map(t => t.id);
      const deletedTripIds = deletedIds.filter(id => !currentIds.includes(id));
      
      if (deletedTripIds.includes(currentTripId)) {
        const remainingTrips = trips.filter(t => t.creatorUid === user?.uid);
        if (remainingTrips.length > 0) {
          setCurrentTripId(remainingTrips[0].id);
        } else {
          setCurrentTripId(null);
        }
      }
      
      tripsRef.current = new Set(currentIds);
      setUserTrips(remainingTrips.filter(t => t.creatorUid === user?.uid));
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
    if (!existingTrip) {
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
    if (!currentTripId) return;
    
    let mounted = true;
    
    const loadTripData = async () => {
      await initializeDemoData(currentTripId);
      
      const unsubMembers = dbService.subscribeMembers(currentTripId, (data) => {
        if (mounted && data && data.length > 0) setMembers(data);
      });

      const unsubStops = dbService.subscribeStops(currentTripId, (data) => {
        if (mounted && data && data.length > 0) setStops(data);
      });

      const unsubExpenses = dbService.subscribeExpenses(currentTripId, (data) => {
        if (mounted && data && data.length > 0) setExpenses(data);
      });

      const tripData = await dbService.getTrip(currentTripId);
      if (mounted && tripData) {
        setTrip(tripData);
      }
      
      setDataLoaded(true);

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
    setDataLoaded(false);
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
  const handleJoinTripWithCode = async (code, memberData) => {
    const allTrips = await dbService.getAllTrips();
    const targetTrip = allTrips.find(t => t.joinCode?.toUpperCase() === code.trim());
    
    if (!targetTrip) {
      alert(`Trip with code '${code}' not found!`);
      return;
    }

    await dbService.addMember(targetTrip.id, memberData);
    alert(`Successfully joined ${targetTrip.name} as ${memberData.name}!`);
    
    setCurrentTripId(targetTrip.id);
    setDataLoaded(false);
  };

  const handleCreateNewTrip = async (newTripData) => {
    const timestamp = Date.now();
    const randomStr = Math.random().toString(36).substr(2, 6);
    const newId = `trip_${timestamp}_${randomStr}`;
    const code = 'TRIP' + Math.floor(1000 + Math.random() * 9000);
    const fullTrip = { 
      ...newTripData, 
      id: newId, 
      joinCode: code, 
      creatorUid: user?.uid,
      status: 'active',
      createdAt: new Date().toISOString()
    };

    await dbService.saveTrip(newId, fullTrip);
    
    const adminMember = {
      name: user?.displayName || user?.email?.split('@')[0] || 'Trip Creator',
      email: user?.email,
      uid: user?.uid,
      role: 'admin',
      avatarColor: user?.photoURL || '#2563eb',
      intervals: [
        { intervalId: 'int_1', joinedAt: new Date().toISOString(), leftAt: null }
      ]
    };
    await dbService.addMember(newId, adminMember);

    setCurrentTripId(newId);
    setDataLoaded(false);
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
    setDataLoaded(false);
    setIsJoinModalOpen(false);
  };

  const handleDeleteTrip = async (tripId) => {
    if (!window.confirm(`Delete this trip? All data will be permanently deleted.`)) return;
    await dbService.deleteTrip(tripId);
    const updatedUserTrips = userTrips.filter(t => t.id !== tripId);
    setUserTrips(updatedUserTrips);
    tripsRef.current.delete(tripId);
    if (currentTripId === tripId) {
      const otherTrips = userTrips.filter(t => t.id !== tripId);
      if (otherTrips.length > 0) {
        setCurrentTripId(otherTrips[0].id);
        setDataLoaded(false);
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
        onOpenJoinModal={() => { setJoinModalActiveTab('join'); setIsJoinModalOpen(true); }}
        user={user}
        onSignOut={handleSignOut}
        userTrips={userTrips}
        onHandleLoadTrip={handleLoadTrip}
        onHandleDeleteTrip={handleDeleteTrip}
      />

      {/* Main Content Area */}
      <main className="flex-1">
        {!dataLoaded && !trip && (
          <div className="max-w-5xl mx-auto px-4 py-20 text-center">
            <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-gray-600">Loading trip data...</p>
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

        {trip && !dataLoaded && (
          <div className="max-w-5xl mx-auto px-4 py-20 text-center">
            <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-gray-600">Loading trip data...</p>
          </div>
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
      />

    </div>
  );
}
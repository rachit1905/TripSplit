import React, { useState, useEffect, useCallback } from 'react';
import { auth, onAuthStateChanged, signOut } from './firebase/config';
import Navbar from './components/Navbar';
import RouteManager from './components/RouteManager';
import ExpenseTracker from './components/ExpenseTracker';
import MemberManager from './components/MemberManager';
import SettlementView from './components/SettlementView';
import JoinTripModal from './components/JoinTripModal';
import LandingPage from './components/LandingPage';

import { dbService } from './services/db';
import { defaultDemoTrip, defaultDemoMembers, defaultDemoStops, defaultDemoExpenses } from './utils/demoData';

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [currentTripId, setCurrentTripId] = useState('demo_trip_rajasthan');
  const [trip, setTrip] = useState(null);
  const [stops, setStops] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [members, setMembers] = useState([]);
  const [currentTab, setCurrentTab] = useState('route');
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [dataLoaded, setDataLoaded] = useState(false);

  // Auth state listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return unsubscribe;
  }, []);

  // Initialize demo data on first load if missing (only for demo trip)
  const initializeDemoData = useCallback(async (tripId) => {
    let existingTrip = await dbService.getTrip(tripId);
    if (!existingTrip) {
      // Save initial default Rajasthan demo scenario
      await dbService.saveTrip(tripId, defaultDemoTrip);
      for (const m of defaultDemoMembers) {
        await dbService.addMember(tripId, m);
      }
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
      // Initialize demo data if needed
      await initializeDemoData(currentTripId);
      
      // Subscribe to realtime updates
      const unsubMembers = dbService.subscribeMembers(currentTripId, (data) => {
        if (mounted && data && data.length > 0) setMembers(data);
      });

      const unsubStops = dbService.subscribeStops(currentTripId, (data) => {
        if (mounted && data && data.length > 0) setStops(data);
      });

      const unsubExpenses = dbService.subscribeExpenses(currentTripId, (data) => {
        if (mounted && data && data.length > 0) setExpenses(data);
      });

      // Also get initial trip data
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

  // Reset to sample Rajasthan Trip scenario
  const handleResetDemo = async () => {
    if (window.confirm("Load sample 'Rajasthan Trip' pre-filled scenario for quick evaluation?")) {
      const demoId = 'demo_trip_rajasthan_' + Date.now();
      await dbService.saveTrip(demoId, defaultDemoTrip);
      for (const m of defaultDemoMembers) {
        await dbService.addMember(demoId, m);
      }
      for (const s of defaultDemoStops) {
        await dbService.saveStop(demoId, s.id, s);
      }
      for (const e of defaultDemoExpenses) {
        await dbService.saveExpense(demoId, e.id, e);
      }
      setCurrentTripId(demoId);
      setDataLoaded(false);
      alert("Demo Trip Loaded! Explore Route, Expenses, Members & End-of-trip Settlement.");
    }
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
    await dbService.addMember(currentTripId, memberData);
    alert(`Successfully joined ${trip?.name || 'trip'} as ${memberData.name}!`);
  };

  const handleCreateNewTrip = async (newTripData) => {
    const newId = 'trip_' + Math.random().toString(36).substr(2, 9);
    const code = 'TRIP' + Math.floor(1000 + Math.random() * 9000);
    const fullTrip = { ...newTripData, joinCode: code, status: 'active' };

    await dbService.saveTrip(newId, fullTrip);
    
    // Add creator as initial admin member
    const adminMember = {
      name: 'Trip Creator (Admin)',
      email: 'creator@example.com',
      role: 'admin',
      avatarColor: '#2563eb',
      intervals: [
        { intervalId: 'int_1', joinedAt: new Date().toISOString(), leftAt: null }
      ]
    };
    await dbService.addMember(newId, adminMember);

    setCurrentTripId(newId);
    setTrip(fullTrip);
    setStops([]);
    setExpenses([]);
    setMembers([adminMember]);
    setDataLoaded(true);
    alert(`Created trip '${newTripData.name}'! Join Code: ${code}`);
  };

  const handleSignOut = async () => {
    await signOut(auth);
    // Reset state
    setCurrentTripId('demo_trip_rajasthan');
    setTrip(null);
    setStops([]);
    setExpenses([]);
    setMembers([]);
    setDataLoaded(false);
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
    return <LandingPage onSignIn={() => setIsJoinModalOpen(true)} />;
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans selection:bg-blue-500 selection:text-white">
      
      {/* Top Navbar */}
      <Navbar
        trip={trip}
        members={members}
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        onResetDemo={handleResetDemo}
        onOpenJoinModal={() => setIsJoinModalOpen(true)}
        user={user}
        onSignOut={handleSignOut}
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
          <span className="text-gray-400">
            Built with React.js, Tailwind CSS & Firebase
          </span>
        </div>
      </footer>

      {/* Join / Create Trip Modal */}
      <JoinTripModal
        isOpen={isJoinModalOpen}
        onClose={() => setIsJoinModalOpen(false)}
        onJoinTripWithCode={handleJoinTripWithCode}
        onCreateNewTrip={handleCreateNewTrip}
      />

    </div>
  );
}
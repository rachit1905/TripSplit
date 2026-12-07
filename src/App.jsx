import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import RouteManager from './components/RouteManager';
import ExpenseTracker from './components/ExpenseTracker';
import MemberManager from './components/MemberManager';
import SettlementView from './components/SettlementView';
import JoinTripModal from './components/JoinTripModal';

import { dbService } from './services/db';
import { defaultDemoTrip, defaultDemoMembers, defaultDemoStops, defaultDemoExpenses } from './utils/demoData';

export default function App() {
  const [currentTripId, setCurrentTripId] = useState('demo_trip_rajasthan');
  const [trip, setTrip] = useState(defaultDemoTrip);
  const [stops, setStops] = useState(defaultDemoStops);
  const [expenses, setExpenses] = useState(defaultDemoExpenses);
  const [members, setMembers] = useState(defaultDemoMembers);

  const [currentTab, setCurrentTab] = useState('route'); // 'route' | 'expenses' | 'members' | 'settlement'
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);

  // Initialize demo data on first load if missing
  useEffect(() => {
    const initData = async () => {
      let existingTrip = await dbService.getTrip(currentTripId);
      if (!existingTrip) {
        // Save initial default Rajasthan demo scenario
        await dbService.saveTrip(currentTripId, defaultDemoTrip);
        for (const m of defaultDemoMembers) {
          await dbService.addMember(currentTripId, m);
        }
        for (const s of defaultDemoStops) {
          await dbService.saveStop(currentTripId, s.id, s);
        }
        for (const e of defaultDemoExpenses) {
          await dbService.saveExpense(currentTripId, e.id, e);
        }
        existingTrip = defaultDemoTrip;
      }
      setTrip(existingTrip);
    };

    initData();
  }, [currentTripId]);

  // Realtime Subscriptions
  useEffect(() => {
    if (!currentTripId) return;

    const unsubMembers = dbService.subscribeMembers(currentTripId, (data) => {
      if (data && data.length > 0) setMembers(data);
    });

    const unsubStops = dbService.subscribeStops(currentTripId, (data) => {
      if (data && data.length > 0) setStops(data);
    });

    const unsubExpenses = dbService.subscribeExpenses(currentTripId, (data) => {
      if (data && data.length > 0) setExpenses(data);
    });

    return () => {
      if (unsubMembers) unsubMembers();
      if (unsubStops) unsubStops();
      if (unsubExpenses) unsubExpenses();
    };
  }, [currentTripId]);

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
      setTrip(defaultDemoTrip);
      setMembers(defaultDemoMembers);
      setStops(defaultDemoStops);
      setExpenses(defaultDemoExpenses);
      alert("Demo Trip Loaded! Explore Route, Expenses, Members & End-of-trip Settlement.");
    }
  };

  // Stop Actions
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
    // In live system, search for trip with joinCode matching `code`
    await dbService.addMember(currentTripId, memberData);
    alert(`Successfully joined ${trip.name} as ${memberData.name}!`);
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
    alert(`Created trip '${newTripData.name}'! Join Code: ${code}`);
  };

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
      />

      {/* Main Content Area */}
      <main className="flex-1">
        {currentTab === 'route' && (
          <RouteManager
            trip={trip}
            stops={stops}
            onSaveStop={handleSaveStop}
            onDeleteStop={handleDeleteStop}
            onReorderStops={handleReorderStops}
          />
        )}

        {currentTab === 'expenses' && (
          <ExpenseTracker
            trip={trip}
            members={members}
            expenses={expenses}
            onSaveExpense={handleSaveExpense}
            onDeleteExpense={handleDeleteExpense}
          />
        )}

        {currentTab === 'members' && (
          <MemberManager
            trip={trip}
            members={members}
            onAddMember={handleAddMember}
            onUpdateMember={handleUpdateMember}
          />
        )}

        {currentTab === 'settlement' && (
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

import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { auth, onAuthStateChanged, signOut } from './firebase/config';
import { Compass, Users, Sparkles, AlertCircle } from 'lucide-react';
import Navbar from './components/Navbar';
import RouteManager from './components/RouteManager';
import ExpenseTracker from './components/ExpenseTracker';
import MemberManager from './components/MemberManager';
import JoinTripModal from './components/JoinTripModal';
import AccountModal from './components/AccountModal';
import LandingPage from './components/LandingPage';

const SettlementView = lazy(() => import('./components/SettlementView'));
import { dbService } from './services/db';
import { defaultDemoTrip, defaultDemoMembers, defaultDemoStops, defaultDemoExpenses } from './utils/demoData';
import { areAllSettlementsDone } from './utils/settlement';
import { toLocalDateTimeInput, shiftDateTimeByDays, setDatePartPreservingTime } from './utils/date';
import {
  getMemberEntryExit,
  getTripTimeBounds,
  hasTripEnded,
  areAllMembersLeft,
  clampTimestampToBounds,
  clampMemberDatesToBounds,
  isUserTripAdmin
} from './utils/presence';
import { ToastProvider, useToast } from './context/ToastContext';
import { ConfirmProvider, useConfirm } from './context/ConfirmContext';

const PENDING_JOIN_STORAGE_KEY = 'tripsplit_pending_join_code';
const ACTIVE_TRIP_STORAGE_PREFIX = 'tripsplit_active_trip_';

function getSavedTripIdForUser(uid) {
  if (!uid) return '';
  try {
    return localStorage.getItem(`${ACTIVE_TRIP_STORAGE_PREFIX}${uid}`) || '';
  } catch {
    return '';
  }
}

function saveActiveTripIdForUser(uid, tripId) {
  if (!uid) return;
  try {
    const key = `${ACTIVE_TRIP_STORAGE_PREFIX}${uid}`;
    if (tripId) {
      localStorage.setItem(key, tripId);
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors
  }
}

function TripContentSkeleton() {
  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-4 py-5 sm:py-8 space-y-6 animate-pulse" aria-busy="true" aria-label="Loading trip content">
      <div className="rounded-2xl bg-gray-200/80 p-5 sm:p-6 h-32 sm:h-36 flex flex-col justify-between">
        <div className="space-y-2.5">
          <div className="h-3 w-32 bg-gray-300 rounded" />
          <div className="h-7 w-56 sm:w-72 bg-gray-300 rounded-lg" />
          <div className="h-3.5 w-48 sm:w-80 bg-gray-300/80 rounded" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className={`bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 shadow-sm space-y-3 ${
              idx === 2 ? 'md:col-span-2' : ''
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-gray-200" />
                <div className="space-y-2">
                  <div className="h-4 w-36 bg-gray-200 rounded" />
                  <div className="h-3 w-24 bg-gray-100 rounded" />
                </div>
              </div>
              <div className="h-6 w-16 bg-gray-200 rounded-full" />
            </div>
            <div className="h-12 bg-gray-100 rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  );
}

function BootSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col" aria-busy="true" aria-label="Loading TripSplit">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 animate-pulse">
          <div className="flex justify-between items-center h-14 sm:h-16 gap-3">
            <div className="flex items-center space-x-3">
              <div className="w-10 sm:w-28 h-9 bg-gray-200 rounded-xl" />
              <div className="w-32 sm:w-44 h-9 bg-gray-100 rounded-xl" />
            </div>
            <div className="flex items-center space-x-2">
              <div className="hidden sm:block w-20 h-8 bg-gray-100 rounded-lg" />
              <div className="hidden sm:block w-24 h-8 bg-gray-200 rounded-lg" />
              <div className="w-16 sm:w-28 h-8 bg-gray-100 rounded-lg" />
            </div>
          </div>
          <div className="flex space-x-3 border-t border-gray-100 py-2">
            <div className="h-8 w-20 bg-gray-100 rounded-lg" />
            <div className="h-8 w-24 bg-gray-100 rounded-lg" />
            <div className="h-8 w-24 bg-gray-100 rounded-lg" />
            <div className="h-8 w-24 bg-gray-100 rounded-lg" />
          </div>
        </div>
      </header>
      <main className="flex-1">
        <TripContentSkeleton />
      </main>
    </div>
  );
}

function getInitialPendingJoinCode() {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('join');
    if (fromUrl && fromUrl.trim()) {
      const normalized = fromUrl.trim().toUpperCase();
      localStorage.setItem(PENDING_JOIN_STORAGE_KEY, normalized);
      return normalized;
    }
    return localStorage.getItem(PENDING_JOIN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function AppContent() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [currentTripId, setCurrentTripId] = useState(null);
  const [trip, setTrip] = useState(null);
  const [stops, setStops] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [members, setMembers] = useState([]);
  const [settlements, setSettlements] = useState({});
  const [currentTab, setCurrentTab] = useState('route');
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [joinModalActiveTab, setJoinModalActiveTab] = useState('join');
  const [editingTrip, setEditingTrip] = useState(null);
  const [initialJoinCode, setInitialJoinCode] = useState(() => getInitialPendingJoinCode());
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [tripsLoaded, setTripsLoaded] = useState(false);
  const [initialTripReady, setInitialTripReady] = useState(false);

  // Track created and joined trips to show in user's trip list
  const [userTrips, setUserTrips] = useState([]);
  const [tripStatusMap, setTripStatusMap] = useState({});
  const tripsRef = useRef(new Set());
  const currentTripIdRef = useRef(currentTripId);
  currentTripIdRef.current = currentTripId;
  const promptedLoggedOutInviteRef = useRef(false);
  const promptedSignedInInviteRef = useRef(false);

  const { showToast } = useToast();
  const { requestConfirm } = useConfirm();

  const isUserVerified = user?.emailVerified || user?.providerData?.some(p => p.providerId === 'google.com');
  const isCurrentAdmin = isUserTripAdmin(trip, members, user?.uid);

  const clearPendingJoinCode = () => {
    try {
      localStorage.removeItem(PENDING_JOIN_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setInitialJoinCode('');
  };

  // Strip ?join=CODE from the browser URL once captured
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has('join')) {
      const cleanUrl = `${window.location.pathname}${window.location.hash || ''}`;
      window.history.replaceState({}, '', cleanUrl);
    }
  }, []);

  // Prompt logged-out visitors arriving via an invite link to sign in / sign up
  useEffect(() => {
    if (!authLoading && !user && initialJoinCode && !promptedLoggedOutInviteRef.current) {
      promptedLoggedOutInviteRef.current = true;
      setIsAccountModalOpen(true);
    }
  }, [authLoading, user, initialJoinCode]);

  // Open join modal automatically once user is signed in & verified with an invite code
  useEffect(() => {
    if (user && initialTripReady && initialJoinCode) {
      if (isUserVerified) {
        setEditingTrip(null);
        setJoinModalActiveTab('join');
        setIsJoinModalOpen(true);
      } else if (!promptedSignedInInviteRef.current) {
        promptedSignedInInviteRef.current = true;
        showToast(`Verify your email to join trip ${initialJoinCode}.`, 'warning');
        setIsAccountModalOpen(true);
      }
    }
  }, [user, initialTripReady, isUserVerified, initialJoinCode, showToast]);

  // Subscribe to user's trips (created or joined)
  useEffect(() => {
    if (!user) return;
    let active = true;
    setTripsLoaded(false);

    const init = async () => {
      try {
        const initialTrips = await dbService.getUserTrips(user.uid);
        if (!active) return;
        setUserTrips(initialTrips);
        tripsRef.current = new Set(initialTrips.map(t => t.id));
        if (initialTrips.length > 0 && !currentTripIdRef.current) {
          const savedId = getSavedTripIdForUser(user.uid);
          const matchedSaved = savedId && initialTrips.some(t => t.id === savedId);
          setCurrentTripId(matchedSaved ? savedId : initialTrips[0].id);
        }
      } catch (err) {
        console.error('Failed to load user trips:', err);
      } finally {
        if (active) setTripsLoaded(true);
      }
    };
    init();

    const unsubscribe = dbService.subscribeUserTrips(user.uid, (myTrips) => {
      if (!active) return;
      const previousIds = [...tripsRef.current];
      const currentIds = myTrips.map(t => t.id);
      const removedIds = previousIds.filter(id => !currentIds.includes(id));

      setUserTrips(myTrips);
      tripsRef.current = new Set(currentIds);

      if (currentTripIdRef.current && removedIds.includes(currentTripIdRef.current)) {
        setCurrentTripId(myTrips.length > 0 ? myTrips[0].id : null);
      } else if (!currentTripIdRef.current && myTrips.length > 0) {
        const savedId = getSavedTripIdForUser(user.uid);
        const matchedSaved = savedId && myTrips.some(t => t.id === savedId);
        setCurrentTripId(matchedSaved ? savedId : myTrips[0].id);
      }

      // Keep active trip header metadata synced when updated
      if (currentTripIdRef.current) {
        const updatedCurrent = myTrips.find(t => t.id === currentTripIdRef.current);
        if (updatedCurrent) {
          setTrip(updatedCurrent);
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [user]);

  // Auth state listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);

      if (!currentUser) {
        setCurrentTripId(null);
        setTrip(null);
        setStops([]);
        setExpenses([]);
        setMembers([]);
        setSettlements({});
        setUserTrips([]);
        setTripStatusMap({});
        tripsRef.current.clear();
        setDataLoaded(false);
        setTripsLoaded(false);
        setInitialTripReady(false);
      } else {
        setInitialTripReady(false);
      }
    });
    return unsubscribe;
  }, []);

  // Wait until initial trips and first selected trip data are ready before revealing dashboard
  useEffect(() => {
    if (authLoading || !user) return;
    if (tripsLoaded && (!currentTripId || dataLoaded)) {
      setInitialTripReady(true);
    }
  }, [authLoading, user, tripsLoaded, currentTripId, dataLoaded]);

  // Persist active trip selection per signed-in user across page reloads
  useEffect(() => {
    if (!user?.uid || !tripsLoaded) return;
    saveActiveTripIdForUser(user.uid, currentTripId);
  }, [user?.uid, tripsLoaded, currentTripId]);

  // Keep live settlement completion, ended status, and admin status for current trip
  useEffect(() => {
    if (!currentTripId) return;
    const isAllSettled = areAllSettlementsDone(members, expenses, settlements);
    const ended = hasTripEnded(stops, trip, Date.now(), members);
    setTripStatusMap(prev => {
      const existing = prev[currentTripId];
      if (
        existing &&
        existing.isAllSettled === isAllSettled &&
        existing.hasEnded === ended &&
        existing.isAdmin === isCurrentAdmin
      ) {
        return prev;
      }
      return {
        ...prev,
        [currentTripId]: { isAllSettled, hasEnded: ended, isAdmin: isCurrentAdmin }
      };
    });
  }, [currentTripId, trip, stops, members, expenses, settlements, isCurrentAdmin]);

  // Compute settlement, ended, and admin status for other trips in My Trips
  useEffect(() => {
    if (!user || userTrips.length === 0) return;
    let active = true;
    const otherTrips = userTrips.filter(t => t.id !== currentTripId);
    if (otherTrips.length === 0) return;

    Promise.all(
      otherTrips.map(async (t) => {
        try {
          const [m, e, s, st] = await Promise.all([
            dbService.getMembers(t.id),
            dbService.getExpenses(t.id),
            dbService.getSettlements(t.id),
            dbService.getStops(t.id)
          ]);
          return [t.id, {
            isAllSettled: areAllSettlementsDone(m, e, s),
            hasEnded: hasTripEnded(st, t, Date.now(), m),
            isAdmin: isUserTripAdmin(t, m, user.uid)
          }];
        } catch {
          return [t.id, { isAllSettled: false, hasEnded: false, isAdmin: t.creatorUid === user.uid }];
        }
      })
    ).then((entries) => {
      if (!active) return;
      setTripStatusMap(prev => {
        const next = { ...prev };
        entries.forEach(([id, val]) => {
          next[id] = val;
        });
        return next;
      });
    });

    return () => {
      active = false;
    };
  }, [user, userTrips, currentTripId]);

  // Load trip data when currentTripId changes
  useEffect(() => {
    if (!currentTripId) {
      setTrip(null);
      setStops([]);
      setExpenses([]);
      setMembers([]);
      setSettlements({});
      setDataLoaded(true);
      return;
    }

    let mounted = true;
    setDataLoaded(false);
    setTrip(null);

    let unsubMembers;
    let unsubStops;
    let unsubExpenses;
    let unsubSettlements;

    const loadTripData = async () => {
      try {
        unsubMembers = dbService.subscribeMembers(currentTripId, (data) => {
          if (mounted) setMembers(data || []);
        });

        unsubStops = dbService.subscribeStops(currentTripId, (data) => {
          if (mounted) setStops(data || []);
        });

        unsubExpenses = dbService.subscribeExpenses(currentTripId, (data) => {
          if (mounted) setExpenses(data || []);
        });

        unsubSettlements = dbService.subscribeSettlements(currentTripId, (data) => {
          if (mounted) setSettlements(data || {});
        });

        const tripData = await dbService.getTrip(currentTripId);
        if (mounted) {
          if (tripData) {
            setTrip(tripData);
          }
          setDataLoaded(true);
        }
      } catch (err) {
        console.error('Failed to load trip data:', err);
        if (mounted) {
          setDataLoaded(true);
          showToast('Failed to load trip details.', 'error');
        }
      }
    };

    loadTripData();
    return () => {
      mounted = false;
      if (unsubMembers) unsubMembers();
      if (unsubStops) unsubStops();
      if (unsubExpenses) unsubExpenses();
      if (unsubSettlements) unsubSettlements();
    };
  }, [currentTripId, showToast]);

  // Load sample Rajasthan Trip scenario with logged-in user as organizer + sample companions
  const handleLoadDemoTrip = async () => {
    if (!user) {
      showToast("Please sign in first to load the demo trip.", 'warning');
      setIsAccountModalOpen(true);
      return;
    }
    if (!isUserVerified) {
      showToast("Please verify your email to load demo trips.", 'warning');
      return;
    }

    requestConfirm(
      "Load the sample 'Rajasthan Heritage Road Trip' with your account as the organizer and sample group expenses?",
      async () => {
        try {
          const timestamp = Date.now();
          const randomStr = Math.random().toString(36).substr(2, 6);
          const demoId = `demo_trip_rajasthan_${timestamp}_${randomStr}`;
          const code = 'RAJ' + Math.floor(1000 + Math.random() * 9000);

          const demoTripData = {
            ...defaultDemoTrip,
            id: demoId,
            joinCode: code,
            creatorUid: user.uid,
            memberUids: [user.uid],
            createdAt: new Date().toISOString()
          };
          await dbService.saveTrip(demoId, demoTripData);

          const memberIdMap = {};
          const organizerId = await dbService.addMember(demoId, {
            name: user.displayName || user.email?.split('@')[0] || 'You (Organizer)',
            email: user.email,
            uid: user.uid,
            role: 'admin',
            photoURL: user.photoURL || null,
            avatarColor: '#2563eb',
            joinedAt: '2026-03-01T08:00:00Z',
            leftAt: null
          });
          memberIdMap.user_aman = organizerId;

          for (const sampleMember of defaultDemoMembers.slice(1)) {
            const { id: sampleId, ...memberFields } = sampleMember;
            const createdId = await dbService.addMember(demoId, memberFields);
            memberIdMap[sampleId] = createdId;
          }

          for (const s of defaultDemoStops) {
            await dbService.saveStop(demoId, s.id, s);
          }

          for (const e of defaultDemoExpenses) {
            const remappedExpense = {
              ...e,
              createdByUid: user.uid,
              createdByName: user.displayName || user.email?.split('@')[0] || 'Organizer',
              paidById: memberIdMap[e.paidById] || organizerId,
              participantIds: (e.participantIds || []).map(pid => memberIdMap[pid] || organizerId)
            };
            await dbService.saveExpense(demoId, e.id, remappedExpense);
          }

          setUserTrips(prev => {
            tripsRef.current.add(demoId);
            return prev.some(t => t.id === demoId) ? prev : [...prev, demoTripData];
          });

          setCurrentTripId(demoId);
          setCurrentTab('route');
          showToast("Demo Trip loaded! Explore Route, Expenses, Group, and Settlement.", 'success');
        } catch (err) {
          console.error('Demo trip load error:', err);
          showToast("Could not load demo trip. Please try again.", 'error');
        }
      },
      {
        title: 'Load Sample Trip',
        confirmText: 'Load Demo Trip',
        variant: 'primary'
      }
    );
  };

  const syncMembersWithTripBounds = async (tripId, updatedStops, targetTrip = trip, previousBounds = null) => {
    const bounds = getTripTimeBounds(updatedStops, targetTrip);
    const currentMembers = tripId === currentTripIdRef.current ? members : await dbService.getMembers(tripId);
    await Promise.all(
      (currentMembers || []).map(async (m) => {
        const { joinedAt, leftAt, changed } = clampMemberDatesToBounds(m, bounds, previousBounds);
        if (changed) {
          await dbService.updateMember(tripId, m.id, { joinedAt, leftAt });
        }
      })
    );
  };

  // Stop Actions (Members & Admins)
  const handleSaveStop = async (stopId, stopData) => {
    try {
      const previousBounds = getTripTimeBounds(stops, trip);
      const savedId = await dbService.saveStop(currentTripId, stopId, stopData);
      const updatedStops = stopId
        ? stops.map(s => (s.id === stopId ? { ...s, ...stopData } : s))
        : [...stops, { ...stopData, id: savedId }];
      updatedStops.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      await syncMembersWithTripBounds(currentTripId, updatedStops, trip, previousBounds);
      showToast(stopId ? 'Stop updated.' : 'Stop added to route.', 'success');
      return savedId;
    } catch (err) {
      console.error('Save stop error:', err);
      showToast('Failed to save stop. Please try again.', 'error');
      throw err;
    }
  };

  const handleDeleteStop = (stopId) => {
    const target = stops.find(s => s.id === stopId);
    requestConfirm(
      `Remove "${target?.name || 'this stop'}" from the route?`,
      async () => {
        try {
          const previousBounds = getTripTimeBounds(stops, trip);
          await dbService.deleteStop(currentTripId, stopId);
          const remainingStops = stops.filter(s => s.id !== stopId);
          await syncMembersWithTripBounds(currentTripId, remainingStops, trip, previousBounds);
          showToast('Stop removed.', 'success');
        } catch (err) {
          console.error('Delete stop error:', err);
          showToast('Failed to delete stop.', 'error');
        }
      },
      { title: 'Delete Stop', confirmText: 'Delete' }
    );
  };

  const handleReorderStops = async (reorderedStops) => {
    const previousStops = stops;
    const previousBounds = getTripTimeBounds(previousStops, trip);
    setStops(reorderedStops);
    try {
      await dbService.reorderStops(currentTripId, reorderedStops);
      await syncMembersWithTripBounds(currentTripId, reorderedStops, trip, previousBounds);
    } catch (err) {
      console.error('Reorder stops error:', err);
      setStops(previousStops);
      showToast('Failed to reorder stops.', 'error');
    }
  };

  // Expense Actions
  const canManageExpense = (expense) =>
    isCurrentAdmin || Boolean(user?.uid && expense?.createdByUid === user.uid);

  const handleSaveExpense = async (expenseId, expenseData) => {
    try {
      let payload = expenseData;
      if (expenseId) {
        const existing = expenses.find(e => e.id === expenseId);
        if (existing && !canManageExpense(existing)) {
          showToast('You can only edit expenses you added.', 'error');
          return;
        }
        payload = {
          ...expenseData,
          createdByUid: existing?.createdByUid ?? null,
          createdByName: existing?.createdByName ?? null
        };
      } else {
        payload = {
          ...expenseData,
          createdByUid: user?.uid || null,
          createdByName: user?.displayName || user?.email?.split('@')[0] || 'Member'
        };
      }

      await dbService.saveExpense(currentTripId, expenseId, payload);
      showToast(expenseId ? 'Expense updated.' : 'Expense recorded.', 'success');
    } catch (err) {
      console.error('Save expense error:', err);
      showToast('Failed to save expense. Please try again.', 'error');
      throw err;
    }
  };

  const handleDeleteExpense = (expenseId) => {
    const target = expenses.find(e => e.id === expenseId);
    if (target && !canManageExpense(target)) {
      showToast('You can only delete expenses you added.', 'error');
      return;
    }
    requestConfirm(
      `Delete expense "${target?.title || 'this expense'}"? Balances will be recalculated.`,
      async () => {
        try {
          await dbService.deleteExpense(currentTripId, expenseId);
          showToast('Expense deleted.', 'success');
        } catch (err) {
          console.error('Delete expense error:', err);
          showToast('Failed to delete expense.', 'error');
        }
      },
      { title: 'Delete Expense', confirmText: 'Delete' }
    );
  };

  // Member Actions
  const handleAddMember = async (memberData) => {
    try {
      await dbService.addMember(currentTripId, memberData);
      showToast(`${memberData.name} added to trip.`, 'success');
    } catch (err) {
      console.error('Add member error:', err);
      showToast('Failed to add member.', 'error');
      throw err;
    }
  };

  const handleUpdateMember = async (memberId, updateData) => {
    const targetMember = members.find(m => m.id === memberId);
    if (!isCurrentAdmin) {
      if (!user || targetMember?.uid !== user.uid) {
        showToast('You can only edit your own entry and exit times.', 'error');
        throw new Error('Unauthorized member edit');
      }
      if ('role' in updateData) {
        showToast('Only admins can change member roles.', 'error');
        throw new Error('Unauthorized role change');
      }
    }
    try {
      await dbService.updateMember(currentTripId, memberId, updateData);
    } catch (err) {
      console.error('Update member error:', err);
      showToast('Failed to update member.', 'error');
      throw err;
    }
  };

  const handleDeleteMember = (member) => {
    const isReferencedInExpense = expenses.some(
      e => e.paidById === member.id || (e.participantIds || []).includes(member.id)
    );

    if (isReferencedInExpense) {
      showToast(
        `${member.name} is part of existing expenses. Edit their entry/exit dates or update those expenses first.`,
        'warning'
      );
      return;
    }

    requestConfirm(
      `Remove ${member.name} from this trip?`,
      async () => {
        try {
          await dbService.deleteMember(currentTripId, member.id, member.uid || null);
          showToast(`${member.name} removed from trip.`, 'success');
        } catch (err) {
          console.error('Delete member error:', err);
          showToast('Failed to remove member.', 'error');
        }
      },
      { title: 'Remove Member', confirmText: 'Remove' }
    );
  };

  // Settlement Persistence (Admin only)
  const handleToggleSettlement = async (txKey, isSettled, txData) => {
    if (!currentTripId) return;
    if (!isCurrentAdmin) {
      showToast('Only trip admins can mark settlements.', 'error');
      return;
    }
    try {
      await dbService.toggleSettlement(currentTripId, txKey, isSettled, {
        ...txData,
        markedByUid: user?.uid || null
      });
    } catch (err) {
      console.error('Toggle settlement error:', err);
      showToast('Failed to update settlement status.', 'error');
    }
  };

  // Join, Create, Edit, Leave & Delete Trip Actions
  const handleJoinTripWithCode = async (code) => {
    if (!user) {
      showToast("Please sign in first.", 'warning');
      return false;
    }
    if (!isUserVerified) {
      showToast("Please verify your email to join trips.", 'warning');
      return false;
    }

    try {
      const normalizedCode = code.trim().toUpperCase();
      const targetTrip = await dbService.findTripByJoinCode(normalizedCode);

      if (!targetTrip) {
        showToast(`Trip with code '${normalizedCode}' not found!`, 'error');
        return false;
      }

      const [existingMembers, tripStops] = await Promise.all([
        dbService.getMembers(targetTrip.id),
        dbService.getStops(targetTrip.id)
      ]);
      const bounds = getTripTimeBounds(tripStops, targetTrip);
      const clampedJoinMs = clampTimestampToBounds(Date.now(), bounds);
      const clampedJoinIso = clampedJoinMs !== null ? new Date(clampedJoinMs).toISOString() : new Date().toISOString();
      const normalizedUserEmail = (user.email || '').trim().toLowerCase();
      const existingByUid = existingMembers.find(m => m.uid === user.uid);
      const existingByEmail = !existingByUid && normalizedUserEmail
        ? existingMembers.find(
            m => !m.uid && (m.email || '').trim().toLowerCase() === normalizedUserEmail
          )
        : null;

      if (existingByEmail) {
        await dbService.addMemberUidToTrip(targetTrip.id, user.uid);
        const entryExit = getMemberEntryExit(existingByEmail);
        const existingJoinMs = entryExit.joinedAt ? new Date(entryExit.joinedAt).getTime() : clampedJoinMs;
        const safeJoinMs = clampTimestampToBounds(existingJoinMs, bounds);
        await dbService.updateMember(targetTrip.id, existingByEmail.id, {
          uid: user.uid,
          name: user.displayName || existingByEmail.name,
          email: user.email || existingByEmail.email,
          photoURL: user.photoURL || existingByEmail.photoURL || null,
          joinedAt: safeJoinMs !== null ? new Date(safeJoinMs).toISOString() : clampedJoinIso,
          leftAt: null
        });
        showToast(`Synced your profile and joined ${targetTrip.name}!`, 'success');
      } else if (!existingByUid) {
        const memberData = {
          name: user.displayName || user.email?.split('@')[0] || 'Traveler',
          email: user.email,
          uid: user.uid,
          role: 'member',
          photoURL: user.photoURL || null,
          avatarColor: '#2563eb',
          joinedAt: clampedJoinIso,
          leftAt: null
        };

        await dbService.addMember(targetTrip.id, memberData);
        showToast(`Successfully joined ${targetTrip.name}!`, 'success');
      } else {
        await dbService.addMemberUidToTrip(targetTrip.id, user.uid).catch(() => {});
        const entryExit = getMemberEntryExit(existingByUid);
        if (entryExit.leftAt) {
          const existingJoinMs = entryExit.joinedAt ? new Date(entryExit.joinedAt).getTime() : clampedJoinMs;
          const safeJoinMs = clampTimestampToBounds(existingJoinMs, bounds);
          await dbService.updateMember(targetTrip.id, existingByUid.id, {
            joinedAt: safeJoinMs !== null ? new Date(safeJoinMs).toISOString() : clampedJoinIso,
            leftAt: null
          });
          showToast(`Rejoined ${targetTrip.name}!`, 'success');
        } else {
          showToast(`You are already a member of ${targetTrip.name}.`, 'info');
        }
      }

      const existingUids = Array.isArray(targetTrip.memberUids) ? targetTrip.memberUids : [];
      const existingLeft = Array.isArray(targetTrip.leftUids) ? targetTrip.leftUids : [];
      const nextLeftUids = existingLeft.filter(id => id !== user.uid);
      const { maxExitMs } = bounds;
      const scheduledEnded = maxExitMs !== null && Date.now() >= maxExitMs;
      const shouldReactivate = targetTrip.status === 'ended' && !scheduledEnded;
      if (shouldReactivate) {
        await dbService.updateTrip(targetTrip.id, { status: 'active', endedAt: null }).catch(() => {});
      }
      const updatedTrip = {
        ...targetTrip,
        memberUids: existingUids.includes(user.uid) ? existingUids : [...existingUids, user.uid],
        leftUids: nextLeftUids,
        ...(shouldReactivate ? { status: 'active', endedAt: null } : {})
      };

      setUserTrips(prev => {
        tripsRef.current.add(updatedTrip.id);
        return prev.some(t => t.id === updatedTrip.id)
          ? prev.map(t => (t.id === updatedTrip.id ? updatedTrip : t))
          : [...prev, updatedTrip];
      });

      clearPendingJoinCode();
      setCurrentTripId(updatedTrip.id);
      return true;
    } catch (err) {
      console.error('Join trip error:', err);
      showToast('Could not join trip. Please check the code and try again.', 'error');
      return false;
    }
  };

  const handleCreateNewTrip = async (newTripData) => {
    if (!user) return false;
    if (!isUserVerified) {
      showToast("Please verify your email to create trips.", 'warning');
      return false;
    }

    try {
      const timestamp = Date.now();
      const randomStr = Math.random().toString(36).substr(2, 6);
      const newId = `trip_${timestamp}_${randomStr}`;
      const code = 'TRIP' + Math.floor(1000 + Math.random() * 9000);
      const fullTrip = {
        ...newTripData,
        id: newId,
        joinCode: code,
        creatorUid: user.uid,
        memberUids: [user.uid],
        status: 'active',
        createdAt: new Date().toISOString()
      };

      await dbService.saveTrip(newId, fullTrip);

      const originArrival = `${newTripData.startDate}T08:00`;
      const originDeparture = `${newTripData.startDate}T09:00`;
      const destArrival = `${newTripData.startDate}T11:00`;
      const destDeparture = newTripData.startDate === newTripData.endDate
        ? `${newTripData.endDate}T16:00`
        : `${newTripData.endDate}T15:00`;
      const returnArrival = `${newTripData.endDate}T18:00`;
      const originArrivalMs = new Date(originArrival).getTime();

      const adminMember = {
        name: user.displayName || user.email?.split('@')[0] || 'Trip Creator',
        email: user.email,
        uid: user.uid,
        role: 'admin',
        photoURL: user.photoURL || null,
        avatarColor: '#2563eb',
        joinedAt: !Number.isNaN(originArrivalMs) ? new Date(originArrivalMs).toISOString() : new Date().toISOString(),
        leftAt: null
      };
      await dbService.addMember(newId, adminMember);

      // Seed 3 default round-trip stops: Origin -> Destination -> Origin (Return)
      const defaultStops = [
        {
          id: 'stop_origin',
          name: newTripData.origin,
          order: 0,
          arrivalTime: originArrival,
          departureTime: originDeparture,
          travelModeToNext: 'cab',
          notes: 'Trip starting point.'
        },
        {
          id: 'stop_destination',
          name: newTripData.destination,
          order: 1,
          arrivalTime: destArrival,
          departureTime: destDeparture,
          travelModeToNext: 'cab',
          notes: 'Main destination.'
        },
        {
          id: 'stop_return',
          name: `${newTripData.origin} (Return)`,
          order: 2,
          arrivalTime: returnArrival,
          departureTime: '',
          travelModeToNext: null,
          isReturn: true,
          notes: 'Return back to origin.'
        }
      ];

      for (const defaultStop of defaultStops) {
        await dbService.saveStop(newId, defaultStop.id, defaultStop);
      }

      setUserTrips(prev => {
        tripsRef.current.add(newId);
        return prev.some(t => t.id === newId) ? prev : [...prev, fullTrip];
      });
      setCurrentTripId(newId);
      setCurrentTab('route');
      showToast(`Created trip '${newTripData.name}'! Join Code: ${code}`, 'success');
      return true;
    } catch (err) {
      console.error('Create trip error:', err);
      showToast('Failed to create trip. Please try again.', 'error');
      return false;
    }
  };

  const handleUpdateTrip = async (tripId, updates) => {
    try {
      const existingTrip = userTrips.find(t => t.id === tripId) || (currentTripIdRef.current === tripId ? trip : null);
      const nextTrip = { ...(existingTrip || {}), ...updates };
      const datesChanged = Boolean(
        existingTrip &&
        ((updates.startDate && updates.startDate !== existingTrip.startDate) ||
          (updates.endDate && updates.endDate !== existingTrip.endDate))
      );

      let currentStopsForTrip = [];
      let previousBounds = null;
      if (datesChanged) {
        currentStopsForTrip =
          tripId === currentTripIdRef.current ? stops : await dbService.getStops(tripId);
        previousBounds = getTripTimeBounds(currentStopsForTrip, existingTrip);
      }

      await dbService.updateTrip(tripId, updates);
      setUserTrips(prev => prev.map(t => (t.id === tripId ? { ...t, ...updates } : t)));
      if (currentTripIdRef.current === tripId) {
        setTrip(prev => (prev ? { ...prev, ...updates } : prev));
      }

      if (datesChanged) {
        let nextStops = [...currentStopsForTrip].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        if (nextStops.length > 0) {
          const oldStart = existingTrip.startDate;
          const newStart = updates.startDate || oldStart;
          const newEnd = updates.endDate || existingTrip.endDate;
          const deltaDays =
            oldStart && newStart
              ? Math.round(
                  (new Date(`${newStart}T00:00`).getTime() - new Date(`${oldStart}T00:00`).getTime()) /
                    (24 * 60 * 60 * 1000)
                )
              : 0;

          nextStops = nextStops.map((s, idx) => {
            let nextArr = deltaDays ? shiftDateTimeByDays(s.arrivalTime, deltaDays) : (s.arrivalTime || '');
            let nextDep = deltaDays && s.departureTime ? shiftDateTimeByDays(s.departureTime, deltaDays) : (s.departureTime || '');

            if (idx === 0 && newStart) {
              nextArr = setDatePartPreservingTime(nextArr, newStart, '08:00');
              if (nextDep) {
                const origArrMs = s.arrivalTime ? new Date(s.arrivalTime).getTime() : NaN;
                const origDepMs = new Date(s.departureTime).getTime();
                const nextArrMs = new Date(nextArr).getTime();
                if (!Number.isNaN(origArrMs) && !Number.isNaN(origDepMs) && origDepMs >= origArrMs && !Number.isNaN(nextArrMs)) {
                  nextDep = toLocalDateTimeInput(new Date(nextArrMs + (origDepMs - origArrMs)));
                } else {
                  nextDep = setDatePartPreservingTime(nextDep, newStart, '09:00');
                }
              }
            }

            if (idx === nextStops.length - 1 && newEnd) {
              nextArr = setDatePartPreservingTime(nextArr, newEnd, '18:00');
              if (nextDep) {
                const nextArrMs = new Date(nextArr).getTime();
                const depCandidate = setDatePartPreservingTime(nextDep, newEnd, '18:00');
                const depMs = new Date(depCandidate).getTime();
                nextDep = !Number.isNaN(nextArrMs) && !Number.isNaN(depMs) && depMs < nextArrMs ? nextArr : depCandidate;
              }
            }

            return { ...s, order: idx, arrivalTime: nextArr, departureTime: nextDep };
          });

          // Clamp all stops within [firstArrMs, lastEndMs] and maintain non-decreasing sequence
          const firstArrMs = nextStops[0].arrivalTime ? new Date(nextStops[0].arrivalTime).getTime() : NaN;
          const lastStop = nextStops[nextStops.length - 1];
          const lastBoundStr = lastStop.departureTime || lastStop.arrivalTime;
          const lastEndMs = lastBoundStr ? new Date(lastBoundStr).getTime() : NaN;

          for (let i = 0; i < nextStops.length; i++) {
            let arrMs = nextStops[i].arrivalTime ? new Date(nextStops[i].arrivalTime).getTime() : NaN;
            let depMs = nextStops[i].departureTime ? new Date(nextStops[i].departureTime).getTime() : NaN;
            const stayMs = !Number.isNaN(arrMs) && !Number.isNaN(depMs) && depMs >= arrMs ? depMs - arrMs : null;

            if (!Number.isNaN(arrMs)) {
              if (!Number.isNaN(firstArrMs) && arrMs < firstArrMs) arrMs = firstArrMs;
              if (!Number.isNaN(lastEndMs) && arrMs > lastEndMs) arrMs = lastEndMs;
              if (i > 0) {
                const prevLeaveStr = nextStops[i - 1].departureTime || nextStops[i - 1].arrivalTime;
                const prevLeaveMs = prevLeaveStr ? new Date(prevLeaveStr).getTime() : NaN;
                if (!Number.isNaN(prevLeaveMs) && arrMs < prevLeaveMs) {
                  arrMs = !Number.isNaN(lastEndMs) ? Math.min(prevLeaveMs, lastEndMs) : prevLeaveMs;
                }
              }
              nextStops[i].arrivalTime = toLocalDateTimeInput(new Date(arrMs));

              if (stayMs !== null) {
                let nextDepMs = arrMs + stayMs;
                if (!Number.isNaN(lastEndMs) && nextDepMs > lastEndMs) nextDepMs = lastEndMs;
                if (nextDepMs < arrMs) nextDepMs = arrMs;
                nextStops[i].departureTime = toLocalDateTimeInput(new Date(nextDepMs));
              }
            }
          }

          await dbService.reorderStops(tripId, nextStops);
          if (tripId === currentTripIdRef.current) {
            setStops(nextStops);
          }
        }
        await syncMembersWithTripBounds(tripId, nextStops, nextTrip, previousBounds);
      }

      showToast('Trip details updated.', 'success');
      return true;
    } catch (err) {
      console.error('Update trip error:', err);
      showToast('Failed to update trip details.', 'error');
      return false;
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setCurrentTripId(null);
    setTrip(null);
    setStops([]);
    setExpenses([]);
    setMembers([]);
    setSettlements({});
    setUserTrips([]);
    setTripStatusMap({});
    tripsRef.current.clear();
    setDataLoaded(false);
    setTripsLoaded(false);
    setInitialTripReady(false);
  };

  const handleLoadTrip = async (tripId) => {
    setCurrentTripId(tripId);
    setIsJoinModalOpen(false);
  };

  const handleDeleteTrip = async (tripId) => {
    const target = userTrips.find(t => t.id === tripId);
    let isTripAdmin = false;
    let ended = false;
    let allSettled = false;

    try {
      if (tripId === currentTripIdRef.current) {
        isTripAdmin = isUserTripAdmin(target || trip, members, user?.uid);
        ended = hasTripEnded(stops, target || trip, Date.now(), members);
        allSettled = areAllSettlementsDone(members, expenses, settlements);
      } else {
        const [m, e, s, st] = await Promise.all([
          dbService.getMembers(tripId),
          dbService.getExpenses(tripId),
          dbService.getSettlements(tripId),
          dbService.getStops(tripId)
        ]);
        isTripAdmin = isUserTripAdmin(target, m, user?.uid);
        ended = hasTripEnded(st, target, Date.now(), m);
        allSettled = areAllSettlementsDone(m, e, s);
      }
    } catch (err) {
      console.error('Failed to verify trip status before deletion:', err);
      showToast('Unable to verify trip completion and settlement status.', 'error');
      return;
    }

    if (!isTripAdmin) {
      showToast('Only trip admins can delete this trip.', 'error');
      return;
    }
    if (!ended) {
      showToast('You cannot delete the group until the trip has ended.', 'warning');
      return;
    }
    if (!allSettled) {
      showToast('You cannot delete the group until all dues are settled.', 'warning');
      return;
    }

    requestConfirm(
      `Delete "${target?.name || 'this trip'}"? All stops, expenses, and member data will be permanently deleted for everyone.`,
      async () => {
        try {
          await dbService.deleteTrip(tripId);
          setUserTrips(prev => {
            const updated = prev.filter(t => t.id !== tripId);
            tripsRef.current.delete(tripId);
            if (currentTripIdRef.current === tripId) {
              setCurrentTripId(updated.length > 0 ? updated[0].id : null);
            }
            return updated;
          });
          showToast('Trip deleted for all members.', 'success');
        } catch (err) {
          console.error('Delete trip error:', err);
          showToast('Failed to delete trip.', 'error');
        }
      },
      { title: 'Delete Trip', confirmText: 'Delete Trip' }
    );
  };

  const handleLeaveTrip = (tripId) => {
    const target = userTrips.find(t => t.id === tripId);
    requestConfirm(
      `Leave "${target?.name || 'this trip'}"? Your exit time will be recorded and the trip will stay in My Trips until a trip admin deletes it after the trip ends.`,
      async () => {
        try {
          const [tripMembers, tripStops] = await Promise.all([
            dbService.getMembers(tripId),
            tripId === currentTripIdRef.current ? Promise.resolve(stops) : dbService.getStops(tripId)
          ]);
          const bounds = getTripTimeBounds(tripStops, target);
          const myMember = tripMembers.find(m => m.uid === user.uid);
          if (myMember) {
            const entryExit = getMemberEntryExit(myMember);
            const rawJoinMs = entryExit.joinedAt ? new Date(entryExit.joinedAt).getTime() : Date.now();
            const clampedJoinMs = clampTimestampToBounds(rawJoinMs, bounds) ?? rawJoinMs;
            let clampedLeftMs = clampTimestampToBounds(Date.now(), bounds) ?? Date.now();
            if (clampedLeftMs < clampedJoinMs) {
              clampedLeftMs = clampedJoinMs;
            }
            await dbService.updateMember(tripId, myMember.id, {
              joinedAt: new Date(clampedJoinMs).toISOString(),
              leftAt: new Date(clampedLeftMs).toISOString()
            });
          }

          await dbService.markUserLeftTrip(tripId, user.uid);

          const baseTrip = target || (currentTripIdRef.current === tripId ? trip : null) || {};
          const existingLeft = Array.isArray(baseTrip.leftUids) ? baseTrip.leftUids : [];
          const nextLeftUids = existingLeft.includes(user.uid) ? existingLeft : [...existingLeft, user.uid];
          const tripAfterLeave = { ...baseTrip, leftUids: nextLeftUids };
          const allMembersLeftNow = areAllMembersLeft(tripAfterLeave, tripMembers);

          let endedUpdates = {};
          if (allMembersLeftNow) {
            const endedAt = new Date().toISOString();
            endedUpdates = { status: 'ended', endedAt };
            await dbService.updateTrip(tripId, endedUpdates);
          }

          const applyLeaveState = (t) => {
            const currentLeft = Array.isArray(t.leftUids) ? t.leftUids : [];
            return {
              ...t,
              leftUids: currentLeft.includes(user.uid) ? currentLeft : [...currentLeft, user.uid],
              ...endedUpdates
            };
          };

          setUserTrips(prev => prev.map(t => (t.id === tripId ? applyLeaveState(t) : t)));
          if (currentTripIdRef.current === tripId) {
            setTrip(prev => (prev ? applyLeaveState(prev) : prev));
          }

          if (allMembersLeftNow) {
            showToast(`All members left ${target?.name || 'the trip'}. The trip has ended.`, 'info');
          } else {
            showToast(`You left ${target?.name || 'the trip'}.`, 'info');
          }
        } catch (err) {
          console.error('Leave trip error:', err);
          showToast('Failed to leave trip.', 'error');
        }
      },
      { title: 'Leave Trip', confirmText: 'Leave Trip', variant: 'primary' }
    );
  };

  const openJoinOrCreateModal = (tab = 'join') => {
    setEditingTrip(null);
    setJoinModalActiveTab(tab);
    setIsJoinModalOpen(true);
  };

  const openEditTripModal = (tripToEdit) => {
    setEditingTrip(tripToEdit);
    setJoinModalActiveTab('create');
    setIsJoinModalOpen(true);
  };

  // Prevent landing page or empty-state flashes on initial load
  const isBooting = authLoading || (Boolean(user) && !initialTripReady);
  if (isBooting) {
    return <BootSkeleton />;
  }

  // Show landing page for logged out users
  if (!user) {
    return (
      <>
        <LandingPage
          onSignIn={() => setIsAccountModalOpen(true)}
          pendingJoinCode={initialJoinCode}
          onDismissInvite={clearPendingJoinCode}
        />
        <AccountModal
          isOpen={isAccountModalOpen}
          onClose={() => setIsAccountModalOpen(false)}
          user={user}
          pendingJoinCode={initialJoinCode}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans selection:bg-blue-500 selection:text-white">
      {/* Unverified Banner on Main Page */}
      {user && !isUserVerified && (
        <div className="bg-amber-50 border-b border-amber-100 px-4 py-3">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <div className="flex items-center space-x-3">
              <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0" />
              <div>
                <p className="text-sm font-semibold text-amber-800">Email not verified</p>
                <p className="text-xs text-amber-700">Verify your email to create or join trips.</p>
              </div>
            </div>
            <button
              onClick={() => setIsAccountModalOpen(true)}
              className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg transition-colors self-end sm:self-auto"
            >
              Verify Now
            </button>
          </div>
        </div>
      )}

      {/* Top Navbar */}
      <Navbar
        trip={trip}
        members={members}
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        onOpenJoinModal={openJoinOrCreateModal}
        onOpenEditTrip={openEditTripModal}
        onOpenAccountModal={() => setIsAccountModalOpen(true)}
        user={user}
        onSignOut={handleSignOut}
        userTrips={userTrips}
        tripStatusMap={tripStatusMap}
        onHandleLoadTrip={handleLoadTrip}
        onHandleDeleteTrip={handleDeleteTrip}
        onHandleLeaveTrip={handleLeaveTrip}
      />

      {/* Main Content Area */}
      <main className="flex-1">
        {/* Empty State / No Trip Selected */}
        {!currentTripId && (
          <div className="max-w-4xl mx-auto px-4 py-8 sm:py-16 text-center">
            <div className="bg-white rounded-3xl p-6 sm:p-12 shadow-xl border border-gray-100">
              <div className="w-14 h-14 sm:w-16 sm:h-16 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-5 sm:mb-6 shadow-inner">
                <Compass className="w-7 h-7 sm:w-8 sm:h-8" />
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mb-3">
                Welcome, {user.displayName || user.email?.split('@')[0] || 'Traveler'}!
              </h2>
              <p className="text-gray-600 max-w-lg mx-auto mb-8 text-sm sm:text-base leading-relaxed">
                You don&apos;t have any active trips right now. Get started by creating a new trip, joining an existing trip with a code, or trying our sample Rajasthan trip scenario.
              </p>

              {!isUserVerified ? (
                <div className="p-4 bg-amber-50 border border-amber-100 rounded-2xl mb-6 text-left">
                  <div className="flex items-center space-x-2 text-amber-700 mb-2">
                    <AlertCircle className="w-5 h-5" />
                    <span className="font-bold text-sm">Email not verified</span>
                  </div>
                  <p className="text-xs text-amber-600 mb-3">Verify your email to create or join trips.</p>
                  <button
                    onClick={() => setIsAccountModalOpen(true)}
                    className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold rounded-xl transition-colors"
                  >
                    Go to Account Settings
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                  <button
                    onClick={() => openJoinOrCreateModal('create')}
                    className="p-5 sm:p-6 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold shadow-lg transition-all flex sm:flex-col items-center justify-center space-x-3 sm:space-x-0 sm:space-y-2 group"
                  >
                    <Compass className="w-6 h-6 group-hover:scale-110 transition-transform" />
                    <span>Create New Trip</span>
                  </button>
                  <button
                    onClick={() => openJoinOrCreateModal('join')}
                    className="p-5 sm:p-6 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold shadow-lg transition-all flex sm:flex-col items-center justify-center space-x-3 sm:space-x-0 sm:space-y-2 group"
                  >
                    <Users className="w-6 h-6 group-hover:scale-110 transition-transform" />
                    <span>Join with Code</span>
                  </button>
                  <button
                    onClick={handleLoadDemoTrip}
                    className="p-5 sm:p-6 bg-amber-500 hover:bg-amber-600 text-white rounded-2xl font-bold shadow-lg transition-all flex sm:flex-col items-center justify-center space-x-3 sm:space-x-0 sm:space-y-2 group"
                  >
                    <Sparkles className="w-6 h-6 group-hover:scale-110 transition-transform" />
                    <span>Load Demo Trip</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Loading Skeleton for Selected Trip */}
        {currentTripId && !dataLoaded && !trip && (
          <TripContentSkeleton />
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
            members={members}
            currentUser={user}
            onSaveStop={handleSaveStop}
            onDeleteStop={handleDeleteStop}
            onReorderStops={handleReorderStops}
          />
        )}

        {trip && currentTab === 'expenses' && (
          <ExpenseTracker
            trip={trip}
            stops={stops}
            members={members}
            expenses={expenses}
            currentUser={user}
            onSaveExpense={handleSaveExpense}
            onDeleteExpense={handleDeleteExpense}
          />
        )}

        {trip && currentTab === 'members' && (
          <MemberManager
            trip={trip}
            stops={stops}
            members={members}
            onAddMember={handleAddMember}
            onUpdateMember={handleUpdateMember}
            onDeleteMember={handleDeleteMember}
            onLeaveTrip={handleLeaveTrip}
            currentUser={user}
          />
        )}

        {trip && currentTab === 'settlement' && (
          <Suspense fallback={<TripContentSkeleton />}>
            <SettlementView
              trip={trip}
              members={members}
              expenses={expenses}
              settlements={settlements}
              currentUser={user}
              onToggleSettlement={handleToggleSettlement}
            />
          </Suspense>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 py-5 text-center text-xs text-gray-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-2">
          <span>
            <strong>TripSplit</strong> — Collaborative Group Trip Planner & Smart Expense Settlement Engine
          </span>
          <span className="text-gray-400">Plan routes • Split fairly • Settle simply</span>
        </div>
      </footer>

      {/* Join / Create / Edit Trip Modal */}
      <JoinTripModal
        isOpen={isJoinModalOpen}
        onClose={() => {
          setIsJoinModalOpen(false);
          setEditingTrip(null);
          if (initialJoinCode) clearPendingJoinCode();
        }}
        onJoinTripWithCode={handleJoinTripWithCode}
        onCreateNewTrip={handleCreateNewTrip}
        onUpdateTrip={handleUpdateTrip}
        editingTrip={editingTrip}
        initialJoinCode={initialJoinCode}
        defaultActiveTab={joinModalActiveTab}
        user={user}
      />

      {/* Account Modal */}
      <AccountModal
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
        user={user}
        pendingJoinCode={initialJoinCode}
      />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <ConfirmProvider>
        <AppContent />
      </ConfirmProvider>
    </ToastProvider>
  );
}

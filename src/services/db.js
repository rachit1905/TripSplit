import {
  db,
  isDemoMode,
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  setDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  arrayUnion,
  arrayRemove,
  writeBatch
} from '../firebase/config';

// LocalStorage persistence helpers for fallback & demo mode
const LOCAL_STORAGE_KEY_PREFIX = 'tripsplit_app_';
const LOCAL_SYNC_EVENT = 'tripsplit_local_sync';

function getLocalData(key, defaultValue) {
  try {
    const item = localStorage.getItem(LOCAL_STORAGE_KEY_PREFIX + key);
    return item ? JSON.parse(item) : defaultValue;
  } catch (e) {
    return defaultValue;
  }
}

function setLocalData(key, value) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY_PREFIX + key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent(LOCAL_SYNC_EVENT, { detail: { key } }));
  } catch (e) {
    console.error("LocalStorage error:", e);
  }
}

function isTripOwnedOrJoinedBy(trip, uid) {
  if (!trip || !uid) return false;
  return (
    trip.creatorUid === uid ||
    (Array.isArray(trip.memberUids) && trip.memberUids.includes(uid)) ||
    (Array.isArray(trip.members) && trip.members.some(m => m.uid === uid))
  );
}

/**
 * Unified Database Service Layer supporting Firestore & LocalStorage fallback
 */
export const dbService = {
  isDemo: isDemoMode,

  // --- TRIP ---
  async getTrip(tripId) {
    if (isDemoMode) {
      const trips = getLocalData('trips', {});
      return trips[tripId] || null;
    }
    const docRef = doc(db, 'trips', tripId);
    const snap = await getDoc(docRef);
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  },

  async findTripByJoinCode(code) {
    const normalized = code.trim().toUpperCase();
    if (!normalized) return null;

    if (isDemoMode) {
      const tripsObj = getLocalData('trips', {});
      const match = Object.entries(tripsObj).find(
        ([, data]) => data.joinCode?.trim().toUpperCase() === normalized
      );
      return match ? { id: match[0], ...match[1] } : null;
    }

    const q = query(collection(db, 'trips'), where('joinCode', '==', normalized));
    const snap = await getDocs(q);
    if (!snap.empty) {
      const d = snap.docs[0];
      return { id: d.id, ...d.data() };
    }

    // Fallback in case legacy trips stored lowercase/padded joinCode
    const allSnap = await getDocs(collection(db, 'trips'));
    const fallbackDoc = allSnap.docs.find(
      d => d.data().joinCode?.trim().toUpperCase() === normalized
    );
    return fallbackDoc ? { id: fallbackDoc.id, ...fallbackDoc.data() } : null;
  },

  async getUserTrips(uid) {
    if (!uid) return [];
    if (isDemoMode) {
      const tripsObj = getLocalData('trips', {});
      const allTrips = Object.entries(tripsObj).map(([id, data]) => ({ id, ...data }));
      const matched = [];
      for (const t of allTrips) {
        if (isTripOwnedOrJoinedBy(t, uid)) {
          matched.push(t);
        } else {
          const members = getLocalData(`trip_${t.id}_members`, []);
          if (members.some(m => m.uid === uid)) {
            await this.addMemberUidToTrip(t.id, uid);
            matched.push({ ...t, memberUids: [...(t.memberUids || []), uid] });
          }
        }
      }
      return matched;
    }

    const [creatorSnap, memberSnap] = await Promise.all([
      getDocs(query(collection(db, 'trips'), where('creatorUid', '==', uid))),
      getDocs(query(collection(db, 'trips'), where('memberUids', 'array-contains', uid)))
    ]);

    const merged = new Map();
    creatorSnap.docs.forEach(d => merged.set(d.id, { id: d.id, ...d.data() }));
    memberSnap.docs.forEach(d => merged.set(d.id, { id: d.id, ...d.data() }));
    return Array.from(merged.values());
  },

  subscribeUserTrips(uid, callback) {
    if (!uid) return () => {};

    if (isDemoMode) {
      const emit = () => {
        const tripsObj = getLocalData('trips', {});
        const myTrips = Object.entries(tripsObj)
          .map(([id, data]) => ({ id, ...data }))
          .filter(t => isTripOwnedOrJoinedBy(t, uid));
        callback(myTrips);
      };
      emit();
      const handleSync = (e) => {
        if (!e.detail?.key || e.detail.key === 'trips') emit();
      };
      window.addEventListener(LOCAL_SYNC_EVENT, handleSync);
      const interval = setInterval(emit, 2000);
      return () => {
        window.removeEventListener(LOCAL_SYNC_EVENT, handleSync);
        clearInterval(interval);
      };
    }

    const creatorTrips = new Map();
    const memberTrips = new Map();

    const emitMerged = () => {
      const merged = new Map([...creatorTrips, ...memberTrips]);
      callback(Array.from(merged.values()));
    };

    const unsubCreator = onSnapshot(
      query(collection(db, 'trips'), where('creatorUid', '==', uid)),
      (snap) => {
        creatorTrips.clear();
        snap.docs.forEach(d => creatorTrips.set(d.id, { id: d.id, ...d.data() }));
        emitMerged();
      }
    );

    const unsubMember = onSnapshot(
      query(collection(db, 'trips'), where('memberUids', 'array-contains', uid)),
      (snap) => {
        memberTrips.clear();
        snap.docs.forEach(d => memberTrips.set(d.id, { id: d.id, ...d.data() }));
        emitMerged();
      }
    );

    return () => {
      unsubCreator();
      unsubMember();
    };
  },

  async saveTrip(tripId, tripData) {
    if (isDemoMode) {
      const trips = getLocalData('trips', {});
      trips[tripId] = { ...tripData, updatedAt: new Date().toISOString() };
      setLocalData('trips', trips);
      return tripId;
    }
    await setDoc(doc(db, 'trips', tripId), tripData, { merge: true });
    return tripId;
  },

  async updateTrip(tripId, updateData) {
    if (isDemoMode) {
      const trips = getLocalData('trips', {});
      if (!trips[tripId]) return;
      trips[tripId] = { ...trips[tripId], ...updateData, updatedAt: new Date().toISOString() };
      setLocalData('trips', trips);
      return;
    }
    await updateDoc(doc(db, 'trips', tripId), {
      ...updateData,
      updatedAt: new Date().toISOString()
    });
  },

  async deleteTrip(tripId) {
    if (isDemoMode) {
      const trips = getLocalData('trips', {});
      delete trips[tripId];
      setLocalData('trips', trips);
      localStorage.removeItem(LOCAL_STORAGE_KEY_PREFIX + `trip_${tripId}_members`);
      localStorage.removeItem(LOCAL_STORAGE_KEY_PREFIX + `trip_${tripId}_stops`);
      localStorage.removeItem(LOCAL_STORAGE_KEY_PREFIX + `trip_${tripId}_expenses`);
      localStorage.removeItem(LOCAL_STORAGE_KEY_PREFIX + `trip_${tripId}_settlements`);
      return;
    }

    // Delete known subcollections before deleting the trip document
    const subcollections = ['members', 'stops', 'expenses', 'settlements'];
    const refsToDelete = [];
    for (const sub of subcollections) {
      const snap = await getDocs(collection(db, 'trips', tripId, sub));
      snap.docs.forEach(d => refsToDelete.push(d.ref));
    }

    const CHUNK_SIZE = 450;
    for (let i = 0; i < refsToDelete.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      refsToDelete.slice(i, i + CHUNK_SIZE).forEach(ref => batch.delete(ref));
      await batch.commit();
    }

    await deleteDoc(doc(db, 'trips', tripId));
  },

  // --- MEMBERS ---
  async getMembers(tripId) {
    if (isDemoMode) {
      return getLocalData(`trip_${tripId}_members`, []);
    }
    const snap = await getDocs(collection(db, 'trips', tripId, 'members'));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  async addMemberUidToTrip(tripId, uid) {
    if (!uid) return;
    if (isDemoMode) {
      const trips = getLocalData('trips', {});
      if (trips[tripId]) {
        const existingUids = Array.isArray(trips[tripId].memberUids) ? trips[tripId].memberUids : [];
        const existingLeft = Array.isArray(trips[tripId].leftUids) ? trips[tripId].leftUids : [];
        if (!existingUids.includes(uid) || existingLeft.includes(uid)) {
          trips[tripId] = {
            ...trips[tripId],
            memberUids: existingUids.includes(uid) ? existingUids : [...existingUids, uid],
            leftUids: existingLeft.filter(id => id !== uid),
            updatedAt: new Date().toISOString()
          };
          setLocalData('trips', trips);
        }
      }
      return;
    }
    await setDoc(doc(db, 'trips', tripId), {
      memberUids: arrayUnion(uid),
      leftUids: arrayRemove(uid)
    }, { merge: true });
  },

  async removeMemberUidFromTrip(tripId, uid) {
    if (!uid) return;
    if (isDemoMode) {
      const trips = getLocalData('trips', {});
      if (trips[tripId]) {
        const existingUids = Array.isArray(trips[tripId].memberUids) ? trips[tripId].memberUids : [];
        trips[tripId] = {
          ...trips[tripId],
          memberUids: existingUids.filter(id => id !== uid),
          updatedAt: new Date().toISOString()
        };
        setLocalData('trips', trips);
      }
      return;
    }
    await updateDoc(doc(db, 'trips', tripId), {
      memberUids: arrayRemove(uid)
    });
  },

  async markUserLeftTrip(tripId, uid) {
    if (!uid) return;
    if (isDemoMode) {
      const trips = getLocalData('trips', {});
      if (trips[tripId]) {
        const existingLeft = Array.isArray(trips[tripId].leftUids) ? trips[tripId].leftUids : [];
        if (!existingLeft.includes(uid)) {
          trips[tripId] = {
            ...trips[tripId],
            leftUids: [...existingLeft, uid],
            updatedAt: new Date().toISOString()
          };
          setLocalData('trips', trips);
        }
      }
      return;
    }
    await setDoc(doc(db, 'trips', tripId), {
      leftUids: arrayUnion(uid)
    }, { merge: true });
  },

  async removeTripFromUserList(tripId, uid) {
    if (!uid) return;
    if (isDemoMode) {
      const trips = getLocalData('trips', {});
      if (trips[tripId]) {
        const existingUids = Array.isArray(trips[tripId].memberUids) ? trips[tripId].memberUids : [];
        const existingLeft = Array.isArray(trips[tripId].leftUids) ? trips[tripId].leftUids : [];
        trips[tripId] = {
          ...trips[tripId],
          memberUids: existingUids.filter(id => id !== uid),
          leftUids: existingLeft.filter(id => id !== uid),
          updatedAt: new Date().toISOString()
        };
        setLocalData('trips', trips);
      }
      return;
    }
    await updateDoc(doc(db, 'trips', tripId), {
      memberUids: arrayRemove(uid),
      leftUids: arrayRemove(uid)
    });
  },

  subscribeMembers(tripId, callback) {
    if (isDemoMode) {
      const key = `trip_${tripId}_members`;
      callback(getLocalData(key, []));
      const handleSync = (e) => {
        if (!e.detail?.key || e.detail.key === key) {
          callback(getLocalData(key, []));
        }
      };
      window.addEventListener(LOCAL_SYNC_EVENT, handleSync);
      const interval = setInterval(() => callback(getLocalData(key, [])), 1000);
      return () => {
        window.removeEventListener(LOCAL_SYNC_EVENT, handleSync);
        clearInterval(interval);
      };
    }
    const q = query(collection(db, 'trips', tripId, 'members'));
    return onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      callback(list);
    });
  },

  async addMember(tripId, memberData) {
    if (isDemoMode) {
      const members = getLocalData(`trip_${tripId}_members`, []);
      const newMember = { id: 'mem_' + Math.random().toString(36).substr(2, 9), ...memberData };
      members.push(newMember);
      setLocalData(`trip_${tripId}_members`, members);
      if (memberData.uid) {
        await this.addMemberUidToTrip(tripId, memberData.uid);
      }
      return newMember.id;
    }
    const docRef = await addDoc(collection(db, 'trips', tripId, 'members'), memberData);
    if (memberData.uid) {
      await this.addMemberUidToTrip(tripId, memberData.uid);
    }
    return docRef.id;
  },

  async updateMember(tripId, memberId, updateData) {
    if (isDemoMode) {
      const members = getLocalData(`trip_${tripId}_members`, []);
      const updated = members.map(m => m.id === memberId ? { ...m, ...updateData } : m);
      setLocalData(`trip_${tripId}_members`, updated);
      return;
    }
    await updateDoc(doc(db, 'trips', tripId, 'members', memberId), updateData);
  },

  async deleteMember(tripId, memberId, memberUid = null) {
    if (isDemoMode) {
      const members = getLocalData(`trip_${tripId}_members`, []);
      const target = members.find(m => m.id === memberId);
      const uidToRemove = memberUid || target?.uid;
      setLocalData(`trip_${tripId}_members`, members.filter(m => m.id !== memberId));
      if (uidToRemove) {
        await this.removeMemberUidFromTrip(tripId, uidToRemove);
      }
      return;
    }
    await deleteDoc(doc(db, 'trips', tripId, 'members', memberId));
    if (memberUid) {
      await this.removeMemberUidFromTrip(tripId, memberUid);
    }
  },

  // --- STOPS ---
  async getStops(tripId) {
    if (isDemoMode) {
      const list = getLocalData(`trip_${tripId}_stops`, []);
      return [...list].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    }
    const q = query(collection(db, 'trips', tripId, 'stops'), orderBy('order', 'asc'));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  subscribeStops(tripId, callback) {
    if (isDemoMode) {
      const key = `trip_${tripId}_stops`;
      callback(getLocalData(key, []));
      const handleSync = (e) => {
        if (!e.detail?.key || e.detail.key === key) {
          callback(getLocalData(key, []));
        }
      };
      window.addEventListener(LOCAL_SYNC_EVENT, handleSync);
      const interval = setInterval(() => callback(getLocalData(key, [])), 1000);
      return () => {
        window.removeEventListener(LOCAL_SYNC_EVENT, handleSync);
        clearInterval(interval);
      };
    }
    const q = query(collection(db, 'trips', tripId, 'stops'), orderBy('order', 'asc'));
    return onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      callback(list);
    });
  },

  async saveStop(tripId, stopId, stopData) {
    if (isDemoMode) {
      const stops = getLocalData(`trip_${tripId}_stops`, []);
      const id = stopId || 'stop_' + Math.random().toString(36).substr(2, 9);
      const existingIdx = stops.findIndex(s => s.id === id);
      if (existingIdx >= 0) {
        stops[existingIdx] = { ...stops[existingIdx], ...stopData, id };
      } else {
        stops.push({ ...stopData, id, order: stops.length });
      }
      setLocalData(`trip_${tripId}_stops`, stops);
      return id;
    }
    if (stopId) {
      await setDoc(doc(db, 'trips', tripId, 'stops', stopId), stopData, { merge: true });
      return stopId;
    } else {
      const docRef = await addDoc(collection(db, 'trips', tripId, 'stops'), stopData);
      return docRef.id;
    }
  },

  async deleteStop(tripId, stopId) {
    if (isDemoMode) {
      let stops = getLocalData(`trip_${tripId}_stops`, []);
      stops = stops.filter(s => s.id !== stopId);
      stops.forEach((s, idx) => { s.order = idx; });
      setLocalData(`trip_${tripId}_stops`, stops);
      return;
    }
    await deleteDoc(doc(db, 'trips', tripId, 'stops', stopId));
  },

  async reorderStops(tripId, reorderedStops) {
    if (isDemoMode) {
      const updated = reorderedStops.map((s, idx) => ({
        ...s,
        order: idx
      }));
      setLocalData(`trip_${tripId}_stops`, updated);
      return;
    }
    const batch = writeBatch(db);
    reorderedStops.forEach((s, idx) => {
      const updatePayload = { order: idx };
      if (s.arrivalTime !== undefined) {
        updatePayload.arrivalTime = s.arrivalTime;
      }
      batch.update(doc(db, 'trips', tripId, 'stops', s.id), updatePayload);
    });
    await batch.commit();
  },

  // --- EXPENSES ---
  async getExpenses(tripId) {
    if (isDemoMode) {
      return getLocalData(`trip_${tripId}_expenses`, []);
    }
    const snap = await getDocs(collection(db, 'trips', tripId, 'expenses'));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },
  subscribeExpenses(tripId, callback) {
    if (isDemoMode) {
      const key = `trip_${tripId}_expenses`;
      callback(getLocalData(key, []));
      const handleSync = (e) => {
        if (!e.detail?.key || e.detail.key === key) {
          callback(getLocalData(key, []));
        }
      };
      window.addEventListener(LOCAL_SYNC_EVENT, handleSync);
      const interval = setInterval(() => callback(getLocalData(key, [])), 1000);
      return () => {
        window.removeEventListener(LOCAL_SYNC_EVENT, handleSync);
        clearInterval(interval);
      };
    }
    const q = query(collection(db, 'trips', tripId, 'expenses'), orderBy('dateTimestamp', 'desc'));
    return onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      callback(list);
    });
  },

  async saveExpense(tripId, expenseId, expenseData) {
    if (isDemoMode) {
      const expenses = getLocalData(`trip_${tripId}_expenses`, []);
      const id = expenseId || 'exp_' + Math.random().toString(36).substr(2, 9);
      const existingIdx = expenses.findIndex(e => e.id === id);
      if (existingIdx >= 0) {
        expenses[existingIdx] = { ...expenses[existingIdx], ...expenseData, id };
      } else {
        expenses.unshift({ ...expenseData, id });
      }
      setLocalData(`trip_${tripId}_expenses`, expenses);
      return id;
    }
    if (expenseId) {
      await setDoc(doc(db, 'trips', tripId, 'expenses', expenseId), expenseData, { merge: true });
      return expenseId;
    } else {
      const docRef = await addDoc(collection(db, 'trips', tripId, 'expenses'), expenseData);
      return docRef.id;
    }
  },

  async deleteExpense(tripId, expenseId) {
    if (isDemoMode) {
      let expenses = getLocalData(`trip_${tripId}_expenses`, []);
      expenses = expenses.filter(e => e.id !== expenseId);
      setLocalData(`trip_${tripId}_expenses`, expenses);
      return;
    }
    await deleteDoc(doc(db, 'trips', tripId, 'expenses', expenseId));
  },

  // --- SETTLEMENTS ---
  async getSettlements(tripId) {
    if (isDemoMode) {
      return getLocalData(`trip_${tripId}_settlements`, {});
    }
    const snap = await getDocs(collection(db, 'trips', tripId, 'settlements'));
    const map = {};
    snap.docs.forEach(d => {
      map[d.id] = { id: d.id, ...d.data() };
    });
    return map;
  },
  subscribeSettlements(tripId, callback) {
    if (isDemoMode) {
      const key = `trip_${tripId}_settlements`;
      callback(getLocalData(key, {}));
      const handleSync = (e) => {
        if (!e.detail?.key || e.detail.key === key) {
          callback(getLocalData(key, {}));
        }
      };
      window.addEventListener(LOCAL_SYNC_EVENT, handleSync);
      const interval = setInterval(() => callback(getLocalData(key, {})), 1000);
      return () => {
        window.removeEventListener(LOCAL_SYNC_EVENT, handleSync);
        clearInterval(interval);
      };
    }
    const q = query(collection(db, 'trips', tripId, 'settlements'));
    return onSnapshot(q, (snapshot) => {
      const map = {};
      snapshot.docs.forEach(d => {
        map[d.id] = { id: d.id, ...d.data() };
      });
      callback(map);
    });
  },

  async toggleSettlement(tripId, txKey, isSettled, metadata = {}) {
    if (isDemoMode) {
      const settlements = getLocalData(`trip_${tripId}_settlements`, {});
      if (isSettled) {
        settlements[txKey] = { ...metadata, settledAt: new Date().toISOString() };
      } else {
        delete settlements[txKey];
      }
      setLocalData(`trip_${tripId}_settlements`, settlements);
      return;
    }
    const ref = doc(db, 'trips', tripId, 'settlements', txKey);
    if (isSettled) {
      await setDoc(ref, { ...metadata, settledAt: new Date().toISOString() });
    } else {
      await deleteDoc(ref);
    }
  }
};

import { db, isDemoMode, collection, doc, getDoc, getDocs, addDoc, updateDoc, deleteDoc, setDoc, onSnapshot, query, orderBy, arrayUnion } from '../firebase/config';

// LocalStorage persistence helpers for fallback & demo mode
const LOCAL_STORAGE_KEY_PREFIX = 'tripsplit_app_';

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
  } catch (e) {
    console.error("LocalStorage error:", e);
  }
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

  async getAllTrips() {
    if (isDemoMode) {
      const tripsObj = getLocalData('trips', {});
      return Object.entries(tripsObj).map(([id, data]) => ({ id, ...data }));
    }
    const snap = await getDocs(collection(db, 'trips'));
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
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

  async deleteTrip(tripId) {
    if (isDemoMode) {
      const trips = getLocalData('trips', {});
      delete trips[tripId];
      setLocalData('trips', trips);
      // Clean up sub-data
      localStorage.removeItem(LOCAL_STORAGE_KEY_PREFIX + `trip_${tripId}_members`);
      localStorage.removeItem(LOCAL_STORAGE_KEY_PREFIX + `trip_${tripId}_stops`);
      localStorage.removeItem(LOCAL_STORAGE_KEY_PREFIX + `trip_${tripId}_expenses`);
      return;
    }
    await deleteDoc(doc(db, 'trips', tripId));
  },

  // Listen to top-level collection changes
  onDocumentChange(collName, callback) {
    if (isDemoMode) {
      const interval = setInterval(() => {
        if (collName === 'trips') {
          const tripsObj = getLocalData('trips', {});
          callback(Object.entries(tripsObj).map(([id, data]) => ({ id, ...data })));
        }
      }, 2000);
      return () => clearInterval(interval);
    }
    const q = query(collection(db, collName));
    return onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      callback(list);
    });
  },

  // --- MEMBERS ---
  async getMembers(tripId) {
    if (isDemoMode) {
      return getLocalData(`trip_${tripId}_members`, []);
    }
    const snap = await getDocs(collection(db, 'trips', tripId, 'members'));
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  },

  async addMemberUidToTrip(tripId, uid) {
    if (!uid) return;
    if (isDemoMode) {
      const trips = getLocalData('trips', {});
      if (trips[tripId]) {
        const existingUids = Array.isArray(trips[tripId].memberUids) ? trips[tripId].memberUids : [];
        if (!existingUids.includes(uid)) {
          trips[tripId] = {
            ...trips[tripId],
            memberUids: [...existingUids, uid],
            updatedAt: new Date().toISOString()
          };
          setLocalData('trips', trips);
        }
      }
      return;
    }
    await setDoc(doc(db, 'trips', tripId), {
      memberUids: arrayUnion(uid)
    }, { merge: true });
  },

  subscribeMembers(tripId, callback) {
    if (isDemoMode) {
      const members = getLocalData(`trip_${tripId}_members`, []);
      callback(members);
      const interval = setInterval(() => {
        const current = getLocalData(`trip_${tripId}_members`, []);
        callback(current);
      }, 1000);
      return () => clearInterval(interval);
    }
    const q = query(collection(db, 'trips', tripId, 'members'));
    return onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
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

  // --- STOPS ---
  subscribeStops(tripId, callback) {
    if (isDemoMode) {
      const stops = getLocalData(`trip_${tripId}_stops`, []);
      callback(stops);
      const interval = setInterval(() => {
        const current = getLocalData(`trip_${tripId}_stops`, []);
        callback(current);
      }, 1000);
      return () => clearInterval(interval);
    }
    const q = query(collection(db, 'trips', tripId, 'stops'), orderBy('order', 'asc'));
    return onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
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
      stops.forEach((s, idx) => s.order = idx);
      setLocalData(`trip_${tripId}_stops`, stops);
      return;
    }
    await deleteDoc(doc(db, 'trips', tripId, 'stops', stopId));
  },

  async reorderStops(tripId, reorderedStops) {
    if (isDemoMode) {
      const updated = reorderedStops.map((s, idx) => ({ ...s, order: idx }));
      setLocalData(`trip_${tripId}_stops`, updated);
      return;
    }
    for (let i = 0; i < reorderedStops.length; i++) {
      const s = reorderedStops[i];
      await updateDoc(doc(db, 'trips', tripId, 'stops', s.id), { order: i });
    }
  },

  // --- EXPENSES ---
  subscribeExpenses(tripId, callback) {
    if (isDemoMode) {
      const expenses = getLocalData(`trip_${tripId}_expenses`, []);
      callback(expenses);
      const interval = setInterval(() => {
        const current = getLocalData(`trip_${tripId}_expenses`, []);
        callback(current);
      }, 1000);
      return () => clearInterval(interval);
    }
    const q = query(collection(db, 'trips', tripId, 'expenses'), orderBy('dateTimestamp', 'desc'));
    return onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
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
  }
};
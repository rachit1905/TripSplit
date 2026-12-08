import React, { useState, useRef, useEffect } from 'react';
import { Users, UserPlus, Shield, Edit2, Trash2, Share2, Copy, Check, X, LogOut } from 'lucide-react';
import { toLocalDateTimeInput, getDefaultDateTimeForTrip } from '../utils/date';
import {
  getMemberEntryExit,
  getTripTimeBounds,
  hasTripEnded,
  clampTimestampToBounds,
  getMemberLifecycleStatus,
  isUserTripAdmin
} from '../utils/presence';
import { copyToClipboard } from '../utils/clipboard';
import { useModalFocusTrap } from '../utils/useModalFocusTrap';

const MEMBER_STATUS_CONFIG = {
  yet_to_start: {
    label: 'Yet to Start',
    badgeClass: 'bg-amber-100 text-amber-800 border border-amber-200',
    dotClass: 'bg-amber-500'
  },
  active: {
    label: 'Active',
    badgeClass: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
    dotClass: 'bg-emerald-500 animate-pulse'
  },
  left: {
    label: 'Left',
    badgeClass: 'bg-rose-100 text-rose-800 border border-rose-200',
    dotClass: 'bg-rose-500'
  }
};
import { useToast } from '../context/ToastContext';

const AVATAR_PALETTE = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

function isValidCssColor(val) {
  return typeof val === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(val);
}

export default function MemberManager({ trip, stops = [], members, onAddMember, onUpdateMember, onDeleteMember, onLeaveTrip, currentUser }) {
  const { showToast } = useToast();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('member');
  const [joinedAt, setJoinedAt] = useState(() => getDefaultDateTimeForTrip(trip, '08:00'));
  const [copiedJoinCode, setCopiedJoinCode] = useState(false);
  const [isAddingMember, setIsAddingMember] = useState(false);
  const [isSavingDates, setIsSavingDates] = useState(false);
  const addingMemberRef = useRef(false);
  const savingDatesRef = useRef(false);
  const addMemberModalRef = useRef(null);
  const editDatesModalRef = useRef(null);

  // Entry & exit editor modal
  const [editingMember, setEditingMember] = useState(null);
  const [editJoinedAt, setEditJoinedAt] = useState('');
  const [editLeftAt, setEditLeftAt] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useModalFocusTrap(isAddModalOpen, addMemberModalRef);
  useModalFocusTrap(Boolean(editingMember), editDatesModalRef);

  const tripBounds = getTripTimeBounds(stops, trip);
  const minInputBound = tripBounds.minEntryMs !== null ? toLocalDateTimeInput(new Date(tripBounds.minEntryMs)) : undefined;
  const maxInputBound = tripBounds.maxExitMs !== null ? toLocalDateTimeInput(new Date(tripBounds.maxExitMs)) : undefined;

  const isCurrentAdmin = isUserTripAdmin(trip, members, currentUser?.uid);
  const tripEnded = hasTripEnded(stops, trip, nowMs, members);
  const canEditMemberDates = (member) =>
    isCurrentAdmin || Boolean(currentUser && member?.uid === currentUser.uid);

  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!isAddModalOpen && !editingMember) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isAddModalOpen && !addingMemberRef.current) setIsAddModalOpen(false);
        if (editingMember && !savingDatesRef.current) setEditingMember(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAddModalOpen, editingMember]);

  const copyJoinCode = async () => {
    if (!trip?.joinCode) return;
    const ok = await copyToClipboard(trip.joinCode);
    if (ok) {
      setCopiedJoinCode(true);
      setTimeout(() => setCopiedJoinCode(false), 2000);
    }
  };

  const openAddModal = () => {
    setName('');
    setEmail('');
    setRole('member');
    const defaultMs = clampTimestampToBounds(Date.now(), tripBounds) ?? Date.now();
    setJoinedAt(toLocalDateTimeInput(new Date(defaultMs)));
    setIsAddModalOpen(true);
  };

  const handleCloseAddModal = () => {
    if (addingMemberRef.current) return;
    setIsAddModalOpen(false);
  };

  const handleCloseDatesModal = () => {
    if (savingDatesRef.current) return;
    setEditingMember(null);
  };

  const handleAddMemberSubmit = async (e) => {
    e.preventDefault();
    if (addingMemberRef.current) return;
    if (!name.trim()) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      showToast('Please enter a valid email address.', 'warning');
      return;
    }

    const normalizedEmail = trimmedEmail.toLowerCase();
    if (members.some(m => (m.email || '').trim().toLowerCase() === normalizedEmail)) {
      showToast('A member with this email is already in the trip.', 'warning');
      return;
    }

    const joinedMs = new Date(joinedAt).getTime();
    if (Number.isNaN(joinedMs)) {
      showToast('Please enter a valid entry date and time.', 'warning');
      return;
    }
    if (tripBounds.minEntryMs !== null && joinedMs < tripBounds.minEntryMs) {
      showToast('Entry time cannot be before the start time of the trip.', 'warning');
      return;
    }
    if (tripBounds.maxExitMs !== null && joinedMs > tripBounds.maxExitMs) {
      showToast('Entry time cannot be after the end of the trip.', 'warning');
      return;
    }

    const newMemberData = {
      name: name.trim(),
      email: trimmedEmail,
      role,
      avatarColor: AVATAR_PALETTE[Math.floor(Math.random() * AVATAR_PALETTE.length)],
      joinedAt: new Date(joinedMs).toISOString(),
      leftAt: null
    };

    addingMemberRef.current = true;
    setIsAddingMember(true);
    try {
      await onAddMember(newMemberData);
      setName('');
      setEmail('');
      setIsAddModalOpen(false);
    } finally {
      addingMemberRef.current = false;
      setIsAddingMember(false);
    }
  };

  const openDatesModal = (member) => {
    if (!canEditMemberDates(member)) {
      showToast('You can only edit your own entry and exit times.', 'error');
      return;
    }
    const entryExit = getMemberEntryExit(member);
    const rawJoinMs = entryExit.joinedAt ? new Date(entryExit.joinedAt).getTime() : Date.now();
    const clampedJoinMs = clampTimestampToBounds(rawJoinMs, tripBounds) ?? rawJoinMs;

    let clampedLeftStr = '';
    if (entryExit.leftAt) {
      const rawLeftMs = new Date(entryExit.leftAt).getTime();
      const clampedLeftMs = clampTimestampToBounds(rawLeftMs, tripBounds);
      if (clampedLeftMs !== null) {
        clampedLeftStr = toLocalDateTimeInput(new Date(Math.max(clampedLeftMs, clampedJoinMs)));
      }
    }

    setEditingMember(member);
    setEditJoinedAt(toLocalDateTimeInput(new Date(clampedJoinMs)));
    setEditLeftAt(clampedLeftStr);
  };

  const saveEntryExitDates = async (e) => {
    e.preventDefault();
    if (savingDatesRef.current) return;
    if (!editingMember) return;
    if (!canEditMemberDates(editingMember)) {
      showToast('You can only edit your own entry and exit times.', 'error');
      return;
    }

    if (!editJoinedAt) {
      showToast('Please select an entry date and time.', 'warning');
      return;
    }

    const joinedMs = new Date(editJoinedAt).getTime();
    if (Number.isNaN(joinedMs)) {
      showToast('Please enter a valid entry date and time.', 'warning');
      return;
    }
    if (tripBounds.minEntryMs !== null && joinedMs < tripBounds.minEntryMs) {
      showToast('Entry time cannot be before the start time of the trip.', 'warning');
      return;
    }
    if (tripBounds.maxExitMs !== null && joinedMs > tripBounds.maxExitMs) {
      showToast('Entry time cannot be after the end of the trip.', 'warning');
      return;
    }

    let leftIso = null;
    if (editLeftAt) {
      const leftMs = new Date(editLeftAt).getTime();
      if (Number.isNaN(leftMs)) {
        showToast('Please enter a valid exit date and time.', 'warning');
        return;
      }
      if (leftMs < joinedMs) {
        showToast('Exit time cannot be earlier than entry time.', 'warning');
        return;
      }
      if (tripBounds.maxExitMs !== null && leftMs > tripBounds.maxExitMs) {
        showToast('Exit time cannot be after the end of the trip.', 'warning');
        return;
      }
      leftIso = new Date(leftMs).toISOString();
    }

    savingDatesRef.current = true;
    setIsSavingDates(true);
    try {
      await onUpdateMember(editingMember.id, {
        joinedAt: new Date(joinedMs).toISOString(),
        leftAt: leftIso
      });
      showToast(`Updated entry & exit time for ${editingMember.name}.`, 'success');
      setEditingMember(null);
    } finally {
      savingDatesRef.current = false;
      setIsSavingDates(false);
    }
  };

  const toggleRole = async (member) => {
    if (!isCurrentAdmin) {
      showToast("Only admins can change member roles.", 'error');
      return;
    }

    const newRole = member.role === 'admin' ? 'member' : 'admin';

    if (member.role === 'admin' && newRole === 'member') {
      const adminCount = members.filter(m => m.role === 'admin').length;

      if (adminCount <= 1) {
        showToast("There must be at least 1 admin for each trip.", 'error');
        return;
      }

      if (currentUser && member.uid === currentUser.uid) {
        showToast("You cannot demote yourself as the last admin.", 'error');
        return;
      }
    }

    await onUpdateMember(member.id, { role: newRole });
    showToast(`Role changed to ${newRole}`, 'success');
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-4 py-5 sm:py-8">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-blue-600 rounded-2xl p-4 sm:p-6 text-white shadow-lg mb-6 sm:mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center space-x-2 text-indigo-100 text-xs sm:text-sm font-semibold uppercase tracking-wider mb-1">
            <Users className="w-4 h-4 text-amber-300 flex-shrink-0" />
            <span>Travelers &amp; Roles</span>
          </div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight">
            Trip Members ({members.length})
          </h1>
          <p className="text-indigo-100 text-xs sm:text-sm mt-1">
            Set when each person joins or leaves so they only share expenses during their stay.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 w-full md:w-auto">
          {trip?.joinCode && (
            <div className="flex items-center justify-between sm:justify-start space-x-2 bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl px-3 sm:px-4 py-2.5 w-full sm:w-auto">
              <div className="flex items-center space-x-2 min-w-0">
                <Share2 className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 flex-shrink-0" />
                <span className="text-xs font-medium text-indigo-100 hidden sm:inline">Code:</span>
                <strong className="font-mono text-sm sm:text-base text-white truncate bg-white/5 px-2.5 py-0.5 rounded-lg border border-white/10">
                  {trip.joinCode}
                </strong>
              </div>
              <button
                type="button"
                onClick={copyJoinCode}
                className="flex-shrink-0 p-1.5 sm:p-2 bg-white/10 hover:bg-white/20 rounded-lg text-indigo-100 hover:text-white transition-colors"
                title="Copy join code"
                aria-label="Copy join code"
              >
                {copiedJoinCode ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={openAddModal}
            className="flex items-center justify-center space-x-2 bg-white text-indigo-700 hover:bg-indigo-50 px-4 py-2.5 rounded-xl font-bold shadow-md transition-all text-sm whitespace-nowrap w-full sm:w-auto"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Member</span>
          </button>
        </div>
      </div>

      {/* Member Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        {members.map((member) => {
          const isAdmin = member.role === 'admin';
          const isCreator = trip?.creatorUid && member.uid === trip.creatorUid;
          const isCurrentUserCard = Boolean(currentUser && member.uid === currentUser.uid);
          const allowEditDates = canEditMemberDates(member);
          const hasUserLeftTrip = Boolean(member.uid && Array.isArray(trip?.leftUids) && trip.leftUids.includes(member.uid));
          const entryExit = getMemberEntryExit(member);
          const displayJoinedMs = entryExit.joinedAt
            ? clampTimestampToBounds(new Date(entryExit.joinedAt).getTime(), tripBounds)
            : tripBounds.minEntryMs;
          const lifecycleStatus = getMemberLifecycleStatus(member, trip, tripBounds, nowMs);
          const statusConfig = MEMBER_STATUS_CONFIG[lifecycleStatus] || MEMBER_STATUS_CONFIG.active;
          const bgColor = isValidCssColor(member.avatarColor) ? member.avatarColor : '#3b82f6';
          const photoUrl = member.photoURL || (typeof member.avatarColor === 'string' && member.avatarColor.startsWith('http') ? member.avatarColor : null);

          return (
            <div key={member.id} className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap justify-between items-start gap-2 mb-4">
                  <div className="flex items-center space-x-3 min-w-0 flex-1">
                    <div
                      className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center text-white font-bold text-lg shadow-sm overflow-hidden flex-shrink-0"
                      style={{ backgroundColor: bgColor }}
                    >
                      {photoUrl ? (
                        <img src={photoUrl} alt={member.name} className="w-full h-full object-cover" />
                      ) : (
                        member.name.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base sm:text-lg font-bold text-gray-900 flex items-center flex-wrap gap-1.5">
                        <span className="truncate">{member.name}</span>
                        {isAdmin && (
                          <span className="inline-flex items-center space-x-1 text-[11px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-semibold border border-amber-200 flex-shrink-0">
                            <Shield className="w-3 h-3" />
                            <span>Admin</span>
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-gray-500 truncate">{member.email || 'No email provided'}</p>
                    </div>
                  </div>

                  {/* Status Badge (hidden once the trip ends) */}
                  {!tripEnded && (
                    <span className={`px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-semibold flex items-center space-x-1 flex-shrink-0 ${statusConfig.badgeClass}`}>
                      <span className={`w-2 h-2 rounded-full ${statusConfig.dotClass}`}></span>
                      <span>{statusConfig.label}</span>
                    </span>
                  )}
                </div>

                {/* Entry & Exit Summary */}
                <div className="mb-4 bg-gray-50 rounded-xl p-3 border border-gray-100">
                  <div className="text-xs font-semibold text-gray-700 uppercase mb-2 flex items-center justify-between gap-2">
                    <span>Entry &amp; Exit Time</span>
                    {allowEditDates && (
                      <button
                        type="button"
                        onClick={() => openDatesModal(member)}
                        className="text-blue-600 hover:text-blue-700 font-bold underline flex items-center space-x-1 flex-shrink-0"
                      >
                        <Edit2 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                    )}
                  </div>
                  <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1 bg-white px-2.5 py-2 rounded-lg border border-gray-200 text-xs text-gray-600">
                    <span>
                      Entry:{' '}
                      <strong className="text-gray-900">
                        {displayJoinedMs !== null
                          ? new Date(displayJoinedMs).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                          : 'Trip Start'}
                      </strong>
                    </span>
                    <span>
                      Exit:{' '}
                      {entryExit.leftAt ? (
                        <strong className="text-gray-900">
                          {new Date(
                            clampTimestampToBounds(new Date(entryExit.leftAt).getTime(), tripBounds) ?? new Date(entryExit.leftAt).getTime()
                          ).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </strong>
                      ) : tripBounds.maxExitIso ? (
                        <strong className="text-emerald-600 font-bold">
                          Until {new Date(tripBounds.maxExitIso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </strong>
                      ) : (
                        <strong className="text-gray-900">Trip End</strong>
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="flex flex-wrap justify-between items-center gap-2 pt-3 border-t border-gray-100 text-xs">
                <div className="flex items-center space-x-3">
                  {isCurrentAdmin && (
                    <button
                      type="button"
                      onClick={() => toggleRole(member)}
                      className="text-gray-600 hover:text-indigo-600 font-medium flex items-center space-x-1 py-1"
                    >
                      <Shield className="w-3.5 h-3.5" />
                      <span>{isAdmin ? 'Make Member' : 'Make Admin'}</span>
                    </button>
                  )}

                  {isCurrentAdmin && !isCreator && onDeleteMember && (
                    <button
                      type="button"
                      onClick={() => onDeleteMember(member)}
                      className="text-gray-500 hover:text-red-600 font-medium flex items-center space-x-1 py-1"
                      aria-label={`Remove ${member.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}

                  {isCurrentUserCard && !hasUserLeftTrip && !tripEnded && onLeaveTrip && (
                    <button
                      type="button"
                      onClick={() => onLeaveTrip(trip.id)}
                      className="text-amber-700 hover:text-amber-800 font-medium flex items-center space-x-1 py-1"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Leave Early</span>
                    </button>
                  )}
                </div>

                {allowEditDates && (
                  <button
                    type="button"
                    onClick={() => openDatesModal(member)}
                    className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg font-semibold transition-colors"
                  >
                    Edit Entry / Exit
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Member Modal */}
      {isAddModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-3 sm:p-4"
          onClick={handleCloseAddModal}
          role="dialog"
          aria-modal="true"
          aria-label="Add Trip Member"
        >
          <div
            ref={addMemberModalRef}
            tabIndex={-1}
            className="bg-white rounded-2xl shadow-xl max-w-md w-full p-4 sm:p-6 max-h-[90vh] overflow-y-auto relative focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              disabled={isAddingMember}
              onClick={handleCloseAddModal}
              aria-label="Close modal"
              className="absolute top-3.5 right-3.5 text-gray-400 hover:text-gray-600 p-1.5 rounded-lg disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-4 pr-8">Add Trip Member</h2>

            <form onSubmit={handleAddMemberSubmit} className="space-y-4">
              <div>
                <label htmlFor="member-name-input" className="block text-xs font-semibold text-gray-700 uppercase mb-1">Full Name</label>
                <input
                  id="member-name-input"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Riya Sharma"
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none text-sm"
                />
              </div>

              <div>
                <label htmlFor="member-email-input" className="block text-xs font-semibold text-gray-700 uppercase mb-1">Email</label>
                <input
                  id="member-email-input"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="riya@example.com"
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none text-sm"
                />
              </div>

              <div>
                <label htmlFor="member-role-select" className="block text-xs font-semibold text-gray-700 uppercase mb-1">Role</label>
                <select
                  id="member-role-select"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-white text-sm"
                >
                  <option value="member">Member</option>
                  <option value="admin">Trip Admin</option>
                </select>
              </div>

              <div>
                <label htmlFor="member-entry-input" className="block text-xs font-semibold text-gray-700 uppercase mb-1">Entry Date &amp; Time</label>
                <input
                  id="member-entry-input"
                  type="datetime-local"
                  required
                  min={minInputBound}
                  max={maxInputBound}
                  value={joinedAt}
                  onChange={(e) => setJoinedAt(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none text-sm"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 sm:gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  disabled={isAddingMember}
                  onClick={handleCloseAddModal}
                  className="w-full sm:w-auto px-4 py-2.5 sm:py-2 text-gray-700 hover:bg-gray-100 rounded-xl text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAddingMember}
                  className="w-full sm:w-auto px-5 py-2.5 sm:py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-md disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isAddingMember ? 'Adding...' : 'Add Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Single Entry & Exit Time Modal */}
      {editingMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-3 sm:p-4"
          onClick={handleCloseDatesModal}
          role="dialog"
          aria-modal="true"
          aria-label="Edit Entry and Exit Time"
        >
          <div
            ref={editDatesModalRef}
            tabIndex={-1}
            className="bg-white rounded-2xl shadow-xl max-w-md w-full p-4 sm:p-6 max-h-[90vh] overflow-y-auto relative focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              disabled={isSavingDates}
              onClick={handleCloseDatesModal}
              aria-label="Close modal"
              className="absolute top-3.5 right-3.5 text-gray-400 hover:text-gray-600 p-1.5 rounded-lg disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-1 pr-8">Edit Entry &amp; Exit Time</h2>
            <p className="text-xs text-gray-500 mb-4">
              Must stay within trip bounds ({tripBounds.minEntryIso ? new Date(tripBounds.minEntryIso).toLocaleDateString() : 'start'} – {tripBounds.maxExitIso ? new Date(tripBounds.maxExitIso).toLocaleDateString() : 'end'}).
            </p>

            <form onSubmit={saveEntryExitDates} className="space-y-4">
              <div>
                <label htmlFor="edit-member-entry-input" className="block text-xs font-semibold text-gray-700 uppercase mb-1">Entry Date &amp; Time</label>
                <input
                  id="edit-member-entry-input"
                  type="datetime-local"
                  required
                  min={minInputBound}
                  max={maxInputBound}
                  value={editJoinedAt}
                  onChange={(e) => setEditJoinedAt(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="edit-member-exit-input" className="block text-xs font-semibold text-gray-700 uppercase mb-1">
                  Exit Date &amp; Time (Empty = Until trip end)
                </label>
                <div className="flex space-x-2">
                  <input
                    id="edit-member-exit-input"
                    type="datetime-local"
                    min={editJoinedAt || minInputBound}
                    max={maxInputBound}
                    value={editLeftAt}
                    onChange={(e) => setEditLeftAt(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm bg-white min-w-0 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                  {editLeftAt && (
                    <button
                      type="button"
                      onClick={() => setEditLeftAt('')}
                      className="px-3 py-2 bg-emerald-100 text-emerald-800 rounded-xl text-xs font-bold whitespace-nowrap hover:bg-emerald-200 flex-shrink-0"
                      title="Stay until trip end"
                    >
                      Trip End
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 sm:gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  disabled={isSavingDates}
                  onClick={handleCloseDatesModal}
                  className="w-full sm:w-auto px-4 py-2.5 sm:py-2 text-gray-700 hover:bg-gray-100 rounded-xl text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingDates}
                  className="w-full sm:w-auto px-5 py-2.5 sm:py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-md disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSavingDates ? 'Saving...' : 'Save Dates'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

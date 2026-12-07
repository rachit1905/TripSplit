import React, { useState, useRef } from 'react';
import { Users, UserPlus, Shield, UserCheck, Calendar, Clock, Edit2, Trash2, CheckCircle2, AlertCircle, UserMinus, Share2, Copy, Check } from 'lucide-react';
import { useToast } from '../context/ToastContext';

export default function MemberManager({ trip, members, onAddMember, onUpdateMember, currentUser }) {
  const { showToast } = useToast();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('member');
  const [joinedAt, setJoinedAt] = useState(trip?.startDate ? `${trip.startDate}T08:00` : '2026-03-01T08:00');
  const [copiedJoinCode, setCopiedJoinCode] = useState(false);
  const [isAddingMember, setIsAddingMember] = useState(false);
  const [isSavingIntervals, setIsSavingIntervals] = useState(false);
  const addingMemberRef = useRef(false);
  const savingIntervalsRef = useRef(false);

  // Interval editor modal
  const [editingMember, setEditingMember] = useState(null);
  const [intervals, setIntervals] = useState([]);

  // Check if current user is admin (role === 'admin' or trip creator)
  const currentUserMember = currentUser ? members.find(m => m.uid === currentUser.uid) : null;
  const isCurrentAdmin = currentUserMember?.role === 'admin' || trip?.creatorUid === currentUser?.uid;

  const copyJoinCode = () => {
    if (!trip?.joinCode) return;
    navigator.clipboard.writeText(trip.joinCode);
    setCopiedJoinCode(true);
    setTimeout(() => setCopiedJoinCode(false), 2000);
  };

  const handleAddMemberSubmit = async (e) => {
    e.preventDefault();
    if (addingMemberRef.current) return;
    if (!name.trim()) return;

    const newMemberData = {
      name,
      email: email || `${name.toLowerCase().replace(/\s+/g, '')}@example.com`,
      role,
      avatarColor: ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'][Math.floor(Math.random() * 6)],
      intervals: [
        {
          intervalId: 'int_' + Math.random().toString(36).substr(2, 6),
          joinedAt: new Date(joinedAt).toISOString(),
          leftAt: null // currently active
        }
      ]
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

  const openIntervalModal = (member) => {
    setEditingMember(member);
    setIntervals(member.intervals ? JSON.parse(JSON.stringify(member.intervals)) : []);
  };

  const addInterval = () => {
    setIntervals([
      ...intervals,
      {
        intervalId: 'int_' + Math.random().toString(36).substr(2, 6),
        joinedAt: new Date().toISOString().slice(0, 16),
        leftAt: null
      }
    ]);
  };

  const removeInterval = (idx) => {
    const updated = intervals.filter((_, i) => i !== idx);
    setIntervals(updated);
  };

  const updateIntervalField = (idx, field, value) => {
    const updated = [...intervals];
    updated[idx][field] = value ? (field === 'leftAt' && value === 'active' ? null : value) : null;
    setIntervals(updated);
  };

  const saveIntervals = async () => {
    if (savingIntervalsRef.current) return;
    if (!editingMember) return;
    savingIntervalsRef.current = true;
    setIsSavingIntervals(true);
    try {
      await onUpdateMember(editingMember.id, { intervals });
      setEditingMember(null);
    } finally {
      savingIntervalsRef.current = false;
      setIsSavingIntervals(false);
    }
  };

  const toggleRole = async (member) => {
    // Check if current user is admin
    if (!isCurrentAdmin) {
      showToast("Only admins can change member roles.", 'error');
      return;
    }

    const newRole = member.role === 'admin' ? 'member' : 'admin';
    
    // If demoting an admin to member, check there's at least 1 admin left
    if (member.role === 'admin' && newRole === 'member') {
      const adminCount = members.filter(m => m.role === 'admin').length;
      
      if (adminCount <= 1) {
        showToast("There must be at least 1 admin for each trip.", 'error');
        return;
      }
      
      // If the member being demoted is the current user themselves
      if (currentUser && member.uid === currentUser.uid) {
        showToast("You cannot demote yourself as the last admin.", 'error');
        return;
      }
    }
    
    await onUpdateMember(member.id, { role: newRole });
    showToast(`Role changed to ${newRole}`, 'success');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-blue-600 rounded-2xl p-4 sm:p-6 text-white shadow-lg mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center space-x-2 text-indigo-100 text-sm font-semibold uppercase tracking-wider mb-1 flex-wrap gap-2">
            <Users className="w-4 h-4 text-amber-300 flex-shrink-0" />
            <span>Collaborative Group & Multi-Interval Presence</span>
          </div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight">
            Trip Members ({members.length})
          </h1>
          <p className="text-indigo-100 text-sm mt-1">
            Guests can join and leave multiple times. Configure active intervals so expenses are split accurately.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 w-full sm:w-auto">
          {/* Join Code Display - Visible on all screens */}
          {trip?.joinCode && (
            <div className="flex items-center space-x-2 bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl px-4 py-3 w-full sm:w-auto">
              <Share2 className="w-5 h-5 text-amber-300 flex-shrink-0" />
              <div className="flex items-center space-x-2 min-w-0">
                <span className="text-xs font-medium text-indigo-100 hidden sm:inline">Share Code:</span>
                <strong className="font-mono text-base text-white truncate bg-white/5 px-3 py-1 rounded-lg border border-white/10 flex-1 min-w-0">
                  {trip.joinCode}
                </strong>
                <button
                  onClick={copyJoinCode}
                  className="flex-shrink-0 p-2 bg-white/10 hover:bg-white/20 rounded-lg text-indigo-100 hover:text-white transition-colors"
                  title="Copy join code"
                >
                  {copiedJoinCode ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          )}

          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center space-x-2 bg-white text-indigo-700 hover:bg-indigo-50 px-4 py-2.5 rounded-xl font-bold shadow-md transition-all text-sm whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            <span className="hidden sm:inline">Add Member</span>
          </button>
        </div>
      </div>

      {/* Member Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {members.map((member) => {
          const isAdmin = member.role === 'admin';
          const isCurrentlyActive = member.intervals?.some(i => !i.leftAt) ?? true;

          return (
            <div key={member.id} className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
              
              <div>
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center space-x-3">
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-bold text-lg shadow-sm"
                      style={{ backgroundColor: member.avatarColor || '#3b82f6' }}
                    >
                      {member.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-gray-900 flex items-center space-x-2">
                        <span>{member.name}</span>
                        {isAdmin && (
                          <span className="flex items-center space-x-1 text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-semibold border border-amber-200">
                            <Shield className="w-3 h-3" />
                            <span>Admin</span>
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-gray-500">{member.email || 'No email provided'}</p>
                    </div>
                  </div>

                  {/* Status Badge */}
                  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold flex items-center space-x-1 ${
                    isCurrentlyActive ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' : 'bg-rose-100 text-rose-800 border border-rose-200'
                  }`}>
                    <span className={`w-2 h-2 rounded-full ${isCurrentlyActive ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`}></span>
                    <span>{isCurrentlyActive ? 'Active in Trip' : 'Currently Left'}</span>
                  </span>
                </div>

                {/* Intervals List */}
                <div className="mb-4 bg-gray-50 rounded-xl p-3 border border-gray-100">
                  <div className="text-xs font-semibold text-gray-700 uppercase mb-2 flex items-center justify-between">
                    <span>Presence Intervals ({member.intervals?.length || 0})</span>
                    <button
                      onClick={() => openIntervalModal(member)}
                      className="text-blue-600 hover:text-blue-700 font-bold underline flex items-center space-x-1"
                    >
                      <Edit2 className="w-3 h-3" />
                      <span>Manage Intervals</span>
                    </button>
                  </div>
                  <div className="space-y-1.5 text-xs text-gray-600">
                    {member.intervals?.map((interval, i) => (
                      <div key={interval.intervalId || i} className="flex justify-between items-center bg-white px-2.5 py-1.5 rounded-lg border border-gray-200">
                        <span className="font-medium text-gray-800">Trip Stay #{i + 1}</span>
                        <span>
                          {new Date(interval.joinedAt).toLocaleDateString([], { month: 'short', day: 'numeric' })} ➔{' '}
                          {interval.leftAt ? new Date(interval.leftAt).toLocaleDateString([], { month: 'short', day: 'numeric' }) : <strong className="text-emerald-600 font-bold">Present (Active)</strong>}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

              </div>

              {/* Footer Actions */}
              <div className="flex justify-between items-center pt-4 border-t border-gray-100 text-xs">
                <button
                  onClick={() => toggleRole(member)}
                  className="text-gray-600 hover:text-indigo-600 font-medium flex items-center space-x-1"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>Toggle Role ({isAdmin ? 'Make Member' : 'Make Admin'})</span>
                </button>

                <button
                  onClick={() => openIntervalModal(member)}
                  className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg font-semibold transition-colors"
                >
                  Edit Join/Leave Dates
                </button>
              </div>

            </div>
          );
        })}
      </div>

      {/* Add Member Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-2 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-4 sm:p-6 animate-in fade-in zoom-in duration-200 max-h-[90vh] overflow-y-auto sm:max-h-[calc(100vh-2rem)]">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Add Trip Member</h2>

            <form onSubmit={handleAddMemberSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Riya Sharma"
                  className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Email (Optional)</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="riya@example.com"
                  className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-white"
                >
                  <option value="member">Member</option>
                  <option value="admin">Trip Admin</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Initial Join Date & Time</label>
                <input
                  type="datetime-local"
                  required
                  value={joinedAt}
                  onChange={(e) => setJoinedAt(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none text-sm"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  disabled={isAddingMember}
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-xl text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAddingMember}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-md disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isAddingMember ? 'Adding...' : 'Add Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Intervals Modal (Multi-Join/Leave Support) */}
      {editingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-2 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-xl w-full p-4 sm:p-6 animate-in fade-in zoom-in duration-200 max-h-[90vh] overflow-y-auto sm:max-h-[calc(100vh-2rem)]">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Manage Presence Intervals</h2>
                <p className="text-xs text-gray-500">Allow {editingMember.name} to join and leave multiple times.</p>
              </div>
              <button
                type="button"
                onClick={addInterval}
                className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-xs font-bold flex items-center space-x-1 whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add Stay Period</span>
              </button>
            </div>

            <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
              {intervals.map((interval, idx) => (
                <div key={interval.intervalId || idx} className="bg-gray-50 rounded-xl p-4 border border-gray-200 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-gray-700 uppercase">Period #{idx + 1}</span>
                    <button
                      type="button"
                      onClick={() => removeInterval(idx)}
                      className="text-red-600 hover:text-red-700 text-xs font-semibold flex items-center space-x-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Joined At</label>
                      <input
                        type="datetime-local"
                        value={interval.joinedAt ? interval.joinedAt.slice(0, 16) : ''}
                        onChange={(e) => updateIntervalField(idx, 'joinedAt', e.target.value ? new Date(e.target.value).toISOString() : '')}
                        className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Left At (Leave empty if active)</label>
                      <div className="flex space-x-2">
                        <input
                          type="datetime-local"
                          value={interval.leftAt ? interval.leftAt.slice(0, 16) : ''}
                          onChange={(e) => updateIntervalField(idx, 'leftAt', e.target.value ? new Date(e.target.value).toISOString() : null)}
                          className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs bg-white"
                        />
                        {interval.leftAt && (
                          <button
                            type="button"
                            onClick={() => updateIntervalField(idx, 'leftAt', null)}
                            className="px-2 py-1 bg-emerald-100 text-emerald-800 rounded-lg text-xs font-bold whitespace-nowrap hover:bg-emerald-200 flex-shrink-0"
                            title="Set as currently active"
                          >
                            Active
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end space-x-3 pt-4 border-t border-gray-100 mt-4">
              <button
                type="button"
                disabled={isSavingIntervals}
                onClick={() => setEditingMember(null)}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-xl text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSavingIntervals}
                onClick={saveIntervals}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-md disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSavingIntervals ? 'Saving...' : 'Save Intervals'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

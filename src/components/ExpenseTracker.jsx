import React, { useState, useEffect, useRef } from 'react';
import { Receipt, Plus, Filter, Tag, Calendar, User, DollarSign, CheckSquare, Square, AlertCircle, Edit3, Trash2, ShieldAlert, Share2, Copy, Check } from 'lucide-react';
import { isMemberPresentAt } from '../utils/presence';
import { calculateSplits } from '../utils/settlement';
import { useToast } from '../context/ToastContext';

const CATEGORIES = [
  { id: 'stay', label: 'Hotel & Stay', icon: '🏨', color: 'bg-amber-100 text-amber-800 border-amber-200' },
  { id: 'food', label: 'Food & Dining', icon: '🍲', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  { id: 'transport', label: 'Transport', icon: '🚕', color: 'bg-blue-100 text-blue-800 border-blue-200' },
  { id: 'activities', label: 'Activities & Tickets', icon: '🎟️', color: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
  { id: 'shopping', label: 'Shopping', icon: '🛍️', color: 'bg-purple-100 text-purple-800 border-purple-200' },
  { id: 'other', label: 'Other', icon: '📦', color: 'bg-gray-100 text-gray-800 border-gray-200' },
];

export default function ExpenseTracker({ trip, members, expenses, onSaveExpense, onDeleteExpense }) {
  const { showToast } = useToast();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('all');
  const [copiedJoinCode, setCopiedJoinCode] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const copyJoinCode = () => {
    if (!trip?.joinCode) return;
    navigator.clipboard.writeText(trip.joinCode);
    setCopiedJoinCode(true);
    setTimeout(() => setCopiedJoinCode(false), 2000);
  };

  // Expense form state
  const [title, setTitle] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [category, setCategory] = useState('food');
  const [dateTimestamp, setDateTimestamp] = useState('2026-03-02T20:00');
  const [paidById, setPaidById] = useState('');
  const [splitType, setSplitType] = useState('equal'); // 'equal' | 'exact'
  const [selectedParticipantIds, setSelectedParticipantIds] = useState([]);
  const [exactAmounts, setExactAmounts] = useState({});
  const [isFixedCost, setIsFixedCost] = useState(false);

  // When opening modal or changing expense date, auto-select present members
  const handleDateChange = (newDateStr) => {
    setDateTimestamp(newDateStr);
    if (!editingExpense) {
      // Auto compute eligible members for new date
      const presentIds = members
        .filter(m => isMemberPresentAt(m, newDateStr))
        .map(m => m.id);
      setSelectedParticipantIds(presentIds);
    }
  };

  const openAddModal = () => {
    setEditingExpense(null);
    setTitle('');
    setTotalAmount('');
    setCategory('food');
    const defaultDate = '2026-03-02T20:00';
    setDateTimestamp(defaultDate);
    setPaidById(members[0]?.id || '');
    setSplitType('equal');
    setIsFixedCost(false);
    
    // Auto select present members on default date
    const presentIds = members
      .filter(m => isMemberPresentAt(m, defaultDate))
      .map(m => m.id);
    setSelectedParticipantIds(presentIds);
    setExactAmounts({});
    setIsModalOpen(true);
  };

  const openEditModal = (exp) => {
    setEditingExpense(exp);
    setTitle(exp.title || '');
    setTotalAmount(exp.totalAmount || '');
    setCategory(exp.category || 'food');
    setDateTimestamp(exp.dateTimestamp ? new Date(exp.dateTimestamp).toISOString().slice(0, 16) : '');
    setPaidById(exp.paidById || members[0]?.id);
    setSplitType(exp.splitType || 'equal');
    setSelectedParticipantIds(exp.participantIds || []);
    setExactAmounts(exp.exactAmounts || {});
    setIsFixedCost(exp.isFixedCost || false);
    setIsModalOpen(true);
  };

  const toggleParticipant = (memberId) => {
    if (selectedParticipantIds.includes(memberId)) {
      setSelectedParticipantIds(selectedParticipantIds.filter(id => id !== memberId));
    } else {
      setSelectedParticipantIds([...selectedParticipantIds, memberId]);
    }
  };

  const handleExactAmountChange = (memberId, val) => {
    setExactAmounts({
      ...exactAmounts,
      [memberId]: parseFloat(val) || 0
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;
    if (!title.trim() || !totalAmount || selectedParticipantIds.length === 0) return;

    const numAmount = parseFloat(totalAmount);
    if (isNaN(numAmount) || numAmount <= 0) return;

    // Validate exact amounts if exact split
    if (splitType === 'exact') {
      const sumExact = selectedParticipantIds.reduce((acc, id) => acc + (exactAmounts[id] || 0), 0);
      if (Math.abs(sumExact - numAmount) > 0.05) {
        showToast(
          `Exact amounts (${trip.baseCurrency || '₹'}${sumExact}) must equal total (${trip.baseCurrency || '₹'}${numAmount}).`,
          'error'
        );
        return;
      }
    }

    const expenseData = {
      title,
      totalAmount: numAmount,
      category,
      dateTimestamp: new Date(dateTimestamp).toISOString(),
      paidById,
      splitType,
      participantIds: selectedParticipantIds,
      exactAmounts: splitType === 'exact' ? exactAmounts : {},
      isFixedCost
    };

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      await onSaveExpense(editingExpense?.id, expenseData);
      setIsModalOpen(false);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const filteredExpenses = expenses.filter(exp => {
    if (selectedCategoryFilter === 'all') return true;
    return exp.category === selectedCategoryFilter;
  });

  const getCategoryObj = (catId) => {
    return CATEGORIES.find(c => c.id === catId) || CATEGORIES[5];
  };

  const getMemberName = (id) => {
    const m = members.find(mem => mem.id === id);
    return m ? m.name : 'Unknown';
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      
      {/* Banner */}
      <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-blue-600 rounded-2xl p-4 sm:p-6 text-white shadow-lg mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center space-x-2 text-emerald-100 text-sm font-semibold uppercase tracking-wider mb-1 flex-wrap gap-2">
            <Receipt className="w-4 h-4 text-amber-300 flex-shrink-0" />
            <span>Shared Expense Ledger & Smart Split</span>
          </div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight">
            Trip Expenses ({expenses.length})
          </h1>
          <p className="text-emerald-100 text-sm mt-1">
            Automatic presence detection for late joiners & left members, exact penny rounding, and manual overrides.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 w-full sm:w-auto">
          {/* Join Code Display - Visible on all screens */}
          {trip?.joinCode && (
            <div className="flex items-center space-x-2 bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl px-4 py-3 w-full sm:w-auto">
              <Share2 className="w-5 h-5 text-amber-300 flex-shrink-0" />
              <div className="flex items-center space-x-2 min-w-0">
                <span className="text-xs font-medium text-emerald-100 hidden sm:inline">Share Code:</span>
                <strong className="font-mono text-base text-white truncate bg-white/5 px-3 py-1 rounded-lg border border-white/10 flex-1 min-w-0">
                  {trip.joinCode}
                </strong>
                <button
                  onClick={copyJoinCode}
                  className="flex-shrink-0 p-2 bg-white/10 hover:bg-white/20 rounded-lg text-emerald-100 hover:text-white transition-colors"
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
            onClick={openAddModal}
            className="flex items-center space-x-2 bg-white text-emerald-700 hover:bg-emerald-50 px-4 py-2.5 rounded-xl font-bold shadow-md transition-all text-sm whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Add Expense</span>
          </button>
        </div>
      </div>

      {/* Category Filters */}
      <div className="flex items-center space-x-2 overflow-x-auto pb-4 mb-6">
        <button
          onClick={() => setSelectedCategoryFilter('all')}
          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors border ${
            selectedCategoryFilter === 'all'
              ? 'bg-gray-900 text-white border-gray-900 shadow-sm'
              : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100'
          }`}
        >
          All Categories ({expenses.length})
        </button>
        {CATEGORIES.map(cat => (
          <button
            key={cat.id}
            onClick={() => setSelectedCategoryFilter(cat.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors border flex items-center space-x-1.5 ${
              selectedCategoryFilter === cat.id
                ? 'bg-gray-900 text-white border-gray-900 shadow-sm'
                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100'
            }`}
          >
            <span>{cat.icon}</span>
            <span>{cat.label}</span>
          </button>
        ))}
      </div>

      {/* Expense List */}
      <div className="space-y-4">
        {filteredExpenses.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-dashed border-gray-300 shadow-sm">
            <Receipt className="w-12 h-12 text-gray-400 mx-auto mb-3 animate-bounce" />
            <h3 className="text-lg font-semibold text-gray-800">No expenses recorded yet</h3>
            <p className="text-gray-500 text-sm mt-1">Record hotel bookings, group meals, fuel, or activities.</p>
            <button
              onClick={openAddModal}
              className="mt-4 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-medium shadow-sm transition-colors"
            >
              Add First Expense
            </button>
          </div>
        ) : (
          filteredExpenses.map((exp) => {
            const catObj = getCategoryObj(exp.category);
            const payerName = getMemberName(exp.paidById);
            const computedSplits = calculateSplits(exp.totalAmount, exp.participantIds || [], exp.splitType, exp.exactAmounts);

            return (
              <div key={exp.id} className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition-shadow">
                
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-3">
                  <div className="flex items-center space-x-3">
                    <span className="text-3xl p-2 bg-gray-50 rounded-2xl border border-gray-100">{catObj.icon}</span>
                    <div>
                      <div className="flex items-center space-x-2">
                        <h3 className="text-lg font-bold text-gray-900">{exp.title}</h3>
                        {exp.isFixedCost && (
                          <span className="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-semibold border border-amber-200">
                            Fixed Upfront Cost
                          </span>
                        )}
                      </div>
                      <div className="flex items-center space-x-3 text-xs text-gray-500 mt-1">
                        <span className="flex items-center space-x-1">
                          <Calendar className="w-3.5 h-3.5 text-gray-400" />
                          <span>{new Date(exp.dateTimestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                        </span>
                        <span>•</span>
                        <span>Paid by: <strong className="text-gray-800 font-semibold">{payerName}</strong></span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-4">
                    <div className="text-right">
                      <div className="text-xl font-extrabold text-gray-900">
                        {trip?.baseCurrency || '₹'}{exp.totalAmount.toLocaleString()}
                      </div>
                      <div className="text-xs text-gray-500 capitalize">
                        {exp.splitType} Split ({exp.participantIds?.length || 0} people)
                      </div>
                    </div>

                    <div className="flex items-center space-x-1">
                      <button
                        onClick={() => openEditModal(exp)}
                        className="p-2 text-gray-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                        title="Edit Expense"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onDeleteExpense(exp.id)}
                        className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete Expense"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Split Participants Breakdown */}
                <div className="bg-gray-50 rounded-xl p-3 border border-gray-100 mt-3 text-xs flex flex-wrap gap-2 items-center">
                  <span className="font-semibold text-gray-600 mr-2">Split breakdown:</span>
                  {Object.entries(computedSplits).map(([memId, share]) => {
                    const name = getMemberName(memId);
                    const isPayer = memId === exp.paidById;
                    return (
                      <span
                        key={memId}
                        className={`px-2.5 py-1 rounded-lg border flex items-center space-x-1 ${
                          isPayer ? 'bg-emerald-50 text-emerald-800 border-emerald-200 font-semibold' : 'bg-white text-gray-700 border-gray-200'
                        }`}
                      >
                        <span>{name}:</span>
                        <strong className="text-gray-900">{trip?.baseCurrency || '₹'}{share}</strong>
                        {isPayer && <span className="text-[10px] bg-emerald-200 text-emerald-900 px-1 rounded ml-1">Payer</span>}
                      </span>
                    );
                  })}
                </div>

              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Expense Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-2 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-4 sm:p-6 animate-in fade-in zoom-in duration-200 max-h-[90vh] overflow-y-auto sm:max-h-[calc(100vh-2rem)]">
            <h2 className="text-xl font-bold text-gray-900 mb-4">
              {editingExpense ? 'Edit Expense' : 'Add New Shared Expense'}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Expense Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Hotel Booking, Dinner, Fuel, Scooter Rental"
                  className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Amount ({trip?.baseCurrency || '₹'})</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={totalAmount}
                    onChange={(e) => setTotalAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none text-base font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none text-sm bg-white"
                  >
                    {CATEGORIES.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.icon} {cat.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Date & Time</label>
                  <input
                    type="datetime-local"
                    required
                    value={dateTimestamp}
                    onChange={(e) => handleDateChange(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Paid By (One Person)</label>
                  <select
                    value={paidById}
                    onChange={(e) => setPaidById(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none text-sm bg-white font-semibold text-gray-800"
                  >
                    {members.map(m => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Split Type & Fixed Cost Checkbox */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-gray-50 p-3 rounded-xl border border-gray-200">
                <div className="flex items-center space-x-3">
                  <label className="text-xs font-semibold text-gray-700 uppercase">Split Type:</label>
                  <select
                    value={splitType}
                    onChange={(e) => setSplitType(e.target.value)}
                    className="px-2 py-1 border border-gray-300 rounded-lg text-xs font-semibold bg-white"
                  >
                    <option value="equal">Equal Split</option>
                    <option value="exact">Exact Amounts</option>
                  </select>
                </div>

                <label className="flex items-center space-x-2 text-xs font-semibold text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isFixedCost}
                    onChange={(e) => setIsFixedCost(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Fixed Upfront Cost</span>
                </label>
              </div>

              {/* Participant Selection with Multi-Interval Presence Banner & Manual Override */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-xs font-semibold text-gray-700 uppercase">
                    Split Among Members ({selectedParticipantIds.length} selected)
                  </label>
                  <span className="text-[11px] text-gray-500">
                    💡 Uncheck/check any member to override automatically
                  </span>
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {members.map(member => {
                    const isPresent = isMemberPresentAt(member, dateTimestamp);
                    const isSelected = selectedParticipantIds.includes(member.id);

                    return (
                      <div
                        key={member.id}
                        onClick={() => toggleParticipant(member.id)}
                        className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-emerald-50 border-emerald-300'
                            : 'bg-white border-gray-200 hover:bg-gray-50'
                        }`}
                      >
                        <div className="flex items-center space-x-3 min-w-0">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {}} // handled by div click
                            className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500 flex-shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-gray-900 flex items-center space-x-2 flex-wrap">
                              <span className="truncate">{member.name}</span>
                              {!isPresent && (
                                <span className="text-[10px] bg-rose-100 text-rose-800 px-1.5 py-0.5 rounded font-medium border border-rose-200 flex-shrink-0">
                                  Inactive on this date
                                </span>
                              )}
                              {isPresent && (
                                <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-medium flex-shrink-0">
                                  Present
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {splitType === 'exact' && isSelected && (
                          <div className="flex items-center space-x-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                            <span className="text-xs text-gray-500">{trip?.baseCurrency || '₹'}</span>
                            <input
                              type="number"
                              step="0.01"
                              value={exactAmounts[member.id] || ''}
                              onChange={(e) => handleExactAmountChange(member.id, e.target.value)}
                              placeholder="0.00"
                              className="w-24 px-2 py-1 text-xs border border-gray-300 rounded-lg text-right font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-xl text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold shadow-md transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSubmitting
                    ? (editingExpense ? 'Saving...' : 'Recording...')
                    : (editingExpense ? 'Save Changes' : 'Record Expense')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

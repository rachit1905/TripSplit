import React, { useState, useEffect, useRef } from 'react';
import { Receipt, Plus, Calendar, Edit3, Trash2, Share2, Copy, Check, Search, X } from 'lucide-react';
import {
  isMemberPresentAt,
  getTripTimeBounds,
  isUserTripAdmin,
  buildMemberDisplayNameMap,
  formatMemberDisplayName
} from '../utils/presence';
import { calculateSplits } from '../utils/settlement';
import { toLocalDateTimeInput, getDefaultDateTimeForTrip, formatCurrencyAmount } from '../utils/date';
import { useToast } from '../context/ToastContext';
import { copyToClipboard } from '../utils/clipboard';
import { useModalFocusTrap } from '../utils/useModalFocusTrap';

const CATEGORIES = [
  { id: 'stay', label: 'Hotel & Stay', icon: '🏨', color: 'bg-amber-100 text-amber-800 border-amber-200' },
  { id: 'food', label: 'Food & Dining', icon: '🍲', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  { id: 'transport', label: 'Transport', icon: '🚕', color: 'bg-blue-100 text-blue-800 border-blue-200' },
  { id: 'activities', label: 'Activities & Tickets', icon: '🎟️', color: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
  { id: 'shopping', label: 'Shopping', icon: '🛍️', color: 'bg-purple-100 text-purple-800 border-purple-200' },
  { id: 'other', label: 'Other', icon: '📦', color: 'bg-gray-100 text-gray-800 border-gray-200' },
];

export default function ExpenseTracker({ trip, stops = [], members, expenses, currentUser, onSaveExpense, onDeleteExpense }) {
  const tripBounds = getTripTimeBounds(stops, trip);
  const isCurrentAdmin = isUserTripAdmin(trip, members, currentUser?.uid);
  const { duplicateNames, map: memberDisplayNameMap } = buildMemberDisplayNameMap(members, currentUser?.uid);
  const { showToast } = useToast();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedJoinCode, setCopiedJoinCode] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const expenseModalRef = useRef(null);

  useModalFocusTrap(isModalOpen, expenseModalRef);

  // Expense form state
  const [title, setTitle] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [category, setCategory] = useState('food');
  const [dateTimestamp, setDateTimestamp] = useState(() => toLocalDateTimeInput(new Date()));
  const [paidById, setPaidById] = useState('');
  const [splitType, setSplitType] = useState('equal'); // 'equal' | 'exact'
  const [selectedParticipantIds, setSelectedParticipantIds] = useState([]);
  const [exactAmounts, setExactAmounts] = useState({});

  useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !submittingRef.current) {
        setIsModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen]);

  const copyJoinCode = async () => {
    if (!trip?.joinCode) return;
    const ok = await copyToClipboard(trip.joinCode);
    if (ok) {
      setCopiedJoinCode(true);
      setTimeout(() => setCopiedJoinCode(false), 2000);
    }
  };

  const handleDateChange = (newDateStr) => {
    setDateTimestamp(newDateStr);
    if (!editingExpense) {
      const presentIds = members
        .filter(m => isMemberPresentAt(m, newDateStr, tripBounds))
        .map(m => m.id);
      setSelectedParticipantIds(presentIds);
    }
  };

  const openAddModal = () => {
    setEditingExpense(null);
    setTitle('');
    setTotalAmount('');
    setCategory('food');
    const defaultDate = toLocalDateTimeInput(new Date());
    setDateTimestamp(defaultDate);
    const currentMember = currentUser ? members.find(m => m.uid === currentUser.uid) : null;
    setPaidById(currentMember?.id || members[0]?.id || '');
    setSplitType('equal');

    const presentIds = members
      .filter(m => isMemberPresentAt(m, defaultDate, tripBounds))
      .map(m => m.id);
    setSelectedParticipantIds(presentIds);
    setExactAmounts({});
    setIsModalOpen(true);
  };

  const canModifyExpense = (exp) =>
    isCurrentAdmin || Boolean(currentUser?.uid && exp?.createdByUid === currentUser.uid);

  const openEditModal = (exp) => {
    if (!canModifyExpense(exp)) {
      showToast('You can only edit expenses you added.', 'error');
      return;
    }
    setEditingExpense(exp);
    setTitle(exp.title || '');
    setTotalAmount(exp.totalAmount ?? '');
    setCategory(exp.category || 'food');
    setDateTimestamp(exp.dateTimestamp ? toLocalDateTimeInput(exp.dateTimestamp) : getDefaultDateTimeForTrip(trip, '12:00'));
    setPaidById(exp.paidById || members[0]?.id || '');
    setSplitType(exp.splitType || 'equal');
    setSelectedParticipantIds(exp.participantIds || []);
    setExactAmounts(exp.exactAmounts || {});
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    if (submittingRef.current) return;
    setIsModalOpen(false);
  };

  const toggleParticipant = (memberId) => {
    if (selectedParticipantIds.includes(memberId)) {
      setSelectedParticipantIds(selectedParticipantIds.filter(id => id !== memberId));
    } else {
      setSelectedParticipantIds([...selectedParticipantIds, memberId]);
    }
  };

  const handleExactAmountChange = (memberId, val) => {
    const parsed = parseFloat(val);
    setExactAmounts({
      ...exactAmounts,
      [memberId]: Number.isNaN(parsed) ? 0 : Math.max(0, parsed)
    });
  };

  const parsedTotal = parseFloat(totalAmount) || 0;
  const exactAllocatedSum = selectedParticipantIds.reduce((acc, id) => acc + (Number(exactAmounts[id]) || 0), 0);
  const exactRemaining = Number((parsedTotal - exactAllocatedSum).toFixed(2));

  const autoFillRemainingFor = (memberId) => {
    const current = Number(exactAmounts[memberId]) || 0;
    const nextVal = Math.max(0, Number((current + exactRemaining).toFixed(2)));
    setExactAmounts({
      ...exactAmounts,
      [memberId]: nextVal
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;

    if (!title.trim()) {
      showToast('Please enter an expense title.', 'warning');
      return;
    }

    const numAmount = parseFloat(totalAmount);
    if (Number.isNaN(numAmount) || numAmount <= 0) {
      showToast('Please enter a valid positive amount.', 'warning');
      return;
    }

    if (!paidById) {
      showToast('Please select who paid for this expense.', 'warning');
      return;
    }

    if (selectedParticipantIds.length === 0) {
      showToast('Select at least one member to split this expense.', 'warning');
      return;
    }

    const scopedExactAmounts = {};
    if (splitType === 'exact') {
      selectedParticipantIds.forEach((id) => {
        scopedExactAmounts[id] = Number((Number(exactAmounts[id]) || 0).toFixed(2));
      });
      const sumExact = Object.values(scopedExactAmounts).reduce((acc, val) => acc + val, 0);
      if (Math.abs(sumExact - numAmount) > 0.01) {
        showToast(
          `Exact amounts (${formatCurrencyAmount(sumExact, trip?.baseCurrency || '₹')}) must equal total (${formatCurrencyAmount(numAmount, trip?.baseCurrency || '₹')}).`,
          'error'
        );
        return;
      }
    }

    const expenseData = {
      title: title.trim(),
      totalAmount: Number(numAmount.toFixed(2)),
      category,
      dateTimestamp: new Date(dateTimestamp).toISOString(),
      paidById,
      splitType,
      participantIds: selectedParticipantIds,
      exactAmounts: splitType === 'exact' ? scopedExactAmounts : {}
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

  const getCategoryObj = (catId) => {
    return CATEGORIES.find(c => c.id === catId) || CATEGORIES[5];
  };

  const getMemberName = (id) => {
    return memberDisplayNameMap.get(id) || 'Unknown';
  };

  const getAddedByName = (exp) => {
    if (exp?.createdByUid) {
      const creatorMember = members.find(m => m.uid === exp.createdByUid);
      if (creatorMember?.name) {
        return formatMemberDisplayName(creatorMember, duplicateNames, currentUser?.uid);
      }
    }
    return exp?.createdByName || 'Unknown';
  };

  const filteredExpenses = expenses.filter(exp => {
    const matchesCategory = selectedCategoryFilter === 'all' || exp.category === selectedCategoryFilter;
    if (!matchesCategory) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    const payer = getMemberName(exp.paidById).toLowerCase();
    return (exp.title || '').toLowerCase().includes(q) || payer.includes(q);
  });

  const currency = trip?.baseCurrency || '₹';

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-4 py-5 sm:py-8">
      {/* Banner */}
      <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-blue-600 rounded-2xl p-4 sm:p-6 text-white shadow-lg mb-6 sm:mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center space-x-2 text-emerald-100 text-xs sm:text-sm font-semibold uppercase tracking-wider mb-1">
            <Receipt className="w-4 h-4 text-amber-300 flex-shrink-0" />
            <span>Shared Expenses</span>
          </div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight">
            Trip Expenses ({expenses.length})
          </h1>
          <p className="text-emerald-100 text-xs sm:text-sm mt-1">
            Record group spending and split it with whoever was part of each expense.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 w-full md:w-auto">
          {trip?.joinCode && (
            <div className="flex items-center justify-between sm:justify-start space-x-2 bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl px-3 sm:px-4 py-2.5 w-full sm:w-auto">
              <div className="flex items-center space-x-2 min-w-0">
                <Share2 className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 flex-shrink-0" />
                <span className="text-xs font-medium text-emerald-100 hidden sm:inline">Code:</span>
                <strong className="font-mono text-sm sm:text-base text-white truncate bg-white/5 px-2.5 py-0.5 rounded-lg border border-white/10">
                  {trip.joinCode}
                </strong>
              </div>
              <button
                type="button"
                onClick={copyJoinCode}
                className="flex-shrink-0 p-1.5 sm:p-2 bg-white/10 hover:bg-white/20 rounded-lg text-emerald-100 hover:text-white transition-colors"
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
            className="flex items-center justify-center space-x-2 bg-white text-emerald-700 hover:bg-emerald-50 px-4 py-2.5 rounded-xl font-bold shadow-md transition-all text-sm whitespace-nowrap w-full sm:w-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Add Expense</span>
          </button>
        </div>
      </div>

      {/* Search & Category Filters */}
      <div className="space-y-3 mb-6">
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search expenses by title or payer..."
            className="w-full pl-10 pr-9 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center space-x-2 overflow-x-auto pb-2">
          <button
            type="button"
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
              type="button"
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
      </div>

      {/* Expense List */}
      <div className="space-y-4">
        {filteredExpenses.length === 0 ? (
          <div className="text-center py-12 sm:py-16 bg-white rounded-2xl border border-dashed border-gray-300 shadow-sm px-4">
            <Receipt className="w-12 h-12 text-gray-400 mx-auto mb-3 animate-bounce" />
            <h3 className="text-lg font-semibold text-gray-800">
              {expenses.length === 0 ? 'No expenses recorded yet' : 'No matching expenses'}
            </h3>
            <p className="text-gray-500 text-sm mt-1">
              {expenses.length === 0
                ? 'Record hotel bookings, group meals, fuel, or activities.'
                : 'Try adjusting your search or category filter.'}
            </p>
            {expenses.length === 0 && (
              <button
                type="button"
                onClick={openAddModal}
                className="mt-4 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-medium shadow-sm transition-colors"
              >
                Add First Expense
              </button>
            )}
          </div>
        ) : (
          filteredExpenses.map((exp) => {
            const catObj = getCategoryObj(exp.category);
            const payerName = getMemberName(exp.paidById);
            const addedByName = getAddedByName(exp);
            const computedSplits = calculateSplits(exp.totalAmount, exp.participantIds || [], exp.splitType, exp.exactAmounts);
            const canEdit = canModifyExpense(exp);

            return (
              <div key={exp.id} className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 shadow-sm hover:shadow-md transition-shadow">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-3">
                  <div className="flex items-start sm:items-center space-x-3 min-w-0 w-full sm:w-auto">
                    <span className="text-2xl sm:text-3xl p-2 bg-gray-50 rounded-2xl border border-gray-100 flex-shrink-0">{catObj.icon}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center flex-wrap gap-1.5 sm:gap-2">
                        <h3 className="text-base sm:text-lg font-bold text-gray-900 break-words">{exp.title}</h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs text-gray-500 mt-1.5">
                        <span className="flex items-center space-x-1 mr-1">
                          <Calendar className="w-3.5 h-3.5 text-gray-400" />
                          <span>{new Date(exp.dateTimestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                        </span>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-gray-100 text-gray-600 border border-gray-200">
                          Paid by: <strong className="text-gray-900 font-semibold ml-1">{payerName}</strong>
                        </span>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-100">
                          Added by: <strong className="text-indigo-900 font-semibold ml-1">{addedByName}</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end space-x-4 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100">
                    <div className="text-left sm:text-right">
                      <div className="text-lg sm:text-xl font-extrabold text-gray-900">
                        {formatCurrencyAmount(exp.totalAmount, currency)}
                      </div>
                      <div className="text-xs text-gray-500 capitalize">
                        {exp.splitType} Split ({exp.participantIds?.length || 0} people)
                      </div>
                    </div>

                    {canEdit && (
                      <div className="flex items-center space-x-1 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditModal(exp)}
                          className="p-2 text-gray-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                          title="Edit Expense"
                          aria-label={`Edit ${exp.title}`}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteExpense(exp.id)}
                          className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Delete Expense"
                          aria-label={`Delete ${exp.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Split Participants Breakdown */}
                <div className="bg-gray-50 rounded-xl p-3 border border-gray-100 mt-3 text-xs flex flex-wrap gap-2 items-center">
                  <span className="font-semibold text-gray-600 mr-1">Split breakdown:</span>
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
                        <span className="truncate max-w-[220px] sm:max-w-none">{name}:</span>
                        <strong className="text-gray-900">{formatCurrencyAmount(share, currency)}</strong>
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-3 sm:p-4"
          onClick={handleCloseModal}
          role="dialog"
          aria-modal="true"
          aria-label={editingExpense ? 'Edit Expense' : 'Add New Shared Expense'}
        >
          <div
            ref={expenseModalRef}
            tabIndex={-1}
            className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-4 sm:p-6 max-h-[90vh] overflow-y-auto relative focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleCloseModal}
              aria-label="Close modal"
              className="absolute top-3.5 right-3.5 text-gray-400 hover:text-gray-600 p-1.5 rounded-lg disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-4 pr-8">
              {editingExpense ? 'Edit Expense' : 'Add New Shared Expense'}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="expense-title-input" className="block text-xs font-semibold text-gray-700 uppercase mb-1">Expense Title</label>
                <input
                  id="expense-title-input"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Hotel Booking, Dinner, Fuel, Scooter Rental"
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label htmlFor="expense-amount-input" className="block text-xs font-semibold text-gray-700 uppercase mb-1">Amount ({currency})</label>
                  <input
                    id="expense-amount-input"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={totalAmount}
                    onChange={(e) => setTotalAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none text-base font-bold"
                  />
                </div>

                <div>
                  <label htmlFor="expense-category-select" className="block text-xs font-semibold text-gray-700 uppercase mb-1">Category</label>
                  <select
                    id="expense-category-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none text-sm bg-white"
                  >
                    {CATEGORIES.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.icon} {cat.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label htmlFor="expense-date-input" className="block text-xs font-semibold text-gray-700 uppercase mb-1">Date & Time</label>
                  <input
                    id="expense-date-input"
                    type="datetime-local"
                    required
                    value={dateTimestamp}
                    onChange={(e) => handleDateChange(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="expense-paid-by-select" className="block text-xs font-semibold text-gray-700 uppercase mb-1">Paid By (One Person)</label>
                  <select
                    id="expense-paid-by-select"
                    value={paidById}
                    onChange={(e) => setPaidById(e.target.value)}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none text-sm bg-white font-semibold text-gray-800"
                  >
                    {members.map(m => (
                      <option key={m.id} value={m.id}>{formatMemberDisplayName(m, duplicateNames, currentUser?.uid)}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Split Type */}
              <div className="flex items-center justify-between bg-gray-50 p-3 rounded-xl border border-gray-200">
                <label htmlFor="expense-split-type-select" className="text-xs font-semibold text-gray-700 uppercase">Split Type:</label>
                <select
                  id="expense-split-type-select"
                  value={splitType}
                  onChange={(e) => setSplitType(e.target.value)}
                  className="px-2.5 py-1.5 border border-gray-300 rounded-lg text-xs font-semibold bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  <option value="equal">Equal Split</option>
                  <option value="exact">Exact Amounts</option>
                </select>
              </div>

              {/* Participant Selection */}
              <div>
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1 mb-2">
                  <label className="block text-xs font-semibold text-gray-700 uppercase">
                    Split Among Members ({selectedParticipantIds.length} selected)
                  </label>
                  {splitType === 'exact' ? (
                    <span className={`text-xs font-bold ${Math.abs(exactRemaining) <= 0.01 ? 'text-emerald-600' : 'text-amber-600'}`}>
                      Remaining: {formatCurrencyAmount(exactRemaining, currency)}
                    </span>
                  ) : (
                    <span className="text-[11px] text-gray-500">
                      Adjust who&apos;s included in this split
                    </span>
                  )}
                </div>

                <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                  {members.map(member => {
                    const isPresent = isMemberPresentAt(member, dateTimestamp, tripBounds);
                    const isSelected = selectedParticipantIds.includes(member.id);

                    return (
                      <div
                        key={member.id}
                        className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 p-3 rounded-xl border transition-all ${
                          isSelected
                            ? 'bg-emerald-50 border-emerald-300'
                            : 'bg-white border-gray-200 hover:bg-gray-50'
                        }`}
                      >
                        <label className="flex items-center space-x-3 min-w-0 flex-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleParticipant(member.id)}
                            className="w-4 h-4 text-emerald-600 rounded focus:ring-2 focus:ring-emerald-500 flex-shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-gray-900 flex items-center gap-1.5 flex-wrap">
                              <span className="truncate max-w-[200px] sm:max-w-none">
                                {formatMemberDisplayName(member, duplicateNames, currentUser?.uid)}
                              </span>
                              {!isPresent ? (
                                <span className="text-[10px] bg-rose-100 text-rose-800 px-1.5 py-0.5 rounded font-medium border border-rose-200 flex-shrink-0">
                                  Inactive
                                </span>
                              ) : (
                                <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-medium flex-shrink-0">
                                  Present
                                </span>
                              )}
                            </div>
                          </div>
                        </label>

                        {splitType === 'exact' && isSelected && (
                          <div className="flex items-center space-x-1.5 flex-shrink-0 ml-7 sm:ml-0">
                            <span className="text-xs text-gray-500">{currency}</span>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              aria-label={`Exact amount for ${member.name}`}
                              value={exactAmounts[member.id] ?? ''}
                              onChange={(e) => handleExactAmountChange(member.id, e.target.value)}
                              placeholder="0.00"
                              className="w-24 px-2 py-1 text-xs border border-gray-300 rounded-lg text-right font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                            />
                            {Math.abs(exactRemaining) > 0.01 && (
                              <button
                                type="button"
                                onClick={() => autoFillRemainingFor(member.id)}
                                title="Fill remaining amount"
                                className="px-1.5 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 rounded text-[10px] font-bold"
                              >
                                Fill
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 sm:gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleCloseModal}
                  className="w-full sm:w-auto px-4 py-2.5 sm:py-2 text-gray-700 hover:bg-gray-100 rounded-xl text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full sm:w-auto px-5 py-2.5 sm:py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold shadow-md transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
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

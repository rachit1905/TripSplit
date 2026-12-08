import React, { useState } from 'react';
import { BarChart3, PieChart, ArrowRight, CheckCircle2, Share2, Download, Sparkles, Copy, Check } from 'lucide-react';
import { ResponsiveContainer, PieChart as RePieChart, Pie, Cell, Tooltip, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import confetti from 'canvas-confetti';
import { computeTripSummary, calculateSplits, getTransactionKey } from '../utils/settlement';
import { formatCurrencyAmount } from '../utils/date';
import { copyToClipboard } from '../utils/clipboard';

const CATEGORY_COLORS = {
  stay: '#f59e0b',
  food: '#10b981',
  transport: '#3b82f6',
  activities: '#6366f1',
  shopping: '#a855f7',
  other: '#6b7280'
};

const CATEGORY_NAMES = {
  stay: 'Hotel & Stay 🏨',
  food: 'Food & Dining 🍲',
  transport: 'Transport 🚕',
  activities: 'Activities 🎟️',
  shopping: 'Shopping 🛍️',
  other: 'Other 📦'
};

export default function SettlementView({ trip, members, expenses, settlements = {}, currentUser, onToggleSettlement }) {
  const summary = computeTripSummary(members, expenses, currentUser?.uid);
  const [copiedJoinCode, setCopiedJoinCode] = useState(false);
  const currency = trip?.baseCurrency || '₹';
  const currentUserMember = currentUser ? members.find(m => m.uid === currentUser.uid) : null;
  const isCurrentAdmin = Boolean(
    currentUser && (currentUserMember?.role === 'admin' || trip?.creatorUid === currentUser.uid)
  );

  const copyJoinCode = async () => {
    if (!trip?.joinCode) return;
    const ok = await copyToClipboard(trip.joinCode);
    if (ok) {
      setCopiedJoinCode(true);
      setTimeout(() => setCopiedJoinCode(false), 2000);
    }
  };

  const toggleSettleTransaction = async (tx) => {
    const txKey = getTransactionKey(tx);
    const nextSettled = !settlements[txKey];
    if (nextSettled) {
      confetti({
        particleCount: 70,
        spread: 60,
        origin: { y: 0.7 }
      });
    }
    if (onToggleSettlement) {
      await onToggleSettlement(txKey, nextSettled, {
        fromId: tx.fromId,
        fromName: tx.fromName,
        toId: tx.toId,
        toName: tx.toName,
        amount: tx.amount
      });
    }
  };

  const pieData = Object.entries(summary.categoryTotals)
    .filter(([, val]) => val > 0)
    .map(([cat, val]) => ({
      name: CATEGORY_NAMES[cat] || cat,
      value: Number(val.toFixed(2)),
      color: CATEGORY_COLORS[cat] || '#6b7280'
    }));

  const shareWhatsAppSummary = () => {
    let text = `✈️ *${trip?.name || 'TripSplit Summary'}*\n`;
    text += `💰 Total Trip Spend: ${formatCurrencyAmount(summary.totalTripCost, currency)}\n`;
    text += `👤 Per Person Average: ${formatCurrencyAmount(summary.perPersonSpend, currency)}\n\n`;
    text += `🤝 *Minimised Settlement Plan:*\n`;

    if (summary.settlementPlan.length === 0) {
      text += `All balances are settled! 🎉\n`;
    } else {
      summary.settlementPlan.forEach((tx, i) => {
        const isSettled = Boolean(settlements[getTransactionKey(tx)]);
        const fromLabel = tx.fromExportName || tx.fromName;
        const toLabel = tx.toExportName || tx.toName;
        text += `${i + 1}. *${fromLabel}* ➔ pays *${toLabel}*: ${formatCurrencyAmount(tx.amount, currency)}${isSettled ? ' ✅' : ''}\n`;
      });
    }

    text += `\nCreated with TripSplit 🚀`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const exportCsvSummary = () => {
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const memberNameById = new Map(summary.memberSummaries.map(m => [m.id, m.exportName || m.name]));

    const sortedExpenses = [...expenses].sort(
      (a, b) => new Date(a.dateTimestamp || 0).getTime() - new Date(b.dateTimestamp || 0).getTime()
    );

    const rows = [
      ['TRIP SUMMARY'],
      ['Trip Name', 'Route', 'Start Date', 'End Date', 'Currency', 'Total Trip Cost', 'Per Person Avg'],
      [
        trip?.name || 'Trip',
        `${trip?.origin || ''} -> ${trip?.destination || ''}`,
        trip?.startDate || '',
        trip?.endDate || '',
        currency,
        summary.totalTripCost,
        summary.perPersonSpend
      ],
      [],
      ['DETAILED EXPENSES'],
      ['Date & Time', 'Title', 'Category', 'Paid By', 'Total Amount', 'Currency', 'Split Type', 'Split Breakdown'],
      ...sortedExpenses.map((exp) => {
        const splits = calculateSplits(
          exp.totalAmount,
          exp.participantIds || [],
          exp.splitType,
          exp.exactAmounts
        );
        const breakdown = Object.entries(splits)
          .map(([memId, share]) => `${memberNameById.get(memId) || 'Unknown'}: ${currency}${share}`)
          .join('; ');
        const formattedDate = exp.dateTimestamp
          ? new Date(exp.dateTimestamp).toLocaleString()
          : '';
        return [
          formattedDate,
          exp.title || '',
          exp.category || 'other',
          memberNameById.get(exp.paidById) || 'Unknown',
          exp.totalAmount ?? 0,
          currency,
          exp.splitType || 'equal',
          breakdown
        ];
      }),
      [],
      ['MEMBER BALANCES'],
      ['Member', 'Total Paid Out', 'Total Consumed', 'Net Balance', 'Currency'],
      ...summary.memberSummaries.map(m => [
        m.exportName || m.name,
        m.totalPaid,
        m.totalConsumed,
        m.netBalance,
        currency
      ]),
      [],
      ['SETTLEMENT TRANSFERS'],
      ['From', 'To', 'Amount', 'Currency', 'Status'],
      ...summary.settlementPlan.map(tx => [
        tx.fromExportName || tx.fromName,
        tx.toExportName || tx.toName,
        tx.amount,
        currency,
        settlements[getTransactionKey(tx)] ? 'Settled' : 'Pending'
      ])
    ];

    const csvContent = rows.map(r => r.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const slug = (trip?.name || 'tripsplit').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    link.href = url;
    link.download = `${slug}-settlement.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-4 py-5 sm:py-8">
      {/* Banner */}
      <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 rounded-2xl p-4 sm:p-6 text-white shadow-lg mb-6 sm:mb-8 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center space-x-2 text-emerald-100 text-xs sm:text-sm font-semibold uppercase tracking-wider mb-1">
            <BarChart3 className="w-4 h-4 text-amber-300 flex-shrink-0" />
            <span>End-of-Trip Analytics & Minimised Debt Settlement</span>
          </div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight">
            Balances & Settlement Plan
          </h1>
          <p className="text-emerald-100 text-xs sm:text-sm mt-1">
            Automatic debt simplification greedy algorithm yields minimal transactions.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 w-full lg:w-auto">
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

          <div className="grid grid-cols-2 sm:flex gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={exportCsvSummary}
              className="flex items-center justify-center space-x-1.5 bg-white/15 hover:bg-white/25 text-white px-3.5 py-2.5 rounded-xl font-bold shadow-md transition-all text-xs sm:text-sm whitespace-nowrap border border-white/25"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={shareWhatsAppSummary}
              className="flex items-center justify-center space-x-1.5 bg-emerald-500 hover:bg-emerald-400 text-white px-3.5 py-2.5 rounded-xl font-bold shadow-md transition-all text-xs sm:text-sm whitespace-nowrap border border-emerald-400"
            >
              <Share2 className="w-4 h-4" />
              <span>WhatsApp</span>
            </button>
          </div>
        </div>
      </div>

      {/* Top Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-6 mb-6 sm:mb-8">
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-200 shadow-sm">
          <div className="text-[11px] sm:text-xs font-semibold text-gray-500 uppercase">Total Trip Cost</div>
          <div className="text-2xl lg:text-3xl font-black text-gray-900 mt-1">
            {formatCurrencyAmount(summary.totalTripCost, currency)}
          </div>
          <div className="text-xs text-emerald-600 font-semibold mt-1">across {expenses.length} expenses</div>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-200 shadow-sm">
          <div className="text-[11px] sm:text-xs font-semibold text-gray-500 uppercase">Per Person Avg</div>
          <div className="text-2xl lg:text-3xl font-black text-gray-900 mt-1">
            {formatCurrencyAmount(summary.perPersonSpend, currency)}
          </div>
          <div className="text-xs text-gray-500 font-semibold mt-1">among {members.length} members</div>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-200 shadow-sm">
          <div className="text-[11px] sm:text-xs font-semibold text-gray-500 uppercase">Settlement Transactions</div>
          <div className="text-2xl lg:text-3xl font-black text-indigo-600 mt-1">
            {summary.settlementPlan.length} {summary.settlementPlan.length === 1 ? 'Payment' : 'Payments'}
          </div>
          <div className="text-xs text-indigo-500 font-semibold mt-1">Minimised from circular debts</div>
        </div>
      </div>

      {/* Section 1: Minimised Settlement Plan */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-6 shadow-sm mb-6 sm:mb-8">
        <div className="mb-4">
          <h2 className="text-lg sm:text-xl font-bold text-gray-900 flex items-center space-x-2">
            <Sparkles className="w-5 h-5 text-amber-500 flex-shrink-0" />
            <span>Smart Settlement Plan</span>
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Each member pays directly to settle all balances in the fewest possible transfers.
          </p>
        </div>

        {summary.settlementPlan.length === 0 ? (
          <div className="text-center py-8 bg-emerald-50 rounded-xl border border-emerald-200">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
            <h4 className="text-base font-bold text-emerald-900">All Balances Settled!</h4>
            <p className="text-xs text-emerald-700">No pending debts among group members.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {summary.settlementPlan.map((tx) => {
              const txKey = getTransactionKey(tx);
              const isSettled = Boolean(settlements[txKey]);

              return (
                <div
                  key={txKey}
                  className={`flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 p-3.5 sm:p-4 rounded-xl border transition-all ${
                    isSettled ? 'bg-emerald-50 border-emerald-300 opacity-85' : 'bg-gray-50 border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center flex-wrap gap-2 text-sm sm:text-base">
                    <span className="font-bold text-gray-900">{tx.fromName}</span>
                    <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 text-gray-400 flex-shrink-0" />
                    <span className="font-bold text-gray-900">{tx.toName}</span>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end space-x-4 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-200/70">
                    <span className="text-lg sm:text-xl font-extrabold text-emerald-700">
                      {formatCurrencyAmount(tx.amount, currency)}
                    </span>

                    {isCurrentAdmin ? (
                      <button
                        type="button"
                        onClick={() => toggleSettleTransaction(tx)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1 ${
                          isSettled
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-100'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isSettled ? 'Settled ✔' : 'Mark Settled'}</span>
                      </button>
                    ) : (
                      <span
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1 ${
                          isSettled
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                            : 'bg-gray-100 text-gray-600 border border-gray-200'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isSettled ? 'Settled ✔' : 'Pending'}</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 2: Member Net Balances & Consumption Ledger */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-6 shadow-sm mb-6 sm:mb-8">
        <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-1">Who Paid vs Who Consumed</h2>
        <p className="text-xs text-gray-500 mb-4">Detailed ledger breakdown per member.</p>

        {/* Mobile Cards View */}
        <div className="space-y-3 sm:hidden">
          {summary.memberSummaries.map((m) => {
            const isOwed = m.netBalance > 0;
            const owes = m.netBalance < 0;
            const dotColor = /^#[0-9a-fA-F]{3,8}$/.test(m.avatarColor) ? m.avatarColor : '#3b82f6';

            return (
              <div key={m.id} className="p-3.5 rounded-xl border border-gray-200 bg-gray-50/70 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center space-x-2 min-w-0">
                    <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: dotColor }}></span>
                    <div className="min-w-0">
                      <span className="font-bold text-gray-900 text-sm block truncate">
                        {m.isCurrentUser && m.isDuplicateName ? m.displayName : m.name}
                      </span>
                      {m.isDuplicateName && !m.isCurrentUser && m.email && (
                        <span className="text-[11px] text-gray-500 block truncate">{m.email}</span>
                      )}
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold flex-shrink-0 ${
                    isOwed ? 'bg-emerald-100 text-emerald-800' : owes ? 'bg-rose-100 text-rose-800' : 'bg-gray-200 text-gray-700'
                  }`}>
                    {isOwed
                      ? `+${formatCurrencyAmount(m.netBalance, currency)} Owed`
                      : owes
                        ? `-${formatCurrencyAmount(Math.abs(m.netBalance), currency)} Owes`
                        : 'Settled'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-gray-200/70">
                  <div>
                    <span className="text-gray-500 block">Paid Out</span>
                    <strong className="text-emerald-600">{formatCurrencyAmount(m.totalPaid, currency)}</strong>
                  </div>
                  <div>
                    <span className="text-gray-500 block">Consumed</span>
                    <strong className="text-indigo-600">{formatCurrencyAmount(m.totalConsumed, currency)}</strong>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop Table View */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase bg-gray-50">
                <th className="py-3 px-4">Member</th>
                <th className="py-3 px-4">Total Paid Out</th>
                <th className="py-3 px-4">Total Consumed</th>
                <th className="py-3 px-4">Net Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {summary.memberSummaries.map((m) => {
                const isOwed = m.netBalance > 0;
                const owes = m.netBalance < 0;
                const dotColor = /^#[0-9a-fA-F]{3,8}$/.test(m.avatarColor) ? m.avatarColor : '#3b82f6';

                return (
                  <tr key={m.id} className="hover:bg-gray-50">
                    <td className="py-3 px-4 font-bold text-gray-900 flex items-center space-x-2">
                      <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: dotColor }}></span>
                      <span>{m.displayName || m.name}</span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-emerald-600">
                      {formatCurrencyAmount(m.totalPaid, currency)}
                    </td>
                    <td className="py-3 px-4 font-semibold text-indigo-600">
                      {formatCurrencyAmount(m.totalConsumed, currency)}
                    </td>
                    <td className="py-3 px-4 font-bold">
                      <span className={`px-2.5 py-1 rounded-full text-xs ${
                        isOwed ? 'bg-emerald-100 text-emerald-800' : owes ? 'bg-rose-100 text-rose-800' : 'bg-gray-100 text-gray-700'
                      }`}>
                        {isOwed
                          ? `+${formatCurrencyAmount(m.netBalance, currency)} (Is Owed)`
                          : owes
                            ? `-${formatCurrencyAmount(Math.abs(m.netBalance), currency)} (Owes)`
                            : 'Settled'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 3: Visual Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-8">
        <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-6 shadow-sm">
          <h3 className="text-base sm:text-lg font-bold text-gray-900 mb-2 flex items-center space-x-2">
            <PieChart className="w-4 h-4 sm:w-5 sm:h-5 text-purple-600" />
            <span>Category-wise Breakdown</span>
          </h3>

          {pieData.length === 0 ? (
            <div className="text-center py-8 sm:py-12 text-gray-400 text-sm">No expenses recorded</div>
          ) : (
            <div className="h-56 sm:h-64">
              <ResponsiveContainer width="100%" height="100%">
                <RePieChart>
                  <Pie
                    key={`pie-${pieData.length}`}
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={40}
                    outerRadius={70}
                    minAngle={pieData.length > 1 ? 8 : 0}
                    paddingAngle={0}
                    stroke="none"
                    isAnimationActive={pieData.length > 1}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => formatCurrencyAmount(val, currency)} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </RePieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-6 shadow-sm">
          <h3 className="text-base sm:text-lg font-bold text-gray-900 mb-2 flex items-center space-x-2">
            <BarChart3 className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600" />
            <span>Day-wise Spending Trend</span>
          </h3>

          {summary.dayWiseSpend.length === 0 ? (
            <div className="text-center py-8 sm:py-12 text-gray-400 text-sm">No expenses recorded</div>
          ) : (
            <div className="h-56 sm:h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.dayWiseSpend}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} width={42} />
                  <Tooltip formatter={(val) => formatCurrencyAmount(val, currency)} />
                  <Bar dataKey="amount" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

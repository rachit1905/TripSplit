import React, { useState } from 'react';
import { BarChart3, PieChart, ArrowRight, CheckCircle2, Share2, Download, Sparkles, DollarSign, Wallet, RefreshCw, Copy, Check } from 'lucide-react';
import { ResponsiveContainer, PieChart as RePieChart, Pie, Cell, Tooltip, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import confetti from 'canvas-confetti';
import { computeTripSummary } from '../utils/settlement';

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

export default function SettlementView({ trip, members, expenses }) {
  const summary = computeTripSummary(members, expenses);
  const [settledTxIds, setSettledTxIds] = useState([]);
  const [copiedJoinCode, setCopiedJoinCode] = useState(false);

  const copyJoinCode = () => {
    if (!trip?.joinCode) return;
    navigator.clipboard.writeText(trip.joinCode);
    setCopiedJoinCode(true);
    setTimeout(() => setCopiedJoinCode(false), 2000);
  };

  const toggleSettleTransaction = (index) => {
    if (settledTxIds.includes(index)) {
      setSettledTxIds(settledTxIds.filter(i => i !== index));
    } else {
      setSettledTxIds([...settledTxIds, index]);
      // Trigger festive confetti burst!
      confetti({
        particleCount: 70,
        spread: 60,
        origin: { y: 0.7 }
      });
    }
  };

  // Format category data for PieChart
  const pieData = Object.entries(summary.categoryTotals)
    .filter(([_, val]) => val > 0)
    .map(([cat, val]) => ({
      name: CATEGORY_NAMES[cat] || cat,
      value: val,
      color: CATEGORY_COLORS[cat] || '#6b7280'
    }));

  const shareWhatsAppSummary = () => {
    let text = `✈️ *${trip?.name || 'TripSplit Summary'}*\n`;
    text += `💰 Total Trip Spend: ${trip?.baseCurrency || '₹'}${summary.totalTripCost.toLocaleString()}\n`;
    text += `👤 Per Person Average: ${trip?.baseCurrency || '₹'}${Math.round(summary.perPersonSpend).toLocaleString()}\n\n`;
    text += `🤝 *Minimised Settlement Plan:*\n`;
    
    summary.settlementPlan.forEach((tx, i) => {
      text += `${i + 1}. *${tx.fromName}* ➔ pays *${tx.toName}*: ${trip?.baseCurrency || '₹'}${tx.amount.toLocaleString()}\n`;
    });

    text += `\nCreated with TripSplit 🚀`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      
      {/* Banner */}
      <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 rounded-2xl p-4 sm:p-6 text-white shadow-lg mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center space-x-2 text-emerald-100 text-sm font-semibold uppercase tracking-wider mb-1 flex-wrap gap-2">
            <BarChart3 className="w-4 h-4 text-amber-300 flex-shrink-0" />
            <span>End-of-Trip Analytics & Minimised Debt Settlement</span>
          </div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight">
            Balances & Settlement Plan
          </h1>
          <p className="text-emerald-100 text-sm mt-1">
            Automatic debt simplification greedy algorithm yields minimal transactions.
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
            onClick={shareWhatsAppSummary}
            className="flex items-center space-x-2 bg-emerald-500 hover:bg-emerald-400 text-white px-4 py-2.5 rounded-xl font-bold shadow-md transition-all text-sm whitespace-nowrap border border-emerald-400"
          >
            <Share2 className="w-4 h-4" />
            <span className="hidden sm:inline">WhatsApp Summary</span>
          </button>
        </div>
      </div>

      {/* Top Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 mb-8">
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-200 shadow-sm">
          <div className="text-[10px] sm:text-xs font-semibold text-gray-500 uppercase">Total Trip Cost</div>
          <div className="text-xl sm:text-2xl lg:text-3xl font-black text-gray-900 mt-1">
            {trip?.baseCurrency || '₹'}{summary.totalTripCost.toLocaleString()}
          </div>
          <div className="text-[10px] sm:text-xs text-emerald-600 font-semibold mt-1">across {expenses.length} expenses</div>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-200 shadow-sm">
          <div className="text-[10px] sm:text-xs font-semibold text-gray-500 uppercase">Per Person Avg</div>
          <div className="text-xl sm:text-2xl lg:text-3xl font-black text-gray-900 mt-1">
            {trip?.baseCurrency || '₹'}{Math.round(summary.perPersonSpend).toLocaleString()}
          </div>
          <div className="text-[10px] sm:text-xs text-gray-500 font-semibold mt-1">among {members.length} members</div>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-200 shadow-sm">
          <div className="text-[10px] sm:text-xs font-semibold text-gray-500 uppercase">Settlement Transactions</div>
          <div className="text-xl sm:text-2xl lg:text-3xl font-black text-indigo-600 mt-1">
            {summary.settlementPlan.length} {summary.settlementPlan.length === 1 ? 'Payment' : 'Payments'}
          </div>
          <div className="text-[10px] sm:text-xs text-indigo-500 font-semibold mt-1">Minimised from complex circular debts</div>
        </div>
      </div>

      {/* Section 1: Minimised Settlement Plan */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm mb-8">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-xl font-bold text-gray-900 flex items-center space-x-2">
              <Sparkles className="w-5 h-5 text-amber-500" />
              <span>Smart Settlement Plan (Greedy Debt Simplification)</span>
            </h2>
            <p className="text-xs text-gray-500">
              Each member pays directly to settle all balances in the fewest possible transfers.
            </p>
          </div>
        </div>

        {summary.settlementPlan.length === 0 ? (
          <div className="text-center py-8 bg-emerald-50 rounded-xl border border-emerald-200">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
            <h4 className="text-base font-bold text-emerald-900">All Balances Settled!</h4>
            <p className="text-xs text-emerald-700">No pending debts among group members.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {summary.settlementPlan.map((tx, idx) => {
              const isSettled = settledTxIds.includes(idx);

              return (
                <div
                  key={idx}
                  className={`flex flex-col sm:flex-row justify-between items-start sm:items-center p-4 rounded-xl border transition-all ${
                    isSettled ? 'bg-emerald-50 border-emerald-300 opacity-80' : 'bg-gray-50 border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center space-x-3 mb-2 sm:mb-0">
                    <span className="font-bold text-gray-900 text-base">{tx.fromName}</span>
                    <ArrowRight className="w-5 h-5 text-gray-400" />
                    <span className="font-bold text-gray-900 text-base">{tx.toName}</span>
                  </div>

                  <div className="flex items-center space-x-4 w-full sm:w-auto justify-between sm:justify-end">
                    <span className="text-xl font-extrabold text-emerald-700">
                      {trip?.baseCurrency || '₹'}{tx.amount.toLocaleString()}
                    </span>

                    <button
                      onClick={() => toggleSettleTransaction(idx)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1 ${
                        isSettled
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-100'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{isSettled ? 'Settled ✔' : 'Mark Settled'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 2: Member Net Balances & Consumption Ledger */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm mb-8">
        <h2 className="text-xl font-bold text-gray-900 mb-1">Who Paid vs Who Consumed</h2>
        <p className="text-xs text-gray-500 mb-4">Detailed ledger breakdown per member.</p>

        <div className="overflow-x-auto">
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

                return (
                  <tr key={m.id} className="hover:bg-gray-50">
                    <td className="py-3 px-4 font-bold text-gray-900 flex items-center space-x-2">
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: m.avatarColor }}></span>
                      <span>{m.name}</span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-emerald-600">
                      {trip?.baseCurrency || '₹'}{m.totalPaid.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-semibold text-indigo-600">
                      {trip?.baseCurrency || '₹'}{Math.round(m.totalConsumed).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-bold">
                      <span className={`px-2.5 py-1 rounded-full text-xs ${
                        isOwed ? 'bg-emerald-100 text-emerald-800' : owes ? 'bg-rose-100 text-rose-800' : 'bg-gray-100 text-gray-700'
                      }`}>
                        {isOwed ? `+${trip?.baseCurrency || '₹'}${m.netBalance.toLocaleString()} (Is Owed)` : owes ? `-${trip?.baseCurrency || '₹'}${Math.abs(m.netBalance).toLocaleString()} (Owes)` : 'Settled'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 3: Visual Charts (Category Breakdown & Day-Wise Trend) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
        
        {/* Category Donut Chart */}
        <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-6 shadow-sm">
          <h3 className="text-base sm:text-lg font-bold text-gray-900 mb-2 flex items-center space-x-2">
            <PieChart className="w-4 h-4 sm:w-5 sm:h-5 text-purple-600" />
            <span>Category-wise Breakdown</span>
          </h3>
          
          {pieData.length === 0 ? (
            <div className="text-center py-8 sm:py-12 text-gray-400 text-sm">No expenses recorded</div>
          ) : (
            <div className="h-48 sm:h-64">
              <ResponsiveContainer width="100%" height="100%">
                <RePieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={40}
                    outerRadius={70}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => `${trip?.baseCurrency || '₹'}${val.toLocaleString()}`} />
                  <Legend />
                </RePieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Day-Wise Spending Trend */}
        <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-6 shadow-sm">
          <h3 className="text-base sm:text-lg font-bold text-gray-900 mb-2 flex items-center space-x-2">
            <BarChart3 className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600" />
            <span>Day-wise Spending Trend</span>
          </h3>

          {summary.dayWiseSpend.length === 0 ? (
            <div className="text-center py-8 sm:py-12 text-gray-400 text-sm">No expenses recorded</div>
          ) : (
            <div className="h-48 sm:h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.dayWiseSpend}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(val) => `${trip?.baseCurrency || '₹'}${val.toLocaleString()}`} />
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

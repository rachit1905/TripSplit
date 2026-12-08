import { toLocalDateKey } from './date.js';
import { buildMemberDisplayNameMap } from './presence.js';

/**
 * Calculates exact share breakdown with cent/paise rounding preservation.
 * @param {number} totalAmount 
 * @param {string[]} participantIds 
 * @returns {Object} map of memberId -> exact share amount
 */
export function calculateSplits(totalAmount, participantIds, splitType = 'equal', exactAmounts = {}) {
  const result = {};
  const count = participantIds.length;
  if (count === 0 || totalAmount <= 0) return result;

  if (splitType === 'exact') {
    participantIds.forEach((id) => {
      result[id] = Number((Number(exactAmounts?.[id]) || 0).toFixed(2));
    });
    return result;
  }

  // Equal split with precise rounding
  const totalCents = Math.round(totalAmount * 100);
  const baseShareCents = Math.floor(totalCents / count);
  let remainderCents = totalCents - (baseShareCents * count);

  participantIds.forEach((id, index) => {
    let shareCents = baseShareCents;
    if (index < remainderCents) {
      shareCents += 1; // distribute 1 paisa/cent to first few participants
    }
    result[id] = Number((shareCents / 100).toFixed(2));
  });

  return result;
}

/**
 * Computes net balances, category breakdown, day-wise trends, and simplified settlements.
 * @param {Array} members 
 * @param {Array} expenses 
 * @returns {Object} summary object
 */
export function computeTripSummary(members, expenses, currentUid = null) {
  const { duplicateNames, map: memberDisplayMap } = buildMemberDisplayNameMap(members, currentUid);
  const { map: exportDisplayMap } = buildMemberDisplayNameMap(members, null);
  const memberMap = {};
  members.forEach(m => {
    const displayName = memberDisplayMap.get(m.id) || m.name;
    const exportName = exportDisplayMap.get(m.id) || m.name;
    const isDuplicateName = Boolean(m?.name && duplicateNames.has(m.name.trim().toLowerCase()));
    const isCurrentUser = Boolean(currentUid && m?.uid === currentUid);
    memberMap[m.id] = {
      id: m.id,
      name: m.name,
      email: m.email || '',
      displayName,
      exportName,
      isDuplicateName,
      isCurrentUser,
      avatarColor: m.avatarColor || '#3b82f6',
      totalPaid: 0,
      totalConsumed: 0,
      netBalance: 0, // Paid - Consumed (+ means is owed, - means owes)
      categorySpend: { stay: 0, food: 0, transport: 0, activities: 0, shopping: 0, other: 0 }
    };
  });

  let totalTripCost = 0;
  const categoryTotals = { stay: 0, food: 0, transport: 0, activities: 0, shopping: 0, other: 0 };
  const dayWiseSpend = {};

  expenses.forEach(exp => {
    const amount = Number(exp.totalAmount) || 0;
    totalTripCost += amount;

    const cat = exp.category || 'other';
    if (categoryTotals[cat] !== undefined) {
      categoryTotals[cat] += amount;
    } else {
      categoryTotals.other += amount;
    }

    // Day-wise grouping in local date (YYYY-MM-DD)
    const dateStr = exp.dateTimestamp ? toLocalDateKey(exp.dateTimestamp) : toLocalDateKey(new Date());
    dayWiseSpend[dateStr] = Number(((dayWiseSpend[dateStr] || 0) + amount).toFixed(2));

    // Who paid
    if (memberMap[exp.paidById]) {
      memberMap[exp.paidById].totalPaid += amount;
    }

    // Who consumed (split)
    const participants = exp.participantIds || [];
    const splits = calculateSplits(amount, participants, exp.splitType, exp.exactAmounts);

    Object.entries(splits).forEach(([memberId, share]) => {
      if (memberMap[memberId]) {
        memberMap[memberId].totalConsumed += share;
        memberMap[memberId].categorySpend[cat] = (memberMap[memberId].categorySpend[cat] || 0) + share;
      }
    });
  });

  // Calculate Net Balances
  Object.values(memberMap).forEach(m => {
    m.totalPaid = Number(m.totalPaid.toFixed(2));
    m.totalConsumed = Number(m.totalConsumed.toFixed(2));
    m.netBalance = Number((m.totalPaid - m.totalConsumed).toFixed(2));
  });

  // Generate Debt Simplification Settlement Plan
  const debtors = []; // negative net balance (owes money)
  const creditors = []; // positive net balance (is owed money)

  Object.values(memberMap).forEach(m => {
    const net = Math.round(m.netBalance * 100);
    if (net < 0) {
      debtors.push({ id: m.id, name: m.displayName || m.name, exportName: m.exportName || m.name, amount: -net });
    } else if (net > 0) {
      creditors.push({ id: m.id, name: m.displayName || m.name, exportName: m.exportName || m.name, amount: net });
    }
  });

  // Sort by amount descending for greedy matching
  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const transactions = [];
  let dIdx = 0;
  let cIdx = 0;

  while (dIdx < debtors.length && cIdx < creditors.length) {
    const debtor = debtors[dIdx];
    const creditor = creditors[cIdx];

    const settleAmount = Math.min(debtor.amount, creditor.amount);

    if (settleAmount > 0) {
      transactions.push({
        fromId: debtor.id,
        fromName: debtor.name,
        fromExportName: debtor.exportName,
        toId: creditor.id,
        toName: creditor.name,
        toExportName: creditor.exportName,
        amount: Number((settleAmount / 100).toFixed(2))
      });
    }

    debtor.amount -= settleAmount;
    creditor.amount -= settleAmount;

    if (debtor.amount === 0) dIdx++;
    if (creditor.amount === 0) cIdx++;
  }

  const perPersonSpend = members.length > 0 ? totalTripCost / members.length : 0;

  return {
    totalTripCost: Number(totalTripCost.toFixed(2)),
    perPersonSpend: Number(perPersonSpend.toFixed(2)),
    categoryTotals,
    dayWiseSpend: Object.entries(dayWiseSpend).sort((a, b) => a[0].localeCompare(b[0])).map(([date, amount]) => ({ date, amount })),
    memberSummaries: Object.values(memberMap),
    settlementPlan: transactions
  };
}

/**
 * Generates a deterministic Firestore-safe key for a settlement transfer.
 */
export function getTransactionKey(tx) {
  const safeFrom = String(tx.fromId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const safeTo = String(tx.toId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const cents = Math.round((Number(tx.amount) || 0) * 100);
  return `${safeFrom}__${safeTo}__${cents}`;
}

/**
 * Returns true if every pending settlement transaction in the trip has been marked settled.
 */
export function areAllSettlementsDone(members, expenses, settlements = {}) {
  const { settlementPlan } = computeTripSummary(members || [], expenses || []);
  if (settlementPlan.length === 0) return true;
  return settlementPlan.every((tx) => Boolean(settlements?.[getTransactionKey(tx)]));
}

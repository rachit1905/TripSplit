/**
 * Checks if a member was present at a given expense date/time based on their multi-interval presence.
 * @param {Object} member - Member object with intervals array
 * @param {string|Date} expenseDate - Date string or timestamp of the expense
 * @returns {boolean}
 */
export function isMemberPresentAt(member, expenseDate) {
  if (!member || !member.intervals || member.intervals.length === 0) return true; // Default fallback
  const targetTime = new Date(expenseDate).getTime();
  
  return member.intervals.some(interval => {
    if (!interval.joinedAt) return true;
    const joinedTime = new Date(interval.joinedAt).getTime();
    const leftTime = interval.leftAt ? new Date(interval.leftAt).getTime() : Infinity;
    return targetTime >= joinedTime && targetTime <= leftTime;
  });
}

/**
 * Get active status summary for a member at current time or given time
 */
export function getMemberActiveStatus(member, targetDate = new Date()) {
  return isMemberPresentAt(member, targetDate);
}

/**
 * Extracts a member's single entry (`joinedAt`) and exit (`leftAt`) timestamps,
 * supporting legacy `intervals` arrays as a read fallback.
 * @param {Object} member
 * @returns {{ joinedAt: string|null, leftAt: string|null }}
 */
export function getMemberEntryExit(member) {
  if (!member) return { joinedAt: null, leftAt: null };

  if (member.joinedAt !== undefined || member.leftAt !== undefined) {
    return {
      joinedAt: member.joinedAt || null,
      leftAt: member.leftAt || null
    };
  }

  if (Array.isArray(member.intervals) && member.intervals.length > 0) {
    const first = member.intervals[0];
    const last = member.intervals[member.intervals.length - 1];
    return {
      joinedAt: first?.joinedAt || null,
      leftAt: last?.leftAt || null
    };
  }

  return { joinedAt: null, leftAt: null };
}

/**
 * Computes the trip's start (first stop arrival) and end (last stop arrival) bounds in ms and ISO.
 * Falls back to trip.startDate / trip.endDate if stops are not present.
 */
export function getTripTimeBounds(stops = [], trip = null) {
  const ordered = Array.isArray(stops)
    ? [...stops].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    : [];

  let minEntryMs = null;
  let maxExitMs = null;

  if (ordered.length > 0) {
    const firstArr = ordered[0]?.arrivalTime ? new Date(ordered[0].arrivalTime).getTime() : NaN;
    const lastArr = ordered[ordered.length - 1]?.arrivalTime
      ? new Date(ordered[ordered.length - 1].arrivalTime).getTime()
      : NaN;

    if (!Number.isNaN(firstArr)) minEntryMs = firstArr;
    if (!Number.isNaN(lastArr)) maxExitMs = lastArr;
  }

  if (minEntryMs === null && trip?.startDate) {
    const fallbackStart = new Date(`${trip.startDate}T00:00`).getTime();
    if (!Number.isNaN(fallbackStart)) minEntryMs = fallbackStart;
  }
  if (maxExitMs === null && trip?.endDate) {
    const fallbackEnd = new Date(`${trip.endDate}T23:59`).getTime();
    if (!Number.isNaN(fallbackEnd)) maxExitMs = fallbackEnd;
  }

  if (minEntryMs !== null && maxExitMs !== null && maxExitMs < minEntryMs) {
    maxExitMs = minEntryMs;
  }

  return {
    minEntryMs,
    maxExitMs,
    minEntryIso: minEntryMs !== null ? new Date(minEntryMs).toISOString() : null,
    maxExitIso: maxExitMs !== null ? new Date(maxExitMs).toISOString() : null
  };
}

/**
 * Returns true if the current time is at or past the trip's end time.
 */
export function hasTripEnded(stops = [], trip = null, nowMs = Date.now()) {
  const { maxExitMs } = getTripTimeBounds(stops, trip);
  if (maxExitMs === null) return true;
  return nowMs >= maxExitMs;
}

/**
 * Clamps a timestamp (ms) into [minEntryMs, maxExitMs] when those bounds exist.
 */
export function clampTimestampToBounds(timeMs, bounds) {
  if (timeMs === null || Number.isNaN(timeMs)) return bounds?.minEntryMs ?? null;
  let clamped = timeMs;
  if (bounds?.minEntryMs !== null && bounds?.minEntryMs !== undefined) {
    clamped = Math.max(clamped, bounds.minEntryMs);
  }
  if (bounds?.maxExitMs !== null && bounds?.maxExitMs !== undefined) {
    clamped = Math.min(clamped, bounds.maxExitMs);
  }
  return clamped;
}

/**
 * Clamps a member's stored joinedAt and leftAt timestamps against the trip's time bounds.
 */
export function clampMemberDatesToBounds(member, bounds) {
  const { joinedAt, leftAt } = getMemberEntryExit(member);
  let nextJoinedAt = joinedAt;
  let nextLeftAt = leftAt;

  if (joinedAt) {
    const joinedMs = new Date(joinedAt).getTime();
    if (!Number.isNaN(joinedMs)) {
      const clampedJoinedMs = clampTimestampToBounds(joinedMs, bounds);
      if (clampedJoinedMs !== null && clampedJoinedMs !== joinedMs) {
        nextJoinedAt = new Date(clampedJoinedMs).toISOString();
      }
    }
  } else if (bounds?.minEntryIso) {
    nextJoinedAt = bounds.minEntryIso;
  }

  if (leftAt) {
    const leftMs = new Date(leftAt).getTime();
    if (!Number.isNaN(leftMs)) {
      let clampedLeftMs = clampTimestampToBounds(leftMs, bounds);
      const effectiveJoinedMs = nextJoinedAt ? new Date(nextJoinedAt).getTime() : null;
      if (effectiveJoinedMs !== null && !Number.isNaN(effectiveJoinedMs) && clampedLeftMs < effectiveJoinedMs) {
        clampedLeftMs = effectiveJoinedMs;
      }
      if (clampedLeftMs !== null && clampedLeftMs !== leftMs) {
        nextLeftAt = new Date(clampedLeftMs).toISOString();
      }
    }
  }

  const changed = nextJoinedAt !== (member?.joinedAt || null) || nextLeftAt !== (member?.leftAt || null);
  return { joinedAt: nextJoinedAt, leftAt: nextLeftAt, changed };
}

/**
 * Checks if a member was present at a given expense date/time based on their entry/exit times and trip bounds.
 * @param {Object} member - Member object with joinedAt and optional leftAt
 * @param {string|Date} expenseDate - Date string or timestamp of the expense
 * @param {Object|null} tripBounds - Optional { minEntryMs, maxExitMs } from getTripTimeBounds
 * @returns {boolean}
 */
export function isMemberPresentAt(member, expenseDate, tripBounds = null) {
  if (!member) return true;
  const { joinedAt, leftAt } = getMemberEntryExit(member);
  const targetTime = new Date(expenseDate).getTime();
  if (Number.isNaN(targetTime)) return true;

  let joinedTime = joinedAt ? new Date(joinedAt).getTime() : -Infinity;
  let leftTime = leftAt ? new Date(leftAt).getTime() : Infinity;

  if (tripBounds?.minEntryMs !== null && tripBounds?.minEntryMs !== undefined) {
    joinedTime = Math.max(joinedTime, tripBounds.minEntryMs);
  }
  if (tripBounds?.maxExitMs !== null && tripBounds?.maxExitMs !== undefined) {
    leftTime = Math.min(leftTime, tripBounds.maxExitMs);
    if (joinedTime > tripBounds.maxExitMs) {
      joinedTime = tripBounds.maxExitMs;
    }
  }

  if (joinedTime === -Infinity && leftTime === Infinity) return true;
  return targetTime >= joinedTime && targetTime <= leftTime;
}

/**
 * Get active status summary for a member at current time or given time.
 */
export function getMemberActiveStatus(member, targetDate = new Date(), tripBounds = null) {
  return isMemberPresentAt(member, targetDate, tripBounds);
}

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
    const lastStop = ordered[ordered.length - 1];
    const lastEndStr = lastStop?.departureTime || lastStop?.arrivalTime;
    const lastArr = lastEndStr ? new Date(lastEndStr).getTime() : NaN;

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
 * Collects unique authenticated UIDs participating in a trip.
 */
export function getTripAccountUids(trip, members = []) {
  const uids = new Set();
  if (trip?.creatorUid) uids.add(trip.creatorUid);
  if (Array.isArray(trip?.memberUids)) {
    trip.memberUids.forEach((uid) => {
      if (uid) uids.add(uid);
    });
  }
  if (Array.isArray(members)) {
    members.forEach((m) => {
      if (m?.uid) uids.add(m.uid);
    });
  }
  return Array.from(uids);
}

/**
 * Returns true when every participating user account in the trip has left.
 */
export function areAllMembersLeft(trip, members = []) {
  const accountUids = getTripAccountUids(trip, members);
  if (accountUids.length === 0) return false;
  const leftUids = Array.isArray(trip?.leftUids) ? trip.leftUids : [];
  return accountUids.every((uid) => leftUids.includes(uid));
}

/**
 * Returns true if the trip ended early (status === 'ended' or all members left)
 * or the current time is at/past the trip's scheduled end time.
 */
export function hasTripEnded(stops = [], trip = null, nowMs = Date.now(), members = []) {
  if (trip?.status === 'ended') return true;
  if (areAllMembersLeft(trip, members)) return true;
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
 * Clamps (and re-anchors when trip bounds shift) a member's stored joinedAt and leftAt timestamps.
 */
export function clampMemberDatesToBounds(member, bounds, previousBounds = null) {
  const { joinedAt, leftAt } = getMemberEntryExit(member);
  let nextJoinedAt = joinedAt;
  let nextLeftAt = leftAt;

  const hasMinBound = bounds?.minEntryMs !== null && bounds?.minEntryMs !== undefined;
  const hasMaxBound = bounds?.maxExitMs !== null && bounds?.maxExitMs !== undefined;
  const prevMin = previousBounds?.minEntryMs;
  const windowShiftMs =
    hasMinBound && prevMin !== null && prevMin !== undefined
      ? bounds.minEntryMs - prevMin
      : 0;

  if (joinedAt) {
    const joinedMs = new Date(joinedAt).getTime();
    if (!Number.isNaN(joinedMs)) {
      let targetJoinMs = joinedMs;
      const outsideNewBounds =
        (hasMinBound && joinedMs < bounds.minEntryMs) ||
        (hasMaxBound && joinedMs > bounds.maxExitMs);
      const wasAtPrevStart =
        prevMin !== null && prevMin !== undefined && Math.abs(joinedMs - prevMin) <= 60000;

      if (windowShiftMs !== 0 && (outsideNewBounds || wasAtPrevStart)) {
        targetJoinMs = joinedMs + windowShiftMs;
      }

      if (hasMaxBound && targetJoinMs > bounds.maxExitMs) {
        targetJoinMs = hasMinBound ? bounds.minEntryMs : bounds.maxExitMs;
      }

      const clampedJoinedMs = clampTimestampToBounds(targetJoinMs, bounds);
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
      let targetLeftMs = leftMs;
      const outsideNewBounds =
        (hasMinBound && leftMs < bounds.minEntryMs) ||
        (hasMaxBound && leftMs > bounds.maxExitMs);

      if (windowShiftMs !== 0 && outsideNewBounds) {
        targetLeftMs = leftMs + windowShiftMs;
      }

      let clampedLeftMs = clampTimestampToBounds(targetLeftMs, bounds);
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
 * Returns true if the given user UID is an admin (trip creator or promoted admin member).
 */
export function isUserTripAdmin(trip, members = [], uid = null) {
  if (!uid) return false;
  if (trip?.creatorUid && trip.creatorUid === uid) return true;
  return Array.isArray(members) && members.some(m => m.uid === uid && m.role === 'admin');
}

/**
 * Determines a member's lifecycle status ('yet_to_start' | 'active' | 'left')
 * relative to their entry/exit timestamps, trip bounds, and current time.
 */
export function getMemberLifecycleStatus(member, trip = null, tripBounds = null, nowMs = Date.now()) {
  if (!member) return 'active';

  const hasUserLeftTrip = Boolean(
    member.uid && Array.isArray(trip?.leftUids) && trip.leftUids.includes(member.uid)
  );
  if (hasUserLeftTrip) return 'left';

  const { joinedAt, leftAt } = getMemberEntryExit(member);

  let startMs = null;
  if (joinedAt) {
    const parsedJoin = new Date(joinedAt).getTime();
    if (!Number.isNaN(parsedJoin)) {
      startMs = clampTimestampToBounds(parsedJoin, tripBounds) ?? parsedJoin;
    }
  } else if (tripBounds?.minEntryMs !== null && tripBounds?.minEntryMs !== undefined) {
    startMs = tripBounds.minEntryMs;
  }

  let endMs = null;
  if (leftAt) {
    const parsedLeft = new Date(leftAt).getTime();
    if (!Number.isNaN(parsedLeft)) {
      endMs = clampTimestampToBounds(parsedLeft, tripBounds) ?? parsedLeft;
      if (startMs !== null && endMs < startMs) {
        endMs = startMs;
      }
    }
  } else if (tripBounds?.maxExitMs !== null && tripBounds?.maxExitMs !== undefined) {
    endMs = tripBounds.maxExitMs;
  }

  if (startMs !== null && nowMs < startMs) {
    return 'yet_to_start';
  }
  if (endMs !== null && nowMs > endMs) {
    return 'left';
  }
  return 'active';
}

/**
 * Get active status summary for a member at current time or given time.
 */
export function getMemberActiveStatus(member, targetDate = new Date(), tripBounds = null) {
  return isMemberPresentAt(member, targetDate, tripBounds);
}

/**
 * Returns the set of normalized member names that appear more than once in the trip.
 */
export function getDuplicateMemberNameSet(members = []) {
  const counts = new Map();
  (members || []).forEach((m) => {
    const key = (m?.name || '').trim().toLowerCase();
    if (!key) return;
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  const duplicates = new Set();
  counts.forEach((count, key) => {
    if (count > 1) duplicates.add(key);
  });
  return duplicates;
}

/**
 * Formats a member's display name, appending "(You)" for the current user or "(email)" for others
 * when multiple members share the same name.
 */
export function formatMemberDisplayName(member, duplicateNames = new Set(), currentUid = null) {
  if (!member) return 'Unknown';
  const name = member.name || 'Unknown';
  const key = name.trim().toLowerCase();
  if (key && duplicateNames.has(key)) {
    if (currentUid && member.uid === currentUid) {
      return `${name} (You)`;
    }
    if (member.email) {
      return `${name} (${member.email})`;
    }
  }
  return name;
}

/**
 * Builds a Map of memberId -> disambiguated display name along with the duplicate name set.
 */
export function buildMemberDisplayNameMap(members = [], currentUid = null) {
  const duplicateNames = getDuplicateMemberNameSet(members);
  const map = new Map();
  (members || []).forEach((m) => {
    if (m?.id) {
      map.set(m.id, formatMemberDisplayName(m, duplicateNames, currentUid));
    }
  });
  return { duplicateNames, map };
}

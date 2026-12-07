/**
 * Converts a Date or ISO timestamp into a local `YYYY-MM-DDTHH:mm` string
 * suitable for `<input type="datetime-local">`.
 */
export function toLocalDateTimeInput(value) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const pad = (n) => String(n).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

/**
 * Formats a Date or ISO timestamp into a local `YYYY-MM-DD` key.
 */
export function toLocalDateKey(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return toLocalDateKey(new Date());

  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Returns a sensible local `YYYY-MM-DDTHH:mm` default based on a trip's startDate or today.
 */
export function getDefaultDateTimeForTrip(trip, timeStr = '09:00') {
  if (trip?.startDate && /^\d{4}-\d{2}-\d{2}$/.test(trip.startDate)) {
    return `${trip.startDate}T${timeStr}`;
  }
  return toLocalDateTimeInput(new Date());
}

/**
 * Formats currency values cleanly (hides trailing .00 for whole numbers, keeps up to 2 decimals otherwise).
 */
export function formatCurrencyAmount(value, currency = '₹') {
  const num = Number(value) || 0;
  const rounded = Math.round(num * 100) / 100;
  const formatted = rounded.toLocaleString(undefined, {
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : 2,
    maximumFractionDigits: 2
  });
  return `${currency}${formatted}`;
}

const DEFAULT_TRAVEL_GAP_MS = 60 * 60 * 1000; // 1 hour

/**
 * Computes default arrival time string (`YYYY-MM-DDTHH:mm`) for a new stop inserted at `insertIndex`.
 */
export function getDefaultArrivalForPosition(stops, insertIndex, trip) {
  if (Array.isArray(stops) && insertIndex > 0) {
    const prevStop = stops[insertIndex - 1];
    const prevArrMs = prevStop?.arrivalTime ? new Date(prevStop.arrivalTime).getTime() : NaN;
    if (!Number.isNaN(prevArrMs)) {
      return toLocalDateTimeInput(new Date(prevArrMs + DEFAULT_TRAVEL_GAP_MS));
    }
  }
  if (Array.isArray(stops) && insertIndex === 0 && stops[0]?.arrivalTime) {
    const firstMs = new Date(stops[0].arrivalTime).getTime();
    if (!Number.isNaN(firstMs)) {
      return toLocalDateTimeInput(new Date(firstMs - DEFAULT_TRAVEL_GAP_MS));
    }
  }
  return getDefaultDateTimeForTrip(trip, '09:00');
}

/**
 * Recalculates sequential `arrivalTime` and `order` values when stops are reordered.
 */
export function recalculateReorderedStops(oldStops, reorderedStops, trip) {
  if (!Array.isArray(reorderedStops) || reorderedStops.length === 0) return [];

  const slotGaps = reorderedStops.map((_, idx) => {
    if (idx === 0) return 0;
    const prevArr = oldStops[idx - 1]?.arrivalTime ? new Date(oldStops[idx - 1].arrivalTime).getTime() : NaN;
    const currArr = oldStops[idx]?.arrivalTime ? new Date(oldStops[idx].arrivalTime).getTime() : NaN;
    if (!Number.isNaN(prevArr) && !Number.isNaN(currArr) && currArr > prevArr) {
      return currArr - prevArr;
    }
    return DEFAULT_TRAVEL_GAP_MS;
  });

  const firstValidOldArrival =
    oldStops.find(s => s?.arrivalTime && !Number.isNaN(new Date(s.arrivalTime).getTime()))?.arrivalTime ||
    getDefaultDateTimeForTrip(trip, '08:00');

  const updated = [];
  for (let i = 0; i < reorderedStops.length; i++) {
    const stop = reorderedStops[i];
    let arrivalTimeStr;
    if (i === 0) {
      arrivalTimeStr = firstValidOldArrival;
    } else {
      const prevArrMs = updated[i - 1]?.arrivalTime ? new Date(updated[i - 1].arrivalTime).getTime() : NaN;
      const baseMs = !Number.isNaN(prevArrMs) ? prevArrMs : Date.now();
      arrivalTimeStr = toLocalDateTimeInput(new Date(baseMs + slotGaps[i]));
    }
    updated.push({
      ...stop,
      order: i,
      arrivalTime: arrivalTimeStr
    });
  }
  return updated;
}

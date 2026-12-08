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
const DEFAULT_STAY_DURATION_MS = 2 * 60 * 60 * 1000; // 2 hours

/**
 * Formats the stay duration between `arrivalTime` and `departureTime`.
 * Returns an empty string if missing or if departure is before arrival.
 */
export function formatDuration(arrivalTime, departureTime) {
  if (!arrivalTime || !departureTime) return '';
  const arrMs = new Date(arrivalTime).getTime();
  const depMs = new Date(departureTime).getTime();
  if (Number.isNaN(arrMs) || Number.isNaN(depMs) || depMs < arrMs) return '';

  const totalMins = Math.round((depMs - arrMs) / 60000);
  if (totalMins === 0) return '0 mins';

  const days = Math.floor(totalMins / (24 * 60));
  const hours = Math.floor((totalMins % (24 * 60)) / 60);
  const mins = totalMins % 60;

  const parts = [];
  if (days > 0) parts.push(`${days} ${days === 1 ? 'day' : 'days'}`);
  if (hours > 0) parts.push(`${hours} ${hours === 1 ? 'hr' : 'hrs'}`);
  if (mins > 0) parts.push(`${mins} ${mins === 1 ? 'min' : 'mins'}`);
  return parts.join(' ');
}

/**
 * Shifts a local `YYYY-MM-DDTHH:mm` timestamp string by `deltaDays` calendar days
 * while preserving the original local time-of-day.
 */
export function shiftDateTimeByDays(value, deltaDays) {
  if (!value || !deltaDays) return value || '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const shifted = new Date(date.getTime());
  shifted.setDate(shifted.getDate() + deltaDays);
  return toLocalDateTimeInput(shifted);
}

/**
 * Replaces the calendar date portion (`YYYY-MM-DD`) of a timestamp while keeping its time-of-day.
 */
export function setDatePartPreservingTime(value, dateStr, fallbackTime = '18:00') {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return value || '';
  const formatted = value ? toLocalDateTimeInput(value) : '';
  const timePart = formatted && formatted.includes('T') ? formatted.split('T')[1] : fallbackTime;
  return `${dateStr}T${timePart}`;
}

/**
 * Computes default arrival time string (`YYYY-MM-DDTHH:mm`) for a new stop inserted at `insertIndex`.
 */
export function getDefaultArrivalForPosition(stops, insertIndex, trip) {
  if (Array.isArray(stops) && insertIndex > 0) {
    const prevStop = stops[insertIndex - 1];
    const prevLeaveStr = prevStop?.departureTime || prevStop?.arrivalTime;
    const prevLeaveMs = prevLeaveStr ? new Date(prevLeaveStr).getTime() : NaN;
    if (!Number.isNaN(prevLeaveMs)) {
      return toLocalDateTimeInput(new Date(prevLeaveMs + DEFAULT_TRAVEL_GAP_MS));
    }
  }
  if (Array.isArray(stops) && insertIndex === 0 && stops[0]?.arrivalTime) {
    const firstMs = new Date(stops[0].arrivalTime).getTime();
    if (!Number.isNaN(firstMs)) {
      return toLocalDateTimeInput(new Date(firstMs - DEFAULT_TRAVEL_GAP_MS - DEFAULT_STAY_DURATION_MS));
    }
  }
  return getDefaultDateTimeForTrip(trip, '09:00');
}

/**
 * Computes default departure time (`YYYY-MM-DDTHH:mm`) from a stop's arrival time.
 */
export function getDefaultDepartureForArrival(arrivalTime, stayMs = DEFAULT_STAY_DURATION_MS) {
  if (!arrivalTime) return '';
  const arrMs = new Date(arrivalTime).getTime();
  if (Number.isNaN(arrMs)) return '';
  return toLocalDateTimeInput(new Date(arrMs + stayMs));
}

/**
 * Recalculates sequential `arrivalTime`, `departureTime`, and `order` values when stops are reordered,
 * preserving each stop's stay duration and the original travel gaps between slots.
 */
export function recalculateReorderedStops(oldStops, reorderedStops, trip) {
  if (!Array.isArray(reorderedStops) || reorderedStops.length === 0) return [];

  const slotTravelGaps = reorderedStops.map((_, idx) => {
    if (idx === 0) return 0;
    const prevLeaveStr = oldStops[idx - 1]?.departureTime || oldStops[idx - 1]?.arrivalTime;
    const prevLeaveMs = prevLeaveStr ? new Date(prevLeaveStr).getTime() : NaN;
    const currArrMs = oldStops[idx]?.arrivalTime ? new Date(oldStops[idx].arrivalTime).getTime() : NaN;
    if (!Number.isNaN(prevLeaveMs) && !Number.isNaN(currArrMs) && currArrMs >= prevLeaveMs) {
      return Math.max(currArrMs - prevLeaveMs, 15 * 60 * 1000);
    }
    return DEFAULT_TRAVEL_GAP_MS;
  });

  const firstValidOldArrival =
    oldStops.find(s => s?.arrivalTime && !Number.isNaN(new Date(s.arrivalTime).getTime()))?.arrivalTime ||
    getDefaultDateTimeForTrip(trip, '08:00');

  const updated = [];
  for (let i = 0; i < reorderedStops.length; i++) {
    const stop = reorderedStops[i];

    // Compute stop's own stay duration to preserve on move
    let stayMs = null;
    const origArrMs = stop?.arrivalTime ? new Date(stop.arrivalTime).getTime() : NaN;
    const origDepMs = stop?.departureTime ? new Date(stop.departureTime).getTime() : NaN;
    if (!Number.isNaN(origArrMs) && !Number.isNaN(origDepMs) && origDepMs >= origArrMs) {
      stayMs = origDepMs - origArrMs;
    }

    let nextArrMs;
    if (i === 0) {
      const parsedFirst = new Date(firstValidOldArrival).getTime();
      nextArrMs = Number.isNaN(parsedFirst) ? Date.now() : parsedFirst;
    } else {
      const prevLeaveStr = updated[i - 1]?.departureTime || updated[i - 1]?.arrivalTime;
      const prevLeaveMs = prevLeaveStr ? new Date(prevLeaveStr).getTime() : NaN;
      const baseMs = !Number.isNaN(prevLeaveMs) ? prevLeaveMs : Date.now();
      nextArrMs = baseMs + slotTravelGaps[i];
    }

    const arrivalTimeStr = toLocalDateTimeInput(new Date(nextArrMs));
    let departureTimeStr = stop?.departureTime || '';
    if (stayMs !== null) {
      departureTimeStr = toLocalDateTimeInput(new Date(nextArrMs + stayMs));
    } else if (i === reorderedStops.length - 1) {
      departureTimeStr = '';
    }

    updated.push({
      ...stop,
      order: i,
      arrivalTime: arrivalTimeStr,
      departureTime: departureTimeStr
    });
  }
  return updated;
}

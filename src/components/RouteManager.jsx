import React, { useState, useRef, useEffect } from 'react';
import { MapPin, Plus, Train, Bus, Plane, Car, Bike, Footprints, Navigation, Calendar, Clock, Edit3, Trash2, Share2, Copy, Check, X } from 'lucide-react';
import {
  getDefaultArrivalForPosition,
  getDefaultDepartureForArrival,
  recalculateReorderedStops,
  toLocalDateTimeInput,
  formatDuration
} from '../utils/date';
import { useToast } from '../context/ToastContext';
import { copyToClipboard } from '../utils/clipboard';
import { useModalFocusTrap } from '../utils/useModalFocusTrap';

const TRAVEL_MODES = [
  { id: 'train', label: 'Train', icon: Train, color: 'text-amber-600 bg-amber-50 border-amber-200' },
  { id: 'bus', label: 'Bus', icon: Bus, color: 'text-blue-600 bg-blue-50 border-blue-200' },
  { id: 'flight', label: 'Flight', icon: Plane, color: 'text-indigo-600 bg-indigo-50 border-indigo-200' },
  { id: 'cab', label: 'Cab / Car', icon: Car, color: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
  { id: 'bike', label: 'Bike', icon: Bike, color: 'text-purple-600 bg-purple-50 border-purple-200' },
  { id: 'walking', label: 'Walking', icon: Footprints, color: 'text-rose-600 bg-rose-50 border-rose-200' },
  { id: 'other', label: 'Other', icon: Navigation, color: 'text-gray-600 bg-gray-50 border-gray-200' },
];

export default function RouteManager({ trip, stops, onSaveStop, onDeleteStop, onReorderStops }) {
  const { showToast } = useToast();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStop, setEditingStop] = useState(null);
  const [copiedJoinCode, setCopiedJoinCode] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const reorderingRef = useRef(false);
  const hasEditedArrivalRef = useRef(false);
  const hasEditedDepartureRef = useRef(false);
  const stopModalRef = useRef(null);

  useModalFocusTrap(isModalOpen, stopModalRef);

  // Form state
  const [name, setName] = useState('');
  const [arrivalTime, setArrivalTime] = useState('');
  const [departureTime, setDepartureTime] = useState('');
  const [travelModeToNext, setTravelModeToNext] = useState('cab');
  const [notes, setNotes] = useState('');
  const [insertIndex, setInsertIndex] = useState(0);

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
    } else {
      showToast('Failed to copy join code.', 'error');
    }
  };

  const openAddModal = () => {
    const lastStop = stops[stops.length - 1];
    const hasReturnStop = Boolean(
      lastStop && (lastStop.isReturn || lastStop.name?.toLowerCase().includes('(return)'))
    );
    const defaultPos = hasReturnStop && stops.length >= 2 ? stops.length - 1 : stops.length;
    const defaultArr = getDefaultArrivalForPosition(stops, defaultPos, trip);

    setEditingStop(null);
    setName('');
    setInsertIndex(defaultPos);
    setArrivalTime(defaultArr);
    setDepartureTime(defaultPos < stops.length ? getDefaultDepartureForArrival(defaultArr) : '');
    setTravelModeToNext('cab');
    setNotes('');
    hasEditedArrivalRef.current = false;
    hasEditedDepartureRef.current = false;
    setIsModalOpen(true);
  };

  const openEditModal = (stop) => {
    setEditingStop(stop);
    setName(stop.name || '');
    setArrivalTime(stop.arrivalTime || '');
    setDepartureTime(stop.departureTime || '');
    setTravelModeToNext(stop.travelModeToNext || 'other');
    setNotes(stop.notes || '');
    hasEditedArrivalRef.current = true;
    hasEditedDepartureRef.current = Boolean(stop.departureTime);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    if (submittingRef.current) return;
    setIsModalOpen(false);
  };

  const handleInsertPositionChange = (nextIdx) => {
    setInsertIndex(nextIdx);
    if (!editingStop && !hasEditedArrivalRef.current) {
      const defaultArr = getDefaultArrivalForPosition(stops, nextIdx, trip);
      setArrivalTime(defaultArr);
      if (!hasEditedDepartureRef.current) {
        setDepartureTime(nextIdx < stops.length ? getDefaultDepartureForArrival(defaultArr) : '');
      }
    }
  };

  const handleArrivalTimeChange = (nextArr) => {
    const prevArrMs = arrivalTime ? new Date(arrivalTime).getTime() : NaN;
    const prevDepMs = departureTime ? new Date(departureTime).getTime() : NaN;
    const nextArrMs = nextArr ? new Date(nextArr).getTime() : NaN;

    hasEditedArrivalRef.current = true;
    setArrivalTime(nextArr);

    if (!Number.isNaN(nextArrMs) && departureTime) {
      if (!hasEditedDepartureRef.current && !Number.isNaN(prevArrMs) && !Number.isNaN(prevDepMs) && prevDepMs >= prevArrMs) {
        setDepartureTime(toLocalDateTimeInput(new Date(nextArrMs + (prevDepMs - prevArrMs))));
      } else if (!Number.isNaN(prevDepMs) && prevDepMs < nextArrMs) {
        setDepartureTime(getDefaultDepartureForArrival(nextArr));
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;
    if (!name.trim()) return;

    if (arrivalTime && departureTime) {
      const arrMs = new Date(arrivalTime).getTime();
      const depMs = new Date(departureTime).getTime();
      if (!Number.isNaN(arrMs) && !Number.isNaN(depMs) && depMs < arrMs) {
        showToast('Departure time cannot be earlier than arrival time.', 'warning');
        return;
      }
    }

    const targetOrder = editingStop ? editingStop.order : insertIndex;
    const stopData = {
      name: name.trim(),
      arrivalTime,
      departureTime: departureTime || '',
      travelModeToNext: travelModeToNext || 'other',
      notes: notes.trim(),
      order: targetOrder
    };

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const savedId = await onSaveStop(editingStop?.id, stopData);
      if (!editingStop && savedId && targetOrder < stops.length) {
        const newStopObj = { ...stopData, id: savedId };
        const reordered = [
          ...stops.slice(0, targetOrder),
          newStopObj,
          ...stops.slice(targetOrder)
        ].map((s, idx) => ({ ...s, order: idx }));

        // Ensure subsequent stops remain chronologically after preceding departures/arrivals
        for (let i = targetOrder + 1; i < reordered.length; i++) {
          const prevLeaveStr = reordered[i - 1].departureTime || reordered[i - 1].arrivalTime;
          const prevLeaveMs = prevLeaveStr ? new Date(prevLeaveStr).getTime() : NaN;
          const currArrMs = reordered[i].arrivalTime ? new Date(reordered[i].arrivalTime).getTime() : NaN;
          if (!Number.isNaN(prevLeaveMs) && (Number.isNaN(currArrMs) || currArrMs <= prevLeaveMs)) {
            const nextArrMs = prevLeaveMs + 60 * 60 * 1000;
            const origDepMs = reordered[i].departureTime ? new Date(reordered[i].departureTime).getTime() : NaN;
            let nextDepStr = reordered[i].departureTime || '';
            if (!Number.isNaN(currArrMs) && !Number.isNaN(origDepMs) && origDepMs >= currArrMs) {
              nextDepStr = toLocalDateTimeInput(new Date(nextArrMs + (origDepMs - currArrMs)));
            }
            reordered[i] = {
              ...reordered[i],
              arrivalTime: toLocalDateTimeInput(new Date(nextArrMs)),
              departureTime: nextDepStr
            };
          }
        }

        await onReorderStops(reordered);
      }
      setIsModalOpen(false);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const moveStop = async (index, direction) => {
    if (reorderingRef.current) return;
    const newStops = [...stops];
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= newStops.length) return;

    const temp = newStops[index];
    newStops[index] = newStops[targetIdx];
    newStops[targetIdx] = temp;

    const reorderedWithTimes = recalculateReorderedStops(stops, newStops, trip);

    reorderingRef.current = true;
    try {
      await onReorderStops(reorderedWithTimes);
    } finally {
      reorderingRef.current = false;
    }
  };

  const getTravelModeObj = (modeId) => {
    return TRAVEL_MODES.find(m => m.id === modeId) || TRAVEL_MODES.find(m => m.id === 'other') || TRAVEL_MODES[3];
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-4 py-5 sm:py-8">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 rounded-2xl p-4 sm:p-6 text-white shadow-lg mb-6 sm:mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center space-x-2 text-blue-100 text-xs sm:text-sm font-semibold uppercase tracking-wider mb-1">
            <MapPin className="w-4 h-4 text-amber-300 flex-shrink-0" />
            <span>Trip Itinerary</span>
          </div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight break-words">
            {trip?.origin} ➔ {trip?.destination}
          </h1>
          <p className="text-blue-100 text-xs sm:text-sm mt-1">
            Add stops, stay times, and travel modes for each part of the trip.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 w-full md:w-auto">
          {trip?.joinCode && (
            <div className="flex items-center justify-between sm:justify-start space-x-2 bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl px-3 sm:px-4 py-2.5 w-full sm:w-auto">
              <div className="flex items-center space-x-2 min-w-0">
                <Share2 className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 flex-shrink-0" />
                <span className="text-xs font-medium text-blue-100 hidden sm:inline">Code:</span>
                <strong className="font-mono text-sm sm:text-base text-white truncate bg-white/5 px-2.5 py-0.5 rounded-lg border border-white/10">
                  {trip.joinCode}
                </strong>
              </div>
              <button
                type="button"
                onClick={copyJoinCode}
                className="flex-shrink-0 p-1.5 sm:p-2 bg-white/10 hover:bg-white/20 rounded-lg text-blue-100 hover:text-white transition-colors"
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
            className="flex items-center justify-center space-x-2 bg-white text-blue-700 hover:bg-blue-50 px-4 py-2.5 rounded-xl font-bold shadow-md transition-all text-sm whitespace-nowrap w-full sm:w-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Add Stop</span>
          </button>
        </div>
      </div>

      {/* Stops Timeline */}
      <div className="space-y-4 relative before:absolute before:inset-0 before:left-[22px] sm:before:left-8 before:w-0.5 before:bg-blue-200">
        {stops.length === 0 ? (
          <div className="text-center py-12 sm:py-16 bg-white rounded-2xl border border-dashed border-gray-300 shadow-sm relative z-10 px-4">
            <MapPin className="w-12 h-12 text-gray-400 mx-auto mb-3 animate-bounce" />
            <h3 className="text-lg font-semibold text-gray-800">No stops planned yet</h3>
            <p className="text-gray-500 text-sm mt-1">
              Add your origin, destination, and intermediate stops to build the trip itinerary.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-medium shadow-sm transition-colors"
            >
              Add First Stop
            </button>
          </div>
        ) : (
          stops.map((stop, index) => {
            const nextStop = stops[index + 1];
            const modeObj = getTravelModeObj(stop.travelModeToNext);
            const ModeIcon = modeObj.icon;
            const isReturnStop = Boolean(
              stop.isReturn || (stops.length >= 3 && index === stops.length - 1 && stop.name?.toLowerCase().includes('(return)'))
            );

            const stayDuration = formatDuration(stop.arrivalTime, stop.departureTime);
            return (
              <div key={stop.id} className="relative flex items-start space-x-3 sm:space-x-6 group">
                {/* Timeline Node Icon */}
                <div className="relative z-10 w-11 h-11 sm:w-16 sm:h-16 rounded-xl sm:rounded-2xl bg-white border-2 border-blue-600 shadow-md flex items-center justify-center text-blue-700 font-bold text-sm sm:text-lg group-hover:scale-105 transition-transform flex-shrink-0">
                  <span>#{index + 1}</span>
                </div>

                {/* Stop Card Content */}
                <div className="flex-1 bg-white rounded-2xl border border-gray-200 p-3.5 sm:p-5 shadow-sm hover:shadow-md transition-shadow min-w-0">
                  <div className="flex flex-col sm:flex-row justify-between items-start gap-2.5 mb-2">
                    <div className="min-w-0 flex-1 w-full">
                      <h3 className="text-base sm:text-lg font-bold text-gray-900 flex items-center flex-wrap gap-1.5 sm:gap-2">
                        <span className="break-words">{stop.name}</span>
                        {index === 0 && (
                          <span className="text-[11px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-semibold flex-shrink-0">
                            Origin
                          </span>
                        )}
                        {isReturnStop && index > 0 && (
                          <span className="text-[11px] bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-full font-semibold flex-shrink-0">
                            Return
                          </span>
                        )}
                        {index === stops.length - 1 && !isReturnStop && index > 0 && (
                          <span className="text-[11px] bg-purple-100 text-purple-800 px-2 py-0.5 rounded-full font-semibold flex-shrink-0">
                            Destination
                          </span>
                        )}
                      </h3>
                      {(stop.arrivalTime || stop.departureTime || stayDuration) && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-gray-500 mt-1.5">
                          {stop.arrivalTime && (
                            <span className="flex items-center space-x-1">
                              <Calendar className="w-3.5 h-3.5 text-gray-400" />
                              <span>Arr: {new Date(stop.arrivalTime).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                            </span>
                          )}
                          {stop.departureTime && (
                            <span className="flex items-center space-x-1">
                              <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                              <span>Dep: {new Date(stop.departureTime).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                            </span>
                          )}
                          {stayDuration && (
                            <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100 font-semibold">
                              <Clock className="w-3 h-3" />
                              <span>Stay: {stayDuration}</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center space-x-1.5 sm:space-x-2 flex-shrink-0 self-end sm:self-start">
                      <div className="flex sm:flex-col gap-1">
                        {index > 0 && (
                          <button
                            type="button"
                            onClick={() => moveStop(index, 'up')}
                            aria-label={`Move ${stop.name} up`}
                            className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-600 px-2 py-1 sm:py-0.5 rounded"
                          >
                            ↑
                          </button>
                        )}
                        {index < stops.length - 1 && (
                          <button
                            type="button"
                            onClick={() => moveStop(index, 'down')}
                            aria-label={`Move ${stop.name} down`}
                            className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-600 px-2 py-1 sm:py-0.5 rounded"
                          >
                            ↓
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => openEditModal(stop)}
                        className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Edit Stop"
                        aria-label={`Edit ${stop.name}`}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteStop(stop.id)}
                        className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete Stop"
                        aria-label={`Delete ${stop.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {stop.notes && (
                    <p className="text-xs sm:text-sm text-gray-600 bg-gray-50 p-3 rounded-xl border border-gray-100 mt-2 break-words">
                      💡 {stop.notes}
                    </p>
                  )}

                  {nextStop && stop.travelModeToNext && (
                    <div className="mt-3 sm:mt-4 pt-3 sm:pt-4 border-t border-gray-100 flex items-center text-sm">
                      <div className={`inline-flex items-center space-x-1.5 px-3 py-1 rounded-full border text-xs font-semibold ${modeObj.color}`}>
                        <ModeIcon className="w-3.5 h-3.5 flex-shrink-0" />
                        <span className="truncate">Travel to {nextStop.name}: {modeObj.label}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Stop Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-3 sm:p-4"
          onClick={handleCloseModal}
          role="dialog"
          aria-modal="true"
          aria-label={editingStop ? 'Edit Stop' : 'Add New Stop to Route'}
        >
          <div
            ref={stopModalRef}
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
              {editingStop ? 'Edit Stop' : 'Add New Stop to Route'}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="stop-name-input" className="block text-xs font-semibold text-gray-700 uppercase mb-1">Stop / City Name</label>
                <input
                  id="stop-name-input"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Ajmer, Jaipur, Pushkar"
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm"
                />
              </div>

              {!editingStop && stops.length > 0 && (
                <div>
                  <label htmlFor="stop-insert-position" className="block text-xs font-semibold text-gray-700 uppercase mb-1">Insert Position in Route</label>
                  <select
                    id="stop-insert-position"
                    value={insertIndex}
                    onChange={(e) => handleInsertPositionChange(Number(e.target.value))}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm bg-white"
                  >
                    <option value={0}>At start (before #1 {stops[0]?.name})</option>
                    {stops.map((s, idx) => (
                      <option key={s.id} value={idx + 1}>
                        {idx === stops.length - 1
                          ? `At the end (after #${idx + 1} ${s.name})`
                          : `Between #${idx + 1} ${s.name} and #${idx + 2} ${stops[idx + 1]?.name}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label htmlFor="stop-arrival-input" className="block text-xs font-semibold text-gray-700 uppercase mb-1">Arrival Date &amp; Time</label>
                  <input
                    id="stop-arrival-input"
                    type="datetime-local"
                    required
                    value={arrivalTime}
                    onChange={(e) => handleArrivalTimeChange(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="stop-departure-input" className="block text-xs font-semibold text-gray-700 uppercase mb-1">Departure Date &amp; Time</label>
                  <input
                    id="stop-departure-input"
                    type="datetime-local"
                    min={arrivalTime || undefined}
                    value={departureTime}
                    onChange={(e) => {
                      hasEditedDepartureRef.current = true;
                      setDepartureTime(e.target.value);
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm"
                  />
                </div>
              </div>

              {formatDuration(arrivalTime, departureTime) && (
                <div className="flex items-center space-x-2 px-3 py-2 bg-blue-50 border border-blue-100 rounded-xl text-xs text-blue-800 font-semibold">
                  <Clock className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                  <span>Calculated Stay Duration: {formatDuration(arrivalTime, departureTime)}</span>
                </div>
              )}

              <div>
                <label htmlFor="stop-travel-mode" className="block text-xs font-semibold text-gray-700 uppercase mb-1">Travel Mode to Next Stop</label>
                <select
                  id="stop-travel-mode"
                  value={travelModeToNext}
                  onChange={(e) => setTravelModeToNext(e.target.value)}
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm bg-white"
                >
                  {TRAVEL_MODES.map((mode) => (
                    <option key={mode.id} value={mode.id}>{mode.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="stop-notes-input" className="block text-xs font-semibold text-gray-700 uppercase mb-1">Notes & Recommendations</label>
                <textarea
                  id="stop-notes-input"
                  rows="3"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Hotel bookings, sightseeing spots, local food recommendations..."
                  className="w-full px-3.5 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm"
                ></textarea>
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
                  className="w-full sm:w-auto px-5 py-2.5 sm:py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-md transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSubmitting
                    ? (editingStop ? 'Saving...' : 'Adding...')
                    : (editingStop ? 'Save Changes' : 'Add Stop')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

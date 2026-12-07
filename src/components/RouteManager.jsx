import React, { useState, useRef } from 'react';
import { MapPin, Plus, Train, Bus, Plane, Car, Bike, Footprints, Calendar, Clock, Edit3, Trash2, ArrowDown, Sparkles, AlertCircle, Share2, Copy, Check } from 'lucide-react';

const TRAVEL_MODES = [
  { id: 'train', label: 'Train', icon: Train, color: 'text-amber-600 bg-amber-50 border-amber-200' },
  { id: 'bus', label: 'Bus', icon: Bus, color: 'text-blue-600 bg-blue-50 border-blue-200' },
  { id: 'flight', label: 'Flight', icon: Plane, color: 'text-indigo-600 bg-indigo-50 border-indigo-200' },
  { id: 'cab', label: 'Cab / Car', icon: Car, color: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
  { id: 'bike', label: 'Bike', icon: Bike, color: 'text-purple-600 bg-purple-50 border-purple-200' },
  { id: 'walking', label: 'Walking', icon: Footprints, color: 'text-rose-600 bg-rose-50 border-rose-200' },
];

export default function RouteManager({ trip, stops, onSaveStop, onDeleteStop, onReorderStops }) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStop, setEditingStop] = useState(null);
  const [copiedJoinCode, setCopiedJoinCode] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  // Form state
  const [name, setName] = useState('');
  const [arrivalTime, setArrivalTime] = useState('');
  const [departureTime, setDepartureTime] = useState('');
  const [durationStay, setDurationStay] = useState('');
  const [travelModeToNext, setTravelModeToNext] = useState('cab');
  const [notes, setNotes] = useState('');

  const copyJoinCode = () => {
    if (!trip?.joinCode) return;
    navigator.clipboard.writeText(trip.joinCode);
    setCopiedJoinCode(true);
    setTimeout(() => setCopiedJoinCode(false), 2000);
  };

  const openAddModal = () => {
    setEditingStop(null);
    setName('');
    setArrivalTime('2026-03-03T10:00');
    setDepartureTime('2026-03-03T18:00');
    setDurationStay('1 Day');
    setTravelModeToNext('cab');
    setNotes('');
    setIsModalOpen(true);
  };

  const openEditModal = (stop) => {
    setEditingStop(stop);
    setName(stop.name || '');
    setArrivalTime(stop.arrivalTime || '');
    setDepartureTime(stop.departureTime || '');
    setDurationStay(stop.durationStay || '');
    setTravelModeToNext(stop.travelModeToNext || 'cab');
    setNotes(stop.notes || '');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;
    if (!name.trim()) return;

    const stopData = {
      name,
      arrivalTime,
      departureTime,
      durationStay,
      travelModeToNext: travelModeToNext || null,
      notes,
      order: editingStop ? editingStop.order : stops.length
    };

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      await onSaveStop(editingStop?.id, stopData);
      setIsModalOpen(false);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const moveStop = async (index, direction) => {
    const newStops = [...stops];
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= newStops.length) return;

    const temp = newStops[index];
    newStops[index] = newStops[targetIdx];
    newStops[targetIdx] = temp;

    await onReorderStops(newStops);
  };

  const getTravelModeObj = (modeId) => {
    return TRAVEL_MODES.find(m => m.id === modeId) || TRAVEL_MODES[3];
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 rounded-2xl p-4 sm:p-6 text-white shadow-lg mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center space-x-2 text-blue-100 text-sm font-semibold uppercase tracking-wider mb-1 flex-wrap gap-2">
            <MapPin className="w-4 h-4 text-amber-300 flex-shrink-0" />
            <span>Multi-Stop Route Planning</span>
          </div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight">
            {trip?.origin} ➔ {trip?.destination}
          </h1>
          <p className="text-blue-100 text-sm mt-1">
            Plan your route, insert intermediate stops mid-trip, and select travel modes for each journey leg.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 w-full sm:w-auto">
          {/* Join Code Display - Visible on all screens */}
          {trip?.joinCode && (
            <div className="flex items-center space-x-2 bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl px-4 py-3 w-full sm:w-auto">
              <Share2 className="w-5 h-5 text-amber-300 flex-shrink-0" />
              <div className="flex items-center space-x-2 min-w-0">
                <span className="text-xs font-medium text-blue-100 hidden sm:inline">Share Code:</span>
                <strong className="font-mono text-base text-white truncate bg-white/5 px-3 py-1 rounded-lg border border-white/10 flex-1 min-w-0">
                  {trip.joinCode}
                </strong>
                <button
                  onClick={copyJoinCode}
                  className="flex-shrink-0 p-2 bg-white/10 hover:bg-white/20 rounded-lg text-blue-100 hover:text-white transition-colors"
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
            onClick={openAddModal}
            className="flex items-center space-x-2 bg-white text-blue-700 hover:bg-blue-50 px-4 py-2.5 rounded-xl font-bold shadow-md transition-all text-sm whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Add Stop / Location</span>
          </button>
        </div>
      </div>

      {/* Stops Timeline */}
      <div className="space-y-4 relative before:absolute before:inset-0 before:left-8 before:w-0.5 before:bg-blue-200">
        {stops.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-dashed border-gray-300 shadow-sm">
            <MapPin className="w-12 h-12 text-gray-400 mx-auto mb-3 animate-bounce" />
            <h3 className="text-lg font-semibold text-gray-800">No stops planned yet</h3>
            <p className="text-gray-500 text-sm mt-1">Add your origin, destination, and intermediate stops to build the trip itinerary.</p>
            <button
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

            return (
              <div key={stop.id} className="relative flex items-start space-x-6 group">
                
                {/* Timeline Node Icon */}
                <div className="relative z-10 w-16 h-16 rounded-2xl bg-white border-2 border-blue-600 shadow-md flex items-center justify-center text-blue-700 font-bold text-lg group-hover:scale-105 transition-transform flex-shrink-0">
                  <span>#{index + 1}</span>
                </div>

                {/* Stop Card Content */}
                <div className="flex-1 bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 shadow-sm hover:shadow-md transition-shadow min-w-0">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-3">
                    <div className="min-w-0">
                      <h3 className="text-lg font-bold text-gray-900 flex items-center space-x-2">
                        <span className="truncate">{stop.name}</span>
                        {index === 0 && <span className="text-xs bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-semibold flex-shrink-0">Origin</span>}
                        {index === stops.length - 1 && <span className="text-xs bg-purple-100 text-purple-800 px-2 py-0.5 rounded-full font-semibold flex-shrink-0">Destination</span>}
                      </h3>
                      <div className="flex flex-wrap items-center space-x-4 text-xs text-gray-500 mt-1">
                        <span className="flex items-center space-x-1">
                          <Clock className="w-3.5 h-3.5 text-gray-400" />
                          <span>Stay: <strong>{stop.durationStay || '1 Day'}</strong></span>
                        </span>
                        {stop.arrivalTime && (
                          <span className="flex items-center space-x-1">
                            <Calendar className="w-3.5 h-3.5 text-gray-400" />
                            <span>Arr: {new Date(stop.arrivalTime).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center space-x-2 flex-shrink-0">
                      <div className="flex flex-col space-y-1">
                        {index > 0 && (
                          <button onClick={() => moveStop(index, 'up')} className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-600 px-2 py-0.5 rounded">↑</button>
                        )}
                        {index < stops.length - 1 && (
                          <button onClick={() => moveStop(index, 'down')} className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-600 px-2 py-0.5 rounded">↓</button>
                        )}
                      </div>
                      <button
                        onClick={() => openEditModal(stop)}
                        className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Edit Stop"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onDeleteStop(stop.id)}
                        className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete Stop"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {stop.notes && (
                    <p className="text-sm text-gray-600 bg-gray-50 p-3 rounded-xl border border-gray-100 mt-2">
                      💡 {stop.notes}
                    </p>
                  )}

                  {/* Travel Mode to Next Stop Indicator */}
                  {nextStop && stop.travelModeToNext && (
                    <div className="mt-4 pt-4 border-t border-gray-100 flex items-center space-x-3 text-sm">
                      <div className={`flex items-center space-x-1.5 px-3 py-1 rounded-full border text-xs font-semibold ${modeObj.color}`}>
                        <ModeIcon className="w-3.5 h-3.5" />
                        <span>Travel to {nextStop.name}: {modeObj.label}</span>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-2 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-4 sm:p-6 animate-in fade-in zoom-in duration-200 max-h-[90vh] overflow-y-auto sm:max-h-[calc(100vh-2rem)]">
            <h2 className="text-xl font-bold text-gray-900 mb-4">
              {editingStop ? 'Edit Stop' : 'Add New Stop to Route'}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Stop / City Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Ajmer, Jaipur, Pushkar"
                  className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Arrival Date & Time</label>
                  <input
                    type="datetime-local"
                    value={arrivalTime}
                    onChange={(e) => setArrivalTime(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Departure Date & Time</label>
                  <input
                    type="datetime-local"
                    value={departureTime}
                    onChange={(e) => setDepartureTime(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Duration of Stay</label>
                  <input
                    type="text"
                    value={durationStay}
                    onChange={(e) => setDurationStay(e.target.value)}
                    placeholder="e.g. 2 Days, 4 Hours"
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Travel Mode to Next Stop</label>
                  <select
                    value={travelModeToNext}
                    onChange={(e) => setTravelModeToNext(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm bg-white"
                  >
                    {TRAVEL_MODES.map((mode) => (
                      <option key={mode.id} value={mode.id}>{mode.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Notes & Recommendations</label>
                <textarea
                  rows="3"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Hotel bookings, sightseeing spots, local food recommendations..."
                  className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm"
                ></textarea>
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-xl text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-md transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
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

import React, { useState, useMemo } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  Clock,
  MapPin,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Edit2,
  Users,
  Palette,
  Trophy,
  BookOpen,
  HeartHandshake,
  Feather,
  Languages,
  Stethoscope,
  Microscope,
  Sprout,
  Landmark,
  Megaphone,
  Layers
} from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { formatWingDisplayName } from '@/utils/format';

function getCalendarSubCommitteeIcon(wingOrName) {
  const raw =
    typeof wingOrName === 'string'
      ? wingOrName
      : `${wingOrName?.id || ''} ${wingOrName?.name || ''} ${wingOrName?.shortName || ''}`;
  const key = String(raw || '').toLowerCase();
  if (key.includes('fine') || key.includes('art')) return Palette;
  if (key.includes('sport') || key.includes('game')) return Trophy;
  if (key.includes('lib')) return BookOpen;
  if (key.includes('social') || key.includes('welfare') || key.includes('service')) return HeartHandshake;
  if (key.includes('lit')) return Feather;
  if (key.includes('lang') || key.includes('arab') || key.includes('eng') || key.includes('urdu')) return Languages;
  if (key.includes('med') || key.includes('health')) return Stethoscope;
  if (key.includes('res') || key.includes('sci')) return Microscope;
  if (key.includes('gard') || key.includes('eco') || key.includes('agri')) return Sprout;
  if (key.includes('bank') || key.includes('fin') || key.includes('fund')) return Landmark;
  if (key.includes('prd') || key.includes('media') || key.includes('pub')) return Megaphone;
  return Layers;
}

const WING_COLOR_PALETTE = [
  { bg: 'bg-teal-600', light: 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800', dot: '#0D9488' },
  { bg: 'bg-indigo-600', light: 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800', dot: '#4F46E5' },
  { bg: 'bg-amber-600', light: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800', dot: '#D97706' },
  { bg: 'bg-rose-600', light: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800', dot: '#E11D48' },
  { bg: 'bg-emerald-600', light: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800', dot: '#059669' },
  { bg: 'bg-purple-600', light: 'bg-purple-50 text-purple-800 border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800', dot: '#7C3AED' },
  { bg: 'bg-sky-600', light: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800', dot: '#0284C7' }
];

export const getWingColor = (wingId, wings = []) => {
  const idx = Math.max(0, (wings || []).findIndex((w) => w.id === wingId));
  return WING_COLOR_PALETTE[idx % WING_COLOR_PALETTE.length];
};

function toMonthKey(dateObj) {
  return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}`;
}

export const WingCalendarScheduler = ({
  wings = [],
  wingPrograms = [],
  summits = [],
  onAddWingProgram,
  onUpdateWingProgram,
  actorName = 'Director',
  canScheduleAllWings = false,
  allowedWingIds = []
}) => {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [viewMode, setViewMode] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 'agenda' : 'month'
  );
  const [availabilityWingId, setAvailabilityWingId] = useState('all');

  // Schedule / Edit / Move Sheet
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingProg, setEditingProg] = useState(null);
  const [formState, setFormState] = useState({
    title: '',
    wingId: '',
    date: todayStr,
    startTime: '10:00',
    endTime: '11:30',
    venue: '',
    participantCount: '',
    notes: '',
    status: 'upcoming'
  });
  const [pendingClashes, setPendingClashes] = useState([]);

  const schedulableWings = useMemo(() => {
    if (canScheduleAllWings) return wings;
    const allowed = new Set(allowedWingIds || []);
    return (wings || []).filter((w) => allowed.has(w.id));
  }, [wings, canScheduleAllWings, allowedWingIds]);

  const canScheduleAny = schedulableWings.length > 0;
  const canEditWing = (wId) => canScheduleAllWings || (allowedWingIds || []).includes(wId);

  const monthKey = toMonthKey(cursorDate);
  const year = cursorDate.getFullYear();
  const monthIdx = cursorDate.getMonth();
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const firstWeekday = new Date(year, monthIdx, 1).getDay();

  // Combine Wing Programs + Summits into calendar events indexed by YYYY-MM-DD
  const eventsByDate = useMemo(() => {
    const map = {};
    const addItem = (dateStr, item) => {
      if (!dateStr) return;
      if (!map[dateStr]) map[dateStr] = [];
      map[dateStr].push(item);
    };

    (wingPrograms || []).forEach((wp) => {
      if (!wp?.date) return;
      if (availabilityWingId !== 'all' && wp.wingId !== availabilityWingId) return;
      const wingObj = (wings || []).find((w) => w.id === wp.wingId);
      addItem(wp.date, {
        kind: 'wing',
        id: wp.id,
        title: wp.title || 'Sub committee program',
        wingId: wp.wingId,
        wingName: wingObj?.shortName || wingObj?.name || 'Sub committee',
        color: getWingColor(wp.wingId, wings),
        date: wp.date,
        startTime: wp.startTime || '',
        endTime: wp.endTime || '',
        timeLabel: wp.startTime ? `${wp.startTime}${wp.endTime ? ` - ${wp.endTime}` : ''}` : (wp.time || ''),
        venue: wp.venue || '',
        status: wp.status || 'upcoming',
        raw: wp
      });
    });

    (summits || []).forEach((s) => {
      if (!s?.date || availabilityWingId !== 'all') return;
      addItem(s.date, {
        kind: 'summit',
        id: s.id,
        title: s.name || 'Fine Arts Summit',
        wingName: 'Summit Event',
        color: { bg: 'bg-[#0F2A4A]', light: 'bg-slate-100 text-[#0F2A4A] border-slate-300 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-700', dot: '#0F2A4A' },
        date: s.date,
        timeLabel: s.eventTime || s.time || '',
        venue: s.venue || '',
        status: s.status || 'open',
        raw: s
      });
    });

    return map;
  }, [wingPrograms, summits, wings, availabilityWingId]);

  // "Who is free on selectedDate"
  const freeWingsOnSelectedDate = useMemo(() => {
    const busyIds = new Set(
      (wingPrograms || [])
        .filter((wp) => wp.date === selectedDate && wp.status !== 'cancelled')
        .map((wp) => wp.wingId)
    );
    return (wings || []).filter((w) => !busyIds.has(w.id));
  }, [wings, wingPrograms, selectedDate]);

  // Month Agenda List sorted chronologically
  const monthAgendaDates = useMemo(() => {
    return Object.keys(eventsByDate)
      .filter((d) => d.startsWith(monthKey))
      .sort();
  }, [eventsByDate, monthKey]);

  const openScheduleModal = (presetDate = selectedDate, existing = null) => {
    setPendingClashes([]);
    if (existing) {
      setEditingProg(existing);
      setFormState({
        title: existing.title || '',
        wingId: existing.wingId || schedulableWings[0]?.id || '',
        date: existing.date || presetDate,
        startTime: existing.startTime || '10:00',
        endTime: existing.endTime || '11:30',
        venue: existing.venue || '',
        participantCount: existing.participantCount !== undefined ? String(existing.participantCount) : '',
        notes: existing.notes || existing.description || '',
        status: existing.status || 'upcoming'
      });
    } else {
      setEditingProg(null);
      setFormState({
        title: '',
        wingId: (availabilityWingId !== 'all' && canEditWing(availabilityWingId))
          ? availabilityWingId
          : (schedulableWings[0]?.id || ''),
        date: presetDate || todayStr,
        startTime: '10:00',
        endTime: '11:30',
        venue: '',
        participantCount: '',
        notes: '',
        status: 'upcoming'
      });
    }
    setSheetOpen(true);
  };

  const detectClashes = (candidate) => {
    const warnings = [];
    const sameDateWingProgs = (wingPrograms || []).filter(
      (wp) => wp.date === candidate.date && wp.status !== 'cancelled' && wp.id !== editingProg?.id
    );
    const sameWing = sameDateWingProgs.filter((wp) => wp.wingId === candidate.wingId);
    if (sameWing.length > 0) {
      const wName = wings.find((w) => w.id === candidate.wingId)?.name || 'This wing';
      warnings.push(`${wName} already has "${sameWing[0].title}" scheduled on ${candidate.date}.`);
    }
    const cleanVenue = String(candidate.venue || '').trim().toLowerCase();
    if (cleanVenue) {
      const sameVenue = sameDateWingProgs.filter((wp) => String(wp.venue || '').trim().toLowerCase() === cleanVenue);
      if (sameVenue.length > 0) {
        warnings.push(`Venue "${candidate.venue}" is already booked by "${sameVenue[0].title}" on ${candidate.date}.`);
      }
    }
    const summitSameDay = (summits || []).filter((s) => s.date === candidate.date);
    if (summitSameDay.length > 0) {
      warnings.push(`Summit event "${summitSameDay[0].name}" is scheduled on ${candidate.date}.`);
    }
    return warnings;
  };

  const commitScheduleSave = async () => {
    const payload = {
      title: formState.title.trim(),
      wingId: formState.wingId,
      date: formState.date,
      startTime: formState.startTime,
      endTime: formState.endTime,
      time: formState.startTime ? `${formState.startTime}${formState.endTime ? ` - ${formState.endTime}` : ''}` : '10:00 AM',
      venue: formState.venue.trim(),
      participantCount: formState.participantCount ? Number(formState.participantCount) : undefined,
      notes: formState.notes.trim(),
      description: formState.notes.trim(),
      status: formState.status || 'upcoming'
    };

    if (editingProg) {
      await onUpdateWingProgram?.(editingProg.id, payload, actorName);
    } else {
      await onAddWingProgram?.(payload, actorName);
    }
    setSelectedDate(payload.date);
    setPendingClashes([]);
    setSheetOpen(false);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!formState.title.trim() || !formState.wingId || !formState.date) return;
    if (pendingClashes.length === 0 && formState.status !== 'cancelled') {
      const found = detectClashes(formState);
      if (found.length > 0) {
        setPendingClashes(found);
        return;
      }
    }
    await commitScheduleSave();
  };

  const handleCancelProgram = async (wp) => {
    if (!wp?.id) return;
    await onUpdateWingProgram?.(wp.id, { status: 'cancelled' }, actorName);
  };

  const dayEvents = eventsByDate[selectedDate] || [];

  return (
    <div className="w-full max-w-full overflow-x-clip space-y-4">
      {/* Calendar Header & Controls */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] space-y-3 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <CalendarIcon className="w-4 h-4 text-[#0E7C86] shrink-0" />
            <h2 className="text-sm sm:text-base font-extrabold text-[#0F2A4A] dark:text-white truncate">
              Sub committee calendar
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setViewMode('month')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${viewMode === 'month' ? 'bg-white dark:bg-[#0B1320] text-[#0E7C86] shadow-2xs' : 'text-slate-600 dark:text-slate-300'}`}
              >
                Month
              </button>
              <button
                type="button"
                onClick={() => setViewMode('agenda')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${viewMode === 'agenda' ? 'bg-white dark:bg-[#0B1320] text-[#0E7C86] shadow-2xs' : 'text-slate-600 dark:text-slate-300'}`}
              >
                Agenda
              </button>
            </div>

            {canScheduleAny && (
              <button
                type="button"
                onClick={() => openScheduleModal(selectedDate, null)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Schedule</span>
              </button>
            )}
          </div>
        </div>

        {/* Month Navigation + Wing Availability Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1 min-w-0">
          <div className="flex items-center justify-between sm:justify-start gap-2">
            <button
              type="button"
              onClick={() => setCursorDate(new Date(year, monthIdx - 1, 1))}
              className="p-2 rounded-xl border border-slate-200 dark:border-white/[0.1] hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-extrabold text-[#0F2A4A] dark:text-white min-w-[130px] text-center">
              {cursorDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </span>
            <button
              type="button"
              onClick={() => setCursorDate(new Date(year, monthIdx + 1, 1))}
              className="p-2 rounded-xl border border-slate-200 dark:border-white/[0.1] hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 min-w-0 w-full sm:w-auto">
            <span className="text-[11px] font-bold text-slate-500 shrink-0">Sub committee:</span>
            <select
              value={availabilityWingId}
              onChange={(e) => setAvailabilityWingId(e.target.value)}
              className="w-full sm:w-auto min-w-0 max-w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B1320] text-xs font-semibold truncate"
            >
              <option value="all">All sub committees</option>
              {(wings || []).map((w) => (
                <option key={w.id} value={w.id}>
                  {formatWingDisplayName(w.shortName || w.name)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* MONTH GRID VIEW */}
      {viewMode === 'month' && (
        <div className="p-3 sm:p-4 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08]">
          <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-slate-400 pb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <div key={`pad_${i}`} className="min-h-[54px] sm:min-h-[68px]" />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const dayNum = idx + 1;
              const dStr = `${monthKey}-${String(dayNum).padStart(2, '0')}`;
              const items = eventsByDate[dStr] || [];
              const isSelected = selectedDate === dStr;

              const hasEvents = items.length > 0;
              return (
                <button
                  key={dStr}
                  type="button"
                  onClick={() => setSelectedDate(dStr)}
                  className={`min-h-[60px] sm:min-h-[76px] p-1 rounded-xl border text-left flex flex-col justify-between transition cursor-pointer ${
                    isSelected
                      ? 'border-[#0E7C86] bg-teal-50/70 dark:bg-teal-950/40 ring-2 ring-[#0E7C86]'
                      : hasEvents
                        ? 'border-emerald-400 bg-emerald-500/15 dark:border-emerald-500/60 dark:bg-emerald-500/15'
                        : 'border-slate-100 dark:border-white/[0.06] hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className={`text-[11px] font-bold tabular-nums ${dStr === todayStr ? 'text-[#0E7C86]' : 'text-slate-700 dark:text-slate-200'}`}>
                      {dayNum}
                    </span>
                  </div>
                  <div className="space-y-0.5 mt-1 w-full">
                    {items.slice(0, 2).map((ev) => (
                      <div
                        key={ev.id}
                        className="text-[8.5px] leading-tight font-semibold truncate px-1 py-0.5 rounded bg-emerald-500/15 text-emerald-900 dark:text-emerald-100"
                        title={`${ev.wingName}: ${ev.title}`}
                      >
                        {ev.title}
                      </div>
                    ))}
                    {items.length > 2 && (
                      <div className="text-[8.5px] font-bold text-emerald-700 dark:text-emerald-300 px-1">
                        +{items.length - 2} more
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* AGENDA LIST (Phone View or Month Selected Day Panel) */}
      {viewMode === 'agenda' && (
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] space-y-3">
          <div className="text-xs font-bold text-slate-500">
            Agenda for {cursorDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </div>
          {monthAgendaDates.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">No programs scheduled in this month.</p>
          ) : (
            <div className="space-y-3">
              {monthAgendaDates.map((dStr) => (
                <div key={dStr} className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedDate(dStr)}
                    className="text-xs font-bold text-[#0E7C86] hover:underline cursor-pointer"
                  >
                    {dStr}
                  </button>
                  {(eventsByDate[dStr] || []).map((ev) => (
                    <div
                      key={ev.id}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${ev.color.light}`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate">
                          {ev.title} {ev.status === 'cancelled' && <span className="text-rose-600">(Cancelled)</span>}
                        </div>
                        <div className="text-[11px] opacity-85 flex items-center gap-2 flex-wrap">
                          <span>{ev.wingName}</span>
                          {ev.timeLabel && <span>&bull; {ev.timeLabel}</span>}
                          {ev.venue && <span>&bull; {ev.venue}</span>}
                        </div>
                      </div>
                      {ev.kind === 'wing' && canEditWing(ev.wingId) && (
                        <button
                          type="button"
                          onClick={() => openScheduleModal(ev.date, ev.raw)}
                          className="p-2 rounded-lg bg-white/70 dark:bg-black/20 hover:bg-white cursor-pointer shrink-0"
                          title="Move or edit"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Selected Day Schedule + "Who is free on this date" */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-extrabold text-[#0F2A4A] dark:text-white">
              Schedule for {selectedDate}
            </h3>
            {canScheduleAny && (
              <button
                type="button"
                onClick={() => openScheduleModal(selectedDate, null)}
                className="text-xs font-bold text-[#0E7C86] hover:underline cursor-pointer"
              >
                + Add Program
              </button>
            )}
          </div>
          {dayEvents.length === 0 ? (
            <p className="text-xs text-slate-400 py-3">Nothing scheduled on {selectedDate}.</p>
          ) : (
            <div className="space-y-2">
              {dayEvents.map((ev) => (
                <div key={ev.id} className={`p-3 rounded-xl border space-y-1 ${ev.color.light}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {(() => {
                        const EvIcon = getCalendarSubCommitteeIcon(ev.wingId || ev.wingName);
                        return (
                          <span
                            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 bg-white/80 dark:bg-black/20"
                            style={{ color: ev.color?.dot || '#0E7C86' }}
                          >
                            <EvIcon className="w-3.5 h-3.5" />
                          </span>
                        );
                      })()}
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate">
                          {ev.title} {ev.status === 'cancelled' && <span className="text-rose-600">(Cancelled)</span>}
                        </div>
                        <div className="text-[11px] font-semibold opacity-80">{formatWingDisplayName(ev.wingName)}</div>
                      </div>
                    </div>
                    {ev.kind === 'wing' && canEditWing(ev.wingId) && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openScheduleModal(ev.date, ev.raw)}
                          className="px-2 py-1 rounded-lg bg-white/80 dark:bg-black/25 text-[10px] font-bold cursor-pointer"
                        >
                          Move / Edit
                        </button>
                        {ev.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() => handleCancelProgram(ev.raw)}
                            className="p-1 rounded-lg bg-rose-500/15 text-rose-700 hover:bg-rose-500/25 cursor-pointer"
                            title="Cancel program"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] opacity-85">
                    {ev.timeLabel && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {ev.timeLabel}
                      </span>
                    )}
                    {ev.venue && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {ev.venue}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sub-Committees Quick Filter with Icons */}
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.08] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-extrabold text-[#0F2A4A] dark:text-white flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-[#0E7C86]" />
              <span>Sub committees</span>
            </h3>
            {availabilityWingId !== 'all' && (
              <button
                type="button"
                onClick={() => setAvailabilityWingId('all')}
                className="text-xs font-semibold text-[#0E7C86] hover:underline cursor-pointer"
              >
                Show all
              </button>
            )}
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {(wings || []).map((w) => {
              const col = getWingColor(w.id, wings);
              const WIcon = getCalendarSubCommitteeIcon(w);
              const isActive = availabilityWingId === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setAvailabilityWingId((prev) => (prev === w.id ? 'all' : w.id))}
                  className={`p-2.5 rounded-xl border text-center flex flex-col items-center justify-center gap-1 cursor-pointer transition ${
                    isActive
                      ? 'bg-[#0E7C86] border-[#0E7C86] text-white shadow-2xs'
                      : 'bg-slate-50/70 dark:bg-[#0B1320] border-slate-200/80 dark:border-white/[0.08] text-[#0F2A4A] dark:text-slate-200 hover:border-[#0E7C86]/60'
                  }`}
                >
                  <WIcon
                    className="w-4 h-4 shrink-0"
                    style={{ color: isActive ? '#FFFFFF' : col.dot }}
                  />
                  <span className="text-[11px] font-semibold leading-tight line-clamp-1">
                    {formatWingDisplayName(w.shortName || w.name)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Schedule / Reschedule Sheet */}
      <Sheet
        isOpen={sheetOpen}
        onClose={() => {
          setPendingClashes([]);
          setSheetOpen(false);
        }}
        title={editingProg ? 'Move / Edit sub committee program' : 'Schedule sub committee program'}
        subtitle="Select date, time & venue — clash warnings check sub committee, venue, and summits"
      >
        <form onSubmit={handleFormSubmit} className="space-y-3 text-xs">
          {pendingClashes.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 space-y-2">
              <div className="flex items-center gap-1.5 font-extrabold">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Schedule Clash Detected</span>
              </div>
              <ul className="list-disc pl-4 space-y-1 text-[11px]">
                {pendingClashes.map((c, idx) => (
                  <li key={idx}>{c}</li>
                ))}
              </ul>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={commitScheduleSave}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
                >
                  Schedule Anyway
                </button>
                <button
                  type="button"
                  onClick={() => setPendingClashes([])}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-300 font-bold cursor-pointer"
                >
                  Edit Date / Venue
                </button>
              </div>
            </div>
          )}

          <div>
            <label className="block font-semibold mb-1">Program Title *</label>
            <input
              type="text"
              required
              value={formState.title}
              onChange={(e) => {
                setPendingClashes([]);
                setFormState({ ...formState, title: e.target.value });
              }}
              placeholder="e.g., Inter-Class Debate Workshop"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0B1320]"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Wing *</label>
            <select
              required
              value={formState.wingId}
              onChange={(e) => {
                setPendingClashes([]);
                setFormState({ ...formState, wingId: e.target.value });
              }}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0B1320]"
            >
              <option value="">Select Wing...</option>
              {schedulableWings.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block font-semibold mb-1">Date *</label>
              <input
                type="date"
                required
                value={formState.date}
                onChange={(e) => {
                  setPendingClashes([]);
                  setFormState({ ...formState, date: e.target.value });
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0B1320]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Start Time</label>
              <input
                type="time"
                value={formState.startTime}
                onChange={(e) => {
                  setPendingClashes([]);
                  setFormState({ ...formState, startTime: e.target.value });
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0B1320]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">End Time</label>
              <input
                type="time"
                value={formState.endTime}
                onChange={(e) => {
                  setPendingClashes([]);
                  setFormState({ ...formState, endTime: e.target.value });
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0B1320]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold mb-1">Venue</label>
              <input
                type="text"
                value={formState.venue}
                onChange={(e) => {
                  setPendingClashes([]);
                  setFormState({ ...formState, venue: e.target.value });
                }}
                placeholder="e.g., Seminar Hall"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0B1320]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-[#0E7C86]" /> Participant Count
              </label>
              <input
                type="number"
                min="0"
                value={formState.participantCount}
                onChange={(e) => setFormState({ ...formState, participantCount: e.target.value })}
                placeholder="Optional count"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0B1320]"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1">Notes</label>
            <textarea
              rows={2}
              value={formState.notes}
              onChange={(e) => setFormState({ ...formState, notes: e.target.value })}
              placeholder="Optional program notes..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0B1320]"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-[#0E7C86] hover:bg-[#0B666E] text-white font-bold text-xs cursor-pointer"
          >
            {editingProg ? 'Save schedule update' : 'Schedule sub committee program'}
          </button>
        </form>
      </Sheet>
    </div>
  );
};

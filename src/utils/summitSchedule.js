/**
 * Shared Summit Event Time, Program Default Time Inheritance,
 * and Automatic Deadline Lock Utilities.
 */

export function cleanTimeString(val) {
  const s = String(val ?? '').trim();
  if (!s || /^(nill|nil|null|undefined|tbd|schedule tbd|n\/a|none|—|-)$/i.test(s)) {
    return '';
  }
  return s;
}

export function normalizeFieldLocationsMap(rawMap = {}) {
  const out = {};
  if (!rawMap || typeof rawMap !== 'object') return out;
  Object.entries(rawMap).forEach(([k, v]) => {
    const cleanVal = cleanTimeString(v);
    if (k && cleanVal) out[k] = cleanVal;
  });
  return out;
}

export function resolveFieldLocationFromSummit(program, summit = null, fields = []) {
  const map = summit?.fieldLocations;
  if (!map || typeof map !== 'object') return '';
  if (program?.fieldId && cleanTimeString(map[program.fieldId])) {
    return cleanTimeString(map[program.fieldId]);
  }
  const fldObj = (fields || []).find((f) => f.id === program?.fieldId);
  const candidates = [
    fldObj?.name,
    program?.fieldName,
    program?.skill,
    program?.category
  ]
    .filter(Boolean)
    .map((x) => String(x).trim().toLowerCase());
  for (const [k, v] of Object.entries(map)) {
    const cleanVal = cleanTimeString(v);
    if (!cleanVal) continue;
    const keyFld = (fields || []).find((f) => f.id === k);
    const kLower = String(k).trim().toLowerCase();
    const kNameLower = keyFld?.name ? String(keyFld.name).trim().toLowerCase() : '';
    if (candidates.includes(kLower) || (kNameLower && candidates.includes(kNameLower))) {
      return cleanVal;
    }
  }
  return '';
}

export function isGenericDefaultVenue(loc, summit = null) {
  const clean = cleanTimeString(loc);
  if (!clean) return true;
  const lower = clean.toLowerCase();
  if (
    /^(auditorium|auditorium stage|main hall|main venue|campus auditorium|college auditorium|stage)$/i.test(
      lower
    )
  ) {
    return true;
  }
  const summitVenue = cleanTimeString(summit?.venue);
  if (summitVenue && lower === summitVenue.toLowerCase()) return true;
  return false;
}

export function getEffectiveProgramLocation(program, summit = null, fields = []) {
  if (!program) return cleanTimeString(summit?.venue);
  const progLoc = cleanTimeString(program.location || program.stage || program.venue);
  const fieldLoc = resolveFieldLocationFromSummit(program, summit, fields);
  const summitLoc = cleanTimeString(summit?.venue);

  if (program.hasCustomLocation === true) {
    return progLoc || fieldLoc || summitLoc;
  }
  if (fieldLoc) {
    return fieldLoc;
  }
  if (program.hasCustomLocation === false) {
    return summitLoc || progLoc;
  }
  return progLoc || summitLoc;
}

export function formatTimeTo12h(raw) {
  const cleaned = cleanTimeString(raw);
  if (!cleaned) return '';
  // Already 12-hour formatted (e.g. "10:00 AM", "2:30 pm")
  const match12 = cleaned.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/i);
  if (match12) {
    const h = Number(match12[1]);
    const m = String(match12[2] || '00').padStart(2, '0');
    const ap = match12[3].toUpperCase();
    return `${String(h).padStart(2, '0')}:${m} ${ap}`;
  }
  // 24-hour HH:MM (e.g. from <input type="time">)
  const match24 = cleaned.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (match24) {
    const h24 = Number(match24[1]);
    const m = String(match24[2]).padStart(2, '0');
    const ap = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 || 12;
    return `${String(h12).padStart(2, '0')}:${m} ${ap}`;
  }
  return cleaned;
}

export function toTimeInputValue(raw, fallback = '10:00') {
  const cleaned = cleanTimeString(raw);
  if (!cleaned) return fallback;
  const match12 = cleaned.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/i);
  if (match12) {
    let h = Number(match12[1]) % 12;
    if (match12[3].toUpperCase() === 'PM') h += 12;
    const m = String(match12[2] || '00').padStart(2, '0');
    return `${String(h).padStart(2, '0')}:${m}`;
  }
  const match24 = cleaned.match(/^(\d{1,2}):(\d{2})/);
  if (match24) {
    return `${String(Number(match24[1])).padStart(2, '0')}:${String(match24[2]).padStart(2, '0')}`;
  }
  return fallback;
}

export function toDateTimeLocalInput(raw, fallbackDate = '') {
  const s = String(raw ?? '').trim();
  if (s) {
    const direct = s.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/);
    if (direct) return `${direct[1]}T${direct[2]}`;
    const dOnly = s.match(/^(\d{4}-\d{2}-\d{2})$/);
    if (dOnly) return `${dOnly[1]}T18:00`;
    const parsed = new Date(s);
    if (!Number.isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      const mo = String(parsed.getMonth() + 1).padStart(2, '0');
      const d = String(parsed.getDate()).padStart(2, '0');
      const hh = String(parsed.getHours()).padStart(2, '0');
      const mm = String(parsed.getMinutes()).padStart(2, '0');
      return `${y}-${mo}-${d}T${hh}:${mm}`;
    }
  }
  if (fallbackDate && /^\d{4}-\d{2}-\d{2}$/.test(String(fallbackDate).trim())) {
    return `${String(fallbackDate).trim()}T18:00`;
  }
  return '';
}

export function getSummitEventTime(summit) {
  if (!summit) return '';
  return formatTimeTo12h(summit.eventTime || summit.time || '');
}

export function getEffectiveProgramTime(program, summit = null) {
  if (!program) return getSummitEventTime(summit);
  const summitTime = getSummitEventTime(summit);
  const progTime = cleanTimeString(program.time);

  if (program.hasCustomTime === true) {
    return progTime ? formatTimeTo12h(progTime) : summitTime;
  }
  if (summitTime) {
    return summitTime;
  }
  return formatTimeTo12h(progTime);
}

export function getEffectiveProgramDate(program, summit = null) {
  if (!program) return cleanTimeString(summit?.date || summit?.startDate || summit?.endDate);
  const progDate = cleanTimeString(program.date);
  const summitDate = cleanTimeString(summit?.date || summit?.startDate || summit?.endDate);

  if (program.hasCustomDate === true) {
    return progDate || summitDate;
  }
  if (summitDate) {
    return summitDate;
  }
  return progDate;
}

export function getNowISTNumericKey() {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).formatToParts(new Date());
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    const y = Number(map.year);
    const mo = Number(map.month);
    const d = Number(map.day);
    const h = Number(map.hour) % 24;
    const mi = Number(map.minute);
    return y * 100000000 + mo * 1000000 + d * 10000 + h * 100 + mi;
  } catch {
    const dt = new Date();
    return (
      dt.getFullYear() * 100000000 +
      (dt.getMonth() + 1) * 1000000 +
      dt.getDate() * 10000 +
      dt.getHours() * 100 +
      dt.getMinutes()
    );
  }
}

export function parseDeadlineNumericKey(deadlineStr) {
  const s = String(deadlineStr ?? '').trim();
  if (!s) return null;

  const isoLocal = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2}))?/);
  if (isoLocal && !/[Zz]|[+-]\d{2}:\d{2}$/.test(s)) {
    const y = Number(isoLocal[1]);
    const mo = Number(isoLocal[2]);
    const d = Number(isoLocal[3]);
    const h = isoLocal[4] != null ? Number(isoLocal[4]) : 23;
    const mi = isoLocal[5] != null ? Number(isoLocal[5]) : 59;
    return y * 100000000 + mo * 1000000 + d * 10000 + h * 100 + mi;
  }

  const parsed = new Date(s);
  if (Number.isNaN(parsed.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).formatToParts(parsed);
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    return (
      Number(map.year) * 100000000 +
      Number(map.month) * 1000000 +
      Number(map.day) * 10000 +
      (Number(map.hour) % 24) * 100 +
      Number(map.minute)
    );
  } catch {
    return (
      parsed.getFullYear() * 100000000 +
      (parsed.getMonth() + 1) * 1000000 +
      parsed.getDate() * 10000 +
      parsed.getHours() * 100 +
      parsed.getMinutes()
    );
  }
}

export function isDeadlinePassed(deadlineStr) {
  const key = parseDeadlineNumericKey(deadlineStr);
  if (!key) return false;
  return getNowISTNumericKey() > key;
}

export function formatDeadlineDisplay(deadlineStr) {
  const s = String(deadlineStr ?? '').trim();
  if (!s) return '';
  const isoLocal = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2}))?/);
  if (isoLocal && !/[Zz]|[+-]\d{2}:\d{2}$/.test(s)) {
    const d = new Date(
      Number(isoLocal[1]),
      Number(isoLocal[2]) - 1,
      Number(isoLocal[3]),
      isoLocal[4] != null ? Number(isoLocal[4]) : 18,
      isoLocal[5] != null ? Number(isoLocal[5]) : 0
    );
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    }
  }
  const parsed = new Date(s);
  if (Number.isNaN(parsed.getTime())) return s;
  return parsed.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

export function getSummitLockState(summit, program = null) {
  const deadlineRaw = summit?.registrationDeadline || summit?.deadline || '';
  const deadlinePassed = isDeadlinePassed(deadlineRaw);
  const isManuallyLocked = Boolean(program?.registrationLocked || summit?.registrationLocked);
  const reopened = Boolean(program?.reopenedAfterDeadline || summit?.reopenedAfterDeadline);
  const isDeadlineLocked = Boolean(deadlinePassed && !reopened);
  const isLocked = Boolean(isManuallyLocked || isDeadlineLocked);

  return {
    isLocked,
    isManuallyLocked,
    isDeadlineLocked,
    deadlinePassed,
    deadlineRaw,
    deadlineLabel: formatDeadlineDisplay(deadlineRaw),
    reason: isManuallyLocked
      ? 'Locked by Official'
      : isDeadlineLocked
        ? 'Deadline Passed'
        : 'Open'
  };
}

export function isLibraryProgramInSummit(libProg, existingSummitProgs = []) {
  if (!libProg) return true;
  const lpName = String(libProg.name || '').trim().toLowerCase();
  const lpSec = String(libProg.sectionId || 'thamheediyya').trim().toLowerCase();
  return (existingSummitProgs || []).some((p) => {
    if (p.libraryProgramId && p.libraryProgramId === libProg.id) return true;
    const pName = String(p.name || '').trim().toLowerCase();
    const pSec = String(p.sectionId || 'thamheediyya').trim().toLowerCase();
    return pName === lpName && (pSec === lpSec || pSec === 'both' || lpSec === 'both');
  });
}

export function buildMissingSummitProgramsFromLibrary({
  summit,
  programLibrary = [],
  existingSummitProgs = [],
  teams = [],
  fields = []
}) {
  if (!summit?.id) return [];
  const summitTime = getSummitEventTime(summit);
  const summitDate = cleanTimeString(summit.date || summit.startDate);
  const summitVenue = cleanTimeString(summit.venue);
  const nowTs = Date.now();

  return (programLibrary || [])
    .filter((lp) => lp && lp.name && !isLibraryProgramInSummit(lp, existingSummitProgs))
    .map((lp, idx) => {
      const sectionId = lp.sectionId || 'thamheediyya';
      const defaultAllowed = Number(lp.defaultAllowedPerTeam) || 1;
      const defaultAssigned = false;
      const teamAllocations = {};
      (teams || []).forEach((t) => {
        teamAllocations[t.id] = {
          assigned: defaultAssigned,
          allowedCount: defaultAllowed
        };
      });

      const fieldLoc = resolveFieldLocationFromSummit(lp, summit, fields);
      const resolvedVenue =
        fieldLoc || summitVenue || cleanTimeString(lp.location || lp.stage || lp.venue) || 'Auditorium';

      return {
        id: `p_${nowTs}_${idx}_${Math.random().toString(36).substring(2, 6)}`,
        summitId: summit.id,
        libraryProgramId: lp.id,
        name: lp.name,
        fieldId: lp.fieldId || fields?.[0]?.id || 'f_general',
        sectionId,
        type: lp.type || 'individual',
        stage: resolvedVenue,
        location: resolvedVenue,
        venue: resolvedVenue,
        hasCustomLocation: false,
        topic: cleanTimeString(lp.topic),
        date: summitDate,
        hasCustomDate: false,
        time: summitTime,
        hasCustomTime: false,
        maxMarks: Number(lp.maxMarks) || 10,
        defaultAllowedPerTeam: defaultAllowed,
        teamAllocations,
        assignedJudges: [],
        assignedJudgeIds: [],
        allowLeaderMarkEntry: false,
        enableDriveUpload: Boolean(lp.enableDriveUpload || lp.allowDriveUpload || lp.requiresDriveUpload),
        allowDriveUpload: Boolean(lp.enableDriveUpload || lp.allowDriveUpload || lp.requiresDriveUpload),
        requiresDriveUpload: Boolean(lp.enableDriveUpload || lp.allowDriveUpload || lp.requiresDriveUpload),
        registrationLocked: Boolean(summit.registrationLocked),
        status: 'open'
      };
    });
}

export function getSummitDateTimestamp(summit) {
  const raw = String(summit?.date || summit?.startDate || '').trim();
  if (!raw) return 0;
  const iso = raw.slice(0, 10);
  const ts = Date.parse(`${iso}T12:00:00Z`);
  if (!Number.isNaN(ts)) return ts;
  const fallback = Date.parse(raw);
  return Number.isNaN(fallback) ? 0 : fallback;
}

export function getSummitNumberFromName(summit) {
  const name = String(summit?.name || '');
  const match = name.match(/(\d+)\s*$/);
  return match ? Number(match[1]) : 0;
}

export function sortSummitsLatestFirst(summitsList = []) {
  return [...(summitsList || [])].sort((a, b) => {
    const da = getSummitDateTimestamp(a);
    const db = getSummitDateTimestamp(b);
    if (db !== da) return db - da;

    const ca = Date.parse(a?.createdAt || '') || 0;
    const cb = Date.parse(b?.createdAt || '') || 0;
    if (cb !== ca) return cb - ca;

    const na = getSummitNumberFromName(a);
    const nb = getSummitNumberFromName(b);
    if (nb !== na) return nb - na;

    return String(b?.name || '').localeCompare(String(a?.name || ''));
  });
}

export function getDefaultLatestSummit(summitsList = []) {
  const sorted = sortSummitsLatestFirst(summitsList);
  if (sorted.length === 0) return null;
  const active = sorted.find((s) => s?.status && s.status !== 'planned' && s.status !== 'cancelled');
  return active || sorted[0];
}

export function isMarkingOpen(summit = null, settings = null, judge = null) {
  if (judge && judge.allowMarkEditing === false) return false;
  if (summit) {
    if (summit.isMarkingClosed === true || summit.markingOpen === false) return false;
    if (summit.markingOpen === true || summit.isMarkingClosed === false) return true;
  }
  if (settings && settings.allowJudgeMarkEditing === false) return false;
  return true;
}

export function isSummitMarkingClosed(summit = null, settings = null, judge = null) {
  return !isMarkingOpen(summit, settings, judge);
}



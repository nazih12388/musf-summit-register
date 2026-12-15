/**
 * Shared eligibility rules separating Online Student Registration
 * from Official Desk Spot Registration.
 *
 * Closing online student registration (`isRegistrationOpen === false`)
 * blocks students from self-registering, while still allowing Wing/Executive/Admin
 * officials to register participants via Spot Registration unless the program
 * is completed or locked.
 */

export function canStudentSelfRegister(program) {
  if (!program) {
    return { ok: false, reason: 'Program not found.' };
  }
  if (program.status === 'completed' || program.status === 'locked') {
    return { ok: false, reason: 'Registration is closed because this program is completed.' };
  }
  if (program.isRegistrationOpen === false) {
    return { ok: false, reason: 'Online registration is closed for this program.' };
  }
  return { ok: true, reason: '' };
}

export function canOfficialSpotRegister(program, { autoEnableSpot = false } = {}) {
  if (!program) {
    return { ok: false, shouldEnableSpot: false, reason: 'Program not found.' };
  }
  if (program.status === 'completed' || program.status === 'locked') {
    return {
      ok: false,
      shouldEnableSpot: false,
      reason: 'Spot registration is closed because this program is completed or locked.'
    };
  }
  // Authorized officials can always perform spot desk registration
  // even if student online self-registration is closed.
  return {
    ok: true,
    shouldEnableSpot: Boolean(autoEnableSpot || !program.spotRegistrationOpen),
    reason: ''
  };
}

function parseProgramTimeToMinutes(timeStr) {
  const raw = String(timeStr || '').trim();
  if (!raw) return null;
  // If range like "10:00 AM - 12:00 PM", take the end time
  const parts = raw.split(/\s*(?:-|to|–)\s*/i);
  const target = parts[parts.length - 1]?.trim() || raw;
  const m = target.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/i);
  if (!m) return null;
  let hh = parseInt(m[1], 10);
  const mm = parseInt(m[2] || '0', 10);
  const ampm = m[3] ? m[3].toUpperCase() : '';
  if (ampm === 'PM' && hh < 12) hh += 12;
  if (ampm === 'AM' && hh === 12) hh = 0;
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

/**
 * Returns true if a sub-committee program is completed (either explicitly marked
 * completed or its scheduled date + time has already passed).
 */
export function isWingProgramCompleted(program, now = new Date()) {
  if (!program) return false;
  if (program.status === 'completed') return true;
  if (program.status === 'cancelled') return false;
  const dateStr = String(program.date || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;

  const [y, m, d] = dateStr.split('-').map(Number);
  const timeMins = parseProgramTimeToMinutes(program.endTime || program.time);
  const targetDt =
    timeMins != null
      ? new Date(y, m - 1, d, Math.floor(timeMins / 60), timeMins % 60, 0, 0)
      : new Date(y, m - 1, d, 23, 59, 59, 999);

  return now.getTime() >= targetDt.getTime();
}

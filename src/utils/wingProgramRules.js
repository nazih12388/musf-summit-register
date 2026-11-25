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
  if (!program.spotRegistrationOpen && !autoEnableSpot) {
    return {
      ok: false,
      shouldEnableSpot: false,
      reason: 'Spot registration is currently turned off. Turn on "Spot registration open" first.'
    };
  }
  return {
    ok: true,
    shouldEnableSpot: !program.spotRegistrationOpen && Boolean(autoEnableSpot),
    reason: ''
  };
}

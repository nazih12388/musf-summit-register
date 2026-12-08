/**
 * Determines whether a Firestore notification belongs to the given logged-in user.
 * - Personal / targeted notifications (targetStudentId, recipientId, or non-broadcast userId)
 *   are strictly visible ONLY to that matching student/user.
 * - General announcements (audience === 'all', isGeneral === true, or userId === 'all')
 *   are visible to all users.
 */
const BROADCAST_TARGETS = new Set(['all', 'students', 'leaders', 'judges', 'admin', 'convener', 'executive']);

export function isNotificationForUser(notif, user) {
  if (!notif || !user) return false;

  const targetId = notif.targetStudentId || notif.recipientId || notif.userId;
  const isExplicitPersonal =
    Boolean(notif.targetStudentId || notif.recipientId) ||
    (Boolean(targetId) && !BROADCAST_TARGETS.has(String(targetId).trim().toLowerCase()));

  if (isExplicitPersonal) {
    const userIds = [user.id, user.studentId, user.cicNo, user.username]
      .filter(Boolean)
      .map((v) => String(v).trim().toLowerCase());
    return userIds.includes(String(targetId).trim().toLowerCase());
  }

  if (notif.isGeneral || notif.audience === 'all' || !targetId || targetId === 'all') {
    return true;
  }

  const normalizedTarget = String(targetId).trim().toLowerCase();
  const roles = new Set(
    [user.role, user.activeRole, ...(Array.isArray(user.availableRoles) ? user.availableRoles : [])]
      .filter(Boolean)
      .map((r) => String(r).toLowerCase())
  );

  if (normalizedTarget === 'students') return roles.has('student');
  if (normalizedTarget === 'leaders') return roles.has('leader') || Boolean(user.isLeader);
  if (normalizedTarget === 'judges') return roles.has('judge');
  if (normalizedTarget === 'admin') return roles.has('admin');
  if (normalizedTarget === 'convener' || normalizedTarget === 'executive') {
    return roles.has(normalizedTarget);
  }
  return false;
}

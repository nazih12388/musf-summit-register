/**
 * Detects cross-wing date clashes from live Firestore wingPrograms.
 * Returns conflicting programs scheduled by OTHER wings on the same YYYY-MM-DD date.
 */
export function findCrossWingDateClashes({
  date,
  wingId,
  excludeProgramId = null,
  wingPrograms = [],
  wings = []
}) {
  const targetDate = String(date || '').trim().slice(0, 10);
  if (!targetDate) return [];

  const wingsMap = Object.fromEntries((wings || []).map((w) => [w.id, w]));

  return (wingPrograms || [])
    .filter((p) => {
      if (!p || p.id === excludeProgramId) return false;
      if (p.type === 'meeting' || p.status === 'cancelled') return false;
      const pDate = String(p.date || '').trim().slice(0, 10);
      if (pDate !== targetDate) return false;
      if (wingId && p.wingId === wingId) return false;
      return true;
    })
    .map((p) => {
      const w = wingsMap[p.wingId];
      return {
        id: p.id,
        title: p.title || p.name || 'Program',
        wingId: p.wingId,
        wingName: w?.name || w?.shortName || p.wingName || 'Another Wing',
        time: p.time || '',
        venue: p.venue || ''
      };
    });
}

export function formatDateClashMessage(clashes = [], date = '') {
  if (!Array.isArray(clashes) || clashes.length === 0) return '';
  if (clashes.length === 1) {
    const c = clashes[0];
    return `⚠️ Date Clash Warning: ${c.wingName} has already scheduled "${c.title}" on ${date || 'this date'}.`;
  }
  const summary = clashes.map((c) => `${c.wingName} ("${c.title}")`).join(', ');
  return `⚠️ Date Clash Warning: Other wings have already scheduled programs on ${date || 'this date'}: ${summary}.`;
}

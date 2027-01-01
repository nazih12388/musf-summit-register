import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { printHtmlDocument } from './printHelper.js';
import { getEffectiveProgramTime, getEffectiveProgramLocation } from './summitSchedule.js';

export function isMobileOrPwaPrintEnvironment() {
  if (typeof window === 'undefined') return false;
  const isStandalone = Boolean(
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.navigator?.standalone === true
  );
  const isSmallViewport = window.innerWidth < 900;
  const isTouchPhone = Boolean((window.navigator?.maxTouchPoints || 0) > 0 && window.innerWidth < 1024);
  return isStandalone || isSmallViewport || isTouchPhone;
}

export async function generateProgramListPdfBlob({
  contentHtml = '',
  styles = '',
  fileName = 'MUSF_Program_List.pdf'
}) {
  if (typeof document === 'undefined' || !contentHtml) return null;
  const host = document.createElement('div');
  host.style.cssText =
    'position:fixed;left:-12000px;top:0;width:210mm;background:#ffffff;z-index:-1;pointer-events:none;';
  host.innerHTML = `<style>${styles}</style>${contentHtml}`;
  document.body.appendChild(host);

  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    const sheets = Array.from(host.querySelectorAll('.pl-sheet'));
    const targets = sheets.length > 0 ? sheets : [host];
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true
    });

    for (let i = 0; i < targets.length; i++) {
      const canvas = await html2canvas(targets[i], {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false
      });
      const imgData = canvas.toDataURL('image/png');
      if (i > 0) pdf.addPage('a4', 'portrait');
      pdf.addImage(imgData, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
    }

    const blob = pdf.output('blob');
    const safeName = String(fileName || 'MUSF_Program_List.pdf')
      .replace(/[^\w.\- ]+/g, '_')
      .trim() || 'MUSF_Program_List.pdf';
    const finalName = safeName.toLowerCase().endsWith('.pdf') ? safeName : `${safeName}.pdf`;
    const file = new File([blob], finalName, { type: 'application/pdf' });
    return { pdf, blob, file, fileName: finalName };
  } finally {
    host.remove();
  }
}

export function resolveCleanSectionLabel(sectionId) {
  const s = String(sectionId || '').trim().toLowerCase();
  if (!s || s === 'all' || s === 'both') return 'Thamheediyya & Aliya';
  if (s.includes('aliya')) return 'Aliya';
  if (s.includes('thamheed')) return 'Thamheediyya';
  return 'Thamheediyya & Aliya';
}

function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cleanValue(val) {
  const s = String(val ?? '').trim();
  if (!s || /^(nill|nil|null|undefined|tbd|schedule tbd|n\/a|none|—|-)$/i.test(s)) return '';
  return s;
}

function toProperTitleCase(raw) {
  const s = cleanValue(raw);
  if (!s) return '';
  return s
    .split(/\s+/)
    .map((word) => {
      if (!word) return '';
      // Keep short Roman numerals or all-caps abbreviations like "II", "III", "A/V"
      if (/^(i|ii|iii|iv|v|vi)$/i.test(word)) return word.toUpperCase();
      if (/^\d+[a-z]*$/i.test(word)) return word.toUpperCase();
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

function formatDateGoldCaps(rawDate, fallbackDate = new Date()) {
  const cleaned = cleanValue(rawDate);
  let dateObj = null;
  if (cleaned) {
    const isoMatch = cleaned.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    const dmyMatch = cleaned.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (isoMatch) {
      dateObj = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    } else if (dmyMatch) {
      dateObj = new Date(Number(dmyMatch[3]), Number(dmyMatch[2]) - 1, Number(dmyMatch[1]));
    } else {
      const parsed = new Date(cleaned);
      if (!Number.isNaN(parsed.getTime())) dateObj = parsed;
    }
    if (!dateObj || Number.isNaN(dateObj.getTime())) {
      return cleaned.toUpperCase();
    }
  } else {
    dateObj = fallbackDate;
  }
  return dateObj
    .toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    })
    .toUpperCase();
}

function formatPrintedDate(dateObj = new Date()) {
  return dateObj.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

function formatTimeLabel(rawTime) {
  const cleaned = cleanValue(rawTime);
  if (!cleaned) return '';
  return cleaned.replace(/\b(am|pm)\b/gi, (m) => m.toUpperCase());
}

function getProgramSkillLabel(prog, fieldsMap = {}) {
  return (
    prog?.skill ||
    prog?.category ||
    fieldsMap?.[prog?.fieldId]?.name ||
    prog?.fieldName ||
    ''
  );
}

function matchesSkillFilter(prog, skillFilter, fieldsMap = {}) {
  if (!skillFilter || skillFilter === 'all') return true;
  const target = String(skillFilter).trim().toLowerCase();
  const candidates = [
    prog?.skill,
    prog?.category,
    prog?.fieldId,
    prog?.fieldName,
    fieldsMap?.[prog?.fieldId]?.name
  ]
    .filter(Boolean)
    .map((v) => String(v).trim().toLowerCase());
  return candidates.includes(target);
}

function isTeamAssignedOnProgram(prog, teamId) {
  const allocMap = prog?.teamAllocations;
  if (!allocMap || typeof allocMap !== 'object') return true;
  const vals = Object.values(allocMap);
  if (vals.length === 0) return true;
  return allocMap[teamId]?.assigned === true;
}

function hasAnyTeamAssignedOnProgram(prog, teams = []) {
  const allocMap = prog?.teamAllocations;
  if (!allocMap || typeof allocMap !== 'object') return true;
  const vals = Object.values(allocMap);
  if (vals.length === 0) return true;
  if (teams && teams.length > 0) {
    return teams.some((t) => allocMap[t.id]?.assigned === true);
  }
  return vals.some((a) => a?.assigned === true);
}

function getSavedTeamColor(team) {
  const c = String(team?.color || '').trim();
  if (c) return c;
  const n = String(team?.name || team?.id || '').toLowerCase();
  if (n.includes('team b') || n === 'b' || n === 'team_b' || n === 'teamb') return '#0E9F6E';
  if (n.includes('team c') || n === 'c' || n === 'team_c' || n === 'teamc') return '#E07B00';
  return '#1E6FD9';
}

function resolvePrintMembers(entry, students = []) {
  const isPlaceholderName = (name) => {
    if (!name) return false;
    const trimmed = String(name).trim();
    return /^team\s+/i.test(trimmed) || /ensemble/i.test(trimmed);
  };
  const seen = new Set();
  const list = [];
  const addCandidate = (cand) => {
    if (!cand) return;
    const sid = typeof cand === 'string' ? cand : cand.id || cand.studentId;
    const found = sid ? (students || []).find((s) => s.id === sid) : null;
    const obj = found || (typeof cand === 'object' ? cand : null);
    if (!obj || isPlaceholderName(obj.name)) return;
    const key = obj.id || sid || obj.cicNo;
    if (!key || seen.has(key)) return;
    seen.add(key);
    list.push(obj);
  };
  if (entry.studentId) addCandidate(entry.studentId);
  if (Array.isArray(entry.memberIds)) entry.memberIds.forEach(addCandidate);
  if (Array.isArray(entry.studentIds)) entry.studentIds.forEach(addCandidate);
  if (Array.isArray(entry.members)) entry.members.forEach(addCandidate);
  if (Array.isArray(entry.participants)) entry.participants.forEach(addCandidate);
  return list;
}

function resolveParticipantLineForTeam(prog, teamObj, entries = [], students = []) {
  const teamId = teamObj?.id;
  const tColor = getSavedTeamColor(teamObj);
  const progEntries = (entries || []).filter(
    (e) => e.programId === prog.id && (!teamId || e.teamId === teamId)
  );

  if (progEntries.length === 0) {
    return {
      html: `<div class="pl-part-line pl-not-nominated" style="color:${esc(tColor)};">Not nominated yet</div>`,
      topics: []
    };
  }

  const lines = [];
  const topics = [];

  progEntries.forEach((entry) => {
    const tp = cleanValue(entry.topic || entry.assignedTopic);
    if (tp && !topics.includes(tp)) topics.push(tp);

    const members = resolvePrintMembers(entry, students);
    if (members.length > 0) {
      const formattedMembers = members
        .map((m) => {
          const nm = cleanValue(m.name) || 'Student';
          const cic = cleanValue(m.cicNo);
          return cic ? `${esc(nm)} (${esc(cic)})` : esc(nm);
        })
        .join(', ');
      lines.push(`<div class="pl-part-line" style="color:${esc(tColor)};">${formattedMembers}</div>`);
    } else {
      const fallbackName = cleanValue(entry.studentName || entry.participantName);
      const cic = cleanValue(entry.cicNo || entry.cic);
      if (fallbackName && !/^team\s+/i.test(fallbackName) && !/ensemble/i.test(fallbackName)) {
        const label = cic ? `${esc(fallbackName)} (${esc(cic)})` : esc(fallbackName);
        lines.push(`<div class="pl-part-line" style="color:${esc(tColor)};">${label}</div>`);
      } else {
        lines.push(`<div class="pl-part-line pl-not-nominated" style="color:${esc(tColor)};">Not nominated yet</div>`);
      }
    }
  });

  return {
    html: lines.join(''),
    topics
  };
}

export const PROGRAM_LIST_PRINT_STYLES = `
  @page {
    size: A4 portrait;
    margin: 0;
  }
  .pl-doc {
    font-family: 'Noto Sans Malayalam', 'Kartika', 'Nirmala UI', 'Manjari', 'Meera', Helvetica, Arial, -apple-system, BlinkMacSystemFont, sans-serif !important;
    color: #1B2733 !important;
    background: #ffffff !important;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  .pl-sheet {
    width: 210mm;
    height: 296.2mm;
    position: relative;
    background: #ffffff !important;
    overflow: hidden;
    box-sizing: border-box;
    page-break-after: always;
    break-after: page;
  }
  .pl-sheet:last-child {
    page-break-after: auto;
    break-after: auto;
  }
  .pl-header-p1 {
    width: 100%;
    min-height: 25mm;
    background: #0F2A4A !important;
    border-bottom: 1.5mm solid #C9A227 !important;
    padding: 4mm 14mm 3.5mm 14mm;
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 12px;
    box-sizing: border-box;
  }
  .pl-header-eyebrow {
    font-size: 8pt;
    font-weight: 700;
    color: #FFFFFF !important;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    margin: 0 0 2px 0;
    line-height: 1.2;
  }
  .pl-header-title {
    font-size: 18pt;
    font-weight: 800;
    color: #FFFFFF !important;
    margin: 0;
    line-height: 1.1;
  }
  .pl-header-subtitle {
    font-size: 8.5pt;
    color: #C9D6E8 !important;
    margin: 2px 0 0 0;
    font-weight: 400;
    line-height: 1.2;
  }
  .pl-header-right {
    text-align: right;
    flex-shrink: 0;
  }
  .pl-header-date {
    font-size: 9.5pt;
    font-weight: 800;
    color: #C9A227 !important;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    line-height: 1.2;
  }
  .pl-header-submeta {
    font-size: 8pt;
    color: #C9D6E8 !important;
    margin-top: 2px;
    line-height: 1.25;
  }
  .pl-header-slim {
    width: 100%;
    background: #0F2A4A !important;
    border-bottom: 1.5px solid #C9A227 !important;
    padding: 3mm 14mm;
    display: flex;
    justify-content: space-between;
    align-items: center;
    box-sizing: border-box;
  }
  .pl-header-slim-left {
    font-size: 8.5pt;
    font-weight: 700;
    color: #FFFFFF !important;
    letter-spacing: 0.02em;
  }
  .pl-header-slim-right {
    font-size: 8pt;
    font-weight: 700;
    color: #C9A227 !important;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .pl-body {
    padding: 3.5mm 14mm 0 14mm;
    width: 100%;
    box-sizing: border-box;
  }
  .pl-toc-box {
    width: 100%;
    border: 1px solid #C9A227 !important;
    background: #FFFBEF !important;
    padding: 5px 8px;
    margin-bottom: 5px;
    box-sizing: border-box;
  }
  .pl-toc-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 3px;
    font-size: 7pt;
    font-weight: 800;
    color: #0F2A4A !important;
    text-transform: uppercase;
    letter-spacing: 0.07em;
  }
  .pl-toc-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 2px 10px;
  }
  .pl-toc-item {
    font-size: 7.4pt;
    color: #1B2733 !important;
    display: flex;
    justify-content: space-between;
    gap: 6px;
    border-bottom: 0.4px dashed #E2D5A5 !important;
    padding: 1.5px 0;
  }
  .pl-toc-item-name {
    font-weight: 700;
    color: #0F2A4A !important;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .pl-toc-item-meta {
    color: #5B6B7C !important;
    flex-shrink: 0;
  }
  .pl-team-legend {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    font-size: 7.8pt;
    color: #1B2733 !important;
    margin: 3px 0 5px 0;
    padding: 0;
  }
  .pl-team-legend-label {
    color: #8A97A6 !important;
    font-weight: 700;
  }
  .pl-team-legend-item {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-weight: 700;
  }
  .pl-team-swatch {
    display: inline-block;
    width: 9px;
    height: 9px;
    border-radius: 1.5px;
    flex-shrink: 0;
  }
  .pl-venue-group {
    margin-bottom: 5px;
  }
  .pl-venue-bar {
    width: 100%;
    background: #0F2A4A !important;
    border-bottom: 1.5px solid #C9A227 !important;
    padding: 4px 8px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    box-sizing: border-box;
    page-break-after: avoid;
    break-after: avoid;
  }
  .pl-venue-left {
    display: flex;
    align-items: baseline;
    gap: 6px;
  }
  .pl-venue-num {
    color: #C9A227 !important;
    font-weight: 800;
    font-size: 8.6pt;
  }
  .pl-venue-title {
    color: #FFFFFF !important;
    font-weight: 800;
    font-size: 8.6pt;
    letter-spacing: 0.02em;
  }
  .pl-venue-right {
    display: flex;
    align-items: baseline;
    gap: 4px;
    flex-shrink: 0;
  }
  .pl-time-kicker {
    color: #C9D6E8 !important;
    font-size: 6.8pt;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }
  .pl-time-val {
    color: #FFFFFF !important;
    font-size: 8pt;
    font-weight: 800;
  }
  .pl-table {
    width: 182mm !important;
    table-layout: fixed;
    border-collapse: collapse !important;
    border: 0.6px solid #D5DDE8 !important;
    margin: 0 !important;
  }
  .pl-table thead {
    display: table-header-group !important;
  }
  .pl-table thead th {
    background: #E6ECF5 !important;
    color: #0F2A4A !important;
    font-size: 7pt;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    padding: 3.5px 5px;
    text-align: left;
    border: none !important;
    border-bottom: 1.2px solid #C9A227 !important;
  }
  .pl-table tbody tr {
    page-break-inside: avoid !important;
    break-inside: avoid !important;
  }
  .pl-table tbody td {
    padding: 3.2px 5px;
    vertical-align: middle !important;
    border: none !important;
    border-bottom: 0.4px solid #D5DDE8 !important;
    word-wrap: break-word;
    overflow-wrap: break-word;
  }
  .pl-table tbody tr:nth-child(even) td {
    background: #F4F7FB !important;
  }
  .pl-cell-program {
    color: #0F2A4A !important;
    font-weight: 700;
    font-size: 8.3pt;
    line-height: 1.22;
  }
  .pl-prog-num {
    color: #8A97A6 !important;
    font-weight: 700;
    margin-right: 3px;
  }
  .pl-cell-participant {
    font-size: 8pt;
    line-height: 1.24;
  }
  .pl-part-line {
    font-weight: 700;
    margin-bottom: 1px;
  }
  .pl-part-line:last-child {
    margin-bottom: 0;
  }
  .pl-part-line.pl-not-nominated {
    font-style: italic;
    font-weight: 500;
  }
  .pl-cell-topic {
    color: #1B2733 !important;
    font-weight: 400;
    font-size: 7.9pt;
    line-height: 1.22;
  }
  .pl-footer {
    position: absolute;
    bottom: 6.5mm;
    left: 14mm;
    right: 14mm;
    border-top: 0.6px solid #D5DDE8 !important;
    padding-top: 4px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 7.5pt;
    color: #8A97A6 !important;
  }
`;

const LEGACY_CREDENTIAL_STYLES = `
  @page {
    size: A4 portrait;
    margin: 12mm 12mm 14mm 12mm;
  }
  .pl-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    border-bottom: 2px solid #0F2A4A;
    padding-bottom: 10px;
    margin-bottom: 14px;
  }
  .pl-title { font-size: 16pt; font-weight: 800; color: #0F2A4A; margin: 0; }
  .pl-sub { font-size: 9.5pt; color: #475569; margin: 3px 0 0 0; }
  .pl-meta { text-align: right; font-size: 9pt; color: #475569; }
`;

function renderTableColGroupAndHead() {
  return `
    <colgroup>
      <col style="width:58mm;" />
      <col style="width:70mm;" />
      <col style="width:54mm;" />
    </colgroup>
    <thead>
      <tr>
        <th>PROGRAM</th>
        <th>PARTICIPANT</th>
        <th>TOPIC</th>
      </tr>
    </thead>
  `;
}

function buildVenueGroups({
  scopedPrograms = [],
  masterPrograms = [],
  entries = [],
  students = [],
  teams = [],
  fields = [],
  targetTeamId = null,
  summit = null
}) {
  const fieldsMap = Object.fromEntries((fields || []).map((f) => [f.id, f]));
  const masterNumMap = new Map();
  (masterPrograms && masterPrograms.length > 0 ? masterPrograms : scopedPrograms).forEach((p, idx) => {
    const explicit = cleanValue(p?.programNo ?? p?.slNo ?? p?.number);
    masterNumMap.set(p.id, explicit || String(idx + 1));
  });

  const venueMap = new Map();
  let seqNo = 0;
  scopedPrograms.forEach((prog) => {
    const isProgOn = targetTeamId
      ? isTeamAssignedOnProgram(prog, targetTeamId)
      : hasAnyTeamAssignedOnProgram(prog, teams);
    if (!isProgOn) return;

    const rawField = cleanValue(getProgramSkillLabel(prog, fieldsMap)) || 'General';
    const fieldTitle = rawField.toUpperCase();
    const rawVenue =
      cleanValue(getEffectiveProgramLocation(prog, summit, fields)) ||
      'Main Venue';
    const venueTitle = toProperTitleCase(rawVenue) || 'Main Venue';
    const timeLabel = formatTimeLabel(getEffectiveProgramTime(prog, summit));
    const groupKey = `${fieldTitle.toLowerCase()}__${venueTitle.toLowerCase()}__${timeLabel.toLowerCase()}`;
    if (!venueMap.has(groupKey)) {
      venueMap.set(groupKey, {
        fieldTitle,
        venueTitle,
        timeLabel,
        rows: []
      });
    }

    seqNo += 1;
    const masterNo = String(seqNo);
    const progName = cleanValue(prog.name || prog.title) || 'Program';

    let participantHtml = '';
    const collectedTopics = [];
    const baseTopic = cleanValue(prog.topic);
    if (baseTopic) collectedTopics.push(baseTopic);

    if (targetTeamId) {
      const tObj = (teams || []).find((t) => t.id === targetTeamId) || { id: targetTeamId, name: 'Team' };
      const res = resolveParticipantLineForTeam(prog, tObj, entries, students);
      participantHtml = res.html;
      res.topics.forEach((tp) => {
        if (!collectedTopics.includes(tp)) collectedTopics.push(tp);
      });
    } else {
      const assignedTeams = (teams || []).filter((t) => isTeamAssignedOnProgram(prog, t.id));
      if (assignedTeams.length === 0) return;
      const partLines = assignedTeams.map((t) => {
        const res = resolveParticipantLineForTeam(prog, t, entries, students);
        res.topics.forEach((tp) => {
          if (!collectedTopics.includes(tp)) collectedTopics.push(tp);
        });
        return res.html;
      });
      participantHtml =
        partLines.join('') ||
        `<div class="pl-part-line pl-not-nominated" style="color:#8A97A6;">Not nominated yet</div>`;
    }

    const topicText = collectedTopics.join(' / ');
    venueMap.get(groupKey).rows.push({
      masterNumSort: seqNo,
      progName,
      participantHtml,
      topicText
    });
  });

  let displaySeq = 0;
  return Array.from(venueMap.values())
    .filter((vg) => vg.rows.length > 0)
    .map((vg, vIdx) => {
      vg.rows.sort((a, b) => a.masterNumSort - b.masterNumSort);
      const rowsHtml = vg.rows.map((r) => {
        displaySeq += 1;
        const noStr = String(displaySeq);
        return `
      <tr class="pl-row" data-no="${esc(noStr)}">
        <td class="pl-cell-program"><span class="pl-prog-num">${esc(noStr)}.</span>${esc(r.progName)}</td>
        <td class="pl-cell-participant">${r.participantHtml}</td>
        <td class="pl-cell-topic">${r.topicText ? esc(r.topicText) : ''}</td>
      </tr>
    `;
      });
      return {
        venueNo: String(vIdx + 1).padStart(2, '0'),
        fieldTitle: vg.fieldTitle,
        venueTitle: vg.venueTitle,
        timeLabel: vg.timeLabel,
        rows: rowsHtml
      };
    });
}

function renderVenueBarHtml(vg) {
  const headingText = vg.fieldTitle
    ? `${vg.fieldTitle} • ${vg.venueTitle}`
    : vg.venueTitle;
  return `
    <div class="pl-venue-bar">
      <div class="pl-venue-left">
        <span class="pl-venue-num">${esc(vg.venueNo)}</span>
        <span class="pl-venue-title">${esc(headingText)}</span>
      </div>
      ${
        vg.timeLabel
          ? `<div class="pl-venue-right"><span class="pl-time-kicker">TIME</span><span class="pl-time-val">${esc(vg.timeLabel)}</span></div>`
          : ''
      }
    </div>
  `;
}

function paginateVenueGroupsDom(venueGroups, topBlockHtmlP1, slimHeaderHtml, printedDate) {
  if (typeof document === 'undefined' || !document.body) {
    // Headless / Node fallback pagination (approx 22 compact rows on p1, 30 on subsequent pages)
    const pages = [];
    let currentSections = [];
    let remainingCapacity = 22;

    const flushPage = () => {
      pages.push(currentSections);
      currentSections = [];
      remainingCapacity = 30;
    };

    venueGroups.forEach((vg) => {
      const rows = vg.rows;
      if (rows.length === 0) return;
      let startIdx = 0;
      while (startIdx < rows.length) {
        if (remainingCapacity < 3) flushPage();
        const takeCount = Math.max(1, Math.min(rows.length - startIdx, remainingCapacity - 2));
        currentSections.push({
          ...vg,
          rows: rows.slice(startIdx, startIdx + takeCount)
        });
        remainingCapacity -= takeCount + 2;
        startIdx += takeCount;
        if (startIdx < rows.length) flushPage();
      }
    });

    if (currentSections.length > 0 || pages.length === 0) {
      pages.push(currentSections);
    }
    return pages;
  }

  // Exact DOM height measurement matching print CSS at 210mm x 297mm
  const host = document.createElement('div');
  host.style.cssText =
    'position:fixed;left:-10000px;top:0;width:210mm;visibility:hidden;pointer-events:none;z-index:-1;background:#fff;';
  host.innerHTML = `<style>${PROGRAM_LIST_PRINT_STYLES}</style>`;

  const a4Probe = document.createElement('div');
  a4Probe.style.cssText = 'height:297mm;width:1mm;position:absolute;top:0;left:0;';
  host.appendChild(a4Probe);

  const measureRoot = document.createElement('div');
  measureRoot.className = 'pl-doc';
  measureRoot.style.width = '210mm';
  host.appendChild(measureRoot);
  document.body.appendChild(host);

  try {
    const pageTotalPx = a4Probe.getBoundingClientRect().height || 1122.5;
    // Measure p1 top chrome + slim p2 top chrome + footer chrome
    measureRoot.innerHTML = `
      <div id="m-p1">${topBlockHtmlP1}</div>
      <div id="m-slim">${slimHeaderHtml}</div>
      <div id="m-footer" class="pl-footer" style="position:static;margin:0 14mm;">
        <span>musf-wafy-union.web.app</span>
        <span>MUSF Union &bull; Printed ${esc(printedDate)} &nbsp;&nbsp;&nbsp; Page 1 of 1</span>
      </div>
    `;
    const p1TopPx = measureRoot.querySelector('#m-p1').getBoundingClientRect().height || 220;
    const slimTopPx = measureRoot.querySelector('#m-slim').getBoundingClientRect().height || 40;
    const footerPx = measureRoot.querySelector('#m-footer').getBoundingClientRect().height || 26;

    // 4.5mm body top padding (~17px) + ~28px bottom safety before footer line
    const bodyTopPadPx = 18;
    const footerBufferPx = footerPx + 32;
    const p1BodyBudget = Math.max(200, pageTotalPx - p1TopPx - bodyTopPadPx - footerBufferPx);
    const pNBodyBudget = Math.max(300, pageTotalPx - slimTopPx - bodyTopPadPx - footerBufferPx);

    // Measure every venue bar, thead, and tr exact pixel heights
    measureRoot.innerHTML = venueGroups
      .map(
        (vg, gIdx) => `
      <div class="pl-body" data-g="${gIdx}">
        <div class="pl-venue-group">
          ${renderVenueBarHtml(vg)}
          <table class="pl-table">
            ${renderTableColGroupAndHead()}
            <tbody>${vg.rows.join('')}</tbody>
          </table>
        </div>
      </div>
    `
      )
      .join('');

    const measuredGroups = venueGroups.map((vg, gIdx) => {
      const grpEl = measureRoot.querySelector(`[data-g="${gIdx}"] .pl-venue-group`);
      const barPx = grpEl.querySelector('.pl-venue-bar').getBoundingClientRect().height || 28;
      const theadPx = grpEl.querySelector('thead').getBoundingClientRect().height || 22;
      const trEls = Array.from(grpEl.querySelectorAll('tbody tr'));
      const rowHeights = trEls.map((tr) => tr.getBoundingClientRect().height || 26);
      return {
        vg,
        headerBlockPx: barPx + theadPx + 10, // +8px margin-bottom + border slack
        rowHeights
      };
    });

    const pages = [];
    let curPageSections = [];
    let usedPx = 0;
    let curBudget = p1BodyBudget;

    const pushCurrentPage = () => {
      pages.push(curPageSections);
      curPageSections = [];
      usedPx = 0;
      curBudget = pNBodyBudget;
    };

    measuredGroups.forEach(({ vg, headerBlockPx, rowHeights }) => {
      if (vg.rows.length === 0) return;
      let rowIdx = 0;
      while (rowIdx < vg.rows.length) {
        const firstRowPx = rowHeights[rowIdx] || 26;
        // Keep venue heading bar + thead + AT LEAST first row together
        if (curPageSections.length > 0 && usedPx + headerBlockPx + firstRowPx > curBudget) {
          pushCurrentPage();
        }
        const chunkRows = [];
        usedPx += headerBlockPx;
        while (rowIdx < vg.rows.length) {
          const rPx = rowHeights[rowIdx] || 26;
          if (chunkRows.length > 0 && usedPx + rPx > curBudget) {
            break;
          }
          chunkRows.push(vg.rows[rowIdx]);
          usedPx += rPx;
          rowIdx++;
        }
        curPageSections.push({
          venueNo: vg.venueNo,
          fieldTitle: vg.fieldTitle,
          venueTitle: vg.venueTitle,
          timeLabel: vg.timeLabel,
          rows: chunkRows
        });
        if (rowIdx < vg.rows.length) {
          pushCurrentPage();
        }
      }
    });

    if (curPageSections.length > 0 || pages.length === 0) {
      pages.push(curPageSections);
    }

    return pages;
  } finally {
    host.remove();
  }
}

/**
 * Generates paginated A4 HTML sheets for the redesigned Program List print layout.
 */
export function buildProgramListPrintHtml({
  summit = null,
  scopedPrograms = [],
  masterPrograms = [],
  entries = [],
  students = [],
  teams = [],
  fields = [],
  skillFilter = 'all',
  sectionFilter = 'all',
  targetTeamId = null,
  leaderName = ''
}) {
  const fieldsMap = Object.fromEntries((fields || []).map((f) => [f.id, f]));
  const activeFieldRaw =
    skillFilter && skillFilter !== 'all'
      ? fieldsMap?.[skillFilter]?.name || skillFilter
      : '';
  const activeFieldLabel = cleanValue(activeFieldRaw).toUpperCase();

  // Resolve clean section label ("Thamheediyya" or "Aliya")
  let resolvedSectionLabel = '';
  if (sectionFilter && sectionFilter !== 'all') {
    resolvedSectionLabel = resolveCleanSectionLabel(sectionFilter);
  } else if (scopedPrograms && scopedPrograms.length > 0) {
    const distinctSecs = Array.from(
      new Set(
        scopedPrograms
          .map((p) => String(p.sectionId || '').toLowerCase())
          .filter((s) => s && s !== 'both')
      )
    );
    if (distinctSecs.length === 1) {
      resolvedSectionLabel = resolveCleanSectionLabel(distinctSecs[0]);
    } else if (distinctSecs.length > 1) {
      resolvedSectionLabel = 'Thamheediyya & Aliya';
    }
  }

  const printedDate = formatPrintedDate(new Date());
  const headerDateCaps = formatDateGoldCaps(summit?.date || summit?.startDate, new Date());
  const summitNameClean = cleanValue(summit?.name);
  const bigTitleText = summitNameClean ? `${summitNameClean} Program List` : 'Program List';
  const slimTitleText = summitNameClean
    ? `MUSF Union | ${summitNameClean} Program List`
    : 'MUSF Union | Program List';

  const cleanVenueMeta = cleanValue(summit?.venue);
  const cleanLeaderMeta = targetTeamId ? cleanValue(leaderName) : '';
  const targetTeamObj = targetTeamId
    ? (teams || []).find((t) => t.id === targetTeamId) || { id: targetTeamId, name: 'Team' }
    : null;
  const legendTeams = targetTeamObj ? [targetTeamObj] : teams || [];

  const rightSubMetaLines = [
    resolvedSectionLabel ? esc(resolvedSectionLabel) : null,
    targetTeamObj ? esc(targetTeamObj.name) : null,
    cleanLeaderMeta ? `Leader: ${esc(cleanLeaderMeta)}` : null,
    cleanVenueMeta ? esc(toProperTitleCase(cleanVenueMeta)) : null
  ].filter(Boolean);

  const page1HeaderHtml = `
    <div class="pl-header-p1">
      <div>
        <div class="pl-header-eyebrow">MUSF UNION | FINE ARTS</div>
        <h1 class="pl-header-title">${esc(bigTitleText)}</h1>
        <p class="pl-header-subtitle">Programme schedule${resolvedSectionLabel ? ` &bull; ${esc(resolvedSectionLabel)}` : ''}${activeFieldLabel ? ` &bull; ${esc(activeFieldLabel)}` : ''}</p>
      </div>
      <div class="pl-header-right">
        <div class="pl-header-date">${esc(headerDateCaps)}</div>
        ${
          rightSubMetaLines.length > 0
            ? `<div class="pl-header-submeta">${rightSubMetaLines.join(' &bull; ')}</div>`
            : ''
        }
      </div>
    </div>
  `;

  const slimHeaderHtml = `
    <div class="pl-header-slim">
      <div class="pl-header-slim-left">${esc(slimTitleText)}${resolvedSectionLabel ? ` &bull; ${esc(resolvedSectionLabel)}` : ''}</div>
      <div class="pl-header-slim-right">${esc(headerDateCaps)}</div>
    </div>
  `;

  const venueGroups = buildVenueGroups({
    scopedPrograms,
    masterPrograms,
    entries,
    students,
    teams,
    fields,
    targetTeamId,
    summit
  });

  const tocHtml = venueGroups.length > 0
    ? `
      <div class="pl-toc-box">
        <div class="pl-toc-head">
          <span>Table of Contents</span>
          <span>${esc(resolvedSectionLabel || 'All Sections')}${activeFieldLabel ? ` &bull; ${esc(activeFieldLabel)}` : ''}</span>
        </div>
        <div class="pl-toc-grid">
          ${venueGroups
            .map(
              (vg) => `
              <div class="pl-toc-item">
                <span class="pl-toc-item-name">${esc(vg.venueNo)}. ${esc(vg.fieldTitle || 'GENERAL')} (${esc(vg.venueTitle)})</span>
                <span class="pl-toc-item-meta">${esc(vg.timeLabel || '')}${vg.timeLabel ? ' &bull; ' : ''}${vg.rows.length} items</span>
              </div>
            `
            )
            .join('')}
        </div>
      </div>
    `
    : '';

  const legendItemsHtml = legendTeams
    .map((t) => {
      const tColor = getSavedTeamColor(t);
      return `
        <span class="pl-team-legend-item" style="color:${esc(tColor)};">
          <span class="pl-team-swatch" style="background:${esc(tColor)};"></span>
          <span>${esc(t.name)}</span>
        </span>
      `;
    })
    .join('');

  const p1FieldAndLegendHtml = `
    <div class="pl-body" style="padding-bottom:0;">
      ${tocHtml}
      <div class="pl-team-legend">
        <span class="pl-team-legend-label">Team colour:</span>
        ${legendItemsHtml}
      </div>
    </div>
  `;

  if (venueGroups.length === 0) {
    return `
      <div class="pl-doc">
        <div class="pl-sheet">
          ${page1HeaderHtml}
          ${p1FieldAndLegendHtml}
          <div class="pl-body" style="padding-top:0;">
            <table class="pl-table">
              ${renderTableColGroupAndHead()}
              <tbody>
                <tr>
                  <td colspan="3" style="text-align:center;color:#8A97A6;padding:18px;font-style:italic;">
                    No programs found for this selection.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="pl-footer">
            <span>musf-wafy-union.web.app</span>
            <span>MUSF Union &bull; Printed ${esc(printedDate)} &nbsp;&nbsp;&nbsp; Page 1 of 1</span>
          </div>
        </div>
      </div>
    `;
  }

  const pages = paginateVenueGroupsDom(
    venueGroups,
    page1HeaderHtml + p1FieldAndLegendHtml,
    slimHeaderHtml,
    printedDate
  );

  const totalPages = pages.length;
  const pagesHtml = pages
    .map((sectionsOnPage, pageIdx) => {
      const isFirst = pageIdx === 0;
      const topHtml = isFirst ? `${page1HeaderHtml}${p1FieldAndLegendHtml}` : slimHeaderHtml;
      const groupsHtml = sectionsOnPage
        .map(
          (sec) => `
          <div class="pl-venue-group">
            ${renderVenueBarHtml(sec)}
            <table class="pl-table">
              ${renderTableColGroupAndHead()}
              <tbody>${sec.rows.join('')}</tbody>
            </table>
          </div>
        `
        )
        .join('');

      return `
        <div class="pl-sheet">
          ${topHtml}
          <div class="pl-body" style="${isFirst ? 'padding-top:0;' : ''}">
            ${groupsHtml}
          </div>
          <div class="pl-footer">
            <span>musf-wafy-union.web.app</span>
            <span>MUSF Union &bull; Printed ${esc(printedDate)} &nbsp;&nbsp;&nbsp; Page ${pageIdx + 1} of ${totalPages}</span>
          </div>
        </div>
      `;
    })
    .join('');

  return `<div class="pl-doc">${pagesHtml}</div>`;
}

/**
 * Generates and prints a clean A4 Program List for a Team Leader.
 */
export function printTeamLeaderProgramList({
  team,
  leaderName,
  summit = null,
  programs = [],
  entries = [],
  students = [],
  summits = [],
  fields = [],
  skillFilter = 'all',
  previewOnly = false
}) {
  const teamId = team?.id;
  const defaultSummitId = summits?.[0]?.id || summit?.id || 'summit1';
  const fieldsMap = Object.fromEntries((fields || []).map((f) => [f.id, f]));
  const assignedPrograms = (programs || []).filter((p) => {
    if (summit?.id && (p.summitId || defaultSummitId) !== summit.id) return false;
    if (!matchesSkillFilter(p, skillFilter, fieldsMap)) return false;
    return isTeamAssignedOnProgram(p, teamId);
  });

  const contentHtml = buildProgramListPrintHtml({
    summit,
    scopedPrograms: assignedPrograms,
    masterPrograms: programs,
    entries,
    students,
    teams: team ? [team] : [],
    fields,
    skillFilter,
    targetTeamId: teamId,
    leaderName
  });

  const docTitle = `${summit?.name ? `${summit.name} - ` : ''}${team?.name || 'Team'} - Program List`;
  if ((previewOnly || isMobileOrPwaPrintEnvironment()) && typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('musf:open-program-list-pdf', {
        detail: {
          title: docTitle,
          contentHtml,
          styles: PROGRAM_LIST_PRINT_STYLES,
          fileName: `${docTitle}.pdf`
        }
      })
    );
    return true;
  }

  return printHtmlDocument({
    title: docTitle,
    contentHtml,
    styles: PROGRAM_LIST_PRINT_STYLES,
    orientation: 'portrait'
  });
}

/**
 * Generates and prints a clean A4 Program List for Fine Arts Members / Convenors / Executives.
 * Supports filterMode: 'all' | 'team' | 'section'
 */
export function printFineArtsProgramList({
  summit = null,
  programs = [],
  entries = [],
  students = [],
  teams = [],
  summits = [],
  fields = [],
  filterMode = 'all',
  filterValue = 'all',
  skillFilter = 'all',
  previewOnly = false
}) {
  const defaultSummitId = summits?.[0]?.id || summit?.id || 'summit1';
  const fieldsMap = Object.fromEntries((fields || []).map((f) => [f.id, f]));

  const scopedPrograms = (programs || []).filter((p) => {
    if (summit?.id && (p.summitId || defaultSummitId) !== summit.id) return false;
    if (!matchesSkillFilter(p, skillFilter, fieldsMap)) return false;
    if (filterMode === 'section' && filterValue && filterValue !== 'all') {
      if (!(p.sectionId === filterValue || p.sectionId === 'both')) return false;
      return hasAnyTeamAssignedOnProgram(p, teams);
    }
    if (filterMode === 'team' && filterValue && filterValue !== 'all') {
      return isTeamAssignedOnProgram(p, filterValue);
    }
    return hasAnyTeamAssignedOnProgram(p, teams);
  });

  const targetTeamId =
    filterMode === 'team' && filterValue && filterValue !== 'all' ? filterValue : null;

  let leaderName = '';
  if (targetTeamId) {
    const tObj = (teams || []).find((t) => t.id === targetTeamId);
    const lSt =
      (students || []).find((s) => s.id === (tObj?.leader1Id || tObj?.leaderId)) ||
      (students || []).find((s) => s.teamId === targetTeamId && s.isLeader);
    leaderName = lSt?.name || '';
  }

  const contentHtml = buildProgramListPrintHtml({
    summit,
    scopedPrograms,
    masterPrograms: programs,
    entries,
    students,
    teams,
    fields,
    skillFilter,
    sectionFilter: filterMode === 'section' ? filterValue : 'all',
    targetTeamId,
    leaderName
  });

  const targetTeamObj = targetTeamId ? (teams || []).find((t) => t.id === targetTeamId) : null;
  const docTitle = summit?.name
    ? targetTeamObj
      ? `${summit.name} - ${targetTeamObj.name} - Program List`
      : `${summit.name} - Program List`
    : 'MUSF Fine Arts Program List';

  if ((previewOnly || isMobileOrPwaPrintEnvironment()) && typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('musf:open-program-list-pdf', {
        detail: {
          title: docTitle,
          contentHtml,
          styles: PROGRAM_LIST_PRINT_STYLES,
          fileName: `${docTitle}.pdf`
        }
      })
    );
    return true;
  }

  return printHtmlDocument({
    title: docTitle,
    contentHtml,
    styles: PROGRAM_LIST_PRINT_STYLES,
    orientation: 'portrait'
  });
}

export function printLeaderCredentials({ teams = [], students = [] }) {
  const printedDate = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  const rows = [];
  (teams || []).forEach((team) => {
    const l1 =
      (students || []).find((s) => s.teamId === team.id && s.isLeader && s.leaderRole === 'leader1') ||
      (students || []).find((s) => s.id === (team.leader1Id || team.leaderId));
    const l2 =
      (students || []).find((s) => s.teamId === team.id && s.isLeader && s.leaderRole === 'leader2') ||
      (students || []).find((s) => s.id === team.leader2Id);

    [
      { role: 'Leader 1', st: l1 },
      { role: 'Leader 2', st: l2 }
    ].forEach(({ role, st }) => {
      if (!st) return;
      rows.push({
        teamName: team.name || 'Team',
        role,
        name: st.name || 'Leader',
        cicNo: st.cicNo || '—',
        username: st.leaderUsername || '—',
        password: st.leaderPassword || 'leader123'
      });
    });
  });

  const rowsHtml = rows
    .map(
      (r, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td><strong>${esc(r.teamName)}</strong></td>
        <td>${esc(r.role)}</td>
        <td>${esc(r.name)}<br/><span style="color:#64748b;font-size:8.5pt;">CIC: ${esc(r.cicNo)}</span></td>
        <td style="font-family:monospace;font-weight:700;">${esc(r.username)}</td>
        <td style="font-family:monospace;font-weight:700;">${esc(r.password)}</td>
      </tr>
    `
    )
    .join('');

  const contentHtml = `
    <div class="pl-header">
      <div>
        <h1 class="pl-title">MUSF Union &bull; Fine Arts Register</h1>
        <p class="pl-sub">Assigned Team Leaders — Login Credentials</p>
      </div>
      <div class="pl-meta">
        <div><strong>Date:</strong> ${esc(printedDate)}</div>
        <div><strong>Total Leaders:</strong> ${rows.length}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:36px;text-align:center;">#</th>
          <th>Team</th>
          <th>Role</th>
          <th>Leader Name</th>
          <th>Username</th>
          <th>Password</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml || '<tr><td colspan="6" style="text-align:center;color:#64748b;padding:16px;">No assigned team leaders found.</td></tr>'}
      </tbody>
    </table>
  `;

  return printHtmlDocument({
    title: 'MUSF Team Leaders Credentials',
    contentHtml,
    styles: LEGACY_CREDENTIAL_STYLES,
    orientation: 'portrait'
  });
}

export function printJudgeCredentials({
  judges = [],
  programs = [],
  summits = [],
  selectedSummitId = 'all',
  unionOfficials = []
}) {
  const printedDate = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  const defaultSummitId = summits?.[0]?.id || '';
  const activeSummit =
    selectedSummitId && selectedSummitId !== 'all'
      ? (summits || []).find((s) => s.id === selectedSummitId) || null
      : null;
  const summitLabel = activeSummit ? activeSummit.name : 'All Summits';

  const scopedPrograms =
    selectedSummitId && selectedSummitId !== 'all'
      ? (programs || []).filter((p) => (p.summitId || defaultSummitId) === selectedSummitId)
      : programs || [];

  const sortedJudges = [...(judges || [])].sort((a, b) =>
    String(a?.name || '').localeCompare(String(b?.name || ''), undefined, { sensitivity: 'base' })
  );

  const enriched = sortedJudges.map((j) => {
    const matchedOfficial = (unionOfficials || []).find(
      (o) =>
        (j.officialId && o.id === j.officialId) ||
        (o.judgeId && o.judgeId === j.id) ||
        (j.username && o.username && o.username.toLowerCase() === j.username.toLowerCase())
    );
    const resolvedUsername = j.username || j.userId || matchedOfficial?.username || matchedOfficial?.userId || '—';
    const resolvedPassword =
      j.password ||
      j.initialPassword ||
      matchedOfficial?.password ||
      matchedOfficial?.initialPassword ||
      'judge123';

    const assignedIds = Array.from(
      new Set([
        ...(Array.isArray(j.assignedPrograms) ? j.assignedPrograms : []),
        ...scopedPrograms
          .filter(
            (p) =>
              p.assignedJudges?.includes(j.id) ||
              p.assignedJudgeIds?.includes(j.id) ||
              p.judgeId === j.id
          )
          .map((p) => p.id)
      ])
    );

    const assignedProgs = scopedPrograms
      .filter((p) => assignedIds.includes(p.id))
      .sort((a, b) =>
        String(a?.name || '').localeCompare(String(b?.name || ''), undefined, { sensitivity: 'base' })
      );

    const hasSummitAccess =
      selectedSummitId === 'all' ||
      j.unrestricted ||
      (Array.isArray(j.assignedSummits) && j.assignedSummits.includes(selectedSummitId)) ||
      assignedProgs.length > 0;

    return {
      judge: j,
      username: resolvedUsername,
      password: resolvedPassword,
      assignedProgs,
      hasSummitAccess
    };
  });

  const filteredList =
    selectedSummitId && selectedSummitId !== 'all'
      ? enriched.filter((item) => item.hasSummitAccess)
      : enriched;

  const finalList = filteredList.length > 0 ? filteredList : enriched;

  const rowsHtml = finalList
    .map((item, idx) => {
      const { judge: j, username, password, assignedProgs } = item;
      const programsHtml =
        assignedProgs.length > 0
          ? `<div class="jc-prog-list">${assignedProgs
              .map(
                (p, pIdx) =>
                  `<span class="jc-prog-pill"><span class="jc-prog-num">${pIdx + 1}.</span> ${esc(p.name)}${
                    p.field ? ` <span class="jc-prog-field">(${esc(p.field)})</span>` : ''
                  }</span>`
              )
              .join('')}</div>`
          : j.unrestricted
            ? '<span class="jc-badge-open">All events (Unrestricted)</span>'
            : '<span class="jc-muted">No events assigned</span>';

      return `
        <tr>
          <td class="jc-num">${idx + 1}</td>
          <td>
            <div class="jc-name">${esc(j.name || 'Judge')}</div>
          </td>
          <td><span class="jc-cred-pill">${esc(username)}</span></td>
          <td><span class="jc-pass-pill">${esc(password)}</span></td>
          <td>${programsHtml}</td>
        </tr>
      `;
    })
    .join('');

  const contentHtml = `
    <div class="jc-sheet">
      <div class="jc-header">
        <div>
          <div class="jc-eyebrow">MUSF UNION | FINE ARTS REGISTER</div>
          <h1 class="jc-title">Jury Credentials &amp; Event Allocation</h1>
          <div class="jc-sub">Official login credentials and assigned competition list</div>
        </div>
        <div class="jc-header-right">
          <div class="jc-date">${esc(printedDate.toUpperCase())}</div>
          <div class="jc-count">Total Judges: <strong>${finalList.length}</strong></div>
        </div>
      </div>
      <div class="jc-gold-bar"></div>

      <div class="jc-summit-box">
        <div class="jc-summit-label">SUMMIT</div>
        <div class="jc-summit-name">${esc(summitLabel)}</div>
      </div>

      <table class="jc-table">
        <thead>
          <tr>
            <th style="width:36px;text-align:center;">NO.</th>
            <th style="width:20%;">JUDGE NAME</th>
            <th style="width:16%;">USERNAME</th>
            <th style="width:15%;">PASSWORD</th>
            <th>ASSIGNED PROGRAMS</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml || '<tr><td colspan="5" style="text-align:center;color:#8A97A6;padding:18px;">No judges found for this summit.</td></tr>'}
        </tbody>
      </table>

      <div class="jc-footer">
        <span>musf-wafy-union.web.app</span>
        <span>MUSF Students' Union • Jury Credentials</span>
      </div>
    </div>
  `;

  const styles = `
    ${LEGACY_CREDENTIAL_STYLES}
    @page { size: A4 portrait; margin: 12mm; }
    .jc-sheet { font-family: Helvetica, Arial, sans-serif; color: #1B2733; }
    .jc-header {
      background: #0F2A4A;
      color: #fff;
      padding: 16px 20px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 12px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .jc-eyebrow { font-size: 9pt; font-weight: 700; letter-spacing: 0.06em; color: #E2EAF4; }
    .jc-title { margin: 4px 0 2px 0; font-size: 18pt; font-weight: 700; line-height: 1.15; color: #fff; }
    .jc-sub { font-size: 9pt; color: #C9D6E8; }
    .jc-header-right { text-align: right; white-space: nowrap; }
    .jc-date { font-size: 10pt; font-weight: 700; color: #C9A227; }
    .jc-count { font-size: 9pt; color: #E2EAF4; margin-top: 3px; }
    .jc-gold-bar { height: 4px; background: #C9A227; margin-bottom: 12px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .jc-summit-box {
      border: 1.2px solid #C9A227;
      background: #FFFBEF;
      padding: 8px 12px;
      margin-bottom: 12px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .jc-summit-label { font-size: 7.5pt; font-weight: 700; color: #C9A227; letter-spacing: 0.08em; }
    .jc-summit-name { font-size: 13pt; font-weight: 700; color: #0F2A4A; text-transform: uppercase; margin-top: 1px; }
    .jc-table { width: 100%; border-collapse: collapse; font-size: 9pt; }
    .jc-table th {
      background: #E6ECF5;
      color: #0F2A4A;
      font-weight: 700;
      font-size: 8pt;
      letter-spacing: 0.04em;
      padding: 7px 8px;
      border: 1px solid #D5DDE8;
      text-align: left;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .jc-table td {
      padding: 8px;
      border: 1px solid #D5DDE8;
      vertical-align: top;
    }
    .jc-table tbody tr:nth-child(even) td {
      background: #F4F7FB;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .jc-table tr { page-break-inside: avoid; }
    .jc-num { text-align: center; font-weight: 700; color: #0F2A4A; }
    .jc-name { font-weight: 700; color: #0F2A4A; font-size: 9.5pt; }
    .jc-cred-pill, .jc-pass-pill {
      display: inline-block;
      font-family: Consolas, "Courier New", monospace;
      font-size: 8.5pt;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 4px;
      background: #F1F5F9;
      border: 1px solid #CBD5E1;
      color: #0F2A4A;
    }
    .jc-pass-pill {
      background: #ECFDF5;
      border-color: #A7F3D0;
      color: #065F46;
    }
    .jc-prog-list { display: flex; flex-wrap: wrap; gap: 4px; }
    .jc-prog-pill {
      display: inline-block;
      font-size: 8pt;
      padding: 2px 6px;
      border-radius: 4px;
      background: #E6F4F5;
      border: 1px solid #B2E0E4;
      color: #0F2A4A;
      line-height: 1.3;
    }
    .jc-prog-num { font-weight: 700; color: #0E7C86; }
    .jc-prog-field { color: #5A6B7C; font-size: 7.5pt; }
    .jc-badge-open { font-size: 8pt; font-weight: 700; color: #0E7C86; }
    .jc-muted { font-size: 8pt; color: #8A97A6; font-style: italic; }
    .jc-footer {
      margin-top: 14px;
      padding-top: 6px;
      border-top: 1px solid #D5DDE8;
      display: flex;
      justify-content: space-between;
      font-size: 8pt;
      color: #8A97A6;
    }
  `;

  return printHtmlDocument({
    title: `MUSF Jury Credentials - ${summitLabel}`,
    contentHtml,
    styles,
    orientation: 'portrait'
  });
}

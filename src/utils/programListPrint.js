import { printHtmlDocument } from './printHelper';
import { getSectionDisplayName, resolveClassSectionId } from './classSection';

function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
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

function deriveClassAndSection(student, fallbackClassName, classesMap, sections) {
  const clsObj = student?.classId ? classesMap?.[student.classId] : null;
  const clsName = clsObj?.name || student?.className || fallbackClassName || 'Class';
  const norm = String(clsName).trim().toLowerCase().replace(/\s+/g, ' ');
  const numMatch = norm.match(/class\s*(\d+)/) || norm.match(/^(\d+)$/);
  const classNum = numMatch ? Number(numMatch[1]) : 9999;

  let secId;
  if (classNum === 1 || classNum === 2) {
    secId = 'thamheediyya';
  } else if (classNum === 3 || classNum === 4 || classNum === 5) {
    secId = 'aliya';
  } else {
    secId = clsObj?.sectionId || resolveClassSectionId(clsObj, 'thamheediyya');
  }

  return {
    classNum,
    label: `${clsName} • ${getSectionDisplayName(secId, sections)}`
  };
}

function getSavedTeamColor(team) {
  const c = String(team?.color || '').trim();
  return c || '#0E7C86';
}

function resolveParticipantDetails(prog, teamId, entries, students, classesMap, sections, teamColor = '') {
  const progEntries = (entries || []).filter(
    (e) => e.programId === prog.id && (!teamId || e.teamId === teamId)
  );
  if (progEntries.length === 0) {
    return {
      namesHtml: '<span style="color:#94a3b8;font-style:italic;font-weight:400;">Not nominated yet</span>',
      classSectionHtml: '—',
      topicsHtml: '',
      minClassNum: 9999
    };
  }

  const nameLines = [];
  const classLines = [];
  const topicLines = [];
  let minClassNum = 9999;

  const isPlaceholderName = (name) => {
    if (!name) return false;
    const trimmed = String(name).trim();
    return /^team\s+/i.test(trimmed) || /ensemble/i.test(trimmed);
  };

  const resolvePrintMembers = (entry) => {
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
  };

  const nameStyle = teamColor ? `color:${esc(teamColor)};font-weight:700;` : 'font-weight:700;';

  progEntries.forEach((entry) => {
    const members = resolvePrintMembers(entry);
    const topicBadge = entry.topic
      ? ` <span style="display:inline-block;margin-left:4px;padding:1px 5px;border-radius:4px;background:#E6F4F1;color:#0E7C86;font-size:8pt;font-weight:700;">Topic: ${esc(entry.topic)}</span>`
      : '';
    if (entry.topic && String(entry.topic).trim()) {
      topicLines.push(String(entry.topic).trim());
    }
    if (members.length > 0) {
      members.forEach((m, idx) => {
        const cic = m.cicNo ? ` <span style="color:#64748b;font-size:8.5pt;font-weight:500;">(${esc(m.cicNo)})</span>` : '';
        const prefix = members.length > 1 ? `${idx + 1}. ` : '';
        const badgeSuffix = idx === 0 ? topicBadge : '';
        nameLines.push(`${prefix}<span style="${nameStyle}">${esc(m.name || 'Student')}</span>${cic}${badgeSuffix}`);
        const derived = deriveClassAndSection(m, entry.className, classesMap, sections);
        if (derived.classNum < minClassNum) minClassNum = derived.classNum;
        classLines.push(esc(derived.label));
      });
    } else if (!isPlaceholderName(entry.studentName || entry.participantName || entry.groupName)) {
      const stName = entry.studentName || entry.participantName || 'Student';
      nameLines.push(`<span style="${nameStyle}">${esc(stName)}</span>${topicBadge}`);
      const derived = deriveClassAndSection(null, entry.className, classesMap, sections);
      if (derived.classNum < minClassNum) minClassNum = derived.classNum;
      classLines.push(esc(derived.label));
    }
  });

  return {
    namesHtml: nameLines.join('<br/>'),
    classSectionHtml: classLines.join('<br/>'),
    topicsHtml: Array.from(new Set(topicLines)).map((tp) => esc(tp)).join('<br/>'),
    minClassNum
  };
}

const COMMON_PRINT_STYLES = `
  @page {
    size: A4 portrait;
    margin: 11mm 10mm 15mm 10mm;
    @bottom-left {
      content: "musf-wafy-union.web.app";
      font-size: 8pt;
      color: #64748b;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
    }
    @bottom-right {
      content: "Page " counter(page) " of " counter(pages);
      font-size: 8pt;
      color: #64748b;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
    }
  }
  .pl-navy-header {
    background: #0F2A4A !important;
    color: #ffffff !important;
    padding: 12px 16px;
    border-radius: 8px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    margin-bottom: 10px;
  }
  .pl-eyebrow {
    font-size: 8pt;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: #5EEAD4 !important;
    margin: 0 0 2px 0;
  }
  .pl-navy-title {
    font-size: 16pt;
    font-weight: 800;
    color: #ffffff !important;
    margin: 0;
    line-height: 1.15;
  }
  .pl-navy-sub {
    font-size: 9pt;
    color: #CBD5E1 !important;
    margin: 3px 0 0 0;
  }
  .pl-navy-meta {
    text-align: right;
    font-size: 8.5pt;
    color: #E2E8F0 !important;
    line-height: 1.45;
  }
  .pl-field-banner {
    background: #FEF9E7 !important;
    border: 1.5px solid #C9A227 !important;
    border-radius: 6px;
    padding: 7px 12px;
    margin-bottom: 8px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    font-size: 9.5pt;
  }
  .pl-field-label {
    font-size: 8.5pt;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #92400E !important;
  }
  .pl-field-value {
    font-size: 11pt;
    font-weight: 800;
    color: #0F2A4A !important;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    margin-left: 6px;
  }
  .pl-team-legend {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 14px;
    padding: 5px 10px;
    background: #F8FAFC !important;
    border: 1px solid #CBD5E1 !important;
    border-radius: 6px;
    margin-bottom: 12px;
    font-size: 8.5pt;
  }
  .pl-venue-bar {
    background: #0E7C86 !important;
    color: #ffffff !important;
    padding: 5px 10px;
    border-radius: 5px 5px 0 0;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    font-size: 9.5pt;
    font-weight: 800;
    margin-top: 10px;
    page-break-after: avoid;
    break-after: avoid;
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
  .pl-summary {
    display: flex;
    gap: 16px;
    flex-wrap: wrap;
    background: #F8FAFC;
    border: 1px solid #CBD5E1;
    border-radius: 6px;
    padding: 8px 12px;
    margin-bottom: 14px;
    font-size: 9.5pt;
  }
  .pl-section-heading {
    font-size: 11pt;
    font-weight: 700;
    color: #0F2A4A;
    margin: 12px 0 6px 0;
    padding-bottom: 3px;
    border-bottom: 1.5px solid #0E7C86;
  }
  .pl-table {
    margin-bottom: 10px;
  }
  .pl-table th {
    background: #0F2A4A !important;
    color: #ffffff !important;
    font-size: 8pt;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    padding: 6px 8px;
    text-align: left;
    border: 1px solid #0F2A4A;
  }
  .pl-table td {
    padding: 6px 8px;
    font-size: 9pt;
    border: 1px solid #CBD5E1;
    vertical-align: top;
  }
  .pl-table tr:nth-child(even) td { background: #F8FAFC; }
  .pl-badge {
    display: inline-block;
    padding: 1px 6px;
    border-radius: 4px;
    font-size: 8pt;
    font-weight: 700;
    background: #E0F2F1;
    color: #0E7C86;
  }
  .pl-footer-strip {
    margin-top: 12px;
    padding-top: 6px;
    border-top: 1px solid #CBD5E1;
    display: flex;
    justify-content: space-between;
    font-size: 8pt;
    color: #64748b;
  }
`;

/**
 * Generates and prints a clean A4 Program List for a Team Leader.
 */
export function printTeamLeaderProgramList({
  team,
  leaderName,
  summit = null,
  programs = [],
  teamSchedules = [],
  entries = [],
  students = [],
  classesMap = {},
  sections = [],
  summits = [],
  fields = [],
  skillFilter = 'all'
}) {
  const teamId = team?.id;
  const defaultSummitId = summits?.[0]?.id || summit?.id || 'summit1';
  const fieldsMap = Object.fromEntries((fields || []).map((f) => [f.id, f]));
  const assignedPrograms = (programs || []).filter((p) => {
    if (summit?.id && (p.summitId || defaultSummitId) !== summit.id) return false;
    if (!matchesSkillFilter(p, skillFilter, fieldsMap)) return false;
    const alloc = p.teamAllocations?.[teamId];
    return alloc ? alloc.assigned !== false : true;
  });

  const summitsMap = Object.fromEntries((summits || []).map((s) => [s.id, s]));
  const printedDate = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  const teamColor = getSavedTeamColor(team);
  const sortedAssigned = assignedPrograms
    .map((prog) => ({
      prog,
      details: resolveParticipantDetails(prog, teamId, entries, students, classesMap, sections, teamColor)
    }))
    .sort((a, b) => a.details.minClassNum - b.details.minClassNum);

  const rowsHtml = sortedAssigned
    .map(({ prog, details }, idx) => {
      const { namesHtml, classSectionHtml } = details;
      const summit = summitsMap[prog.summitId];
      const stage = prog.location || prog.stage || prog.venue || 'Main Stage';
      const schedule = [prog.date || summit?.date, prog.time].filter(Boolean).join(' • ') || 'TBD';
      const status = prog.status === 'completed' || prog.resultsPublished ? 'Completed' : prog.registrationLocked ? 'Locked' : 'Scheduled';
      const secLabel = prog.sectionId === 'both' ? 'All Sections' : getSectionDisplayName(prog.sectionId, sections);
      const progTopicHtml = prog.topic
        ? `<div style="font-size:8pt;color:#0E7C86;font-weight:700;margin-top:2px;">Topic: ${esc(prog.topic)}</div>`
        : '';

      return `
        <tr class="print-no-break">
          <td style="width:32px;text-align:center;">${idx + 1}</td>
          <td>
            <strong>${esc(prog.name)}</strong><br/>
            <span style="font-size:8.5pt;color:#64748b;">${esc(secLabel)} • ${esc(prog.type || 'individual')}</span>
            ${progTopicHtml}
          </td>
          <td>${namesHtml}</td>
          <td>${classSectionHtml}</td>
          <td>
            <div><strong>${esc(stage)}</strong></div>
            <div style="font-size:8.5pt;color:#475569;">${esc(schedule)}</div>
            <span class="pl-badge">${esc(status)}</span>
          </td>
        </tr>
      `;
    })
    .join('');

  const scheduleSectionHtml =
    teamSchedules.length > 0
      ? `
        <div class="pl-section-heading">Team Practice &amp; Internal Schedule (${teamSchedules.length})</div>
        <table class="pl-table">
          <thead>
            <tr>
              <th style="width:32px;text-align:center;">#</th>
              <th>Session / Event</th>
              <th>Type</th>
              <th>Date &amp; Time</th>
              <th>Venue</th>
            </tr>
          </thead>
          <tbody>
            ${teamSchedules
              .map(
                (s, i) => `
              <tr class="print-no-break">
                <td style="text-align:center;">${i + 1}</td>
                <td><strong>${esc(s.title)}</strong>${s.description ? `<br/><span style="font-size:8.5pt;color:#64748b;">${esc(s.description)}</span>` : ''}</td>
                <td>${esc(s.type || 'Session')}</td>
                <td>${esc([s.date, s.time].filter(Boolean).join(' • ') || 'TBD')}</td>
                <td>${esc(s.venue || '—')}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      `
      : '';

  const activeSkillLabel =
    skillFilter && skillFilter !== 'all'
      ? fieldsMap?.[skillFilter]?.name || skillFilter
      : '';
  const summitTitlePrefix = summit?.name ? `${esc(summit.name)} — ` : '';
  const contentHtml = `
    <div class="pl-navy-header">
      <div>
        <div class="pl-eyebrow">MUSF UNION | FINE ARTS</div>
        <h1 class="pl-navy-title">${summitTitlePrefix}Program List</h1>
        <p class="pl-navy-sub">Programme schedule with team nominations</p>
      </div>
      <div class="pl-navy-meta">
        <div><strong>Date:</strong> ${esc(summit?.date || printedDate)}</div>
        ${summit?.venue ? `<div><strong>Venue:</strong> ${esc(summit.venue)}</div>` : ''}
        <div><strong>Leader:</strong> ${esc(leaderName || 'Team Leader')}</div>
      </div>
    </div>

    <div class="pl-field-banner">
      <div>
        <span class="pl-field-label">FIELD:</span>
        <span class="pl-field-value">${esc(activeSkillLabel ? activeSkillLabel.toUpperCase() : 'ALL FIELDS')}</span>
      </div>
      <div style="font-size:8.5pt;color:#475569;">
        <strong>Assigned Programs:</strong> ${assignedPrograms.length}
      </div>
    </div>

    <div class="pl-team-legend">
      <strong>Team colour:</strong>
      <span style="display:inline-flex;align-items:center;gap:4px;">
        <span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${esc(teamColor)};"></span>
        <span style="color:${esc(teamColor)};font-weight:700;">${esc(team?.name || 'House Team')}</span>
      </span>
    </div>

    <table class="pl-table">
      <thead>
        <tr>
          <th style="width:32px;text-align:center;">#</th>
          <th>Program Name</th>
          <th>Assigned Participants / Students</th>
          <th>Class &amp; Section</th>
          <th>Location / Schedule / Status</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml || '<tr><td colspan="5" style="text-align:center;color:#64748b;padding:16px;">No programs assigned to this team yet.</td></tr>'}
      </tbody>
    </table>
    ${scheduleSectionHtml}
    <div class="pl-footer-strip">
      <span>musf-wafy-union.web.app</span>
      <span>MUSF Union • Printed ${esc(printedDate)}</span>
    </div>
  `;

  return printHtmlDocument({
    title: `${summit?.name ? `${summit.name} - ` : ''}${team?.name || 'Team'} - Program List`,
    contentHtml,
    styles: COMMON_PRINT_STYLES,
    orientation: 'portrait'
  });
}

/**
 * Generates and prints a clean A4 Program List for Fine Arts Members / Convenors / Executives.
 * Supports filterMode: 'all' | 'team' | 'section'
 */
export function printFineArtsProgramList({
  title = 'MUSF Union • Fine Arts Program List',
  subtitle = 'Majlis Umariyya Students Federation • Official Program & Participant Schedule',
  summit = null,
  programs = [],
  entries = [],
  students = [],
  teams = [],
  classesMap = {},
  sections = [],
  summits = [],
  fields = [],
  filterMode = 'all',
  filterValue = 'all',
  skillFilter = 'all'
}) {
  const defaultSummitId = summits?.[0]?.id || summit?.id || 'summit1';
  const fieldsMap = Object.fromEntries((fields || []).map((f) => [f.id, f]));
  const scopedPrograms = (programs || []).filter((p) => {
    if (summit?.id && (p.summitId || defaultSummitId) !== summit.id) return false;
    if (!matchesSkillFilter(p, skillFilter, fieldsMap)) return false;
    return true;
  });
  const summitsMap = Object.fromEntries((summits || []).map((s) => [s.id, s]));
  const printedDate = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  const renderProgramRow = (prog, idx, targetTeamId = null) => {
    const summitObj = summitsMap[prog.summitId] || summit;
    const secLabel = prog.sectionId === 'both' ? 'All Sections' : getSectionDisplayName(prog.sectionId, sections);
    const fldName = getProgramSkillLabel(prog, fieldsMap);

    let participantsCell = '';
    const topicSet = [];
    if (prog.topic && String(prog.topic).trim()) {
      topicSet.push(esc(String(prog.topic).trim()));
    }

    if (targetTeamId) {
      const targetTeamObj = (teams || []).find((t) => t.id === targetTeamId);
      const tColor = getSavedTeamColor(targetTeamObj);
      const { namesHtml } = resolveParticipantDetails(
        prog,
        targetTeamId,
        entries,
        students,
        classesMap,
        sections,
        tColor
      );
      participantsCell = namesHtml;
      (entries || [])
        .filter((e) => e.programId === prog.id && e.teamId === targetTeamId && e.topic && String(e.topic).trim())
        .forEach((e) => {
          const tp = esc(String(e.topic).trim());
          if (!topicSet.includes(tp)) topicSet.push(tp);
        });
    } else {
      const teamParts = (teams || [])
        .filter((t) => prog.teamAllocations?.[t.id]?.assigned !== false)
        .map((t) => {
          const tColor = getSavedTeamColor(t);
          const { namesHtml } = resolveParticipantDetails(
            prog,
            t.id,
            entries,
            students,
            classesMap,
            sections,
            tColor
          );
          const teamTopicEntries = (entries || []).filter(
            (e) => e.programId === prog.id && e.teamId === t.id && e.topic && String(e.topic).trim()
          );
          teamTopicEntries.forEach((e) => {
            const label = `<span style="color:${esc(tColor)};font-weight:700;">${esc(t.name)}:</span> ${esc(String(e.topic).trim())}`;
            if (!topicSet.includes(label)) topicSet.push(label);
          });
          return `<div style="margin-bottom:2px;"><span style="color:${esc(tColor)};font-weight:700;">${esc(t.name)}:</span> ${namesHtml}</div>`;
        });
      participantsCell = teamParts.join('') || '<span style="color:#94a3b8;font-style:italic;">Not nominated yet</span>';
    }

    const topicCell = topicSet.length > 0 ? topicSet.join('<br/>') : '<span style="color:#94a3b8;">—</span>';
    const metaParts = [
      secLabel,
      prog.type || 'individual',
      prog.time || null,
      !activeSkillLabel && fldName ? fldName : null
    ].filter(Boolean);

    return `
      <tr class="print-no-break">
        <td style="width:34px;text-align:center;font-weight:700;">${idx + 1}</td>
        <td>
          <strong>${esc(prog.name || prog.title)}</strong><br/>
          <span style="font-size:8pt;color:#64748b;">${esc(metaParts.join(' • '))}</span>
        </td>
        <td>${participantsCell}</td>
        <td>${topicCell}</td>
      </tr>
    `;
  };

  const sortProgramsByClass = (list, targetTeamId = null) =>
    [...(list || [])].sort((a, b) => {
      const aMin = resolveParticipantDetails(a, targetTeamId, entries, students, classesMap, sections).minClassNum;
      const bMin = resolveParticipantDetails(b, targetTeamId, entries, students, classesMap, sections).minClassNum;
      return aMin - bMin;
    });

  const renderVenueGroupedTables = (progsList, targetTeamId = null) => {
    const sorted = sortProgramsByClass(progsList, targetTeamId);
    if (sorted.length === 0) {
      return `
        <table class="pl-table">
          <thead>
            <tr>
              <th style="width:34px;text-align:center;">NO.</th>
              <th style="width:28%;">PROGRAM</th>
              <th style="width:46%;">PARTICIPANT</th>
              <th style="width:22%;">TOPIC</th>
            </tr>
          </thead>
          <tbody>
            <tr><td colspan="4" style="text-align:center;color:#64748b;padding:14px;">No programs found.</td></tr>
          </tbody>
        </table>
      `;
    }

    const venueMap = new Map();
    sorted.forEach((p) => {
      const vName = String(p.location || p.stage || p.venue || summit?.venue || 'Main Venue').trim();
      const key = vName.toLowerCase();
      if (!venueMap.has(key)) {
        venueMap.set(key, { name: vName, progs: [] });
      }
      venueMap.get(key).progs.push(p);
    });

    return Array.from(venueMap.values())
      .map((vg, vIdx) => {
        const times = Array.from(
          new Set(
            vg.progs
              .map((p) => String(p.time || '').trim())
              .filter((tm) => tm && !/^nill$/i.test(tm))
          )
        );
        const timeLabel = times.length > 0 ? times.join(', ') : (summit?.date || 'TBD');
        const venueNo = String(vIdx + 1).padStart(2, '0');
        return `
          <div class="pl-venue-bar">
            <span>${venueNo} &nbsp; ${esc(vg.name.toUpperCase())}</span>
            <span style="font-size:8.5pt;font-weight:700;">TIME: ${esc(timeLabel)}</span>
          </div>
          <table class="pl-table" style="margin-top:0;">
            <thead>
              <tr>
                <th style="width:34px;text-align:center;">NO.</th>
                <th style="width:28%;">PROGRAM</th>
                <th style="width:46%;">PARTICIPANT</th>
                <th style="width:22%;">TOPIC</th>
              </tr>
            </thead>
            <tbody>
              ${vg.progs.map((p, i) => renderProgramRow(p, i, targetTeamId)).join('')}
            </tbody>
          </table>
        `;
      })
      .join('');
  };

  let bodyHtml = '';
  const activeSkillLabel =
    skillFilter && skillFilter !== 'all'
      ? fieldsMap?.[skillFilter]?.name || skillFilter
      : '';

  if (filterMode === 'team') {
    const targetTeams =
      filterValue && filterValue !== 'all'
        ? (teams || []).filter((t) => t.id === filterValue)
        : teams || [];

    bodyHtml = targetTeams
      .map((t) => {
        const teamProgs = scopedPrograms.filter((p) => p.teamAllocations?.[t.id]?.assigned !== false);
        const tColor = getSavedTeamColor(t);
        return `
          <div class="pl-section-heading" style="color:${esc(tColor)};border-bottom-color:${esc(tColor)};">
            ${esc(t.name)} (${teamProgs.length} Programs)
          </div>
          ${renderVenueGroupedTables(teamProgs, t.id)}
        `;
      })
      .join('');
  } else if (filterMode === 'section') {
    const filteredProgs =
      filterValue && filterValue !== 'all'
        ? scopedPrograms.filter((p) => p.sectionId === filterValue || p.sectionId === 'both')
        : scopedPrograms;

    const groups = ['thamheediyya', 'aliya', 'both'];
    const targetGroups =
      filterValue && filterValue !== 'all' ? [filterValue] : groups;

    bodyHtml = targetGroups
      .map((secId) => {
        const secProgs = filteredProgs.filter((p) => (p.sectionId || 'thamheediyya') === secId);
        if (secProgs.length === 0) return '';
        const secTitle = secId === 'both' ? 'All Sections / Combined' : getSectionDisplayName(secId, sections);
        return `
          <div class="pl-section-heading">${esc(secTitle)} (${secProgs.length} Programs)</div>
          ${renderVenueGroupedTables(secProgs, null)}
        `;
      })
      .join('');
  } else {
    bodyHtml = renderVenueGroupedTables(scopedPrograms, null);
  }

  const baseFilterDesc =
    filterMode === 'team'
      ? `By Team${filterValue !== 'all' ? `: ${(teams || []).find((t) => t.id === filterValue)?.name || filterValue}` : ' (All Teams)'}`
      : filterMode === 'section'
        ? `By Section${filterValue !== 'all' ? `: ${getSectionDisplayName(filterValue, sections)}` : ' (All Sections)'}`
        : 'All Programs';

  const legendTeams =
    filterMode === 'team' && filterValue && filterValue !== 'all'
      ? (teams || []).filter((t) => t.id === filterValue)
      : teams || [];

  const teamLegendHtml = legendTeams
    .map((t) => {
      const tColor = getSavedTeamColor(t);
      return `
        <span style="display:inline-flex;align-items:center;gap:4px;">
          <span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${esc(tColor)};"></span>
          <span style="color:${esc(tColor)};font-weight:700;">${esc(t.name)}</span>
        </span>
      `;
    })
    .join('');

  const summitHeaderTitle = summit?.name ? `${summit.name} — Program List` : title;

  const contentHtml = `
    <div class="pl-navy-header">
      <div>
        <div class="pl-eyebrow">MUSF UNION | FINE ARTS</div>
        <h1 class="pl-navy-title">${esc(summitHeaderTitle)}</h1>
        <p class="pl-navy-sub">Programme schedule with team nominations</p>
      </div>
      <div class="pl-navy-meta">
        <div><strong>Date:</strong> ${esc(summit?.date || printedDate)}</div>
        ${summit?.venue ? `<div><strong>Venue:</strong> ${esc(summit.venue)}</div>` : ''}
        <div><strong>Filter:</strong> ${esc(baseFilterDesc)}</div>
      </div>
    </div>

    <div class="pl-field-banner">
      <div>
        <span class="pl-field-label">FIELD:</span>
        <span class="pl-field-value">${esc(activeSkillLabel ? activeSkillLabel.toUpperCase() : 'ALL FIELDS')}</span>
      </div>
      <div style="font-size:8.5pt;color:#475569;">
        <strong>Programs:</strong> ${scopedPrograms.length} &bull; <strong>Teams:</strong> ${(teams || []).length} &bull; <strong>Nominations:</strong> ${(entries || []).length}
      </div>
    </div>

    <div class="pl-team-legend">
      <strong>Team colour:</strong>
      ${teamLegendHtml || '<span>—</span>'}
    </div>

    ${bodyHtml}

    <div class="pl-footer-strip">
      <span>musf-wafy-union.web.app</span>
      <span>Printed ${esc(printedDate)} &bull; ${esc(summit?.name || 'MUSF Fine Arts')}</span>
    </div>
  `;

  return printHtmlDocument({
    title: 'MUSF Fine Arts Program List',
    contentHtml,
    styles: COMMON_PRINT_STYLES,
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
    styles: COMMON_PRINT_STYLES,
    orientation: 'portrait'
  });
}

export function printJudgeCredentials({ judges = [], programs = [] }) {
  const printedDate = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  const rowsHtml = (judges || [])
    .map((j, idx) => {
      const assignedIds = Array.from(
        new Set([
          ...(Array.isArray(j.assignedPrograms) ? j.assignedPrograms : []),
          ...(programs || [])
            .filter(
              (p) =>
                p.assignedJudges?.includes(j.id) ||
                p.assignedJudgeIds?.includes(j.id) ||
                p.judgeId === j.id
            )
            .map((p) => p.id)
        ])
      );
      const assignedNames = (programs || [])
        .filter((p) => assignedIds.includes(p.id))
        .map((p) => p.name);

      return `
        <tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td><strong>${esc(j.name || 'Judge')}</strong></td>
          <td style="font-family:monospace;font-weight:700;">${esc(j.username || '—')}</td>
          <td style="font-family:monospace;font-weight:700;">${esc(j.password || 'judge123')}</td>
          <td>${assignedNames.length > 0 ? assignedNames.map(esc).join(', ') : '<span style="color:#64748b;">No events assigned</span>'}</td>
        </tr>
      `;
    })
    .join('');

  const contentHtml = `
    <div class="pl-header">
      <div>
        <h1 class="pl-title">MUSF Union &bull; Fine Arts Register</h1>
        <p class="pl-sub">Jury / Judges — Login Credentials &amp; Assigned Events</p>
      </div>
      <div class="pl-meta">
        <div><strong>Date:</strong> ${esc(printedDate)}</div>
        <div><strong>Total Judges:</strong> ${(judges || []).length}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:36px;text-align:center;">#</th>
          <th>Judge Name</th>
          <th>Username</th>
          <th>Password</th>
          <th>Assigned Events</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml || '<tr><td colspan="5" style="text-align:center;color:#64748b;padding:16px;">No judges found.</td></tr>'}
      </tbody>
    </table>
  `;

  return printHtmlDocument({
    title: 'MUSF Jury Credentials',
    contentHtml,
    styles: COMMON_PRINT_STYLES,
    orientation: 'portrait'
  });
}

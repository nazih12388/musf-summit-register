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

function resolveParticipantDetails(prog, teamId, entries, students, classesMap, sections) {
  const progEntries = (entries || []).filter(
    (e) => e.programId === prog.id && (!teamId || e.teamId === teamId)
  );
  if (progEntries.length === 0) {
    return {
      namesHtml: '<span style="color:#94a3b8;font-style:italic;">Not nominated yet</span>',
      classSectionHtml: '—',
      minClassNum: 9999
    };
  }

  const nameLines = [];
  const classLines = [];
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

  progEntries.forEach((entry) => {
    const members = resolvePrintMembers(entry);
    const topicBadge = entry.topic
      ? ` <span style="display:inline-block;margin-left:4px;padding:1px 5px;border-radius:4px;background:#E6F4F1;color:#0E7C86;font-size:8pt;font-weight:700;">Topic: ${esc(entry.topic)}</span>`
      : '';
    if (members.length > 0) {
      members.forEach((m, idx) => {
        const cic = m.cicNo ? ` <span style="color:#64748b;font-size:9pt;">(${esc(m.cicNo)})</span>` : '';
        const prefix = members.length > 1 ? `${idx + 1}. ` : '';
        const badgeSuffix = idx === 0 ? topicBadge : '';
        nameLines.push(`${prefix}${esc(m.name || 'Student')}${cic}${badgeSuffix}`);
        const derived = deriveClassAndSection(m, entry.className, classesMap, sections);
        if (derived.classNum < minClassNum) minClassNum = derived.classNum;
        classLines.push(esc(derived.label));
      });
    } else if (!isPlaceholderName(entry.studentName || entry.participantName || entry.groupName)) {
      const stName = entry.studentName || entry.participantName || 'Student';
      nameLines.push(`${esc(stName)}${topicBadge}`);
      const derived = deriveClassAndSection(null, entry.className, classesMap, sections);
      if (derived.classNum < minClassNum) minClassNum = derived.classNum;
      classLines.push(esc(derived.label));
    }
  });

  return {
    namesHtml: nameLines.join('<br/>'),
    classSectionHtml: classLines.join('<br/>'),
    minClassNum
  };
}

const COMMON_PRINT_STYLES = `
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
    font-size: 11.5pt;
    font-weight: 700;
    color: #0E7C86;
    margin: 14px 0 6px 0;
    padding-bottom: 3px;
    border-bottom: 1px solid #CBD5E1;
  }
  .pl-table th {
    background: #0F2A4A !important;
    color: #ffffff !important;
    font-size: 8.5pt;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    padding: 7px 8px;
    text-align: left;
    border: 1px solid #0F2A4A;
  }
  .pl-table td {
    padding: 6px 8px;
    font-size: 9.5pt;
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

  const sortedAssigned = assignedPrograms
    .map((prog) => ({
      prog,
      details: resolveParticipantDetails(prog, teamId, entries, students, classesMap, sections)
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
    <div class="pl-header">
      <div>
        <h1 class="pl-title">MUSF Union • ${summitTitlePrefix}Team Program List</h1>
        <p class="pl-sub">Majlis Umariyya Students Federation • Official House Allocation Sheet</p>
      </div>
      <div class="pl-meta">
        <div><strong>Printed:</strong> ${esc(printedDate)}</div>
        ${summit?.name ? `<div><strong>Summit:</strong> ${esc(summit.name)}</div>` : ''}
        ${activeSkillLabel ? `<div><strong>Skill:</strong> ${esc(activeSkillLabel)}</div>` : ''}
        <div><strong>Team:</strong> ${esc(team?.name || 'House Team')}</div>
      </div>
    </div>

    <div class="pl-summary">
      ${summit?.name ? `<div><strong>Summit:</strong> ${esc(summit.name)}</div>` : ''}
      ${activeSkillLabel ? `<div><strong>Skill:</strong> ${esc(activeSkillLabel)}</div>` : ''}
      <div><strong>Team Name:</strong> ${esc(team?.name || 'House Team')}</div>
      <div><strong>Team Leader:</strong> ${esc(leaderName || 'Team Leader')}</div>
      <div><strong>Assigned Programs:</strong> ${assignedPrograms.length}</div>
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
    const summit = summitsMap[prog.summitId];
    const stage = prog.location || prog.stage || prog.venue || 'Main Stage';
    const schedule = [prog.date || summit?.date, prog.time].filter(Boolean).join(' • ') || 'TBD';
    const status = prog.status === 'completed' || prog.resultsPublished ? 'Completed' : prog.registrationLocked ? 'Locked' : 'Open';
    const secLabel = prog.sectionId === 'both' ? 'All Sections' : getSectionDisplayName(prog.sectionId, sections);
    const progTopicHtml = prog.topic
      ? `<div style="font-size:8pt;color:#0E7C86;font-weight:700;margin-top:2px;">Topic: ${esc(prog.topic)}</div>`
      : '';

    let participantsCell = '';
    let classCell = '';

    if (targetTeamId) {
      const { namesHtml, classSectionHtml } = resolveParticipantDetails(
        prog,
        targetTeamId,
        entries,
        students,
        classesMap,
        sections
      );
      participantsCell = namesHtml;
      classCell = classSectionHtml;
    } else {
      const teamParts = (teams || [])
        .filter((t) => prog.teamAllocations?.[t.id]?.assigned !== false)
        .map((t) => {
          const { namesHtml } = resolveParticipantDetails(prog, t.id, entries, students, classesMap, sections);
          return `<div><strong>${esc(t.name)}:</strong> ${namesHtml}</div>`;
        });
      participantsCell = teamParts.join('<hr style="border:none;border-top:1px dashed #E2E8F0;margin:3px 0;"/>') || '—';
      const { classSectionHtml } = resolveParticipantDetails(prog, null, entries, students, classesMap, sections);
      classCell = classSectionHtml;
    }

    return `
      <tr class="print-no-break">
        <td style="width:32px;text-align:center;">${idx + 1}</td>
        <td>
          <strong>${esc(prog.name || prog.title)}</strong><br/>
          <span style="font-size:8.5pt;color:#64748b;">${esc(secLabel)} • ${esc(prog.type || 'individual')}</span>
          ${progTopicHtml}
        </td>
        <td>${participantsCell}</td>
        <td>${classCell}</td>
        <td>
          <div><strong>${esc(stage)}</strong></div>
          <div style="font-size:8.5pt;color:#475569;">${esc(schedule)}</div>
          <span class="pl-badge">${esc(status)}</span>
        </td>
      </tr>
    `;
  };

  const sortProgramsByClass = (list, targetTeamId = null) =>
    [...(list || [])].sort((a, b) => {
      const aMin = resolveParticipantDetails(a, targetTeamId, entries, students, classesMap, sections).minClassNum;
      const bMin = resolveParticipantDetails(b, targetTeamId, entries, students, classesMap, sections).minClassNum;
      return aMin - bMin;
    });

  let bodyHtml = '';

  if (filterMode === 'team') {
    const targetTeams =
      filterValue && filterValue !== 'all'
        ? (teams || []).filter((t) => t.id === filterValue)
        : teams || [];

    bodyHtml = targetTeams
      .map((t) => {
        const teamProgs = sortProgramsByClass(
          scopedPrograms.filter((p) => p.teamAllocations?.[t.id]?.assigned !== false),
          t.id
        );
        return `
          <div class="pl-section-heading">${esc(t.name)} (${teamProgs.length} Programs)</div>
          <table class="pl-table">
            <thead>
              <tr>
                <th style="width:32px;text-align:center;">#</th>
                <th>Program Name</th>
                <th>Assigned Participants</th>
                <th>Class &amp; Section</th>
                <th>Location / Schedule / Status</th>
              </tr>
            </thead>
            <tbody>
              ${teamProgs.map((p, i) => renderProgramRow(p, i, t.id)).join('') || '<tr><td colspan="5" style="text-align:center;color:#64748b;">No programs assigned.</td></tr>'}
            </tbody>
          </table>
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
        const secProgs = sortProgramsByClass(
          filteredProgs.filter((p) => (p.sectionId || 'thamheediyya') === secId),
          null
        );
        if (secProgs.length === 0) return '';
        const secTitle = secId === 'both' ? 'All Sections / Combined' : getSectionDisplayName(secId, sections);
        return `
          <div class="pl-section-heading">${esc(secTitle)} (${secProgs.length} Programs)</div>
          <table class="pl-table">
            <thead>
              <tr>
                <th style="width:32px;text-align:center;">#</th>
                <th>Program Name</th>
                <th>Assigned Participants (By Team)</th>
                <th>Class &amp; Section</th>
                <th>Location / Schedule / Status</th>
              </tr>
            </thead>
            <tbody>
              ${secProgs.map((p, i) => renderProgramRow(p, i, null)).join('')}
            </tbody>
          </table>
        `;
      })
      .join('');
  } else {
    const sortedAll = sortProgramsByClass(scopedPrograms, null);
    bodyHtml = `
      <table class="pl-table">
        <thead>
          <tr>
            <th style="width:32px;text-align:center;">#</th>
            <th>Program Name</th>
            <th>Assigned Participants (By Team)</th>
            <th>Class &amp; Section</th>
            <th>Location / Schedule / Status</th>
          </tr>
        </thead>
        <tbody>
          ${sortedAll.map((p, i) => renderProgramRow(p, i, null)).join('') || '<tr><td colspan="5" style="text-align:center;color:#64748b;padding:16px;">No programs found.</td></tr>'}
        </tbody>
      </table>
    `;
  }

  const baseFilterDesc =
    filterMode === 'team'
      ? `By Team${filterValue !== 'all' ? `: ${(teams || []).find((t) => t.id === filterValue)?.name || filterValue}` : ' (All Teams)'}`
      : filterMode === 'section'
        ? `By Section${filterValue !== 'all' ? `: ${getSectionDisplayName(filterValue, sections)}` : ' (All Sections)'}`
        : 'All Programs';
  const activeSkillLabel =
    skillFilter && skillFilter !== 'all'
      ? fieldsMap?.[skillFilter]?.name || skillFilter
      : '';
  const filterDesc = activeSkillLabel ? `${baseFilterDesc} • Skill: ${activeSkillLabel}` : baseFilterDesc;

  const contentHtml = `
    <div class="pl-header">
      <div>
        <h1 class="pl-title">${esc(title)}</h1>
        <p class="pl-sub">${esc(subtitle)}</p>
      </div>
      <div class="pl-meta">
        <div><strong>Date:</strong> ${esc(printedDate)}</div>
        <div><strong>Filter:</strong> ${esc(filterDesc)}</div>
      </div>
    </div>

    <div class="pl-summary">
      ${summit?.name ? `<div><strong>Summit:</strong> ${esc(summit.name)}</div>` : ''}
      <div><strong>Total Programs:</strong> ${scopedPrograms.length}</div>
      <div><strong>Teams:</strong> ${(teams || []).length}</div>
      <div><strong>Total Entries:</strong> ${(entries || []).length}</div>
    </div>

    ${bodyHtml}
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

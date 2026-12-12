import { printHtmlDocument } from './printHelper';
import { getEffectiveStudentSectionId, getSectionDisplayName } from './classSection';

function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isPresentLike(status) {
  const s = String(status || '').trim().toLowerCase();
  return s === 'present' || s === 'late' || s === 'excused' || s === 'attended';
}

export function buildStudentReportData({
  student,
  classesMap = {},
  sections = [],
  teams = [],
  summits = [],
  programs = [],
  entries = [],
  attendance = [],
  wingPrograms = [],
  wings = [],
  fields = [],
  programResultsMap = {}
}) {
  if (!student) {
    return {
      identity: { name: 'Student', cicNo: '—', className: '—', sectionName: '—', teamName: '—' },
      summitSummary: { totalSummits: 0, summitsAttended: 0, summitsAbsent: 0, attendancePct: 0, summitRows: [] },
      regularActivities: []
    };
  }

  const team = (teams || []).find((t) => t.id === student.teamId);
  const className = classesMap?.[student.classId]?.name || student.className || student.classId || '—';
  const sectionName = getSectionDisplayName(getEffectiveStudentSectionId(student, classesMap), sections);
  const fieldsMap = Object.fromEntries((fields || []).map((f) => [f.id, f]));
  const wingsMap = Object.fromEntries((wings || []).map((w) => [w.id, w]));

  const activeSummits = (summits || []).filter(
    (s) => s.status !== 'planned' && s.status !== 'cancelled'
  );

  const studentAtt = (attendance || []).filter((a) => a.studentId === student.id);

  let summitsAttended = 0;
  let summitsAbsent = 0;
  const summitRows = [];

  activeSummits.forEach((sm) => {
    const smAtt = studentAtt.filter((a) => a.summitId === sm.id);
    const presentCount = smAtt.filter((a) => isPresentLike(a.status)).length;
    const absentCount = smAtt.filter((a) => String(a.status || '').toLowerCase() === 'absent').length;

    const smProgs = (programs || []).filter(
      (p) => p.summitId === sm.id && p.status !== 'draft' && p.status !== 'planned'
    );
    const enrolledProgs = [];
    smProgs.forEach((prog) => {
      const progEntries = (entries || []).filter((e) => e.programId === prog.id);
      const myEntry = progEntries.find(
        (e) => e.studentId === student.id || (Array.isArray(e.memberIds) && e.memberIds.includes(student.id))
      );
      if (!myEntry) return;
      const results = programResultsMap[prog.id] || [];
      const res = results.find(
        (r) => r.entryId === myEntry.id || r.studentId === student.id || (Array.isArray(r.memberIds) && r.memberIds.includes(student.id))
      );
      const isPublished = prog.status === 'published' || sm.status === 'published';
      const isAbsent = Boolean(
        myEntry.isAbsent ||
        String(myEntry.status || '').toUpperCase() === 'ABSENT' ||
        res?.isAbsent ||
        String(res?.grade || '').toLowerCase() === 'absent'
      );
      const maxMarks = Number(res?.maxMarks || prog.maxMarks || 10);
      const finalMark = isAbsent ? 0 : (isPublished && res?.finalMark != null ? Number(res.finalMark) : null);
      const pointsEarned = isAbsent ? 0 : (finalMark != null ? Number(res?.points ?? finalMark) : null);
      enrolledProgs.push({
        programName: prog.name || prog.title || 'Summit Program',
        skill: fieldsMap[prog.fieldId]?.name || prog.category || 'General',
        format: prog.type === 'group' || prog.isGroup ? 'Group' : 'Individual',
        isPublished,
        isAbsent,
        finalMark,
        maxMarks,
        grade: isAbsent ? 'Absent' : (isPublished && res?.grade && res.grade !== '-' ? res.grade : '—'),
        pointsEarned
      });
    });

    const hasAttOrProg = smAtt.length > 0 || enrolledProgs.length > 0;
    if (!hasAttOrProg) return;

    let attendanceStatus = 'Not Marked';
    if (presentCount > 0) {
      attendanceStatus = 'Attended';
      summitsAttended += 1;
    } else if (absentCount > 0) {
      attendanceStatus = 'Absent';
      summitsAbsent += 1;
    }

    summitRows.push({
      summitId: sm.id,
      summitName: sm.name || 'Summit',
      date: sm.date || sm.month || '—',
      attendanceStatus,
      sessionsAttended: presentCount,
      sessionsTotal: smAtt.length > 0 ? Math.max(3, smAtt.length) : 0,
      programs: enrolledProgs
    });
  });

  const markedSummits = summitsAttended + summitsAbsent;
  const attendancePct = markedSummits > 0 ? Math.round((summitsAttended / markedSummits) * 100) : 0;
  const attendancePctDisplay = markedSummits > 0 && summitsAttended > 0 ? `${attendancePct}%` : '-';

  // Section 2: Non-summit Wing Programs & General Activities
  const regularActivities = [];
  (wingPrograms || []).forEach((wp) => {
    if (wp.type === 'meeting' && wp.isConfidential) return;
    const reg = (wp.registeredStudents || []).find(
      (r) => r.studentId === student.id || (student.cicNo && r.cicNo === student.cicNo)
    );
    if (!reg) return;
    const wing = wingsMap[wp.wingId];
    regularActivities.push({
      id: wp.id,
      title: wp.title || 'Wing Activity',
      organizer: wing?.name || wp.wingName || 'Union Wing',
      type: wp.type === 'competition' ? 'Competition' : 'Regular / Wing Session',
      date: wp.date || '—',
      time: wp.time || '',
      venue: wp.venue || 'Campus',
      attended: reg.attended === true
    });
  });
  regularActivities.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  return {
    identity: {
      name: student.name || 'Student',
      cicNo: student.cicNo || '—',
      className,
      sectionName,
      teamName: team?.name || 'Unassigned'
    },
    summitSummary: {
      totalSummits: summitRows.length,
      summitsAttended,
      summitsAbsent,
      markedSummits,
      attendancePct,
      attendancePctDisplay,
      summitRows
    },
    regularActivities
  };
}

const STUDENT_REPORT_STYLES = `
  .sr-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    border-bottom: 2px solid #0F2A4A;
    padding-bottom: 10px;
    margin-bottom: 14px;
  }
  .sr-title { font-size: 17pt; font-weight: 800; color: #0F2A4A; margin: 0; }
  .sr-sub { font-size: 9.5pt; color: #0E7C86; font-weight: 700; margin: 2px 0 0 0; }
  .sr-meta { text-align: right; font-size: 8.5pt; color: #475569; }
  .sr-identity {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    padding: 8px 12px;
    margin-bottom: 14px;
    font-size: 9pt;
  }
  .sr-section-title {
    font-size: 11pt;
    font-weight: 800;
    color: #0F2A4A;
    border-left: 4px solid #0E7C86;
    padding-left: 8px;
    margin: 14px 0 8px 0;
  }
  .sr-kpi-row {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
    margin-bottom: 10px;
  }
  .sr-kpi {
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    padding: 7px 10px;
    background: #fff;
  }
  .sr-kpi-label { font-size: 7.5pt; text-transform: uppercase; color: #64748b; font-weight: 700; }
  .sr-kpi-val { font-size: 13pt; font-weight: 800; color: #0F2A4A; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
  th {
    background: #0F2A4A;
    color: #fff;
    font-size: 8.5pt;
    text-align: left;
    padding: 6px 8px;
    text-transform: uppercase;
  }
  td {
    border-bottom: 1px solid #e2e8f0;
    padding: 6px 8px;
    font-size: 9pt;
    vertical-align: top;
  }
  tr:nth-child(even) td { background: #f8fafc; }
  .badge-ok { color: #15803d; font-weight: 700; }
  .badge-abs { color: #b91c1c; font-weight: 700; }
`;

export function printSingleStudentReport(params) {
  const data = buildStudentReportData(params);
  const { identity, summitSummary, regularActivities } = data;
  const printedDate = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  const summitRowsHtml = summitSummary.summitRows
    .map((sr) => {
      const attClass = sr.attendanceStatus === 'Attended' ? 'badge-ok' : sr.attendanceStatus === 'Absent' ? 'badge-abs' : '';
      const progsHtml =
        sr.programs.length === 0
          ? '<span style="color:#64748b;">No summit competitions enrolled</span>'
          : sr.programs
              .map((p) => {
                const scoreText = p.isAbsent
                  ? 'Registered (Absent) • 0.0/10 (0.0 pts)'
                  : p.finalMark != null
                    ? `${p.finalMark.toFixed(1)}/${p.maxMarks} (Grade ${p.grade} • ${p.pointsEarned.toFixed(1)} pts)`
                    : 'Pending';
                return `<div><strong>${esc(p.programName)}</strong> <span style="color:#64748b;font-size:8.5pt;">(${esc(p.skill)} • ${esc(p.format)})</span> &mdash; ${esc(scoreText)}</div>`;
              })
              .join('');
      const sesInfo = sr.sessionsTotal > 0 ? ` (${sr.sessionsAttended}/${sr.sessionsTotal})` : '';
      return `
        <tr>
          <td><strong>${esc(sr.summitName)}</strong><br/><span style="color:#64748b;font-size:8pt;">${esc(sr.date)}</span></td>
          <td class="${attClass}">${esc(sr.attendanceStatus)}${esc(sesInfo)}</td>
          <td>${progsHtml}</td>
        </tr>
      `;
    })
    .join('');

  const regularRowsHtml = regularActivities
    .map(
      (act, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td><strong>${esc(act.title)}</strong><br/><span style="color:#64748b;font-size:8pt;">${esc(act.type)}</span></td>
        <td>${esc(act.organizer)}</td>
        <td>${esc(act.date)}${act.time ? ` • ${esc(act.time)}` : ''}</td>
        <td class="${act.attended ? 'badge-ok' : ''}">${act.attended ? 'Attended' : 'Registered'}</td>
      </tr>
    `
    )
    .join('');

  const contentHtml = `
    <div class="sr-header">
      <div>
        <h1 class="sr-title">MUSF Union &bull; Individual Student Report</h1>
        <p class="sr-sub">Summit &amp; Regular Activity Dossier</p>
      </div>
      <div class="sr-meta">
        <div><strong>Generated:</strong> ${esc(printedDate)}</div>
      </div>
    </div>

    <div class="sr-identity">
      <div><span class="sr-kpi-label">Student Name</span><br/><strong>${esc(identity.name)}</strong></div>
      <div><span class="sr-kpi-label">CIC Number</span><br/><strong>${esc(identity.cicNo)}</strong></div>
      <div><span class="sr-kpi-label">Class &amp; Section</span><br/><strong>${esc(identity.className)} &bull; ${esc(identity.sectionName)}</strong></div>
      <div><span class="sr-kpi-label">House Team</span><br/><strong>${esc(identity.teamName)}</strong></div>
    </div>

    <h2 class="sr-section-title">Section 1 &mdash; Summit Participation &amp; Attendance Summary</h2>
    <div class="sr-kpi-row">
      <div class="sr-kpi">
        <div class="sr-kpi-label">Total Summits</div>
        <div class="sr-kpi-val">${summitSummary.totalSummits}</div>
      </div>
      <div class="sr-kpi">
        <div class="sr-kpi-label">Summits Attended</div>
        <div class="sr-kpi-val" style="color:#15803d;">${summitSummary.summitsAttended}</div>
      </div>
      <div class="sr-kpi">
        <div class="sr-kpi-label">Summits Absent</div>
        <div class="sr-kpi-val" style="color:#b91c1c;">${summitSummary.summitsAbsent}</div>
      </div>
      <div class="sr-kpi">
        <div class="sr-kpi-label">Summit Attendance %</div>
        <div class="sr-kpi-val" style="color:#0E7C86;">${summitSummary.attendancePctDisplay || '-'}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:24%;">Summit &amp; Date</th>
          <th style="width:20%;">Attendance</th>
          <th>Enrolled Summit Programs &amp; Results</th>
        </tr>
      </thead>
      <tbody>
        ${summitRowsHtml || '<tr><td colspan="3" style="text-align:center;color:#64748b;padding:12px;">No summit participation or attendance recorded yet.</td></tr>'}
      </tbody>
    </table>

    <h2 class="sr-section-title">Section 2 &mdash; Regular / Wing Programs &amp; General Activities</h2>
    <table>
      <thead>
        <tr>
          <th style="width:36px;text-align:center;">#</th>
          <th>Program / Activity</th>
          <th>Wing / Organizer</th>
          <th>Date &amp; Time</th>
          <th style="width:16%;">Status</th>
        </tr>
      </thead>
      <tbody>
        ${regularRowsHtml || '<tr><td colspan="5" style="text-align:center;color:#64748b;padding:12px;">No regular/wing activities recorded yet.</td></tr>'}
      </tbody>
    </table>
  `;

  return printHtmlDocument({
    title: `Student Report - ${identity.name}`,
    contentHtml,
    styles: STUDENT_REPORT_STYLES,
    orientation: 'portrait'
  });
}

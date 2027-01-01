import * as XLSX from 'xlsx';
import academicExcelBuilderPy from './academic_excel_builder.py?raw';

let pyodideReadyPromise = null;

async function getPyodideWithOpenpyxl() {
  if (pyodideReadyPromise) return pyodideReadyPromise;

  pyodideReadyPromise = (async () => {
    if (typeof window.loadPyodide !== 'function') {
      await new Promise((resolve, reject) => {
        const existing = document.querySelector('script[data-pyodide-loader="true"]');
        if (existing) {
          existing.addEventListener('load', resolve, { once: true });
          existing.addEventListener('error', () => reject(new Error('Failed to load Pyodide')), { once: true });
          return;
        }
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/pyodide.js';
        script.async = true;
        script.dataset.pyodideLoader = 'true';
        script.onload = resolve;
        script.onerror = () => reject(new Error('Failed to load Pyodide script'));
        document.head.appendChild(script);
      });
    }

    const pyodide = await window.loadPyodide({
      indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/',
    });
    await pyodide.loadPackage('micropip');
    const micropip = pyodide.pyimport('micropip');
    await micropip.install('openpyxl');
    await pyodide.runPythonAsync(academicExcelBuilderPy);
    return pyodide;
  })();

  try {
    return await pyodideReadyPromise;
  } catch (err) {
    pyodideReadyPromise = null;
    throw err;
  }
}

/**
 * Downloads a sample student Excel template
 */
export function downloadStudentTemplate() {
  const sampleData = [
    {
      "Name": "Ahmad Faris",
      "CIC Number": "23980",
      "Class": "Class 1",
      "Group": "A",
      "Field": "General"
    },
    {
      "Name": "Muhammed Sinan",
      "CIC Number": "22934",
      "Class": "Class 2",
      "Group": "B",
      "Field": "General"
    },
    {
      "Name": "Ammar Farooq",
      "CIC Number": "21724",
      "Class": "Class 3",
      "Group": "C",
      "Field": "Communicative"
    },
    {
      "Name": "Rashid Hashmi",
      "CIC Number": "21015",
      "Class": "Class 4",
      "Group": "A",
      "Field": "Creative & Media"
    },
    {
      "Name": "Rayyan Shafi",
      "CIC Number": "20194",
      "Class": "Class 5",
      "Group": "C",
      "Field": "Management & Psychological"
    }
  ];

  const ws = XLSX.utils.json_to_sheet(sampleData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Students Template");
  XLSX.writeFile(wb, "MUSF_Student_Import_Template.xlsx");
}

/**
 * Parses an uploaded Excel or CSV file into row objects
 */
export function parseStudentExcel(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const json = XLSX.utils.sheet_to_json(worksheet, { defval: "" });
        resolve(json);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Exports credentials sheet for students
 */
export function exportCredentialsExcel(studentsList, teamsMap, classesMap, fieldsMap = {}) {
  const data = studentsList.map(s => ({
    "Chest No": s.chestNo || "-",
    "CIC Number": s.cicNo || "-",
    "Student Name": s.name || "-",
    "Section": s.sectionId === 'aliya' ? 'Aliya' : 'Thamheediyya',
    "Class": classesMap[s.classId]?.name || s.classId || "-",
    "Team / Group": teamsMap[s.teamId]?.name || s.teamId || "-",
    "Field": s.sectionId === 'aliya' ? (fieldsMap[s.fieldId]?.name || s.fieldId || "Unassigned") : "Foundational Academic",
    "Username": s.username || s.cicNo || "-",
    "Initial Password": s.initialPassword || s.cicNo || "student123"
  }));

  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Credentials");
  XLSX.writeFile(wb, `MUSF_Student_Credentials_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

/**
 * Exports monthly performance report to Excel with Section & Field metadata
 */
export function exportMonthlyReportExcel(reportRows, monthName, meta = {}) {
  const headerInfo = [
    { "Date": `Institution: Majlis Umariyya Wafy College | MUSF Summit Register` },
    { "Date": `Month: ${monthName} | Summit: ${meta.summitName || 'All'} | Section: ${meta.section || 'All'} | Field: ${meta.field || 'All'}` },
    {}
  ];

  const data = reportRows.map(row => ({
    "Date": row.date,
    "Program": row.programName,
    "Section": row.sectionName || row.section || "-",
    "Field": row.fieldName || row.field || "-",
    "Type": row.type,
    "Participant": row.participantName,
    "Chest No": row.chestNo,
    "Class": row.className,
    "Team": row.teamName,
    "Final Mark (out of 10)": row.obtainedMark != null ? Number(row.obtainedMark).toFixed(2) : "-",
    "Grade": row.grade || "-"
  }));

  const ws = XLSX.utils.json_to_sheet([...headerInfo, ...data]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `Report-${monthName}`);
  XLSX.writeFile(wb, `MUSF_Summit_Report_${monthName}.xlsx`);
}

/**
 * Exports Overall Leaderboard & Ranks to Excel
 */
export function exportLeaderboardExcel(teamStandings, studentStandings, meta = {}) {
  const wb = XLSX.utils.book_new();

  // Team Sheet (Section-wise & Combined)
  const teamData = teamStandings.map(t => ({
    "Overall Rank": t.rank,
    "Team Name": t.name,
    "Leader": t.leaderName,
    "Members": t.memberCount,
    "Thamheediyya Points": t.thamheediyyaPoints != null ? t.thamheediyyaPoints.toFixed(1) : "-",
    "Aliya Points": t.aliyaPoints != null ? t.aliyaPoints.toFixed(1) : "-",
    "Total Points": t.totalPoints.toFixed(1),
    "Marks %": t.marksPercentage.toFixed(1) + "%",
    "Avg Attendance": t.avgAttendancePct.toFixed(1) + "%",
    "1st Places": t.firstPlaces,
    "2nd Places": t.secondPlaces,
    "3rd Places": t.thirdPlaces
  }));
  const wsTeams = XLSX.utils.json_to_sheet(teamData);
  XLSX.utils.book_append_sheet(wb, wsTeams, "Team Standings");

  // Student Sheet
  const studentData = studentStandings.map(s => ({
    "Overall Rank": s.overallRank || s.rank,
    "Section Rank": s.sectionRank || "-",
    "Class Rank": s.classRank || "-",
    "Student Name": s.name,
    "Chest No": s.chestNo,
    "CIC Number": s.cicNo,
    "Section": s.sectionName || (s.sectionId === 'aliya' ? 'Aliya' : 'Thamheediyya'),
    "Class": s.className,
    "Team": s.teamName,
    "Total Marks": s.totalMarks.toFixed(1),
    "Marks %": s.marksPercentage.toFixed(1) + "%",
    "Attendance %": s.attendancePercentage.toFixed(1) + "%",
    "OPS Composite Score": s.overallPerformanceScore != null ? s.overallPerformanceScore.toFixed(1) : "-",
    "1st Places": s.firstPlaces,
    "2nd Places": s.secondPlaces,
    "3rd Places": s.thirdPlaces
  }));
  const wsStudents = XLSX.utils.json_to_sheet(studentData);
  XLSX.utils.book_append_sheet(wb, wsStudents, "Student Standings");

  XLSX.writeFile(wb, `MUSF_Summit_Leaderboard_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

/**
 * Report 1: Exports Summit Program List (Section-wise & Field-wise with participants per team)
 */
export function exportSummitProgramListExcel(rows, meta = {}) {
  const header = [
    { "Program": `Institution: Majlis Umariyya Wafy College | MUSF Summit Register` },
    { "Program": `Report: Summit Program List | Summit: ${meta.summitName || 'All'} | Section: ${meta.section || 'All'} | Field: ${meta.field || 'All'}` },
    {}
  ];

  const data = rows.map(r => ({
    "Program": r.programName,
    "Section": r.sectionName,
    "Field": r.fieldName,
    "Format": r.type,
    "Scheduled Time": r.time,
    "Venue": r.stage,
    "Allowed / Team": r.defaultAllowed,
    "Total Registered": r.totalRegistered,
    "Teams Participating": r.participatingTeams
  }));

  const ws = XLSX.utils.json_to_sheet([...header, ...data]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Summit Programs");
  XLSX.writeFile(wb, `MUSF_Summit_Programs_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

/**
 * Report 2: Exports Participation Report (team-wise, class-wise, field-wise)
 */
export function exportParticipationReportExcel(rows, meta = {}) {
  const data = rows.map(r => ({
    "Participant Name": r.studentName,
    "Chest No": r.chestNo,
    "CIC No": r.cicNo,
    "Section": r.sectionName,
    "Class": r.className,
    "House Team": r.teamName,
    "Field": r.fieldName,
    "Program": r.programName,
    "Summit": r.summitName
  }));

  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Participation");
  XLSX.writeFile(wb, `MUSF_Participation_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

/**
 * Report 3: Exports Field-wise Performance Report
 */
export function exportFieldPerformanceExcel(rows, meta = {}) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Field Performance");
  XLSX.writeFile(wb, `MUSF_Field_Performance_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

/**
 * Report 4: Exports Aliya Team Program Assignment Matrix Report
 */
export function exportAssignmentMatrixExcel(rows, meta = {}) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Assignment Matrix");
  XLSX.writeFile(wb, `MUSF_Aliya_Assignment_Matrix_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

/**
 * Report 5: Exports Team Registration Status Report
 * Per summit, per section, per team, per program: allowed, filled, empty slots, and nominating leader
 */
export function exportTeamRegistrationStatusExcel(rows, meta = {}) {
  const data = rows.map(r => ({
    "Program": r.programName,
    "Section": r.sectionName,
    "Field": r.fieldName,
    "House Team": r.teamName,
    "Format": r.format,
    "Allowed Slots": r.allowedSlots,
    "Filled Slots": r.filledSlots,
    "Empty Slots": r.emptySlots,
    "Status": r.isComplete ? "Complete" : `${r.emptySlots} Slots Unfilled`,
    "Nominated Students & Nominating Leader": r.nominationsDetail
  }));

  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Registration Status");
  XLSX.writeFile(wb, `MUSF_Team_Registration_Status_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

/**
 * Report: Exports Comprehensive Monthly or Multi-Month Academic Report (Multiple Tabular Worksheets)
 */
export async function exportComprehensiveReportExcel(reportData, periodTitle, reportType = 'monthly') {
  const pyodide = await getPyodideWithOpenpyxl();
  const payload = JSON.stringify({ reportData, periodTitle, reportType });
  pyodide.globals.set('_excel_payload', payload);
  const pyBytes = await pyodide.runPythonAsync('build_academic_excel(_excel_payload)');
  const uint8 = pyBytes.toJs({ create_pyproxies: false });
  if (typeof pyBytes.destroy === 'function') {
    pyBytes.destroy();
  }
  pyodide.globals.delete('_excel_payload');

  const blob = new Blob([uint8], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `MUSF_Academic_Report_${periodTitle.replace(/[^a-zA-Z0-9]/g, '_')}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

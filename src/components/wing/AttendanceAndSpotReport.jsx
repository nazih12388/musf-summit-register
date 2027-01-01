import React, { useState, useMemo } from 'react';
import { Download } from 'lucide-react';
import { SegmentedControl, DataTable, Tag } from '@/components/ui';
import { toTitleCase } from '@/utils/format';
import { exportRowsToExcel, exportTableToPdf } from '../../services/paymentsService';

/**
 * Wing & Union Program Spot vs Online + Attendance Reports (separate from Summit Start/Mid/End attendance).
 * Exports clean Excel (.xlsx) and PDF tables.
 */
export const AttendanceAndSpotReport = ({
  wingPrograms = [],
  wings = [],
  students = []
}) => {
  const [reportTab, setReportTab] = useState('programs'); // 'programs' | 'wings' | 'students'
  const [studentAttFilter, setStudentAttFilter] = useState('all'); // 'all' | 'full_present' | 'has_absent' | 'not_marked'
  const wingsMap = useMemo(() => Object.fromEntries((wings || []).map((w) => [w.id, w])), [wings]);

  const nonMeeting = useMemo(
    () => (wingPrograms || []).filter((p) => p.type !== 'meeting'),
    [wingPrograms]
  );

  const programRows = useMemo(
    () =>
      nonMeeting.map((p) => {
        const list = Array.isArray(p.registeredStudents) ? p.registeredStudents : [];
        const spot = list.filter((r) => r.source === 'spot').length;
        const online = list.length - spot;
        const present = list.filter((r) => r.attended === true).length;
        const absent = list.filter((r) => r.attended === false).length;
        const pct = list.length > 0 ? Math.round((present / list.length) * 100) : 0;
        return {
          id: p.id,
          title: p.title,
          wingName: wingsMap[p.wingId]?.shortName || wingsMap[p.wingId]?.name || 'Union',
          date: p.date || '',
          online,
          spot,
          total: list.length,
          present,
          absent,
          attendancePct: `${pct}%`
        };
      }),
    [nonMeeting, wingsMap]
  );

  const wingRows = useMemo(() => {
    const map = new Map();
    (wings || []).forEach((w) =>
      map.set(w.id, {
        id: w.id,
        wingName: w.name,
        programs: 0,
        online: 0,
        spot: 0,
        total: 0,
        present: 0
      })
    );
    programRows.forEach((pr) => {
      const orig = nonMeeting.find((x) => x.id === pr.id);
      const wId = orig?.wingId;
      if (!wId) return;
      if (!map.has(wId)) {
        map.set(wId, { id: wId, wingName: pr.wingName, programs: 0, online: 0, spot: 0, total: 0, present: 0 });
      }
      const row = map.get(wId);
      row.programs += 1;
      row.online += pr.online;
      row.spot += pr.spot;
      row.total += pr.total;
      row.present += pr.present;
    });
    return Array.from(map.values()).map((r) => ({
      ...r,
      attendancePct: r.total > 0 ? `${Math.round((r.present / r.total) * 100)}%` : '0%'
    }));
  }, [wings, programRows, nonMeeting]);

  const studentRows = useMemo(() => {
    return (students || []).map((st) => {
      let registered = 0;
      let spot = 0;
      let present = 0;
      let absent = 0;
      nonMeeting.forEach((p) => {
        const reg = (p.registeredStudents || []).find(
          (r) => r.studentId === st.id || (st.cicNo && r.cicNo === st.cicNo)
        );
        if (reg) {
          registered += 1;
          if (reg.source === 'spot') spot += 1;
          if (reg.attended === true) present += 1;
          else if (reg.attended === false) absent += 1;
        }
      });
      const marked = present + absent;
      return {
        id: st.id,
        name: toTitleCase(st.name),
        cicNo: st.cicNo || '—',
        registered,
        spot,
        present,
        absent,
        marked,
        attendancePct: marked > 0 ? `${Math.round((present / marked) * 100)}%` : '—'
      };
    });
  }, [students, nonMeeting]);

  const filteredStudentRows = useMemo(() => {
    if (studentAttFilter === 'full_present') {
      return studentRows.filter((r) => r.marked > 0 && r.present === r.marked && r.absent === 0);
    }
    if (studentAttFilter === 'has_absent') {
      return studentRows.filter((r) => r.absent > 0);
    }
    if (studentAttFilter === 'not_marked') {
      return studentRows.filter((r) => r.marked === 0);
    }
    return studentRows;
  }, [studentRows, studentAttFilter]);

  const activeData =
    reportTab === 'programs' ? programRows : reportTab === 'wings' ? wingRows : filteredStudentRows;

  const activeColumns =
    reportTab === 'programs'
      ? [
          { key: 'title', label: 'Program', sortable: true },
          { key: 'wingName', label: 'Sub committee', sortable: true },
          { key: 'online', label: 'Online', sortable: true, align: 'right' },
          { key: 'spot', label: 'Spot', sortable: true, align: 'right' },
          { key: 'present', label: 'Present', sortable: true, align: 'right' },
          { key: 'attendancePct', label: 'Att %', align: 'right' }
        ]
      : reportTab === 'wings'
        ? [
            { key: 'wingName', label: 'Sub committee', sortable: true },
            { key: 'programs', label: 'Programs', sortable: true, align: 'right' },
            { key: 'online', label: 'Online', sortable: true, align: 'right' },
            { key: 'spot', label: 'Spot', sortable: true, align: 'right' },
            { key: 'present', label: 'Present', sortable: true, align: 'right' },
            { key: 'attendancePct', label: 'Att %', align: 'right' }
          ]
        : [
            { key: 'name', label: 'Student', sortable: true },
            { key: 'cicNo', label: 'CIC', sortable: true },
            { key: 'registered', label: 'Programs', sortable: true, align: 'right' },
            { key: 'spot', label: 'Spot', sortable: true, align: 'right' },
            { key: 'present', label: 'Present', sortable: true, align: 'right' },
            { key: 'attendancePct', label: 'Att %', align: 'right' }
          ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl
          layoutIdPrefix="attSpotReportSeg"
          value={reportTab}
          onChange={setReportTab}
          options={[
            { id: 'programs', label: 'Program-wise' },
            { id: 'wings', label: 'Sub committee-wise' },
            { id: 'students', label: 'Student-wise' }
          ]}
        />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              exportRowsToExcel(
                activeData,
                `Report_${reportTab}`,
                `MUSF_Program_Attendance_${reportTab}.xlsx`
              )
            }
            className="min-h-[40px] px-3 py-1.5 rounded-[10px] border border-[#E2E8F0] dark:border-white/[0.1] bg-white dark:bg-[#111B2B] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#0E7C86]" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={() =>
              exportTableToPdf({
                title: `Union Programs & Attendance Report (${reportTab})`,
                subtitle: 'Spot vs online registrations & attendance percentage',
                columns: activeColumns,
                rows: activeData,
                fileName: `MUSF_Program_Attendance_${reportTab}.pdf`
              })
            }
            className="min-h-[40px] px-3 py-1.5 rounded-[10px] bg-[#0E7C86] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>
        </div>
      </div>

      {reportTab === 'students' && (
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: 'All Students' },
            { id: 'full_present', label: 'Full Present' },
            { id: 'has_absent', label: 'Absent' },
            { id: 'not_marked', label: 'Not Marked' }
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStudentAttFilter(opt.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition ${
                studentAttFilter === opt.id
                  ? 'bg-[#0E7C86] text-white'
                  : 'bg-white dark:bg-[#0B1320] text-slate-600 dark:text-slate-300 border border-[#E2E8F0] dark:border-white/[0.1]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      <DataTable
        rows={activeData}
        columns={activeColumns}
        searchPlaceholder="Filter report rows..."
        searchKeys={['title', 'wingName', 'name', 'cicNo']}
        renderMobileRow={(row) => (
          <div key={row.id} className="p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[14px] font-medium text-[#0F2A4A] dark:text-slate-100 truncate">
                {row.title || row.name || row.wingName}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Online: {row.online ?? row.registered} • Spot: {row.spot} • Present: {row.present}
              </div>
            </div>
            <Tag variant="teal">{row.attendancePct}</Tag>
          </div>
        )}
      />
    </div>
  );
};

export default AttendanceAndSpotReport;

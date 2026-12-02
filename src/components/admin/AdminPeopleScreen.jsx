import React, { useState, useMemo } from 'react';
import { UserPlus, Shield, Trash2, Edit2, KeyRound, ArrowRightLeft, X, Upload, Printer } from 'lucide-react';
import {
  Hero,
  ListRow,
  Tag,
  SegmentedControl,
  DataTable,
  Sheet
} from '@/components/ui';
import { toTitleCase } from '@/utils/format';
import { DEFAULT_POSITIONS } from '../../config/permissions';
import { BulkClassChangeModal } from './BulkClassChangeModal';
import { BulkImportStudentsModal } from './BulkImportStudentsModal';
import { printHtmlDocument } from '../../utils/printHelper';
import { useLanguage } from '../../context/LanguageContext';

export const AdminPeopleScreen = ({
  initialSegment = 'students',
  initialOpenSheet = null,
  students = [],
  classes = [],
  sections = [],
  teams = [],
  wings = [],
  unionOfficials = [],
  positions = DEFAULT_POSITIONS,
  classesMap = {},
  actorName = 'admin',
  onAddStudent,
  onUpdateStudent,
  onDeleteStudent,
  onBulkImportStudents,
  onAppointOfficial,
  onUpdateOfficial,
  onRemoveOfficial
}) => {
  const { tr } = useLanguage();
  const [segment, setSegment] = useState(initialSegment); // 'students' | 'officials'
  const [bulkClassModalOpen, setBulkClassModalOpen] = useState(false);
  const [bulkImportModalOpen, setBulkImportModalOpen] = useState(false);
  const [bulkSuccessToast, setBulkSuccessToast] = useState('');

  const allPositions = useMemo(() => {
    const map = new Map();
    DEFAULT_POSITIONS.forEach((p) => map.set(p.id, p));
    (positions || []).forEach((p) => {
      if (p?.id) map.set(p.id, { ...(map.get(p.id) || {}), ...p });
    });
    return Array.from(map.values()).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  }, [positions]);

  const [customDesignations, setCustomDesignations] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('musf_custom_designations') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const [newDesignationInput, setNewDesignationInput] = useState('');
  const [showAddDesignation, setShowAddDesignation] = useState(false);

  const availableDesignations = useMemo(() => {
    const set = new Set(['Treasurer', 'Chairman', 'Wing Convenor', 'Assistant Convenor', ...customDesignations]);
    (unionOfficials || []).forEach((o) => {
      if (o?.designation && o.designation !== 'Union Official') set.add(o.designation);
    });
    return Array.from(set);
  }, [customDesignations, unionOfficials]);

  const handleAddCustomDesignation = () => {
    const val = newDesignationInput.trim();
    if (!val) return;
    const next = Array.from(new Set([...customDesignations, val]));
    setCustomDesignations(next);
    try {
      localStorage.setItem('musf_custom_designations', JSON.stringify(next));
    } catch {}
    const lower = val.toLowerCase();
    const inferredPos = lower.includes('treasurer')
      ? 'treasurer'
      : lower.includes('assist') || lower.includes('joint')
      ? 'assistant_convenor'
      : lower.includes('conven') || lower.includes('wing') || lower.includes('leader')
      ? 'wing_convenor'
      : 'executive';
    setAppointForm((prev) => ({ ...prev, positionId: inferredPos, designation: val }));
    setNewDesignationInput('');
    setShowAddDesignation(false);
  };

  const [studentSheetOpen, setStudentSheetOpen] = useState(initialOpenSheet === 'student');
  const [editingStudent, setEditingStudent] = useState(null);
  const [studentForm, setStudentForm] = useState({
    name: '',
    cicNo: '',
    classId: classes[0]?.id || '',
    sectionId: sections[0]?.id || '',
    teamId: teams[0]?.id || '',
    phone: '',
    rollNo: ''
  });

  const [appointOpen, setAppointOpen] = useState(initialOpenSheet === 'appoint');
  const [editingOfficial, setEditingOfficial] = useState(null);
  const [passwordTargetOfficial, setPasswordTargetOfficial] = useState(null);
  const [newOfficialPassword, setNewOfficialPassword] = useState('');
  const [appointForm, setAppointForm] = useState({
    studentId: '',
    name: '',
    cicNo: '',
    positionId: 'treasurer',
    designation: 'Treasurer',
    assignedWingId: 'all',
    assignedWingIds: [],
    password: '',
    phone: ''
  });

  const openNewStudent = () => {
    setEditingStudent(null);
    setStudentForm({
      name: '',
      cicNo: '',
      classId: classes[0]?.id || '',
      sectionId: sections[0]?.id || '',
      teamId: teams[0]?.id || '',
      phone: '',
      rollNo: ''
    });
    setStudentSheetOpen(true);
  };

  const openEditStudent = (st) => {
    setEditingStudent(st);
    setStudentForm({
      name: st.name || '',
      cicNo: st.cicNo || '',
      classId: st.classId || '',
      sectionId: st.sectionId || '',
      teamId: st.teamId || '',
      phone: st.phone || '',
      rollNo: st.rollNo || ''
    });
    setStudentSheetOpen(true);
  };

  const handleSaveStudent = async (e) => {
    e.preventDefault();
    if (!studentForm.name.trim()) return;
    if (editingStudent) {
      await onUpdateStudent?.(editingStudent.id, studentForm, actorName);
    } else {
      await onAddStudent?.(studentForm, actorName);
    }
    setStudentSheetOpen(false);
  };

  const openNewOfficial = () => {
    setEditingOfficial(null);
    setAppointForm({
      studentId: '',
      name: '',
      cicNo: '',
      positionId: 'treasurer',
      designation: 'Treasurer',
      assignedWingId: 'all',
      assignedWingIds: [],
      password: '',
      phone: ''
    });
    setAppointOpen(true);
  };

  const openEditOfficial = (official) => {
    setEditingOfficial(official);
    const wingList =
      Array.isArray(official.assignedWingIds) && official.assignedWingIds.length > 0
        ? official.assignedWingIds
        : official.assignedWingId && official.assignedWingId !== 'all'
          ? [official.assignedWingId]
          : [];
    setAppointForm({
      studentId: official.studentId || '',
      name: official.name || '',
      cicNo: official.cicNo || '',
      username: official.username || '',
      positionId: official.positionId || 'wing_convenor',
      designation: official.designation || 'Union Official',
      assignedWingId: official.assignedWingId || wingList[0] || 'all',
      assignedWingIds: wingList,
      password: '',
      phone: official.phone || ''
    });
    setAppointOpen(true);
  };

  const handlePrintOfficials = () => {
    const rowsHtml = (unionOfficials || [])
      .map((o, i) => {
        const wingNames = Array.isArray(o.assignedWingIds) && o.assignedWingIds.length > 0
          ? o.assignedWingIds.map((wId) => wings.find((w) => w.id === wId)?.shortName || wId).join(', ')
          : o.assignedWingId && o.assignedWingId !== 'all'
          ? (wings.find((w) => w.id === o.assignedWingId)?.shortName || o.assignedWingId)
          : 'Union Executive';
        return `
          <tr>
            <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;">${i + 1}</td>
            <td style="padding:8px;border:1px solid #cbd5e1;font-weight:600;">${toTitleCase(o.name || '')}</td>
            <td style="padding:8px;border:1px solid #cbd5e1;">${o.designation || 'Official'}</td>
            <td style="padding:8px;border:1px solid #cbd5e1;">${wingNames}</td>
            <td style="padding:8px;border:1px solid #cbd5e1;font-family:monospace;">${o.username || '—'}</td>
            <td style="padding:8px;border:1px solid #cbd5e1;font-family:monospace;">${o.initialPassword || o.password || 'union123'}</td>
          </tr>
        `;
      })
      .join('');

    const html = `
      <div style="font-family:Arial,sans-serif;color:#0F172A;">
        <h2 style="margin:0 0 4px 0;color:#0F2A4A;">MUSF Students' Union — Officials & Login Credentials</h2>
        <p style="margin:0 0 14px 0;font-size:12px;color:#475569;">Generated on ${new Date().toLocaleDateString('en-IN')}</p>
        <table style="width:100%;border-collapse:collapse;font-size:12px;">
          <thead>
            <tr style="background:#f1f5f9;">
              <th style="padding:8px;border:1px solid #cbd5e1;">#</th>
              <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">Name</th>
              <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">Designation</th>
              <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">Wing</th>
              <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">Username</th>
              <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">Password</th>
            </tr>
          </thead>
          <tbody>${rowsHtml || '<tr><td colspan="6" style="padding:12px;text-align:center;">No officials appointed yet.</td></tr>'}</tbody>
        </table>
      </div>
    `;
    printHtmlDocument({ title: 'MUSF Officials & Credentials', contentHtml: html });
  };

  const handleSaveAppointment = async (e) => {
    e.preventDefault();
    const pos = allPositions.find((p) => p.id === appointForm.positionId);
    const st = students.find((s) => s.id === appointForm.studentId);
    const resolvedName = st?.name || appointForm.name.trim();
    if (!resolvedName) return;

    const isExec = pos?.category === 'executive' || pos?.id === 'admin';
    const wingIds = isExec
      ? []
      : appointForm.assignedWingIds.length > 0
        ? appointForm.assignedWingIds
        : appointForm.assignedWingId && appointForm.assignedWingId !== 'all'
          ? [appointForm.assignedWingId]
          : [];

    const payload = {
      studentId: st?.id || null,
      name: resolvedName,
      cicNo: st?.cicNo || appointForm.cicNo.trim(),
      classId: st?.classId || '',
      teamId: st?.teamId || '',
      positionId: appointForm.positionId,
      designation: appointForm.designation || pos?.name || 'Union Official',
      category: isExec ? 'executive' : 'convener',
      role: isExec ? 'executive' : 'convener',
      assignedWingId: isExec ? 'all' : wingIds[0] || '',
      assignedWingIds: wingIds,
      phone: st?.phone || appointForm.phone.trim()
    };
    if (appointForm.username && appointForm.username.trim()) {
      payload.username = appointForm.username.trim();
    }
    if (appointForm.password.trim()) {
      payload.password = appointForm.password.trim();
    } else if (!editingOfficial) {
      payload.password = 'union123';
    }

    if (editingOfficial) {
      await onUpdateOfficial?.(editingOfficial.id, payload, actorName);
    } else {
      await onAppointOfficial?.(payload, actorName);
    }
    setEditingOfficial(null);
    setAppointOpen(false);
  };

  const wingsMap = useMemo(() => Object.fromEntries((wings || []).map((w) => [w.id, w])), [wings]);

  const studentColumns = [
    {
      key: 'name',
      label: 'Student',
      sortable: true,
      render: (s) => (
        <div>
          <div className="font-medium">{toTitleCase(s.name)}</div>
          {s.phone && <div className="text-xs text-slate-500">{s.phone}</div>}
        </div>
      )
    },
    { key: 'cicNo', label: 'CIC', sortable: true },
    {
      key: 'classId',
      label: 'Class',
      sortable: true,
      render: (s) => classesMap[s.classId]?.name || s.className || '—'
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (s) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openEditStudent(s);
            }}
            className="p-2 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] text-slate-600 cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDeleteStudent?.(s.id, actorName);
            }}
            className="p-2 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] text-[#DC2626] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )
    }
  ];

  const officialColumns = [
    {
      key: 'name',
      label: 'Official',
      sortable: true,
      render: (o) => (
        <div>
          <div className="font-medium">{toTitleCase(o.name)}</div>
          <div className="text-xs text-slate-500">{o.username || '—'}</div>
        </div>
      )
    },
    { key: 'designation', label: 'Position', sortable: true },
    {
      key: 'assignedWingId',
      label: 'Wing',
      render: (o) => {
        if (o.assignedWingId === 'all' || (!o.assignedWingId && !o.assignedWingIds?.length)) {
          return 'All wings';
        }
        const ids = Array.isArray(o.assignedWingIds) && o.assignedWingIds.length > 0
          ? o.assignedWingIds
          : [o.assignedWingId];
        return ids.map((id) => wingsMap[id]?.shortName || wingsMap[id]?.name || id).join(', ');
      }
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (o) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setNewOfficialPassword('');
              setPasswordTargetOfficial(o);
            }}
            className="p-2 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] text-[#0E7C86] cursor-pointer"
            title="Set / reset password (Admin only)"
          >
            <KeyRound className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openEditOfficial(o);
            }}
            className="p-2 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] text-slate-600 cursor-pointer"
            title="Edit office bearer"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemoveOfficial?.(o.id, actorName);
            }}
            className="p-2 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] text-[#DC2626] cursor-pointer"
            title="Remove office bearer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )
    }
  ];

  return (
    <div className="space-y-6 pb-8 select-none">
      <Hero
        variant="inner"
        hasOverlap={false}
        title={tr('People', 'അംഗങ്ങൾ')}
        subtitle={tr('Students directory & appointed union office bearers', 'വിദ്യാർത്ഥികളും യൂണിയൻ ഭാരവാഹികളും')}
        action={
          segment === 'students' ? (
            <div className="flex items-center gap-2 flex-wrap justify-end">
              <button
                type="button"
                onClick={() => setBulkImportModalOpen(true)}
                className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-white/15 hover:bg-white/25 text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>{tr('Bulk import', 'ബൾക്ക് ആഡ്')}</span>
              </button>
              <button
                type="button"
                onClick={() => setBulkClassModalOpen(true)}
                className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-white/15 hover:bg-white/25 text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowRightLeft className="w-4 h-4" />
                <span>{tr('Bulk upgrade class', 'ക്ലാസ് അപ്‌ഗ്രേഡ്')}</span>
              </button>
              <button
                type="button"
                onClick={openNewStudent}
                className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-white text-[#0F2A4A] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <UserPlus className="w-4 h-4 text-[#0E7C86]" />
                <span>{tr('Add student', 'വിദ്യാർത്ഥി')}</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 flex-wrap justify-end">
              <button
                type="button"
                onClick={handlePrintOfficials}
                className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-white/15 hover:bg-white/25 text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>{tr('Print', 'പ്രിന്റ്')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  openNewOfficial();
                  setAppointForm((prev) => ({
                    ...prev,
                    positionId: 'wing_convenor',
                    designation: 'Wing Convenor'
                  }));
                }}
                className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-white/15 hover:bg-white/25 text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Shield className="w-4 h-4" />
                <span>{tr('Appoint Wing Convenor', 'വിംഗ് കൺവീനർ')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  openNewOfficial();
                  setAppointForm((prev) => ({
                    ...prev,
                    positionId: 'executive',
                    designation: ''
                  }));
                }}
                className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-white text-[#0F2A4A] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Shield className="w-4 h-4 text-[#0E7C86]" />
                <span>{tr('Appoint Official', 'ഭാരവാഹിയെ നിയമിക്കുക')}</span>
              </button>
            </div>
          )
        }
      />

      <div className="px-4 sm:px-6 space-y-5">
        {bulkSuccessToast && (
          <div className="px-4 py-3 rounded-[12px] bg-[#E0F2F1] text-[#0E7C86] dark:bg-teal-950/60 dark:text-teal-300 text-[13px] font-medium flex items-center justify-between">
            <span>{bulkSuccessToast}</span>
            <button
              type="button"
              onClick={() => setBulkSuccessToast('')}
              className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <SegmentedControl
          layoutIdPrefix="adminPeopleSeg"
          value={segment}
          onChange={setSegment}
          options={[
            { id: 'students', label: tr('Students', 'വിദ്യാർത്ഥികൾ'), count: students.length },
            { id: 'officials', label: tr('Office bearers', 'ഭാരവാഹികൾ'), count: unionOfficials.length }
          ]}
        />

        {segment === 'students' ? (
          <DataTable
            rows={students}
            columns={studentColumns}
            searchPlaceholder="Search student name, CIC, or phone..."
            searchKeys={['name', 'cicNo', 'phone']}
            filters={[
              { id: 'all', label: 'All classes' },
              ...classes.map((c) => ({ id: c.id, label: c.name }))
            ]}
            filterFn={(row, fId) => fId === 'all' || row.classId === fId}
            renderMobileRow={(s, idx) => (
              <ListRow
                key={s.id || idx}
                avatarName={s.name}
                avatarPhoto={s.photoUrl}
                title={toTitleCase(s.name)}
                subtitle={[s.cicNo ? `CIC ${s.cicNo}` : null, classesMap[s.classId]?.name]
                  .filter(Boolean)
                  .join(' • ')}
                onClick={() => openEditStudent(s)}
              />
            )}
          />
        ) : (
          <DataTable
            rows={unionOfficials}
            columns={officialColumns}
            searchPlaceholder="Search office bearer, position, or username..."
            searchKeys={['name', 'designation', 'username', 'cicNo']}
            renderMobileRow={(o, idx) => (
              <ListRow
                key={o.id || idx}
                avatarName={o.name}
                avatarPhoto={o.photoUrl}
                title={toTitleCase(o.name)}
                subtitle={`${o.designation} • ${o.assignedWingId === 'all' || (!o.assignedWingId && !o.assignedWingIds?.length)
                  ? 'All wings'
                  : (Array.isArray(o.assignedWingIds) && o.assignedWingIds.length > 0
                    ? o.assignedWingIds
                    : [o.assignedWingId]
                  )
                    .map((id) => wingsMap[id]?.shortName || id)
                    .join(', ')
                  }`}
                tags={
                  o.designation?.toLowerCase().includes('treasurer')
                    ? [<Tag key="t" variant="teal">Treasurer</Tag>]
                    : []
                }
                onClick={() => openEditOfficial(o)}
                action={
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setNewOfficialPassword('');
                        setPasswordTargetOfficial(o);
                      }}
                      className="p-2 rounded-[8px] text-[#0E7C86] cursor-pointer"
                      title="Set / reset password"
                    >
                      <KeyRound className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveOfficial?.(o.id, actorName);
                      }}
                      className="p-2 rounded-[8px] text-[#DC2626] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                }
              />
            )}
          />
        )}
      </div>

      {/* Add / Edit Student Sheet */}
      <Sheet
        isOpen={studentSheetOpen}
        onClose={() => setStudentSheetOpen(false)}
        title={editingStudent ? 'Edit student' : 'Add student'}
      >
        <form onSubmit={handleSaveStudent} className="space-y-3 text-[13px]">
          <input
            type="text"
            required
            value={studentForm.name}
            onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })}
            placeholder="Full name"
            className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              required
              value={studentForm.cicNo}
              onChange={(e) => setStudentForm({ ...studentForm, cicNo: e.target.value })}
              placeholder="CIC number"
              className="px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
            <input
              type="text"
              value={studentForm.phone}
              onChange={(e) => setStudentForm({ ...studentForm, phone: e.target.value })}
              placeholder="Phone (optional)"
              className="px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={studentForm.classId}
              onChange={(e) => setStudentForm({ ...studentForm, classId: e.target.value })}
              className="px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            >
              <option value="">Select class</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={studentForm.teamId}
              onChange={(e) => setStudentForm({ ...studentForm, teamId: e.target.value })}
              className="px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            >
              <option value="">Select house team</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="w-full min-h-[44px] py-2.5 rounded-[10px] bg-[#0E7C86] text-white font-medium cursor-pointer"
          >
            {editingStudent ? 'Save student' : 'Create student'}
          </button>
        </form>
      </Sheet>

      {/* Appoint Office Bearer Sheet */}
      <Sheet
        isOpen={appointOpen}
        onClose={() => {
          setEditingOfficial(null);
          setAppointOpen(false);
        }}
        title={editingOfficial ? 'Edit office bearer' : 'Appoint office bearer'}
        subtitle="Select position (Treasurer, Chairman, Wing Convenor, etc.)"
      >
        <form onSubmit={handleSaveAppointment} className="space-y-3 text-[13px]">
          <select
            value={appointForm.studentId}
            onChange={(e) => setAppointForm({ ...appointForm, studentId: e.target.value })}
            className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          >
            <option value="">Pick existing student (or enter name below)</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {toTitleCase(s.name)} ({s.cicNo || '—'})
              </option>
            ))}
          </select>

          {!appointForm.studentId && (
            <input
              type="text"
              required
              value={appointForm.name}
              onChange={(e) => setAppointForm({ ...appointForm, name: e.target.value })}
              placeholder="Official name"
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
          )}

          <select
            value={appointForm.positionId}
            onChange={(e) => {
              const pos = allPositions.find((p) => p.id === e.target.value);
              setAppointForm({
                ...appointForm,
                positionId: e.target.value,
                designation: pos?.category === 'executive' ? '' : (pos?.name || e.target.value)
              });
            }}
            className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          >
            {allPositions
              .filter((p) => p.id !== 'admin')
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>

          <input
            type="text"
            value={appointForm.designation || ''}
            onChange={(e) => setAppointForm({ ...appointForm, designation: e.target.value })}
            placeholder="Designation (e.g. Sports Convenor, Media Secretary)"
            className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />

          {allPositions.find((p) => p.id === appointForm.positionId)?.category === 'wing' && (
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400 block">
                Assign wing(s) — select one or multiple
              </span>
              <div className="flex flex-wrap gap-1.5">
                {wings.map((w) => {
                  const selected = (appointForm.assignedWingIds || []).includes(w.id);
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => {
                        const prev = appointForm.assignedWingIds || [];
                        const next = selected
                          ? prev.filter((id) => id !== w.id)
                          : [...prev, w.id];
                        setAppointForm({
                          ...appointForm,
                          assignedWingIds: next,
                          assignedWingId: next[0] || ''
                        });
                      }}
                      className={`min-h-[36px] px-3 py-1 rounded-[8px] text-xs font-medium cursor-pointer border ${selected
                        ? 'bg-[#0E7C86] border-[#0E7C86] text-white'
                        : 'bg-white dark:bg-[#0B1320] border-[#E2E8F0] dark:border-white/[0.1] text-slate-700 dark:text-slate-300'
                        }`}
                    >
                      {w.shortName || w.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <input
            type="text"
            value={appointForm.username || ''}
            onChange={(e) => setAppointForm({ ...appointForm, username: e.target.value })}
            placeholder="Login username (e.g. sports_convener or cicNo)"
            className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />

          <input
            type="password"
            value={appointForm.password}
            onChange={(e) => setAppointForm({ ...appointForm, password: e.target.value })}
            placeholder={
              editingOfficial
                ? 'New password (leave blank to keep existing)'
                : 'Portal password (default union123)'
            }
            className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />

          <button
            type="submit"
            className="w-full min-h-[44px] py-2.5 rounded-[10px] bg-[#0E7C86] text-white font-medium cursor-pointer"
          >
            {editingOfficial ? 'Save office bearer' : 'Appoint official'}
          </button>
        </form>
      </Sheet>

      {/* Admin-Only Official / Wing Member Password Reset Sheet */}
      <Sheet
        isOpen={Boolean(passwordTargetOfficial)}
        onClose={() => {
          setPasswordTargetOfficial(null);
          setNewOfficialPassword('');
        }}
        title="Set wing member / official password"
        subtitle={
          passwordTargetOfficial
            ? `${toTitleCase(passwordTargetOfficial.name)} • Username: ${passwordTargetOfficial.username || '—'}`
            : ''
        }
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!passwordTargetOfficial || newOfficialPassword.trim().length < 4) return;
            await onUpdateOfficial?.(
              passwordTargetOfficial.id,
              { password: newOfficialPassword.trim() },
              actorName
            );
            setPasswordTargetOfficial(null);
            setNewOfficialPassword('');
          }}
          className="space-y-3 text-[13px]"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Only Admin can set or change wing member and official passwords.
          </p>
          <input
            type="password"
            required
            minLength={4}
            value={newOfficialPassword}
            onChange={(e) => setNewOfficialPassword(e.target.value)}
            placeholder="Enter new portal password (min 4 chars)"
            className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />
          <button
            type="submit"
            className="w-full min-h-[44px] py-2.5 rounded-[10px] bg-[#0E7C86] text-white font-medium cursor-pointer"
          >
            Update password
          </button>
        </form>
      </Sheet>

      {/* Bulk Class Upgrade & Promotion Modal */}
      <BulkClassChangeModal
        isOpen={bulkClassModalOpen}
        onClose={() => setBulkClassModalOpen(false)}
        onSuccess={(count, toName) => {
          setBulkSuccessToast(
            tr(
              `Successfully upgraded ${count} students to ${toName}`,
              `${count} വിദ്യാർത്ഥികളെ ${toName} ക്ലാസ്സിലേക്ക് മാറ്റി`
            )
          );
          setTimeout(() => setBulkSuccessToast(''), 4500);
        }}
      />

      {/* Bulk Import Students Modal */}
      <BulkImportStudentsModal
        isOpen={bulkImportModalOpen}
        onClose={() => setBulkImportModalOpen(false)}
        students={students}
        classes={classes}
        teams={teams}
        actorName={actorName}
        onBulkImportStudents={onBulkImportStudents}
        onDeleteStudent={onDeleteStudent}
        onSuccess={(msg) => {
          setBulkSuccessToast(msg || 'Students imported successfully!');
          setTimeout(() => setBulkSuccessToast(''), 4500);
        }}
      />
    </div>
  );
};

export default AdminPeopleScreen;

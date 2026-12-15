import React, { useState, useMemo, useCallback } from 'react';
import { UserPlus, Shield, Trash2, Edit2, KeyRound, ArrowRightLeft, X, Upload, Printer, Plus, Layers, GripVertical, ArrowUp, ArrowDown } from 'lucide-react';
import {
  Hero,
  Card,
  ListRow,
  Tag,
  SegmentedControl,
  DataTable,
  Sheet
} from '@/components/ui';
import { toTitleCase, formatWingDisplayName } from '@/utils/format';
import { DEFAULT_POSITIONS } from '../../config/permissions';
import { BulkClassChangeModal } from './BulkClassChangeModal';
import { BulkImportStudentsModal } from './BulkImportStudentsModal';
import { printHtmlDocument } from '../../utils/printHelper';
import { printSingleStudentReport } from '../../utils/studentReportPrint';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  getDefaultSectionForClass,
  resolveClassSectionId,
  getSectionDisplayName,
  getEffectiveStudentSectionId
} from '../../utils/classSection';
import { DrivePhotoField } from '../common/DrivePhotoField';
import { resolveDriveImageUrl, getDriveImageFallbackUrl } from '../../services/driveUploadService';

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
  settings = {},
  onUpdateSettings,
  classesMap = {},
  actorName = 'admin',
  onAddStudent,
  onUpdateStudent,
  onDeleteStudent,
  onBulkImportStudents,
  onAddClass,
  onUpdateClass,
  onDeleteClass,
  onAddSection,
  onAppointOfficial,
  onUpdateOfficial,
  onRemoveOfficial
}) => {
  const { tr } = useLanguage();
  const {
    summits = [],
    programs = [],
    entries = [],
    attendance = [],
    wingPrograms = [],
    fields = [],
    programResultsMap = {}
  } = useApp();
  const [segment, setSegment] = useState(initialSegment); // 'students' | 'classes' | 'officials'
  const [sectionFilter, setSectionFilter] = useState('all');
  const [bulkClassModalOpen, setBulkClassModalOpen] = useState(false);
  const [bulkImportModalOpen, setBulkImportModalOpen] = useState(false);
  const [bulkSuccessToast, setBulkSuccessToast] = useState('');

  // Add Class & Change Section states
  const [classSheetOpen, setClassSheetOpen] = useState(false);
  const [newClassForm, setNewClassForm] = useState({
    name: '',
    sectionId: 'thamheediyya',
    useCustomSection: false,
    customSectionName: ''
  });
  const [changeSectionTarget, setChangeSectionTarget] = useState(null); // { type: 'student' | 'class', id, name, currentSectionId }
  const [targetSectionId, setTargetSectionId] = useState('thamheediyya');
  const [customChangeSectionName, setCustomChangeSectionName] = useState('');
  const [useCustomChangeSection, setUseCustomChangeSection] = useState(false);

  const allPositions = useMemo(() => {
    const map = new Map();
    DEFAULT_POSITIONS.forEach((p) => map.set(p.id, p));
    (positions || []).forEach((p) => {
      if (p?.id) map.set(p.id, { ...(map.get(p.id) || {}), ...p });
    });
    return Array.from(map.values()).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  }, [positions]);

  const [appointOpen, setAppointOpen] = useState(initialOpenSheet === 'appoint');
  const [appointMode, setAppointMode] = useState('bearer'); // 'bearer' | 'staff'
  const [directoryStudentSearch, setDirectoryStudentSearch] = useState('');
  const [dragOfficialId, setDragOfficialId] = useState(null);
  const [localLeaderOrderIds, setLocalLeaderOrderIds] = useState(null);
  const [showOrderPanel, setShowOrderPanel] = useState(true);

  const orderedExecutiveLeaders = useMemo(() => {
    const filtered = (unionOfficials || []).filter(
      (o) =>
        o.category === 'executive' ||
        o.role === 'executive' ||
        o.role === 'director' ||
        (Array.isArray(o.roles) && (o.roles.includes('executive') || o.roles.includes('director'))) ||
        o.assignedWingId === 'all' ||
        !o.assignedWingId
    );
    const orderIds =
      localLeaderOrderIds ||
      (Array.isArray(settings?.unionLeadersOrder) ? settings.unionLeadersOrder : []);
    if (orderIds.length === 0) return filtered;
    const rankMap = new Map(orderIds.map((id, i) => [id, i]));
    return [...filtered].sort((a, b) => {
      const ra = rankMap.has(a.id) ? rankMap.get(a.id) : 9999;
      const rb = rankMap.has(b.id) ? rankMap.get(b.id) : 9999;
      return ra - rb;
    });
  }, [unionOfficials, localLeaderOrderIds, settings?.unionLeadersOrder]);

  const saveUnionLeadersOrder = async (nextList) => {
    const ids = nextList.map((o) => o.id).filter(Boolean);
    setLocalLeaderOrderIds(ids);
    await onUpdateSettings?.({ unionLeadersOrder: ids }, actorName);
  };

  const moveLeaderIndex = async (fromIdx, toIdx) => {
    if (fromIdx === toIdx || toIdx < 0 || toIdx >= orderedExecutiveLeaders.length) return;
    const next = [...orderedExecutiveLeaders];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    await saveUnionLeadersOrder(next);
  };

  const OFFICE_BEARER_ROLE_OPTIONS = [
    { id: 'executive', label: 'Executive' },
    { id: 'chairman', label: 'Chairman' },
    { id: 'convener', label: 'Sub committee convener' },
    { id: 'leader', label: 'Leader' },
    { id: 'assistant_leader', label: 'Assistant leader' }
  ];

  const STAFF_ROLE_OPTIONS = [
    { id: 'director', label: 'Union director' },
    { id: 'judge', label: 'Judge' }
  ];

  const isLegacyMixedDirector = (o) => {
    if (!o) return false;
    const rolesArr = Array.isArray(o.roles) ? o.roles : (o.role ? [o.role] : []);
    const hasDirector = o.role === 'director' || o.category === 'director' || rolesArr.includes('director');
    return Boolean(hasDirector && (!o.isStaff || o.studentId));
  };

  const legacyMixedDirectors = useMemo(
    () => (unionOfficials || []).filter((o) => isLegacyMixedDirector(o)),
    [unionOfficials]
  );

  const getNextStaffUserId = useCallback(() => {
    const nums = (unionOfficials || [])
      .map((o) => {
        const m = String(o.userId || o.username || '').match(/^UD-(\d+)$/i);
        return m ? parseInt(m[1], 10) : 0;
      })
      .filter((n) => n > 0);
    const nextNum = (nums.length > 0 ? Math.max(...nums) : 0) + 1;
    return `UD-${String(nextNum).padStart(3, '0')}`;
  }, [unionOfficials]);

  const customDesignations = useMemo(
    () => (Array.isArray(settings?.customDesignations) ? settings.customDesignations : []),
    [settings?.customDesignations]
  );
  const [newDesignationInput, setNewDesignationInput] = useState('');
  const [showAddDesignation, setShowAddDesignation] = useState(false);

  const availableDesignations = useMemo(() => {
    if (appointMode === 'wing') {
      return ['Leader', 'Assistant leader'];
    }
    const set = new Set(['Chairman', 'Treasurer', ...customDesignations]);
    return Array.from(set);
  }, [appointMode, customDesignations]);

  const inferPositionFromDesignation = (val) => {
    const lower = String(val || '').toLowerCase();
    if (lower.includes('treasurer')) return 'treasurer';
    if (lower.includes('chairman') && !lower.includes('vice')) return 'chairman';
    if (lower.includes('assist') || lower.includes('joint')) return 'assistant_convenor';
    if (lower.includes('conven') || lower.includes('wing') || lower.includes('leader')) return 'wing_convenor';
    return 'executive';
  };

  const handleAddCustomDesignation = async () => {
    const val = newDesignationInput.trim();
    if (!val) return;
    const next = Array.from(new Set([...customDesignations, val]));
    if (typeof onUpdateSettings === 'function') {
      await onUpdateSettings({ customDesignations: next }, actorName);
    }
    const inferredPos = inferPositionFromDesignation(val);
    setAppointForm((prev) => ({ ...prev, positionId: inferredPos, designation: val }));
    setNewDesignationInput('');
    setShowAddDesignation(false);
  };

  const [studentSheetOpen, setStudentSheetOpen] = useState(initialOpenSheet === 'student');
  const [editingStudent, setEditingStudent] = useState(null);
  const fieldsMap = useMemo(
    () => Object.fromEntries((fields || []).map((f) => [f.id, f])),
    [fields]
  );

  const [studentForm, setStudentForm] = useState({
    name: '',
    cicNo: '',
    classId: classes[0]?.id || '',
    sectionId: sections[0]?.id || '',
    teamId: teams[0]?.id || '',
    fieldId: fields[0]?.id || '',
    field: fields[0]?.name || '',
    phone: '',
    rollNo: ''
  });

  const [editingOfficial, setEditingOfficial] = useState(null);
  const [passwordTargetOfficial, setPasswordTargetOfficial] = useState(null);
  const [newOfficialPassword, setNewOfficialPassword] = useState('');
  const [appointForm, setAppointForm] = useState({
    studentId: '',
    name: '',
    cicNo: '',
    userId: '',
    username: '',
    positionId: 'treasurer',
    designation: 'Treasurer',
    roles: ['executive'],
    assignedWingId: 'all',
    assignedWingIds: [],
    password: '',
    phone: '',
    photoUrl: ''
  });

  const openNewStudent = () => {
    setEditingStudent(null);
    const defaultClass = classes[0] || null;
    const defaultField = fields[0] || null;
    setStudentForm({
      name: '',
      cicNo: '',
      classId: defaultClass?.id || '',
      sectionId: resolveClassSectionId(defaultClass, sections[0]?.id || 'thamheediyya'),
      teamId: teams[0]?.id || '',
      fieldId: defaultField?.id || '',
      field: defaultField?.name || '',
      phone: '',
      rollNo: '',
      photoUrl: ''
    });
    setStudentSheetOpen(true);
  };

  const openEditStudent = (st) => {
    setEditingStudent(st);
    const cls = classesMap[st.classId];
    const resolvedFieldName = fieldsMap[st.fieldId]?.name || st.field || '';
    setStudentForm({
      name: st.name || '',
      cicNo: st.cicNo || '',
      classId: st.classId || '',
      sectionId: st.sectionId || resolveClassSectionId(cls, 'thamheediyya'),
      teamId: st.teamId || '',
      fieldId: st.fieldId || '',
      field: resolvedFieldName,
      phone: st.phone || '',
      rollNo: st.rollNo || '',
      photoUrl: st.photoUrl || st.photo || ''
    });
    setStudentSheetOpen(true);
  };

  const openChangeSection = (type, item) => {
    const currentSec =
      type === 'class'
        ? resolveClassSectionId(item, 'thamheediyya')
        : item.sectionId || resolveClassSectionId(classesMap[item.classId], 'thamheediyya');
    setChangeSectionTarget({
      type,
      id: item.id,
      name: item.name,
      currentSectionId: currentSec
    });
    setTargetSectionId(currentSec);
    setUseCustomChangeSection(false);
    setCustomChangeSectionName('');
  };

  const handleSaveNewClass = async (e) => {
    e.preventDefault();
    const clsName = newClassForm.name.trim();
    if (!clsName) return;
    let resolvedSecId = newClassForm.sectionId;
    if (newClassForm.useCustomSection && newClassForm.customSectionName.trim()) {
      const createdSec = await onAddSection?.({ name: newClassForm.customSectionName.trim() }, actorName);
      if (createdSec?.id) resolvedSecId = createdSec.id;
    }
    await onAddClass?.(
      {
        name: clsName,
        sectionId: resolvedSecId || getDefaultSectionForClass(clsName) || 'thamheediyya'
      },
      actorName
    );
    setClassSheetOpen(false);
    setNewClassForm({
      name: '',
      sectionId: 'thamheediyya',
      useCustomSection: false,
      customSectionName: ''
    });
    setBulkSuccessToast(`Added class "${clsName}" (${getSectionDisplayName(resolvedSecId, sections)})`);
    setTimeout(() => setBulkSuccessToast(''), 4000);
  };

  const handleSaveChangeSection = async (e) => {
    e.preventDefault();
    if (!changeSectionTarget) return;
    let nextSecId = targetSectionId;
    if (useCustomChangeSection && customChangeSectionName.trim()) {
      const createdSec = await onAddSection?.({ name: customChangeSectionName.trim() }, actorName);
      if (createdSec?.id) nextSecId = createdSec.id;
    }
    if (!nextSecId) return;

    if (changeSectionTarget.type === 'class') {
      await onUpdateClass?.(changeSectionTarget.id, { sectionId: nextSecId }, actorName);
    } else {
      await onUpdateStudent?.(changeSectionTarget.id, { sectionId: nextSecId }, actorName);
    }
    setBulkSuccessToast(
      `Updated section for ${changeSectionTarget.name} to ${getSectionDisplayName(nextSecId, sections)}`
    );
    setTimeout(() => setBulkSuccessToast(''), 4000);
    setChangeSectionTarget(null);
  };

  const handleSaveStudent = async (e) => {
    e.preventDefault();
    if (!studentForm.name.trim()) return;
    const resolvedField = studentForm.fieldId
      ? (fieldsMap[studentForm.fieldId]?.name || studentForm.field || '')
      : (studentForm.field || '');
    const payload = {
      ...studentForm,
      field: resolvedField
    };
    if (editingStudent) {
      await onUpdateStudent?.(editingStudent.id, payload, actorName);
    } else {
      await onAddStudent?.(payload, actorName);
    }
    setStudentSheetOpen(false);
  };

  const openNewOfficeBearer = (presetWing = false) => {
    setEditingOfficial(null);
    setAppointMode('bearer');
    setDirectoryStudentSearch('');
    setAppointForm({
      studentId: '',
      name: '',
      cicNo: '',
      userId: '',
      username: '',
      positionId: presetWing ? 'wing_convenor' : 'treasurer',
      designation: presetWing ? 'Leader' : 'Treasurer',
      roles: presetWing ? ['convener'] : ['executive'],
      assignedWingId: presetWing ? (wings[0]?.id || '') : 'all',
      assignedWingIds: presetWing && wings[0]?.id ? [wings[0].id] : [],
      password: '',
      phone: '',
      photoUrl: ''
    });
    setAppointOpen(true);
  };

  const openNewStaff = () => {
    setEditingOfficial(null);
    setAppointMode('staff');
    const nextStaffId = getNextStaffUserId();
    setDirectoryStudentSearch('');
    setAppointForm({
      studentId: '',
      name: '',
      cicNo: '',
      userId: nextStaffId,
      username: nextStaffId,
      positionId: 'director',
      designation: 'Union director',
      roles: ['director'],
      assignedWingId: 'all',
      assignedWingIds: [],
      password: '',
      phone: '',
      photoUrl: ''
    });
    setAppointOpen(true);
  };

  const openEditOfficial = (official, forceStaffMode = false) => {
    setEditingOfficial(official);
    const wingList =
      Array.isArray(official.assignedWingIds) && official.assignedWingIds.length > 0
        ? official.assignedWingIds
        : official.assignedWingId && official.assignedWingId !== 'all'
          ? [official.assignedWingId]
          : [];
    const rolesArr = Array.isArray(official.roles) && official.roles.length > 0
      ? official.roles
      : [official.role || 'executive'];
    const isStaffRecord = forceStaffMode || Boolean(official.isStaff) || (
      !official.studentId && rolesArr.some((r) => r === 'director' || r === 'judge')
    );
    setAppointMode(isStaffRecord ? 'staff' : 'bearer');
    setDirectoryStudentSearch('');
    const sanitizedRoles = isStaffRecord
      ? Array.from(new Set(rolesArr.filter((r) => r === 'director' || r === 'judge').concat(forceStaffMode ? ['director'] : [])))
      : rolesArr.filter((r) => r !== 'director' && r !== 'judge');
    setAppointForm({
      studentId: isStaffRecord ? '' : (official.studentId || ''),
      name: official.name || '',
      cicNo: isStaffRecord ? '' : (official.cicNo || ''),
      userId: official.userId || official.username || '',
      username: official.username || official.userId || '',
      positionId: isStaffRecord ? 'director' : (official.positionId || 'executive'),
      designation: isStaffRecord ? (sanitizedRoles.includes('director') ? 'Union director' : 'Judge') : (official.designation || 'Treasurer'),
      roles: sanitizedRoles.length > 0 ? sanitizedRoles : (isStaffRecord ? ['director'] : ['executive']),
      assignedWingId: isStaffRecord ? 'all' : (official.assignedWingId || wingList[0] || 'all'),
      assignedWingIds: isStaffRecord ? [] : wingList,
      password: '',
      phone: official.phone || '',
      photoUrl: official.photoUrl || official.photo || ''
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
        const rawPhoto = o.photoUrl || o.photo || '';
        const primaryPhoto = resolveDriveImageUrl(rawPhoto);
        const fallbackPhoto = getDriveImageFallbackUrl(rawPhoto);
        const avatarCell = primaryPhoto
          ? `<img src="${primaryPhoto}" referrerpolicy="no-referrer" onerror="if(this.src!=='${fallbackPhoto}'){this.src='${fallbackPhoto}';}else{this.style.display='none';}" style="width:24px;height:24px;border-radius:9999px;object-fit:cover;vertical-align:middle;margin-right:6px;" />`
          : '';
        return `
          <tr>
            <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;">${i + 1}</td>
            <td style="padding:8px;border:1px solid #cbd5e1;font-weight:600;">${avatarCell}${toTitleCase(o.name || '')}</td>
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
    if (appointMode === 'staff') {
      const staffName = appointForm.name.trim();
      const staffRoles = (appointForm.roles || []).filter((r) => r === 'director' || r === 'judge');
      if (!staffName || staffRoles.length === 0) return;
      const isDir = staffRoles.includes('director');
      const staffDesig = staffRoles.includes('director') && staffRoles.includes('judge')
        ? 'Union director & Judge'
        : isDir
          ? 'Union director'
          : 'Judge';
      const typedUserId = (appointForm.userId || appointForm.username || '').trim() || getNextStaffUserId();
      const payload = {
        studentId: null,
        isStaff: true,
        name: staffName,
        cicNo: '',
        classId: '',
        teamId: '',
        positionId: isDir ? 'director' : 'judge',
        designation: staffDesig,
        category: isDir ? 'director' : 'judge',
        role: isDir ? 'director' : 'judge',
        roles: staffRoles,
        assignedWingId: 'all',
        assignedWingIds: [],
        phone: (appointForm.phone || '').trim(),
        photoUrl: (appointForm.photoUrl || '').trim(),
        userId: typedUserId,
        username: typedUserId
      };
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
      return;
    }

    // Office Bearer Mode (always from Student list)
    const pos = allPositions.find((p) => p.id === appointForm.positionId);
    const st = students.find((s) => s.id === appointForm.studentId);
    const resolvedName = st?.name || appointForm.name.trim();
    if (!resolvedName) return;

    const bearerRoles = (appointForm.roles || []).filter((r) => r !== 'director' && r !== 'judge');
    const finalRoles = bearerRoles.length > 0 ? bearerRoles : ['executive'];
    const isExec = finalRoles.includes('executive') || finalRoles.includes('chairman') || pos?.category === 'executive' || pos?.id === 'admin';
    const wingIds = isExec
      ? []
      : appointForm.assignedWingIds.length > 0
        ? appointForm.assignedWingIds
        : appointForm.assignedWingId && appointForm.assignedWingId !== 'all'
          ? [appointForm.assignedWingId]
          : [];

    const primaryRole = isExec ? 'executive' : 'convener';
    const payload = {
      studentId: st?.id || null,
      isStaff: false,
      name: resolvedName,
      cicNo: st?.cicNo || appointForm.cicNo.trim(),
      classId: st?.classId || '',
      teamId: st?.teamId || '',
      positionId: appointForm.positionId,
      designation: appointForm.designation?.trim() || pos?.name || 'Union official',
      category: primaryRole,
      role: primaryRole,
      roles: finalRoles,
      assignedWingId: isExec ? 'all' : (wingIds[0] || ''),
      assignedWingIds: isExec ? [] : wingIds,
      phone: st?.phone || appointForm.phone.trim(),
      photoUrl: (appointForm.photoUrl || '').trim() || st?.photoUrl || ''
    };
    const typedUsername = (appointForm.username || appointForm.userId || st?.cicNo || '').trim();
    if (typedUsername) {
      payload.username = typedUsername;
      payload.userId = typedUsername;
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
      key: 'sectionId',
      label: 'Section',
      sortable: true,
      render: (s) => {
        const secId = getEffectiveStudentSectionId(s, classesMap);
        return (
          <Tag variant={secId === 'aliya' ? 'teal' : 'neutral'}>
            {getSectionDisplayName(secId, sections)}
          </Tag>
        );
      }
    },
    {
      key: 'fieldId',
      label: 'Field',
      sortable: true,
      render: (s) => {
        const fieldLabel = fieldsMap[s.fieldId]?.name || s.field || '';
        return fieldLabel ? (
          <Tag variant="teal">{fieldLabel}</Tag>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        );
      }
    },
    {
      key: 'activityPoints',
      label: 'Activity points',
      sortable: true,
      render: (s) => (
        <Tag variant="success">{Number(s.activityPoints) || 0} pts</Tag>
      )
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
              printSingleStudentReport({
                student: s,
                classesMap,
                sections,
                teams,
                summits,
                programs,
                entries,
                attendance,
                wingPrograms,
                wings,
                fields,
                programResultsMap
              });
            }}
            className="px-2 py-1.5 rounded-[8px] border border-slate-200 dark:border-white/[0.1] text-[#0F2A4A] dark:text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-slate-50 dark:hover:bg-white/[0.06]"
            title="Print Student Report"
          >
            <Printer className="w-3 h-3 text-[#0E7C86]" />
            <span>Print</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openChangeSection('student', s);
            }}
            className="px-2 py-1.5 rounded-[8px] border border-[#0E7C86]/30 text-[#0E7C86] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-teal-50 dark:hover:bg-teal-950/30"
            title="Change student section"
          >
            <Layers className="w-3 h-3" />
            <span>Section</span>
          </button>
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
      label: 'Sub committee',
      render: (o) => {
        if (o.assignedWingId === 'all' || (!o.assignedWingId && !o.assignedWingIds?.length)) {
          return 'All sub committees';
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
            title="Edit directory person"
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
    <div className="w-full max-w-full overflow-x-clip space-y-6 pb-8 select-none">
      <Hero
        variant="inner"
        hasOverlap={false}
        title={tr('People', 'അംഗങ്ങൾ')}
        subtitle={tr('Students directory & appointed union office bearers', 'വിദ്യാർത്ഥികളും യൂണിയൻ ഭാരവാഹികളും')}
        action={
          segment === 'students' ? (
            <button
              type="button"
              onClick={openNewStudent}
              className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-white text-[#0F2A4A] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer shadow-xs shrink-0 whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4 text-[#0E7C86]" />
              <span>{tr('Add student', 'വിദ്യാർത്ഥി')}</span>
            </button>
          ) : segment === 'classes' ? (
            <button
              type="button"
              onClick={() => setClassSheetOpen(true)}
              className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-white text-[#0F2A4A] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer shadow-xs shrink-0 whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-[#0E7C86]" />
              <span>{tr('Add class', 'ക്ലാസ് ചേർക്കുക')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openNewOfficeBearer(false)}
              className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-white text-[#0F2A4A] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer shadow-xs shrink-0 whitespace-nowrap"
            >
              <Shield className="w-4 h-4 text-[#0E7C86]" />
              <span>{tr('Add office bearer', 'ഭാരവാഹിയെ ചേർക്കുക')}</span>
            </button>
          )
        }
      />

      <div className="px-4 sm:px-6 space-y-5 min-w-0">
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
            { id: 'classes', label: tr('Classes', 'ക്ലാസ്സുകൾ'), count: classes.length },
            { id: 'officials', label: tr('Office bearers', 'ഭാരവാഹികൾ'), count: unionOfficials.length }
          ]}
        />

        {segment === 'students' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setClassSheetOpen(true)}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.1] text-[#0F2A4A] dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[#0E7C86]/40 transition"
            >
              <Plus className="w-3.5 h-3.5 text-[#0E7C86]" />
              <span>{tr('Add class', 'ക്ലാസ് ചേർക്കുക')}</span>
            </button>
            <button
              type="button"
              onClick={() => setBulkImportModalOpen(true)}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.1] text-[#0F2A4A] dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[#0E7C86]/40 transition"
            >
              <Upload className="w-3.5 h-3.5 text-[#0E7C86]" />
              <span>{tr('Bulk import', 'ബൾക്ക് ആഡ്')}</span>
            </button>
            <button
              type="button"
              onClick={() => setBulkClassModalOpen(true)}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.1] text-[#0F2A4A] dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[#0E7C86]/40 transition"
            >
              <ArrowRightLeft className="w-3.5 h-3.5 text-[#0E7C86]" />
              <span>{tr('Bulk upgrade class', 'ക്ലാസ് അപ്‌ഗ്രേഡ്')}</span>
            </button>
          </div>
        )}

        {segment === 'officials' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openNewStaff}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-amber-400 text-[#0F2A4A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>{tr('Add staff', 'സ്റ്റാഫ് ചേർക്കുക')}</span>
            </button>
            <button
              type="button"
              onClick={handlePrintOfficials}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.1] text-[#0F2A4A] dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[#0E7C86]/40 transition"
            >
              <Printer className="w-3.5 h-3.5 text-[#0E7C86]" />
              <span>{tr('Print', 'പ്രിന്റ്')}</span>
            </button>
          </div>
        )}

        {segment === 'students' ? (
          <div className="space-y-3">
            {/* Section Filter Pills (auto-filters classes to valid combinations) */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSectionFilter('all')}
                className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition ${
                  sectionFilter === 'all'
                    ? 'bg-[#0E7C86] text-white'
                    : 'bg-white dark:bg-[#0B1320] text-slate-600 dark:text-slate-300 border border-[#E2E8F0] dark:border-white/[0.1]'
                }`}
              >
                All sections
              </button>
              {(sections || []).map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setSectionFilter(sec.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition ${
                    sectionFilter === sec.id
                      ? 'bg-[#0E7C86] text-white'
                      : 'bg-white dark:bg-[#0B1320] text-slate-600 dark:text-slate-300 border border-[#E2E8F0] dark:border-white/[0.1]'
                  }`}
                >
                  {getSectionDisplayName(sec.id, sections)}
                </button>
              ))}
            </div>

            <DataTable
              rows={students.filter((s) => {
                if (sectionFilter === 'all') return true;
                const sSec = getEffectiveStudentSectionId(s, classesMap);
                return sSec === sectionFilter;
              })}
              columns={studentColumns}
              searchPlaceholder="Search student name, CIC, or phone..."
              searchKeys={['name', 'cicNo', 'phone']}
              filters={[
                { id: 'all', label: 'All classes' },
                ...classes
                  .filter((c) => sectionFilter === 'all' || resolveClassSectionId(c, 'thamheediyya') === sectionFilter)
                  .map((c) => ({ id: c.id, label: c.name }))
              ]}
              filterFn={(row, fId) => fId === 'all' || row.classId === fId}
              renderMobileRow={(s, idx) => {
                const secId = getEffectiveStudentSectionId(s, classesMap);
                return (
                  <ListRow
                    key={s.id || idx}
                    avatarName={s.name}
                    avatarPhoto={s.photoUrl}
                    title={toTitleCase(s.name)}
                    subtitle={[
                      s.cicNo ? `CIC ${s.cicNo}` : null,
                      classesMap[s.classId]?.name,
                      getSectionDisplayName(secId, sections),
                      fieldsMap[s.fieldId]?.name || s.field || null,
                      `${Number(s.activityPoints) || 0} activity pts`
                    ]
                      .filter(Boolean)
                      .join(' • ')}
                    onClick={() => openEditStudent(s)}
                    action={
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            printSingleStudentReport({
                              student: s,
                              classesMap,
                              sections,
                              teams,
                              summits,
                              programs,
                              entries,
                              attendance,
                              wingPrograms,
                              wings,
                              fields,
                              programResultsMap
                            });
                          }}
                          className="p-1.5 rounded-[8px] border border-slate-200 dark:border-white/[0.1] text-[#0E7C86] cursor-pointer"
                          title="Print Student Report"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openChangeSection('student', s);
                          }}
                          className="px-2.5 py-1 rounded-[8px] border border-[#0E7C86]/30 text-[#0E7C86] text-[11px] font-semibold cursor-pointer"
                        >
                          Section
                        </button>
                      </div>
                    }
                  />
                );
              }}
            />
          </div>
        ) : segment === 'classes' ? (
          <Card noPadding divided>
            {classes.map((cls, idx) => {
              const secId = resolveClassSectionId(cls, 'thamheediyya');
              const studentCount = students.filter(
                (s) => s.classId === cls.id || (cls.name && s.className === cls.name && !s.classId)
              ).length;
              return (
                <ListRow
                  key={cls.id || idx}
                  icon={Layers}
                  iconTone={secId === 'aliya' ? 'teal' : 'amber'}
                  title={cls.name}
                  subtitle={`${studentCount} student${studentCount === 1 ? '' : 's'}`}
                  tags={[
                    <Tag key="sec" variant={secId === 'aliya' ? 'teal' : 'neutral'}>
                      {getSectionDisplayName(secId, sections)}
                    </Tag>
                  ]}
                  showChevron={false}
                  action={
                    <button
                      type="button"
                      onClick={() => openChangeSection('class', cls)}
                      className="px-3 py-1.5 rounded-[8px] border border-[#0E7C86]/40 bg-teal-50/70 dark:bg-teal-950/30 text-[#0E7C86] dark:text-teal-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                      <span>Change Section</span>
                    </button>
                  }
                  index={idx}
                />
              );
            })}
          </Card>
        ) : (
          <div className="space-y-3">
            {legacyMixedDirectors.length > 0 && (
              <div className="p-3.5 rounded-[12px] bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 space-y-1.5">
                <div className="font-bold">
                  {legacyMixedDirectors.length} directory {legacyMixedDirectors.length === 1 ? 'entry' : 'entries'} with Union director role need converting to staff:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {legacyMixedDirectors.map((leg) => (
                    <button
                      key={leg.id}
                      type="button"
                      onClick={() => openEditOfficial(leg, true)}
                      className="px-2.5 py-1 rounded-[8px] bg-amber-600 text-white font-semibold cursor-pointer"
                    >
                      Convert {toTitleCase(leg.name)} to staff
                    </button>
                  ))}
                </div>
              </div>
            )}
            {orderedExecutiveLeaders.length > 1 && (
              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0F1B2B] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[#0F2A4A] dark:text-white">
                      Student Home leaders order
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Drag &amp; drop (or use arrows) to choose who appears 1st, 2nd, 3rd on Student Home
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowOrderPanel((prev) => !prev)}
                    className="min-h-[34px] px-3 py-1 rounded-xl border border-[#0E7C86]/40 bg-teal-50/70 dark:bg-teal-950/30 text-[#0E7C86] dark:text-teal-300 text-xs font-semibold cursor-pointer shrink-0"
                  >
                    {showOrderPanel ? 'Hide' : 'Reorder'}
                  </button>
                </div>

                {showOrderPanel && (
                  <div className="space-y-1.5 pt-1">
                    {orderedExecutiveLeaders.map((ldr, idx) => (
                      <div
                        key={ldr.id || idx}
                        draggable
                        onDragStart={(e) => {
                          setDragOfficialId(ldr.id);
                          try {
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', String(ldr.id));
                          } catch {}
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          try {
                            e.dataTransfer.dropEffect = 'move';
                          } catch {}
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          const sourceId = dragOfficialId || e.dataTransfer?.getData('text/plain');
                          if (!sourceId || sourceId === ldr.id) {
                            setDragOfficialId(null);
                            return;
                          }
                          const fromIdx = orderedExecutiveLeaders.findIndex((x) => x.id === sourceId);
                          if (fromIdx >= 0) moveLeaderIndex(fromIdx, idx);
                          setDragOfficialId(null);
                        }}
                        onDragEnd={() => setDragOfficialId(null)}
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing transition ${
                          dragOfficialId === ldr.id
                            ? 'border-[#0E7C86] bg-teal-50/60 dark:bg-teal-950/30'
                            : 'border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#0B1320]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <GripVertical className="w-4 h-4 text-slate-400 shrink-0" />
                          <span className="w-5 h-5 rounded-full bg-[#0E7C86]/15 text-[#0E7C86] text-[10px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#0F2A4A] dark:text-white truncate">
                              {toTitleCase(ldr.name)}
                            </div>
                            <div className="text-[10.5px] text-slate-500 truncate">
                              {ldr.designation || (ldr.role === 'director' ? 'Union director' : 'Union Official')}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveLeaderIndex(idx, idx - 1)}
                            className="w-7 h-7 rounded-lg border border-slate-200 dark:border-white/[0.1] flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-30 cursor-pointer"
                            title="Move up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === orderedExecutiveLeaders.length - 1}
                            onClick={() => moveLeaderIndex(idx, idx + 1)}
                            className="w-7 h-7 rounded-lg border border-slate-200 dark:border-white/[0.1] flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-30 cursor-pointer"
                            title="Move down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <DataTable
              rows={unionOfficials}
              columns={officialColumns}
              searchPlaceholder="Search directory person, role, or ID..."
              searchKeys={['name', 'designation', 'username', 'userId', 'cicNo']}
              renderMobileRow={(o, idx) => {
                const needsFixing = isLegacyMixedDirector(o);
                const roleList = Array.isArray(o.roles) && o.roles.length > 0 ? o.roles : [o.role || 'official'];
                const tags = [];
                if (o.isStaff) tags.push(<Tag key="st" variant="teal">Staff</Tag>);
                if (needsFixing) tags.push(<Tag key="nf" variant="warning">Needs fixing</Tag>);
                roleList.forEach((r) => {
                  const lbl = r === 'director' ? 'Union director' : r === 'judge' ? 'Judge' : null;
                  if (lbl) tags.push(<Tag key={`r_${r}`} variant="grey">{lbl}</Tag>);
                });
                if (!o.isStaff && o.designation?.toLowerCase().includes('treasurer')) {
                  tags.push(<Tag key="tr" variant="teal">Treasurer</Tag>);
                }
                return (
                  <ListRow
                    key={o.id || idx}
                    avatarName={o.name}
                    avatarPhoto={o.photoUrl}
                    title={toTitleCase(o.name)}
                    subtitle={
                      o.isStaff
                        ? `ID: ${o.userId || o.username || '—'} • ${roleList.map((r) => (r === 'director' ? 'Union director' : 'Judge')).join(', ')}`
                        : `${o.designation} • ${o.assignedWingId === 'all' || (!o.assignedWingId && !o.assignedWingIds?.length)
                          ? 'All sub committees'
                          : (Array.isArray(o.assignedWingIds) && o.assignedWingIds.length > 0
                            ? o.assignedWingIds
                            : [o.assignedWingId]
                          )
                            .map((id) => wingsMap[id]?.shortName || id)
                            .join(', ')
                        }`
                    }
                    tags={tags}
                    onClick={() => openEditOfficial(o)}
                    action={
                      <div className="flex items-center gap-1">
                        {needsFixing && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditOfficial(o, true);
                            }}
                            className="px-2 py-1 rounded-[8px] bg-amber-500 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Convert to staff
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setNewOfficialPassword('');
                            setPasswordTargetOfficial(o);
                          }}
                          className="p-2 rounded-[8px] text-[#0E7C86] cursor-pointer"
                          title="Set or reset password"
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
                          title="Remove from directory"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    }
                  />
                );
              }}
            />
          </div>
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
              onChange={(e) => {
                const nextClassId = e.target.value;
                const clsObj = classesMap[nextClassId] || classes.find((c) => c.id === nextClassId);
                const autoSectionId = resolveClassSectionId(
                  clsObj,
                  getDefaultSectionForClass(nextClassId) || studentForm.sectionId || 'thamheediyya'
                );
                setStudentForm({ ...studentForm, classId: nextClassId, sectionId: autoSectionId });
              }}
              className="px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            >
              <option value="">Select class</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({getSectionDisplayName(resolveClassSectionId(c), sections)})
                </option>
              ))}
            </select>
            <select
              value={studentForm.sectionId}
              onChange={(e) => setStudentForm({ ...studentForm, sectionId: e.target.value })}
              className="px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              aria-label="Student section"
            >
              {(sections || []).map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {getSectionDisplayName(sec.id, sections)}
                </option>
              ))}
            </select>
          </div>
          <select
            value={studentForm.teamId}
            onChange={(e) => setStudentForm({ ...studentForm, teamId: e.target.value })}
            className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          >
            <option value="">Select house team</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <div>
            <label className="block text-[11px] font-medium text-[#64748B] mb-1">
              Field / Stream
            </label>
            <select
              value={studentForm.fieldId || ''}
              onChange={(e) => {
                const fid = e.target.value;
                setStudentForm({
                  ...studentForm,
                  fieldId: fid,
                  field: fid ? (fieldsMap[fid]?.name || '') : ''
                });
              }}
              className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            >
              <option value="">Select field (optional)</option>
              {(fields || []).map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
          <DrivePhotoField
            value={studentForm.photoUrl || ''}
            onChange={(url) => setStudentForm({ ...studentForm, photoUrl: url })}
            name={studentForm.name || 'Student'}
            label="Student photo (Google Drive link)"
          />
          <button
            type="submit"
            className="w-full min-h-[44px] py-2.5 rounded-[10px] bg-[#0E7C86] text-white font-medium cursor-pointer"
          >
            {editingStudent ? 'Save student' : 'Create student'}
          </button>
        </form>
      </Sheet>

      {/* Add / Edit Office Bearer OR Staff Sheet (Sticky Footer Save Button) */}
      <Sheet
        isOpen={appointOpen}
        onClose={() => {
          setEditingOfficial(null);
          setAppointOpen(false);
        }}
        title={
          appointMode === 'staff'
            ? (editingOfficial ? 'Edit staff account' : 'Add staff')
            : (editingOfficial ? 'Edit office bearer' : 'Add office bearer')
        }
        subtitle={
          appointMode === 'staff'
            ? 'Staff account with Union director and/or Judge roles (not from student list)'
            : 'Appoint an existing student to union executive or sub committee roles'
        }
        footer={
          <button
            type="submit"
            form="directory-person-form"
            className="w-full min-h-[44px] py-2.5 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white font-semibold text-sm cursor-pointer shadow-xs"
          >
            {editingOfficial ? 'Save' : appointMode === 'staff' ? 'Save staff' : 'Save office bearer'}
          </button>
        }
      >
        <form id="directory-person-form" onSubmit={handleSaveAppointment} className="space-y-3 text-[13px]">
          {appointMode === 'staff' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={appointForm.name}
                  onChange={(e) => setAppointForm({ ...appointForm, name: e.target.value })}
                  placeholder="Staff full name *"
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
                />
                <input
                  type="tel"
                  value={appointForm.phone}
                  onChange={(e) => setAppointForm({ ...appointForm, phone: e.target.value })}
                  placeholder="Phone (optional)"
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
                />
              </div>

              {/* Staff Roles: ONLY Union director & Judge (at least one required) */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                  Staff roles (select at least one)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {STAFF_ROLE_OPTIONS.map((rOpt) => {
                    const checked = (appointForm.roles || []).includes(rOpt.id);
                    return (
                      <label
                        key={rOpt.id}
                        className={`min-h-[44px] px-3 py-2 rounded-[10px] border text-xs font-semibold flex items-center gap-2 cursor-pointer transition ${
                          checked
                            ? 'bg-[#0E7C86]/10 border-[#0E7C86] text-[#0E7C86] dark:text-teal-300'
                            : 'bg-white dark:bg-[#0B1320] border-[#E2E8F0] dark:border-white/[0.1] text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const cur = (appointForm.roles || []).filter((r) => r === 'director' || r === 'judge');
                            const next = checked
                              ? cur.filter((x) => x !== rOpt.id)
                              : [...cur, rOpt.id];
                            if (next.length === 0) return; // Require at least one role ticked
                            setAppointForm((prev) => ({ ...prev, roles: next }));
                          }}
                          className="rounded text-[#0E7C86] focus:ring-[#0E7C86]"
                        />
                        <span>{rOpt.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <input
                type="text"
                required
                value={appointForm.userId || appointForm.username || ''}
                onChange={(e) => setAppointForm({ ...appointForm, userId: e.target.value, username: e.target.value })}
                placeholder={`Unique user ID (e.g. ${getNextStaffUserId()})`}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1] font-mono"
              />
            </>
          ) : (
            <>
              {/* Office Bearer Mode: Pick Existing Student */}
              <div className="space-y-2">
                <input
                  type="text"
                  value={directoryStudentSearch}
                  onChange={(e) => setDirectoryStudentSearch(e.target.value)}
                  placeholder="Search student by name or CIC number..."
                  className="w-full px-3.5 py-2 min-h-[42px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1] text-xs"
                />
                <select
                  required={!editingOfficial}
                  value={appointForm.studentId}
                  onChange={(e) => {
                    const chosen = students.find((s) => s.id === e.target.value);
                    setAppointForm({
                      ...appointForm,
                      studentId: e.target.value,
                      name: chosen ? chosen.name : appointForm.name,
                      cicNo: chosen ? chosen.cicNo || '' : '',
                      userId: chosen?.cicNo ? String(chosen.cicNo) : appointForm.userId,
                      username: chosen?.cicNo ? String(chosen.cicNo) : appointForm.username,
                      phone: chosen?.phone || appointForm.phone
                    });
                  }}
                  className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
                >
                  <option value="">Select existing student...</option>
                  {students
                    .filter((s) => {
                      const q = directoryStudentSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        String(s.name || '').toLowerCase().includes(q) ||
                        String(s.cicNo || '').toLowerCase().includes(q)
                      );
                    })
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {toTitleCase(s.name)} ({s.cicNo || '—'})
                      </option>
                    ))}
                </select>
              </div>

              {/* Office Bearer Roles ONLY (NO Union Director, NO Judge) */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                  Office bearer roles
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {OFFICE_BEARER_ROLE_OPTIONS.map((rOpt) => {
                    const checked = (appointForm.roles || []).includes(rOpt.id);
                    return (
                      <label
                        key={rOpt.id}
                        className={`min-h-[40px] px-2.5 py-1.5 rounded-[10px] border text-xs font-medium flex items-center gap-2 cursor-pointer transition ${
                          checked
                            ? 'bg-[#0E7C86]/10 border-[#0E7C86] text-[#0E7C86] dark:text-teal-300'
                            : 'bg-white dark:bg-[#0B1320] border-[#E2E8F0] dark:border-white/[0.1] text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const cur = (appointForm.roles || []).filter((r) => r !== 'director' && r !== 'judge');
                            const next = checked
                              ? cur.filter((x) => x !== rOpt.id)
                              : [...cur, rOpt.id];
                            setAppointForm((prev) => ({
                              ...prev,
                              roles: next.length > 0 ? next : [rOpt.id]
                            }));
                          }}
                          className="rounded text-[#0E7C86] focus:ring-[#0E7C86]"
                        />
                        <span>{rOpt.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <input
                type="text"
                value={appointForm.username || appointForm.userId || ''}
                onChange={(e) => setAppointForm({ ...appointForm, username: e.target.value, userId: e.target.value })}
                placeholder="User ID / CIC number"
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1] font-mono"
              />

              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400 block">
                  Designation (Treasurer manages union fund &amp; account book)
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={appointForm.designation || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__CUSTOM__') {
                        setShowAddDesignation(true);
                        return;
                      }
                      setAppointForm({
                        ...appointForm,
                        positionId: inferPositionFromDesignation(val),
                        designation: val
                      });
                    }}
                    className="flex-1 px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
                  >
                    <option value="">Select...</option>
                    {availableDesignations.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                    <option value="__CUSTOM__">+ Custom designation...</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setShowAddDesignation((v) => !v)}
                    className="min-h-[44px] px-3 rounded-[10px] bg-[#0E7C86]/10 text-[#0E7C86] dark:text-teal-300 text-xs font-medium whitespace-nowrap cursor-pointer"
                  >
                    + Custom
                  </button>
                </div>

                {showAddDesignation && (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newDesignationInput}
                      onChange={(e) => setNewDesignationInput(e.target.value)}
                      placeholder="Enter custom designation"
                      className="flex-1 px-3.5 py-2 min-h-[40px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#0E7C86] text-[13px]"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomDesignation}
                      className="min-h-[40px] px-3.5 rounded-[10px] bg-[#0E7C86] text-white text-xs font-medium cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                )}
              </div>

              {(appointForm.roles || []).some((r) => ['convener', 'leader', 'assistant_leader'].includes(r)) && (
                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400 block">
                    Assign wing(s)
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
                          className={`min-h-[38px] px-3 py-1 rounded-[8px] text-xs font-medium cursor-pointer border ${selected
                            ? 'bg-[#0E7C86] border-[#0E7C86] text-white'
                            : 'bg-white dark:bg-[#0B1320] border-[#E2E8F0] dark:border-white/[0.1] text-slate-700 dark:text-slate-300'
                            }`}
                        >
                          {formatWingDisplayName(w.shortName || w.name)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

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

          <DrivePhotoField
            value={appointForm.photoUrl || ''}
            onChange={(nextUrl) => setAppointForm({ ...appointForm, photoUrl: nextUrl })}
            name={appointForm.name || students.find((s) => s.id === appointForm.studentId)?.name || 'Official'}
            label="Official photo (Google Drive)"
          />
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

      {/* Add Class Sheet (persisted in Firestore) */}
      <Sheet
        isOpen={classSheetOpen}
        onClose={() => setClassSheetOpen(false)}
        title="Add Class"
        subtitle="Create a new class and assign it to Thamheediyya, Aliya, or a custom section"
      >
        <form onSubmit={handleSaveNewClass} className="space-y-3 text-[13px]">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Class Name
            </label>
            <input
              type="text"
              required
              value={newClassForm.name}
              onChange={(e) => setNewClassForm({ ...newClassForm, name: e.target.value })}
              placeholder="e.g., Class 6 or Hifz Batch"
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Assign Section
            </label>
            <select
              value={newClassForm.useCustomSection ? '__custom__' : newClassForm.sectionId}
              onChange={(e) => {
                if (e.target.value === '__custom__') {
                  setNewClassForm({ ...newClassForm, useCustomSection: true });
                } else {
                  setNewClassForm({ ...newClassForm, useCustomSection: false, sectionId: e.target.value });
                }
              }}
              className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            >
              {(sections || []).map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {getSectionDisplayName(sec.id, sections)}
                </option>
              ))}
              <option value="__custom__">+ Custom Section...</option>
            </select>
          </div>

          {newClassForm.useCustomSection && (
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Custom Section Name
              </label>
              <input
                type="text"
                required
                value={newClassForm.customSectionName}
                onChange={(e) =>
                  setNewClassForm({ ...newClassForm, customSectionName: e.target.value })
                }
                placeholder="e.g., Kulliyya / Hifz"
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              />
            </div>
          )}

          <button
            type="submit"
            className="w-full min-h-[44px] py-2.5 rounded-[10px] bg-[#0E7C86] text-white font-medium cursor-pointer"
          >
            Save Class to Firestore
          </button>
        </form>
      </Sheet>

      {/* Change Section Sheet (for Student or Class) */}
      <Sheet
        isOpen={Boolean(changeSectionTarget)}
        onClose={() => setChangeSectionTarget(null)}
        title={`Change Section • ${changeSectionTarget?.name || ''}`}
        subtitle={
          changeSectionTarget?.type === 'class'
            ? 'Reassigns this class and all enrolled students in Firestore'
            : 'Updates this student’s section immediately in Firestore'
        }
      >
        <form onSubmit={handleSaveChangeSection} className="space-y-3 text-[13px]">
          <select
            value={useCustomChangeSection ? '__custom__' : targetSectionId}
            onChange={(e) => {
              if (e.target.value === '__custom__') {
                setUseCustomChangeSection(true);
              } else {
                setUseCustomChangeSection(false);
                setTargetSectionId(e.target.value);
              }
            }}
            className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          >
            {(sections || []).map((sec) => (
              <option key={sec.id} value={sec.id}>
                {getSectionDisplayName(sec.id, sections)}
              </option>
            ))}
            <option value="__custom__">+ Custom Section...</option>
          </select>

          {useCustomChangeSection && (
            <input
              type="text"
              required
              value={customChangeSectionName}
              onChange={(e) => setCustomChangeSectionName(e.target.value)}
              placeholder="Enter custom section name"
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
          )}

          <button
            type="submit"
            className="w-full min-h-[44px] py-2.5 rounded-[10px] bg-[#0E7C86] text-white font-medium cursor-pointer"
          >
            Update Section
          </button>
        </form>
      </Sheet>
    </div>
  );
};

export default AdminPeopleScreen;

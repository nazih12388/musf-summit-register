import React, { useState, useMemo } from 'react';
import { Users, UserPlus, Megaphone, Folder, Search, Plus, Check, X, Trash2, FileText, Image as ImageIcon, ShieldCheck, Edit2, Calendar, Award, Info } from 'lucide-react';
import {
  Hero,
  Card,
  ListRow,
  Tag,
  IconTile,
  SectionHeader,
  SegmentedControl,
  Sheet,
  EmptyState
} from '@/components/ui';
import { WingMinutesSection, matchesMeetingWing } from './WingMinutesSection';
import { SummitRegisterModule } from '../admin/SummitRegisterModule';
import { isFineArtsWing } from '../../utils/wingHelper';
import { getEffectiveStudentSectionId, getSectionDisplayName } from '../../utils/classSection';
import { toTitleCase, formatWingDisplayName } from '@/utils/format';
import { useLanguage } from '../../context/LanguageContext';
import { useApp } from '../../context/AppContext';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { DrivePhotoField } from '../common/DrivePhotoField';
import { WingDocumentsSection } from './WingDocumentsSection';
import { WingCalendarScheduler } from './WingCalendarScheduler';

export const MyWingScreen = ({
  currentUser = null,
  wings = [],
  students = [],
  classesMap = {},
  sections = [],
  teams = [],
  wingPrograms = [],
  executiveMinutes = [],
  unionOfficials = [],
  notices = [],
  banners = [],
  pendingJoinRequests = [],
  selectedWingId = 'all',
  activeSegment: activeSegmentProp = 'members',
  onSegmentChange,
  wingSwitcher = null,
  canManageRequests = false,
  canPostNotice = false,
  canEditMembers = false,
  canManageMinutes = false,
  canViewPrivateMinutes = false,
  isExecutiveMinutesScope = false,
  canManageWingLeaders = false,
  canManageWings = false,
  canAccessSummit = false,
  actorName = 'Official',
  onAddWing,
  onUpdateWing,
  onDeleteWing,
  onApproveJoinRequest,
  onDeclineJoinRequest,
  onAddWingMember,
  onRemoveWingMember,
  onAppointWingLeader,
  onUpdateWingLeader,
  onRemoveWingLeader,
  onAddMinute,
  onUpdateMinute,
  onDeleteMinute,
  onAddNotice,
  onAddProgram,
  onUpdateProgram,
  onDeleteProgram,
  onOpenBannerManager,
  onDeleteBanner
}) => {
  const { tr } = useLanguage();
  const { sendNotification, summits = [], addWingProgram, updateWingProgram } = useApp();
  const [pendingNotifyNotice, setPendingNotifyNotice] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [addTargetWingId, setAddTargetWingId] = useState('');
  const [editingMember, setEditingMember] = useState(null);
  const [editMemberWingId, setEditMemberWingId] = useState('');

  // Wing Create / Edit / Delete (for Union Executives & Admin)
  const [wingFormOpen, setWingFormOpen] = useState(false);
  const [editingWingObj, setEditingWingObj] = useState(null);
  const [wingForm, setWingForm] = useState({ name: '', shortName: '', code: '', description: '' });

  const openAddWingForm = () => {
    setEditingWingObj(null);
    setWingForm({ name: '', shortName: '', code: '', description: '' });
    setWingFormOpen(true);
  };

  const openEditWingForm = (w) => {
    setEditingWingObj(w);
    setWingForm({
      name: w.name || '',
      shortName: w.shortName || '',
      code: w.code || '',
      description: w.description || ''
    });
    setWingFormOpen(true);
  };

  const handleSaveWingForm = async (e) => {
    e.preventDefault();
    if (!wingForm.name.trim()) return;
    if (editingWingObj) {
      await onUpdateWing?.(editingWingObj.id, wingForm, actorName);
    } else {
      await onAddWing?.(wingForm, actorName);
    }
    setWingFormOpen(false);
    setEditingWingObj(null);
  };

  // Wing Leader & Assistant Leader management (for Union Executives & Admin)
  const [leaderSheetOpen, setLeaderSheetOpen] = useState(false);
  const [editingWingLeader, setEditingWingLeader] = useState(null);
  const [leaderStudentSearch, setLeaderStudentSearch] = useState('');
  const [leaderForm, setLeaderForm] = useState({
    wingId: '',
    designation: 'Leader',
    studentId: '',
    name: '',
    cicNo: '',
    classId: '',
    className: '',
    teamId: '',
    phone: '',
    photoUrl: '',
    username: '',
    password: ''
  });

  const [isNoticeOpen, setIsNoticeOpen] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [noticeWingId, setNoticeWingId] = useState('');

  const visibleWings = useMemo(() => {
    if (selectedWingId === 'all') return wings;
    return (wings || []).filter((w) => w.id === selectedWingId);
  }, [wings, selectedWingId]);

  const visibleWingIdsSet = useMemo(() => new Set((visibleWings || []).map((w) => w.id)), [visibleWings]);
  const wingLeadersList = useMemo(() => {
    return (unionOfficials || []).filter((o) => {
      if (!o) return false;
      const isWingLevel = o.role === 'convener' || o.category === 'convener' || (o.assignedWingId && o.assignedWingId !== 'all');
      const isExecPost = o.role === 'executive' || o.category === 'executive';
      if (!isWingLevel || isExecPost) return false;
      if (selectedWingId !== 'all') {
        const wIds = Array.isArray(o.assignedWingIds) ? o.assignedWingIds : [];
        return o.assignedWingId === selectedWingId || wIds.includes(selectedWingId);
      }
      return visibleWingIdsSet.size === 0 || visibleWingIdsSet.has(o.assignedWingId);
    });
  }, [unionOfficials, selectedWingId, visibleWingIdsSet]);

  const leaderCandidateStudents = useMemo(() => {
    const q = leaderStudentSearch.trim().toLowerCase();
    return (students || [])
      .filter((s) => {
        if (!q) return true;
        return (s.name || '').toLowerCase().includes(q) || String(s.cicNo || '').toLowerCase().includes(q);
      })
      .slice(0, 25);
  }, [students, leaderStudentSearch]);

  const openAppointWingLeader = () => {
    setEditingWingLeader(null);
    setLeaderStudentSearch('');
    setLeaderForm({
      wingId: (selectedWingId !== 'all' ? selectedWingId : visibleWings[0]?.id) || '',
      designation: 'Leader',
      studentId: '',
      name: '',
      cicNo: '',
      classId: '',
      className: '',
      teamId: '',
      phone: '',
      photoUrl: '',
      username: '',
      password: ''
    });
    setLeaderSheetOpen(true);
  };

  const openEditWingLeader = (official) => {
    setEditingWingLeader(official);
    setLeaderStudentSearch('');
    setLeaderForm({
      wingId: official.assignedWingId || (selectedWingId !== 'all' ? selectedWingId : visibleWings[0]?.id) || '',
      designation: official.designation?.toLowerCase().includes('assist') ? 'Assistant Leader' : 'Leader',
      studentId: official.studentId || '',
      name: official.name || '',
      cicNo: official.cicNo || '',
      classId: official.classId || '',
      className: official.className || '',
      teamId: official.teamId || '',
      phone: official.phone || '',
      photoUrl: official.photoUrl || official.photo || '',
      username: official.username || '',
      password: ''
    });
    setLeaderSheetOpen(true);
  };

  const handleSaveWingLeader = async (e) => {
    e.preventDefault();
    if (!leaderForm.wingId || !leaderForm.name.trim()) return;
    const isAsst = leaderForm.designation === 'Assistant Leader';
    const payload = {
      studentId: leaderForm.studentId || null,
      name: leaderForm.name.trim(),
      cicNo: leaderForm.cicNo || '',
      classId: leaderForm.classId || '',
      className: leaderForm.className || '',
      teamId: leaderForm.teamId || '',
      phone: leaderForm.phone || '',
      photoUrl: (leaderForm.photoUrl || '').trim(),
      designation: leaderForm.designation,
      positionId: isAsst ? 'assistant_convenor' : 'wing_convenor',
      wingSlot: isAsst ? 2 : 1,
      category: 'convener',
      role: 'convener',
      assignedWingId: leaderForm.wingId,
      assignedWingIds: [leaderForm.wingId],
      username: leaderForm.username.trim() || undefined,
      ...(leaderForm.password.trim() ? { password: leaderForm.password.trim(), initialPassword: leaderForm.password.trim() } : {})
    };
    if (editingWingLeader) {
      await onUpdateWingLeader?.(editingWingLeader.id, payload, actorName);
    } else {
      await onAppointWingLeader?.(payload, actorName);
    }
    setLeaderSheetOpen(false);
    setEditingWingLeader(null);
  };

  const studentsMap = useMemo(
    () => Object.fromEntries((students || []).map((s) => [s.id, s])),
    [students]
  );
  const teamsMap = useMemo(
    () => Object.fromEntries((teams || []).map((t) => [t.id, t])),
    [teams]
  );

  // Build unique member list across visible wings + compute wing attendance % per student
  const membersList = useMemo(() => {
    const memberMap = new Map();
    visibleWings.forEach((w) => {
      const mIds = Array.isArray(w.memberIds) ? w.memberIds : [];
      mIds.forEach((id) => {
        const st = studentsMap[id];
        if (!st) return;
        if (!memberMap.has(id)) {
          memberMap.set(id, { ...st, wings: [w] });
        } else {
          memberMap.get(id).wings.push(w);
        }
      });
    });

    const visibleWingIds = new Set(visibleWings.map((w) => w.id));
    return Array.from(memberMap.values())
      .map((member) => {
        let participated = 0;
        let present = 0;
        (wingPrograms || []).forEach((p) => {
          if (!visibleWingIds.has(p.wingId) || p.type === 'meeting') return;
          const reg = (p.registeredStudents || []).find(
            (r) => r.studentId === member.id || (member.cicNo && r.cicNo === member.cicNo)
          );
          if (reg && reg.attended !== null && reg.attended !== undefined) {
            participated += 1;
            if (reg.attended === true) present += 1;
          }
        });
        const attendancePct = participated > 0 ? Math.round((present / participated) * 100) : null;
        return { ...member, attendancePct, participatedCount: participated };
      })
      .filter((m) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          (m.name || '').toLowerCase().includes(q) ||
          String(m.cicNo || '').toLowerCase().includes(q)
        );
      });
  }, [visibleWings, studentsMap, wingPrograms, searchQuery]);

  const wingNotices = useMemo(() => {
    const ids = new Set(visibleWings.map((w) => w.id));
    return (notices || [])
      .filter((n) => (selectedWingId === 'all' ? true : ids.has(n.wingId) || !n.wingId))
      .sort((a, b) => String(b.createdAt || b.date || '').localeCompare(String(a.createdAt || a.date || '')));
  }, [notices, visibleWings, selectedWingId]);

  const handleCreateNotice = async (e) => {
    e.preventDefault();
    if (!noticeTitle.trim() || !noticeBody.trim()) return;
    const wId =
      noticeWingId ||
      (selectedWingId !== 'all' ? selectedWingId : visibleWings[0]?.id || 'general');
    const savedNotice = {
      title: noticeTitle.trim(),
      message: noticeBody.trim(),
      wingId: wId,
      date: new Date().toISOString().split('T')[0]
    };
    await onAddNotice?.(savedNotice, actorName, { notifyAll: false });
    setNoticeTitle('');
    setNoticeBody('');
    setIsNoticeOpen(false);
    setPendingNotifyNotice(savedNotice);
  };

  const candidateStudents = useMemo(() => {
    const targetWingId =
      addTargetWingId ||
      (selectedWingId !== 'all' ? selectedWingId : visibleWings[0]?.id || '');
    const targetWing = (wings || []).find((w) => w.id === targetWingId);
    const existingIds = new Set(targetWing?.memberIds || []);
    const q = memberSearch.toLowerCase().trim();
    return (students || [])
      .filter((s) => !existingIds.has(s.id))
      .filter(
        (s) =>
          !q ||
          (s.name || '').toLowerCase().includes(q) ||
          String(s.cicNo || '').toLowerCase().includes(q)
      )
      .slice(0, 25);
  }, [students, wings, addTargetWingId, selectedWingId, visibleWings, memberSearch]);

  const [minutesCreateNonce, setMinutesCreateNonce] = useState(0);
  const wingsMap = useMemo(() => Object.fromEntries((wings || []).map((w) => [w.id, w])), [wings]);
  const minutesCount = useMemo(() => {
    const ids = new Set();
    (wingPrograms || []).forEach((p) => {
      if (p?.type === 'meeting' && matchesMeetingWing(p.wingId, selectedWingId, wingsMap)) ids.add(p.id);
    });
    (executiveMinutes || []).forEach((m) => {
      if (m?.id && matchesMeetingWing(m.wingId, selectedWingId, wingsMap)) ids.add(m.id);
    });
    return ids.size;
  }, [wingPrograms, executiveMinutes, selectedWingId, wingsMap]);

  const wingDocsCount = useMemo(
    () => (visibleWings || []).reduce((sum, w) => sum + (Array.isArray(w.documents) ? w.documents.length : 0), 0),
    [visibleWings]
  );

  const wingBanners = useMemo(() => {
    return (banners || []).filter(
      (b) => selectedWingId === 'all' || !b.wingId || b.wingId === 'all' || b.wingId === selectedWingId
    );
  }, [banners, selectedWingId]);

  const currentWingObj = selectedWingId !== 'all' ? visibleWings[0] : null;
  const isFineArts = Boolean(canAccessSummit);
  const canShowMinutes = Boolean(canViewPrivateMinutes || canManageMinutes);
  const activeSegment = !canShowMinutes && activeSegmentProp === 'minutes' ? 'members' : activeSegmentProp;

  return (
    <div className="space-y-5 pb-24 select-none w-full max-w-full overflow-x-clip">
      <Hero
        variant="inner"
        hasOverlap={false}
        title={currentWingObj ? formatWingDisplayName(currentWingObj.name) : tr('Sub committees', 'സബ് കമ്മിറ്റികൾ')}
        subtitle={tr('Members, minutes, join requests & sub committee notices', 'സബ് കമ്മിറ്റി അംഗങ്ങളും മിനിറ്റ്സും അപേക്ഷകളും')}
        action={
          activeSegment === 'posters' && onOpenBannerManager ? (
            <button
              type="button"
              onClick={onOpenBannerManager}
              className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-white/15 hover:bg-white/25 text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{tr('Upload poster', 'പോസ്റ്റർ ചേർക്കുക')}</span>
            </button>
          ) : activeSegment === 'notices' && canPostNotice ? (
            <button
              type="button"
              onClick={() => setIsNoticeOpen(true)}
              className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-white/15 hover:bg-white/25 text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{tr('Post notice', 'അറിയിപ്പ്')}</span>
            </button>
          ) : activeSegment === 'minutes' && (canManageMinutes || canShowMinutes) ? (
            <button
              type="button"
              onClick={() => setMinutesCreateNonce((n) => n + 1)}
              className="relative z-20 min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-white/15 hover:bg-white/25 active:scale-95 text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer touch-manipulation"
            >
              <FileText className="w-4 h-4" />
              <span>{tr('Record', 'ചേർക്കുക')}</span>
            </button>
          ) : activeSegment === 'info' && canManageWings ? (
            <button
              type="button"
              onClick={openAddWingForm}
              className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-white/15 hover:bg-white/25 text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{tr('Add wing', 'പുതിയ വിംഗ്')}</span>
            </button>
          ) : activeSegment === 'leaders' && canManageWingLeaders ? (
            <button
              type="button"
              onClick={openAppointWingLeader}
              className="min-h-[44px] px-3.5 py-1.5 rounded-[10px] bg-white/15 hover:bg-white/25 text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{tr('Appoint leader', 'ലീഡറെ നിയമിക്കുക')}</span>
            </button>
          ) : activeSegment === 'members' && canEditMembers && visibleWings.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setAddTargetWingId(visibleWings[0]?.id || '');
                setIsAddMemberOpen(true);
              }}
              className="min-h-[44px] px-3.5 py-1.5 rounded-[10px] bg-white/15 hover:bg-white/25 text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{tr('Add', 'ചേർക്കുക')}</span>
            </button>
          ) : null
        }
      />

      <div className="px-3 sm:px-6 space-y-5 min-w-0 max-w-full overflow-x-clip">
        {wingSwitcher}

        <SegmentedControl
          layoutIdPrefix="myWingSeg"
          mobileGrid
          value={activeSegment}
          onChange={onSegmentChange}
          options={[
            ...(canManageWingLeaders ? [{ id: 'leaders', label: tr('Sub committee leaders', 'സബ് കമ്മിറ്റി ലീഡർമാർ'), icon: ShieldCheck, count: wingLeadersList.length }] : []),
            { id: 'members', label: tr('Members', 'അംഗങ്ങൾ'), icon: Users, count: membersList.length },
            { id: 'calendar', label: tr('Calendar', 'കലണ്ടർ'), icon: Calendar },
            ...(isFineArts ? [{ id: 'summit', label: tr('Fine arts summit', 'സമ്മിറ്റ്'), icon: Award }] : []),
            ...(canShowMinutes ? [{ id: 'minutes', label: tr('Minutes', 'മിനിറ്റ്സ്'), icon: FileText, count: minutesCount }] : []),
            { id: 'posters', label: tr('Posters', 'പോസ്റ്ററുകൾ'), icon: ImageIcon, count: wingBanners.length },
            { id: 'files', label: tr('Docs & files', 'രേഖകൾ'), icon: Folder, count: wingDocsCount },
            { id: 'notices', label: tr('Notices', 'അറിയിപ്പുകൾ'), icon: Megaphone, count: wingNotices.length },
            { id: 'info', label: tr('Sub committee info', 'വിവരം'), icon: Info }
          ]}
        />

        {/* Segment: Wing Leaders & Assistant Leaders (Union Executives & Admin) */}
        {activeSegment === 'leaders' && canManageWingLeaders && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <SectionHeader
                title={tr('Sub committee leaders & assistant leaders', 'സബ് കമ്മിറ്റി ലീഡർമാരും അസിസ്റ്റന്റ് ലീഡർമാരും')}
                subtitle={tr('Appoint, edit or replace leaders for existing sub committees', 'നിലവിലുള്ള സബ് കമ്മിറ്റികളുടെ ലീഡർമാരെ നിയന്ത്രിക്കുക')}
                count={wingLeadersList.length}
              />
              <button
                type="button"
                onClick={openAppointWingLeader}
                className="min-h-[42px] px-4 py-2 rounded-[12px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>{tr('Appoint sub committee leader / asst.', 'ലീഡറെ നിയമിക്കുക')}</span>
              </button>
            </div>

            {wingLeadersList.length === 0 ? (
              <EmptyState
                icon={ShieldCheck}
                title={tr('No sub committee leaders appointed yet', 'സബ് കമ്മിറ്റി ലീഡർമാരെ നിയമിച്ചിട്ടില്ല')}
                actionLabel={tr('Appoint leader', 'ലീഡറെ നിയമിക്കുക')}
                onAction={openAppointWingLeader}
              />
            ) : (
              <Card noPadding divided>
                {wingLeadersList.map((off, idx) => {
                  const wingObj = (wings || []).find((w) => w.id === off.assignedWingId);
                  const stObj = (students || []).find((s) => s.id === off.studentId || (off.cicNo && s.cicNo === off.cicNo));
                  const clName = classesMap[off.classId || stObj?.classId]?.name || off.className || stObj?.className || '';
                  const secName = stObj ? getSectionDisplayName(getEffectiveStudentSectionId(stObj, classesMap), sections) : '';
                  return (
                    <ListRow
                      key={off.id || idx}
                      avatarName={off.name}
                      avatarPhoto={off.photoUrl || off.photo || stObj?.photoUrl}
                      title={toTitleCase(off.name)}
                      subtitle={[
                        off.cicNo ? `CIC ${off.cicNo}` : null,
                        clName,
                        secName,
                        off.username ? `@${off.username}` : null
                      ].filter(Boolean).join(' • ')}
                      tags={[
                        <Tag key="role" variant={off.designation?.toLowerCase().includes('assist') ? 'amber' : 'teal'}>
                          {off.designation || 'Leader'}
                        </Tag>,
                        wingObj ? <Tag key="wing" variant="grey">{wingObj.shortName || wingObj.name}</Tag> : null
                      ].filter(Boolean)}
                      showChevron={false}
                      action={
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditWingLeader(off)}
                            className="px-2.5 h-8 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] text-slate-600 dark:text-slate-300 hover:border-[#0E7C86] hover:text-[#0E7C86] text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                            title="Edit wing leader"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>{tr('Edit', 'മാറ്റുക')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Remove ${off.name} as ${off.designation || 'Wing Leader'}?`)) {
                                onRemoveWingLeader?.(off.id, actorName);
                              }
                            }}
                            className="w-8 h-8 rounded-[8px] text-slate-400 hover:text-[#DC2626] hover:bg-[#FDECEC] dark:hover:bg-rose-500/15 flex items-center justify-center cursor-pointer"
                            title="Remove wing leader"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      }
                      index={idx}
                    />
                  );
                })}
              </Card>
            )}
          </div>
        )}

        {/* Segment 1: Members + Participation Attendance % */}
        {activeSegment === 'members' && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={tr('Search member name or CIC...', 'അംഗത്തെ തിരയുക...')}
                  className="w-full pl-9 pr-4 py-2.5 min-h-[44px] rounded-[12px] bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08] text-[13px] text-[#0F2A4A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0E7C86]"
                />
              </div>
              {canEditMembers && visibleWings.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setAddTargetWingId(currentWingObj?.id || visibleWings[0]?.id || '');
                    setIsAddMemberOpen(true);
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-[12px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{tr('Add sub committee member', 'അംഗത്തെ ചേർക്കുക')}</span>
                </button>
              )}
            </div>

            {membersList.length === 0 ? (
              <EmptyState
                icon={Users}
                title={tr('No members enrolled in this sub committee yet', 'ഈ സബ് കമ്മിറ്റിയിൽ അംഗങ്ങളില്ല')}
              />
            ) : (
              <Card noPadding divided>
                {membersList.map((member, idx) => {
                  const clName = classesMap[member.classId]?.name || member.className || '';
                  const secName = getSectionDisplayName(getEffectiveStudentSectionId(member, classesMap), sections);
                  const teamName = teamsMap[member.teamId]?.name || member.teamName || '';
                  return (
                    <ListRow
                      key={member.id || idx}
                      avatarName={member.name}
                      avatarPhoto={member.photoUrl}
                      title={toTitleCase(member.name)}
                      subtitle={[
                        member.cicNo ? `CIC ${member.cicNo}` : null,
                        clName,
                        secName,
                        teamName
                      ]
                        .filter(Boolean)
                        .join(' • ')}
                      tags={
                        selectedWingId === 'all'
                          ? member.wings.slice(0, 1).map((w) => (
                              <Tag key={w.id} variant="grey">
                                {w.shortName || w.name}
                              </Tag>
                            ))
                          : []
                      }
                      trailingText={
                        member.attendancePct !== null ? `${member.attendancePct}% att.` : '—'
                      }
                      showChevron={false}
                      action={
                        canEditMembers && (currentWingObj || member.wings?.[0]) ? (
                          <div className="flex items-center gap-1.5">
                            {visibleWings.length > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const fromWingId = currentWingObj?.id || member.wings?.[0]?.id || '';
                                  setEditingMember({ ...member, fromWingId });
                                  setEditMemberWingId(fromWingId);
                                }}
                                className="px-2.5 h-8 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] text-slate-600 dark:text-slate-300 hover:border-[#0E7C86] hover:text-[#0E7C86] text-[11px] font-medium cursor-pointer"
                                title="Edit wing assignment"
                              >
                                {tr('Edit', 'മാറ്റുക')}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                const targetWId = currentWingObj?.id || member.wings?.[0]?.id;
                                if (targetWId) onRemoveWingMember?.(targetWId, member.id, actorName);
                              }}
                              className="w-8 h-8 rounded-[8px] text-slate-400 hover:text-[#DC2626] hover:bg-[#FDECEC] dark:hover:bg-rose-500/15 flex items-center justify-center cursor-pointer"
                              title="Remove member"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ) : null
                      }
                      index={idx}
                    />
                  );
                })}
              </Card>
            )}
          </div>
        )}

        {/* Segment: Wing Calendar & Availability */}
        {activeSegment === 'calendar' && (
          <WingCalendarScheduler
            wings={wings}
            wingPrograms={wingPrograms}
            summits={summits}
            onAddWingProgram={onAddProgram || addWingProgram}
            onUpdateWingProgram={onUpdateProgram || updateWingProgram}
            actorName={actorName}
            canScheduleAllWings={currentUser?.role === 'admin' || currentUser?.role === 'director'}
            allowedWingIds={
              selectedWingId && selectedWingId !== 'all'
                ? [selectedWingId]
                : (Array.isArray(currentUser?.assignedWingIds) ? currentUser.assignedWingIds : (currentUser?.assignedWingId ? [currentUser.assignedWingId] : []))
            }
          />
        )}

        {/* Segment: Fine Arts Summit */}
        {activeSegment === 'summit' && isFineArts && (
          <div className="space-y-4">
            <SummitRegisterModule />
          </div>
        )}

        {/* Segment: Meeting Minutes */}
        {activeSegment === 'minutes' && canShowMinutes && (
          <WingMinutesSection
            wings={wings}
            wingPrograms={wingPrograms}
            executiveMinutes={executiveMinutes}
            students={students}
            unionOfficials={unionOfficials}
            selectedWingId={selectedWingId}
            canManageMinutes={Boolean(canManageMinutes || canViewPrivateMinutes)}
            isExecutiveMode={Boolean(isExecutiveMinutesScope)}
            actorName={actorName}
            createTriggerNonce={minutesCreateNonce}
            onAddMinute={onAddMinute}
            onUpdateMinute={onUpdateMinute}
            onDeleteMinute={onDeleteMinute}
            onAddProgram={onAddProgram}
            onUpdateProgram={onUpdateProgram}
            onDeleteProgram={onDeleteProgram}
          />
        )}

        {/* Segment: Program Documentation & Wing Files */}
        {activeSegment === 'files' && (
          <WingDocumentsSection
            wings={visibleWings}
            selectedWingId={selectedWingId}
            canManage={Boolean(canEditMembers || canPostNotice || canManageMinutes || canManageWings)}
            actorName={actorName}
            onUpdateWing={onUpdateWing}
          />
        )}

        {/* Segment: Wing Posters & Slides */}
        {activeSegment === 'posters' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <SectionHeader
                title={tr('Sub committee posters & announcements', 'സബ് കമ്മിറ്റി പോസ്റ്ററുകൾ')}
                count={wingBanners.length}
              />
              {onOpenBannerManager && (
                <button
                  type="button"
                  onClick={onOpenBannerManager}
                  className="min-h-[44px] px-3.5 py-1.5 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>{tr('Upload poster', 'പോസ്റ്റർ ചേർക്കുക')}</span>
                </button>
              )}
            </div>

            {wingBanners.length === 0 ? (
              <EmptyState
                icon={ImageIcon}
                title={tr('No posters uploaded for this sub committee yet', 'ഈ സബ് കമ്മിറ്റിയിൽ പോസ്റ്ററുകൾ ഒന്നും ചേർത്തിട്ടില്ല')}
                description={tr('Add promotional posters, flyers or announcements for this sub committee.', 'പരിപാടികളുടെ പോസ്റ്ററുകൾ ഇവിടെ അപ്‌ലോഡ് ചെയ്യാം.')}
                actionLabel={onOpenBannerManager ? tr('Upload poster', 'പോസ്റ്റർ ചേർക്കുക') : ''}
                onAction={onOpenBannerManager}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {wingBanners.map((banner, idx) => {
                  const bWing = (wings || []).find((w) => w.id === banner.wingId);
                  return (
                    <Card key={banner.id || idx} className="space-y-3 p-3.5 flex flex-col justify-between">
                      <div className="space-y-2.5">
                        {banner.imageUrl ? (
                          <div className="relative rounded-[10px] overflow-hidden bg-slate-900 border border-slate-200 dark:border-slate-800 aspect-video flex items-center justify-center">
                            <img
                              src={banner.imageUrl}
                              alt={banner.title || 'Poster'}
                              className="max-h-full max-w-full object-contain mx-auto"
                            />
                            {banner.badge && (
                              <div className="absolute top-2 left-2">
                                <span className="px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-xs text-white text-[11px] font-medium">
                                  {banner.badge}
                                </span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="rounded-[10px] bg-gradient-to-r from-[#0F2A4A] to-[#0E7C86] p-4 text-white aspect-video flex flex-col justify-center">
                            <span className="text-xs text-teal-200">{banner.badge || '📌 Announcement'}</span>
                            <h4 className="font-semibold text-sm mt-1">{banner.title}</h4>
                            {banner.subtitle && <p className="text-xs text-slate-200 mt-1 line-clamp-2">{banner.subtitle}</p>}
                          </div>
                        )}

                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Tag variant="teal">{bWing ? formatWingDisplayName(bWing.shortName || bWing.name) : 'All wings'}</Tag>
                            {banner.actionText && <Tag variant="grey">{banner.actionText}</Tag>}
                          </div>
                          <h4 className="text-[14px] font-semibold text-[#0F2A4A] dark:text-slate-100 mt-1.5">
                            {banner.title}
                          </h4>
                          {banner.subtitle && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                              {banner.subtitle}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0] dark:border-white/[0.08]">
                        <span className="text-[11px] text-slate-400">
                          {banner.linkUrl ? 'Linked external' : 'Home carousel'}
                        </span>
                        {onDeleteBanner && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(tr('Delete this poster slide?', 'ഈ പോസ്റ്റർ ഡിലീറ്റ് ചെയ്യണോ?'))) {
                                onDeleteBanner(banner.id, actorName);
                              }
                            }}
                            className="p-1.5 rounded-[8px] text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer"
                            title="Delete poster"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Segment 2: Join Requests */}
        {activeSegment === 'requests' && (
          <div className="space-y-3">
            <SectionHeader
              title={tr('Pending join requests', 'പരിഗണനയിലുള്ള അപേക്ഷകൾ')}
              count={pendingJoinRequests.length}
            />
            {pendingJoinRequests.length === 0 ? (
              <EmptyState
                icon={UserPlus}
                title={tr('No pending join requests', 'പുതിയ അപേക്ഷകൾ ഒന്നുമില്ല')}
              />
            ) : (
              <Card noPadding divided>
                {pendingJoinRequests.map((req, idx) => {
                  const wing = (wings || []).find((w) => w.id === req.wingId);
                  return (
                    <ListRow
                      key={req.id || idx}
                      avatarName={req.studentName}
                      title={toTitleCase(req.studentName)}
                      subtitle={[req.cicNo ? `CIC ${req.cicNo}` : null, req.className, wing?.shortName]
                        .filter(Boolean)
                        .join(' • ')}
                      showChevron={false}
                      action={
                        canManageRequests ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onDeclineJoinRequest?.(req.id, '', actorName)}
                              className="min-h-[44px] px-3 rounded-[10px] border border-[#E2E8F0] dark:border-white/[0.1] text-[#DC2626] dark:text-rose-300 text-xs font-medium flex items-center gap-1 cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                              <span>{tr('Decline', 'നിരസിക്കുക')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onApproveJoinRequest?.(req.id, actorName)}
                              className="min-h-[44px] px-3 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
                            >
                              <Check className="w-4 h-4" />
                              <span>{tr('Approve', 'അംഗീകരിക്കുക')}</span>
                            </button>
                          </div>
                        ) : (
                          <Tag variant="warning">{tr('Pending', 'കാത്തിരിക്കുന്നു')}</Tag>
                        )
                      }
                      index={idx}
                    />
                  );
                })}
              </Card>
            )}
          </div>
        )}

        {/* Segment 3: Wing Notices */}
        {activeSegment === 'notices' && (
          <div className="space-y-3">
            <SectionHeader title={tr('Sub committee circulars & notices', 'സബ് കമ്മിറ്റി അറിയിപ്പുകൾ')} count={wingNotices.length} />
            {wingNotices.length === 0 ? (
              <EmptyState
                icon={Megaphone}
                title={tr('No notices posted for this sub committee yet', 'അറിയിപ്പുകൾ ഒന്നും പോസ്റ്റ് ചെയ്തിട്ടില്ല')}
                actionLabel={canPostNotice ? tr('Post notice', 'പോസ്റ്റ് ചെയ്യുക') : ''}
                onAction={canPostNotice ? () => setIsNoticeOpen(true) : undefined}
              />
            ) : (
              <Card noPadding divided>
                {wingNotices.map((n, idx) => {
                  const wing = (wings || []).find((w) => w.id === n.wingId);
                  return (
                    <ListRow
                      key={n.id || idx}
                      icon={Megaphone}
                      iconTone="amber"
                      title={n.title}
                      subtitle={n.message || n.content}
                      tags={wing ? [<Tag key="w" variant="grey">{wing.shortName || wing.name}</Tag>] : []}
                      trailingText={n.date || ''}
                      showChevron={false}
                      index={idx}
                    />
                  );
                })}
              </Card>
            )}

            {onOpenBannerManager && (
              <div className="pt-2">
                <Card className="flex items-center justify-between gap-3 p-3.5 bg-teal-50/60 dark:bg-teal-950/20 border-teal-200/60 dark:border-teal-800/40">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-[10px] bg-[#0E7C86]/10 dark:bg-[#0E7C86]/25 text-[#0E7C86] dark:text-teal-300 flex items-center justify-center shrink-0">
                      <ImageIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-[13px] font-medium text-[#0F2A4A] dark:text-slate-100 truncate">
                        {tr('Sub committee posters & banners', 'സബ് കമ്മിറ്റി പോസ്റ്ററുകളും ബാനറുകളും')}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {tr('Add promotional posters for Home slider', 'ഹോം സ്ലൈഡറിലേക്ക് പോസ്റ്ററുകൾ ചേർക്കുക')}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenBannerManager}
                    className="min-h-[44px] px-3.5 py-1.5 rounded-[8px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-medium shrink-0 cursor-pointer"
                  >
                    {tr('Manage', 'മാനേജ്')}
                  </button>
                </Card>
              </div>
            )}
          </div>
        )}

        {/* Segment 4: Wing Info & Officials (Add / Edit / Delete Wings for Executives & Admin) */}
        {activeSegment === 'info' && (
          <div className="space-y-4">
            {canManageWings && (
              <div className="flex items-center justify-between gap-2">
                <SectionHeader
                  title={tr('Manage sub committees', 'സബ് കമ്മിറ്റികൾ')}
                  count={visibleWings.length}
                />
                <button
                  type="button"
                  onClick={openAddWingForm}
                  className="min-h-[44px] px-4 py-2 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>{tr('Add sub committee', 'പുതിയ സബ് കമ്മിറ്റി')}</span>
                </button>
              </div>
            )}
            {visibleWings.length === 0 ? (
              <EmptyState icon={Folder} title={tr('No sub committee information available', 'സബ് കമ്മിറ്റി വിവരങ്ങൾ ലഭ്യമല്ല')} />
            ) : (
              visibleWings.map((w) => {
                const officials = (unionOfficials || []).filter((o) => o.assignedWingId === w.id);
                const isProtectedWing = Boolean(w.isMandatory || isFineArtsWing(w) || w.id === 'sports');
                return (
                  <Card key={w.id} className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <IconTile icon={Folder} tone="teal" />
                        <div className="min-w-0">
                          <h3 className="text-[15px] font-medium text-[#0F2A4A] dark:text-slate-100 truncate">
                            {formatWingDisplayName(w.name)}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            {w.code || w.shortName} • {(w.memberIds || []).length} members
                          </p>
                        </div>
                      </div>
                      {canManageWings && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditWingForm(w)}
                            className="min-h-[44px] px-3 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] text-slate-600 dark:text-slate-300 hover:border-[#0E7C86] hover:text-[#0E7C86] text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>{tr('Edit', 'തിരുത്തുക')}</span>
                          </button>
                          {!isProtectedWing && onDeleteWing && (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Delete wing "${formatWingDisplayName(w.name)}"?`)) {
                                  onDeleteWing(w.id, actorName);
                                }
                              }}
                              className="w-11 h-11 rounded-[8px] text-slate-400 hover:text-[#DC2626] hover:bg-[#FDECEC] dark:hover:bg-rose-500/15 flex items-center justify-center cursor-pointer"
                              title="Delete wing"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    {w.description && (
                      <p className="text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
                        {w.description}
                      </p>
                    )}
                    {officials.length > 0 && (
                      <div className="pt-2 border-t border-[#E2E8F0] dark:border-white/[0.08] flex flex-wrap gap-2">
                        {officials.map((off) => (
                          <Tag key={off.id} variant="teal">
                            {toTitleCase(off.name)} ({off.designation})
                          </Tag>
                        ))}
                      </div>
                    )}
                  </Card>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Create / Edit Wing Sheet (Union Executives & Admin) */}
      <Sheet
        isOpen={wingFormOpen}
        onClose={() => {
          setWingFormOpen(false);
          setEditingWingObj(null);
        }}
        title={editingWingObj ? tr('Edit sub committee', 'സബ് കമ്മിറ്റി തിരുത്തുക') : tr('Create new sub committee', 'പുതിയ സബ് കമ്മിറ്റി ചേർക്കുക')}
      >
        <form onSubmit={handleSaveWingForm} className="space-y-3 text-[13px]">
          <input
            type="text"
            required
            value={wingForm.name}
            onChange={(e) => setWingForm({ ...wingForm, name: e.target.value })}
            placeholder={tr('Sub committee full name (e.g. Media & IT)', 'സബ് കമ്മിറ്റിയുടെ പേര്')}
            className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              value={wingForm.shortName}
              onChange={(e) => setWingForm({ ...wingForm, shortName: e.target.value })}
              placeholder={tr('Short name (e.g. Media)', 'ചുരുക്കപ്പേര്')}
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
            <input
              type="text"
              value={wingForm.code}
              onChange={(e) => setWingForm({ ...wingForm, code: e.target.value })}
              placeholder={tr('Code (e.g. MEDIA)', 'കോഡ്')}
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
          </div>
          <textarea
            rows={3}
            value={wingForm.description}
            onChange={(e) => setWingForm({ ...wingForm, description: e.target.value })}
            placeholder={tr('Description...', 'വിവരണം...')}
            className="w-full px-3.5 py-2 rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />
          <button
            type="submit"
            className="w-full min-h-[44px] rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white font-medium cursor-pointer"
          >
            {editingWingObj ? tr('Save sub committee', 'സേവ് ചെയ്യുക') : tr('Create sub committee', 'സബ് കമ്മിറ്റി ചേർക്കുക')}
          </button>
        </form>
      </Sheet>

      {/* Appoint / Edit Wing Leader Sheet */}
      <Sheet
        isOpen={leaderSheetOpen}
        onClose={() => {
          setLeaderSheetOpen(false);
          setEditingWingLeader(null);
        }}
        title={editingWingLeader ? tr('Edit sub committee leader', 'സബ് കമ്മിറ്റി ലീഡറെ തിരുത്തുക') : tr('Appoint sub committee leader / assistant leader', 'സബ് കമ്മിറ്റി ലീഡറെ നിയമിക്കുക')}
        subtitle={tr('Assign or replace leader & assistant leader for existing sub committees', 'നിലവിലുള്ള സബ് കമ്മിറ്റിയിലേക്ക് ലീഡറെ തിരഞ്ഞെടുക്കുക')}
      >
        <form onSubmit={handleSaveWingLeader} className="space-y-3 text-[13px]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="text-[11px] font-medium text-slate-500 block mb-1">{tr('Sub committee', 'സബ് കമ്മിറ്റി')}</label>
              <select
                required
                value={leaderForm.wingId}
                onChange={(e) => setLeaderForm({ ...leaderForm, wingId: e.target.value })}
                className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              >
                {(wings || []).map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-medium text-slate-500 block mb-1">{tr('Post', 'സ്ഥാനം')}</label>
              <select
                value={leaderForm.designation}
                onChange={(e) => setLeaderForm({ ...leaderForm, designation: e.target.value })}
                className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              >
                <option value="Leader">Leader</option>
                <option value="Assistant Leader">Assistant Leader</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-slate-500 block">
              {tr('Select Student from Directory', 'വിദ്യാർത്ഥിയെ തിരഞ്ഞെടുക്കുക')}
            </label>
            <input
              type="text"
              value={leaderStudentSearch}
              onChange={(e) => setLeaderStudentSearch(e.target.value)}
              placeholder={tr('Search student by name or CIC No...', 'പേര് അല്ലെങ്കിൽ CIC തിരയുക...')}
              className="w-full px-3.5 py-2 min-h-[40px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
            {leaderStudentSearch.trim() && (
              <div className="max-h-40 overflow-y-auto rounded-[10px] border border-[#E2E8F0] dark:border-white/[0.1] divide-y divide-slate-100 dark:divide-white/[0.06] bg-white dark:bg-[#0B1320]">
                {leaderCandidateStudents.map((st) => {
                  const secName = getSectionDisplayName(getEffectiveStudentSectionId(st, classesMap), sections);
                  const clName = classesMap[st.classId]?.name || st.className || '';
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        const baseUser = (st.name || 'leader').toLowerCase().replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_');
                        setLeaderForm((prev) => ({
                          ...prev,
                          studentId: st.id,
                          name: st.name || '',
                          cicNo: st.cicNo || '',
                          classId: st.classId || '',
                          className: clName,
                          teamId: st.teamId || '',
                          phone: st.phone || prev.phone || '',
                          photoUrl: st.photoUrl || st.photo || prev.photoUrl || '',
                          username: prev.username || baseUser
                        }));
                        setLeaderStudentSearch('');
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-teal-50 dark:hover:bg-teal-950/30 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="font-medium text-[#0F2A4A] dark:text-white truncate">{toTitleCase(st.name)}</span>
                      <span className="text-[11px] text-slate-500 shrink-0">
                        CIC {st.cicNo || '—'} • {clName} • {secName}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <input
            type="text"
            required
            value={leaderForm.name}
            onChange={(e) => setLeaderForm({ ...leaderForm, name: e.target.value })}
            placeholder={tr('Leader full name', 'പേര്')}
            className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={leaderForm.username}
              onChange={(e) => setLeaderForm({ ...leaderForm, username: e.target.value })}
              placeholder={tr('Login username', 'യൂസർനെയിം')}
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
            <input
              type="text"
              value={leaderForm.password}
              onChange={(e) => setLeaderForm({ ...leaderForm, password: e.target.value })}
              placeholder={editingWingLeader ? tr('New password (optional)', 'പുതിയ പാസ്‌വേഡ്') : tr('Password (default: union123)', 'പാസ്‌വേഡ്')}
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
          </div>

          <DrivePhotoField
            value={leaderForm.photoUrl || ''}
            onChange={(nextUrl) => setLeaderForm({ ...leaderForm, photoUrl: nextUrl })}
            name={leaderForm.name || 'Wing Leader'}
            label="Leader Photo (Google Drive)"
          />

          <button
            type="submit"
            className="w-full min-h-[44px] rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white font-medium cursor-pointer"
          >
            {editingWingLeader ? tr('Save leader', 'സേവ് ചെയ്യുക') : tr('Appoint leader', 'നിയമിക്കുക')}
          </button>
        </form>
      </Sheet>

      {/* Edit Member Wing Assignment Sheet */}
      <Sheet
        isOpen={Boolean(editingMember)}
        onClose={() => setEditingMember(null)}
        title={tr('Edit sub committee member', 'അംഗത്തിന്റെ സബ് കമ്മിറ്റി മാറ്റുക')}
        subtitle={editingMember ? toTitleCase(editingMember.name) : ''}
      >
        {editingMember && (
          <div className="space-y-4 text-[13px]">
            <p className="text-xs text-slate-500">
              {tr('Move or assign this member to an existing sub committee:', 'നിലവിലുള്ള മറ്റൊരു സബ് കമ്മിറ്റിയിലേക്ക് മാറ്റുക:')}
            </p>
            <select
              value={editMemberWingId}
              onChange={(e) => setEditMemberWingId(e.target.value)}
              className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            >
              {(wings || []).map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  if (editingMember.fromWingId && editMemberWingId && editingMember.fromWingId !== editMemberWingId) {
                    await onRemoveWingMember?.(editingMember.fromWingId, editingMember.id, actorName);
                  }
                  if (editMemberWingId) {
                    await onAddWingMember?.(editMemberWingId, editingMember.id, actorName);
                  }
                  setEditingMember(null);
                }}
                className="flex-1 min-h-[44px] rounded-[10px] bg-[#0E7C86] text-white font-medium cursor-pointer"
              >
                {tr('Save sub committee', 'സേവ് ചെയ്യുക')}
              </button>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="min-h-[44px] px-4 rounded-[10px] border border-[#E2E8F0] dark:border-white/[0.1] cursor-pointer"
              >
                {tr('Cancel', 'റദ്ദാക്കുക')}
              </button>
            </div>
          </div>
        )}
      </Sheet>

      {/* Add Member Sheet */}
      <Sheet
        isOpen={isAddMemberOpen}
        onClose={() => setIsAddMemberOpen(false)}
        title={tr('Add sub committee member', 'അംഗത്തെ ചേർക്കുക')}
        subtitle={visibleWings.find((w) => w.id === addTargetWingId)?.name || ''}
      >
        <div className="space-y-3">
          {visibleWings.length > 1 && (
            <select
              value={addTargetWingId}
              onChange={(e) => setAddTargetWingId(e.target.value)}
              className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1] text-[13px]"
            >
              {visibleWings.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          )}
          <input
            type="text"
            value={memberSearch}
            onChange={(e) => setMemberSearch(e.target.value)}
            placeholder={tr('Search student name or CIC...', 'വിദ്യാർത്ഥിയെ തിരയുക...')}
            className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1] text-[13px]"
          />
          {candidateStudents.length === 0 ? (
            <EmptyState title={tr('No eligible students found', 'വിദ്യാർത്ഥികളെ കണ്ടെത്തിയില്ല')} />
          ) : (
            <Card noPadding divided>
              {candidateStudents.map((st) => {
                const secName = getSectionDisplayName(getEffectiveStudentSectionId(st, classesMap), sections);
                const teamName = teamsMap[st.teamId]?.name || st.teamName || '';
                return (
                <ListRow
                  key={st.id}
                  avatarName={st.name}
                  title={toTitleCase(st.name)}
                  subtitle={[
                    `CIC ${st.cicNo || '—'}`,
                    classesMap[st.classId]?.name || st.className || '',
                    secName,
                    teamName
                  ].filter(Boolean).join(' • ')}
                  showChevron={false}
                  action={
                    <button
                      type="button"
                      onClick={() => {
                        onAddWingMember?.(addTargetWingId || visibleWings[0]?.id, st.id, actorName);
                      }}
                      className="min-h-[44px] px-3.5 rounded-[8px] bg-[#0E7C86] text-white text-xs font-medium cursor-pointer"
                    >
                      {tr('Add', 'ചേർക്കുക')}
                    </button>
                  }
                />
                );
              })}
            </Card>
          )}
        </div>
      </Sheet>

      {/* Post Wing Notice Sheet */}
      <Sheet
        isOpen={isNoticeOpen}
        onClose={() => setIsNoticeOpen(false)}
        title={tr('Post sub committee notice', 'അറിയിപ്പ് പോസ്റ്റ് ചെയ്യുക')}
      >
        <form onSubmit={handleCreateNotice} className="space-y-3">
          {visibleWings.length > 1 && (
            <select
              value={noticeWingId || visibleWings[0]?.id}
              onChange={(e) => setNoticeWingId(e.target.value)}
              className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1] text-[13px]"
            >
              {visibleWings.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          )}
          <input
            type="text"
            required
            value={noticeTitle}
            onChange={(e) => setNoticeTitle(e.target.value)}
            placeholder={tr('Notice title', 'അറിയിപ്പ് തലക്കെട്ട്')}
            className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1] text-[13px]"
          />
          <textarea
            rows={4}
            required
            value={noticeBody}
            onChange={(e) => setNoticeBody(e.target.value)}
            placeholder={tr('Write message...', 'വിവരങ്ങൾ എഴുതുക...')}
            className="w-full px-3.5 py-2.5 rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1] text-[13px]"
          />
          <button
            type="submit"
            className="w-full min-h-[44px] py-2.5 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-[13px] font-medium cursor-pointer"
          >
            {tr('Publish notice', 'പ്രസിദ്ധീകരിക്കുക')}
          </button>
        </form>
      </Sheet>

      <ConfirmDialog
        isOpen={Boolean(pendingNotifyNotice)}
        onClose={() => setPendingNotifyNotice(null)}
        onConfirm={() => {
          if (pendingNotifyNotice) {
            sendNotification?.(
              'all',
              `📢 Notice: ${pendingNotifyNotice.title}`,
              pendingNotifyNotice.message,
              'broadcast',
              { wingId: pendingNotifyNotice.wingId, audience: 'all', isGeneral: true, linkTab: 'notices' }
            );
            setPendingNotifyNotice(null);
          }
        }}
        title="Send notification to all?"
        message={`"${pendingNotifyNotice?.title || 'This notice'}" has been saved. Would you like to send a notification to all students?`}
        confirmLabel="OK / Send"
        cancelLabel="No / Skip"
      />
    </div>
  );
};

export default MyWingScreen;

import React, { useState, useMemo } from 'react';
import { Folder, Plus, Trash2, Image as ImageIcon } from 'lucide-react';
import {
  Hero,
  Card,
  ListRow,
  Tag,
  IconTile,
  SegmentedControl,
  SectionHeader,
  Sheet,
  EmptyState
} from '@/components/ui';
import { toTitleCase } from '@/utils/format';
import { WingMinutesSection, matchesMeetingWing } from '../wing/WingMinutesSection';
import { SummitRegisterModule } from './SummitRegisterModule';
import { BannerSlideManagerModal } from '../common/BannerSlideManagerModal';
import { isFineArtsWing } from '../../utils/wingHelper';
import { useLanguage } from '../../context/LanguageContext';

export const AdminWingsScreen = ({
  initialOpenAdd = false,
  wings = [],
  banners = [],
  students = [],
  wingPrograms = [],
  wingJoinRequests = [],
  classesMap = {},
  actorName = 'admin',
  onAddWing,
  onUpdateWing,
  onDeleteWing,
  onAddWingMember,
  onRemoveWingMember,
  onApproveJoinRequest,
  onDeclineJoinRequest,
  onOpenProgramDetail,
  onAddProgram,
  onUpdateProgram,
  onDeleteProgram,
  onAddBanner,
  onDeleteBanner
}) => {
  const { tr } = useLanguage();
  const [selectedWingId, setSelectedWingId] = useState(null);
  const [detailTab, setDetailTab] = useState('members'); // members | programs | results | settings | requests
  const [isAddOpen, setIsAddOpen] = useState(initialOpenAdd);
  const [addForm, setAddForm] = useState({ name: '', shortName: '', code: '', description: '' });

  const [editForm, setEditForm] = useState({ name: '', shortName: '', description: '' });
  const [addMemberStudentId, setAddMemberStudentId] = useState('');
  const [isBannerModalOpen, setIsBannerModalOpen] = useState(false);

  const selectedWing = useMemo(
    () => (selectedWingId ? wings.find((w) => w.id === selectedWingId) || null : null),
    [selectedWingId, wings]
  );

  const openWingDetail = (w) => {
    setSelectedWingId(w.id);
    setEditForm({ name: w.name || '', shortName: w.shortName || '', description: w.description || '' });
    setDetailTab('members');
  };

  const handleCreateWing = (e) => {
    e.preventDefault();
    if (!addForm.name.trim()) return;
    onAddWing?.(addForm, actorName);
    setAddForm({ name: '', shortName: '', code: '', description: '' });
    setIsAddOpen(false);
  };

  const wingMembers = useMemo(() => {
    if (!selectedWing) return [];
    const ids = new Set(selectedWing.memberIds || []);
    return students.filter((s) => ids.has(s.id));
  }, [selectedWing, students]);

  const wingProgs = useMemo(
    () =>
      selectedWing
        ? wingPrograms.filter((p) => p.wingId === selectedWing.id && p.type !== 'meeting')
        : [],
    [selectedWing, wingPrograms]
  );

  const wingResults = useMemo(
    () => wingProgs.filter((p) => p.type === 'competition'),
    [wingProgs]
  );

  const wingMeetings = useMemo(
    () =>
      selectedWing
        ? wingPrograms.filter((p) => p.type === 'meeting' && matchesMeetingWing(p.wingId, selectedWing.id))
        : [],
    [selectedWing, wingPrograms]
  );

  const wingRequests = useMemo(
    () =>
      selectedWing
        ? wingJoinRequests.filter((r) => r.wingId === selectedWing.id && r.status === 'pending')
        : [],
    [selectedWing, wingJoinRequests]
  );

  const wingBanners = useMemo(
    () =>
      selectedWing
        ? (banners || []).filter((b) => b.wingId === selectedWing.id)
        : [],
    [selectedWing, banners]
  );

  if (selectedWing) {
    return (
      <div className="space-y-6 pb-8 select-none">
        <Hero
          variant="inner"
          hasOverlap={false}
          title={selectedWing.name}
          subtitle={`${wingMembers.length} members • ${wingProgs.length} programs`}
          onBack={() => setSelectedWingId(null)}
        />

        <div className="px-4 sm:px-6 space-y-5">
          <SegmentedControl
            layoutIdPrefix="adminWingDetailSeg"
            value={detailTab}
            onChange={setDetailTab}
            options={[
              { id: 'members', label: 'Members', count: wingMembers.length },
              { id: 'programs', label: 'Programs', count: wingProgs.length },
              ...(isFineArtsWing(selectedWing) ? [{ id: 'summit', label: 'Fine Arts Summit' }] : []),
              { id: 'minutes', label: 'Minutes', count: wingMeetings.length },
              { id: 'posters', label: 'Posters', count: wingBanners.length },
              { id: 'results', label: 'Results', count: wingResults.length },
              { id: 'requests', label: 'Requests', count: wingRequests.length },
              { id: 'settings', label: 'Settings' }
            ]}
          />

          {detailTab === 'members' && (
            <div className="space-y-4">
              <div className="flex gap-2">
                <select
                  value={addMemberStudentId}
                  onChange={(e) => setAddMemberStudentId(e.target.value)}
                  className="flex-1 px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08] text-[13px]"
                >
                  <option value="">Add student to wing...</option>
                  {students
                    .filter((s) => !(selectedWing.memberIds || []).includes(s.id))
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {toTitleCase(s.name)} ({s.cicNo || '—'})
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  disabled={!addMemberStudentId}
                  onClick={() => {
                    onAddWingMember?.(selectedWing.id, addMemberStudentId, actorName);
                    setAddMemberStudentId('');
                  }}
                  className="min-h-[44px] px-4 rounded-[10px] bg-[#0E7C86] text-white text-[13px] font-medium cursor-pointer disabled:opacity-45"
                >
                  Add
                </button>
              </div>

              {wingMembers.length === 0 ? (
                <EmptyState title="No members in this wing yet" />
              ) : (
                <Card noPadding divided>
                  {wingMembers.map((m) => (
                    <ListRow
                      key={m.id}
                      avatarName={m.name}
                      title={toTitleCase(m.name)}
                      subtitle={`CIC ${m.cicNo || '—'} • ${classesMap[m.classId]?.name || ''}`}
                      showChevron={false}
                      action={
                        <button
                          type="button"
                          onClick={() => onRemoveWingMember?.(selectedWing.id, m.id, actorName)}
                          className="p-2 rounded-[8px] text-[#DC2626] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      }
                    />
                  ))}
                </Card>
              )}
            </div>
          )}

          {detailTab === 'programs' && (
            wingProgs.length === 0 ? (
              <EmptyState title="No programs scheduled in this wing" />
            ) : (
              <Card noPadding divided>
                {wingProgs.map((p) => (
                  <ListRow
                    key={p.id}
                    title={p.title}
                    subtitle={[p.date, p.venue].filter(Boolean).join(' • ')}
                    trailingText={`${(p.registeredStudents || []).length} entries`}
                    onClick={() => onOpenProgramDetail?.(p, 'entries')}
                  />
                ))}
              </Card>
            )
          )}

          {detailTab === 'summit' && isFineArtsWing(selectedWing) && (
            <div className="space-y-4">
              <SummitRegisterModule />
            </div>
          )}

          {detailTab === 'results' && (
            wingResults.length === 0 ? (
              <EmptyState title="No competitions in this wing" />
            ) : (
              <Card noPadding divided>
                {wingResults.map((p) => (
                  <ListRow
                    key={p.id}
                    title={p.title}
                    subtitle={p.date || ''}
                    statusBadge={
                      <Tag variant={p.resultsPublished ? 'success' : 'warning'}>
                        {p.resultsPublished ? 'Published' : 'Results due'}
                      </Tag>
                    }
                    onClick={() => onOpenProgramDetail?.(p, 'results')}
                  />
                ))}
              </Card>
            )
          )}

          {detailTab === 'requests' && (
            wingRequests.length === 0 ? (
              <EmptyState title="No pending join requests for this wing" />
            ) : (
              <Card noPadding divided>
                {wingRequests.map((req) => (
                  <ListRow
                    key={req.id}
                    avatarName={req.studentName}
                    title={toTitleCase(req.studentName)}
                    subtitle={`CIC ${req.cicNo || '—'} • ${req.className || ''}`}
                    showChevron={false}
                    action={
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => onDeclineJoinRequest?.(req.id, '', actorName)}
                          className="min-h-[38px] px-3 rounded-[8px] border border-[#E2E8F0] text-[#DC2626] text-xs font-medium cursor-pointer"
                        >
                          Decline
                        </button>
                        <button
                          type="button"
                          onClick={() => onApproveJoinRequest?.(req.id, actorName)}
                          className="min-h-[38px] px-3 rounded-[8px] bg-[#0E7C86] text-white text-xs font-medium cursor-pointer"
                        >
                          Approve
                        </button>
                      </div>
                    }
                  />
                ))}
              </Card>
            )
          )}

          {detailTab === 'minutes' && (
            <WingMinutesSection
              wings={wings}
              wingPrograms={wingPrograms}
              students={students}
              selectedWingId={selectedWing.id}
              canManageMinutes
              actorName={actorName}
              onAddProgram={onAddProgram}
              onUpdateProgram={onUpdateProgram}
              onDeleteProgram={onDeleteProgram}
            />
          )}

          {detailTab === 'posters' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <SectionHeader title="Wing Posters & Banners" count={wingBanners.length} />
                <button
                  type="button"
                  onClick={() => setIsBannerModalOpen(true)}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>Upload Poster</span>
                </button>
              </div>

              {wingBanners.length === 0 ? (
                <EmptyState
                  icon={ImageIcon}
                  title="No posters for this wing yet"
                  description="Upload event posters or circulars for this wing to feature on the Home carousel."
                  actionLabel="Upload Poster"
                  onAction={() => setIsBannerModalOpen(true)}
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {wingBanners.map((banner, idx) => (
                    <Card key={banner.id || idx} className="space-y-3 p-3.5 flex flex-col justify-between">
                      <div className="space-y-2">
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
                          </div>
                        )}
                        <h4 className="text-[14px] font-semibold text-[#0F2A4A] dark:text-slate-100 mt-1">
                          {banner.title}
                        </h4>
                        {banner.subtitle && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                            {banner.subtitle}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0] dark:border-white/[0.08]">
                        <span className="text-[11px] text-slate-400">
                          {banner.linkUrl ? 'External link' : 'Home slide'}
                        </span>
                        {onDeleteBanner && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm('Delete this poster slide?')) {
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
                  ))}
                </div>
              )}
            </div>
          )}

          {detailTab === 'settings' && (
            <Card className="space-y-3 text-[13px]">
              <input
                type="text"
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                placeholder="Wing name"
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              />
              <input
                type="text"
                value={editForm.shortName}
                onChange={(e) => setEditForm({ ...editForm, shortName: e.target.value })}
                placeholder="Short label"
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              />
              <textarea
                rows={3}
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                placeholder="Description"
                className="w-full px-3.5 py-2 rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateWing?.(selectedWing.id, editForm, actorName);
                  }}
                  className="flex-1 min-h-[44px] rounded-[10px] bg-[#0E7C86] text-white font-medium cursor-pointer"
                >
                  Save wing settings
                </button>
                {!selectedWing.isMandatory && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteWing?.(selectedWing.id, actorName);
                      setSelectedWingId(null);
                    }}
                    className="min-h-[44px] px-4 rounded-[10px] bg-[#FDECEC] text-[#DC2626] font-medium cursor-pointer"
                  >
                    Delete
                  </button>
                )}
              </div>
            </Card>
          )}
        </div>

        <BannerSlideManagerModal
          isOpen={isBannerModalOpen}
          onClose={() => setIsBannerModalOpen(false)}
          banners={banners}
          onAddBanner={onAddBanner}
          onDeleteBanner={onDeleteBanner}
          wings={wings}
          currentUser={{ name: actorName, username: actorName }}
          defaultWingId={selectedWing?.id}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8 select-none">
      <Hero
        variant="inner"
        hasOverlap={false}
        title={tr('Wings', 'വിംഗുകൾ')}
        subtitle={tr('Manage wings, members, programs & join requests', 'യൂണിയൻ വിംഗുകൾ നിയന്ത്രിക്കുക')}
        action={
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-white/15 hover:bg-white/25 text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{tr('Add wing', 'പുതിയ വിംഗ്')}</span>
          </button>
        }
      />

      <div className="px-4 sm:px-6 space-y-4">
        <SectionHeader title={tr('All union wings', 'എല്ലാ വിംഗുകളും')} count={wings.length} />

        {wings.length === 0 ? (
          <EmptyState
            icon={Folder}
            title={tr('No wings created yet', 'വിംഗുകൾ ഒന്നും ചേർത്തിട്ടില്ല')}
            actionLabel={tr('Add wing', 'വിംഗ് ചേർക്കുക')}
            onAction={() => setIsAddOpen(true)}
          />
        ) : (
          <Card noPadding divided>
            {wings.map((w, idx) => {
              const memberCount = (w.memberIds || []).length;
              const progCount = wingPrograms.filter((p) => p.wingId === w.id && p.type !== 'meeting').length;
              const reqCount = wingJoinRequests.filter(
                (r) => r.wingId === w.id && r.status === 'pending'
              ).length;

              return (
                <ListRow
                  key={w.id || idx}
                  leading={<IconTile icon={Folder} tone={w.id === 'sports' ? 'amber' : 'teal'} />}
                  title={w.name}
                  subtitle={`${memberCount} members • ${progCount} programs`}
                  statusBadge={
                    reqCount > 0 ? (
                      <Tag variant="teal">{reqCount} requests</Tag>
                    ) : isFineArtsWing(w) ? (
                      <Tag variant="teal">Summit</Tag>
                    ) : null
                  }
                  index={idx}
                  onClick={() => openWingDetail(w)}
                />
              );
            })}
          </Card>
        )}
      </div>

      <Sheet isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="Create union wing">
        <form onSubmit={handleCreateWing} className="space-y-3 text-[13px]">
          <input
            type="text"
            required
            value={addForm.name}
            onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
            placeholder="Wing full name (e.g. Literary & Publication Wing)"
            className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={addForm.shortName}
              onChange={(e) => setAddForm({ ...addForm, shortName: e.target.value })}
              placeholder="Short name"
              className="px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
            <input
              type="text"
              value={addForm.code}
              onChange={(e) => setAddForm({ ...addForm, code: e.target.value })}
              placeholder="Code (e.g. LPW)"
              className="px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
          </div>
          <textarea
            rows={3}
            value={addForm.description}
            onChange={(e) => setAddForm({ ...addForm, description: e.target.value })}
            placeholder="Description"
            className="w-full px-3.5 py-2 rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />
          <button
            type="submit"
            className="w-full min-h-[44px] py-2.5 rounded-[10px] bg-[#0E7C86] text-white font-medium cursor-pointer"
          >
            Create wing
          </button>
        </form>
      </Sheet>
    </div>
  );
};

export default AdminWingsScreen;

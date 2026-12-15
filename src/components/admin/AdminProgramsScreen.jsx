import React, { useState, useMemo, useRef } from 'react';
import { Calendar, Plus, Search, AlertTriangle } from 'lucide-react';
import {
  Hero,
  Card,
  ListRow,
  Tag,
  SegmentedControl,
  Sheet,
  EmptyState
} from '@/components/ui';
import { SummitRegisterModule } from './SummitRegisterModule';
import { ProgramDetailScreen } from '../wing/ProgramDetailScreen';
import { WingCalendarScheduler } from '../wing/WingCalendarScheduler';
import { useLanguage } from '../../context/LanguageContext';
import { useApp } from '../../context/AppContext';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { findCrossWingDateClashes, formatDateClashMessage } from '../../utils/dateClash';

function formatDateBadge(dateStr) {
  const d = dateStr ? new Date(dateStr) : null;
  if (!d || Number.isNaN(d.getTime())) return { day: '—', month: 'Event' };
  return {
    day: String(d.getDate()).padStart(2, '0'),
    month: d.toLocaleDateString('en-GB', { month: 'short' })
  };
}

export const AdminProgramsScreen = ({
  initialOpenAdd = false,
  wingPrograms = [],
  wings = [],
  students = [],
  classes = [],
  teams = [],
  sections = [],
  classesMap = {},
  sectionsMap = {},
  certificates = [],
  initialProgramId = null,
  initialProgramTab = 'entries',
  actorName = 'admin',
  onAddProgram,
  onUpdateProgram,
  onDeleteProgram,
  onToggleSpot,
  onSpotRegister,
  onUndoSpot,
  onMarkAttendance,
  onMarkAllPresent,
  onToggleAttendanceLock,
  onSaveResults,
  onAddCertificate
}) => {
  const { tr } = useLanguage();
  const { sendNotification, summits = [] } = useApp();
  const [pendingNotifyProgram, setPendingNotifyProgram] = useState(null);
  const [clashConfirmOpen, setClashConfirmOpen] = useState(false);
  const dateInputRef = useRef(null);
  const [segment, setSegment] = useState('union'); // 'union' | 'summit'
  const [selectedProgramId, setSelectedProgramId] = useState(initialProgramId);
  const [detailTab, setDetailTab] = useState(initialProgramTab);
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(initialOpenAdd);

  const [todayStr] = useState(() => new Date().toISOString().split('T')[0]);
  const [formData, setFormData] = useState({
    wingId: wings[0]?.id || '',
    title: '',
    date: todayStr,
    time: '10:00 AM',
    venue: '',
    type: 'competition',
    maxRegistrations: '',
    maxPerWing: '',
    entryFee: '',
    allowedSections: [],
    isRegistrationOpen: true,
    spotRegistrationOpen: false
  });

  const wingsMap = useMemo(() => Object.fromEntries((wings || []).map((w) => [w.id, w])), [wings]);

  const activeProgram = useMemo(
    () => (selectedProgramId ? wingPrograms.find((p) => p.id === selectedProgramId) || null : null),
    [selectedProgramId, wingPrograms]
  );

  const filteredUnionPrograms = useMemo(() => {
    const q = search.toLowerCase().trim();
    return (wingPrograms || [])
      .filter((p) => p.type !== 'meeting')
      .filter(
        (p) =>
          !q ||
          (p.title || '').toLowerCase().includes(q) ||
          (p.venue || '').toLowerCase().includes(q)
      )
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }, [wingPrograms, search]);

  const dateClashes = useMemo(
    () =>
      findCrossWingDateClashes({
        date: formData.date,
        wingId: formData.wingId || wings[0]?.id || 'fine_arts',
        wingPrograms,
        wings
      }),
    [formData.date, formData.wingId, wings, wingPrograms]
  );

  if (activeProgram) {
    return (
      <ProgramDetailScreen
        key={`${activeProgram.id}_${detailTab}`}
        program={activeProgram}
        wing={wingsMap[activeProgram.wingId]}
        wings={wings}
        students={students}
        classes={classes}
        teams={teams}
        classesMap={classesMap}
        sections={sections}
        sectionsMap={sectionsMap}
        certificates={certificates}
        initialTab={detailTab}
        canManageProgram
        canToggleSpot
        canSpotRegister
        canOverrideLimits
        canCollectFee
        canMarkAttendance
        canOverrideAttendance
        canEnterResults
        canPublishResults
        actorName={actorName}
        onBack={() => setSelectedProgramId(null)}
        onUpdateProgram={onUpdateProgram}
        onDeleteProgram={onDeleteProgram}
        onToggleSpot={onToggleSpot}
        onSpotRegister={onSpotRegister}
        onUndoSpot={onUndoSpot}
        onMarkAttendance={onMarkAttendance}
        onMarkAllPresent={onMarkAllPresent}
        onToggleAttendanceLock={onToggleAttendanceLock}
        onSaveResults={onSaveResults}
        onAddCertificate={onAddCertificate}
      />
    );
  }

  const commitCreateProgram = () => {
    const created = onAddProgram?.(
      {
        ...formData,
        wingId: formData.wingId || wings[0]?.id || 'fine_arts',
        maxRegistrations: Number(formData.maxRegistrations) || 0,
        maxPerWing: Number(formData.maxPerWing) || 0,
        entryFee: Number(formData.entryFee) || 0,
        notifyAll: false
      },
      actorName,
      { notifyAll: false }
    );
    setAddOpen(false);
    setClashConfirmOpen(false);
    if (created) {
      if (created.type !== 'meeting') {
        setPendingNotifyProgram(created);
      } else {
        setDetailTab('entries');
        setSelectedProgramId(created.id);
      }
    }
  };

  const handleCreate = (e) => {
    e.preventDefault();
    if (!formData.title.trim()) return;
    if (dateClashes.length > 0) {
      setClashConfirmOpen(true);
      return;
    }
    commitCreateProgram();
  };

  return (
    <div className="space-y-6 pb-8 select-none">
      <Hero
        variant="inner"
        hasOverlap={false}
        title={tr('Programs', 'പരിപാടികൾ')}
        subtitle={tr('Sub committee programs & Fine arts summit operations', 'സബ് കമ്മിറ്റി പരിപാടികളും ഫൈൻ ആർട്സ് സമ്മിറ്റും')}
        action={
          segment === 'union' ? (
            <button
              type="button"
              onClick={() => {
                setFormData((prev) => ({ ...prev, wingId: prev.wingId || wings[0]?.id || '' }));
                setAddOpen(true);
              }}
              className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-white/15 hover:bg-white/25 text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{tr('Add program', 'ചേർക്കുക')}</span>
            </button>
          ) : null
        }
      />

      <div className="px-4 sm:px-6 space-y-5">
        <SegmentedControl
          layoutIdPrefix="adminProgramsSeg"
          value={segment}
          onChange={setSegment}
          options={[
            { id: 'union', label: tr('Union programs', 'വിംഗ് പരിപാടികൾ'), count: filteredUnionPrograms.length },
            { id: 'calendar', label: tr('Calendar', 'കലണ്ടർ') },
            { id: 'summit', label: tr('Fine Arts Summit', 'ഫൈൻ ആർട്സ് സമ്മിറ്റ്') }
          ]}
        />

        {segment === 'union' ? (
          <div className="space-y-4">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tr('Search union programs...', 'പരിപാടികൾ തിരയുക...')}
                className="w-full pl-9 pr-4 py-2.5 min-h-[44px] rounded-[12px] bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08] text-[13px]"
              />
            </div>

            {filteredUnionPrograms.length === 0 ? (
              <EmptyState
                icon={Calendar}
                title={tr('No union programs created yet', 'പരിപാടികൾ ഒന്നും ഇല്ല')}
                actionLabel={tr('Add program', 'പരിപാടി ചേർക്കുക')}
                onAction={() => setAddOpen(true)}
              />
            ) : (
              <Card noPadding divided>
                {filteredUnionPrograms.map((p, idx) => {
                  const wing = wingsMap[p.wingId];
                  const regCount = Array.isArray(p.registeredStudents) ? p.registeredStudents.length : 0;
                  return (
                    <ListRow
                      key={p.id || idx}
                      dateBlock={formatDateBadge(p.date)}
                      title={p.title}
                      subtitle={[p.time, p.venue, wing?.shortName].filter(Boolean).join(' • ')}
                      statusBadge={
                        p.status === 'completed' ? (
                          <Tag variant="success">Completed</Tag>
                        ) : p.spotRegistrationOpen ? (
                          <Tag variant="teal">Spot open</Tag>
                        ) : null
                      }
                      trailingText={`${regCount} entries`}
                      index={idx}
                      onClick={() => {
                        setDetailTab('entries');
                        setSelectedProgramId(p.id);
                      }}
                    />
                  );
                })}
              </Card>
            )}
          </div>
        ) : segment === 'calendar' ? (
          <WingCalendarScheduler
            wings={wings}
            wingPrograms={wingPrograms}
            summits={summits}
            onAddWingProgram={onAddProgram}
            onUpdateWingProgram={onUpdateProgram}
            actorName={actorName}
            canScheduleAllWings
          />
        ) : (
          <SummitRegisterModule />
        )}
      </div>

      <Sheet isOpen={addOpen} onClose={() => setAddOpen(false)} title="Add union program">
        <form onSubmit={handleCreate} className="space-y-3 text-[13px]">
          <select
            required
            value={formData.wingId}
            onChange={(e) => setFormData({ ...formData, wingId: e.target.value })}
            className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          >
            <option value="">Select wing</option>
            {wings.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            placeholder="Program title"
            className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              ref={dateInputRef}
              type="date"
              required
              value={formData.date}
              onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              className="px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
            <input
              type="text"
              value={formData.time}
              onChange={(e) => setFormData({ ...formData, time: e.target.value })}
              placeholder="Time"
              className="px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
          </div>
          {dateClashes.length > 0 && (
            <div className="p-3 rounded-[10px] bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{formatDateClashMessage(dateClashes, formData.date)}</span>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={formData.venue}
              onChange={(e) => setFormData({ ...formData, venue: e.target.value })}
              placeholder="Venue"
              className="px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
            <select
              value={formData.type}
              onChange={(e) => setFormData({ ...formData, type: e.target.value })}
              className="px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            >
              <option value="competition">Competition</option>
              <option value="activity">Activity</option>
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="number"
              min="0"
              value={formData.maxRegistrations}
              onChange={(e) => setFormData({ ...formData, maxRegistrations: e.target.value })}
              placeholder="Max"
              className="px-3 py-2 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
            <input
              type="number"
              min="0"
              value={formData.maxPerWing}
              onChange={(e) => setFormData({ ...formData, maxPerWing: e.target.value })}
              placeholder="Wing cap"
              className="px-3 py-2 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
            <input
              type="number"
              min="0"
              value={formData.entryFee}
              onChange={(e) => setFormData({ ...formData, entryFee: e.target.value })}
              placeholder="Fee ₹"
              className="px-3 py-2 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
          </div>
          <div className="flex flex-wrap gap-4 pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.isRegistrationOpen !== false}
                onChange={(e) => setFormData({ ...formData, isRegistrationOpen: e.target.checked })}
              />
              <span>Online student registration open</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(formData.spotRegistrationOpen)}
                onChange={(e) => setFormData({ ...formData, spotRegistrationOpen: e.target.checked })}
              />
              <span>Spot registration open</span>
            </label>
          </div>
          <button
            type="submit"
            className="w-full min-h-[44px] py-2.5 rounded-[10px] bg-[#0E7C86] text-white font-medium cursor-pointer"
          >
            Create program
          </button>
        </form>
      </Sheet>

      <ConfirmDialog
        isOpen={Boolean(pendingNotifyProgram)}
        onClose={() => {
          const target = pendingNotifyProgram;
          setPendingNotifyProgram(null);
          if (target) {
            setDetailTab('entries');
            setSelectedProgramId(target.id);
          }
        }}
        onConfirm={() => {
          if (pendingNotifyProgram) {
            const wObj = wingsMap[pendingNotifyProgram.wingId];
            const wName = wObj?.name || wObj?.shortName || 'Union Wing';
            const typeLabel = pendingNotifyProgram.type === 'competition' ? 'Competition' : 'Program';
            sendNotification?.(
              'all',
              `[${wName}] New ${typeLabel}: ${pendingNotifyProgram.title}`,
              `${pendingNotifyProgram.title} organized by ${wName} is scheduled on ${pendingNotifyProgram.date} at ${pendingNotifyProgram.venue || 'Campus Auditorium'}. ${pendingNotifyProgram.isRegistrationOpen ? 'Registration is now open on your dashboard!' : ''}`,
              'broadcast',
              { wingId: pendingNotifyProgram.wingId, programId: pendingNotifyProgram.id, type: pendingNotifyProgram.type, linkTab: 'programs', audience: 'all', isGeneral: true }
            );
            const target = pendingNotifyProgram;
            setPendingNotifyProgram(null);
            setDetailTab('entries');
            setSelectedProgramId(target.id);
          }
        }}
        title="Send notification to all students?"
        message={`"${pendingNotifyProgram?.title || 'This program'}" has been saved. Would you like to broadcast a general notification to all students?`}
        confirmLabel="OK / Send"
        cancelLabel="No / Skip"
      />

      <ConfirmDialog
        isOpen={clashConfirmOpen}
        onClose={() => {
          setClashConfirmOpen(false);
          setTimeout(() => dateInputRef.current?.focus(), 60);
        }}
        onConfirm={commitCreateProgram}
        title="Date Clash Warning"
        message={formatDateClashMessage(dateClashes, formData.date)}
        confirmLabel="Proceed Anyway"
        cancelLabel="Change Date"
      />
    </div>
  );
};

export default AdminProgramsScreen;

import React, { useState, useMemo, useRef } from 'react';
import { Calendar, Plus, Search, Printer, AlertTriangle } from 'lucide-react';
import {
  Hero,
  Card,
  ListRow,
  Tag,
  Sheet,
  EmptyState,
  SegmentedControl
} from '@/components/ui';
import { SummitRegisterModule } from '../admin/SummitRegisterModule';
import { isFineArtsWing } from '../../utils/wingHelper';
import { useLanguage } from '../../context/LanguageContext';
import { useApp } from '../../context/AppContext';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { printFineArtsProgramList } from '../../utils/programListPrint';
import { findCrossWingDateClashes, formatDateClashMessage } from '../../utils/dateClash';
import { formatWingDisplayName } from '@/utils/format';
import { WingDocumentsSection } from './WingDocumentsSection';
import { isWingProgramCompleted } from '../../utils/wingProgramRules';

function formatDateBadge(dateStr) {
  const d = dateStr ? new Date(dateStr) : null;
  if (!d || Number.isNaN(d.getTime())) return { day: '—', month: 'Event' };
  return {
    day: String(d.getDate()).padStart(2, '0'),
    month: d.toLocaleDateString('en-GB', { month: 'short' })
  };
}

export const WingProgramsScreen = ({
  currentUser = null,
  initialMode = 'wing',
  wingPrograms = [],
  wings = [],
  sections = [],
  selectedWingId = 'all',
  canManagePrograms = false,
  canToggleSpot = false,
  canAccessSummit = false,
  actorName = 'Official',
  wingSwitcher = null,
  onSelectProgram,
  onAddProgram
}) => {
  const { tr } = useLanguage();
  const { sendNotification, updateWing, students = [], teams = [], classesMap = {}, fields = [], entries = [], summits = [], wingPrograms: allWingPrograms = [], wings: allWings = [] } = useApp();
  const [pendingNotifyProgram, setPendingNotifyProgram] = useState(null);
  const [clashConfirmOpen, setClashConfirmOpen] = useState(false);
  const dateInputRef = useRef(null);
  const [programMode, setProgramMode] = useState(initialMode); // 'wing' | 'summit'
  const [filter, setFilter] = useState('all'); // 'all' | 'upcoming' | 'today' | 'completed'
  const [search, setSearch] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);

  const [todayStr] = useState(() => new Date().toISOString().split('T')[0]);
  const wingsMap = useMemo(() => Object.fromEntries((wings || []).map((w) => [w.id, w])), [wings]);

  const [formData, setFormData] = useState({
    wingId: '',
    title: '',
    date: todayStr,
    time: '10:00 AM',
    venue: '',
    type: 'competition',
    description: '',
    maxRegistrations: '',
    maxPerWing: '',
    entryFee: '',
    allowedSections: [],
    isRegistrationOpen: true,
    spotRegistrationOpen: false
  });

  const openAddSheet = () => {
    setFormData({
      wingId: selectedWingId !== 'all' ? selectedWingId : wings[0]?.id || '',
      title: '',
      date: todayStr,
      time: '10:00 AM',
      venue: '',
      type: 'competition',
      description: '',
      maxRegistrations: '',
      maxPerWing: '',
      entryFee: '',
      allowedSections: [],
      isRegistrationOpen: true,
      spotRegistrationOpen: false
    });
    setIsFormOpen(true);
  };

  const filteredPrograms = useMemo(() => {
    return (wingPrograms || [])
      .filter((p) => p.type !== 'meeting')
      .filter((p) => (selectedWingId === 'all' ? true : p.wingId === selectedWingId))
      .filter((p) => {
        const completed = isWingProgramCompleted(p);
        if (filter === 'today') return p.date === todayStr && !completed;
        if (filter === 'completed') return completed;
        if (filter === 'upcoming') return !completed;
        return true;
      })
      .filter((p) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          (p.title || '').toLowerCase().includes(q) ||
          (p.venue || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }, [wingPrograms, selectedWingId, filter, search, todayStr]);

  const handleToggleSection = (secId) => {
    setFormData((prev) => {
      const exists = prev.allowedSections.includes(secId);
      return {
        ...prev,
        allowedSections: exists
          ? prev.allowedSections.filter((x) => x !== secId)
          : [...prev.allowedSections, secId]
      };
    });
  };

  const dateClashes = useMemo(
    () =>
      findCrossWingDateClashes({
        date: formData.date,
        wingId: formData.wingId || wings[0]?.id || 'fine_arts',
        wingPrograms: allWingPrograms.length > 0 ? allWingPrograms : wingPrograms,
        wings: allWings.length > 0 ? allWings : wings
      }),
    [formData.date, formData.wingId, wings, allWings, allWingPrograms, wingPrograms]
  );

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
    setIsFormOpen(false);
    setClashConfirmOpen(false);
    if (created) {
      if (created.type !== 'meeting') {
        setPendingNotifyProgram(created);
      } else {
        onSelectProgram?.(created, 'entries');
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

  const hasSummitAccess = Boolean(canAccessSummit);
  const effectiveMode = hasSummitAccess ? programMode : 'wing';

  return (
    <div className="space-y-6 pb-8 select-none">
      <Hero
        variant="inner"
        hasOverlap={false}
        title={tr('Programs', 'പരിപാടികൾ')}
        subtitle={
          effectiveMode === 'summit'
            ? tr('Fine Arts Summit register, judging & house standings', 'ഫൈൻ ആർട്സ് സമ്മിറ്റ് രജിസ്റ്റർ')
            : tr('Manage events, spot entries, attendance & results', 'പരിപാടികളും ഹാജരും ഫലങ്ങളും')
        }
        action={
          effectiveMode === 'wing' ? (
            <div className="flex items-center gap-2 flex-wrap justify-end">
              <button
                type="button"
                onClick={() =>
                  printFineArtsProgramList({
                    title: 'MUSF Union • Sub committee program list',
                    subtitle: 'Official Sub Committee Programs & Schedule',
                    programs: filteredPrograms.map((p) => ({
                      ...p,
                      name: p.title,
                      stage: p.venue || p.location || p.stage || '',
                      location: p.location || p.venue || p.stage || '',
                      topic: p.topic || ''
                    })),
                    entries,
                    students,
                    teams,
                    classesMap,
                    sections,
                    summits,
                    fields,
                    filterMode: 'all',
                    filterValue: 'all'
                  })
                }
                className="min-h-[44px] px-3.5 py-1.5 rounded-[10px] bg-white/15 hover:bg-white/25 text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>{tr('Print program list', 'പ്രോഗ്രാം ലിസ്റ്റ്')}</span>
              </button>
              {canManagePrograms && (
                <button
                  type="button"
                  onClick={openAddSheet}
                  className="min-h-[44px] px-3.5 py-1.5 rounded-[10px] bg-white text-[#0F2A4A] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Plus className="w-4 h-4 text-[#0E7C86]" />
                  <span>{tr('Add program', 'ചേർക്കുക')}</span>
                </button>
              )}
            </div>
          ) : null
        }
      />

      <div className="px-4 sm:px-6 space-y-5">
        {wingSwitcher}

        {hasSummitAccess && (
          <SegmentedControl
            layoutIdPrefix="wingProgramsModeSeg"
            value={effectiveMode}
            onChange={setProgramMode}
            options={[
              { id: 'wing', label: tr('Wing programs', 'വിംഗ് പരിപാടികൾ'), count: filteredPrograms.length },
              { id: 'summit', label: tr('Fine arts summit', 'ഫൈൻ ആർട്സ് സമ്മിറ്റ്') }
            ]}
          />
        )}

        {effectiveMode === 'summit' ? (
          <SummitRegisterModule />
        ) : (
          <>
        {/* Search & Filters */}
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr('Search program title or venue...', 'പരിപാടി തിരയുക...')}
              className="w-full pl-9 pr-4 py-2.5 min-h-[44px] rounded-[12px] bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08] text-[13px] text-[#0F2A4A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0E7C86]"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {[
              { id: 'all', label: tr('All', 'എല്ലാം') },
              { id: 'upcoming', label: tr('Upcoming', 'വരാനിരിക്കുന്നവ') },
              { id: 'today', label: tr('Today', 'ഇന്ന്') },
              { id: 'completed', label: tr('Completed', 'പൂർത്തിയായത്') }
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-[10px] text-[13px] font-medium whitespace-nowrap cursor-pointer ${
                  filter === f.id
                    ? 'bg-[#0E7C86] text-white'
                    : 'bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08] text-slate-600 dark:text-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredPrograms.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title={tr('No programs in this view', 'പരിപാടികൾ ഒന്നും ഇല്ല')}
            actionLabel={canManagePrograms ? tr('Add program', 'പരിപാടി ചേർക്കുക') : ''}
            onAction={canManagePrograms ? openAddSheet : undefined}
          />
        ) : (
          <Card noPadding divided>
            {filteredPrograms.map((prog, idx) => {
              const wing = wingsMap[prog.wingId];
              const regCount = Array.isArray(prog.registeredStudents) ? prog.registeredStudents.length : 0;
              const completed = isWingProgramCompleted(prog);
              const statusTag =
                completed ? (
                  <Tag variant="success">{tr('Completed', 'പൂർത്തിയായി')}</Tag>
                ) : prog.spotRegistrationOpen ? (
                  <Tag variant="teal">{tr('Spot open', 'സ്പോട്ട് ഓപ്പൺ')}</Tag>
                ) : prog.date === todayStr ? (
                  <Tag variant="warning">{tr('Today', 'ഇന്ന്')}</Tag>
                ) : null;

              return (
                <ListRow
                  key={prog.id || idx}
                  dateBlock={formatDateBadge(prog.date)}
                  title={prog.title}
                  subtitle={[prog.time, prog.venue, wing?.shortName || wing?.name]
                    .filter(Boolean)
                    .join(' • ')}
                  statusBadge={statusTag}
                  trailingText={`${regCount} entries`}
                  index={idx}
                  onClick={() => onSelectProgram?.(prog, 'entries')}
                />
              );
            })}
          </Card>
        )}
          <div className="pt-2">
            <WingDocumentsSection
              wings={wings}
              selectedWingId={selectedWingId}
              canManage={Boolean(canManagePrograms)}
              actorName={actorName}
              onUpdateWing={updateWing}
            />
          </div>
          </>
        )}
      </div>

      {/* Add Program Full-Screen / Sheet Modal */}
      <Sheet
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={tr('Add sub committee program', 'പുതിയ പരിപാടി')}
        subtitle={tr('Set schedule, limits & spot rules', 'സമയവും നിയമങ്ങളും നൽകുക')}
      >
        <form onSubmit={handleCreate} className="space-y-3 text-[13px]">
          <div className="space-y-1">
            <label className="text-xs text-slate-500 dark:text-slate-400">
              {tr('Sub committee', 'സബ് കമ്മിറ്റി')}
            </label>
            <select
              required
              value={formData.wingId}
              onChange={(e) => setFormData({ ...formData, wingId: e.target.value })}
              className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            >
              {(wings || []).map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-slate-500 dark:text-slate-400">
              {tr('Program title', 'പരിപാടിയുടെ പേര്')}
            </label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="e.g. Arabic Elocution Finals"
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-xs text-slate-500 dark:text-slate-400">
                {tr('Date', 'തീയതി')}
              </label>
              <input
                ref={dateInputRef}
                type="date"
                required
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-500 dark:text-slate-400">
                {tr('Time', 'സമയം')}
              </label>
              <input
                type="text"
                value={formData.time}
                onChange={(e) => setFormData({ ...formData, time: e.target.value })}
                placeholder="10:30 AM"
                className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              />
            </div>
          </div>

          {dateClashes.length > 0 && (
            <div className="p-3 rounded-[10px] bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{formatDateClashMessage(dateClashes, formData.date)}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-xs text-slate-500 dark:text-slate-400">
                {tr('Venue', 'വേദി')}
              </label>
              <input
                type="text"
                value={formData.venue}
                onChange={(e) => setFormData({ ...formData, venue: e.target.value })}
                placeholder="Auditorium"
                className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-500 dark:text-slate-400">
                {tr('Type', 'ഇനം')}
              </label>
              <select
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              >
                <option value="competition">{tr('Competition', 'മത്സരം')}</option>
                <option value="activity">{tr('Activity / Workshop', 'പ്രവർത്തനം')}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <label className="text-xs text-slate-500 dark:text-slate-400">Max slots</label>
              <input
                type="number"
                min="0"
                value={formData.maxRegistrations}
                onChange={(e) => setFormData({ ...formData, maxRegistrations: e.target.value })}
                placeholder="0 = no cap"
                className="w-full px-3 py-2 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-500 dark:text-slate-400">Wing limit</label>
              <input
                type="number"
                min="0"
                value={formData.maxPerWing}
                onChange={(e) => setFormData({ ...formData, maxPerWing: e.target.value })}
                placeholder="0 = no cap"
                className="w-full px-3 py-2 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-500 dark:text-slate-400">Entry fee ₹</label>
              <input
                type="number"
                min="0"
                value={formData.entryFee}
                onChange={(e) => setFormData({ ...formData, entryFee: e.target.value })}
                placeholder="0"
                className="w-full px-3 py-2 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              />
            </div>
          </div>

          {sections.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-xs text-slate-500 dark:text-slate-400 block">
                {tr('Allowed sections (leave empty for all)', 'അനുവദിച്ച സെക്ഷനുകൾ')}
              </span>
              <div className="flex flex-wrap gap-2">
                {sections.map((s) => {
                  const checked = formData.allowedSections.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleToggleSection(s.id)}
                      className={`px-3 py-1.5 rounded-[8px] text-xs font-medium cursor-pointer border ${
                        checked
                          ? 'bg-[#0E7C86] text-white border-[#0E7C86]'
                          : 'bg-slate-50 dark:bg-white/[0.04] border-[#E2E8F0] dark:border-white/[0.1]'
                      }`}
                    >
                      {s.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <textarea
            rows={2}
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder={tr('Short description (optional)', 'കുറിപ്പ് (ഓപ്ഷണൽ)')}
            className="w-full px-3.5 py-2 rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />

          <div className="flex flex-wrap gap-4 pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.isRegistrationOpen}
                onChange={(e) => setFormData({ ...formData, isRegistrationOpen: e.target.checked })}
              />
              <span>{tr('Online registration open', 'ഓൺലൈൻ രജിസ്ട്രേഷൻ')}</span>
            </label>
            {canToggleSpot && (
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.spotRegistrationOpen}
                  onChange={(e) =>
                    setFormData({ ...formData, spotRegistrationOpen: e.target.checked })
                  }
                />
                <span>{tr('Spot registration open', 'സ്പോട്ട് രജിസ്ട്രേഷൻ')}</span>
              </label>
            )}
          </div>

          <button
            type="submit"
            className="w-full min-h-[44px] py-2.5 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-[13px] font-medium cursor-pointer"
          >
            {tr('Save program', 'സേവ് ചെയ്യുക')}
          </button>
        </form>
      </Sheet>

      <ConfirmDialog
        isOpen={Boolean(pendingNotifyProgram)}
        onClose={() => {
          const target = pendingNotifyProgram;
          setPendingNotifyProgram(null);
          if (target) onSelectProgram?.(target, 'entries');
        }}
        onConfirm={() => {
          if (pendingNotifyProgram) {
            const wObj = wingsMap[pendingNotifyProgram.wingId];
            const wName = wObj?.name || wObj?.shortName || 'Sub committee';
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
            onSelectProgram?.(target, 'entries');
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

export default WingProgramsScreen;

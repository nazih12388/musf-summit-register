import React, { useState, useMemo } from 'react';
import { Award, Edit2 } from 'lucide-react';
import {
  Hero,
  Card,
  ListRow,
  Tag,
  MedalIcon,
  SectionHeader,
  SegmentedControl,
  Sheet,
  EmptyState
} from '@/components/ui';
import { toTitleCase } from '@/utils/format';
import { useLanguage } from '../../context/LanguageContext';

export const WingResultsScreen = ({
  wingPrograms = [],
  wings = [],
  students = [],
  selectedWingId = 'all',
  canEnterResults = false,
  canPublishResults = false,
  actorName = 'Official',
  wingSwitcher = null,
  onSaveCompetitionResults
}) => {
  const { tr } = useLanguage();
  const [segment, setSegment] = useState('due'); // 'due' | 'published'
  const [editingProg, setEditingProg] = useState(null);
  const [firstIds, setFirstIds] = useState([]);
  const [secondIds, setSecondIds] = useState([]);
  const [thirdIds, setThirdIds] = useState([]);
  const [remarks, setRemarks] = useState('');

  const wingsMap = useMemo(() => Object.fromEntries((wings || []).map((w) => [w.id, w])), [wings]);
  const studentsMap = useMemo(() => Object.fromEntries((students || []).map((s) => [s.id, s])), [students]);

  const competitions = useMemo(
    () =>
      (wingPrograms || [])
        .filter((p) => p.type === 'competition')
        .filter((p) => (selectedWingId === 'all' ? true : p.wingId === selectedWingId)),
    [wingPrograms, selectedWingId]
  );

  const dueList = useMemo(
    () => competitions.filter((p) => !p.resultsPublished && !p.winners?.firstPlace && !p.winners?.firstPlaces?.length),
    [competitions]
  );

  const publishedList = useMemo(
    () => competitions.filter((p) => p.resultsPublished || p.winners?.firstPlace || p.winners?.firstPlaces?.length),
    [competitions]
  );

  const openEditor = (prog) => {
    const src = prog.winnersDraft || prog.winners || {};
    const extractIds = (arr, single) => {
      if (Array.isArray(arr) && arr.length > 0) return arr.map((x) => x.studentId || x.id).filter(Boolean);
      if (single?.studentId || single?.id) return [single.studentId || single.id];
      return [];
    };
    setFirstIds(extractIds(src.firstPlaces, src.firstPlace));
    setSecondIds(extractIds(src.secondPlaces, src.secondPlace));
    setThirdIds(extractIds(src.thirdPlaces, src.thirdPlace));
    setRemarks(src.remarks || '');
    setEditingProg(prog);
  };

  const buildWinnerEntries = (ids, pts) =>
    ids
      .map((sId) => {
        const reg = (editingProg?.registeredStudents || []).find(
          (r) => r.studentId === sId || r.id === sId
        );
        const st = studentsMap[sId];
        const name = reg?.name || st?.name;
        if (!name) return null;
        return {
          studentId: reg?.studentId || st?.id || sId,
          cicNo: reg?.cicNo || st?.cicNo || '',
          name,
          teamName: reg?.teamId || st?.teamId || '',
          points: pts
        };
      })
      .filter(Boolean);

  const handleSave = (isDraft) => {
    if (!editingProg) return;
    const payload = {
      firstPlaces: buildWinnerEntries(firstIds, 10),
      secondPlaces: buildWinnerEntries(secondIds, 7),
      thirdPlaces: buildWinnerEntries(thirdIds, 5),
      remarks
    };
    onSaveCompetitionResults?.(editingProg.id, payload, actorName, { isDraft });
    setEditingProg(null);
  };

  const toggleIdInRank = (rankList, setRankList, studentId) => {
    setRankList((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  const participantOptions = useMemo(() => {
    if (!editingProg) return [];
    const registered = Array.isArray(editingProg.registeredStudents) ? editingProg.registeredStudents : [];
    return registered.length > 0
      ? registered.map((r) => ({ id: r.studentId || r.cicNo, name: r.name, cicNo: r.cicNo }))
      : (students || []).map((s) => ({ id: s.id, name: s.name, cicNo: s.cicNo }));
  }, [editingProg, students]);

  return (
    <div className="space-y-6 pb-8 select-none">
      <Hero
        variant="inner"
        hasOverlap={false}
        title={tr('Results', 'ഫലങ്ങൾ')}
        subtitle={tr('Enter placements (ties allowed), save drafts & publish', 'മത്സര ഫലങ്ങൾ രേഖപ്പെടുത്തുക')}
      />

      <div className="px-4 sm:px-6 space-y-5">
        {wingSwitcher}

        <SegmentedControl
          layoutIdPrefix="wingResultsSeg"
          value={segment}
          onChange={setSegment}
          options={[
            { id: 'due', label: tr('Results due', 'നൽകാനുള്ളവ'), count: dueList.length },
            { id: 'published', label: tr('Published', 'പ്രസിദ്ധീകരിച്ചവ'), count: publishedList.length }
          ]}
        />

        {segment === 'due' ? (
          dueList.length === 0 ? (
            <EmptyState
              icon={Award}
              title={tr('All competition results are published', 'എല്ലാ ഫലങ്ങളും പ്രസിദ്ധീകരിച്ചു')}
            />
          ) : (
            <Card noPadding divided>
              {dueList.map((prog, idx) => {
                const wing = wingsMap[prog.wingId];
                const hasDraft = Boolean(prog.winnersDraft);
                return (
                  <ListRow
                    key={prog.id || idx}
                    icon={Award}
                    iconTone="amber"
                    title={prog.title}
                    subtitle={[prog.date, wing?.shortName || wing?.name].filter(Boolean).join(' • ')}
                    statusBadge={
                      <Tag variant={hasDraft ? 'teal' : 'warning'}>
                        {hasDraft ? tr('Draft saved', 'ഡ്രാഫ്റ്റ്') : tr('Results due', 'ഫലം വേണം')}
                      </Tag>
                    }
                    index={idx}
                    onClick={canEnterResults ? () => openEditor(prog) : undefined}
                    showChevron={canEnterResults}
                  />
                );
              })}
            </Card>
          )
        ) : publishedList.length === 0 ? (
          <EmptyState
            icon={Award}
            title={tr('No published results yet', 'പ്രസിദ്ധീകരിച്ച ഫലങ്ങൾ ഇല്ല')}
          />
        ) : (
          <Card noPadding divided>
            {publishedList.map((prog, idx) => {
              const wing = wingsMap[prog.wingId];
              const w1 = prog.winners?.firstPlaces || (prog.winners?.firstPlace ? [prog.winners.firstPlace] : []);
              const firstNames = w1.map((x) => toTitleCase(x.name || x.studentName)).join(', ');

              return (
                <ListRow
                  key={prog.id || idx}
                  leading={<MedalIcon rank={1} />}
                  title={prog.title}
                  subtitle={`${firstNames || 'Winners recorded'}${wing ? ` • ${wing.shortName || wing.name}` : ''}`}
                  statusBadge={<Tag variant="success">{tr('Published', 'പ്രസിദ്ധീകരിച്ചു')}</Tag>}
                  showChevron={false}
                  action={
                    canEnterResults ? (
                      <button
                        type="button"
                        onClick={() => openEditor(prog)}
                        className="w-9 h-9 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] flex items-center justify-center text-slate-500 cursor-pointer"
                        title="Edit results"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    ) : null
                  }
                  index={idx}
                />
              );
            })}
          </Card>
        )}
      </div>

      {/* Results Editor Sheet (Ties Allowed, Draft & Publish) */}
      <Sheet
        isOpen={Boolean(editingProg)}
        onClose={() => setEditingProg(null)}
        title={editingProg?.title || 'Enter results'}
        subtitle={tr('Select multiple per rank for ties', 'ഒരേ സ്ഥാനത്ത് ഒന്നിലധികം പേരെ തിരഞ്ഞെടുക്കാം')}
        footer={
          <div className="flex gap-2">
            {canEnterResults && (
              <button
                type="button"
                onClick={() => handleSave(true)}
                className="flex-1 min-h-[44px] py-2.5 rounded-[10px] border border-[#E2E8F0] dark:border-white/[0.1] text-[#0F2A4A] dark:text-slate-100 text-[13px] font-medium cursor-pointer"
              >
                {tr('Save draft', 'ഡ്രാഫ്റ്റ്')}
              </button>
            )}
            {canPublishResults && (
              <button
                type="button"
                onClick={() => handleSave(false)}
                className="flex-1 min-h-[44px] py-2.5 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-[13px] font-medium cursor-pointer"
              >
                {tr('Publish', 'പ്രസിദ്ധീകരിക്കുക')}
              </button>
            )}
          </div>
        }
      >
        {editingProg && (
          <div className="space-y-4 text-[13px]">
            {[
              { label: '1st place (ties allowed)', rank: 1, list: firstIds, setList: setFirstIds },
              { label: '2nd place (ties allowed)', rank: 2, list: secondIds, setList: setSecondIds },
              { label: '3rd place (ties allowed)', rank: 3, list: thirdIds, setList: setThirdIds }
            ].map((tier) => (
              <div key={tier.rank} className="space-y-1.5">
                <SectionHeader title={tier.label} count={tier.list.length} />
                {participantOptions.length === 0 ? (
                  <EmptyState title="No participants registered yet" />
                ) : (
                  <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2 rounded-[10px] border border-[#E2E8F0] dark:border-white/[0.08]">
                    {participantOptions.map((opt) => {
                      const active = tier.list.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => toggleIdInRank(tier.list, tier.setList, opt.id)}
                          className={`px-2.5 py-1.5 rounded-[8px] text-xs font-medium cursor-pointer border ${
                            active
                              ? 'bg-[#0E7C86] text-white border-[#0E7C86]'
                              : 'bg-slate-50 dark:bg-white/[0.04] border-[#E2E8F0] dark:border-white/[0.1] text-[#0F2A4A] dark:text-slate-200'
                          }`}
                        >
                          {toTitleCase(opt.name)}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}

            <div className="space-y-1">
              <label className="text-xs text-slate-500 dark:text-slate-400">
                {tr('Remarks (optional)', 'കുറിപ്പ് (ഓപ്ഷണൽ)')}
              </label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Judge remarks or tie note..."
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              />
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
};

export default WingResultsScreen;

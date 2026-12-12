import React, { useState, useMemo } from 'react';
import { Calendar, Search, Check, Plus, Loader2 } from 'lucide-react';
import {
  Hero,
  Card,
  ListRow,
  Tag,
  SegmentedControl,
  SectionHeader,
  Sheet,
  EmptyState
} from '@/components/ui';
import { triggerPrizeConfetti } from '@/utils/motion';
import { useLanguage } from '../../../context/LanguageContext';
import { FineArtsSummitScreen } from './FineArtsSummitScreen';
import { StudentDriveUploadCard } from '../StudentDriveUploadCard';

function formatDateBadge(dateStr) {
  const d = dateStr ? new Date(dateStr) : null;
  if (!d || Number.isNaN(d.getTime())) return { day: '—', month: 'Event' };
  return {
    day: String(d.getDate()).padStart(2, '0'),
    month: d.toLocaleDateString('en-GB', { month: 'short' })
  };
}

export const ProgramsScreen = ({
  student,
  team,
  wings = [],
  wingPrograms = [],
  summits = [],
  teamStandings = [],
  studentStandings = [],
  myRegisteredWingPrograms = [],
  myProgramsList = [],
  myAllSummitPrograms = [],
  mySummitHistory = [],
  studentAttendanceSummary = null,
  activeSegment,
  onSegmentChange,
  initialSegment = 'upcoming',
  onBack,
  onNavigate,
  registerForWingProgram,
  cancelWingProgramRegistration
}) => {
  const { tr } = useLanguage();
  const [localSegment, setLocalSegment] = useState(initialSegment);
  const segment = activeSegment || localSegment;
  const setSegment = onSegmentChange || setLocalSegment;
  const [selectedWingFilter, setSelectedWingFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProgram, setSelectedProgram] = useState(null);
  const [registeringProgId, setRegisteringProgId] = useState(null);

  const nonMeetingPrograms = useMemo(
    () => (wingPrograms || []).filter((p) => p.type !== 'meeting'),
    [wingPrograms]
  );

  const filteredPrograms = useMemo(() => {
    return nonMeetingPrograms.filter((p) => {
      if (selectedWingFilter !== 'all' && p.wingId !== selectedWingFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          (p.title || '').toLowerCase().includes(q) ||
          (p.venue || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [nonMeetingPrograms, selectedWingFilter, searchQuery]);

  const isProgramRegistered = (prog) => {
    if (!prog) return false;
    return (prog.registeredStudents || []).some(
      (r) =>
        (student?.id && r.studentId === student.id) ||
        (student?.cicNo && r.cicNo === student.cicNo)
    );
  };

  const handleToggleRegistration = async (prog, isRegistered) => {
    if (registeringProgId) return;
    setRegisteringProgId(prog.id);
    try {
      if (isRegistered) {
        if (typeof cancelWingProgramRegistration === 'function') {
          await cancelWingProgramRegistration(prog.id, student?.id || student?.cicNo);
        }
      } else if (typeof registerForWingProgram === 'function') {
        await registerForWingProgram(prog.id, student);
        triggerPrizeConfetti();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setRegisteringProgId(null);
    }
  };

  const segmentOptions = useMemo(
    () => [
      { id: 'upcoming', label: tr('Upcoming', 'വരാനിരിക്കുന്നവ'), count: nonMeetingPrograms.length },
      {
        id: 'my_programs',
        label: tr('My programs', 'എന്റെവ'),
        count: myRegisteredWingPrograms.length + myProgramsList.length
      },
      { id: 'summit', label: tr('Summit', 'സമ്മിറ്റ്') }
    ],
    [tr, nonMeetingPrograms.length, myRegisteredWingPrograms.length, myProgramsList.length]
  );

  return (
    <div className="space-y-6 pb-8 select-none">
      <Hero
        variant="inner"
        hasOverlap={false}
        title={tr('Programs & Summit', 'പരിപാടികൾ')}
        subtitle={tr('Register for campus events, track entries and summit standings', 'ക്യാമ്പസ് പരിപാടികളും സമ്മിറ്റ് മത്സരങ്ങളും')}
        onBack={onBack}
      />

      <div className="px-4 sm:px-6 space-y-5">
        <SegmentedControl
          layoutIdPrefix="programsHubSeg"
          options={segmentOptions}
          value={segment}
          onChange={setSegment}
        />

        {segment === 'upcoming' && (
          <div className="space-y-4">
            {myProgramsList.length > 0 && (
              <div className="space-y-2.5">
                <SectionHeader
                  title={tr('Upcoming Summit Events', 'വരാനിരിക്കുന്ന സമ്മിറ്റ് മത്സരങ്ങൾ')}
                  count={myProgramsList.length}
                />
                <Card noPadding divided>
                  {myProgramsList.map((item, idx) => {
                    const progTitle = item.programName || item.program?.name || item.program?.title || 'Summit Event';
                    return (
                      <ListRow
                        key={item.program?.id || idx}
                        dateBlock={formatDateBadge(item.summitDate || item.program?.date)}
                        title={progTitle}
                        subtitle={[item.summitName, item.fieldName, item.timeVenue].filter(Boolean).join(' • ')}
                        tags={[
                          item.topic ? (
                            <Tag key="topic" variant="teal">
                              Topic: {item.topic}
                            </Tag>
                          ) : null,
                          item.timeStatus === 'Live Now' ? (
                            <Tag key="live" variant="success" showDot>
                              Live Now
                            </Tag>
                          ) : (
                            <Tag key="up" variant="teal">
                              Upcoming
                            </Tag>
                          )
                        ].filter(Boolean)}
                        showChevron={false}
                        index={idx}
                      />
                    );
                  })}
                </Card>
              </div>
            )}

            {/* Search & Wing Filter Pills */}
            <div className="space-y-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={tr('Search programs or venue...', 'പരിപാടികൾ തിരയുക...')}
                  className="w-full pl-9 pr-4 py-2.5 rounded-[12px] bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08] text-[13px] text-[#0F2A4A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0E7C86]"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                <button
                  type="button"
                  onClick={() => setSelectedWingFilter('all')}
                  className={`px-3 py-1.5 rounded-[10px] text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    selectedWingFilter === 'all'
                      ? 'bg-[#0E7C86] text-white'
                      : 'bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tr('All', 'എല്ലാം')} ({nonMeetingPrograms.length})
                </button>
                {(wings || []).map((w) => {
                  const count = nonMeetingPrograms.filter((p) => p.wingId === w.id).length;
                  const isSelected = selectedWingFilter === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setSelectedWingFilter(w.id)}
                      className={`px-3 py-1.5 rounded-[10px] text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#0E7C86] text-white'
                          : 'bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {w.shortName || w.name} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredPrograms.length === 0 ? (
              <EmptyState
                icon={Calendar}
                title={tr('No matching programs found', 'പരിപാടികൾ ഒന്നും കണ്ടെത്തിയില്ല')}
              />
            ) : (
              <Card noPadding divided>
                {filteredPrograms.map((prog, idx) => {
                  const wing = (wings || []).find((w) => w.id === prog.wingId);
                  const isRegistered = isProgramRegistered(prog);
                  const isLoading = registeringProgId === prog.id;

                  return (
                    <ListRow
                      key={prog.id || idx}
                      dateBlock={formatDateBadge(prog.date)}
                      title={prog.title}
                      subtitle={[prog.date, prog.venue].filter(Boolean).join(' • ') || prog.description}
                      tags={[
                        <Tag key="w" variant="grey">
                          {wing?.shortName || wing?.name || 'Union'}
                        </Tag>,
                        prog.type === 'competition' ? (
                          <Tag key="t" variant="warning">
                            {tr('Contest', 'മത്സരം')}
                          </Tag>
                        ) : null
                      ].filter(Boolean)}
                      showChevron={false}
                      action={
                        isRegistered ? (
                          <button
                            type="button"
                            disabled={isLoading}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleRegistration(prog, true);
                            }}
                            className="px-3 py-1.5 rounded-[8px] bg-[#E8F6EE] text-[#16A34A] dark:bg-emerald-500/15 dark:text-emerald-300 text-xs font-medium flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{tr('Registered', 'രജിസ്റ്റർഡ്')}</span>
                          </button>
                        ) : prog.isRegistrationOpen ? (
                          <button
                            type="button"
                            disabled={isLoading}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleRegistration(prog, false);
                            }}
                            className="px-3 py-1.5 rounded-[8px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-medium flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-60"
                          >
                            {isLoading ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Plus className="w-3.5 h-3.5" />
                            )}
                            <span>{tr('Register', 'രജിസ്റ്റർ')}</span>
                          </button>
                        ) : (
                          <Tag variant="grey">{tr('Closed', 'അവസാനിച്ചു')}</Tag>
                        )
                      }
                      index={idx}
                      onClick={() => setSelectedProgram(prog)}
                    />
                  );
                })}
              </Card>
            )}
          </div>
        )}

        {segment === 'my_programs' && (
          <div className="space-y-5">
            <div className="space-y-2.5">
              <SectionHeader
                title={tr('Registered wing programs', 'രജിസ്റ്റർ ചെയ്ത പരിപാടികൾ')}
                count={myRegisteredWingPrograms.length}
              />
              {myRegisteredWingPrograms.length === 0 ? (
                <EmptyState
                  icon={Calendar}
                  title={tr('No wing programs registered yet', 'ഇതുവരെ പരിപാടികളിൽ രജിസ്റ്റർ ചെയ്തിട്ടില്ല')}
                  actionLabel={tr('Browse upcoming', 'വരാനിരിക്കുന്നവ')}
                  onAction={() => setSegment('upcoming')}
                />
              ) : (
                <Card noPadding divided>
                  {myRegisteredWingPrograms.map(({ program, wing, registration }, idx) => (
                    <ListRow
                      key={program.id || idx}
                      dateBlock={formatDateBadge(program.date)}
                      title={program.title}
                      subtitle={[program.date, program.venue].filter(Boolean).join(' • ') || 'Wing event'}
                      tags={[
                        <Tag key="w" variant="teal">
                          {wing?.shortName || wing?.name || 'Union'}
                        </Tag>,
                        registration?.source === 'spot' ? (
                          <Tag key="spot" variant="grey">Spot</Tag>
                        ) : null
                      ].filter(Boolean)}
                      statusBadge={
                        registration?.attended === true ? (
                          <Tag variant="success">{tr('Present', 'ഹാജർ')}</Tag>
                        ) : registration?.attended === false ? (
                          <Tag variant="danger">{tr('Absent', 'ഇല്ല')}</Tag>
                        ) : (
                          <Tag variant="grey">{tr('Registered', 'രജിസ്റ്റർഡ്')}</Tag>
                        )
                      }
                      index={idx}
                      onClick={() => setSelectedProgram(program)}
                    />
                  ))}
                </Card>
              )}
            </div>

            {studentAttendanceSummary && (
              <Card className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {tr('Summit Attendance', 'സമ്മിറ്റ് ഹാജർ')}
                  </p>
                  <span className="text-xs font-bold text-[#0F2A4A] dark:text-white tabular-nums">
                    {tr('Total', 'ആകെ')}: {studentAttendanceSummary.summitPresent}/3 (
                    {studentAttendanceSummary.summitPctDisplay || (studentAttendanceSummary.summitPresent > 0 ? `${studentAttendanceSummary.summitPercentage}%` : '-')})
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  {[
                    { key: 'START', label: '1st Attendance' },
                    { key: 'MID', label: '2nd Attendance' },
                    { key: 'END', label: '3rd Attendance' }
                  ].map((ses) => {
                    const st = studentAttendanceSummary.sessionStatusMap?.[ses.key];
                    const isMarked = Boolean(st);
                    const isPres = st && String(st).toLowerCase() !== 'absent';
                    return (
                      <div
                        key={ses.key}
                        className={`px-2.5 py-2 rounded-xl border text-center font-semibold ${
                          isMarked
                            ? isPres
                              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
                            : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200 dark:border-white/[0.08] text-slate-500'
                        }`}
                      >
                        <div>{ses.label}</div>
                        <div className="text-[10px] font-bold mt-0.5">{st || '-'}</div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}

            {myProgramsList.length > 0 && (
              <div className="space-y-2.5">
                <SectionHeader
                  title={tr('Enrolled summit competitions', 'സമ്മിറ്റ് മത്സരങ്ങൾ')}
                  count={myProgramsList.length}
                />
                <Card noPadding divided>
                  {myProgramsList.map((item, idx) => {
                    const progTitle = item.programName || item.program?.name || item.program?.title || 'Summit Competition';
                    const detailsParts = [
                      item.summitName,
                      item.fieldName,
                      item.division && item.format ? `${item.division} (${item.format})` : null,
                      item.timeVenue
                    ].filter(Boolean);
                    const memberInfo = item.teamMembers?.length > 0
                      ? ` • ${item.teamName || 'Team'}: ${item.teamMembers.join(', ')}`
                      : '';
                    return (
                      <React.Fragment key={item.program?.id || idx}>
                      <ListRow
                        dateBlock={formatDateBadge(item.summitDate || item.program?.date)}
                        title={progTitle}
                        subtitle={`${detailsParts.join(' • ')}${memberInfo}`}
                        tags={[
                          item.topic ? (
                            <Tag key="topic" variant="teal">
                              Topic: {item.topic}
                            </Tag>
                          ) : null,
                          item.isAbsent ? (
                            <Tag key="st" variant="danger">
                              Registered • Absent
                            </Tag>
                          ) : item.isPublished ? (
                            <Tag key="st" variant="success">
                              {item.grade && item.grade !== '-' ? `Grade ${item.grade}` : 'Evaluated'}
                            </Tag>
                          ) : item.timeStatus === 'Live Now' ? (
                            <Tag key="st" variant="success" showDot>
                              Live Now
                            </Tag>
                          ) : (
                            <Tag key="st" variant="teal">
                              {item.completionStatus || item.timeStatus || 'Upcoming'}
                            </Tag>
                          ),
                          !item.isAbsent && item.isPublished && item.marksPercentage != null ? (
                            <Tag key="pct" variant="grey">
                              {Number(item.marksPercentage).toFixed(0)}%
                            </Tag>
                          ) : null,
                          !item.isAbsent && item.isPublished && item.pointsEarned > 0 ? (
                            <Tag key="pts" variant="amber">
                              {Number(item.pointsEarned).toFixed(1)} pts
                            </Tag>
                          ) : null
                        ].filter(Boolean)}
                        trailingText={
                          item.isAbsent
                            ? '0.0/10'
                            : item.isPublished && item.obtainedMark != null
                              ? `${Number(item.obtainedMark).toFixed(1)}/${item.maxMarks}`
                              : ''
                        }
                        showChevron={false}
                        index={idx}
                      />
                      {(item.program?.enableDriveUpload || item.program?.allowDriveUpload || item.program?.requiresDriveUpload) && <StudentDriveUploadCard item={item} />}
                      </React.Fragment>
                    );
                  })}
                </Card>
              </div>
            )}
          </div>
        )}

        {segment === 'summit' && (
          <FineArtsSummitScreen
            embedded
            summits={summits}
            student={student}
            team={team}
            teamStandings={teamStandings}
            studentStandings={studentStandings}
            myProgramsList={myProgramsList}
            myAllSummitPrograms={myAllSummitPrograms}
            mySummitHistory={mySummitHistory}
            studentAttendanceSummary={studentAttendanceSummary}
            onNavigate={onNavigate}
          />
        )}
      </div>

      {/* Program Details Sheet */}
      <Sheet
        isOpen={Boolean(selectedProgram)}
        onClose={() => setSelectedProgram(null)}
        title={selectedProgram?.title || ''}
        subtitle={[selectedProgram?.date, selectedProgram?.venue].filter(Boolean).join(' • ')}
        footer={
          selectedProgram && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSelectedProgram(null)}
                className="flex-1 py-2.5 rounded-[10px] border border-[#E2E8F0] dark:border-white/[0.1] text-[#0F2A4A] dark:text-slate-200 text-[13px] font-medium cursor-pointer"
              >
                {tr('Close', 'അടയ്ക്കുക')}
              </button>
              {(selectedProgram.isRegistrationOpen || isProgramRegistered(selectedProgram)) && (
                <button
                  type="button"
                  disabled={registeringProgId === selectedProgram.id}
                  onClick={async () => {
                    await handleToggleRegistration(
                      selectedProgram,
                      isProgramRegistered(selectedProgram)
                    );
                    setSelectedProgram(null);
                  }}
                  className={`flex-1 py-2.5 rounded-[10px] text-[13px] font-medium cursor-pointer ${
                    isProgramRegistered(selectedProgram)
                      ? 'bg-[#E8F6EE] text-[#16A34A] dark:bg-emerald-500/15 dark:text-emerald-300'
                      : 'bg-[#0E7C86] hover:bg-[#0B666E] text-white'
                  }`}
                >
                  {isProgramRegistered(selectedProgram)
                    ? tr('Cancel registration', 'റദ്ദാക്കുക')
                    : tr('Register now', 'രജിസ്റ്റർ ചെയ്യുക')}
                </button>
              )}
            </div>
          )
        }
      >
        {selectedProgram && (
          <div className="space-y-3 text-[13px]">
            {selectedProgram.description && (
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                {selectedProgram.description}
              </p>
            )}
            <Card noPadding divided>
              <ListRow
                title={tr('Wing', 'വിംഗ്')}
                trailingText={(wings || []).find((w) => w.id === selectedProgram.wingId)?.name || 'Union'}
                showChevron={false}
              />
              {selectedProgram.date && (
                <ListRow title={tr('Date', 'തീയതി')} trailingText={selectedProgram.date} showChevron={false} />
              )}
              {selectedProgram.venue && (
                <ListRow title={tr('Venue', 'വേദി')} trailingText={selectedProgram.venue} showChevron={false} />
              )}
            </Card>
          </div>
        )}
      </Sheet>
    </div>
  );
};

export default ProgramsScreen;

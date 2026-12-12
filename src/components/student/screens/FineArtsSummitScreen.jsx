import React, { useState, useMemo } from 'react';
import { Trophy, BookOpen, Award } from 'lucide-react';
import {
  Hero,
  Card,
  ListRow,
  Tag,
  MedalIcon,
  SectionHeader,
  SegmentedControl,
  EmptyState
} from '@/components/ui';
import { useLanguage } from '../../../context/LanguageContext';
import { useApp } from '../../../context/AppContext';
import { SummitHistoryScreen } from './SummitHistoryScreen';
import { HouseStandingsGraphs } from '../../common/HouseStandingsGraphs';
import { StudentDriveUploadCard } from '../StudentDriveUploadCard';

export const FineArtsSummitScreen = ({
  summits = [],
  team,
  teamStandings = [],
  myProgramsList = [],
  myAllSummitPrograms = [],
  mySummitHistory = [],
  studentAttendanceSummary = null,
  embedded = false,
  onBack
}) => {
  const { tr } = useLanguage();
  const {
    teams = [],
    programs = [],
    entries = [],
    students = [],
    attendance = [],
    fields = [],
    programResultsMap = {},
    studentAttendanceMap = {}
  } = useApp();
  const [activeTab, setActiveTab] = useState('standing');

  const activeSummit = useMemo(
    () =>
      (summits || []).find((s) => s.status === 'active' || s.status === 'published') ||
      summits[0] ||
      null,
    [summits]
  );

  const registeredSummitPrograms = useMemo(
    () => (myAllSummitPrograms && myAllSummitPrograms.length > 0 ? myAllSummitPrograms : myProgramsList),
    [myAllSummitPrograms, myProgramsList]
  );

  const body = (
    <div className="space-y-5">
      {activeSummit && (
        <Card className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Tag variant={activeSummit.status === 'active' ? 'success' : 'teal'} showDot={activeSummit.status === 'active'}>
              {activeSummit.status === 'active' ? tr('Live summit', 'ലൈവ് സമ്മിറ്റ്') : tr('Summit season', 'സമ്മിറ്റ്')}
            </Tag>
            {activeSummit.academicYear && (
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {activeSummit.academicYear}
              </span>
            )}
          </div>
          <h3 className="text-base font-medium text-[#0F2A4A] dark:text-slate-100">
            {activeSummit.name || 'Annual Fine Arts Summit'}
          </h3>
          {(activeSummit.theme || activeSummit.venue || activeSummit.date) && (
            <p className="text-[13px] text-slate-500 dark:text-slate-400">
              {[activeSummit.theme, activeSummit.date, activeSummit.venue].filter(Boolean).join(' • ')}
            </p>
          )}
        </Card>
      )}

      <SegmentedControl
        layoutIdPrefix="summitSeg"
        value={activeTab}
        onChange={setActiveTab}
        options={[
          { id: 'standing', label: tr('House standings', 'ഹൗസ് പോയിന്റുകൾ'), count: teamStandings.length },
          { id: 'events', label: tr('My events', 'എന്റെ മത്സരങ്ങൾ'), count: registeredSummitPrograms.length },
          { id: 'history', label: tr('Summit History', 'സമ്മിറ്റ് ചരിത്രം'), count: mySummitHistory.length }
        ]}
      />

      {activeTab === 'history' ? (
        <SummitHistoryScreen
          embedded
          historyItems={mySummitHistory}
          summits={summits}
        />
      ) : activeTab === 'standing' ? (
        <div className="space-y-4">
          <HouseStandingsGraphs
            summits={summits}
            teams={teams}
            programs={programs}
            entries={entries}
            students={students}
            attendance={attendance}
            fields={fields}
            programResultsMap={programResultsMap}
            studentAttendanceMap={studentAttendanceMap}
            myTeamId={team?.id}
          />

          <SectionHeader
            title={tr('Championship leaderboard', 'പോയിന്റ് നില')}
            count={teamStandings.length}
          />

          {teamStandings.length === 0 ? (
            <EmptyState
              icon={Trophy}
              title={tr('Standings will appear as results are published', 'ഫലങ്ങൾ പ്രസിദ്ധീകരിക്കുമ്പോൾ പോയിന്റ് നില വരും')}
            />
          ) : (
            <Card noPadding divided>
              {teamStandings.map((tm, idx) => {
                const rank = idx + 1;
                const isMyTeam = team?.id && tm.id === team.id;
                const pts = tm.totalPoints || tm.points || 0;

                return (
                  <ListRow
                    key={tm.id || idx}
                    leading={
                      rank <= 3 ? (
                        <MedalIcon rank={rank} />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 text-xs font-medium flex items-center justify-center tabular-nums">
                          {rank}
                        </div>
                      )
                    }
                    title={tm.name}
                    subtitle={`${tm.totalWins || 0} wins`}
                    tags={isMyTeam ? [<Tag key="mine" variant="teal">{tr('Your house', 'നിങ്ങളുടെ ഹൗസ്')}</Tag>] : []}
                    trailingText={`${pts} pts`}
                    highlighted={Boolean(isMyTeam)}
                    showChevron={false}
                    index={idx}
                  />
                );
              })}
            </Card>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {studentAttendanceSummary && (
            <Card className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {tr('Summit Attendance', 'സമ്മിറ്റ് ഹാജർ')}
                </span>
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
                      className={`px-2 py-1.5 rounded-xl border text-center font-semibold ${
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

          {(() => {
            const upcomingSummitItems = registeredSummitPrograms.filter((item) => !item.isCompletedOrPast);
            const pastSummitItems = registeredSummitPrograms.filter((item) => item.isCompletedOrPast);
            const renderSummitEventRow = (item, idx) => {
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
                    icon={BookOpen}
                    iconTone={item.isPublished ? 'amber' : 'teal'}
                    title={progTitle}
                    subtitle={`${detailsParts.join(' • ')}${memberInfo}`}
                    tags={[
                      item.topic ? (
                        <Tag key="topic" variant="teal">
                          Topic: {item.topic}
                        </Tag>
                      ) : null,
                      item.isAbsent ? (
                        <Tag key="abs" variant="danger">
                          Registered • Absent
                        </Tag>
                      ) : item.timeStatus === 'Live Now' && !item.isPublished ? (
                        <Tag key="live" variant="success" showDot>
                          Live Now
                        </Tag>
                      ) : !item.isCompletedOrPast ? (
                        <Tag key="up" variant="teal">
                          Upcoming
                        </Tag>
                      ) : null,
                      !item.isAbsent && item.grade && item.grade !== '-' ? (
                        <Tag key="g" variant="teal">
                          Grade {item.grade}
                        </Tag>
                      ) : null,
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
                          : (item.completionStatus || item.timeStatus || 'Upcoming')
                    }
                    showChevron={false}
                    index={idx}
                  />
                  {(item.program?.enableDriveUpload || item.program?.allowDriveUpload || item.program?.requiresDriveUpload) && <StudentDriveUploadCard item={item} />}
                </React.Fragment>
              );
            };

            return (
              <div className="space-y-4">
                {upcomingSummitItems.length > 0 && (
                  <div className="space-y-2.5">
                    <SectionHeader
                      title={tr('Upcoming Events', 'വരാനിരിക്കുന്ന മത്സരങ്ങൾ')}
                      count={upcomingSummitItems.length}
                    />
                    <Card noPadding divided>
                      {upcomingSummitItems.map(renderSummitEventRow)}
                    </Card>
                  </div>
                )}

                <SectionHeader
                  title={
                    upcomingSummitItems.length > 0
                      ? tr('Completed & Evaluated Events', 'പൂർത്തിയാക്കിയ മത്സരങ്ങൾ')
                      : tr('Registered summit programs', 'പങ്കെടുക്കുന്ന ഇനങ്ങൾ')
                  }
                  count={upcomingSummitItems.length > 0 ? pastSummitItems.length : registeredSummitPrograms.length}
                />

                {registeredSummitPrograms.length === 0 ? (
                  <EmptyState
                    icon={Award}
                    title={tr('No summit registrations recorded', 'സമ്മിറ്റ് മത്സരങ്ങളിൽ രജിസ്റ്റർ ചെയ്തിട്ടില്ല')}
                  />
                ) : upcomingSummitItems.length > 0 && pastSummitItems.length === 0 ? (
                  <p className="text-xs text-slate-400 italic px-1">
                    {tr('All your registered events are listed under Upcoming Events above.', 'നിങ്ങളുടെ എല്ലാ മത്സരങ്ങളും മുകളിൽ വരാനിരിക്കുന്നവയിൽ ഉണ്ട്.')}
                  </p>
                ) : (
                  <Card noPadding divided>
                    {(upcomingSummitItems.length > 0 ? pastSummitItems : registeredSummitPrograms).map(renderSummitEventRow)}
                  </Card>
                )}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );

  if (embedded) return body;

  return (
    <div className="space-y-6 pb-8 select-none">
      <Hero
        variant="inner"
        hasOverlap={false}
        title={tr('Fine Arts Summit', 'ഫൈൻ ആർട്സ് സമ്മിറ്റ്')}
        subtitle={tr('Live house points and summit results', 'ഹൗസ് പോയിന്റുകളും മത്സര ഫലങ്ങളും')}
        onBack={onBack}
      />
      <div className="px-4 sm:px-6">{body}</div>
    </div>
  );
};

export default FineArtsSummitScreen;

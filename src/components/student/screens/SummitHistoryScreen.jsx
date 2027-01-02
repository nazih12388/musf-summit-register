import React, { useState, useMemo } from 'react';
import { History, BookOpen, Calendar, MapPin, Award, CheckCircle2, Clock, ExternalLink } from 'lucide-react';
import {
  Hero,
  Card,
  ListRow,
  Tag,
  SectionHeader,
  EmptyState
} from '@/components/ui';
import { useLanguage } from '../../../context/LanguageContext';

export const SummitHistoryScreen = ({
  historyItems = [],
  summits = [],
  embedded = false,
  onBack
}) => {
  const { tr } = useLanguage();
  const [selectedSummitId, setSelectedSummitId] = useState('all');
  const [expandedTopics, setExpandedTopics] = useState({});

  const summitOptions = useMemo(() => {
    const map = new Map();
    (summits || []).forEach((s) => {
      if (s?.id) map.set(s.id, s.name || s.id);
    });
    (historyItems || []).forEach((item) => {
      const sid = item.summitId || item.program?.summitId;
      if (sid && !map.has(sid)) {
        map.set(sid, item.summitName || 'Summit');
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [summits, historyItems]);

  const filteredItems = useMemo(() => {
    if (selectedSummitId === 'all') return historyItems;
    return (historyItems || []).filter(
      (item) => (item.summitId || item.program?.summitId) === selectedSummitId
    );
  }, [historyItems, selectedSummitId]);

  const content = (
    <div className="space-y-4">
      {summitOptions.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedSummitId('all')}
            className={`min-h-[36px] px-3.5 py-1.5 rounded-[10px] text-xs font-semibold whitespace-nowrap cursor-pointer ${
              selectedSummitId === 'all'
                ? 'bg-[#0E7C86] text-white'
                : 'bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08] text-slate-600 dark:text-slate-300'
            }`}
          >
            {tr('All Summits', 'എല്ലാ സമ്മിറ്റുകളും')} ({historyItems.length})
          </button>
          {summitOptions.map((s) => {
            const count = (historyItems || []).filter(
              (item) => (item.summitId || item.program?.summitId) === s.id
            ).length;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedSummitId(s.id)}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-[10px] text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  selectedSummitId === s.id
                    ? 'bg-[#0E7C86] text-white'
                    : 'bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08] text-slate-600 dark:text-slate-300'
                }`}
              >
                {s.name} ({count})
              </button>
            );
          })}
        </div>
      )}

      <SectionHeader
        title={tr('Completed & past summit programs', 'പൂർത്തിയാക്കിയ സമ്മിറ്റ് മത്സരങ്ങൾ')}
        count={filteredItems.length}
      />

      {filteredItems.length === 0 ? (
        <EmptyState
          icon={History}
          title={tr('No past or attended summit programs yet', 'പൂർത്തിയാക്കിയ സമ്മിറ്റ് പരിപാടികൾ ഇല്ല')}
          description={tr(
            'Programs move here automatically once attendance is marked or their scheduled time passes.',
            'ഹാജർ രേഖപ്പെടുത്തുകയോ സമയം കഴിയുകയോ ചെയ്യുമ്പോൾ പരിപാടികൾ ഇവിടെ കാണാം.'
          )}
        />
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item, idx) => {
            const prog = item.program || {};
            const isAbs = Boolean(item.isAbsent || item.completionStatus === 'Absent' || item.completionStatus === 'Registered • Absent');
            const statusVariant =
              item.completionStatus === 'Attended'
                ? 'success'
                : isAbs
                  ? 'danger'
                  : 'neutral';

            return (
              <Card key={`${prog.id || idx}_${item.summitId || idx}`} className="space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <Tag variant="teal">{item.summitName || 'Summit'}</Tag>
                      {item.teamName && <Tag variant="neutral">{item.teamName}</Tag>}
                      <Tag variant={statusVariant}>{isAbs ? 'Registered • Absent' : (item.completionStatus || 'Time Completed')}</Tag>
                    </div>
                    <h4 className="font-bold text-sm text-[#0F2A4A] dark:text-white whitespace-normal break-words leading-snug">
                      {prog.name || prog.title || 'Summit Program'}
                    </h4>
                    {item.topic && (() => {
                      const topicKey = `${prog.id || idx}_${item.summitId || idx}`;
                      const isLong = item.topic.length > 110;
                      const isExpanded = Boolean(expandedTopics[topicKey]);
                      const displayTopic = isLong && !isExpanded ? `${item.topic.slice(0, 110)}...` : item.topic;
                      return (
                        <div className="mt-2 p-2 rounded-lg bg-teal-50/80 dark:bg-teal-950/40 border border-teal-200/70 dark:border-teal-800/60 text-xs text-[#0E7C86] dark:text-teal-300">
                          <div dir="auto" className="font-semibold whitespace-normal break-words leading-relaxed">
                            <span className="font-bold">Topic:</span> {displayTopic}
                          </div>
                          {isLong && (
                            <button
                              type="button"
                              onClick={() => setExpandedTopics((prev) => ({ ...prev, [topicKey]: !prev[topicKey] }))}
                              className="mt-1 text-[11px] font-bold underline cursor-pointer"
                            >
                              {isExpanded ? 'Show less' : 'Show full topic'}
                            </button>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {isAbs ? (
                    <div className="text-right shrink-0">
                      <div className="text-sm font-extrabold text-rose-600 tabular-nums">
                        0.0/{item.maxMarks || 10}
                      </div>
                      <div className="text-[11px] text-rose-500 font-semibold">
                        Registered • Absent
                      </div>
                    </div>
                  ) : item.isPublished && item.obtainedMark != null && (
                    <div className="text-right shrink-0">
                      <div className="text-sm font-extrabold text-[#0E7C86] tabular-nums">
                        {Number(item.obtainedMark).toFixed(1)}/{item.maxMarks || 10}
                        {item.marksPercentage != null ? ` (${Number(item.marksPercentage).toFixed(0)}%)` : ''}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {item.grade && item.grade !== '-' ? `Grade ${item.grade}` : 'Evaluated'}
                        {item.pointsEarned > 0 ? ` • ${Number(item.pointsEarned).toFixed(1)} pts` : ''}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                  <span>
                    <strong>Division:</strong> {item.division || 'All'}
                  </span>
                  <span>
                    <strong>Format:</strong> {item.format || 'Individual'}
                  </span>
                  {item.fieldName && (
                    <span>
                      <strong>Skill:</strong> {item.fieldName}
                    </span>
                  )}
                </div>

                {/* 3 Attendance Boxes (1st, 2nd, 3rd) + Total */}
                {(() => {
                  const sessMap = item.summitSessionStatus || {};
                  const isPresentSess = (st) => {
                    const s = String(st || '').toLowerCase();
                    return s === 'present' || s === 'late' || s === 'excused' || s === 'attended';
                  };
                  const sessList = [
                    { key: 'START', label: '1st' },
                    { key: 'MID', label: '2nd' },
                    { key: 'END', label: '3rd' }
                  ];
                  const presentCount =
                    typeof item.summitAttPresent === 'number'
                      ? item.summitAttPresent
                      : sessList.filter((s) => isPresentSess(sessMap[s.key])).length;
                  const totalDisplay =
                    item.summitAttPctDisplay ||
                    (presentCount > 0 ? `${Math.round((presentCount / 3) * 100)}%` : '-');
                  return (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-slate-500 dark:text-slate-400">
                          {tr('Summit attendance', 'സമ്മിറ്റ് ഹാജർ')}
                        </span>
                        <span className="font-bold text-[#0F2A4A] dark:text-white tabular-nums">
                          {tr('Total', 'ആകെ')}: {presentCount}/3 ({totalDisplay})
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-[11px]">
                        {sessList.map((ses) => {
                          const st = sessMap[ses.key];
                          const isMarked = Boolean(st);
                          const isPres = isMarked && isPresentSess(st);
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
                    </div>
                  );
                })()}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-white/[0.06]">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#0E7C86]" />
                    {[
                      item.summitDate || prog.date,
                      item.resolvedTime || (prog.time && !/^nill$/i.test(String(prog.time).trim()) ? prog.time : '')
                    ]
                      .filter(Boolean)
                      .join(' • ') || 'Scheduled'}
                  </span>
                  {(item.resolvedVenue || prog.location || prog.stage || prog.venue) && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#0E7C86]" />
                      {item.resolvedVenue || prog.location || prog.stage || prog.venue}
                    </span>
                  )}
                  {(item.entry?.driveFile?.viewUrl || item.entry?.driveSubmission?.viewUrl || prog.driveUrl || prog.link) && (
                    <a
                      href={item.entry?.driveFile?.viewUrl || item.entry?.driveSubmission?.viewUrl || prog.driveUrl || prog.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#0E7C86] dark:text-teal-300 hover:underline ml-auto"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open in Drive</span>
                    </a>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );

  if (embedded) return content;

  return (
    <div className="space-y-6 pb-8 select-none">
      <Hero
        variant="inner"
        hasOverlap={false}
        title={tr('Summit History', 'സമ്മിറ്റ് ചരിത്രം')}
        subtitle={tr('Past & attended competitions across all summits', 'മുൻ സമ്മിറ്റുകളിലെ പങ്കാളിത്തവും ഫലങ്ങളും')}
        onBack={onBack}
      />
      <div className="px-4 sm:px-6">{content}</div>
    </div>
  );
};

export default SummitHistoryScreen;


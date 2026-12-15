import React, { useState, useEffect, useMemo } from 'react';
import { Trophy } from 'lucide-react';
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
import { CountUp, triggerPrizeConfetti } from '@/utils/motion';
import { useLanguage } from '../../../context/LanguageContext';
import { CertificatesScreen } from './CertificatesScreen';

export const MyPrizesScreen = ({
  student,
  cl,
  team,
  myUnionWins = [],
  myProgramsList = [],
  certificates = [],
  activeSegment,
  onSegmentChange,
  initialSegment = 'prizes',
  onBack,
  onNavigate
}) => {
  const { tr } = useLanguage();
  const [localSegment, setLocalSegment] = useState(initialSegment);
  const segment = activeSegment || localSegment;
  const setSegment = onSegmentChange || setLocalSegment;
  const [selectedPrize, setSelectedPrize] = useState(null);

  const allPrizes = useMemo(() => {
    const list = [];

    (myUnionWins || []).forEach((w, idx) => {
      list.push({
        id: `wing_${w.program?.id || idx}_${w.place}`,
        title: w.program?.title || 'Competition',
        wingName: w.wing?.name || w.wing?.shortName || 'Sub committee',
        place: w.place,
        rank: w.place === '1st' ? 1 : w.place === '2nd' ? 2 : 3,
        points: w.points || (w.place === '1st' ? 10 : w.place === '2nd' ? 7 : 5),
        date: w.program?.date || '',
        remarks: w.remarks || ''
      });
    });

    (myProgramsList || []).forEach((p, idx) => {
      if (p.position && p.position !== '-' && p.position !== 'None') {
        const placeStr = String(p.position).toLowerCase();
        let normalizedPlace = '3rd';
        let rank = 3;
        let pts = 5;
        if (placeStr.includes('first') || placeStr === '1' || placeStr.includes('1st')) {
          normalizedPlace = '1st';
          rank = 1;
          pts = 10;
        } else if (placeStr.includes('second') || placeStr === '2' || placeStr.includes('2nd')) {
          normalizedPlace = '2nd';
          rank = 2;
          pts = 7;
        }

        list.push({
          id: `summit_${p.program?.id || idx}`,
          title: p.program?.title || p.program?.name || 'Summit Event',
          wingName: 'Fine Arts Summit',
          place: normalizedPlace,
          rank,
          points: pts,
          date: p.program?.date || ''
        });
      }
    });

    return list;
  }, [myUnionWins, myProgramsList]);

  const firstCount = allPrizes.filter((p) => p.place === '1st').length;
  const secondCount = allPrizes.filter((p) => p.place === '2nd').length;
  const thirdCount = allPrizes.filter((p) => p.place === '3rd').length;
  const totalPoints = allPrizes.reduce((sum, p) => sum + (p.points || 0), 0);

  useEffect(() => {
    if (allPrizes.length > 0 && student?.id) {
      try {
        const key = `musf_prizes_burst_${student.id}`;
        if (!sessionStorage.getItem(key)) {
          triggerPrizeConfetti();
          sessionStorage.setItem(key, 'true');
        }
      } catch {}
    }
  }, [allPrizes.length, student?.id]);

  const handlePrizeClick = (item) => {
    setSelectedPrize(item);
    triggerPrizeConfetti();
  };

  return (
    <div className="space-y-6 pb-8 select-none">
      <Hero
        variant="inner"
        hasOverlap={false}
        title={segment === 'certificates' ? tr('Certificates', 'സർട്ടിഫിക്കറ്റുകൾ') : tr('My Prizes & Honors', 'സമ്മാനങ്ങൾ')}
        subtitle={
          segment === 'certificates'
            ? tr('Official merit and participation certificates', 'ഔദ്യോഗിക സർട്ടിഫിക്കറ്റുകൾ')
            : tr('Competition honors and points across sub committees', 'മത്സര വിജയങ്ങളും പോയിന്റുകളും')
        }
        onBack={onBack}
      />

      <div className="px-4 sm:px-6 space-y-5">
        <SegmentedControl
          layoutIdPrefix="prizesHubSeg"
          value={segment}
          onChange={setSegment}
          options={[
            { id: 'prizes', label: tr('Prizes', 'സമ്മാനങ്ങൾ'), count: allPrizes.length },
            { id: 'certificates', label: tr('Certificates', 'സർട്ടിഫിക്കറ്റുകൾ'), count: certificates.length }
          ]}
        />

        {segment === 'certificates' ? (
          <CertificatesScreen
            embedded
            student={student}
            certificates={certificates}
            cl={cl}
            team={team}
          />
        ) : (
          <div className="space-y-5">
            {/* Clean Summary Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Card>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {tr('Honors score', 'ആകെ പോയിന്റ്')}
                </span>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-2xl font-semibold text-[#0E7C86] dark:text-teal-300 tabular-nums">
                    <CountUp value={totalPoints} />
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">pts</span>
                </div>
              </Card>

              <Card className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">1st place</span>
                  <div className="text-xl font-medium text-[#0F2A4A] dark:text-slate-100 tabular-nums mt-0.5">
                    {firstCount}
                  </div>
                </div>
                <MedalIcon rank={1} />
              </Card>

              <Card className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">2nd place</span>
                  <div className="text-xl font-medium text-[#0F2A4A] dark:text-slate-100 tabular-nums mt-0.5">
                    {secondCount}
                  </div>
                </div>
                <MedalIcon rank={2} />
              </Card>

              <Card className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">3rd place</span>
                  <div className="text-xl font-medium text-[#0F2A4A] dark:text-slate-100 tabular-nums mt-0.5">
                    {thirdCount}
                  </div>
                </div>
                <MedalIcon rank={3} />
              </Card>
            </div>

            <div className="space-y-2.5">
              <SectionHeader
                title={tr('Victory roll', 'വിജയങ്ങൾ')}
                count={allPrizes.length}
              />

              {allPrizes.length === 0 ? (
                <EmptyState
                  icon={Trophy}
                  title={tr('No competition prizes recorded yet', 'ഇതുവരെ പുരസ്കാരങ്ങൾ ഒന്നും ഇല്ല')}
                  actionLabel={onNavigate ? tr('Explore programs', 'പരിപാടികൾ') : ''}
                  onAction={onNavigate ? () => onNavigate('programs') : undefined}
                />
              ) : (
                <Card noPadding divided>
                  {allPrizes.map((prize, idx) => (
                    <ListRow
                      key={prize.id}
                      leading={<MedalIcon rank={prize.rank} />}
                      title={prize.title}
                      subtitle={[prize.wingName, prize.date].filter(Boolean).join(' • ')}
                      tags={[
                        <Tag key="pl" variant={prize.rank === 1 ? 'warning' : 'grey'}>
                          {prize.place} place
                        </Tag>
                      ]}
                      trailingText={`+${prize.points} pts`}
                      index={idx}
                      onClick={() => handlePrizeClick(prize)}
                    />
                  ))}
                </Card>
              )}
            </div>
          </div>
        )}
      </div>

      <Sheet
        isOpen={Boolean(selectedPrize)}
        onClose={() => setSelectedPrize(null)}
        title={selectedPrize?.title || ''}
        subtitle={selectedPrize?.wingName || ''}
        footer={
          <button
            type="button"
            onClick={() => setSelectedPrize(null)}
            className="w-full py-2.5 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-[13px] font-medium cursor-pointer"
          >
            {tr('Close', 'അടയ്ക്കുക')}
          </button>
        }
      >
        {selectedPrize && (
          <Card noPadding divided>
            <ListRow
              title={tr('Position', 'സ്ഥാനം')}
              trailingText={`${selectedPrize.place} place`}
              showChevron={false}
            />
            <ListRow
              title={tr('House points', 'പോയിന്റ്')}
              trailingText={`+${selectedPrize.points} pts`}
              showChevron={false}
            />
            {selectedPrize.date && (
              <ListRow
                title={tr('Date', 'തീയതി')}
                trailingText={selectedPrize.date}
                showChevron={false}
              />
            )}
            {selectedPrize.remarks && (
              <ListRow
                title={tr('Remarks', 'കുറിപ്പ്')}
                trailingText={selectedPrize.remarks}
                showChevron={false}
              />
            )}
          </Card>
        )}
      </Sheet>
    </div>
  );
};

export default MyPrizesScreen;

import React, { useState, useMemo } from 'react';
import { Folder, Users, Calendar, Phone } from 'lucide-react';
import {
  Hero,
  Card,
  ListRow,
  Tag,
  IconTile,
  SectionHeader,
  SegmentedControl,
  EmptyState
} from '@/components/ui';
import { useLanguage } from '../../../context/LanguageContext';
import { formatWingDisplayName } from '@/utils/format';
import { UnionLeadersScreen } from './UnionLeadersScreen';
import { WingDocumentsSection } from '../../wing/WingDocumentsSection';

export const WingsListScreen = ({
  wings = [],
  wingPrograms = [],
  unionOfficials = [],
  students = [],
  student = null,
  wingJoinRequests = [],
  onRequestJoinWing,
  activeSegment,
  onSegmentChange,
  initialSegment = 'wings',
  initialWingId = null,
  onBack,
  onNavigate
}) => {
  const { tr } = useLanguage();
  const [localSegment, setLocalSegment] = useState(initialSegment);
  const [selectedWingId, setSelectedWingId] = useState(initialWingId);
  const [justRequestedId, setJustRequestedId] = useState(null);
  const segment = activeSegment || localSegment;
  const setSegment = onSegmentChange || setLocalSegment;
  const selectedWing = useMemo(
    () => (selectedWingId ? (wings || []).find((w) => w.id === selectedWingId) || null : null),
    [selectedWingId, wings]
  );

  const segmentOptions = useMemo(
    () => [
      { id: 'wings', label: tr('Sub committees', 'സബ് കമ്മിറ്റികൾ'), count: wings.length },
      { id: 'leaders', label: tr('Leaders', 'ഭാരവാഹികൾ'), count: unionOfficials.length }
    ],
    [tr, wings.length, unionOfficials.length]
  );

  // Wing Detail View
  if (selectedWing) {
    const wingProgs = (wingPrograms || []).filter(
      (p) => p.wingId === selectedWing.id && p.type !== 'meeting'
    );
    const wingConveners = (unionOfficials || []).filter(
      (o) =>
        o.assignedWingId === selectedWing.id ||
        (Array.isArray(o.assignedWingIds) && o.assignedWingIds.includes(selectedWing.id))
    );
    const isMember = Boolean(
      student?.id &&
        Array.isArray(selectedWing.memberIds) &&
        selectedWing.memberIds.includes(student.id)
    );
    const isPendingJoin =
      justRequestedId === selectedWing.id ||
      (wingJoinRequests || []).some(
        (r) =>
          r.wingId === selectedWing.id &&
          r.studentId === student?.id &&
          r.status === 'pending'
      );

    return (
      <div className="space-y-6 pb-8 select-none">
        <Hero
          variant="inner"
          hasOverlap={false}
          title={formatWingDisplayName(selectedWing.name)}
          subtitle={`${formatWingDisplayName(selectedWing.shortName || 'Sub committee')} • Autonomous student sub committee`}
          onBack={() => setSelectedWingId(null)}
        />

        <div className="px-4 sm:px-6 space-y-6">
          <Card className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {tr('About this sub committee', 'സബ് കമ്മിറ്റിയെ കുറിച്ച്')}
              </h3>
              {isMember ? (
                <Tag variant="teal">{tr('Member', 'അംഗം')}</Tag>
              ) : null}
            </div>
            <p className="text-[13px] sm:text-sm text-[#0F2A4A] dark:text-slate-200 leading-relaxed">
              {selectedWing.description ||
                'Promoting leadership, creativity, and student excellence across the campus.'}
            </p>
          </Card>

          {wingConveners.length > 0 && (
            <div className="space-y-2.5">
              <SectionHeader
                title={tr('Sub committee conveners', 'സബ് കമ്മിറ്റി കൺവീനർമാർ')}
                count={wingConveners.length}
              />
              <Card noPadding divided>
                {wingConveners.map((conv, idx) => (
                  <ListRow
                    key={conv.id || idx}
                    avatarName={conv.name}
                    avatarPhoto={conv.photoUrl || conv.photo}
                    title={conv.name}
                    subtitle={conv.designation || 'Sub committee convener'}
                    trailingText={conv.phone || ''}
                    showChevron={false}
                    action={
                      conv.phone ? (
                        <a
                          href={`tel:${String(conv.phone).replace(/[^0-9+]/g, '')}`}
                          className="w-8 h-8 rounded-[8px] bg-[#E6F4F5] dark:bg-[#0E7C86]/20 text-[#0E7C86] dark:text-teal-300 flex items-center justify-center shrink-0"
                          title="Call convener"
                        >
                          <Phone className="w-4 h-4" />
                        </a>
                      ) : null
                    }
                    index={idx}
                  />
                ))}
              </Card>
            </div>
          )}

          <div className="space-y-2.5">
            <SectionHeader
              title={tr('Activities & programs', 'പരിപാടികൾ')}
              count={wingProgs.length}
              actionLabel={onNavigate ? tr('All programs', 'എല്ലാം') : undefined}
              onAction={onNavigate ? () => onNavigate('programs') : undefined}
            />

            {wingProgs.length === 0 ? (
              <EmptyState
                icon={Calendar}
                title={tr('No events scheduled for this sub committee yet', 'ഈ സബ് കമ്മിറ്റിയിൽ പരിപാടികൾ ഒന്നും ഇല്ല')}
              />
            ) : (
              <Card noPadding divided>
                {wingProgs.map((prog, idx) => (
                  <ListRow
                    key={prog.id || idx}
                    icon={Calendar}
                    iconTone="teal"
                    title={prog.title}
                    subtitle={[prog.date, prog.venue].filter(Boolean).join(' • ') || prog.description}
                    tags={[
                      <Tag key="type" variant={prog.type === 'competition' ? 'warning' : 'grey'}>
                        {prog.type === 'competition' ? tr('Contest', 'മത്സരം') : tr('Activity', 'പ്രവർത്തനം')}
                      </Tag>
                    ]}
                    showChevron={false}
                    index={idx}
                  />
                ))}
              </Card>
            )}
          </div>

          <WingDocumentsSection
            wings={[selectedWing]}
            selectedWingId={selectedWing.id}
            canManage={false}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8 select-none">
      <Hero
        variant="inner"
        hasOverlap={false}
        title={segment === 'leaders' ? tr('Union leaders', 'യൂണിയൻ ഭാരവാഹികൾ') : tr('Sub committees', 'സബ് കമ്മിറ്റികൾ')}
        subtitle={
          segment === 'leaders'
            ? tr('Executive council and sub committee coordinators', 'യൂണിയൻ ഭാരവാഹികളും സബ് കമ്മിറ്റി കൺവീനർമാരും')
            : tr('Autonomous co-curricular student sub committees', 'സ്വതന്ത്ര വിദ്യാർത്ഥി സബ് കമ്മിറ്റികൾ')
        }
        onBack={onBack}
      />

      <div className="px-4 sm:px-6 space-y-5">
        <SegmentedControl
          layoutIdPrefix="wingsHubSeg"
          options={segmentOptions}
          value={segment}
          onChange={setSegment}
        />

        {segment === 'leaders' ? (
          <UnionLeadersScreen
            embedded
            unionOfficials={unionOfficials}
            wings={wings}
            students={students}
          />
        ) : wings.length === 0 ? (
          <EmptyState
            icon={Users}
            title={tr('No sub committees added yet', 'സബ് കമ്മിറ്റികൾ ഒന്നും ചേർത്തിട്ടില്ല')}
          />
        ) : (
          <Card noPadding divided>
            {wings.map((w, idx) => {
              const progCount = (wingPrograms || []).filter(
                (p) => p.wingId === w.id && p.type !== 'meeting'
              ).length;
              const convCount = (unionOfficials || []).filter(
                (o) => o.assignedWingId === w.id
              ).length;
              const docsCount = Array.isArray(w.documents) ? w.documents.length : 0;

              return (
                <ListRow
                  key={w.id || idx}
                  leading={
                    <IconTile
                      icon={Folder}
                      tone={w.id === 'sports' ? 'amber' : 'teal'}
                    />
                  }
                  title={w.name}
                  subtitle={w.description || `${progCount} activities • ${convCount} conveners`}
                  tags={[
                    <Tag key="p" variant="grey">
                      {progCount} {tr('events', 'ഇവന്റ്സ്')}
                    </Tag>,
                    docsCount > 0 ? (
                      <Tag key="d" variant="teal">
                        {docsCount} {tr('files', 'രേഖകൾ')}
                      </Tag>
                    ) : null,
                    convCount > 0 ? (
                      <Tag key="c" variant="teal">
                        {convCount} {tr('leaders', 'നേതാക്കൾ')}
                      </Tag>
                    ) : null
                  ].filter(Boolean)}
                  index={idx}
                  onClick={() => setSelectedWingId(w.id)}
                />
              );
            })}
          </Card>
        )}
      </div>
    </div>
  );
};

export default WingsListScreen;

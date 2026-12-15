import React, { useState, useMemo } from 'react';
import { Users, Phone, MessageCircle } from 'lucide-react';
import {
  Hero,
  Card,
  ListRow,
  Tag,
  SectionHeader,
  SegmentedControl,
  Sheet,
  EmptyState
} from '@/components/ui';
import { toTitleCase } from '@/utils/format';
import { useApp } from '../../../context/AppContext';
import { useLanguage } from '../../../context/LanguageContext';

export const UnionLeadersScreen = ({
  unionOfficials = [],
  wings = [],
  students = [],
  embedded = false,
  onBack
}) => {
  const { tr } = useLanguage();
  const { settings = {} } = useApp();
  const [activeTab, setActiveTab] = useState('executives');
  const [selectedLeader, setSelectedLeader] = useState(null);

  const wingsMap = useMemo(
    () => Object.fromEntries((wings || []).map((w) => [w.id, w])),
    [wings]
  );

  const executives = useMemo(() => {
    const filtered = (unionOfficials || []).filter(
      (o) =>
        o.category === 'executive' ||
        o.role === 'executive' ||
        o.role === 'director' ||
        (Array.isArray(o.roles) && (o.roles.includes('executive') || o.roles.includes('director'))) ||
        o.assignedWingId === 'all' ||
        !o.assignedWingId
    );
    const orderIds = Array.isArray(settings?.unionLeadersOrder) ? settings.unionLeadersOrder : [];
    if (orderIds.length === 0) return filtered;
    const rankMap = new Map(orderIds.map((id, i) => [id, i]));
    return [...filtered].sort((a, b) => {
      const ra = rankMap.has(a.id) ? rankMap.get(a.id) : 9999;
      const rb = rankMap.has(b.id) ? rankMap.get(b.id) : 9999;
      return ra - rb;
    });
  }, [unionOfficials, settings?.unionLeadersOrder]);

  const conveners = useMemo(
    () => (unionOfficials || []).filter((o) => !executives.some((e) => e.id === o.id)),
    [unionOfficials, executives]
  );

  const displayedList = activeTab === 'executives' ? executives : conveners;

  const leaderStudentObj = selectedLeader
    ? (students || []).find(
        (s) => s.id === selectedLeader.studentId || s.cicNo === selectedLeader.cicNo
      )
    : null;
  const rawSelectedPhone =
    selectedLeader?.phone || selectedLeader?.contact || leaderStudentObj?.phone || '';
  const cleanSelectedPhone = String(rawSelectedPhone).replace(/[^0-9+]/g, '');

  const content = (
    <div className="space-y-5">
      <SegmentedControl
        layoutIdPrefix="leadersRoleSeg"
        value={activeTab}
        onChange={setActiveTab}
        options={[
          { id: 'executives', label: tr('Executive Council', 'എക്സിക്യൂട്ടീവ്'), count: executives.length },
          { id: 'conveners', label: tr('Sub committee conveners', 'കൺവീനർമാർ'), count: conveners.length }
        ]}
      />

      <SectionHeader
        title={
          activeTab === 'executives'
            ? tr('Central executive council', 'കേന്ദ്ര എക്സിക്യൂട്ടീവ് കൗൺസിൽ')
            : tr('Sub committee conveners & joint conveners', 'സബ് കമ്മിറ്റി കൺവീനർമാർ')
        }
        count={displayedList.length}
      />

      {displayedList.length === 0 ? (
        <EmptyState
          icon={Users}
          title={tr('No leaders listed in this group', 'ഭാരവാഹികളെ ചേർത്തിട്ടില്ല')}
        />
      ) : (
        <Card noPadding divided>
          {displayedList.map((leader, idx) => {
            const wing = wingsMap[leader.assignedWingId];
            const cleanPhone = String(leader.contact || leader.phone || '').replace(/[^0-9+]/g, '');
            const sObj = (students || []).find(
              (s) => s.id === leader.studentId || s.cicNo === leader.cicNo
            );
            const photo = leader?.photoUrl || leader?.photo || sObj?.photoUrl || sObj?.photo || '';

            return (
              <ListRow
                key={leader.id || idx}
                avatarName={leader.name}
                avatarPhoto={photo}
                title={toTitleCase(leader.name)}
                subtitle={leader.designation || 'Union Official'}
                tags={
                  wing ? [<Tag key="w" variant="grey">{wing.shortName || wing.name}</Tag>] : []
                }
                showChevron={false}
                action={
                  cleanPhone ? (
                    <div
                      className="flex items-center gap-1.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <a
                        href={`tel:${cleanPhone}`}
                        className="w-8 h-8 rounded-[8px] bg-slate-100 dark:bg-white/[0.06] text-[#0E7C86] dark:text-teal-300 flex items-center justify-center"
                        title="Call Leader"
                      >
                        <Phone className="w-4 h-4" />
                      </a>
                      <a
                        href={`https://wa.me/${cleanPhone.replace('+', '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-8 h-8 rounded-[8px] bg-[#E8F6EE] dark:bg-emerald-500/15 text-[#16A34A] dark:text-emerald-300 flex items-center justify-center"
                        title="WhatsApp"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </a>
                    </div>
                  ) : null
                }
                index={idx}
                onClick={() => setSelectedLeader(leader)}
              />
            );
          })}
        </Card>
      )}

      <Sheet
        isOpen={Boolean(selectedLeader)}
        onClose={() => setSelectedLeader(null)}
        title={selectedLeader ? toTitleCase(selectedLeader.name) : ''}
        subtitle={selectedLeader?.designation || 'Union Official'}
        footer={
          cleanSelectedPhone ? (
            <div className="flex gap-2">
              <a
                href={`tel:${cleanSelectedPhone}`}
                className="flex-1 py-2.5 rounded-[10px] border border-[#E2E8F0] dark:border-white/[0.1] text-[#0F2A4A] dark:text-slate-100 text-[13px] font-medium flex items-center justify-center gap-1.5"
              >
                <Phone className="w-4 h-4 text-[#0E7C86]" />
                <span>{tr('Call', 'വിളിക്കുക')}</span>
              </a>
              <a
                href={`https://wa.me/${cleanSelectedPhone.replace('+', '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2.5 rounded-[10px] bg-[#0E7C86] text-white text-[13px] font-medium flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp</span>
              </a>
            </div>
          ) : null
        }
      >
        {selectedLeader && (
          <Card noPadding divided>
            <ListRow
              title={tr('Designation', 'പദവി')}
              trailingText={selectedLeader.designation || 'Union Official'}
              showChevron={false}
            />
            {wingsMap[selectedLeader.assignedWingId] && (
              <ListRow
                title={tr('Sub committee', 'സബ് കമ്മിറ്റി')}
                trailingText={wingsMap[selectedLeader.assignedWingId].name}
                showChevron={false}
              />
            )}
            {(selectedLeader.cicNo || leaderStudentObj?.cicNo) && (
              <ListRow
                title="CIC"
                trailingText={selectedLeader.cicNo || leaderStudentObj?.cicNo}
                showChevron={false}
              />
            )}
          </Card>
        )}
      </Sheet>
    </div>
  );

  if (embedded) return content;

  return (
    <div className="space-y-6 pb-8 select-none">
      <Hero
        variant="inner"
        hasOverlap={false}
        title={tr('Union leaders', 'യൂണിയൻ ഭാരവാഹികൾ')}
        subtitle={tr('Executive council and sub committee conveners', 'യൂണിയൻ ഭരണസമിതിയും സബ് കമ്മിറ്റി കൺവീനർമാരും')}
        onBack={onBack}
      />
      <div className="px-4 sm:px-6">{content}</div>
    </div>
  );
};

export default UnionLeadersScreen;

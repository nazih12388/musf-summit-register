import React, { useState, useMemo } from 'react';
import { Bell, Megaphone } from 'lucide-react';
import {
  Hero,
  Card,
  ListRow,
  Tag,
  Sheet,
  EmptyState,
  SectionHeader
} from '@/components/ui';
import { useLanguage } from '../../../context/LanguageContext';

export const NoticesScreen = ({
  notices = [],
  notifications = [],
  wings = [],
  currentUser,
  onBack,
  markNotificationRead
}) => {
  const { tr } = useLanguage();
  const [selectedWingFilter, setSelectedWingFilter] = useState('all');
  const [activeNotice, setActiveNotice] = useState(null);

  const combinedFeed = useMemo(() => {
    const list = [];

    (notices || []).forEach((n) => {
      if (!n || n.id?.startsWith('notice_0') || n.id?.startsWith('notice_demo')) return;
      const wing = n.wingId ? (wings || []).find((w) => w.id === n.wingId) : null;
      list.push({
        id: `notice_${n.id}`,
        type: 'notice',
        title: n.title,
        message: n.message || n.content || '',
        wingId: n.wingId || 'general',
        wingName: wing?.shortName || wing?.name || 'Union Council',
        timestamp: n.publishTime || n.date || n.createdAt || '',
        read: true,
        rawItem: n
      });
    });

    (notifications || []).forEach((n) => {
      const isTargeted =
        !n.userId ||
        n.userId === 'all' ||
        n.userId === currentUser?.id ||
        n.userId === currentUser?.studentId ||
        n.userId === currentUser?.username ||
        (n.userId === 'students' && currentUser?.role === 'student');

      if (!isTargeted) return;
      const wing = n.metadata?.wingId ? (wings || []).find((w) => w.id === n.metadata.wingId) : null;
      const readBy = Array.isArray(n.readBy) ? n.readBy : [];
      const hasRead =
        n.read ||
        readBy.includes(currentUser?.id) ||
        readBy.includes(currentUser?.studentId) ||
        readBy.includes(currentUser?.username);

      list.push({
        id: `notif_${n.id}`,
        type: 'notification',
        title: n.title,
        message: n.message || '',
        wingId: n.metadata?.wingId || 'general',
        wingName: wing?.shortName || wing?.name || 'Direct Notice',
        timestamp: n.timestamp || n.createdAt || '',
        read: Boolean(hasRead),
        rawItem: n
      });
    });

    list.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));

    if (selectedWingFilter === 'all') return list;
    return list.filter((item) => item.wingId === selectedWingFilter);
  }, [notices, notifications, wings, currentUser, selectedWingFilter]);

  const handleOpenNotice = (item) => {
    setActiveNotice(item);
    if (item.type === 'notification' && !item.read && typeof markNotificationRead === 'function') {
      markNotificationRead(item.rawItem?.id);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return 'Recent';
    try {
      const d = new Date(dateStr);
      if (Number.isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="space-y-6 pb-8 select-none">
      <Hero
        variant="inner"
        hasOverlap={false}
        title={tr('Notices & Alerts', 'അറിയിപ്പുകൾ')}
        subtitle={tr('Official circulars and wing notifications', 'ഔദ്യോഗിക അറിയിപ്പുകളും സർക്കുലറുകളും')}
        onBack={onBack}
      />

      <div className="px-4 sm:px-6 space-y-5">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedWingFilter('all')}
            className={`px-3.5 py-1.5 rounded-[10px] text-[13px] font-medium shrink-0 transition cursor-pointer ${
              selectedWingFilter === 'all'
                ? 'bg-[#0E7C86] text-white'
                : 'bg-white dark:bg-[#111B2B] text-slate-600 dark:text-slate-300 border border-[#E2E8F0] dark:border-white/[0.08]'
            }`}
          >
            {tr('All', 'എല്ലാം')}
          </button>

          {(wings || []).map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => setSelectedWingFilter(w.id)}
              className={`px-3.5 py-1.5 rounded-[10px] text-[13px] font-medium shrink-0 transition cursor-pointer ${
                selectedWingFilter === w.id
                  ? 'bg-[#0E7C86] text-white'
                  : 'bg-white dark:bg-[#111B2B] text-slate-600 dark:text-slate-300 border border-[#E2E8F0] dark:border-white/[0.08]'
              }`}
            >
              {w.shortName || w.name}
            </button>
          ))}
        </div>

        <div className="space-y-2.5">
          <SectionHeader
            title={tr('Recent dispatches', 'സമീപകാല അറിയിപ്പുകൾ')}
            count={combinedFeed.length}
          />

          {combinedFeed.length === 0 ? (
            <EmptyState
              icon={Megaphone}
              title={tr('No notices or notifications yet', 'അറിയിപ്പുകൾ ഒന്നും ഇല്ല')}
            />
          ) : (
            <Card noPadding divided>
              {combinedFeed.map((item, idx) => (
                <ListRow
                  key={item.id}
                  icon={item.type === 'notice' ? Megaphone : Bell}
                  iconTone={item.type === 'notice' ? 'amber' : 'teal'}
                  title={item.title}
                  subtitle={item.message || formatDate(item.timestamp)}
                  tags={[
                    <Tag key="w" variant="grey">
                      {item.wingName}
                    </Tag>
                  ]}
                  statusBadge={
                    item.type === 'notification' && !item.read ? (
                      <Tag variant="danger" showDot>
                        {tr('New', 'പുതിയത്')}
                      </Tag>
                    ) : null
                  }
                  trailingText={formatDate(item.timestamp)}
                  index={idx}
                  onClick={() => handleOpenNotice(item)}
                />
              ))}
            </Card>
          )}
        </div>
      </div>

      <Sheet
        isOpen={Boolean(activeNotice)}
        onClose={() => setActiveNotice(null)}
        title={activeNotice?.title || ''}
        subtitle={activeNotice ? `${activeNotice.wingName} • ${formatDate(activeNotice.timestamp)}` : ''}
        footer={
          <button
            type="button"
            onClick={() => setActiveNotice(null)}
            className="w-full py-2.5 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-[13px] font-medium cursor-pointer"
          >
            {tr('Close', 'അടയ്ക്കുക')}
          </button>
        }
      >
        {activeNotice && (
          <p className="text-[13px] text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
            {activeNotice.message}
          </p>
        )}
      </Sheet>
    </div>
  );
};

export default NoticesScreen;

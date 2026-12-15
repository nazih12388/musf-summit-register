import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  FileText,
  Plus,
  Printer,
  FileDown,
  Lock,
  Edit2,
  Trash2,
  Calendar,
  MapPin,
  Users,
  Search
} from 'lucide-react';
import {
  Card,
  ListRow,
  Tag,
  SectionHeader,
  Sheet,
  EmptyState
} from '@/components/ui';
import { toTitleCase } from '@/utils/format';
import { printHtmlDocument, downloadWordDocument } from '@/utils/printHelper';
import { useLanguage } from '../../context/LanguageContext';

const escapeHtml = (v) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const formatDateBadge = (dateStr) => {
  const d = dateStr ? new Date(dateStr) : null;
  if (!d || Number.isNaN(d.getTime())) return { day: '—', month: 'Mtg' };
  return {
    day: String(d.getDate()).padStart(2, '0'),
    month: d.toLocaleDateString('en-GB', { month: 'short' })
  };
};

const parseAttendees = (val) => {
  if (Array.isArray(val)) return val.map((x) => String(x).trim()).filter(Boolean);
  return String(val || '')
    .split(/[\n,;]+/)
    .map((x) => x.trim())
    .filter(Boolean);
};

export const matchesMeetingWing = (meetingWingId, targetWingId, wingsMap = {}) => {
  if (!targetWingId || targetWingId === 'all') return true;
  const pWing = String(meetingWingId || '').toLowerCase().trim();
  const selWing = String(targetWingId || '').toLowerCase().trim();
  // Union-wide or unassigned minutes are visible across all wings
  if (!pWing || pWing === 'all' || pWing === 'union' || pWing === 'general' || pWing === 'executive' || pWing === 'union_executive') return true;
  if (pWing === selWing) return true;
  const normP = pWing.replace(/[-_\s]+/g, '');
  const normSel = selWing.replace(/[-_\s]+/g, '');
  if (normP === normSel) return true;
  if ((normP.includes('fineart') || normP.includes('summit')) && (normSel.includes('fineart') || normSel.includes('summit'))) return true;
  if (normP.includes('sport') && normSel.includes('sport')) return true;

  const currentWing = wingsMap[targetWingId] || Object.values(wingsMap).find(w => String(w.id || '').toLowerCase() === selWing);
  const meetingWing = wingsMap[meetingWingId] || Object.values(wingsMap).find(w => String(w.id || '').toLowerCase() === pWing);

  if (currentWing && meetingWing && currentWing.id === meetingWing.id) return true;

  if (currentWing) {
    const wCode = String(currentWing.code || '').toLowerCase().trim();
    const wName = String(currentWing.name || '').toLowerCase().trim();
    const wShort = String(currentWing.shortName || '').toLowerCase().trim();
    if (wCode && (pWing === wCode || normP === wCode.replace(/[-_\s]+/g, ''))) return true;
    if (wShort && normP === wShort.replace(/[-_\s]+/g, '')) return true;
    if (wName && normP === wName.replace(/[-_\s]+/g, '')) return true;
  }

  if (meetingWing) {
    const mCode = String(meetingWing.code || '').toLowerCase().trim();
    const mName = String(meetingWing.name || '').toLowerCase().trim();
    const mShort = String(meetingWing.shortName || '').toLowerCase().trim();
    if (mCode && (selWing === mCode || normSel === mCode.replace(/[-_\s]+/g, ''))) return true;
    if (mShort && normSel === mShort.replace(/[-_\s]+/g, '')) return true;
    if (mName && normSel === mName.replace(/[-_\s]+/g, '')) return true;
  }

  return false;
};

/**
 * Canonical Meeting Minutes component shared across Wing > My wing > Minutes
 * and Admin > Wings > Detail > Minutes.
 * Stores meetings cleanly in `wingPrograms` with `type: 'meeting'`.
 */
export const WingMinutesSection = ({
  wings = [],
  wingPrograms = [],
  executiveMinutes = [],
  students = [],
  unionOfficials = [],
  selectedWingId = 'all',
  canManageMinutes = false,
  isExecutiveMode = false,
  actorName = 'Official',
  createTriggerNonce = 0,
  onAddMinute,
  onUpdateMinute,
  onDeleteMinute,
  onAddProgram,
  onUpdateProgram,
  onDeleteProgram
}) => {
  const { tr } = useLanguage();
  const [search, setSearch] = useState('');
  const [viewingMeeting, setViewingMeeting] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [todayStr] = useState(() => new Date().toISOString().split('T')[0]);
  const [form, setForm] = useState(() => ({
    wingId: isExecutiveMode ? 'executive' : (selectedWingId !== 'all' ? selectedWingId : wings[0]?.id || ''),
    title: '',
    date: todayStr,
    time: '04:00 PM',
    venue: 'Union Hall',
    attendeesText: '',
    agenda: '',
    decisions: '',
    actionItems: '',
    isConfidential: true
  }));

  const wingsMap = useMemo(() => Object.fromEntries((wings || []).map((w) => [w.id, w])), [wings]);

  const openCreateForm = () => {
    setEditingId(null);
    setForm({
      wingId: isExecutiveMode ? 'executive' : (selectedWingId !== 'all' ? selectedWingId : wings[0]?.id || 'fine_arts'),
      title: '',
      date: todayStr,
      time: '04:00 PM',
      venue: 'Union Hall',
      attendeesText: '',
      agenda: '',
      decisions: '',
      actionItems: '',
      isConfidential: true
    });
    setFormOpen(true);
  };

  const lastHandledNonceRef = useRef(createTriggerNonce);
  useEffect(() => {
    if (createTriggerNonce > 0 && createTriggerNonce !== lastHandledNonceRef.current && canManageMinutes) {
      lastHandledNonceRef.current = createTriggerNonce;
      openCreateForm();
    }
  }, [createTriggerNonce, canManageMinutes]);

  const openEditForm = (mtg) => {
    const attendeesArr = parseAttendees(mtg.attendeesText || mtg.attendees);
    setEditingId(mtg.id);
    setForm({
      wingId: mtg.wingId || wings[0]?.id || '',
      title: mtg.title || '',
      date: mtg.date || todayStr,
      time: mtg.time || '04:00 PM',
      venue: mtg.venue || '',
      attendeesText: attendeesArr.join(', '),
      agenda: mtg.agenda || mtg.description || '',
      decisions: mtg.decisions || mtg.report || '',
      actionItems: mtg.actionItems || '',
      isConfidential: mtg.isConfidential !== false
    });
    setViewingMeeting(null);
    setFormOpen(true);
  };

  const wingMembersForForm = useMemo(() => {
    if (isExecutiveMode || form.wingId === 'executive') {
      return (unionOfficials || [])
        .filter((o) => o && (o.role === 'executive' || o.category === 'executive' || o.assignedWingId === 'all'))
        .slice(0, 20);
    }
    const targetWing = wingsMap[form.wingId] || wings[0];
    if (!targetWing) return [];
    const ids = new Set(targetWing.memberIds || []);
    return (students || []).filter((s) => ids.has(s.id)).slice(0, 20);
  }, [isExecutiveMode, unionOfficials, wingsMap, form.wingId, wings, students]);

  const meetingsList = useMemo(() => {
    const q = search.toLowerCase().trim();
    const byId = new Map();
    (wingPrograms || []).filter((p) => p.type === 'meeting').forEach((p) => {
      if (p?.id) byId.set(p.id, { ...p, _source: 'legacy' });
    });
    (executiveMinutes || []).forEach((m) => {
      if (m?.id) byId.set(m.id, { ...m, _source: 'executive_minutes' });
    });
    return Array.from(byId.values())
      .filter((p) => matchesMeetingWing(p.wingId, selectedWingId, wingsMap))
      .filter((p) => {
        if (!q) return true;
        return [p.title, p.venue, p.agenda, p.decisions, p.actionItems, p.description, p.report]
          .filter(Boolean)
          .some((f) => String(f).toLowerCase().includes(q));
      })
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }, [executiveMinutes, wingPrograms, selectedWingId, search, wingsMap]);

  const toggleQuickAttendee = (name) => {
    const clean = toTitleCase(name);
    const list = parseAttendees(form.attendeesText);
    const exists = list.some((x) => x.toLowerCase() === clean.toLowerCase());
    const next = exists
      ? list.filter((x) => x.toLowerCase() !== clean.toLowerCase())
      : [...list, clean];
    setForm((prev) => ({ ...prev, attendeesText: next.join(', ') }));
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const attendees = parseAttendees(form.attendeesText);
    const payload = {
      type: 'meeting',
      wingId: form.wingId || (selectedWingId !== 'all' ? selectedWingId : wings[0]?.id || 'union'),
      title: form.title.trim(),
      date: form.date || todayStr,
      time: form.time.trim() || '04:00 PM',
      venue: form.venue.trim() || 'Union Hall',
      attendees,
      attendeesText: attendees.join(', '),
      agenda: form.agenda.trim(),
      decisions: form.decisions.trim(),
      actionItems: form.actionItems.trim(),
      description: form.agenda.trim(),
      report: form.decisions.trim(),
      isConfidential: Boolean(form.isConfidential),
      status: 'completed',
      isRegistrationOpen: false,
      spotRegistrationOpen: false
    };

    if (editingId) {
      if (onUpdateMinute) {
        onUpdateMinute(editingId, payload, actorName);
      } else {
        onUpdateProgram?.(editingId, payload, actorName);
      }
    } else if (onAddMinute) {
      onAddMinute(payload, actorName);
    } else {
      onAddProgram?.(payload, actorName);
    }
    setFormOpen(false);
    setEditingId(null);
  };

  const buildMinutesHtml = (mtg) => {
    const wing = wingsMap[mtg.wingId];
    const wingName =
      mtg.wingId === 'executive' || mtg.wingId === 'union_executive'
        ? 'Union Executive Council'
        : wing?.name || wing?.shortName || 'Union Executive';
    const attendeesList = parseAttendees(mtg.attendeesText || mtg.attendees);
    return `
      <div style="font-family:'Noto Sans Malayalam','Calibri','Inter',Arial,sans-serif; color:#0F172A; font-size:10.5pt;">
        <div style="text-align:center; border-bottom:2px solid #0E7C86; padding-bottom:10px; margin-bottom:16px;">
          <div style="font-size:14pt; font-weight:bold; color:#0F2A4A;">MAJLIS UNION STUDENTS' FEDERATION (MUSF)</div>
          <div style="font-size:11.5pt; font-weight:bold; color:#0E7C86; margin-top:3px;">${escapeHtml(wingName)} — Official Meeting Minutes</div>
          <div style="font-size:9pt; color:#475569; margin-top:3px;">
            Date: ${escapeHtml(mtg.date || '—')} &bull; Time: ${escapeHtml(mtg.time || '—')} &bull; Venue: ${escapeHtml(mtg.venue || '—')}
          </div>
        </div>
        <div style="font-size:12pt; font-weight:bold; color:#0F2A4A; margin-bottom:10px;">Subject: ${escapeHtml(mtg.title)}</div>
        <div style="margin-bottom:12px;">
          <div style="font-weight:bold; color:#0E7C86; margin-bottom:4px;">Attendees (${attendeesList.length})</div>
          <div style="border:1px solid #CBD5E1; padding:8px 10px; border-radius:4px; background:#F8FAFC;">
            ${escapeHtml(attendeesList.join(', ') || 'Executive & Wing Members')}
          </div>
        </div>
        <div style="margin-bottom:12px;">
          <div style="font-weight:bold; color:#0E7C86; margin-bottom:4px;">Agenda</div>
          <div style="border:1px solid #CBD5E1; padding:8px 10px; white-space:pre-wrap;">${escapeHtml(mtg.agenda || mtg.description || '—')}</div>
        </div>
        <div style="margin-bottom:12px;">
          <div style="font-weight:bold; color:#0E7C86; margin-bottom:4px;">Decisions &amp; Resolutions</div>
          <div style="border:1px solid #CBD5E1; padding:8px 10px; white-space:pre-wrap; background:#F0FDFA;">${escapeHtml(mtg.decisions || mtg.report || '—')}</div>
        </div>
        ${mtg.actionItems ? `
        <div style="margin-bottom:22px;">
          <div style="font-weight:bold; color:#0E7C86; margin-bottom:4px;">Action Items</div>
          <div style="border:1px solid #CBD5E1; padding:8px 10px; white-space:pre-wrap;">${escapeHtml(mtg.actionItems)}</div>
        </div>` : ''}
        <table width="100%" style="margin-top:24px; font-size:9.5pt;">
          <tr>
            <td width="50%" style="text-align:center;">
              <div style="height:24pt; color:#64748B; font-style:italic;">Sd/-</div>
              <div style="border-top:1px solid #94A3B8; padding-top:4px; display:inline-block; min-width:140px; font-weight:bold;">
                ${escapeHtml(mtg.createdBy || actorName)}
              </div>
              <div style="font-size:8.5pt; color:#475569;">Prepared By</div>
            </td>
            <td width="50%" style="text-align:center;">
              <div style="height:24pt; color:#64748B; font-style:italic;">Sd/-</div>
              <div style="border-top:1px solid #94A3B8; padding-top:4px; display:inline-block; min-width:140px; font-weight:bold;">
                Wing Convenor / Secretary
              </div>
              <div style="font-size:8.5pt; color:#475569;">Approved By</div>
            </td>
          </tr>
        </table>
      </div>
    `;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tr('Search minutes, agenda, decisions', 'മിനിറ്റ്സ് തിരയുക...')}
            className="w-full pl-9 pr-4 py-2.5 min-h-[44px] rounded-[12px] bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08] text-[13px]"
          />
        </div>
        {canManageMinutes && (
          <button
            type="button"
            onClick={openCreateForm}
            className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>
              {isExecutiveMode
                ? tr('Add executive minutes', 'എക്സിക്യൂട്ടീവ് മിനിറ്റ്സ് ചേർക്കുക')
                : tr('Record minutes', 'മിനിറ്റ്സ് ചേർക്കുക')}
            </span>
          </button>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <SectionHeader
          title={isExecutiveMode ? tr('Private executive meeting minutes', 'സ്വകാര്യ എക്സിക്യൂട്ടീവ് മിനിറ്റ്സ്') : tr('Meeting minutes', 'മീറ്റിംഗ് മിനിറ്റ്സ്')}
          count={meetingsList.length}
        />
        {isExecutiveMode && (
          <Tag variant="warning" icon={Lock}>
            {tr('Executives & admin only', 'എക്സിക്യൂട്ടീവുകൾക്കും അഡ്മിനും മാത്രം')}
          </Tag>
        )}
      </div>

      {meetingsList.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={isExecutiveMode ? tr('No executive meeting minutes recorded yet', 'എക്സിക്യൂട്ടീവ് മിനിറ്റ്സ് ഒന്നും ചേർത്തിട്ടില്ല') : tr('No meeting minutes recorded yet', 'മീറ്റിംഗ് മിനിറ്റ്സ് ഒന്നും ചേർത്തിട്ടില്ല')}
          description={isExecutiveMode ? tr('Record private Executive Council agendas, decisions and action items.', 'എക്സിക്യൂട്ടീവ് മീറ്റിംഗ് അജണ്ടയും തീരുമാനങ്ങളും ഇവിടെ രേഖപ്പെടുത്തുക.') : tr('Keep track of wing agendas, attendees and resolutions.', 'അജണ്ടയും തീരുമാനങ്ങളും ഇവിടെ രേഖപ്പെടുത്തുക.')}
          actionLabel={canManageMinutes ? (isExecutiveMode ? tr('Add executive minutes', 'എക്സിക്യൂട്ടീവ് മിനിറ്റ്സ് ചേർക്കുക') : tr('Record minutes', 'മിനിറ്റ്സ് ചേർക്കുക')) : ''}
          onAction={canManageMinutes ? openCreateForm : undefined}
        />
      ) : (
        <Card noPadding divided>
          {meetingsList.map((mtg, idx) => {
            const wing = wingsMap[mtg.wingId];
            const scopeLabel =
              mtg.wingId === 'executive' || mtg.wingId === 'union_executive'
                ? 'Executive Council'
                : wing?.shortName || wing?.name;
            const attendees = parseAttendees(mtg.attendeesText || mtg.attendees);
            return (
              <ListRow
                key={mtg.id || idx}
                dateBlock={formatDateBadge(mtg.date)}
                title={mtg.title}
                subtitle={[
                  mtg.time,
                  mtg.venue,
                  scopeLabel,
                  attendees.length > 0 ? `${attendees.length} attendees` : null
                ]
                  .filter(Boolean)
                  .join(' • ')}
                tags={
                  mtg.isConfidential !== false
                    ? [<Tag key="c" variant="grey">Internal</Tag>]
                    : []
                }
                index={idx}
                onClick={() => setViewingMeeting(mtg)}
              />
            );
          })}
        </Card>
      )}

      {/* VIEW MINUTES DETAIL SHEET */}
      <Sheet
        isOpen={Boolean(viewingMeeting)}
        onClose={() => setViewingMeeting(null)}
        title={viewingMeeting?.title || ''}
        subtitle={
          viewingMeeting
            ? [wingsMap[viewingMeeting.wingId]?.shortName, viewingMeeting.date, viewingMeeting.venue]
                .filter(Boolean)
                .join(' • ')
            : ''
        }
        footer={
          viewingMeeting && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  printHtmlDocument({
                    title: `${viewingMeeting.title} — Minutes`,
                    contentHtml: buildMinutesHtml(viewingMeeting)
                  })
                }
                className="flex-1 min-h-[42px] px-3 py-2 rounded-[10px] border border-[#E2E8F0] dark:border-white/[0.1] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4 text-[#0E7C86]" />
                <span>{tr('Print / PDF', 'പ്രിന്റ്')}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadWordDocument({
                    filename: `Minutes_${viewingMeeting.title}_${viewingMeeting.date || 'doc'}`,
                    title: `${viewingMeeting.title} — Meeting Minutes`,
                    contentHtml: buildMinutesHtml(viewingMeeting)
                  })
                }
                className="flex-1 min-h-[42px] px-3 py-2 rounded-[10px] bg-[#0E7C86] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                <span>{tr('Word (.doc)', 'വേർഡ് (.doc)')}</span>
              </button>
              {canManageMinutes && (
                <button
                  type="button"
                  onClick={() => openEditForm(viewingMeeting)}
                  className="min-h-[42px] px-3 py-2 rounded-[10px] border border-[#E2E8F0] dark:border-white/[0.1] text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>{tr('Edit', 'തിരുത്തുക')}</span>
                </button>
              )}
              {canManageMinutes && (onDeleteMinute || onDeleteProgram) && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Delete this meeting minutes record?')) {
                      if (viewingMeeting._source === 'executive_minutes' && onDeleteMinute) {
                        onDeleteMinute(viewingMeeting.id, actorName);
                      } else if (onDeleteMinute && !onDeleteProgram) {
                        onDeleteMinute(viewingMeeting.id, actorName);
                      } else {
                        onDeleteProgram?.(viewingMeeting.id, actorName);
                      }
                      setViewingMeeting(null);
                    }
                  }}
                  className="min-h-[42px] px-3 py-2 rounded-[10px] bg-[#FDECEC] text-[#DC2626] text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )
        }
      >
        {viewingMeeting && (
          <div className="space-y-4 text-[13px]">
            <div className="flex flex-wrap gap-2 text-xs text-slate-600 dark:text-slate-300">
              {viewingMeeting.date && (
                <Tag icon={Calendar}>{`${viewingMeeting.date}${viewingMeeting.time ? ` • ${viewingMeeting.time}` : ''}`}</Tag>
              )}
              {viewingMeeting.venue && <Tag icon={MapPin}>{viewingMeeting.venue}</Tag>}
              {viewingMeeting.isConfidential !== false && <Tag icon={Lock}>Internal / Confidential</Tag>}
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#0E7C86]" />
                <span>{tr('Attendees', 'പങ്കെടുത്തവർ')}</span>
              </div>
              <Card className="p-3">
                <p className="text-[13px] text-[#0F2A4A] dark:text-slate-100 leading-relaxed">
                  {parseAttendees(viewingMeeting.attendeesText || viewingMeeting.attendees).join(', ') || '—'}
                </p>
              </Card>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-500">{tr('Agenda', 'അജണ്ട')}</div>
              <Card className="p-3">
                <p className="text-[13px] text-[#0F2A4A] dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
                  {viewingMeeting.agenda || viewingMeeting.description || '—'}
                </p>
              </Card>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[#0E7C86]">
                {tr('Decisions & Resolutions', 'തീരുമാനങ്ങൾ')}
              </div>
              <Card className="p-3 bg-[#F0FDFA] dark:bg-[#0E7C86]/10 border-[#0E7C86]/20">
                <p className="text-[13px] text-[#0F2A4A] dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
                  {viewingMeeting.decisions || viewingMeeting.report || '—'}
                </p>
              </Card>
            </div>

            {viewingMeeting.actionItems && (
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-slate-500">
                  {tr('Action Items', 'നടപടിക്രമങ്ങൾ')}
                </div>
                <Card className="p-3">
                  <p className="text-[13px] text-[#0F2A4A] dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
                    {viewingMeeting.actionItems}
                  </p>
                </Card>
              </div>
            )}
          </div>
        )}
      </Sheet>

      {/* CREATE / EDIT MINUTES SHEET */}
      <Sheet
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingId(null);
        }}
        title={
          editingId
            ? tr('Edit executive meeting minutes', 'എക്സിക്യൂട്ടീവ് മിനിറ്റ്സ് തിരുത്തുക')
            : isExecutiveMode
              ? tr('Add executive meeting minutes', 'എക്സിക്യൂട്ടീവ് മിനിറ്റ്സ് ചേർക്കുക')
              : tr('Record meeting minutes', 'മിനിറ്റ്സ് രേഖപ്പെടുത്തുക')
        }
      >
        <form onSubmit={handleSave} className="space-y-3 text-[13px]">
          {(isExecutiveMode || wings.length > 0) && (
            <div>
              <label className="text-xs text-slate-500 block mb-1">
                {isExecutiveMode ? tr('Committee / Scope', 'കമ്മിറ്റി') : tr('Sub committee', 'സബ് കമ്മിറ്റി')}
              </label>
              <select
                value={form.wingId}
                onChange={(e) => setForm({ ...form, wingId: e.target.value })}
                className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1] text-[13px]"
              >
                {isExecutiveMode && (
                  <option value="executive">Executive Council (Private)</option>
                )}
                {wings.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} {w.shortName ? `(${w.shortName})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder={tr('Meeting title (e.g. Monthly Review Meeting)', 'മീറ്റിംഗ് തലക്കെട്ട്')}
            className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />

          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="date"
              required
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
            <input
              type="text"
              value={form.time}
              onChange={(e) => setForm({ ...form, time: e.target.value })}
              placeholder="Time (e.g. 04:00 PM)"
              className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
          </div>

          <input
            type="text"
            value={form.venue}
            onChange={(e) => setForm({ ...form, venue: e.target.value })}
            placeholder={tr('Venue (e.g. Union Hall)', 'സ്ഥലം')}
            className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />

          <div className="space-y-1.5">
            <label className="text-xs text-slate-500 block">
              {tr('Attendees (comma separated or tap members below)', 'പങ്കെടുത്തവർ')}
            </label>
            <textarea
              rows={2}
              value={form.attendeesText}
              onChange={(e) => setForm({ ...form, attendeesText: e.target.value })}
              placeholder="Names of attendees..."
              className="w-full px-3.5 py-2 rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
            {wingMembersForForm.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {wingMembersForForm.map((m) => {
                  const selected = parseAttendees(form.attendeesText).some(
                    (x) => x.toLowerCase() === toTitleCase(m.name).toLowerCase()
                  );
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleQuickAttendee(m.name)}
                      className={`px-2.5 py-1 rounded-[8px] text-[11px] font-medium border cursor-pointer ${
                        selected
                          ? 'bg-[#0E7C86] text-white border-[#0E7C86]'
                          : 'bg-slate-50 dark:bg-white/[0.04] border-[#E2E8F0] dark:border-white/[0.1] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {toTitleCase(m.name)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <textarea
            rows={3}
            required
            value={form.agenda}
            onChange={(e) => setForm({ ...form, agenda: e.target.value })}
            placeholder={tr('Meeting agenda & discussion points...', 'അജണ്ടയും ചർച്ചാ വിഷയങ്ങളും...')}
            className="w-full px-3.5 py-2 rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />

          <textarea
            rows={4}
            required
            value={form.decisions}
            onChange={(e) => setForm({ ...form, decisions: e.target.value })}
            placeholder={tr('Key decisions & resolutions...', 'പ്രധാന തീരുമാനങ്ങൾ...')}
            className="w-full px-3.5 py-2 rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />

          <textarea
            rows={3}
            value={form.actionItems}
            onChange={(e) => setForm({ ...form, actionItems: e.target.value })}
            placeholder={tr('Action items & assigned owners (optional)...', 'നടപടിക്രമങ്ങളും ചുമതലയുള്ളവരും...')}
            className="w-full px-3.5 py-2 rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />

          <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={form.isConfidential}
              onChange={(e) => setForm({ ...form, isConfidential: e.target.checked })}
            />
            <span>{tr('Internal only (hide from public student feeds)', 'ആഭ്യന്തര രേഖ (വിദ്യാർത്ഥികൾക്ക് കാണില്ല)')}</span>
          </label>

          <button
            type="submit"
            className="w-full min-h-[44px] py-2.5 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-[13px] font-medium cursor-pointer"
          >
            {editingId ? tr('Update minutes', 'അപ്ഡേറ്റ് ചെയ്യുക') : tr('Save meeting minutes', 'സേവ് ചെയ്യുക')}
          </button>
        </form>
      </Sheet>
    </div>
  );
};

export default WingMinutesSection;

import React, { useState, useMemo } from 'react';
import {
  Award,
  Plus,
  Clock,
  CheckCircle2,
  XCircle,
  Edit2,
  Trash2,
  Image as ImageIcon,
  ExternalLink,
  Calendar,
  Send,
  X
} from 'lucide-react';
import { Hero, Card, Tag, EmptyState, SegmentedControl } from '@/components/ui';
import { DrivePhotoField } from '../../common/DrivePhotoField';
import { resolveDriveImageUrl, getDriveImageFallbackUrl } from '../../../services/driveUploadService';
import { ACTIVITY_CATEGORIES, ACTIVITY_LEVELS } from '../../../utils/insightsCalculations';
import { toSentenceCase } from '../../../utils/format';
import { MyPrizesScreen } from './MyPrizesScreen';
import { useLanguage } from '../../../context/LanguageContext';

const ProofPreviewThumb = ({ url }) => {
  const primary = resolveDriveImageUrl(url);
  const fallback = getDriveImageFallbackUrl(url);
  const [src, setSrc] = useState(primary);
  const [failed, setFailed] = useState(false);

  if (!url) return null;
  const isImageLike = /\.(png|jpe?g|webp|gif)(\?|$)/i.test(url) || /data:image\//i.test(url) || /drive\.google\.com|googleusercontent\.com/i.test(url);

  if (isImageLike && src && !failed) {
    return (
      <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#0B1320] max-h-40 flex items-center justify-center">
        <img
          src={src}
          alt="Activity proof"
          referrerPolicy="no-referrer"
          className="max-h-40 w-full object-contain"
          onError={() => {
            if (fallback && src !== fallback) setSrc(fallback);
            else setFailed(true);
          }}
        />
      </div>
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0E7C86] dark:text-teal-300 hover:underline"
    >
      <ExternalLink className="w-3.5 h-3.5" />
      <span>View proof link</span>
    </a>
  );
};

export const StudentActivityScreen = ({
  student,
  cl,
  team,
  activityRequests = [],
  myUnionWins = [],
  myProgramsList = [],
  certificates = [],
  initialSubTab = 'requests',
  onSubmitRequest,
  onUpdatePendingRequest,
  onDeletePendingRequest,
  onBack,
  onNavigate
}) => {
  const { tr } = useLanguage();
  const [subTab, setSubTab] = useState(initialSubTab); // 'requests' | 'prizes'
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');

  const todayStr = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    title: '',
    category: 'Academic',
    level: 'College',
    date: todayStr,
    details: '',
    proofUrl: ''
  });

  const myRequests = useMemo(() => {
    const sId = student?.id;
    const sCic = student?.cicNo ? String(student.cicNo).trim() : '';
    return (activityRequests || [])
      .filter(
        (r) =>
          (sId && r.studentId === sId) ||
          (sCic && r.studentCicNo && String(r.studentCicNo).trim() === sCic)
      )
      .sort((a, b) =>
        String(b.createdAt || b.date || '').localeCompare(String(a.createdAt || a.date || ''))
      );
  }, [activityRequests, student?.id, student?.cicNo]);

  const approvedReqs = myRequests.filter((r) => r.status === 'approved');
  const pendingReqs = myRequests.filter((r) => r.status === 'pending');

  const computedApprovedPoints = approvedReqs.reduce((sum, r) => sum + (Number(r.points) || 0), 0);
  const totalActivityPoints =
    student?.activityPoints !== undefined && student?.activityPoints !== null
      ? Number(student.activityPoints)
      : computedApprovedPoints;

  const resetForm = () => {
    setEditingId(null);
    setForm({
      title: '',
      category: 'Academic',
      level: 'College',
      date: todayStr,
      details: '',
      proofUrl: ''
    });
  };

  const handleOpenNew = () => {
    resetForm();
    setShowForm(true);
  };

  const handleEditPending = (req) => {
    if (req.status !== 'pending') return;
    setEditingId(req.id);
    setForm({
      title: req.title || '',
      category: req.category || 'Academic',
      level: req.level || 'College',
      date: req.date || todayStr,
      details: req.details || '',
      proofUrl: req.proofUrl || ''
    });
    setShowForm(true);
  };

  const handlePhotoFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 400 * 1024) {
      setFeedback('Photo file is large; please paste a Google Drive link or pick a smaller image (< 400 KB).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, proofUrl: reader.result }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setFeedback('Please enter an activity title.');
      return;
    }
    setSubmitting(true);
    setFeedback('');
    try {
      if (editingId) {
        await onUpdatePendingRequest?.(editingId, form, student?.name || 'Student');
        setFeedback('Pending activity updated.');
      } else {
        await onSubmitRequest?.(
          {
            ...form,
            studentId: student?.id,
            studentName: student?.name,
            studentCicNo: student?.cicNo,
            classId: student?.classId,
            className: cl?.name || student?.className || '',
            teamId: student?.teamId || team?.id || ''
          },
          student?.name || 'Student'
        );
        setFeedback('Activity sent for verification.');
      }
      resetForm();
      setShowForm(false);
    } catch (err) {
      setFeedback(err?.message || 'Could not save activity request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (subTab === 'prizes') {
    return (
      <div className="space-y-4 pb-8">
        <MyPrizesScreen
          student={student}
          cl={cl}
          team={team}
          myUnionWins={myUnionWins}
          myProgramsList={myProgramsList}
          certificates={certificates}
          onBack={() => setSubTab('requests')}
          onNavigate={onNavigate}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-24 select-none">
      <Hero
        variant="inner"
        hasOverlap={false}
        title={tr('Activity', 'പ്രവർത്തനങ്ങൾ')}
        subtitle={tr('Co-curricular activity log & verification points', 'പാഠ്യേതര പ്രവർത്തനങ്ങളും പോയിന്റുകളും')}
        onBack={onBack}
        action={
          <button
            type="button"
            onClick={handleOpenNew}
            className="min-h-[40px] px-3.5 py-2 rounded-[10px] bg-white text-[#0F2A4A] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4 text-[#0E7C86]" />
            <span>{tr('New activity', 'പുതിയത്')}</span>
          </button>
        }
      />

      <div className="px-4 sm:px-6 space-y-5 max-w-3xl mx-auto">
        <SegmentedControl
          layoutIdPrefix="studentActivityTabSeg"
          value={subTab}
          onChange={setSubTab}
          options={[
            { id: 'requests', label: tr('My activities', 'പ്രവർത്തനങ്ങൾ'), count: myRequests.length },
            { id: 'prizes', label: tr('Prizes & awards', 'സമ്മാനങ്ങൾ'), count: myUnionWins.length }
          ]}
        />

        {/* Points Summary Box */}
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#0E7C86] via-[#0B5D66] to-[#0F2A4A] text-white shadow-md space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="text-xs text-teal-100 font-medium block">
                {tr('Activity points', 'ആക്റ്റിവിറ്റി പോയിന്റുകൾ')}
              </span>
              <div className="text-3xl font-bold tabular-nums mt-0.5">
                {totalActivityPoints}
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
              <Award className="w-6 h-6 text-white" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="px-3 py-2 rounded-xl bg-white/10 border border-white/15 flex items-center justify-between text-xs">
              <span className="text-teal-100">Verified</span>
              <span className="font-bold tabular-nums">{approvedReqs.length}</span>
            </div>
            <div className="px-3 py-2 rounded-xl bg-white/10 border border-white/15 flex items-center justify-between text-xs">
              <span className="text-teal-100">Pending</span>
              <span className="font-bold tabular-nums">{pendingReqs.length}</span>
            </div>
          </div>
        </div>

        {feedback && (
          <div className="px-4 py-3 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-[#0E7C86]/30 text-[#0E7C86] dark:text-teal-300 text-xs font-medium flex items-center justify-between gap-2">
            <span>{feedback}</span>
            <button
              type="button"
              onClick={() => setFeedback('')}
              className="p-1 cursor-pointer"
              aria-label="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* New / Edit Pending Activity Form */}
        {showForm && (
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0F2A4A] dark:text-white">
                {editingId ? 'Edit pending activity' : 'New activity'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  resetForm();
                }}
                className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-slate-600 flex items-center justify-center cursor-pointer"
                aria-label="Close form"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. District Arabic Elocution Winner"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0B1320] text-[#0F2A4A] dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0B1320] text-[#0F2A4A] dark:text-white"
                  >
                    {ACTIVITY_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Level
                  </label>
                  <select
                    value={form.level}
                    onChange={(e) => setForm({ ...form, level: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0B1320] text-[#0F2A4A] dark:text-white"
                  >
                    {ACTIVITY_LEVELS.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0B1320] text-[#0F2A4A] dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Details
                </label>
                <textarea
                  rows={3}
                  value={form.details}
                  onChange={(e) => setForm({ ...form, details: e.target.value })}
                  placeholder="Describe your participation, organizer, or achievement..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0B1320] text-[#0F2A4A] dark:text-white"
                />
              </div>

              <div className="space-y-2">
                <DrivePhotoField
                  value={form.proofUrl}
                  onChange={(url) => setForm({ ...form, proofUrl: url })}
                  name={form.title || 'Proof'}
                  label="Proof (Google Drive link or photo)"
                />
                <div className="flex items-center gap-2">
                  <label className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.04] text-slate-700 dark:text-slate-200 font-medium inline-flex items-center gap-1.5 cursor-pointer">
                    <ImageIcon className="w-4 h-4 text-[#0E7C86]" />
                    <span>Upload photo from device</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#0E7C86] hover:bg-[#0B666E] text-white font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                <span>{editingId ? 'Save changes' : 'Send for verification'}</span>
              </button>
            </form>
          </Card>
        )}

        {/* My Activities List */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#0F2A4A] dark:text-white">
              {tr('My activities', 'എന്റെ പ്രവർത്തനങ്ങൾ')}
            </h3>
            {!showForm && (
              <button
                type="button"
                onClick={handleOpenNew}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-[#0E7C86] dark:text-teal-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add activity</span>
              </button>
            )}
          </div>

          {myRequests.length === 0 ? (
            <EmptyState
              icon={Award}
              title="No activities submitted yet"
              description="Submit your co-curricular and external achievements for Union director verification."
              actionLabel="New activity"
              onAction={handleOpenNew}
            />
          ) : (
            <div className="space-y-3">
              {myRequests.map((req) => {
                const isApproved = req.status === 'approved';
                const isRejected = req.status === 'rejected';
                const isPending = req.status === 'pending';

                return (
                  <Card key={req.id} className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 flex-1 space-y-1">
                        <h4 className="font-semibold text-sm text-[#0F2A4A] dark:text-white [overflow-wrap:anywhere]">
                          {req.title}
                        </h4>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <span>{toSentenceCase(req.category)}</span>
                          <span>&middot;</span>
                          <span>{toSentenceCase(req.level)}</span>
                          {req.date && (
                            <>
                              <span>&middot;</span>
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <Calendar className="w-3 h-3" />
                                {req.date}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {isApproved ? (
                        <Tag variant="success">
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            Verified (+{Number(req.points) || 0} points)
                          </span>
                        </Tag>
                      ) : isRejected ? (
                        <Tag variant="danger">
                          <span className="inline-flex items-center gap-1">
                            <XCircle className="w-3 h-3" />
                            Rejected
                          </span>
                        </Tag>
                      ) : (
                        <Tag variant="warning">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            Pending
                          </span>
                        </Tag>
                      )}
                    </div>

                    {req.details && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {req.details}
                      </p>
                    )}

                    {req.proofUrl && <ProofPreviewThumb url={req.proofUrl} />}

                    {isRejected && req.rejectionReason && (
                      <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/40 text-xs text-rose-700 dark:text-rose-300">
                        Reason: {req.rejectionReason}
                      </div>
                    )}

                    {isApproved && req.verifierNote && (
                      <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 text-xs text-emerald-700 dark:text-emerald-300">
                        Note: {req.verifierNote}
                      </div>
                    )}

                    {isPending && (
                      <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100 dark:border-white/[0.06]">
                        <button
                          type="button"
                          onClick={() => handleEditPending(req)}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-200 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeletePendingRequest?.(req.id, student?.name || 'Student')}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800/50 text-rose-600 dark:text-rose-300 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default StudentActivityScreen;

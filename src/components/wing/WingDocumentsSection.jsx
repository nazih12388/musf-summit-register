import React, { useState, useMemo } from 'react';
import {
  FileText,
  ExternalLink,
  Plus,
  Edit2,
  Trash2,
  BookOpen,
  Image as ImageIcon,
  FolderOpen,
  Eye,
  UploadCloud
} from 'lucide-react';
import { Card, Tag, SectionHeader, Sheet, EmptyState } from '@/components/ui';
import { formatWingDisplayName, toSentenceCase } from '@/utils/format';
import {
  WING_FILES_DRIVE_FOLDER_URL,
  uploadFileToDrive,
  resolveDriveDocumentLinks,
  resolveDriveImageUrl,
  getDriveImageFallbackUrl
} from '../../services/driveUploadService';
import { DriveMediaPreview } from '../common/DriveMediaPreview';
import { useLanguage } from '../../context/LanguageContext';

export const WING_DOC_TAGS = [
  'Program documentation',
  'Manual',
  'Photo',
  'Sub committee file'
];

const WingDocPreviewImage = ({ url, alt }) => {
  const primary = resolveDriveImageUrl(url);
  const fallback = getDriveImageFallbackUrl(url);
  const [src, setSrc] = useState(primary);
  const [failed, setFailed] = useState(false);

  if (!src || failed) return null;

  return (
    <div className="rounded-[10px] overflow-hidden bg-slate-900 border border-slate-200 dark:border-slate-800 max-h-56 flex items-center justify-center">
      <img
        src={src}
        alt={alt || 'Wing Photo'}
        referrerPolicy="no-referrer"
        className="max-h-56 w-full object-contain mx-auto"
        onError={() => {
          if (fallback && src !== fallback) {
            setSrc(fallback);
          } else {
            setFailed(true);
          }
        }}
      />
    </div>
  );
};

export const WingDocumentsSection = ({
  wings = [],
  wingPrograms = [],
  selectedWingId = 'all',
  canManage = false,
  actorName = 'Official',
  onUpdateWing,
  compactHeader = false
}) => {
  const { tr } = useLanguage();
  // Ensure `formatWingDisplayName` is used for sub-committee names across Docs & files
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [form, setForm] = useState({
    wingId: '',
    title: '',
    tag: 'Program documentation',
    description: '',
    url: ''
  });

  const visibleWings = useMemo(() => {
    if (selectedWingId === 'all') return wings || [];
    return (wings || []).filter((w) => w.id === selectedWingId);
  }, [wings, selectedWingId]);

  const docsList = useMemo(() => {
    const rows = [];
    const seen = new Set();
    const visibleWingMap = Object.fromEntries(visibleWings.map((w) => [w.id, w]));

    const pushDoc = (doc, w, fallbackTag) => {
      if (!doc) return;
      const rawUrl = doc.url || doc.viewUrl || doc.fileUrl || doc.documentUrl || '';
      const key = doc.id || `${w?.id || 'w'}:${doc.title || ''}:${rawUrl}`;
      if (seen.has(key)) return;
      seen.add(key);
      rows.push({
        ...doc,
        id: doc.id || key,
        url: rawUrl,
        wingId: doc.wingId || w?.id || '',
        wingName: w ? formatWingDisplayName(w.name) : 'Sub committee',
        wingShort: w ? formatWingDisplayName(w.shortName || w.name) : 'Sub committee',
        tag: doc.tag || fallbackTag || 'Program documentation'
      });
    };

    visibleWings.forEach((w) => {
      const merged = [
        ...(Array.isArray(w.documents) ? w.documents : []),
        ...(Array.isArray(w.files) ? w.files : []),
        ...(Array.isArray(w.wingFiles) ? w.wingFiles : [])
      ];
      merged.forEach((doc) => pushDoc(doc, w));
    });

    (wingPrograms || []).forEach((wp) => {
      if (!wp || wp.status === 'cancelled') return;
      const matchedWing = visibleWingMap[wp.wingId];
      if (!matchedWing) return;
      const directUrls = [
        wp.documentationUrl && { url: wp.documentationUrl, title: `${wp.title} — Documentation`, tag: 'Program documentation' },
        wp.fileUrl && { url: wp.fileUrl, title: `${wp.title} — File`, tag: 'Sub committee file' },
        wp.documentUrl && { url: wp.documentUrl, title: `${wp.title} — Document`, tag: 'Program documentation' },
        wp.guideUrl && { url: wp.guideUrl, title: `${wp.title} — Guide`, tag: 'Manual' },
        wp.posterUrl && { url: wp.posterUrl, title: `${wp.title} — Poster`, tag: 'Photo' }
      ].filter(Boolean);

      directUrls.forEach((item, idx) => {
        pushDoc(
          {
            id: `wpdoc_${wp.id}_${idx}`,
            wingId: matchedWing.id,
            title: item.title,
            tag: item.tag,
            description: wp.date ? `Program date: ${wp.date}` : '',
            url: item.url,
            createdAt: wp.createdAt || wp.date || ''
          },
          matchedWing
        );
      });

      if (Array.isArray(wp.attachments)) {
        wp.attachments.forEach((att, idx) => {
          const url = typeof att === 'string' ? att : att?.url || att?.viewUrl;
          if (!url) return;
          pushDoc(
            {
              id: `wpatt_${wp.id}_${idx}`,
              wingId: matchedWing.id,
              title: att?.title || att?.fileName || `${wp.title} attachment`,
              tag: att?.tag || 'Program documentation',
              url,
              createdAt: wp.createdAt || wp.date || ''
            },
            matchedWing
          );
        });
      }
    });

    return rows.sort((a, b) =>
      String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''))
    );
  }, [visibleWings, wingPrograms]);

  const openAddDoc = () => {
    setEditingDoc(null);
    setUploadError('');
    setForm({
      wingId: selectedWingId !== 'all' ? selectedWingId : visibleWings[0]?.id || wings[0]?.id || '',
      title: '',
      tag: 'Program Documentation',
      description: '',
      url: ''
    });
    setSheetOpen(true);
  };

  const openEditDoc = (doc) => {
    setEditingDoc(doc);
    setUploadError('');
    setForm({
      wingId: doc.wingId || visibleWings[0]?.id || '',
      title: doc.title || '',
      tag: doc.tag || 'Program Documentation',
      description: doc.description || '',
      url: doc.url || doc.viewUrl || ''
    });
    setSheetOpen(true);
  };

  const handleSaveDoc = async (e) => {
    e.preventDefault();
    const targetWingId = form.wingId || (selectedWingId !== 'all' ? selectedWingId : visibleWings[0]?.id);
    if (!targetWingId || !form.title.trim() || !form.url.trim() || !onUpdateWing) return;

    const targetWing = (wings || []).find((w) => w.id === targetWingId);
    const existingDocs = Array.isArray(targetWing?.documents) ? targetWing.documents : [];
    const links = resolveDriveDocumentLinks(form.url.trim());
    const nowIso = new Date().toISOString();

    if (editingDoc) {
      const nextDocs = existingDocs.map((d) =>
        d.id === editingDoc.id
          ? {
              ...d,
              wingId: targetWingId,
              title: form.title.trim(),
              tag: form.tag || 'Program Documentation',
              description: form.description.trim(),
              url: links.url,
              viewUrl: links.viewUrl,
              previewUrl: links.previewUrl,
              imageUrl: links.imageUrl,
              fileId: links.fileId,
              updatedAt: nowIso,
              updatedBy: actorName
            }
          : d
      );
      await onUpdateWing(targetWingId, { documents: nextDocs }, actorName);
    } else {
      const newDoc = {
        id: `wdoc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        wingId: targetWingId,
        title: form.title.trim(),
        tag: form.tag || 'Program Documentation',
        description: form.description.trim(),
        url: links.url,
        viewUrl: links.viewUrl,
        previewUrl: links.previewUrl,
        imageUrl: links.imageUrl,
        fileId: links.fileId,
        addedBy: actorName,
        createdAt: nowIso,
        updatedAt: nowIso
      };
      await onUpdateWing(targetWingId, { documents: [newDoc, ...existingDocs] }, actorName);
    }

    setSheetOpen(false);
    setEditingDoc(null);
  };

  const handleRemoveDoc = async (doc) => {
    if (!onUpdateWing || !doc?.wingId) return;
    if (!window.confirm(tr(`Remove "${doc.title}"?`, `"${doc.title}" നീക്കം ചെയ്യണോ?`))) return;
    const targetWing = (wings || []).find((w) => w.id === doc.wingId);
    const existingDocs = Array.isArray(targetWing?.documents) ? targetWing.documents : [];
    const nextDocs = existingDocs.filter((d) => d.id !== doc.id);
    await onUpdateWing(doc.wingId, { documents: nextDocs }, actorName);
  };

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <SectionHeader
          title={tr('Program documentation & sub committee files', 'പ്രോഗ്രാം രേഖകളും സബ് കമ്മിറ്റി ഫയലുകളും')}
          subtitle={
            compactHeader
              ? undefined
              : tr('Manuals, program documentation, photos & sub committee files', 'മാനുവലുകൾ, ഫോട്ടോകൾ, പ്രോഗ്രാം രേഖകൾ')
          }
          count={docsList.length}
        />

        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={WING_FILES_DRIVE_FOLDER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-3 py-1.5 rounded-[10px] border border-[#0E7C86]/40 bg-teal-50/70 dark:bg-teal-950/30 text-[#0E7C86] dark:text-teal-300 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <FolderOpen className="w-4 h-4" />
              <span>{tr('Open drive folder', 'ഡ്രൈവ് ഫോൾഡർ')}</span>
            </a>

            <button
              type="button"
              onClick={openAddDoc}
              className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>{tr('Upload sub committee file / documentation', 'ഫയൽ / ഡോക്യുമെന്റേഷൻ ചേർക്കുക')}</span>
            </button>
          </div>
        )}
      </div>

      {docsList.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={tr('No documentation or sub committee files added yet', 'രേഖകളോ സബ് കമ്മിറ്റി ഫയലുകളോ ഇതുവരെ ചേർത്തിട്ടില്ല')}
          description={
            canManage
              ? tr('Upload files or photos to the drive folder and paste the link here.', 'ഡ്രൈവ് ഫോൾഡറിൽ അപ്‌ലോഡ് ചെയ്ത ശേഷം ലിങ്ക് ഇവിടെ പേസ്റ്റ് ചെയ്യുക.')
              : tr('Manuals and program documentation shared by this sub committee will appear here.', 'ഈ സബ് കമ്മിറ്റിയുടെ മാനുവലുകളും പ്രോഗ്രാം രേഖകളും ഇവിടെ കാണാം.')
          }
          actionLabel={canManage ? tr('Upload sub committee file / documentation', 'ഫയൽ ചേർക്കുക') : ''}
          onAction={canManage ? openAddDoc : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {docsList.map((doc) => {
            const isPhoto =
              doc.tag === 'Photo' ||
              /\.(png|jpg|jpeg|webp|gif)(\?|$)/i.test(doc.url || '');
            const openHref = doc.viewUrl || doc.url;
            return (
              <Card key={doc.id} className="p-4 space-y-3 flex flex-col justify-between">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Tag variant={doc.tag === 'Manual' ? 'teal' : doc.tag === 'Photo' ? 'warning' : 'grey'}>
                        {doc.tag || 'Program Documentation'}
                      </Tag>
                      {selectedWingId === 'all' && doc.wingShort && (
                        <Tag variant="grey">{doc.wingShort}</Tag>
                      )}
                    </div>
                    {canManage && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditDoc(doc)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#0E7C86] hover:bg-teal-50 dark:hover:bg-teal-950/30 cursor-pointer"
                          title="Edit file"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveDoc(doc)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                          title="Remove file"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="font-bold text-sm text-[#0F2A4A] dark:text-slate-100 flex items-center gap-1.5">
                      {isPhoto ? (
                        <ImageIcon className="w-4 h-4 text-amber-500 shrink-0" />
                      ) : (
                        <FileText className="w-4 h-4 text-[#0E7C86] shrink-0" />
                      )}
                      <span className="break-words">{doc.title}</span>
                    </h4>
                    {doc.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                        {doc.description}
                      </p>
                    )}
                  </div>

                  {isPhoto && <WingDocPreviewImage url={doc.url || doc.imageUrl} alt={doc.title} />}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-white/[0.08]">
                  <span className="text-[10.5px] text-slate-400 truncate">
                    {doc.addedBy ? `By ${doc.addedBy}` : 'Google Drive'}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {openHref && (
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(doc)}
                        className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-[#0E7C86]/30 bg-teal-50/70 dark:bg-teal-950/30 text-[#0E7C86] dark:text-teal-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{tr('Preview', 'കാണുക')}</span>
                      </button>
                    )}
                    <a
                      href={openHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0F2A4A] hover:bg-[#1E3A5F] dark:bg-[#0E7C86] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{tr('Open file', 'തുറക്കുക')}</span>
                    </a>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Upload / Paste Wing File Drive Link Sheet */}
      {canManage && (
        <Sheet
          isOpen={sheetOpen}
          onClose={() => {
            setSheetOpen(false);
            setEditingDoc(null);
          }}
          title={
            editingDoc
              ? tr('Edit sub committee file / documentation', 'സബ് കമ്മിറ്റി ഫയൽ തിരുത്തുക')
              : tr('Upload sub committee file / documentation', 'സബ് കമ്മിറ്റി ഫയൽ / പ്രോഗ്രാം രേഖ ചേർക്കുക')
          }
          subtitle={tr('Upload to drive folder & paste the shared Drive link', 'ഡ്രൈവ് ഫോൾഡറിൽ അപ്‌ലോഡ് ചെയ്ത് ലിങ്ക് ഇവിടെ ചേർക്കുക')}
        >
          <form onSubmit={handleSaveDoc} className="space-y-3.5 text-[13px]">
            <div className="p-3 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0F2A4A] dark:text-teal-200">
                  Direct File Upload (to Drive)
                </span>
                <a
                  href={WING_FILES_DRIVE_FOLDER_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-teal-200 dark:border-teal-700 text-[#0E7C86] dark:text-teal-300 text-[11px] font-bold inline-flex items-center gap-1"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Open Drive Folder</span>
                </a>
              </div>
              <label className={`flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border-2 border-dashed transition cursor-pointer ${
                uploadingFile
                  ? 'border-[#0E7C86] bg-teal-100/50 dark:bg-teal-900/30 opacity-80'
                  : 'border-teal-300 dark:border-teal-700 hover:border-[#0E7C86] bg-white/80 dark:bg-slate-900/50'
              }`}>
                <UploadCloud className="w-5 h-5 text-[#0E7C86]" />
                <span className="text-xs font-bold text-[#0F2A4A] dark:text-white text-center">
                  {uploadingFile ? 'Uploading file to Google Drive...' : 'Choose file to upload directly (PDF, Image, Video, Doc)'}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">
                  Or paste a shared Drive link manually below
                </span>
                <input
                  type="file"
                  disabled={uploadingFile}
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setUploadError('');
                    setUploadingFile(true);
                    try {
                      const res = await uploadFileToDrive({
                        file,
                        folderUrl: WING_FILES_DRIVE_FOLDER_URL,
                        fileName: file.name,
                        metadata: {
                          wingId: form.wingId || selectedWingId || 'general',
                          uploadedBy: actorName
                        }
                      });
                      setForm((prev) => ({
                        ...prev,
                        title: prev.title.trim() ? prev.title : file.name.replace(/\.[^.]+$/, ''),
                        url: res.viewUrl || res.previewUrl || prev.url
                      }));
                    } catch (err) {
                      setUploadError(err?.message || 'File upload failed.');
                    } finally {
                      setUploadingFile(false);
                      e.target.value = '';
                    }
                  }}
                />
              </label>
              {uploadError && (
                <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                  {uploadError}
                </p>
              )}
            </div>

            {selectedWingId === 'all' && visibleWings.length > 0 && (
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1">
                  Sub committee *
                </label>
                <select
                  required
                  value={form.wingId}
                  onChange={(e) => setForm({ ...form, wingId: e.target.value })}
                  disabled={Boolean(editingDoc)}
                  className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
                >
                  <option value="">Select sub committee</option>
                  {visibleWings.map((w) => (
                    <option key={w.id} value={w.id}>
                      {formatWingDisplayName(w.name)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1">
                Document Title *
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Fine Arts Manual 2026 / Essay Rules PDF"
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1">
                Type / Tag *
              </label>
              <select
                value={form.tag}
                onChange={(e) => setForm({ ...form, tag: e.target.value })}
                className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              >
                {WING_DOC_TAGS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1">
                Paste File / Documentation Drive Link *
              </label>
              <input
                type="url"
                required
                value={form.url}
                onChange={(e) => setForm({ ...form, url: e.target.value })}
                placeholder="https://drive.google.com/file/d/..."
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1">
                Optional Description
              </label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Short notes for students..."
                className="w-full px-3.5 py-2 rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white font-bold cursor-pointer"
            >
              {editingDoc ? tr('Save changes', 'മാറ്റങ്ങൾ സേവ് ചെയ്യുക') : tr('Save sub committee file / documentation', 'സേവ് ചെയ്യുക')}
            </button>
          </form>
        </Sheet>
      )}

      {/* In-app file preview sheet */}
      <Sheet
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.title || 'Sub committee file'}
        subtitle={[previewDoc?.wingName, previewDoc?.tag, previewDoc?.addedBy ? `By ${previewDoc.addedBy}` : ''].filter(Boolean).join(' • ')}
      >
        {previewDoc && (
          <div className="space-y-3">
            {previewDoc.description && (
              <p className="text-xs text-slate-600 dark:text-slate-300">{previewDoc.description}</p>
            )}
            <DriveMediaPreview
              submission={{
                fileName: previewDoc.title || 'Sub committee file',
                viewUrl: previewDoc.viewUrl || previewDoc.url,
                previewUrl: previewDoc.previewUrl || '',
                imageUrl: previewDoc.imageUrl || '',
                fileId: previewDoc.fileId || '',
                mimeType:
                  previewDoc.tag === 'Photo' || /\.(png|jpe?g|webp|gif)(\?|$)/i.test(previewDoc.url || '')
                    ? 'image/jpeg'
                    : ''
              }}
            />
          </div>
        )}
      </Sheet>
    </div>
  );
};

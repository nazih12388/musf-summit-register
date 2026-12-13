import React, { useState, useMemo } from 'react';
import {
  FileText,
  ExternalLink,
  Plus,
  Edit2,
  Trash2,
  BookOpen,
  Image as ImageIcon,
  FolderOpen
} from 'lucide-react';
import { Card, Tag, SectionHeader, Sheet, EmptyState } from '@/components/ui';
import {
  WING_FILES_DRIVE_FOLDER_URL,
  resolveDriveDocumentLinks,
  resolveDriveImageUrl,
  getDriveImageFallbackUrl
} from '../../services/driveUploadService';
import { useLanguage } from '../../context/LanguageContext';

export const WING_DOC_TAGS = [
  'Program Documentation',
  'Manual',
  'Photo',
  'Wing File'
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
  selectedWingId = 'all',
  canManage = false,
  actorName = 'Official',
  onUpdateWing,
  compactHeader = false
}) => {
  const { tr } = useLanguage();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState(null);
  const [form, setForm] = useState({
    wingId: '',
    title: '',
    tag: 'Program Documentation',
    description: '',
    url: ''
  });

  const visibleWings = useMemo(() => {
    if (selectedWingId === 'all') return wings || [];
    return (wings || []).filter((w) => w.id === selectedWingId);
  }, [wings, selectedWingId]);

  const docsList = useMemo(() => {
    const rows = [];
    visibleWings.forEach((w) => {
      const list = Array.isArray(w.documents) ? w.documents : [];
      list.forEach((doc) => {
        if (!doc) return;
        rows.push({
          ...doc,
          wingId: doc.wingId || w.id,
          wingName: w.name,
          wingShort: w.shortName || w.name
        });
      });
    });
    return rows.sort((a, b) =>
      String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''))
    );
  }, [visibleWings]);

  const openAddDoc = () => {
    setEditingDoc(null);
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
          title={tr('Program Documentation & Wing Files', 'പ്രോഗ്രാം രേഖകളും വിംഗ് ഫയലുകളും')}
          subtitle={
            compactHeader
              ? undefined
              : tr('Manuals, program documentation, photos & official wing files', 'മാനുവലുകൾ, ഫോട്ടോകൾ, പ്രോഗ്രാം രേഖകൾ')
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
              <span>{tr('Open Wing Drive Folder', 'ഡ്രൈവ് ഫോൾഡർ')}</span>
            </a>

            <button
              type="button"
              onClick={openAddDoc}
              className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>{tr('Upload Wing File / Program Documentation', 'ഫയൽ / ഡോക്യുമെന്റേഷൻ ചേർക്കുക')}</span>
            </button>
          </div>
        )}
      </div>

      {docsList.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={tr('No documentation or wing files added yet', 'രേഖകളോ വിംഗ് ഫയലുകളോ ഇതുവരെ ചേർത്തിട്ടില്ല')}
          description={
            canManage
              ? tr('Upload files or photos to the Wing Drive folder and paste the link here.', 'വിംഗ് ഡ്രൈവ് ഫോൾഡറിൽ അപ്‌ലോഡ് ചെയ്ത ശേഷം ലിങ്ക് ഇവിടെ പേസ്റ്റ് ചെയ്യുക.')
              : tr('Manuals and program documentation shared by this wing will appear here.', 'ഈ വിംഗിന്റെ മാനുവലുകളും പ്രോഗ്രാം രേഖകളും ഇവിടെ കാണാം.')
          }
          actionLabel={canManage ? tr('Upload Wing File / Program Documentation', 'ഫയൽ ചേർക്കുക') : ''}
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
                  <a
                    href={openHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0F2A4A] hover:bg-[#1E3A5F] dark:bg-[#0E7C86] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{tr('View / Open File', 'തുറക്കുക')}</span>
                  </a>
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
              ? tr('Edit Wing File / Documentation', 'വിംഗ് ഫയൽ തിരുത്തുക')
              : tr('Upload Wing File / Program Documentation', 'വിംഗ് ഫയൽ / പ്രോഗ്രാം രേഖ ചേർക്കുക')
          }
          subtitle={tr('Upload to our Wing Drive folder & paste the shared Drive link', 'വിംഗ് ഡ്രൈവ് ഫോൾഡറിൽ അപ്‌ലോഡ് ചെയ്ത് ലിങ്ക് ഇവിടെ ചേർക്കുക')}
        >
          <form onSubmit={handleSaveDoc} className="space-y-3.5 text-[13px]">
            <div className="p-3 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0F2A4A] dark:text-teal-200">
                  Step 1: Open Wing Drive Folder
                </span>
                <a
                  href={WING_FILES_DRIVE_FOLDER_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Open Wing Drive Folder</span>
                </a>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                Upload file/photo in Wing Drive folder &rarr; Set sharing <strong>&ldquo;Anyone with the link&rdquo;</strong> &rarr; Copy link &rarr; Paste below.
              </p>
            </div>

            {selectedWingId === 'all' && visibleWings.length > 0 && (
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1">
                  Wing *
                </label>
                <select
                  required
                  value={form.wingId}
                  onChange={(e) => setForm({ ...form, wingId: e.target.value })}
                  disabled={Boolean(editingDoc)}
                  className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
                >
                  <option value="">Select Wing</option>
                  {visibleWings.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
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
              {editingDoc ? tr('Save Changes', 'മാറ്റങ്ങൾ സേവ് ചെയ്യുക') : tr('Save Wing File / Documentation', 'സേവ് ചെയ്യുക')}
            </button>
          </form>
        </Sheet>
      )}
    </div>
  );
};

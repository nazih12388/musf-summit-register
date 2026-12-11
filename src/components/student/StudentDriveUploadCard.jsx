import React, { useState } from 'react';
import { Link2, Loader2, CheckCircle2, AlertCircle, FolderOpen } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import {
  extractDriveFileId,
  buildDriveUrls,
  DEFAULT_DRIVE_FOLDER_URL
} from '../../services/driveUploadService';
import { DriveMediaPreview } from '../common/DriveMediaPreview';

export const StudentDriveUploadCard = ({ item }) => {
  const { updateEntrySubmission } = useApp();
  const { currentUser } = useAuth();

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [showLinkMode, setShowLinkMode] = useState(false);
  const [pastedLink, setPastedLink] = useState('');

  const prog = item?.program;
  const entry = item?.entry;
  const isDriveEnabled = Boolean(prog?.enableDriveUpload || prog?.allowDriveUpload || prog?.requiresDriveUpload);
  if (!isDriveEnabled || !entry?.id) return null;

  // Strict per-program scoping: ignore any submission belonging to a different program
  const rawSub = entry.driveSubmission || null;
  const existingSub =
    rawSub && (!rawSub.programId || rawSub.programId === prog.id)
      ? rawSub
      : null;

  const canReplace = !item.isPublished && entry.status !== 'scored' && !entry.isAbsent;
  const actor = currentUser?.name || currentUser?.username || 'student';
  const targetFolderUrl = prog.driveFolderUrl || DEFAULT_DRIVE_FOLDER_URL;

  const handleSaveDriveLink = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    const fileId = extractDriveFileId(pastedLink);
    if (!fileId) {
      setErrorMsg('Please paste a valid Google Drive file link.');
      return;
    }
    setSaving(true);
    try {
      const urls = buildDriveUrls(fileId);
      const linkPayload = {
        fileId,
        previewUrl: urls.previewUrl,
        viewUrl: urls.viewUrl,
        imageUrl: urls.imageUrl,
        folderUrl: targetFolderUrl,
        programId: prog.id,
        entryId: entry.id,
        studentId: currentUser?.studentId || currentUser?.id || '',
        fileName: `${prog.name || 'Submission'} — ${currentUser?.name || 'Student'} (Drive Link)`,
        mimeType: 'application/octet-stream',
        uploadedAt: new Date().toISOString()
      };
      const saved = await updateEntrySubmission(entry.id, linkPayload, actor);
      if (saved === false) {
        throw new Error('Could not save Drive link to Firestore. Please retry.');
      }
      setPastedLink('');
      setShowLinkMode(false);
      setSuccessMsg('Google Drive link saved!');
      setTimeout(() => setSuccessMsg(''), 3500);
    } catch (err) {
      setErrorMsg(err?.message || 'Could not save Drive link.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="px-4 pb-3 pt-1 space-y-2.5 bg-slate-50/50 dark:bg-white/[0.015] border-t border-slate-100 dark:border-white/[0.06]">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F2A4A] dark:text-white">
          <FolderOpen className="w-4 h-4 text-[#0E7C86]" />
          <span>Submit Work (Google Drive)</span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {canReplace && (
            <>
              <a
                href={targetFolderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[34px] px-3 py-1 rounded-lg bg-[#0E7C86] hover:bg-[#0B666E] text-white text-[11px] font-bold inline-flex items-center gap-1.5 transition"
                title="Open our shared Google Drive folder to upload your file"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Open Drive Folder</span>
              </a>
              <button
                type="button"
                disabled={saving}
                onClick={() => setShowLinkMode((p) => !p)}
                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#E2E8F0] dark:border-white/[0.12] bg-white dark:bg-[#0F1B2B] text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer hover:border-[#0E7C86]"
                title="Paste the link of the file you uploaded to our shared Drive folder"
              >
                <Link2 className="w-3 h-3 text-[#0E7C86]" />
                <span>{existingSub ? 'Update Drive Link' : 'Paste Drive Link'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
        1. Click <strong>Open Drive Folder</strong> and upload your file (named with your <em>Name / CIC No / Program</em>).{' '}
        2. Copy the uploaded file&apos;s link and paste it via <strong>Paste Drive Link</strong>.
      </p>

      {errorMsg && (
        <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-[11px] text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {showLinkMode && canReplace && (
        <form onSubmit={handleSaveDriveLink} className="flex gap-1.5">
          <input
            type="url"
            required
            value={pastedLink}
            onChange={(e) => setPastedLink(e.target.value)}
            placeholder="https://drive.google.com/file/d/.../view"
            className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1320] text-xs"
          />
          <button
            type="submit"
            disabled={saving}
            className="px-3 py-1.5 rounded-lg bg-[#0E7C86] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1 disabled:opacity-60"
          >
            {saving && <Loader2 className="w-3 h-3 animate-spin" />}
            <span>Save Link</span>
          </button>
        </form>
      )}

      {existingSub && (
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#0E7C86] dark:text-teal-300">
            <span>Submitted Work</span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[10px]">
              Saved in Drive &amp; Firestore
            </span>
          </div>
          <DriveMediaPreview submission={existingSub} />
        </div>
      )}
    </div>
  );
};

export default StudentDriveUploadCard;

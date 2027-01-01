import React, { useState } from 'react';
import { Database, Download, CheckCircle2, AlertTriangle, ExternalLink, Loader2 } from 'lucide-react';
import { Card } from '@/components/ui';
import { BACKUP_COLLECTIONS, runFullFirestoreBackup } from '../../services/backupService';

export const BackupDataCard = ({ settings = {}, onUpdateSettings, actorName = 'admin' }) => {
  const [backingUp, setBackingUp] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: BACKUP_COLLECTIONS.length, collection: '', phase: '' });
  const [toast, setToast] = useState(null); // { type: 'success' | 'warning' | 'error', message, driveFileUrl }

  const handleBackup = async () => {
    if (backingUp) return;
    setBackingUp(true);
    setToast(null);
    setProgress({ current: 0, total: BACKUP_COLLECTIONS.length, collection: '', phase: 'fetching' });

    try {
      const result = await runFullFirestoreBackup({
        actorRole: 'admin',
        onProgress: (p) => setProgress(p)
      });

      if (typeof onUpdateSettings === 'function') {
        try {
          await onUpdateSettings(
            {
              lastBackupAt: result.exportedAt,
              lastBackupFile: result.fileName,
              lastBackupDocs: result.totalDocuments
            },
            actorName
          );
        } catch (settingsErr) {
          console.error('[Backup] Failed to save backup metadata to settings:', settingsErr);
        }
      }

      const failedNames = (result.failedCollections || []).map((f) => `${f.collection} (${f.error})`);
      if (failedNames.length > 0) {
        setToast({
          type: 'warning',
          message: `Downloaded ${result.totalDocuments} docs, but permission/read failed for: ${failedNames.join('; ')}.${result.driveError ? ` Drive: ${result.driveError}` : ''}`,
          driveFileUrl: result.driveFileUrl
        });
      } else if (result.driveError) {
        setToast({
          type: 'warning',
          message: `Local JSON downloaded (${result.totalDocuments} docs across ${result.collectionsCount} collections). Google Drive notice: ${result.driveError}`,
          driveFileUrl: null
        });
      } else {
        setToast({
          type: 'success',
          message: `Backup complete! ${result.totalDocuments} docs (${result.collectionsCount} collections) downloaded & saved to Google Drive (MUSF_App_Backups).`,
          driveFileUrl: result.driveFileUrl
        });
      }
    } catch (err) {
      setToast({
        type: 'error',
        message: err?.message || 'Backup failed. Please try again.',
        driveFileUrl: null
      });
    } finally {
      setBackingUp(false);
    }
  };

  const progressPct =
    progress.total > 0 ? Math.min(100, Math.round((progress.current / progress.total) * 100)) : 0;

  return (
    <Card className="space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-[#0E7C86] dark:text-teal-300 flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[#0F2A4A] dark:text-white">
              Backup Data (JSON + Google Drive)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Exports all {BACKUP_COLLECTIONS.length} Firestore collections locally and saves a copy to{' '}
              <span className="font-semibold text-[#0F2A4A] dark:text-slate-200">MUSF_App_Backups</span> in Google Drive.
            </p>
            {settings?.lastBackupAt && (
              <p className="text-[11px] text-[#0E7C86] dark:text-teal-300 font-medium mt-1">
                Last backup: {new Date(settings.lastBackupAt).toLocaleString()}
                {settings.lastBackupDocs ? ` • ${settings.lastBackupDocs} docs` : ''}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={backingUp}
          onClick={handleBackup}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 disabled:opacity-60 shadow-xs"
        >
          {backingUp ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Backing up...</span>
            </>
          ) : (
            <>
              <Download className="w-4 h-4" />
              <span>Backup Data</span>
            </>
          )}
        </button>
      </div>

      {backingUp && (
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300">
            <span>
              {progress.phase === 'uploading'
                ? 'Saving copy to Google Drive (MUSF_App_Backups)...'
                : progress.phase === 'downloading'
                  ? 'Preparing local JSON download...'
                  : `Fetching ${progress.collection || '...'} (${progress.current}/${progress.total})`}
            </span>
            <span className="tabular-nums font-bold">{progressPct}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-white/[0.08] overflow-hidden">
            <div
              className="h-full bg-[#0E7C86] transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}

      {toast && (
        <div
          className={`p-3 rounded-xl text-xs font-medium flex flex-col sm:flex-row sm:items-center justify-between gap-2 border ${
            toast.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : toast.type === 'warning'
                ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
                : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          <div className="flex items-start gap-2">
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{toast.message}</span>
          </div>
          {toast.driveFileUrl && (
            <a
              href={toast.driveFileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-bold underline shrink-0"
            >
              <span>Open in Drive</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}
    </Card>
  );
};

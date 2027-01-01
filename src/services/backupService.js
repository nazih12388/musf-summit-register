/**
 * Full Firestore Backup Service (Local JSON Download + Google Drive via Apps Script)
 * MUSF Union / Majlis Umariyya Wafy College
 */
import { collection, doc, getDocs, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './firebase';

export const BACKUP_COLLECTIONS = [
  'attendance',
  'classes',
  'entries',
  'fields',
  'judges',
  'marks',
  'meta',
  'notices',
  'notifications',
  'programLibrary',
  'programs',
  'settings',
  'students',
  'summits',
  'teams',
  'unionOfficials',
  'users',
  'wingPrograms',
  'wings'
];

function serializeFirestoreValue(val) {
  if (val === null || val === undefined) return val;
  if (typeof val?.toDate === 'function') {
    try {
      return val.toDate().toISOString();
    } catch {
      return String(val);
    }
  }
  if (val instanceof Date) {
    return val.toISOString();
  }
  if (Array.isArray(val)) {
    return val.map(serializeFirestoreValue);
  }
  if (typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = serializeFirestoreValue(v);
    }
    return out;
  }
  return val;
}

function buildBackupFilename(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const min = pad(date.getMinutes());
  return `musf-backup-${yyyy}-${mm}-${dd}-${hh}${min}.json`;
}

function triggerLocalJsonDownload(fileName, jsonString) {
  if (typeof document === 'undefined') return;
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Fetches all key Firestore collections, downloads a local JSON file,
 * and uploads a copy to Google Drive ("MUSF_App_Backups") via Apps Script webhook.
 */
export async function runFullFirestoreBackup({ onProgress, webhookUrl, actorRole } = {}) {
  if (!db) {
    throw new Error('Firestore is not initialized.');
  }

  // Ensure active user's role doc is synced before reading admin-restricted collections like `users`
  if (auth?.currentUser?.uid && actorRole) {
    try {
      await setDoc(
        doc(db, 'users', auth.currentUser.uid),
        { role: actorRole, updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch (syncErr) {
      console.warn('[Backup] Role sync notice before backup:', syncErr?.message || syncErr);
    }
  }

  const total = BACKUP_COLLECTIONS.length;
  const collections = {};
  const failedCollections = [];
  let totalDocuments = 0;

  for (let i = 0; i < total; i++) {
    const colName = BACKUP_COLLECTIONS[i];
    if (typeof onProgress === 'function') {
      onProgress({ current: i + 1, total, collection: colName, phase: 'fetching' });
    }
    try {
      const snap = await getDocs(collection(db, colName));
      const docs = snap.docs.map((d) => ({
        id: d.id,
        ...serializeFirestoreValue(d.data())
      }));
      collections[colName] = docs;
      totalDocuments += docs.length;
    } catch (colErr) {
      const errMsg = colErr?.message || String(colErr);
      console.error(`[Backup] Failed to read collection "${colName}":`, errMsg, colErr);
      failedCollections.push({ collection: colName, error: errMsg });
      collections[colName] = [];
    }
  }

  if (failedCollections.length === total) {
    const first = failedCollections[0];
    throw new Error(
      `Backup failed on all collections (first: "${first.collection}" — ${first.error}).`
    );
  }

  const now = new Date();
  const exportedAt = now.toISOString();
  const fileName = buildBackupFilename(now);

  const backupData = {
    meta: {
      app: 'MUSF Union / Fine Arts Summit Register',
      projectId: 'musf-wafy-union',
      exportedAt,
      collectionsCount: total,
      totalDocuments,
      ...(failedCollections.length > 0 ? { failedCollections } : {})
    },
    collections
  };

  const jsonString = JSON.stringify(backupData, null, 2);

  // 1. Trigger automatic local download
  if (typeof onProgress === 'function') {
    onProgress({ current: total, total, collection: 'local_download', phase: 'downloading' });
  }
  triggerLocalJsonDownload(fileName, jsonString);

  // 2. Upload to Google Drive via Apps Script webhook
  const endpoint =
    (typeof webhookUrl === 'string' && webhookUrl.trim()) ||
    (typeof import.meta.env?.VITE_FREE_PUSH_WEBHOOK_URL === 'string' &&
      import.meta.env.VITE_FREE_PUSH_WEBHOOK_URL.trim()) ||
    '';

  let driveFileUrl = null;
  let driveFolderUrl = null;
  let driveError = null;

  if (!endpoint) {
    driveError = 'Google Apps Script webhook URL is not configured.';
  } else {
    if (typeof onProgress === 'function') {
      onProgress({ current: total, total, collection: 'google_drive', phase: 'uploading' });
    }
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'backup',
          fileName,
          backupData
        })
      });
      const text = await res.text();
      let parsed = null;
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = null;
      }
      if (!res.ok || (parsed && parsed.ok === false)) {
        driveError = parsed?.error || `Apps Script returned HTTP ${res.status}`;
      } else {
        driveFileUrl = parsed?.fileUrl || null;
        driveFolderUrl = parsed?.folderUrl || null;
      }
    } catch (err) {
      driveError = err?.message || 'Could not reach Google Apps Script webhook.';
    }
  }

  return {
    ok: true,
    exportedAt,
    fileName,
    collectionsCount: total,
    totalDocuments,
    failedCollections,
    driveFileUrl,
    driveFolderUrl,
    driveError
  };
}

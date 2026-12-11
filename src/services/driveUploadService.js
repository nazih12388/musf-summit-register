/**
 * Google Drive Direct Upload & Streaming Bridge Service
 * Uploads Video, PDF, and Photo files via Google Apps Script Web App
 * directly into the configured Google Drive folder (zero Firebase Storage cost).
 */

export const DEFAULT_DRIVE_FOLDER_ID = '1LXspFOwSn8sVQ8JTAgLvhBSpEENtsQt4';
export const DEFAULT_DRIVE_FOLDER_URL =
  'https://drive.google.com/drive/folders/1LXspFOwSn8sVQ8JTAgLvhBSpEENtsQt4?usp=sharing';
export const DEFAULT_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbzJFOzY3K2_HB-j6nJl-7NIHxJAY5X7vKv49HinCz78JXY5qDTpFcpWL-ktCUSe-IFm/exec';

// Apps Script POST payload limit (~50MB raw JSON -> ~30MB binary safely before base64 expansion)
export const MAX_APPS_SCRIPT_FILE_BYTES = 30 * 1024 * 1024;

export function extractDriveFolderId(urlOrId) {
  const raw = String(urlOrId || '').trim();
  if (!raw) return DEFAULT_DRIVE_FOLDER_ID;
  const match = raw.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (match && match[1]) return match[1];
  if (/^[a-zA-Z0-9_-]{15,}$/.test(raw) && !raw.includes('http')) return raw;
  return DEFAULT_DRIVE_FOLDER_ID;
}

export function extractDriveFileId(urlOrId) {
  const raw = String(urlOrId || '').trim();
  if (!raw) return '';
  const patterns = [
    /\/file\/d\/([a-zA-Z0-9_-]+)/,
    /[?&]id=([a-zA-Z0-9_-]+)/,
    /\/d\/([a-zA-Z0-9_-]+)/
  ];
  for (const re of patterns) {
    const m = raw.match(re);
    if (m && m[1]) return m[1];
  }
  if (/^[a-zA-Z0-9_-]{15,}$/.test(raw) && !raw.includes('http')) return raw;
  return '';
}

export function buildDriveUrls(fileId) {
  const cleanId = String(fileId || '').trim();
  if (!cleanId) {
    return { fileId: '', previewUrl: '', viewUrl: '', imageUrl: '' };
  }
  return {
    fileId: cleanId,
    previewUrl: `https://drive.google.com/file/d/${cleanId}/preview`,
    viewUrl: `https://drive.google.com/file/d/${cleanId}/view`,
    imageUrl: `https://drive.google.com/uc?export=view&id=${cleanId}`
  };
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

export function inferMimeTypeFromFile(file) {
  if (file?.type) return file.type;
  const name = String(file?.name || '').toLowerCase();
  if (name.endsWith('.pdf')) return 'application/pdf';
  if (/\.(mp4|mov|webm|mkv|avi)$/.test(name)) return 'video/mp4';
  if (/\.(png|jpg|jpeg|webp|gif)$/.test(name)) return 'image/jpeg';
  return 'application/octet-stream';
}

export async function uploadFileToDrive({
  file,
  folderUrl,
  folderId,
  scriptUrl,
  fileName,
  metadata = {}
}) {
  if (!file) throw new Error('Please select a file to upload.');
  if (file.size > MAX_APPS_SCRIPT_FILE_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    throw new Error(
      `File size (${mb} MB) exceeds the ~30 MB direct upload limit. Please click "Open Drive Folder", upload your file there (named with your Name / CIC No / Program), and paste its link via "Paste Drive Link".`
    );
  }

  const targetScriptUrl = String(scriptUrl || DEFAULT_APPS_SCRIPT_URL).trim();
  const targetFolderId = folderId || extractDriveFolderId(folderUrl || DEFAULT_DRIVE_FOLDER_URL);
  const mimeType = inferMimeTypeFromFile(file);
  const finalName = String(fileName || file.name || `submission_${Date.now()}`).trim();

  const base64Data = await readFileAsBase64(file);

  const response = await fetch(targetScriptUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8'
    },
    body: JSON.stringify({
      action: 'upload',
      folderId: targetFolderId,
      fileName: finalName,
      mimeType,
      data: base64Data,
      ...metadata
    })
  });

  if (!response.ok) {
    throw new Error(`Upload failed (${response.status} ${response.statusText}).`);
  }

  let payload = {};
  const rawText = await response.text();
  try {
    payload = JSON.parse(rawText);
  } catch {
    throw new Error('Unexpected response from Google Apps Script. Please check Apps Script deployment.');
  }

  if (!payload || payload?.success === false || payload?.ok === false || payload?.status === 'error' || payload?.error) {
    throw new Error(payload?.error || payload?.message || 'Google Drive upload failed.');
  }

  const resolvedFileId =
    payload.fileId ||
    payload.id ||
    extractDriveFileId(payload.viewUrl || payload.url || payload.fileUrl || payload.previewUrl);

  if (!resolvedFileId) {
    throw new Error('Drive upload completed but no fileId was returned.');
  }

  const urls = buildDriveUrls(resolvedFileId);
  return {
    fileId: resolvedFileId,
    previewUrl: payload.previewUrl || urls.previewUrl,
    viewUrl: payload.viewUrl || payload.url || urls.viewUrl,
    imageUrl: payload.imageUrl || urls.imageUrl,
    fileName: payload.fileName || finalName,
    mimeType: payload.mimeType || mimeType,
    folderId: targetFolderId,
    programId: metadata.programId || '',
    entryId: metadata.entryId || '',
    studentId: metadata.studentId || '',
    uploadedAt: new Date().toISOString()
  };
}

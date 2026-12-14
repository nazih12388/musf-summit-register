import React, { useState } from 'react';
import { ExternalLink, FileText, Film, Image as ImageIcon, Eye, EyeOff } from 'lucide-react';
import { buildDriveUrls, extractDriveFileId } from '../../services/driveUploadService';

export const DriveMediaPreview = ({ submission, compact = false }) => {
  const [expanded, setExpanded] = useState(!compact);
  const [imgFailed, setImgFailed] = useState(false);

  if (!submission) return null;

  const fileId = submission.fileId || extractDriveFileId(submission.viewUrl || submission.previewUrl || '');
  const urls = fileId ? buildDriveUrls(fileId) : {};
  const previewUrl = submission.previewUrl || urls.previewUrl || '';
  const viewUrl = submission.viewUrl || urls.viewUrl || previewUrl;
  const imageUrl = submission.imageUrl || urls.imageUrl || '';
  const mimeType = String(submission.mimeType || '').toLowerCase();
  const fileName = submission.fileName || 'Submitted File';

  const isImage = mimeType.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(fileName);
  const isVideo = mimeType.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi)$/i.test(fileName);
  const isAudio = mimeType.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac)$/i.test(fileName);
  const isPdf = mimeType.includes('pdf') || /\.pdf$/i.test(fileName);

  const Icon = isImage ? ImageIcon : isVideo ? Film : FileText;

  return (
    <div className="rounded-xl border border-[#0E7C86]/25 bg-white dark:bg-[#0B1320] overflow-hidden">
      <div className="px-3 py-2 flex items-center justify-between gap-2 bg-teal-50/60 dark:bg-teal-950/30 border-b border-[#0E7C86]/15">
        <div className="flex items-center gap-2 min-w-0">
          <Icon className="w-4 h-4 text-[#0E7C86] shrink-0" />
          <span className="text-xs font-semibold text-[#0F2A4A] dark:text-white truncate" title={fileName}>
            {fileName}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="px-2 py-1 rounded-lg border border-[#E2E8F0] dark:border-white/[0.12] bg-white dark:bg-[#0F1B2B] text-[11px] font-semibold text-[#0E7C86] dark:text-teal-300 inline-flex items-center gap-1 cursor-pointer"
          >
            {expanded ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
            <span>{expanded ? 'Hide' : (isVideo || isAudio) ? 'Stream' : 'Preview'}</span>
          </button>

          {viewUrl && (
            <a
              href={viewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2 py-1 rounded-lg bg-[#0E7C86] text-white text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-[#0B666E]"
            >
              <span>Open in Drive</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      </div>

      {expanded && (
        <div className="p-2.5 bg-slate-50 dark:bg-[#08101C]">
          {isImage && imageUrl && !imgFailed ? (
            <div className="flex justify-center">
              <img
                src={imageUrl}
                alt={fileName}
                onError={() => setImgFailed(true)}
                className="max-h-72 rounded-lg object-contain border border-slate-200 dark:border-slate-800"
              />
            </div>
          ) : previewUrl ? (
            <div className="w-full rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-black/5">
              <iframe
                src={previewUrl}
                title={fileName}
                allow="autoplay; fullscreen"
                allowFullScreen
                className={`w-full border-0 ${isPdf ? 'h-80' : isAudio ? 'h-24' : 'aspect-video min-h-[220px]'}`}
              />
            </div>
          ) : (
            <p className="text-xs text-slate-500 text-center py-4">
              Preview unavailable. Use &ldquo;Open in Drive&rdquo; above.
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default DriveMediaPreview;

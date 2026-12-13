import React, { useState, useCallback } from 'react';
import { ExternalLink, Image as ImageIcon, X, AlertCircle } from 'lucide-react';
import { PHOTO_DRIVE_FOLDER_URL } from '../../services/driveUploadService';
import { DriveAvatar } from './DriveAvatar';

export const DrivePhotoField = ({
  value = '',
  onChange,
  name = '',
  label = 'Photo (Google Drive Link)',
  folderUrl = PHOTO_DRIVE_FOLDER_URL
}) => {
  const [imgStatus, setImgStatus] = useState('empty');
  const handleStatusChange = useCallback((st) => {
    setImgStatus(st);
  }, []);

  return (
    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-[#0E7C86]" />
          <span>{label}</span>
        </label>
        <a
          href={folderUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-[#0E7C86] hover:bg-[#0B666E] text-white font-bold text-[11px] inline-flex items-center gap-1.5 shadow-2xs"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Open Photo Drive Folder</span>
        </a>
      </div>

      <div className="flex items-center gap-3">
        <DriveAvatar
          src={value}
          name={name}
          alt={name || 'Photo preview'}
          onStatusChange={handleStatusChange}
          className="w-12 h-12 rounded-full bg-[#0F2A4A] text-white border-2 border-[#0E7C86]/40 flex items-center justify-center font-bold text-base overflow-hidden shrink-0"
        />

        <div className="flex-1 min-w-0 relative">
          <input
            type="text"
            value={value || ''}
            onChange={(e) => onChange?.(e.target.value)}
            placeholder="Paste Photo Drive Link or File ID (https://drive.google.com/...)"
            className="w-full pl-3 pr-8 py-2 min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs"
          />
          {value && (
            <button
              type="button"
              onClick={() => onChange?.('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-rose-500 cursor-pointer"
              title="Clear photo link"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {value?.trim() && imgStatus === 'error' ? (
        <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Photo not loading. Check that sharing is set to &lsquo;Anyone with the link&rsquo;.</span>
        </p>
      ) : (
        <p className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-snug">
          Upload photo in Drive folder &rarr; Set sharing <strong>&ldquo;Anyone with the link&rdquo;</strong> &rarr; Copy link &rarr; Paste here.
        </p>
      )}
    </div>
  );
};

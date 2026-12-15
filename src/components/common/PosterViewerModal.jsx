import React, { useEffect, useState } from 'react';
import { X, Share2, Download, Image as ImageIcon, Check } from 'lucide-react';
import { resolveDriveImageUrl, getDriveImageFallbackUrl } from '../../services/driveUploadService';

export const PosterViewerModal = ({ poster, onClose }) => {
  const rawUrl = poster?.rawImageUrl || poster?.imageUrl || '';
  const primary = resolveDriveImageUrl(rawUrl);
  const fallback = getDriveImageFallbackUrl(rawUrl);
  const [src, setSrc] = useState(primary);
  const [failed, setFailed] = useState(false);
  const [shareNote, setShareNote] = useState('');

  useEffect(() => {
    setSrc(primary);
    setFailed(false);
    setShareNote('');
  }, [primary, poster?.id]);

  useEffect(() => {
    if (!poster) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [poster, onClose]);

  if (!poster) return null;

  const displaySrc = src || poster.imageUrl || '';
  const canWebShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleShare = async () => {
    const shareUrl = poster.rawImageUrl || displaySrc || window.location.href;
    const shareTitle = poster.title || 'MUSF Union poster';
    try {
      if (canWebShare) {
        await navigator.share({
          title: shareTitle,
          text: `${shareTitle} — ${poster.wingName || 'MUSF Union'}`,
          url: shareUrl
        });
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setShareNote('Link copied');
        setTimeout(() => setShareNote(''), 2200);
      }
    } catch {
      // ignore user-cancelled share
    }
  };

  const handleDownload = () => {
    const targetUrl = displaySrc || poster.rawImageUrl;
    if (!targetUrl) return;
    const a = document.createElement('a');
    a.href = targetUrl;
    a.download = `${String(poster.title || 'poster').replace(/[^a-zA-Z0-9_-]/g, '_')}.jpg`;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div
      className="fixed inset-0 z-[140] bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={poster.title || 'Poster viewer'}
    >
      <div
        className="w-full max-w-lg max-h-[92dvh] rounded-3xl bg-white dark:bg-[#111B2B] border border-slate-200 dark:border-white/[0.1] overflow-hidden shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 border-b border-slate-100 dark:border-white/[0.08] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-[#0F2A4A] dark:text-white leading-snug [overflow-wrap:anywhere]">
              {poster.title || 'Union poster'}
            </h3>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: poster.wingColor || '#0E7C86' }}
              />
              <span className="truncate">{poster.wingName || 'MUSF Union'}</span>
              {poster.date && (
                <>
                  <span>&middot;</span>
                  <span className="tabular-nums shrink-0">{poster.date}</span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-slate-600 dark:text-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 bg-slate-950 flex items-center justify-center p-3 overflow-auto min-h-[260px] max-h-[64dvh]">
          {displaySrc && !failed ? (
            <img
              src={displaySrc}
              alt={poster.title || 'Poster'}
              referrerPolicy="no-referrer"
              className="max-h-[58dvh] max-w-full w-auto h-auto object-contain rounded-xl"
              onError={() => {
                if (fallback && displaySrc !== fallback) {
                  setSrc(fallback);
                } else {
                  setFailed(true);
                }
              }}
            />
          ) : (
            <div className="py-12 px-6 text-center text-slate-400 space-y-2">
              <ImageIcon className="w-10 h-10 mx-auto opacity-60" />
              <p className="text-xs">Poster image preview is unavailable.</p>
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t border-slate-100 dark:border-white/[0.08] flex flex-wrap items-center justify-end gap-2 bg-white dark:bg-[#111B2B]">
          <button
            type="button"
            onClick={handleShare}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.05] dark:hover:bg-white/[0.1] text-[#0F2A4A] dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {shareNote ? <Check className="w-4 h-4 text-emerald-600" /> : <Share2 className="w-4 h-4 text-[#0E7C86]" />}
            <span>{shareNote || 'Share'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] text-slate-600 dark:text-slate-300 text-xs font-semibold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default PosterViewerModal;

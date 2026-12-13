import React, { useEffect, useState, useRef } from 'react';
import { X, Download, Share2, Printer, FileText, Loader2, CheckCircle2 } from 'lucide-react';
import { generateProgramListPdfBlob } from '../../utils/programListPrint';
import { printHtmlDocument } from '../../utils/printHelper';

export const ProgramListPdfPreviewModal = () => {
  const [payload, setPayload] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [pdfFile, setPdfFile] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [previewScale, setPreviewScale] = useState(1);
  const previewWrapRef = useRef(null);

  useEffect(() => {
    const onOpen = (e) => {
      const detail = e?.detail;
      if (!detail || !detail.contentHtml) return;
      setPdfFile(null);
      setStatusMsg('');
      setPayload(detail);
    };
    window.addEventListener('musf:open-program-list-pdf', onOpen);
    return () => window.removeEventListener('musf:open-program-list-pdf', onOpen);
  }, []);

  // Dynamically scale 210mm (~794px) A4 pages to fit phone/tablet viewport cleanly
  useEffect(() => {
    if (!payload) return undefined;
    const updateScale = () => {
      const containerW = previewWrapRef.current?.clientWidth || window.innerWidth - 24;
      const availableW = Math.max(260, containerW - 16);
      const a4Px = 794;
      const nextScale = availableW < a4Px ? availableW / a4Px : 1;
      setPreviewScale(Math.min(1, Math.max(0.32, nextScale)));
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [payload]);

  // Pre-build the real client-side PDF blob automatically when opened
  useEffect(() => {
    if (!payload) return undefined;
    let cancelled = false;
    setIsGenerating(true);
    generateProgramListPdfBlob({
      contentHtml: payload.contentHtml,
      styles: payload.styles,
      fileName: payload.fileName || 'MUSF_Program_List.pdf'
    })
      .then((result) => {
        if (!cancelled && result?.file) {
          setPdfFile(result.file);
        }
      })
      .catch((err) => {
        console.warn('PDF generation notice:', err);
      })
      .finally(() => {
        if (!cancelled) setIsGenerating(false);
      });
    return () => {
      cancelled = true;
    };
  }, [payload]);

  if (!payload) return null;

  const ensurePdfFile = async () => {
    if (pdfFile) return pdfFile;
    setIsGenerating(true);
    try {
      const result = await generateProgramListPdfBlob({
        contentHtml: payload.contentHtml,
        styles: payload.styles,
        fileName: payload.fileName || 'MUSF_Program_List.pdf'
      });
      if (result?.file) {
        setPdfFile(result.file);
        return result.file;
      }
      return null;
    } finally {
      setIsGenerating(false);
    }
  };

  const triggerDownload = (file) => {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name || payload.fileName || 'MUSF_Program_List.pdf';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleDownload = async () => {
    const file = await ensurePdfFile();
    if (!file) {
      setStatusMsg('Could not prepare PDF. Try Print instead.');
      return;
    }
    triggerDownload(file);
    setStatusMsg('PDF downloaded successfully.');
    setTimeout(() => setStatusMsg(''), 3000);
  };

  const handleShare = async () => {
    const file = await ensurePdfFile();
    if (!file) {
      setStatusMsg('Could not prepare PDF for sharing.');
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        const shareData = {
          title: payload.title || 'MUSF Program List',
          text: payload.title || 'MUSF Summit Program List',
          files: [file]
        };
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share(shareData);
          setStatusMsg('Shared PDF successfully.');
          setTimeout(() => setStatusMsg(''), 3000);
          return;
        }
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    // Fallback cleanly to Download on browsers/WebViews without file share support
    triggerDownload(file);
    setStatusMsg('Sharing is unavailable here — PDF downloaded instead.');
    setTimeout(() => setStatusMsg(''), 3500);
  };

  const handlePrint = async () => {
    const isStandalonePwa = Boolean(
      window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true
    );
    if (isStandalonePwa) {
      await handleDownload();
      setStatusMsg('Installed app mode: PDF downloaded — open it to print or share.');
      setTimeout(() => setStatusMsg(''), 4000);
      return;
    }
    try {
      const ok = printHtmlDocument({
        title: payload.title || 'MUSF Program List',
        contentHtml: payload.contentHtml,
        styles: payload.styles || '',
        orientation: 'portrait'
      });
      if (!ok) {
        if (typeof window.print === 'function') {
          window.print();
        } else {
          await handleDownload();
        }
      }
    } catch {
      if (typeof window.print === 'function') {
        window.print();
      } else {
        await handleDownload();
      }
    }
  };

  return (
    <div
      id="musf-program-list-pdf-modal"
      className="fixed inset-0 z-[120] bg-slate-950/80 backdrop-blur-xs flex flex-col print:static print:inset-auto print:bg-white print:block print:overflow-visible"
      role="dialog"
      aria-modal="true"
      aria-label="Program List PDF Preview"
    >
      <style>{`
        @media print {
          body > *:not(#musf-program-list-pdf-modal) { display: none !important; }
          #musf-program-list-pdf-modal { position: static !important; height: auto !important; overflow: visible !important; background: #fff !important; }
          #musf-program-list-pdf-modal .no-print { display: none !important; }
        }
      `}</style>
      {/* Top Action Bar */}
      <div className="no-print shrink-0 bg-[#0F2A4A] text-white border-b border-white/15 px-3 py-2.5 sm:px-5 flex flex-wrap items-center justify-between gap-2 shadow-md">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4 text-[#C9A227]" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-bold truncate">
              {payload.title || 'Program List PDF'}
            </h3>
            <p className="text-[10px] text-slate-300 flex items-center gap-1.5">
              {isGenerating ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>Preparing A4 PDF...</span>
                </>
              ) : (
                <span>A4 PDF Preview &bull; Ready to Download, Share or Print</span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            disabled={isGenerating}
            onClick={handleDownload}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-xs"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Download</span>
          </button>

          <button
            type="button"
            disabled={isGenerating}
            onClick={handleShare}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-xs"
          >
            <Share2 className="w-4 h-4 shrink-0" />
            <span>Share</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span className="hidden xs:inline sm:inline">Print</span>
          </button>

          <button
            type="button"
            onClick={() => setPayload(null)}
            className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-white/10 hover:bg-rose-500 text-white inline-flex items-center justify-center cursor-pointer"
            aria-label="Close PDF preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="shrink-0 px-4 py-2 bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Scaled A4 Pages Viewport */}
      <div
        ref={previewWrapRef}
        className="flex-1 overflow-auto p-3 sm:p-6 flex flex-col items-center bg-slate-900/90"
      >
        <style>{`${payload.styles || ''} .musf-pdf-preview-host .pl-sheet { margin-bottom: 14px; box-shadow: 0 12px 30px rgba(0,0,0,0.4); border-radius: 3px; }`}</style>
        <div
          className="musf-pdf-preview-host origin-top"
          style={{
            width: '210mm',
            transform: `scale(${previewScale})`,
            transformOrigin: 'top center',
            marginBottom: previewScale < 1 ? `-${(1 - previewScale) * 50}%` : undefined
          }}
          dangerouslySetInnerHTML={{ __html: payload.contentHtml }}
        />
      </div>
    </div>
  );
};

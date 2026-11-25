import React, { useState, useEffect, useRef } from 'react';
import { QrCode, Camera, AlertCircle } from 'lucide-react';
import { Sheet, Card, Tag } from '@/components/ui';

/**
 * Generates and displays a scannable client-side QR code image for a student's CIC number.
 */
export const StudentQrCard = ({ cicNo, studentName = '' }) => {
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    let active = true;
    const payload = String(cicNo || '').trim();
    if (!payload) return undefined;

    import('qrcode')
      .then((QRCode) =>
        QRCode.toDataURL(payload, {
          width: 180,
          margin: 1,
          color: { dark: '#0F2A4A', light: '#FFFFFF' }
        })
      )
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [cicNo]);

  if (!cicNo) return null;

  return (
    <Card className="flex items-center justify-between gap-4">
      <div className="min-w-0 space-y-1">
        <Tag variant="teal" icon={QrCode}>
          Check-in QR ID
        </Tag>
        <h3 className="text-[15px] font-medium text-[#0F2A4A] dark:text-slate-100 truncate">
          {studentName || 'Student Pass'}
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          CIC {cicNo} • Show at spot desk or attendance scan
        </p>
      </div>

      <div className="w-20 h-20 rounded-[10px] bg-white border border-[#E2E8F0] p-1.5 flex items-center justify-center shrink-0">
        {dataUrl ? (
          <img src={dataUrl} alt={`QR code for CIC ${cicNo}`} className="w-full h-full object-contain" />
        ) : (
          <QrCode className="w-8 h-8 text-[#0F2A4A]/60" />
        )}
      </div>
    </Card>
  );
};

/**
 * Lazy-loaded client-side QR Scanner Sheet using phone camera + jsqr,
 * with manual CIC number fallback when camera access isn't available.
 */
export const QrScannerSheet = ({
  isOpen,
  onClose,
  onDetectedCic,
  title = 'Scan Student QR',
  subtitle = 'Point camera at the student QR code or enter CIC'
}) => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraError, setCameraError] = useState('');
  const [manualCic, setManualCic] = useState('');
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    if (!isOpen) return undefined;
    let cancelled = false;
    let rafId = null;

    const startScanner = async () => {
      setCameraError('');
      if (!navigator?.mediaDevices?.getUserMedia) {
        setCameraError('Camera access unavailable on this browser. Enter CIC manually below.');
        return;
      }

      try {
        const [{ default: jsQR }, stream] = await Promise.all([
          import('jsqr'),
          navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        ]);
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setScanning(true);

        const tick = () => {
          if (cancelled) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imageData.data, imageData.width, imageData.height, {
              inversionAttempts: 'dontInvert'
            });
            if (code && code.data) {
              const cleaned = String(code.data).replace(/^CIC[:\s-]*/i, '').trim();
              if (cleaned) {
                onDetectedCic?.(cleaned);
                return;
              }
            }
          }
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch (err) {
        if (!cancelled) {
          setCameraError(err?.message || 'Camera permission denied. Enter CIC manually below.');
        }
      }
    };

    startScanner();

    return () => {
      cancelled = true;
      setScanning(false);
      if (rafId) cancelAnimationFrame(rafId);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [isOpen, onDetectedCic]);

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const cleaned = manualCic.trim();
    if (!cleaned) return;
    setManualCic('');
    onDetectedCic?.(cleaned);
  };

  return (
    <Sheet isOpen={isOpen} onClose={onClose} title={title} subtitle={subtitle}>
      <div className="space-y-4 text-[13px]">
        <div className="relative rounded-[12px] overflow-hidden bg-slate-900 aspect-video flex items-center justify-center border border-[#E2E8F0] dark:border-white/[0.1]">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`w-full h-full object-cover ${cameraError ? 'hidden' : 'block'}`}
          />
          <canvas ref={canvasRef} className="hidden" />
          {!cameraError && !scanning && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white/80 gap-2">
              <Camera className="w-8 h-8" />
              <span className="text-xs">Starting camera...</span>
            </div>
          )}
          {cameraError && (
            <div className="p-4 text-center text-slate-300 space-y-1.5">
              <AlertCircle className="w-6 h-6 text-amber-400 mx-auto" />
              <p className="text-xs">{cameraError}</p>
            </div>
          )}
        </div>

        <form onSubmit={handleManualSubmit} className="flex gap-2">
          <input
            type="text"
            value={manualCic}
            onChange={(e) => setManualCic(e.target.value)}
            placeholder="Enter scanned or written CIC number..."
            className="flex-1 px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />
          <button
            type="submit"
            className="min-h-[44px] px-4 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white font-medium cursor-pointer"
          >
            Submit
          </button>
        </form>
      </div>
    </Sheet>
  );
};

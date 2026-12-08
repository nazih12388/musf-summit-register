import React, { useState, useRef, useEffect } from 'react';
import { Upload, Trash2, Check, Eye, Move } from 'lucide-react';
import { Sheet, Card, Tag } from '@/components/ui';
import {
  CERTIFICATE_TEMPLATE_PRESETS,
  DEFAULT_OVERLAY_FIELDS,
  compressCertificateTemplateImage
} from '../../utils/certificate';

const EMPTY_TEMPLATE = {
  style: 'classic_navy',
  primaryColor: '#0F2A4A',
  accentColor: '#C9A227',
  heading: '',
  subHeader: '',
  introText: 'This prestigious credential of collegiate honor is conferred upon',
  citationTemplate:
    'For securing {place} prize in "{program}" organized by {wing} on {date}.',
  leftSigTitle: 'Principal',
  leftSigSub: 'Majlis Umariyya Wafy College',
  rightSigTitle: 'Wing Convenor',
  rightSigSub: '',
  showSeal: true,
  hideCollegeHeader: false,
  useCustomOverlay: false,
  overlayFields: DEFAULT_OVERLAY_FIELDS,
  backgroundDataUrl: '',
  overlayOffsetMm: 0
};

export const CertificateTemplateEditorSheet = ({
  isOpen,
  onClose,
  title = 'Certificate template',
  subtitle = 'Design template frame, heading, citation & signatures',
  wingName = 'MUSF Union Wing',
  programTitle = '',
  initialTemplate = null,
  onSave,
  onResetToDefault = null
}) => {
  const fileRef = useRef(null);
  const previewRef = useRef(null);
  const [form, setForm] = useState(() => ({
    ...EMPTY_TEMPLATE,
    rightSigSub: wingName,
    ...(initialTemplate || {}),
    overlayFields: {
      ...DEFAULT_OVERLAY_FIELDS,
      ...(initialTemplate?.overlayFields || {})
    }
  }));
  const [activeFieldKey, setActiveFieldKey] = useState('studentName');
  const [draggingField, setDraggingField] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    setForm({
      ...EMPTY_TEMPLATE,
      rightSigSub: wingName,
      ...(initialTemplate || {}),
      overlayFields: {
        ...DEFAULT_OVERLAY_FIELDS,
        ...(initialTemplate?.overlayFields || {})
      }
    });
  }, [initialTemplate, wingName, isOpen]);

  const updateOverlayField = (key, patch) => {
    setForm((prev) => ({
      ...prev,
      overlayFields: {
        ...(prev.overlayFields || DEFAULT_OVERLAY_FIELDS),
        [key]: {
          ...(prev.overlayFields?.[key] || DEFAULT_OVERLAY_FIELDS[key]),
          ...patch
        }
      }
    }));
  };

  const handlePreviewPointerMove = (e) => {
    if (!draggingField || !previewRef.current) return;
    const rect = previewRef.current.getBoundingClientRect();
    const xPct = Math.max(5, Math.min(95, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
    const yPct = Math.max(5, Math.min(95, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
    updateOverlayField(draggingField, { x: xPct, y: yPct });
  };

  const handleSelectPreset = (preset) => {
    setForm((prev) => ({
      ...prev,
      style: preset.id,
      primaryColor: preset.primaryColor,
      accentColor: preset.accentColor
    }));
  };

  const handleUploadBg = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setUploading(true);
    try {
      const { dataUrl } = await compressCertificateTemplateImage(file);
      setForm((prev) => ({ ...prev, backgroundDataUrl: dataUrl, useCustomOverlay: true }));
    } catch (err) {
      setUploadError(err.message || 'Failed to load template background image.');
    } finally {
      setUploading(false);
    }
  };

  const appendPlaceholder = (token) => {
    setForm((prev) => ({
      ...prev,
      citationTemplate: `${prev.citationTemplate || ''}${prev.citationTemplate ? ' ' : ''}${token}`
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave?.({
      ...form,
      updatedAt: new Date().toISOString()
    });
    onClose?.();
  };

  return (
    <Sheet isOpen={isOpen} onClose={onClose} title={title} subtitle={subtitle}>
      <form onSubmit={handleSubmit} className="space-y-4 text-[13px]">
        {/* Live Mini A4 Preview */}
        {form.useCustomOverlay && form.backgroundDataUrl ? (
          <div
            ref={previewRef}
            onPointerMove={handlePreviewPointerMove}
            onPointerUp={() => setDraggingField(null)}
            onPointerLeave={() => setDraggingField(null)}
            className="relative w-full aspect-[297/210] rounded-[12px] overflow-hidden border-2 border-[#0E7C86] bg-slate-100 select-none touch-none"
            style={{
              backgroundImage: `url(${form.backgroundDataUrl})`,
              backgroundSize: '100% 100%',
              backgroundPosition: 'center'
            }}
          >
            {Object.entries(form.overlayFields || DEFAULT_OVERLAY_FIELDS).map(([key, cfg]) => {
              if (!cfg?.enabled) return null;
              const sampleMap = {
                studentName: 'AHMED NIHAL',
                programTitle: programTitle || 'Arabic Elocution',
                prize: '1st Prize',
                wingName: wingName || 'Fine Arts Wing',
                issueDate: new Date().toISOString().slice(0, 10)
              };
              const isSelected = activeFieldKey === key;
              return (
                <div
                  key={key}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setActiveFieldKey(key);
                    setDraggingField(key);
                  }}
                  style={{
                    left: `${cfg.x}%`,
                    top: `${cfg.y}%`,
                    transform:
                      cfg.align === 'left'
                        ? 'translate(0, -50%)'
                        : cfg.align === 'right'
                          ? 'translate(-100%, -50%)'
                          : 'translate(-50%, -50%)',
                    fontSize: `${Math.max(8, Math.round((cfg.fontSize || 18) * 0.42))}px`,
                    color: cfg.color || '#0F2A4A',
                    fontWeight: cfg.fontWeight === 'normal' ? 400 : 700,
                    textAlign: cfg.align || 'center'
                  }}
                  className={`absolute px-1.5 py-0.5 rounded cursor-grab active:cursor-grabbing whitespace-nowrap transition-shadow ${
                    isSelected
                      ? 'ring-2 ring-[#0E7C86] bg-white/60 shadow-sm'
                      : 'hover:ring-1 hover:ring-[#0E7C86]/60'
                  }`}
                >
                  {sampleMap[key]}
                </div>
              );
            })}
            <span className="absolute bottom-1.5 right-2 px-2 py-0.5 rounded bg-black/60 text-white text-[10px] inline-flex items-center gap-1 pointer-events-none">
              <Move className="w-3 h-3" /> Drag text to position
            </span>
          </div>
        ) : (
          <div
            className="relative w-full aspect-[297/210] rounded-[12px] overflow-hidden border-2 bg-[#FCFCFA] p-4 flex flex-col justify-between text-center select-none"
            style={{
              borderColor: form.primaryColor || '#0F2A4A',
              backgroundImage: form.backgroundDataUrl ? `url(${form.backgroundDataUrl})` : 'none',
              backgroundSize: 'cover',
              backgroundPosition: 'center'
            }}
          >
            <div className="space-y-0.5 bg-white/85 rounded-[8px] px-2.5 py-1.5 backdrop-blur-xs">
              {!form.hideCollegeHeader && (
                <>
                  <div
                    className="text-[11px] font-bold tracking-wide"
                    style={{ color: form.primaryColor || '#0F2A4A' }}
                  >
                    MAJLIS UMARIYYA WAFY COLLEGE
                  </div>
                  <div className="text-[9px] text-[#0E7C86]">
                    {form.subHeader || `${wingName.toUpperCase()} • MUSF UNION`}
                  </div>
                </>
              )}
              <div className="text-[12px] font-bold text-slate-900 pt-0.5">
                {(form.heading || (programTitle ? `${programTitle} — CERTIFICATE OF MERIT` : 'CERTIFICATE OF MERIT')).toUpperCase()}
              </div>
            </div>

            <div className="space-y-1 bg-white/85 rounded-[8px] px-3 py-1.5 backdrop-blur-xs">
              <div className="text-[9px] text-slate-600">{form.introText}</div>
              <div
                className="text-[14px] font-bold"
                style={{ color: form.primaryColor || '#0F2A4A' }}
              >
                Ahmed Nihal
              </div>
              <div className="text-[9px] font-medium" style={{ color: form.accentColor || '#C9A227' }}>
                1st Prize • {programTitle || 'Competition'}
              </div>
            </div>

            <div className="flex items-center justify-between text-[8px] text-slate-700 bg-white/80 rounded-[6px] px-3 py-1">
              <span>{form.leftSigTitle || 'Principal'}</span>
              {form.showSeal !== false && <Tag variant="teal">Seal</Tag>}
              <span>{form.rightSigTitle || 'Wing Convenor'}</span>
            </div>
          </div>
        )}

        {/* Interactive Overlay Controls when Custom PNG Overlay is Active */}
        {form.backgroundDataUrl && (
          <Card className="space-y-3 bg-[#F0FDFA]/60 dark:bg-[#0E7C86]/10 border-[#0E7C86]/30">
            <label className="flex items-center justify-between gap-2 text-xs font-semibold text-[#0F2A4A] dark:text-slate-100 cursor-pointer">
              <span>Use Custom PNG Overlay (Drag &amp; Drop Text Placement)</span>
              <input
                type="checkbox"
                checked={Boolean(form.useCustomOverlay)}
                onChange={(e) => setForm((prev) => ({ ...prev, useCustomOverlay: e.target.checked }))}
                className="rounded border-slate-300 text-[#0E7C86]"
              />
            </label>

            {form.useCustomOverlay && (
              <div className="space-y-3 pt-1 border-t border-[#0E7C86]/20">
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(form.overlayFields || DEFAULT_OVERLAY_FIELDS).map(([key, cfg]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setActiveFieldKey(key)}
                      className={`px-2.5 py-1 rounded-[8px] text-xs font-medium cursor-pointer border ${
                        activeFieldKey === key
                          ? 'bg-[#0E7C86] border-[#0E7C86] text-white'
                          : 'bg-white dark:bg-[#0B1320] border-[#E2E8F0] dark:border-white/[0.1] text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {cfg.label}
                    </button>
                  ))}
                </div>

                {(() => {
                  const activeCfg = form.overlayFields?.[activeFieldKey] || DEFAULT_OVERLAY_FIELDS[activeFieldKey];
                  if (!activeCfg) return null;
                  return (
                    <div className="space-y-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(activeCfg.enabled)}
                            onChange={(e) => updateOverlayField(activeFieldKey, { enabled: e.target.checked })}
                          />
                          <span>Show {activeCfg.label}</span>
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={activeCfg.color || '#0F2A4A'}
                            onChange={(e) => updateOverlayField(activeFieldKey, { color: e.target.value })}
                            className="w-7 h-7 rounded border-0 cursor-pointer"
                            title="Text color"
                          />
                          <select
                            value={activeCfg.align || 'center'}
                            onChange={(e) => updateOverlayField(activeFieldKey, { align: e.target.value })}
                            className="px-2 py-1 rounded bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
                          >
                            <option value="left">Left</option>
                            <option value="center">Center</option>
                            <option value="right">Right</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <span className="text-[11px] text-slate-500 block">X: {activeCfg.x}%</span>
                          <input
                            type="range"
                            min="5"
                            max="95"
                            value={activeCfg.x}
                            onChange={(e) => updateOverlayField(activeFieldKey, { x: Number(e.target.value) })}
                            className="w-full accent-[#0E7C86]"
                          />
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-500 block">Y: {activeCfg.y}%</span>
                          <input
                            type="range"
                            min="5"
                            max="95"
                            value={activeCfg.y}
                            onChange={(e) => updateOverlayField(activeFieldKey, { y: Number(e.target.value) })}
                            className="w-full accent-[#0E7C86]"
                          />
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-500 block">Size: {activeCfg.fontSize}px</span>
                          <input
                            type="range"
                            min="10"
                            max="60"
                            value={activeCfg.fontSize}
                            onChange={(e) => updateOverlayField(activeFieldKey, { fontSize: Number(e.target.value) })}
                            className="w-full accent-[#0E7C86]"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </Card>
        )}

        {/* Style Presets */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1">
              <Eye className="w-3.5 h-3.5 text-[#0E7C86]" />
              Template border style
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {CERTIFICATE_TEMPLATE_PRESETS.map((preset) => {
              const active = form.style === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`p-2.5 rounded-[10px] border text-left flex items-center gap-2 cursor-pointer transition ${
                    active
                      ? 'border-[#0E7C86] bg-[#E6F4F5] dark:bg-[#0E7C86]/20'
                      : 'border-[#E2E8F0] dark:border-white/[0.1] bg-white dark:bg-[#0B1320]'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full shrink-0 border"
                    style={{ backgroundColor: preset.primaryColor, borderColor: preset.accentColor }}
                  />
                  <span className="text-xs font-medium text-[#0F2A4A] dark:text-slate-100 truncate flex-1">
                    {preset.name}
                  </span>
                  {active && <Check className="w-3.5 h-3.5 text-[#0E7C86] shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Background Image Upload */}
        <Card className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-[#0F2A4A] dark:text-slate-100">
                Custom certificate background image (optional)
              </div>
              <div className="text-[11px] text-slate-500">
                Upload a landscape Canva / Photoshop A4 frame (PNG/JPG)
              </div>
            </div>
            {form.backgroundDataUrl && (
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, backgroundDataUrl: '' }))}
                className="p-2 rounded-[8px] text-[#DC2626] cursor-pointer"
                title="Remove uploaded background"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleUploadBg}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="w-full min-h-[42px] px-3 py-2 rounded-[10px] border border-dashed border-[#0E7C86] text-[#0E7C86] dark:text-teal-300 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>
              {uploading
                ? 'Compressing image...'
                : form.backgroundDataUrl
                  ? 'Replace background template image'
                  : 'Upload template background image'}
            </span>
          </button>
          {uploadError && <p className="text-xs text-[#DC2626]">{uploadError}</p>}

          {form.backgroundDataUrl && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.hideCollegeHeader)}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, hideCollegeHeader: e.target.checked }))
                  }
                />
                <span>Hide default top header text</span>
              </label>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">Vertical offset (mm)</span>
                <input
                  type="number"
                  min="-25"
                  max="25"
                  value={form.overlayOffsetMm || 0}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, overlayOffsetMm: Number(e.target.value) || 0 }))
                  }
                  className="w-16 px-2 py-1 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] bg-white dark:bg-[#0B1320] text-xs"
                />
              </div>
            </div>
          )}
        </Card>

        {/* Text & Colors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label className="text-xs text-slate-500">Certificate heading</label>
            <input
              type="text"
              value={form.heading}
              onChange={(e) => setForm({ ...form, heading: e.target.value })}
              placeholder={programTitle ? `Certificate of Merit — ${programTitle}` : 'Certificate of Merit'}
              className="w-full px-3 py-2 min-h-[42px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-slate-500">Sub-header / wing banner</label>
            <input
              type="text"
              value={form.subHeader}
              onChange={(e) => setForm({ ...form, subHeader: e.target.value })}
              placeholder={`${wingName} • MUSF Union`}
              className="w-full px-3 py-2 min-h-[42px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between flex-wrap gap-1">
            <label className="text-xs text-slate-500">Citation template</label>
            <div className="flex flex-wrap gap-1">
              {['{name}', '{program}', '{place}', '{prize}', '{wing}'].map((tok) => (
                <button
                  key={tok}
                  type="button"
                  onClick={() => appendPlaceholder(tok)}
                  className="px-2 py-0.5 rounded-[6px] bg-slate-100 dark:bg-white/[0.08] text-[11px] text-[#0E7C86] dark:text-teal-300 cursor-pointer"
                >
                  +{tok}
                </button>
              ))}
            </div>
          </div>
          <textarea
            rows={2}
            value={form.citationTemplate}
            onChange={(e) => setForm({ ...form, citationTemplate: e.target.value })}
            className="w-full px-3 py-2 rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label className="text-xs text-slate-500">Left signatory</label>
            <input
              type="text"
              value={form.leftSigTitle}
              onChange={(e) => setForm({ ...form, leftSigTitle: e.target.value })}
              className="w-full px-3 py-2 min-h-[40px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-slate-500">Right signatory</label>
            <input
              type="text"
              value={form.rightSigTitle}
              onChange={(e) => setForm({ ...form, rightSigTitle: e.target.value })}
              className="w-full px-3 py-2 min-h-[40px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 items-center">
          <label className="space-y-1 text-xs text-slate-500">
            <span>Primary color</span>
            <input
              type="color"
              value={form.primaryColor || '#0F2A4A'}
              onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
              className="w-full h-9 rounded-[8px] cursor-pointer"
            />
          </label>
          <label className="space-y-1 text-xs text-slate-500">
            <span>Accent color</span>
            <input
              type="color"
              value={form.accentColor || '#C9A227'}
              onChange={(e) => setForm({ ...form, accentColor: e.target.value })}
              className="w-full h-9 rounded-[8px] cursor-pointer"
            />
          </label>
          <label className="inline-flex items-center gap-2 text-xs pt-4 cursor-pointer">
            <input
              type="checkbox"
              checked={form.showSeal !== false}
              onChange={(e) => setForm({ ...form, showSeal: e.target.checked })}
            />
            <span>College seal</span>
          </label>
        </div>

        <div className="flex gap-2 pt-2">
          {onResetToDefault && initialTemplate && (
            <button
              type="button"
              onClick={() => {
                onResetToDefault();
                onClose?.();
              }}
              className="min-h-[44px] px-4 py-2.5 rounded-[10px] border border-[#E2E8F0] dark:border-white/[0.1] text-[#DC2626] font-medium cursor-pointer"
            >
              Reset
            </button>
          )}
          <button
            type="submit"
            className="flex-1 min-h-[44px] py-2.5 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white font-medium cursor-pointer"
          >
            Save certificate template
          </button>
        </div>
      </form>
    </Sheet>
  );
};

export default CertificateTemplateEditorSheet;

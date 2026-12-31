import React, { useState } from 'react';
import {
  Sparkles,
  ChevronDown,
  ChevronUp,
  FileText,
  Megaphone,
  ListChecks,
  Copy,
  Check,
  Trash2,
  Loader2,
  AlertTriangle,
  CheckCircle2
} from 'lucide-react';
import { Card } from '@/components/ui';

const MAX_CHARS = 4000;

const MODES = [
  {
    id: 'report',
    label: 'Polish Report',
    icon: FileText,
    placeholderMl: 'ഉദാ: ഇന്നലെ ഫൈൻ ആർട്സ് വിംഗ് മീറ്റിംഗ് നടന്നു. 25 പേർ പങ്കെടുത്തു. സമ്മിറ്റ് തീയതി ഡിസംബർ 17...',
    placeholderEn: 'Paste rough Malayalam, Manglish, or English notes to format into a formal wing report...'
  },
  {
    id: 'notice',
    label: 'Draft Notice',
    icon: Megaphone,
    placeholderMl: 'ഉദാ: നാളെ 2 മണിക്ക് ഓഡിറ്റോറിയത്തിൽ എല്ലാവരും എത്തണം...',
    placeholderEn: 'Enter a short instruction to turn into a ready-to-share union notice or WhatsApp caption...'
  },
  {
    id: 'parse-list',
    label: 'Parse List',
    icon: ListChecks,
    placeholderMl: 'ഉദാ: WhatsApp-ൽ നിന്ന് കോപ്പി ചെയ്ത പേരുകളുടെ ലിസ്റ്റ് ഇവിടെ പേസ്റ്റ് ചെയ്യുക...',
    placeholderEn: 'Paste messy WhatsApp participant list to extract Name, Class, and Chest No / ID...'
  }
];

export const AIWingAssistant = ({ wingName = '', onApplyParsedList = null }) => {
  const [expanded, setExpanded] = useState(false);
  const [mode, setMode] = useState('report');
  const [language, setLanguage] = useState('ml');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [resultText, setResultText] = useState('');
  const [parsedRows, setParsedRows] = useState([]);
  const [copied, setCopied] = useState(false);
  const [appliedMsg, setAppliedMsg] = useState('');

  const aiEndpoint =
    typeof import.meta.env?.VITE_AI_ENDPOINT === 'string'
      ? import.meta.env.VITE_AI_ENDPOINT.trim()
      : '';

  const activeModeMeta = MODES.find((m) => m.id === mode) || MODES[0];

  const handleClear = () => {
    setInput('');
    setResultText('');
    setParsedRows([]);
    setErrorMsg('');
    setAppliedMsg('');
    setCopied(false);
  };

  const handleCopyText = async (textToCopy) => {
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMsg('Copy failed. Please copy manually.');
    }
  };

  const handleApplyRows = async () => {
    if (parsedRows.length === 0) return;
    if (typeof onApplyParsedList === 'function') {
      onApplyParsedList(parsedRows);
      setAppliedMsg(`Applied ${parsedRows.length} rows.`);
      setTimeout(() => setAppliedMsg(''), 3000);
      return;
    }
    const formatted = parsedRows
      .map((r, i) => `${i + 1}. ${r.name || '-'}${r.class ? ` (${r.class})` : ''}${r.chestNo || r.id ? ` — ${r.chestNo || r.id}` : ''}`)
      .join('\n');
    await handleCopyText(formatted);
    setAppliedMsg(`Copied ${parsedRows.length} formatted rows ready to paste!`);
    setTimeout(() => setAppliedMsg(''), 3000);
  };

  const handleGenerate = async () => {
    if (loading) return;
    setErrorMsg('');
    setAppliedMsg('');

    if (!aiEndpoint) {
      setErrorMsg(
        'AI endpoint (VITE_AI_ENDPOINT) is not configured yet. Deploy the Netlify function and set VITE_AI_ENDPOINT to enable AI Wing Assistant.'
      );
      return;
    }

    const trimmed = input.trim();
    if (!trimmed) {
      setErrorMsg('Please enter some text before generating.');
      return;
    }
    if (trimmed.length > MAX_CHARS) {
      setErrorMsg(`Please keep input under ${MAX_CHARS} characters.`);
      return;
    }

    setLoading(true);
    setResultText('');
    setParsedRows([]);

    try {
      const res = await fetch(aiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          input: trimmed,
          language,
          wingName
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok === false) {
        setErrorMsg(data.error || `AI request failed (${res.status}).`);
        return;
      }

      if (mode === 'parse-list') {
        setParsedRows(Array.isArray(data.rows) ? data.rows : []);
      } else {
        setResultText(String(data.text || ''));
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Could not reach AI Wing Assistant endpoint.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card noPadding className="overflow-hidden border border-[#0E7C86]/25 dark:border-teal-800/50">
      {/* Collapsible Header */}
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 bg-gradient-to-r from-teal-50/80 via-white to-amber-50/50 dark:from-teal-950/40 dark:via-[#0F1B2B] dark:to-amber-950/20 text-left cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#0E7C86] text-white flex items-center justify-center shrink-0 shadow-xs">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold text-[#0F2A4A] dark:text-white">
                AI Wing Assistant
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-100 dark:bg-teal-900/60 text-[#0E7C86] dark:text-teal-300">
                Free Gemini
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Polish reports, draft notices, or parse WhatsApp participant lists
            </p>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
        )}
      </button>

      {expanded && (
        <div className="p-4 border-t border-slate-200 dark:border-white/[0.08] space-y-3.5">
          {!aiEndpoint && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11.5px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                <strong>Setup needed:</strong> Deploy <code>netlify/functions/wing-ai.js</code> with{' '}
                <code>GEMINI_API_KEY</code> and set <code>VITE_AI_ENDPOINT</code> in <code>.env</code>.
              </span>
            </div>
          )}

          {/* 3 Mode Tabs + Language Selector */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="grid grid-cols-3 gap-1.5 flex-1">
              {MODES.map((m) => {
                const Icon = m.icon;
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setMode(m.id);
                      setErrorMsg('');
                    }}
                    className={`min-h-[40px] px-2 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                      active
                        ? 'bg-[#0E7C86] border-[#0E7C86] text-white'
                        : 'bg-slate-50 dark:bg-[#0B1320] border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{m.label}</span>
                  </button>
                );
              })}
            </div>

            {mode !== 'parse-list' && (
              <div className="inline-flex rounded-xl bg-slate-100 dark:bg-[#0B1320] p-1 border border-slate-200 dark:border-white/[0.08] self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setLanguage('ml')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    language === 'ml'
                      ? 'bg-white dark:bg-[#0F1B2B] text-[#0E7C86] shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  മലയാളം
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    language === 'en'
                      ? 'bg-white dark:bg-[#0F1B2B] text-[#0E7C86] shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  English
                </button>
              </div>
            )}
          </div>

          {/* Input Textarea */}
          <div className="space-y-1">
            <textarea
              rows={4}
              maxLength={MAX_CHARS}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={language === 'ml' ? activeModeMeta.placeholderMl : activeModeMeta.placeholderEn}
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B1320] text-xs sm:text-sm text-slate-900 dark:text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#0E7C86]/40"
            />
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>{input.length} / {MAX_CHARS}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleClear}
                  className="px-2.5 py-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear</span>
                </button>
                <button
                  type="button"
                  disabled={loading || !input.trim()}
                  onClick={handleGenerate}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Generating...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Generate</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {appliedMsg && (
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{appliedMsg}</span>
            </div>
          )}

          {/* Output for Polish Report & Draft Notice */}
          {mode !== 'parse-list' && resultText && (
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1320] border border-slate-200 dark:border-white/[0.1] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#0E7C86] dark:text-teal-300">
                  Generated {activeModeMeta.label}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopyText(resultText)}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.1] text-xs font-semibold text-[#0F2A4A] dark:text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleClear}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs sm:text-[13px] text-slate-800 dark:text-slate-100 leading-relaxed">
                {resultText}
              </pre>
            </div>
          )}

          {/* Preview Table for Parse List */}
          {mode === 'parse-list' && parsedRows.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-white/[0.1] overflow-hidden space-y-2 p-3 bg-slate-50 dark:bg-[#0B1320]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0F2A4A] dark:text-white">
                  Extracted Participants ({parsedRows.length})
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopyText(JSON.stringify(parsedRows, null, 2))}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.1] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyRows}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-[#0E7C86] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Apply</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0F1B2B]">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700">
                      <th className="p-2 w-8 text-center">#</th>
                      <th className="p-2">Name</th>
                      <th className="p-2">Class</th>
                      <th className="p-2">Chest No / ID</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {parsedRows.map((row, idx) => (
                      <tr key={idx}>
                        <td className="p-2 text-center text-slate-400 tabular-nums">{idx + 1}</td>
                        <td className="p-2 font-semibold text-[#0F2A4A] dark:text-white">{row.name || '—'}</td>
                        <td className="p-2 text-slate-600 dark:text-slate-300">{row.class || '—'}</td>
                        <td className="p-2 font-mono text-slate-600 dark:text-slate-300">{row.chestNo || row.id || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
};

import React, { useState, useMemo } from 'react';
import {
  Bot,
  Sparkles,
  X,
  Copy,
  Check,
  Trash2,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Send
} from 'lucide-react';
import { auth } from '../../services/firebase';
import { useAuth } from '../../context/AuthContext';
import { getAIConfigForRole } from '../../config/aiAssistantConfig';

const MAX_CHARS = 4000;

export const AIWingAssistant = ({
  role = '',
  wingName = '',
  contextLabel = '',
  onApplyParsedList = null
}) => {
  const { currentUser } = useAuth();
  const effectiveRole = role || currentUser?.role || 'student';

  const config = useMemo(() => getAIConfigForRole(effectiveRole), [effectiveRole]);
  const modes = config.modeItems;

  const [open, setOpen] = useState(false);
  const [prevRole, setPrevRole] = useState(config.role);
  const [mode, setMode] = useState(config.defaultMode || 'chat');
  const [language, setLanguage] = useState('ml');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [resultText, setResultText] = useState('');
  const [chatHistory, setChatHistory] = useState([]); // { role: 'user' | 'model', text }
  const [parsedRows, setParsedRows] = useState([]);
  const [copied, setCopied] = useState(false);
  const [appliedMsg, setAppliedMsg] = useState('');

  // Reset active mode & state cleanly when switching roles
  if (config.role !== prevRole) {
    setPrevRole(config.role);
    setMode(config.defaultMode || 'chat');
    setErrorMsg('');
    setResultText('');
    setParsedRows([]);
    setAppliedMsg('');
  }

  const aiEndpoint =
    typeof import.meta.env?.VITE_AI_ENDPOINT === 'string'
      ? import.meta.env.VITE_AI_ENDPOINT.trim()
      : '';

  const activeModeMeta = modes.find((m) => m.id === mode) || modes[0];
  const quickPrompts = config.quickPrompts?.[language] || config.quickPrompts?.en || [];
  const headerSubtitle = wingName || contextLabel || config.subtitle;
  const gridColsClass =
    modes.length === 3 ? 'grid-cols-3' : modes.length === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4';

  const handleClear = () => {
    setInput('');
    setResultText('');
    setChatHistory([]);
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
      .map(
        (r, i) =>
          `${i + 1}. ${r.name || '-'}${r.class ? ` (${r.class})` : ''}${r.chestNo || r.id ? ` — ${r.chestNo || r.id}` : ''}`
      )
      .join('\n');
    await handleCopyText(formatted);
    setAppliedMsg(`Copied ${parsedRows.length} formatted rows ready to paste!`);
    setTimeout(() => setAppliedMsg(''), 3000);
  };

  const getFirebaseIdToken = async () => {
    if (!auth?.currentUser || auth.currentUser.isAnonymous) return null;
    try {
      return await auth.currentUser.getIdToken();
    } catch {
      return null;
    }
  };

  const handleGenerate = async (overrideText = null) => {
    if (loading) return;
    setErrorMsg('');
    setAppliedMsg('');

    if (!aiEndpoint) {
      setErrorMsg(
        'AI endpoint (VITE_AI_ENDPOINT) is not configured yet. Set VITE_AI_ENDPOINT in .env to enable AI Assistant.'
      );
      return;
    }

    const trimmed = (typeof overrideText === 'string' ? overrideText : input).trim();
    if (!trimmed) {
      setErrorMsg('Please enter some text before sending.');
      return;
    }
    if (trimmed.length > MAX_CHARS) {
      setErrorMsg(`Please keep input under ${MAX_CHARS} characters.`);
      return;
    }

    const idToken = await getFirebaseIdToken();
    if (!idToken) {
      setErrorMsg('Authentication required: please sign in to use AI Assistant.');
      return;
    }

    setLoading(true);
    if (mode !== 'chat') {
      setResultText('');
      setParsedRows([]);
    }

    const recentHistory = mode === 'chat' ? chatHistory.slice(-6) : [];
    if (mode === 'chat') {
      setInput('');
      setChatHistory((prev) => [...prev, { role: 'user', text: trimmed }]);
    }

    try {
      const res = await fetch(aiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`
        },
        body: JSON.stringify({
          mode,
          input: trimmed,
          language,
          wingName: wingName || contextLabel || '',
          history: recentHistory
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok === false) {
        setErrorMsg(data.error || `AI request failed (${res.status}).`);
        return;
      }

      if (mode === 'parse-list') {
        setParsedRows(Array.isArray(data.rows) ? data.rows : []);
      } else if (mode === 'chat') {
        const reply = String(data.text || '');
        setChatHistory((prev) => [...prev, { role: 'model', text: reply }]);
      } else {
        setResultText(String(data.text || ''));
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Could not reach AI Assistant endpoint.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-[76px] md:bottom-5 right-4 md:right-5 z-50 flex flex-col items-end gap-3">
      {/* Compact Chat/Drawer Popover */}
      {open && (
        <div className="w-[calc(100vw-24px)] sm:w-[420px] max-h-[78vh] md:max-h-[82vh] flex flex-col rounded-2xl bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.1] shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-2">
          {/* Popover Header */}
          <div className={`px-4 py-3 bg-gradient-to-r ${config.accentGradient} text-white flex items-center justify-between gap-2 shrink-0`}>
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-amber-300" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <span className="truncate">{config.title}</span>
                  <span className="text-[9.5px] px-1.5 py-0.5 rounded-full bg-amber-400 text-[#0F2A4A] font-extrabold shrink-0">
                    AI
                  </span>
                </div>
                <p className="text-[10.5px] text-teal-100 truncate">
                  {headerSubtitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer shrink-0"
              aria-label={`Close ${config.title}`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Popover Body */}
          <div className="p-3.5 overflow-y-auto space-y-3">
            {!aiEndpoint && (
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Set <code>VITE_AI_ENDPOINT</code> in <code>.env</code> to enable AI assistance.
                </span>
              </div>
            )}

            {/* Role-Specific Mode Tabs */}
            <div className={`grid ${gridColsClass} gap-1.5`}>
              {modes.map((m) => {
                const Icon = m.icon;
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setMode(m.id);
                      setErrorMsg('');
                      setResultText('');
                      setParsedRows([]);
                    }}
                    className={`min-h-[36px] px-1.5 py-1 rounded-xl text-[10.5px] font-semibold inline-flex items-center justify-center gap-1 border transition cursor-pointer ${
                      active
                        ? 'bg-[#0E7C86] border-[#0E7C86] text-white'
                        : 'bg-slate-50 dark:bg-[#0B1320] border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-3 h-3 shrink-0" />
                    <span className="truncate">{m.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Malayalam / English Toggle */}
            {mode !== 'parse-list' && (
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Language
                </span>
                <div className="inline-flex rounded-xl bg-slate-100 dark:bg-[#0B1320] p-0.5 border border-slate-200 dark:border-white/[0.08]">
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
              </div>
            )}

            {/* Quick Starter Chips for Ask AI */}
            {mode === 'chat' && chatHistory.length === 0 && quickPrompts.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {quickPrompts.map((promptText, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={loading}
                    onClick={() => handleGenerate(promptText)}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0B1320] hover:bg-teal-50 dark:hover:bg-teal-950/40 border border-slate-200 dark:border-white/[0.1] text-[11px] text-slate-700 dark:text-slate-200 text-left transition cursor-pointer disabled:opacity-50"
                  >
                    {promptText}
                  </button>
                ))}
              </div>
            )}

            {/* Chat Conversation History */}
            {mode === 'chat' && chatHistory.length > 0 && (
              <div className="max-h-52 overflow-y-auto space-y-2 p-2.5 rounded-xl bg-slate-50 dark:bg-[#0B1320] border border-slate-200 dark:border-white/[0.08]">
                {chatHistory.map((turn, idx) => (
                  <div
                    key={idx}
                    className={`flex ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[88%] px-3 py-2 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
                        turn.role === 'user'
                          ? 'bg-[#0E7C86] text-white rounded-br-xs'
                          : 'bg-white dark:bg-[#0F1B2B] text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-white/[0.08] rounded-bl-xs'
                      }`}
                    >
                      {turn.text}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Input Textarea */}
            <div className="space-y-1.5">
              <textarea
                rows={mode === 'chat' ? 2 : 3}
                maxLength={MAX_CHARS}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (mode === 'chat' && e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleGenerate();
                  }
                }}
                placeholder={language === 'ml' ? activeModeMeta?.placeholderMl : activeModeMeta?.placeholderEn}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B1320] text-xs text-slate-900 dark:text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#0E7C86]/40"
              />
              <div className="flex items-center justify-between text-[10.5px] text-slate-400">
                <span>{input.length} / {MAX_CHARS}</span>
                <div className="flex items-center gap-1.5">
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
                    onClick={() => handleGenerate()}
                    className="min-h-[36px] px-3.5 py-1 rounded-xl bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Thinking...</span>
                      </>
                    ) : mode === 'chat' ? (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>Ask</span>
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
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-[11px] text-rose-700 dark:text-rose-300 flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {appliedMsg && (
              <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{appliedMsg}</span>
              </div>
            )}

            {/* Output for Static Helper Modes */}
            {mode !== 'chat' && mode !== 'parse-list' && resultText && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B1320] border border-slate-200 dark:border-white/[0.1] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#0E7C86] dark:text-teal-300">
                    {activeModeMeta?.label || 'Result'}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleCopyText(resultText)}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.1] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleClear}
                      className="px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs text-slate-800 dark:text-slate-100 leading-relaxed">
                  {resultText}
                </pre>
              </div>
            )}

            {/* Preview Table for Parse List */}
            {mode === 'parse-list' && parsedRows.length > 0 && (
              <div className="rounded-xl border border-slate-200 dark:border-white/[0.1] space-y-2 p-2.5 bg-slate-50 dark:bg-[#0B1320]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#0F2A4A] dark:text-white">
                    Extracted ({parsedRows.length})
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleCopyText(JSON.stringify(parsedRows, null, 2))}
                      className="px-2 py-1 rounded-lg bg-white dark:bg-[#0F1B2B] border border-slate-200 dark:border-white/[0.1] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyRows}
                      className="px-2.5 py-1 rounded-lg bg-[#0E7C86] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      <span>Apply</span>
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0F1B2B]">
                  <table className="w-full text-[11px] text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700">
                        <th className="p-1.5 w-7 text-center">#</th>
                        <th className="p-1.5">Name</th>
                        <th className="p-1.5">Class</th>
                        <th className="p-1.5">ID</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {parsedRows.map((row, idx) => (
                        <tr key={idx}>
                          <td className="p-1.5 text-center text-slate-400 tabular-nums">{idx + 1}</td>
                          <td className="p-1.5 font-semibold text-[#0F2A4A] dark:text-white">{row.name || '—'}</td>
                          <td className="p-1.5 text-slate-600 dark:text-slate-300">{row.class || '—'}</td>
                          <td className="p-1.5 font-mono text-slate-600 dark:text-slate-300">{row.chestNo || row.id || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Robot Assistant Button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`w-12 h-12 md:w-13 md:h-13 rounded-full bg-gradient-to-br ${config.accentGradient} text-white shadow-xl hover:shadow-2xl border-2 border-white/80 dark:border-slate-700 flex items-center justify-center transition transform hover:scale-105 active:scale-95 cursor-pointer`}
        title={config.title}
        aria-label={`Open ${config.title}`}
      >
        {open ? <X className="w-5 h-5" /> : <Bot className="w-6 h-6" />}
      </button>
    </div>
  );
};

export const AIAssistant = AIWingAssistant;
export default AIAssistant;

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { QrCode, Check, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { Sheet, Card, ListRow, Tag, EmptyState } from '@/components/ui';
import { toTitleCase } from '@/utils/format';

/**
 * One-hand mobile-fast Spot Registration Bottom Sheet:
 * - Autofocused CIC / name search across cached student list
 * - Keeps sheet open after registering for continuous rapid desk entry
 * - Optional fee collection (Cash / UPI) or add as pending due
 * - Optional mark-present flag for walk-in check-ins
 * - Override cap toggle when permitted (Chairman / Secretary / Admin)
 */
export const SpotRegistrationSheet = ({
  isOpen,
  onClose,
  program,
  students = [],
  classesMap = {},
  sectionsMap = {},
  canOverrideLimits = false,
  canCollectFee = false,
  canToggleSpot = false,
  actorName = 'Official',
  initialPreselectedStudent = null,
  initialMarkPresent = false,
  onSpotRegister,
  onToggleSpot,
  onOpenQrScan
}) => {
  const inputRef = useRef(null);
  const [search, setSearch] = useState('');
  const [collectNow, setCollectNow] = useState(true);
  const [paymentMode, setPaymentMode] = useState('cash');
  const [paymentReference, setPaymentReference] = useState('');
  const [overrideLimit, setOverrideLimit] = useState(false);
  const [markPresentAlso, setMarkPresentAlso] = useState(Boolean(initialMarkPresent));
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [prevOpen, setPrevOpen] = useState(isOpen);
  if (isOpen !== prevOpen) {
    setPrevOpen(isOpen);
    if (isOpen) {
      setMarkPresentAlso(Boolean(initialMarkPresent));
      setSearch(initialPreselectedStudent?.cicNo || initialPreselectedStudent?.name || '');
      setErrorMsg('');
    }
  }

  useEffect(() => {
    if (!isOpen) return undefined;
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 150);
    return () => clearTimeout(timer);
  }, [isOpen]);

  const registered = useMemo(
    () => (Array.isArray(program?.registeredStudents) ? program.registeredStudents : []),
    [program]
  );

  const registeredSet = useMemo(() => {
    const s = new Set();
    registered.forEach((r) => {
      if (r.studentId) s.add(r.studentId);
      if (r.cicNo) s.add(String(r.cicNo).toLowerCase());
    });
    return s;
  }, [registered]);

  const cap = Number(program?.maxRegistrations) || 0;
  const slotsLeft = cap > 0 ? Math.max(0, cap - registered.length) : null;
  const entryFee = Number(program?.entryFee) || 0;
  const allowedSections = Array.isArray(program?.allowedSections) ? program.allowedSections : [];
  const isCompletedOrLocked = program?.status === 'completed' || program?.status === 'locked';
  const onlineOpen = program?.isRegistrationOpen !== false && !isCompletedOrLocked;
  const spotDeskReady = !isCompletedOrLocked && (Boolean(program?.spotRegistrationOpen) || Boolean(canToggleSpot));

  const matches = useMemo(() => {
    const q = search.toLowerCase().trim();
    const list = (students || []).filter((st) => {
      if (!q) return true;
      return (
        String(st.cicNo || '').toLowerCase().includes(q) ||
        (st.name || '').toLowerCase().includes(q)
      );
    });
    return list.slice(0, 20);
  }, [students, search]);

  const handleRegisterStudent = async (st) => {
    if (!program || busyId) return;
    setBusyId(st.id);
    setErrorMsg('');
    try {
      await onSpotRegister?.(program.id, st, {
        actor: actorName,
        collectNow: entryFee > 0 && canCollectFee ? collectNow : false,
        paymentMode,
        paymentReference,
        overrideLimit: canOverrideLimits && overrideLimit,
        markPresentAlso,
        autoEnableSpot: Boolean(canToggleSpot)
      });
      setToast(`Registered ${toTitleCase(st.name)}${markPresentAlso ? ' + Marked present' : ''}`);
      setPaymentReference('');
      setTimeout(() => setToast(''), 2800);
      inputRef.current?.focus();
    } catch (err) {
      setErrorMsg(err?.message || 'Could not register student.');
    } finally {
      setBusyId(null);
    }
  };

  if (!program) return null;

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title="Spot registration"
      subtitle={`${program.title}${slotsLeft !== null ? ` • ${slotsLeft} slots left` : ''}`}
    >
      <div className="space-y-3.5 text-[13px]">
        {/* Status Strip distinguishing Online Student Reg from Spot Desk */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[10px] bg-slate-50 dark:bg-white/[0.03] border border-[#E2E8F0] dark:border-white/[0.08] text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <Tag variant={onlineOpen ? 'teal' : 'grey'}>
              {onlineOpen ? 'Online reg: Open' : 'Online reg: Closed (students)'}
            </Tag>
            <Tag variant={spotDeskReady ? 'success' : 'danger'}>
              {isCompletedOrLocked
                ? 'Spot: Locked'
                : program?.spotRegistrationOpen
                  ? 'Spot desk: Open'
                  : canToggleSpot
                    ? 'Spot desk: Ready'
                    : 'Spot desk: Off'}
            </Tag>
          </div>
          {!isCompletedOrLocked && !program?.spotRegistrationOpen && canToggleSpot && onToggleSpot && (
            <button
              type="button"
              onClick={() => onToggleSpot(program.id, true, actorName)}
              className="text-xs font-medium text-[#0E7C86] hover:underline cursor-pointer"
            >
              Keep spot open
            </button>
          )}
        </div>

        {/* Inline Toast & Error */}
        {toast && (
          <div className="px-3 py-2 rounded-[10px] bg-[#E8F6EE] text-[#16A34A] dark:bg-emerald-500/15 dark:text-emerald-300 text-xs font-medium flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast}</span>
          </div>
        )}
        {errorMsg && (
          <div className="px-3 py-2 rounded-[10px] bg-[#FDECEC] text-[#DC2626] dark:bg-rose-500/15 dark:text-rose-300 text-xs font-medium flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Autofocus Search + Scan Button */}
        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search CIC number or student name..."
            className="flex-1 px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1] focus:outline-none focus:border-[#0E7C86]"
          />
          {onOpenQrScan && (
            <button
              type="button"
              onClick={onOpenQrScan}
              className="min-h-[44px] px-3.5 rounded-[10px] border border-[#E2E8F0] dark:border-white/[0.1] text-[#0F2A4A] dark:text-slate-100 font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <QrCode className="w-4 h-4 text-[#0E7C86]" />
              <span>Scan</span>
            </button>
          )}
        </div>

        {/* Options Strip: Mark Present / Optional Spot Fee / Limit Override */}
        <div className="p-3 rounded-[10px] bg-slate-50 dark:bg-white/[0.03] border border-[#E2E8F0] dark:border-white/[0.08] space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={markPresentAlso}
                onChange={(e) => setMarkPresentAlso(e.target.checked)}
              />
              <span>Mark present immediately</span>
            </label>

            {canOverrideLimits && slotsLeft === 0 && (
              <label className="inline-flex items-center gap-2 cursor-pointer text-[#D97706]">
                <input
                  type="checkbox"
                  checked={overrideLimit}
                  onChange={(e) => setOverrideLimit(e.target.checked)}
                />
                <span>Override slot limit (logged)</span>
              </label>
            )}
          </div>

          {entryFee > 0 && (
            <div className="pt-2 border-t border-[#E2E8F0] dark:border-white/[0.08] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[#0F2A4A] dark:text-slate-100 tabular-nums">
                  Entry fee: ₹{entryFee}
                </span>
                {canCollectFee ? (
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={collectNow}
                      onChange={(e) => setCollectNow(e.target.checked)}
                    />
                    <span>Collected now</span>
                  </label>
                ) : (
                  <Tag variant="warning">Added to student dues</Tag>
                )}
              </div>

              {canCollectFee && collectNow && (
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value)}
                    className="px-2.5 py-2 min-h-[38px] rounded-[8px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
                  >
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="bank">Bank transfer</option>
                  </select>
                  <input
                    type="text"
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="UPI / ref (optional)"
                    className="px-2.5 py-2 min-h-[38px] rounded-[8px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Instant Student Matches */}
        {matches.length === 0 ? (
          <EmptyState title="No students found matching search" />
        ) : (
          <Card noPadding divided>
            {matches.map((st) => {
              const cls = classesMap[st.classId];
              const secId = st.sectionId || cls?.sectionId || '';
              const secName = sectionsMap[secId]?.name || secId || '';
              const isAlready =
                registeredSet.has(st.id) ||
                (st.cicNo && registeredSet.has(String(st.cicNo).toLowerCase()));
              const sectionBlocked =
                allowedSections.length > 0 && (!secId || !allowedSections.includes(secId));
              const isBusy = busyId === st.id;

              return (
                <ListRow
                  key={st.id}
                  avatarName={st.name}
                  avatarPhoto={st.photoUrl}
                  title={toTitleCase(st.name)}
                  subtitle={[
                    st.cicNo ? `CIC ${st.cicNo}` : null,
                    cls?.name || st.className,
                    secName
                  ]
                    .filter(Boolean)
                    .join(' - ')}
                  showChevron={false}
                  action={
                    isAlready ? (
                      <Tag variant="success" icon={Check}>
                        Registered
                      </Tag>
                    ) : sectionBlocked ? (
                      <Tag variant="grey">Section blocked</Tag>
                    ) : !spotDeskReady ? (
                      <Tag variant="grey">{isCompletedOrLocked ? 'Completed' : 'Spot closed'}</Tag>
                    ) : (
                      <button
                        type="button"
                        disabled={Boolean(busyId)}
                        onClick={() => handleRegisterStudent(st)}
                        className="min-h-[44px] px-3.5 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50"
                      >
                        {isBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>Register</span>
                      </button>
                    )
                  }
                />
              );
            })}
          </Card>
        )}
      </div>
    </Sheet>
  );
};

export default SpotRegistrationSheet;

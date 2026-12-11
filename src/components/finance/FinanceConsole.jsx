import React, { useState, useMemo } from 'react';
import {
  Plus,
  Download,
  Share2,
  Ban,
  Bell,
  Users,
  Check,
  CheckCircle2,
  AlertCircle,
  Printer
} from 'lucide-react';
import {
  Hero,
  Card,
  ListRow,
  Tag,
  SectionHeader,
  SegmentedControl,
  DataTable,
  Sheet,
  EmptyState
} from '@/components/ui';
import { toTitleCase } from '@/utils/format';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import {
  getEffectivePermissions,
  getUserWingIds,
  isTreasurerUser,
  isChairmanOrSecretary
} from '../../config/permissions';
import { UnionFundAccountBook } from '../fund/UnionFundAccountBook';
import {
  downloadPaymentReceiptPdf,
  shareReceiptToWhatsApp,
  exportRowsToExcel,
  exportTableToPdf
} from '../../services/paymentsService';
import { getEffectiveStudentSectionId, getSectionDisplayName } from '../../utils/classSection';
import { printHtmlDocument } from '../../utils/printHelper';

const getClassSortOrder = (className) => {
  const m = String(className || '').match(/(\d+)/);
  return m ? Number(m[1]) : 999;
};

export const FinanceConsole = ({
  embedded = false,
  onBack = null,
  initialTab = 'payments'
}) => {
  const { currentUser } = useAuth();
  const {
    payments = [],
    subscriptions = [],
    dues = [],
    fees = [],
    students = [],
    classes = [],
    sections = [],
    classesMap = {},
    wings = [],
    wingPrograms = [],
    summits = [],
    unionOfficials = [],
    settings = {},
    recordPayment,
    bulkRecordPaymentsByClass,
    voidPayment,
    createFee,
    assignFeeDues,
    sendDueReminder,
    loadMorePayments
  } = useApp();

  const perms = useMemo(
    () => getEffectivePermissions(currentUser, settings, unionOfficials),
    [currentUser, settings, unionOfficials]
  );
  const myWingIds = useMemo(
    () => getUserWingIds(currentUser, wings, unionOfficials),
    [currentUser, wings, unionOfficials]
  );

  const isTreasurer =
    currentUser?.role === 'treasurer' ||
    currentUser?.positionId === 'treasurer' ||
    currentUser?.unionOfficial?.positionId === 'treasurer' ||
    String(currentUser?.designation || currentUser?.unionOfficial?.designation || '').toLowerCase().includes('treasur') ||
    isTreasurerUser(currentUser, unionOfficials);
  const canRecordAll = currentUser?.role === 'admin' || isTreasurer;
  const canRecordWing = false;
  const canRecord = canRecordAll;
  const canManage = currentUser?.role === 'admin' || isTreasurer;

  const wingsMap = useMemo(() => Object.fromEntries((wings || []).map((w) => [w.id, w])), [wings]);
  const [todayStr] = useState(() => new Date().toISOString().split('T')[0]);
  const monthPrefix = todayStr.slice(0, 7);

  const cleanSubscriptions = useMemo(() => {
    return (subscriptions || []).filter((s) => {
      if (!s || s.isDemo || s.id?.startsWith('demo')) return false;
      if (['rec_2601', 'rec_2602', 'rec_2603', 'rec_2604', 'rec_2605'].includes(s.id)) return false;
      return true;
    });
  }, [subscriptions]);

  const subscriptionTarget = Number(settings?.studentSubscriptionTarget || settings?.annualSubscriptionAmount) || 1000;

  const canViewAllFinance =
    currentUser?.role === 'admin' ||
    isTreasurer;

  // Scope visible payments & dues for wing convenors vs full view
  const scopedPayments = useMemo(() => {
    const subAsPayments = canViewAllFinance
      ? cleanSubscriptions.map((s) => ({
          id: s.id,
          receiptNo: s.receiptNo || 'SUB',
          studentId: s.studentId,
          studentName: s.studentName || (students || []).find((st) => st.id === s.studentId)?.name || 'Student',
          cicNo: s.studentCic || s.cicNo || '',
          className: s.className || classesMap[(students || []).find((st) => st.id === s.studentId)?.classId]?.name || '',
          amount: Number(s.amount || 0),
          purpose: s.remarks || 'Annual Union Subscription',
          date: s.date || s.createdAt?.slice(0, 10) || '',
          status: s.status || 'paid',
          mode: s.paymentMode || s.mode || 'Cash',
          wingId: ''
        }))
      : [];
    const merged = [...(payments || [])];
    const seenIds = new Set(merged.map((p) => p.id));
    subAsPayments.forEach((sp) => {
      if (!seenIds.has(sp.id)) merged.push(sp);
    });

    if (canViewAllFinance) {
      return merged;
    }
    if (perms.viewPayments === 'own_wing') {
      return merged.filter((p) => p.wingId && myWingIds.includes(p.wingId));
    }
    return [];
  }, [payments, cleanSubscriptions, students, classesMap, canViewAllFinance, perms.viewPayments, myWingIds]);

  // Build real-time Student Subscription Dues for every enrolled student from Firestore
  const studentSubscriptionDues = useMemo(() => {
    if (!canViewAllFinance) return [];

    return (students || []).map((st) => {
      const subPaid = cleanSubscriptions
        .filter((s) => s.status !== 'void' && (s.studentId === st.id || (st.cicNo && String(s.studentCic || s.cicNo) === String(st.cicNo))))
        .reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
      const payPaid = (payments || [])
        .filter((p) => p.status !== 'void' && !p.dueId && (p.studentId === st.id || (st.cicNo && String(p.cicNo) === String(st.cicNo))) && /subscription|annual/i.test(p.purpose || ''))
        .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

      const paidAmount = Math.min(subscriptionTarget, subPaid + payPaid);
      const pendingAmount = Math.max(0, subscriptionTarget - (subPaid + payPaid));
      const classObj = classesMap[st.classId];
      const className = classObj?.name || st.className || 'Unassigned';
      const secId = getEffectiveStudentSectionId(st, classesMap);
      const sectionName = getSectionDisplayName(secId, sections);

      return {
        id: `sub_due_${st.id}`,
        feeId: 'annual_subscription',
        feeName: `Annual Union Subscription (₹${subscriptionTarget.toLocaleString('en-IN')})`,
        studentId: st.id,
        studentName: st.name || 'Student',
        cicNo: st.cicNo || '',
        classId: st.classId || '',
        className,
        classOrder: getClassSortOrder(className),
        sectionName,
        targetAmount: subscriptionTarget,
        paidAmount,
        amount: pendingAmount > 0 ? pendingAmount : subscriptionTarget,
        pendingAmount,
        status: pendingAmount > 0 ? 'pending' : 'paid',
        isSubscriptionDue: true,
        wingId: ''
      };
    });
  }, [students, cleanSubscriptions, payments, subscriptionTarget, classesMap, sections, canViewAllFinance]);

  const scopedDues = useMemo(() => {
    const manualDues = canViewAllFinance
      ? (dues || [])
      : perms.viewPayments === 'own_wing'
        ? (dues || []).filter((d) => d.wingId && myWingIds.includes(d.wingId))
        : [];

    const enrichedManual = manualDues.map((d) => {
      const st = (students || []).find((s) => s.id === d.studentId);
      const className = classesMap[d.classId || st?.classId]?.name || d.className || st?.className || 'Unassigned';
      const secId = st ? getEffectiveStudentSectionId(st, classesMap) : '';
      const sectionName = secId ? getSectionDisplayName(secId, sections) : '';
      return {
        ...d,
        classId: d.classId || st?.classId || '',
        className,
        classOrder: getClassSortOrder(className),
        sectionName,
        cicNo: d.cicNo || st?.cicNo || '',
        pendingAmount: d.status === 'pending' ? Number(d.amount || 0) : 0,
        paidAmount: d.status === 'paid' ? Number(d.amount || 0) : 0
      };
    });

    const combined = canViewAllFinance ? [...studentSubscriptionDues, ...enrichedManual] : enrichedManual;
    return combined.sort((a, b) => {
      if ((a.classOrder ?? 999) !== (b.classOrder ?? 999)) return (a.classOrder ?? 999) - (b.classOrder ?? 999);
      const cicA = String(a.cicNo || '');
      const cicB = String(b.cicNo || '');
      if (cicA !== cicB) return cicA.localeCompare(cicB, undefined, { numeric: true });
      return String(a.studentName || '').localeCompare(String(b.studentName || ''));
    });
  }, [dues, studentSubscriptionDues, students, classesMap, sections, canViewAllFinance, perms.viewPayments, myWingIds]);

  const paidList = useMemo(() => scopedPayments.filter((p) => p.status !== 'void'), [scopedPayments]);
  const collectedToday = useMemo(
    () => paidList.filter((p) => (p.date || p.createdAt?.slice(0, 10)) === todayStr).reduce((s, p) => s + (Number(p.amount) || 0), 0),
    [paidList, todayStr]
  );
  const collectedMonth = useMemo(
    () => paidList.filter((p) => String(p.date || p.createdAt || '').startsWith(monthPrefix)).reduce((s, p) => s + (Number(p.amount) || 0), 0),
    [paidList, monthPrefix]
  );
  const pendingDuesList = useMemo(() => scopedDues.filter((d) => d.status === 'pending'), [scopedDues]);
  const pendingTotal = useMemo(
    () => pendingDuesList.reduce((s, d) => s + (Number(d.amount) || 0), 0),
    [pendingDuesList]
  );

  const [tab, setTab] = useState(initialTab); // payments | bulk | dues | ledger | reports
  const [toast, setToast] = useState('');
  const [errToast, setErrToast] = useState('');

  // Record Single Payment Sheet State
  const [recordOpen, setRecordOpen] = useState(false);
  const [recSearch, setRecSearch] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [selectedDueId, setSelectedDueId] = useState('');
  const [selectedFeeId, setSelectedFeeId] = useState('');
  const [recPurpose, setRecPurpose] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recWingId, setRecWingId] = useState(() => (canRecordWing && !canRecordAll ? myWingIds[0] || '' : ''));
  const [recMode, setRecMode] = useState('cash');
  const [recRef, setRecRef] = useState('');
  const [recDate, setRecDate] = useState(todayStr);
  const [lastReceipt, setLastReceipt] = useState(null);

  // Void Sheet State
  const [voidTarget, setVoidTarget] = useState(null);
  const [voidReason, setVoidReason] = useState('');
  const [createReplacement, setCreateReplacement] = useState(false);
  const [replacementAmount, setReplacementAmount] = useState('');
  const [replacementMode, setReplacementMode] = useState('cash');

  // Create Fee Sheet State
  const [feeModalOpen, setFeeModalOpen] = useState(false);
  const [feeForm, setFeeForm] = useState({
    name: '',
    amount: '',
    scope: 'union',
    wingId: '',
    programId: '',
    summitId: '',
    classId: '',
    dueDate: todayStr,
    assignNow: true
  });

  // Bulk by Class State
  const [bulkClassId, setBulkClassId] = useState(() => classes[0]?.id || '');
  const [bulkFeeId, setBulkFeeId] = useState('');
  const [bulkPurpose, setBulkPurpose] = useState('Union subscription');
  const [bulkAmount, setBulkAmount] = useState('100');
  const [bulkMode, setBulkMode] = useState('cash');
  const [bulkDate, setBulkDate] = useState(todayStr);
  const [bulkCheckedIds, setBulkCheckedIds] = useState([]);

  // Report breakdown switcher
  const [reportView, setReportView] = useState('day'); // day | wing | purpose | class | closing

  // Dues filter
  const [dueStatusFilter, setDueStatusFilter] = useState('pending');
  const [dueFeeFilter, setDueFeeFilter] = useState('all');
  const [dueClassFilter, setDueClassFilter] = useState('all');

  const actorName = currentUser?.name || currentUser?.username || 'Treasurer';

  const notifyOk = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };
  const notifyErr = (msg) => {
    setErrToast(msg);
    setTimeout(() => setErrToast(''), 3500);
  };

  const studentMatches = useMemo(() => {
    const q = recSearch.toLowerCase().trim();
    if (!q) return (students || []).slice(0, 10);
    return (students || [])
      .filter(
        (s) =>
          (s.name || '').toLowerCase().includes(q) ||
          String(s.cicNo || '').toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [students, recSearch]);

  const studentPendingDues = useMemo(() => {
    if (!selectedStudent) return [];
    return pendingDuesList.filter((d) => d.studentId === selectedStudent.id);
  }, [selectedStudent, pendingDuesList]);

  const handleOpenRecordForDue = (due) => {
    const st = (students || []).find((s) => s.id === due.studentId) || {
      id: due.studentId,
      name: due.studentName,
      cicNo: due.cicNo,
      classId: due.classId
    };
    setSelectedStudent(st);
    setSelectedDueId(due.isSubscriptionDue ? '' : due.id);
    setSelectedFeeId(due.isSubscriptionDue ? '' : (due.feeId || ''));
    setRecPurpose(due.isSubscriptionDue ? 'Annual Union Subscription' : (due.feeName || 'Union fee'));
    setRecAmount(String(due.pendingAmount ?? due.amount ?? ''));
    setRecWingId(due.wingId || (canRecordWing && !canRecordAll ? myWingIds[0] || '' : ''));
    setRecMode('cash');
    setRecRef('');
    setRecDate(todayStr);
    setLastReceipt(null);
    setRecordOpen(true);
  };

  const handleSubmitPayment = async (e) => {
    e.preventDefault();
    if (!selectedStudent) {
      notifyErr('Select a student first.');
      return;
    }
    try {
      const created = await recordPayment({
        studentId: selectedStudent.id,
        studentName: selectedStudent.name,
        cicNo: selectedStudent.cicNo || '',
        className: classesMap[selectedStudent.classId]?.name || selectedStudent.className || '',
        feeId: selectedFeeId,
        dueId: selectedDueId,
        purpose: recPurpose.trim() || 'Union fee',
        amount: Number(recAmount),
        wingId: canRecordWing && !canRecordAll ? myWingIds[0] || recWingId : recWingId,
        mode: recMode,
        reference: recRef.trim(),
        date: recDate,
        actor: actorName
      });
      setLastReceipt(created);
      notifyOk(`Recorded ${created.receiptNo} (₹${created.amount})`);
    } catch (err) {
      notifyErr(err?.message || 'Failed to record payment.');
    }
  };

  const handleConfirmVoid = async (e) => {
    e.preventDefault();
    if (!voidTarget || !voidReason.trim()) return;
    try {
      await voidPayment(voidTarget.id, voidReason.trim(), actorName, {
        replacementData: createReplacement
          ? {
              purpose: voidTarget.purpose,
              amount: Number(replacementAmount) || voidTarget.amount,
              wingId: voidTarget.wingId,
              mode: replacementMode,
              date: todayStr
            }
          : null
      });
      notifyOk(`Voided ${voidTarget.receiptNo}${createReplacement ? ' & issued new receipt' : ''}`);
      setVoidTarget(null);
      setVoidReason('');
      setCreateReplacement(false);
    } catch (err) {
      notifyErr(err?.message || 'Failed to void payment.');
    }
  };

  const handleCreateFeeSubmit = async (e) => {
    e.preventDefault();
    if (!feeForm.name.trim() || !Number(feeForm.amount)) return;
    let targetIds = [];
    if (feeForm.assignNow) {
      if (feeForm.scope === 'union') {
        targetIds = (students || []).map((s) => s.id);
      } else if (feeForm.scope === 'class' && feeForm.classId) {
        targetIds = (students || []).filter((s) => s.classId === feeForm.classId).map((s) => s.id);
      } else if (feeForm.scope === 'wing' && feeForm.wingId) {
        const w = (wings || []).find((x) => x.id === feeForm.wingId);
        targetIds = Array.isArray(w?.memberIds) ? w.memberIds : [];
      } else if (feeForm.scope === 'program' && feeForm.programId) {
        const pr = (wingPrograms || []).find((x) => x.id === feeForm.programId);
        targetIds = (pr?.registeredStudents || []).map((r) => r.studentId).filter(Boolean);
      }
    }
    try {
      await createFee(feeForm, targetIds, actorName);
      notifyOk(`Fee "${feeForm.name}" created${targetIds.length ? ` & assigned to ${targetIds.length}` : ''}`);
      setFeeModalOpen(false);
      setFeeForm({
        name: '',
        amount: '',
        scope: 'union',
        wingId: '',
        programId: '',
        summitId: '',
        classId: '',
        dueDate: todayStr,
        assignNow: true
      });
    } catch (err) {
      notifyErr(err?.message || 'Failed to create fee.');
    }
  };

  const bulkClassStudents = useMemo(
    () => (students || []).filter((s) => !bulkClassId || s.classId === bulkClassId),
    [students, bulkClassId]
  );

  const handleBulkSave = async () => {
    if (bulkCheckedIds.length === 0) return;
    try {
      const created = await bulkRecordPaymentsByClass({
        studentIds: bulkCheckedIds,
        feeId: bulkFeeId,
        purpose: bulkPurpose.trim() || 'Union fee',
        amount: Number(bulkAmount),
        mode: bulkMode,
        date: bulkDate,
        actor: actorName
      });
      setBulkCheckedIds([]);
      notifyOk(`Recorded ${created.length} class payments`);
    } catch (err) {
      notifyErr(err?.message || 'Bulk collection failed.');
    }
  };

  // Collection Reports aggregation
  const reportData = useMemo(() => {
    const groupSum = (keyFn, labelFn) => {
      const map = new Map();
      paidList.forEach((p) => {
        const k = keyFn(p);
        if (!map.has(k)) {
          map.set(k, { id: k, label: labelFn(p), count: 0, amount: 0 });
        }
        const entry = map.get(k);
        entry.count += 1;
        entry.amount += Number(p.amount) || 0;
      });
      return Array.from(map.values()).sort((a, b) => b.amount - a.amount);
    };

    if (reportView === 'closing') {
      const todayItems = paidList.filter((p) => (p.date || p.createdAt?.slice(0, 10)) === todayStr);
      const map = new Map();
      todayItems.forEach((p) => {
        const k = `${String(p.mode || 'cash').toUpperCase()} • ${p.collectedBy || 'Collector'}`;
        if (!map.has(k)) map.set(k, { id: k, label: k, count: 0, amount: 0 });
        const row = map.get(k);
        row.count += 1;
        row.amount += Number(p.amount) || 0;
      });
      return Array.from(map.values());
    }
    if (reportView === 'wing') {
      return groupSum(
        (p) => p.wingId || 'general',
        (p) => wingsMap[p.wingId]?.name || 'Union General'
      );
    }
    if (reportView === 'purpose') {
      return groupSum((p) => p.purpose || 'Union fee', (p) => p.purpose || 'Union fee');
    }
    if (reportView === 'class') {
      return groupSum(
        (p) => p.className || 'Unassigned',
        (p) => p.className || 'Unassigned'
      );
    }
    return groupSum(
      (p) => p.date || p.createdAt?.slice(0, 10) || 'Unknown',
      (p) => p.date || p.createdAt?.slice(0, 10) || 'Unknown'
    );
  }, [paidList, reportView, todayStr, wingsMap]);

  const orderedClassOptions = useMemo(() => {
    const map = new Map();
    (classes || []).forEach((c) => {
      if (c?.id) {
        map.set(c.id, {
          id: c.id,
          name: c.name || c.id,
          order: getClassSortOrder(c.name || c.id)
        });
      }
    });
    studentSubscriptionDues.forEach((d) => {
      const key = d.classId || d.className;
      if (key && !map.has(key)) {
        map.set(key, { id: key, name: d.className || key, order: d.classOrder ?? 999 });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  }, [classes, studentSubscriptionDues]);

  const classWiseSummary = useMemo(() => {
    const map = new Map();
    studentSubscriptionDues.forEach((d) => {
      const key = d.classId || d.className || 'Unassigned';
      if (!map.has(key)) {
        map.set(key, {
          classId: key,
          className: d.className || 'Unassigned',
          sectionName: d.sectionName || '—',
          classOrder: d.classOrder ?? 999,
          totalStudents: 0,
          paidCount: 0,
          collectedAmount: 0,
          pendingCount: 0,
          pendingAmount: 0
        });
      }
      const row = map.get(key);
      row.totalStudents += 1;
      row.collectedAmount += Number(d.paidAmount || 0);
      row.pendingAmount += Number(d.pendingAmount || 0);
      if (d.status === 'paid') {
        row.paidCount += 1;
      } else {
        row.pendingCount += 1;
      }
    });
    const rows = Array.from(map.values()).sort(
      (a, b) => a.classOrder - b.classOrder || a.className.localeCompare(b.className)
    );
    const grandTotal = rows.reduce(
      (acc, r) => ({
        totalStudents: acc.totalStudents + r.totalStudents,
        paidCount: acc.paidCount + r.paidCount,
        collectedAmount: acc.collectedAmount + r.collectedAmount,
        pendingCount: acc.pendingCount + r.pendingCount,
        pendingAmount: acc.pendingAmount + r.pendingAmount
      }),
      { totalStudents: 0, paidCount: 0, collectedAmount: 0, pendingCount: 0, pendingAmount: 0 }
    );
    return { rows, grandTotal };
  }, [studentSubscriptionDues]);

  const filteredDues = useMemo(() => {
    const selectedClassObj = orderedClassOptions.find((c) => c.id === dueClassFilter);
    const selectedClassNameLower = selectedClassObj ? selectedClassObj.name.toLowerCase().trim() : '';
    return scopedDues.filter((d) => {
      if (dueStatusFilter !== 'all' && d.status !== dueStatusFilter) return false;
      if (dueFeeFilter !== 'all' && d.feeId !== dueFeeFilter) return false;
      if (dueClassFilter !== 'all') {
        const dNameLower = String(d.className || '').toLowerCase().trim();
        const matchesId = d.classId === dueClassFilter || d.className === dueClassFilter;
        const matchesName = selectedClassNameLower && dNameLower === selectedClassNameLower;
        if (!matchesId && !matchesName) return false;
      }
      return true;
    });
  }, [scopedDues, dueStatusFilter, dueFeeFilter, dueClassFilter, orderedClassOptions]);

  const handlePrintDuesReport = () => {
    const esc = (v) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const selectedClassLabel =
      dueClassFilter === 'all'
        ? 'All Classes'
        : orderedClassOptions.find((c) => c.id === dueClassFilter)?.name || dueClassFilter;

    const summaryRowsHtml = classWiseSummary.rows
      .map(
        (r) => `
      <tr>
        <td><strong>${esc(r.className)}</strong></td>
        <td>${esc(r.sectionName)}</td>
        <td style="text-align:center;">${r.totalStudents}</td>
        <td style="text-align:center;">${r.paidCount}</td>
        <td style="text-align:right; color:#15803d; font-weight:bold;">&#8377;${r.collectedAmount.toLocaleString('en-IN')}</td>
        <td style="text-align:center;">${r.pendingCount}</td>
        <td style="text-align:right; color:#b45309; font-weight:bold;">&#8377;${r.pendingAmount.toLocaleString('en-IN')}</td>
      </tr>`
      )
      .join('');

    const duesRowsHtml = filteredDues
      .map(
        (d, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td><strong>${esc(toTitleCase(d.studentName))}</strong></td>
        <td style="font-family:monospace;">${esc(d.cicNo || '—')}</td>
        <td>${esc(d.className || '—')}${d.sectionName ? ` &bull; ${esc(d.sectionName)}` : ''}</td>
        <td>${esc(d.feeName || 'Annual Union Subscription')}</td>
        <td style="text-align:right;">&#8377;${Number(d.paidAmount || 0).toLocaleString('en-IN')}</td>
        <td style="text-align:right; font-weight:bold; color:${d.status === 'pending' ? '#b45309' : '#15803d'};">&#8377;${Number(d.pendingAmount ?? d.amount ?? 0).toLocaleString('en-IN')}</td>
        <td style="text-align:center; font-weight:bold; color:${d.status === 'pending' ? '#b45309' : '#15803d'};">${esc(String(d.status || '').toUpperCase())}</td>
      </tr>`
      )
      .join('');

    const contentHtml = `
      <div style="font-family: system-ui, -apple-system, sans-serif; color:#0f172a; font-size:9.5pt;">
        <div style="border-bottom:2px solid #0E7C86; padding-bottom:8px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:flex-end;">
          <div>
            <h1 style="margin:0; font-size:14pt; color:#0F2A4A;">MUSF Union &bull; Treasurer Subscription &amp; Dues Report</h1>
            <p style="margin:2px 0 0; font-size:9pt; color:#475569;">Filter: ${esc(selectedClassLabel)} &bull; Status: ${esc(dueStatusFilter.toUpperCase())}</p>
          </div>
          <div style="font-size:8.5pt; color:#475569;">Date: ${esc(todayStr)}</div>
        </div>

        <h2 style="font-size:10.5pt; color:#0E7C86; margin:0 0 6px;">Class-Wise Subscription Summary</h2>
        <table style="width:100%; border-collapse:collapse; margin-bottom:16px; font-size:8.8pt;">
          <thead>
            <tr style="background:#0E7C86; color:#fff;">
              <th style="border:1px solid #cbd5e1; padding:6px; text-align:left;">Class</th>
              <th style="border:1px solid #cbd5e1; padding:6px; text-align:left;">Section</th>
              <th style="border:1px solid #cbd5e1; padding:6px; text-align:center;">Students</th>
              <th style="border:1px solid #cbd5e1; padding:6px; text-align:center;">Paid</th>
              <th style="border:1px solid #cbd5e1; padding:6px; text-align:right;">Collected (&#8377;)</th>
              <th style="border:1px solid #cbd5e1; padding:6px; text-align:center;">Pending</th>
              <th style="border:1px solid #cbd5e1; padding:6px; text-align:right;">Pending (&#8377;)</th>
            </tr>
          </thead>
          <tbody>
            ${summaryRowsHtml}
          </tbody>
          <tfoot>
            <tr style="background:#f1f5f9; font-weight:bold;">
              <td colspan="2" style="border:1px solid #cbd5e1; padding:6px;">Grand Total</td>
              <td style="border:1px solid #cbd5e1; padding:6px; text-align:center;">${classWiseSummary.grandTotal.totalStudents}</td>
              <td style="border:1px solid #cbd5e1; padding:6px; text-align:center;">${classWiseSummary.grandTotal.paidCount}</td>
              <td style="border:1px solid #cbd5e1; padding:6px; text-align:right; color:#15803d;">&#8377;${classWiseSummary.grandTotal.collectedAmount.toLocaleString('en-IN')}</td>
              <td style="border:1px solid #cbd5e1; padding:6px; text-align:center;">${classWiseSummary.grandTotal.pendingCount}</td>
              <td style="border:1px solid #cbd5e1; padding:6px; text-align:right; color:#b45309;">&#8377;${classWiseSummary.grandTotal.pendingAmount.toLocaleString('en-IN')}</td>
            </tr>
          </tfoot>
        </table>

        <h2 style="font-size:10.5pt; color:#0E7C86; margin:0 0 6px;">Student Dues List (${filteredDues.length})</h2>
        <table style="width:100%; border-collapse:collapse; font-size:8.5pt;">
          <thead>
            <tr style="background:#0F2A4A; color:#fff;">
              <th style="border:1px solid #cbd5e1; padding:5px; text-align:center;">#</th>
              <th style="border:1px solid #cbd5e1; padding:5px; text-align:left;">Student Name</th>
              <th style="border:1px solid #cbd5e1; padding:5px; text-align:left;">CIC</th>
              <th style="border:1px solid #cbd5e1; padding:5px; text-align:left;">Class &amp; Section</th>
              <th style="border:1px solid #cbd5e1; padding:5px; text-align:left;">Fee / Subscription</th>
              <th style="border:1px solid #cbd5e1; padding:5px; text-align:right;">Paid</th>
              <th style="border:1px solid #cbd5e1; padding:5px; text-align:right;">Due / Amount</th>
              <th style="border:1px solid #cbd5e1; padding:5px; text-align:center;">Status</th>
            </tr>
          </thead>
          <tbody>
            ${duesRowsHtml || '<tr><td colspan="8" style="border:1px solid #cbd5e1; padding:12px; text-align:center; color:#64748b;">No matching records</td></tr>'}
          </tbody>
        </table>
      </div>
    `;

    printHtmlDocument({
      title: `MUSF_Dues_Report_${selectedClassLabel.replace(/\s+/g, '_')}_${todayStr}`,
      contentHtml,
      orientation: 'portrait'
    });
  };

  const canSeeLedgerBook =
    currentUser?.role === 'admin' ||
    isTreasurer;

  const tabOptions = [
    { id: 'payments', label: 'Payments', count: scopedPayments.length },
    ...(canRecord ? [{ id: 'bulk', label: 'Bulk record' }] : []),
    { id: 'dues', label: 'Fees & dues', count: pendingDuesList.length },
    ...(canSeeLedgerBook ? [{ id: 'ledger', label: 'Union Account' }] : []),
    { id: 'reports', label: 'Reports' }
  ];

  const paymentColumns = [
    {
      key: 'receiptNo',
      label: 'Receipt',
      sortable: true,
      render: (r) => (
        <span className="font-medium text-[#0E7C86] dark:text-teal-300 tabular-nums">
          {r.receiptNo || r.id}
        </span>
      )
    },
    {
      key: 'studentName',
      label: 'Student',
      sortable: true,
      render: (r) => (
        <div>
          <div className="font-medium">{toTitleCase(r.studentName)}</div>
          <div className="text-xs text-slate-500 tabular-nums">CIC {r.cicNo || '—'}</div>
        </div>
      )
    },
    { key: 'purpose', label: 'Purpose', sortable: true },
    {
      key: 'mode',
      label: 'Mode',
      render: (r) => <Tag variant="grey">{String(r.mode || 'cash').toUpperCase()}</Tag>
    },
    { key: 'date', label: 'Date', sortable: true },
    {
      key: 'amount',
      label: 'Amount',
      sortable: true,
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-2">
          {r.status === 'void' && <Tag variant="danger">Void</Tag>}
          <span className={`font-medium tabular-nums ${r.status === 'void' ? 'line-through text-slate-400' : ''}`}>
            ₹{Number(r.amount || 0).toLocaleString('en-IN')}
          </span>
        </div>
      )
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => downloadPaymentReceiptPdf(r)}
            className="p-2 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] text-[#0E7C86] cursor-pointer"
            title="Download PDF receipt"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              const st = students.find((s) => s.id === r.studentId);
              shareReceiptToWhatsApp(r, st?.phone || '');
            }}
            className="p-2 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] text-[#16A34A] cursor-pointer"
            title="Share receipt on WhatsApp"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
          {canManage && r.status !== 'void' && (
            <button
              type="button"
              onClick={() => {
                setVoidTarget(r);
                setVoidReason('');
                setReplacementAmount(String(r.amount || ''));
              }}
              className="p-2 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] text-[#DC2626] cursor-pointer"
              title="Void receipt"
            >
              <Ban className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )
    }
  ];

  if (!canViewAllFinance) {
    return (
      <div className="p-6 max-w-xl mx-auto">
        <EmptyState
          icon={AlertCircle}
          title="Treasurer Access Only"
          description="Finance, Payments & Dues collection are restricted exclusively to the Union Treasurer and Admin."
          actionLabel={onBack ? 'Go Back' : ''}
          onAction={onBack || undefined}
        />
      </div>
    );
  }

  const innerContent = (
    <div className="space-y-5">
      {toast && (
        <div className="px-3.5 py-2.5 rounded-[10px] bg-[#E8F6EE] text-[#16A34A] dark:bg-emerald-500/15 dark:text-emerald-300 text-xs font-medium flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
      {errToast && (
        <div className="px-3.5 py-2.5 rounded-[10px] bg-[#FDECEC] text-[#DC2626] dark:bg-rose-500/15 dark:text-rose-300 text-xs font-medium flex items-center gap-1.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errToast}</span>
        </div>
      )}

      {/* Overview Stats */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <Card>
          <span className="text-xs text-slate-500 dark:text-slate-400 block">Today</span>
          <span className="text-lg sm:text-xl font-medium text-[#0E7C86] dark:text-teal-300 tabular-nums mt-0.5 block">
            ₹{collectedToday.toLocaleString('en-IN')}
          </span>
        </Card>
        <Card>
          <span className="text-xs text-slate-500 dark:text-slate-400 block">This month</span>
          <span className="text-lg sm:text-xl font-medium text-[#0F2A4A] dark:text-slate-100 tabular-nums mt-0.5 block">
            ₹{collectedMonth.toLocaleString('en-IN')}
          </span>
        </Card>
        <Card>
          <span className="text-xs text-slate-500 dark:text-slate-400 block">Pending dues</span>
          <span className="text-lg sm:text-xl font-medium text-[#D97706] dark:text-amber-300 tabular-nums mt-0.5 block">
            ₹{pendingTotal.toLocaleString('en-IN')}
          </span>
        </Card>
      </div>

      {/* Action Header + Segment Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SegmentedControl
          layoutIdPrefix="financeConsoleSeg"
          value={tab}
          onChange={setTab}
          options={tabOptions}
        />

        {canRecord && tab !== 'ledger' && (
          <button
            type="button"
            onClick={() => {
              setSelectedStudent(null);
              setSelectedDueId('');
              setSelectedFeeId('');
              setRecPurpose('');
              setRecAmount('');
              setRecSearch('');
              setLastReceipt(null);
              setRecordOpen(true);
            }}
            className="min-h-[44px] px-4 py-2 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Record payment</span>
          </button>
        )}
      </div>

      {/* TAB: LEDGER BOOK (TREASURER ACCOUNT BOOK) */}
      {tab === 'ledger' && canSeeLedgerBook && (
        <UnionFundAccountBook />
      )}

      {/* TAB 1: PAYMENTS TABLE */}
      {tab === 'payments' && (
        <div className="space-y-3">
          <DataTable
            rows={scopedPayments}
            columns={paymentColumns}
            searchPlaceholder="Search student, CIC, receipt no (R-0001), purpose..."
            searchKeys={['studentName', 'cicNo', 'receiptNo', 'purpose', 'collectedBy']}
            filters={[
              { id: 'all', label: 'All' },
              { id: 'paid', label: 'Paid' },
              { id: 'void', label: 'Void' },
              { id: 'cash', label: 'Cash' },
              { id: 'upi', label: 'UPI' }
            ]}
            filterFn={(row, fId) => {
              if (fId === 'paid' || fId === 'void') return row.status === fId;
              if (fId === 'cash' || fId === 'upi') return String(row.mode || '').toLowerCase() === fId;
              return true;
            }}
            renderMobileRow={(r, idx) => (
              <ListRow
                key={r.id || idx}
                title={`${r.receiptNo || r.id} • ${toTitleCase(r.studentName)}`}
                subtitle={`${r.purpose} • ${String(r.mode || 'cash').toUpperCase()} • ${r.date}`}
                statusBadge={r.status === 'void' ? <Tag variant="danger">Void</Tag> : null}
                trailingText={`₹${Number(r.amount || 0).toLocaleString('en-IN')}`}
                showChevron={false}
                action={
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => downloadPaymentReceiptPdf(r)}
                      className="min-w-[38px] min-h-[38px] rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] flex items-center justify-center text-[#0E7C86] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const st = students.find((s) => s.id === r.studentId);
                        shareReceiptToWhatsApp(r, st?.phone || '');
                      }}
                      className="min-w-[38px] min-h-[38px] rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] flex items-center justify-center text-[#16A34A] cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                    {canManage && r.status !== 'void' && (
                      <button
                        type="button"
                        onClick={() => {
                          setVoidTarget(r);
                          setVoidReason('');
                          setReplacementAmount(String(r.amount || ''));
                        }}
                        className="min-w-[38px] min-h-[38px] rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] flex items-center justify-center text-[#DC2626] cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                }
              />
            )}
          />

          {loadMorePayments && scopedPayments.length >= 20 && (
            <div className="text-center">
              <button
                type="button"
                onClick={loadMorePayments}
                className="min-h-[40px] px-4 py-2 rounded-[10px] border border-[#E2E8F0] dark:border-white/[0.1] bg-white dark:bg-[#111B2B] text-xs font-medium cursor-pointer"
              >
                Load more payments
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: BULK RECORD BY CLASS */}
      {tab === 'bulk' && canRecord && (
        <div className="space-y-4">
          <Card className="space-y-3 text-[13px]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs text-slate-500 block mb-1">Class</label>
                <select
                  value={bulkClassId}
                  onChange={(e) => {
                    setBulkClassId(e.target.value);
                    setBulkCheckedIds([]);
                  }}
                  className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
                >
                  <option value="">All classes</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-500 block mb-1">Fee (optional)</label>
                <select
                  value={bulkFeeId}
                  onChange={(e) => {
                    const f = fees.find((x) => x.id === e.target.value);
                    setBulkFeeId(e.target.value);
                    if (f) {
                      setBulkPurpose(f.name);
                      setBulkAmount(String(f.amount || ''));
                    }
                  }}
                  className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
                >
                  <option value="">Custom purpose</option>
                  {fees.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} (₹{f.amount})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <input
                type="text"
                value={bulkPurpose}
                onChange={(e) => setBulkPurpose(e.target.value)}
                placeholder="Purpose"
                className="col-span-2 sm:col-span-1 px-3 py-2 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              />
              <input
                type="number"
                min="1"
                value={bulkAmount}
                onChange={(e) => setBulkAmount(e.target.value)}
                placeholder="Amount ₹"
                className="px-3 py-2 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              />
              <select
                value={bulkMode}
                onChange={(e) => setBulkMode(e.target.value)}
                className="px-3 py-2 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="bank">Bank</option>
              </select>
              <input
                type="date"
                value={bulkDate}
                onChange={(e) => setBulkDate(e.target.value)}
                className="px-3 py-2 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() =>
                  setBulkCheckedIds(
                    bulkCheckedIds.length === bulkClassStudents.length
                      ? []
                      : bulkClassStudents.map((s) => s.id)
                  )
                }
                className="text-xs font-medium text-[#0E7C86] cursor-pointer"
              >
                {bulkCheckedIds.length === bulkClassStudents.length ? 'Clear all' : 'Select all in class'}
              </button>

              <button
                type="button"
                disabled={bulkCheckedIds.length === 0 || !Number(bulkAmount)}
                onClick={handleBulkSave}
                className="min-h-[44px] px-4 py-2 rounded-[10px] bg-[#0E7C86] text-white text-xs font-medium cursor-pointer disabled:opacity-45"
              >
                Record {bulkCheckedIds.length} payments (₹{(bulkCheckedIds.length * (Number(bulkAmount) || 0)).toLocaleString('en-IN')})
              </button>
            </div>
          </Card>

          {bulkClassStudents.length === 0 ? (
            <EmptyState icon={Users} title="No students in selected class" />
          ) : (
            <Card noPadding divided>
              {bulkClassStudents.map((st) => {
                const checked = bulkCheckedIds.includes(st.id);
                return (
                  <ListRow
                    key={st.id}
                    avatarName={st.name}
                    title={toTitleCase(st.name)}
                    subtitle={`CIC ${st.cicNo || '—'} • ${classesMap[st.classId]?.name || ''}`}
                    showChevron={false}
                    action={
                      <button
                        type="button"
                        onClick={() =>
                          setBulkCheckedIds((prev) =>
                            checked ? prev.filter((id) => id !== st.id) : [...prev, st.id]
                          )
                        }
                        className={`min-w-[44px] min-h-[44px] px-3 rounded-[10px] text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer ${
                          checked
                            ? 'bg-[#16A34A] text-white'
                            : 'bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <Check className="w-4 h-4" />
                        <span>{checked ? 'Paid' : 'Mark'}</span>
                      </button>
                    }
                  />
                );
              })}
            </Card>
          )}
        </div>
      )}

      {/* TAB 3: FEES & DUES */}
      {tab === 'dues' && (
        <div className="space-y-5">
          {canManage && (
            <div className="space-y-2.5">
              <SectionHeader
                title="Fees"
                count={fees.length}
                actionLabel="Create fee"
                onAction={() => setFeeModalOpen(true)}
              />
              {fees.length === 0 ? (
                <EmptyState
                  title="No fees created yet"
                  actionLabel="Create fee"
                  onAction={() => setFeeModalOpen(true)}
                />
              ) : (
                <Card noPadding divided>
                  {fees.map((f, idx) => (
                    <ListRow
                      key={f.id || idx}
                      title={f.name}
                      subtitle={`Scope: ${f.scope}${f.dueDate ? ` • Due ${f.dueDate}` : ''}`}
                      trailingText={`₹${Number(f.amount || 0).toLocaleString('en-IN')}`}
                      showChevron={false}
                      action={
                        <button
                          type="button"
                          onClick={() => assignFeeDues(f, students.map((s) => s.id), actorName)}
                          className="min-h-[36px] px-2.5 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] text-xs font-medium cursor-pointer"
                        >
                          Assign all
                        </button>
                      }
                    />
                  ))}
                </Card>
              )}
            </div>
          )}

          {/* Class-Wise Subscription Summary Table */}
          {classWiseSummary.rows.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <SectionHeader
                  title="Class-Wise Subscription Summary"
                  subtitle={`Target ₹${subscriptionTarget.toLocaleString('en-IN')} per student`}
                  count={classWiseSummary.rows.length}
                />
                <button
                  type="button"
                  onClick={handlePrintDuesReport}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Dues Report</span>
                </button>
              </div>
              <Card noPadding>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[560px]">
                    <thead className="bg-slate-50 dark:bg-white/[0.03] text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-[#E2E8F0] dark:border-white/[0.08]">
                      <tr>
                        <th className="py-2.5 px-3.5">Class &amp; Section</th>
                        <th className="py-2.5 px-3 text-center">Students</th>
                        <th className="py-2.5 px-3 text-center">Paid</th>
                        <th className="py-2.5 px-3 text-right">Collected</th>
                        <th className="py-2.5 px-3 text-center">Pending</th>
                        <th className="py-2.5 px-3.5 text-right">Pending (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                      {classWiseSummary.rows.map((r) => (
                        <tr
                          key={r.classId}
                          onClick={() => setDueClassFilter((prev) => (prev === r.classId ? 'all' : r.classId))}
                          className={`cursor-pointer transition ${
                            dueClassFilter === r.classId
                              ? 'bg-teal-50/70 dark:bg-teal-950/30'
                              : 'hover:bg-slate-50/70 dark:hover:bg-white/[0.02]'
                          }`}
                        >
                          <td className="py-2.5 px-3.5 font-semibold text-[#0F2A4A] dark:text-white">
                            {r.className} <span className="text-[11px] font-normal text-slate-500">&bull; {r.sectionName}</span>
                          </td>
                          <td className="py-2.5 px-3 text-center tabular-nums">{r.totalStudents}</td>
                          <td className="py-2.5 px-3 text-center tabular-nums text-emerald-600 font-semibold">{r.paidCount}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-emerald-600 font-bold">
                            ₹{r.collectedAmount.toLocaleString('en-IN')}
                          </td>
                          <td className="py-2.5 px-3 text-center tabular-nums text-amber-600 font-semibold">{r.pendingCount}</td>
                          <td className="py-2.5 px-3.5 text-right tabular-nums text-amber-600 font-bold">
                            ₹{r.pendingAmount.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-slate-50 dark:bg-white/[0.04] border-t-2 border-[#E2E8F0] dark:border-white/[0.1] font-bold text-[#0F2A4A] dark:text-white">
                      <tr>
                        <td className="py-2.5 px-3.5">Grand Total</td>
                        <td className="py-2.5 px-3 text-center tabular-nums">{classWiseSummary.grandTotal.totalStudents}</td>
                        <td className="py-2.5 px-3 text-center tabular-nums text-emerald-600">{classWiseSummary.grandTotal.paidCount}</td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-emerald-600">
                          ₹{classWiseSummary.grandTotal.collectedAmount.toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 px-3 text-center tabular-nums text-amber-600">{classWiseSummary.grandTotal.pendingCount}</td>
                        <td className="py-2.5 px-3.5 text-right tabular-nums text-amber-600">
                          ₹{classWiseSummary.grandTotal.pendingAmount.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </Card>
            </div>
          )}

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <SectionHeader title="Dues tracker (Class-wise)" count={filteredDues.length} />
              <button
                type="button"
                onClick={handlePrintDuesReport}
                className="min-h-[34px] px-3 py-1 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] bg-white dark:bg-[#111B2B] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-[#0E7C86]" />
                <span>Print Filtered</span>
              </button>
            </div>

            {/* Class Filter Pills */}
            {orderedClassOptions.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                <button
                  type="button"
                  onClick={() => setDueClassFilter('all')}
                  className={`px-3 py-1.5 min-h-[34px] rounded-[8px] text-xs font-medium whitespace-nowrap cursor-pointer ${
                    dueClassFilter === 'all'
                      ? 'bg-[#0F2A4A] text-white dark:bg-[#0E7C86]'
                      : 'bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08]'
                  }`}
                >
                  All Classes
                </button>
                {orderedClassOptions.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setDueClassFilter(c.id)}
                    className={`px-3 py-1.5 min-h-[34px] rounded-[8px] text-xs font-medium whitespace-nowrap cursor-pointer ${
                      dueClassFilter === c.id
                        ? 'bg-[#0F2A4A] text-white dark:bg-[#0E7C86]'
                        : 'bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08]'
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {['pending', 'paid', 'all'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setDueStatusFilter(st)}
                  className={`px-3 py-1.5 min-h-[36px] rounded-[8px] text-xs font-medium capitalize cursor-pointer ${
                    dueStatusFilter === st
                      ? 'bg-[#0E7C86] text-white'
                      : 'bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08]'
                  }`}
                >
                  {st === 'pending' ? 'Pending Only' : st}
                </button>
              ))}
              {fees.length > 0 && (
                <select
                  value={dueFeeFilter}
                  onChange={(e) => setDueFeeFilter(e.target.value)}
                  className="px-3 py-1.5 min-h-[36px] rounded-[8px] bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08] text-xs"
                >
                  <option value="all">All fees</option>
                  <option value="annual_subscription">Annual Union Subscription</option>
                  {fees.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {filteredDues.length === 0 ? (
              <EmptyState title="No dues matching filter" />
            ) : (
              <Card noPadding divided>
                {(dueClassFilter === 'all' ? filteredDues.slice(0, 150) : filteredDues).map((d, idx) => (
                  <ListRow
                    key={d.id || idx}
                    title={toTitleCase(d.studentName)}
                    subtitle={[
                      d.cicNo ? `CIC ${d.cicNo}` : null,
                      d.className,
                      d.sectionName,
                      d.feeName || 'Union fee',
                      d.paidAmount > 0 ? `Paid: ₹${Number(d.paidAmount).toLocaleString('en-IN')}` : 'Paid: ₹0'
                    ]
                      .filter(Boolean)
                      .join(' • ')}
                    statusBadge={
                      <Tag variant={d.status === 'paid' ? 'success' : 'warning'}>
                        {d.status === 'paid' ? 'paid' : `pending ₹${Number(d.pendingAmount ?? d.amount ?? 0).toLocaleString('en-IN')}`}
                      </Tag>
                    }
                    trailingText={
                      d.status === 'paid'
                        ? `₹${Number(d.paidAmount ?? d.amount ?? 0).toLocaleString('en-IN')}`
                        : `Due ₹${Number(d.pendingAmount ?? d.amount ?? 0).toLocaleString('en-IN')}`
                    }
                    showChevron={false}
                    action={
                      d.status === 'pending' ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              sendDueReminder?.(d, actorName);
                              notifyOk(`Reminder sent to ${toTitleCase(d.studentName)}`);
                            }}
                            className="min-h-[38px] px-2.5 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                            title="Send reminder notification"
                          >
                            <Bell className="w-3.5 h-3.5 text-[#D97706]" />
                            <span className="hidden sm:inline">Remind</span>
                          </button>
                          {canRecord && (
                            <button
                              type="button"
                              onClick={() => handleOpenRecordForDue(d)}
                              className="min-h-[38px] px-3 rounded-[8px] bg-[#0E7C86] text-white text-xs font-medium cursor-pointer"
                            >
                              Collect
                            </button>
                          )}
                        </div>
                      ) : null
                    }
                  />
                ))}
              </Card>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: REPORTS (Day / Wing / Purpose / Class / Daily Closing + PDF & Excel) */}
      {tab === 'reports' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'day', label: 'By day' },
                { id: 'wing', label: 'By wing' },
                { id: 'purpose', label: 'By purpose' },
                { id: 'class', label: 'By class' },
                { id: 'closing', label: 'Daily closing' }
              ].map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setReportView(v.id)}
                  className={`px-3 py-1.5 min-h-[36px] rounded-[8px] text-xs font-medium cursor-pointer ${
                    reportView === v.id
                      ? 'bg-[#0E7C86] text-white'
                      : 'bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08]'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  exportRowsToExcel(
                    reportData,
                    `Finance_${reportView}`,
                    `MUSF_Finance_${reportView}_${todayStr}.xlsx`
                  )
                }
                className="min-h-[38px] px-3 py-1.5 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.1] bg-white dark:bg-[#111B2B] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#0E7C86]" />
                <span>Excel</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportTableToPdf({
                    title: `MUSF Finance Report (${reportView})`,
                    subtitle: `Generated ${todayStr}`,
                    columns: [
                      { key: 'label', label: 'Category' },
                      { key: 'count', label: 'Receipts' },
                      { key: 'amount', label: 'Amount (Rs.)' }
                    ],
                    rows: reportData,
                    fileName: `MUSF_Finance_${reportView}_${todayStr}.pdf`
                  })
                }
                className="min-h-[38px] px-3 py-1.5 rounded-[8px] bg-[#0E7C86] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
            </div>
          </div>

          {reportData.length === 0 ? (
            <EmptyState title="No collections in this breakdown yet" />
          ) : (
            <Card noPadding divided>
              {reportData.map((r) => (
                <ListRow
                  key={r.id}
                  title={r.label}
                  subtitle={`${r.count} receipt${r.count === 1 ? '' : 's'}`}
                  trailingText={`₹${Number(r.amount || 0).toLocaleString('en-IN')}`}
                  showChevron={false}
                />
              ))}
            </Card>
          )}
        </div>
      )}

      {/* RECORD SINGLE PAYMENT SHEET */}
      <Sheet
        isOpen={recordOpen}
        onClose={() => setRecordOpen(false)}
        title="Record payment"
        subtitle="Cash, UPI, or bank transfer record keeping"
      >
        {lastReceipt ? (
          <div className="space-y-4 text-[13px]">
            <Card className="space-y-2 text-center">
              <Tag variant="success">Receipt {lastReceipt.receiptNo}</Tag>
              <h3 className="text-lg font-medium text-[#0F2A4A] dark:text-slate-100 tabular-nums">
                ₹{Number(lastReceipt.amount || 0).toLocaleString('en-IN')}
              </h3>
              <p className="text-xs text-slate-500">
                {toTitleCase(lastReceipt.studentName)} • {lastReceipt.purpose}
              </p>
            </Card>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => downloadPaymentReceiptPdf(lastReceipt)}
                className="min-h-[44px] py-2.5 rounded-[10px] border border-[#E2E8F0] dark:border-white/[0.1] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#0E7C86]" />
                <span>Download PDF</span>
              </button>
              <button
                type="button"
                onClick={() => shareReceiptToWhatsApp(lastReceipt, selectedStudent?.phone || '')}
                className="min-h-[44px] py-2.5 rounded-[10px] bg-[#0E7C86] text-white font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>Share WhatsApp</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setLastReceipt(null);
                setSelectedStudent(null);
                setRecAmount('');
                setRecPurpose('');
              }}
              className="w-full min-h-[44px] py-2.5 rounded-[10px] bg-slate-100 dark:bg-white/[0.06] font-medium cursor-pointer"
            >
              Record another payment
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmitPayment} className="space-y-3 text-[13px]">
            {!selectedStudent ? (
              <div className="space-y-2">
                <input
                  type="text"
                  autoFocus
                  value={recSearch}
                  onChange={(e) => setRecSearch(e.target.value)}
                  placeholder="Search student name or CIC..."
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
                />
                <Card noPadding divided>
                  {studentMatches.map((st) => (
                    <ListRow
                      key={st.id}
                      avatarName={st.name}
                      title={toTitleCase(st.name)}
                      subtitle={`CIC ${st.cicNo || '—'} • ${classesMap[st.classId]?.name || ''}`}
                      onClick={() => setSelectedStudent(st)}
                    />
                  ))}
                </Card>
              </div>
            ) : (
              <>
                <Card className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-medium text-[#0F2A4A] dark:text-slate-100">
                      {toTitleCase(selectedStudent.name)}
                    </div>
                    <div className="text-xs text-slate-500">CIC {selectedStudent.cicNo || '—'}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedStudent(null)}
                    className="text-xs font-medium text-[#0E7C86] cursor-pointer"
                  >
                    Change
                  </button>
                </Card>

                {studentPendingDues.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {studentPendingDues.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          setSelectedDueId(d.id);
                          setSelectedFeeId(d.feeId || '');
                          setRecPurpose(d.feeName || 'Union fee');
                          setRecAmount(String(d.amount || ''));
                          setRecWingId(d.wingId || '');
                        }}
                        className="px-2.5 py-1.5 rounded-[8px] bg-[#FEF3E2] text-[#D97706] text-xs font-medium cursor-pointer"
                      >
                        Due: {d.feeName} (₹{d.amount})
                      </button>
                    ))}
                  </div>
                )}

                <input
                  type="text"
                  required
                  value={recPurpose}
                  onChange={(e) => setRecPurpose(e.target.value)}
                  placeholder="Purpose (e.g. Annual Union Fee)"
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
                />

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min="1"
                    required
                    value={recAmount}
                    onChange={(e) => setRecAmount(e.target.value)}
                    placeholder="Amount ₹"
                    className="px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
                  />
                  <select
                    value={recMode}
                    onChange={(e) => setRecMode(e.target.value)}
                    className="px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
                  >
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="bank">Bank transfer</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={recRef}
                    onChange={(e) => setRecRef(e.target.value)}
                    placeholder="UPI / bank ref (optional)"
                    className="px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
                  />
                  <input
                    type="date"
                    value={recDate}
                    onChange={(e) => setRecDate(e.target.value)}
                    className="px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[44px] py-2.5 rounded-[10px] bg-[#0E7C86] hover:bg-[#0B666E] text-white font-medium cursor-pointer"
                >
                  Save & generate receipt
                </button>
              </>
            )}
          </form>
        )}
      </Sheet>

      {/* VOID PAYMENT SHEET (Requires Reason, Optional Corrected Receipt) */}
      <Sheet
        isOpen={Boolean(voidTarget)}
        onClose={() => setVoidTarget(null)}
        title={`Void receipt ${voidTarget?.receiptNo || ''}`}
        subtitle="Payments are never deleted; voiding preserves audit integrity"
      >
        <form onSubmit={handleConfirmVoid} className="space-y-3 text-[13px]">
          <input
            type="text"
            required
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
            placeholder="Reason for voiding (required)..."
            className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />

          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={createReplacement}
              onChange={(e) => setCreateReplacement(e.target.checked)}
            />
            <span>Create corrected replacement receipt right away</span>
          </label>

          {createReplacement && (
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min="1"
                value={replacementAmount}
                onChange={(e) => setReplacementAmount(e.target.value)}
                placeholder="Corrected amount ₹"
                className="px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              />
              <select
                value={replacementMode}
                onChange={(e) => setReplacementMode(e.target.value)}
                className="px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="bank">Bank transfer</option>
              </select>
            </div>
          )}

          <button
            type="submit"
            className="w-full min-h-[44px] py-2.5 rounded-[10px] bg-[#DC2626] text-white font-medium cursor-pointer"
          >
            Confirm void
          </button>
        </form>
      </Sheet>

      {/* CREATE FEE SHEET */}
      <Sheet
        isOpen={feeModalOpen}
        onClose={() => setFeeModalOpen(false)}
        title="Create fee & assign dues"
      >
        <form onSubmit={handleCreateFeeSubmit} className="space-y-3 text-[13px]">
          <input
            type="text"
            required
            value={feeForm.name}
            onChange={(e) => setFeeForm({ ...feeForm, name: e.target.value })}
            placeholder="Fee name (e.g. Annual Union Fee)"
            className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min="1"
              required
              value={feeForm.amount}
              onChange={(e) => setFeeForm({ ...feeForm, amount: e.target.value })}
              placeholder="Amount ₹"
              className="px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
            <input
              type="date"
              value={feeForm.dueDate}
              onChange={(e) => setFeeForm({ ...feeForm, dueDate: e.target.value })}
              className="px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
          </div>
          <select
            value={feeForm.scope}
            onChange={(e) => setFeeForm({ ...feeForm, scope: e.target.value })}
            className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
          >
            <option value="union">Union (All students)</option>
            <option value="class">Specific Class</option>
            <option value="wing">Specific Wing members</option>
            <option value="program">Specific Program entries</option>
            <option value="summit">Fine Arts Summit</option>
          </select>

          {feeForm.scope === 'class' && (
            <select
              required
              value={feeForm.classId}
              onChange={(e) => setFeeForm({ ...feeForm, classId: e.target.value })}
              className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            >
              <option value="">Choose class</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          {feeForm.scope === 'wing' && (
            <select
              required
              value={feeForm.wingId}
              onChange={(e) => setFeeForm({ ...feeForm, wingId: e.target.value })}
              className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            >
              <option value="">Choose wing</option>
              {wings.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          )}
          {feeForm.scope === 'program' && (
            <select
              required
              value={feeForm.programId}
              onChange={(e) => setFeeForm({ ...feeForm, programId: e.target.value })}
              className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            >
              <option value="">Choose program</option>
              {wingPrograms.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          )}
          {feeForm.scope === 'summit' && (
            <select
              value={feeForm.summitId}
              onChange={(e) => setFeeForm({ ...feeForm, summitId: e.target.value })}
              className="w-full px-3 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            >
              <option value="">All summits</option>
              {summits.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}

          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={feeForm.assignNow}
              onChange={(e) => setFeeForm({ ...feeForm, assignNow: e.target.checked })}
            />
            <span>Assign pending dues to target students now</span>
          </label>

          <button
            type="submit"
            className="w-full min-h-[44px] py-2.5 rounded-[10px] bg-[#0E7C86] text-white font-medium cursor-pointer"
          >
            Create fee
          </button>
        </form>
      </Sheet>
    </div>
  );

  if (embedded) return innerContent;

  return (
    <div className="space-y-6 pb-8 select-none">
      <Hero
        variant="inner"
        hasOverlap={false}
        title="Finance & Payments"
        subtitle="Collections, sequential receipts (R-0001), dues & reports"
        onBack={onBack}
      />
      <div className="px-4 sm:px-6">{innerContent}</div>
    </div>
  );
};

export default FinanceConsole;

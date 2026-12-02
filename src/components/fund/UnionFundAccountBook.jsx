import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  TrendingUp,
  TrendingDown,
  Receipt,
  Plus,
  Trash2,
  Edit2,
  Printer,
  Download,
  Search,
  ShieldCheck,
  Calendar,
  User,
  FileText,
  X,
  Check,
  CheckCircle2,
  AlertCircle,
  Users,
  Zap,
  CheckSquare,
  Square,
  RefreshCw,
  Share2,
  Sparkles,
  Filter,
  ChevronRight
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { printHtmlDocument, downloadWordDocument } from '../../utils/printHelper';
import { exportRowsToExcel } from '../../services/paymentsService';
import { buildUnifiedUnionAccount, buildUnionAccountStatementHtml } from '../../utils/unionAccount';
import { isTreasurerUser, resolvePositionKey } from '../../config/permissions';
import { isEmulatorMode } from '../../services/firebase';

export const SUBCOMMITTEES = [
  'General',
  'Student Subscription',
  'Fine Arts',
  'College Sports',
  'Media & IT',
  'Literary & Library',
  'Da\'wa & Moral',
  'Garden & Campus',
  'Public Relations',
  'Mess & Welfare'
];

export const PAYMENT_METHODS = [
  'Cash',
  'UPI / GPay',
  'Bank Transfer',
  'Cheque'
];

export const ACADEMIC_MONTHS = [
  'Full Year 2026–2027',
  'June 2026',
  'July 2026',
  'August 2026',
  'September 2026',
  'October 2026',
  'November 2026',
  'December 2026',
  'January 2027',
  'February 2027',
  'March 2027'
];

export const UnionFundAccountBook = ({ onOpenSubscriptionModal: _onOpenSubscriptionModal }) => {
  const { currentUser } = useAuth();
  const { tr } = useLanguage();
  const {
    accountBook = [],
    subscriptions = [],
    students = [],
    unionOfficials = [],
    settings = {},
    updateSettings,
    addAccountBookTransaction,
    updateAccountBookTransaction,
    deleteAccountBookTransaction,
    recordStudentSubscription,
    updateStudentSubscription,
    deleteSubscriptionReceipt,
    voidPayment
  } = useApp();

  // Identify designated Treasurer official
  const designatedTreasurerOfficial = useMemo(() => {
    return (unionOfficials || []).find(o =>
      o.positionId === 'treasurer' ||
      o.designation?.toLowerCase().includes('treasurer') ||
      o.role === 'treasurer' ||
      o.username?.toLowerCase() === 'treasurer'
    ) || null;
  }, [unionOfficials]);

  const treasurerName = designatedTreasurerOfficial?.name || settings.treasurerName || 'MUHAMMED FARIS CA';

  // Allow Admin to toggle to Treasurer ownership mode for testing or direct intervention
  // Check if current user is the Designated Executive Treasurer
  // Ledger editing is EXCLUSIVELY reserved for the designated Treasurer.
  // Admin is strictly read-only for ledger transactions (balance overview & pending expenses only).
  const isTreasurer = useMemo(() => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return false; // Strictly false for Admin!

    const isPosTreasurer =
      currentUser.positionId === 'treasurer' ||
      currentUser.unionOfficial?.positionId === 'treasurer';
    const isDesignationTreasurer = String(
      currentUser.designation || currentUser.unionOfficial?.designation || ''
    )
      .toLowerCase()
      .includes('treasurer');
    const isUsernameTreasurer =
      String(currentUser.username || '').toLowerCase() === 'treasurer';
    const isMatchOfficial =
      designatedTreasurerOfficial &&
      (designatedTreasurerOfficial.studentId === currentUser.id ||
        designatedTreasurerOfficial.id === currentUser.id ||
        designatedTreasurerOfficial.username?.toLowerCase() ===
          currentUser.username?.toLowerCase() ||
        (currentUser.cicNo &&
          designatedTreasurerOfficial.cicNo &&
          String(designatedTreasurerOfficial.cicNo).toLowerCase() ===
            String(currentUser.cicNo).toLowerCase()));

    if (isPosTreasurer || isDesignationTreasurer || isUsernameTreasurer || isMatchOfficial) {
      return true;
    }
    if (resolvePositionKey(currentUser, unionOfficials) === 'treasurer') {
      return true;
    }
    if (isTreasurerUser(currentUser, unionOfficials)) {
      return true;
    }
    return false;
  }, [currentUser, designatedTreasurerOfficial, unionOfficials]);

  // Configurable Opening Balance: Strictly editable by designated Treasurer ONLY (Admin & others are view-only)
  const canEditOpeningBalance = isTreasurer;

  // Configurable Student Subscription Target Amount (Editable by Treasurer, defaults to ₹1,000)
  const studentTargetAmount = useMemo(() => {
    const val = Number(settings?.studentSubscriptionTarget || settings?.annualSubscriptionAmount);
    return val > 0 ? val : 1000;
  }, [settings?.studentSubscriptionTarget, settings?.annualSubscriptionAmount]);

  const [isTargetModalOpen, setIsTargetModalOpen] = useState(false);
  const [tempTargetAmount, setTempTargetAmount] = useState(() => studentTargetAmount);

  // Configurable Opening Balance: Supports exact 0, preserves custom set values, no demo 25k fallback
  const openingBalance =
    settings?.fundOpeningBalance !== undefined && settings?.fundOpeningBalance !== null
      ? Number(settings.fundOpeningBalance)
      : 0;

  // Clean, production-safe ledger transactions with zero demo mock entries
  const cleanAccountBook = useMemo(() => {
    return (accountBook || []).filter(item => {
      if (!item) return false;
      if (['ab_1', 'ab_2', 'ab_3', 'ab_4', 'ab_5', 'ab_6', 'ab_7', 'demo_1', 'demo_2'].includes(item.id)) return false;
      if (item.id?.startsWith('demo') || item.isDemo) return false;
      if (/demo|sample|dummy|test transaction/i.test(item.purpose || '')) return false;
      if (/demo|sample|dummy|test/i.test(item.remarks || '')) return false;
      return true;
    });
  }, [accountBook]);

  // Clean, production-safe student subscriptions with zero demo mock receipts
  const cleanSubscriptions = useMemo(() => {
    return (subscriptions || []).filter(sub => {
      if (!sub) return false;
      if (['rec_2601', 'rec_2602', 'rec_2603', 'rec_2604', 'rec_2605'].includes(sub.id)) return false;
      if (sub.id?.startsWith('demo') || sub.isDemo) return false;
      if (/demo|sample|test/i.test(sub.remarks || '')) return false;
      return true;
    });
  }, [subscriptions]);

  // Automatic one-time background purge of any legacy demo transactions or subscriptions from Firestore
  React.useEffect(() => {
    (accountBook || []).forEach((t) => {
      if (
        ['ab_1', 'ab_2', 'ab_3', 'ab_4', 'ab_5', 'ab_6', 'ab_7', 'demo_1', 'demo_2'].includes(t.id) ||
        t.isDemo ||
        t.id?.startsWith('demo') ||
        /demo|sample|dummy|test transaction/i.test(t.purpose || '') ||
        /demo|sample|dummy|test/i.test(t.remarks || '')
      ) {
        try { deleteAccountBookTransaction(t.id, 'purge_demo'); } catch (_) {}
      }
    });

    (subscriptions || []).forEach((s) => {
      if (
        ['rec_2601', 'rec_2602', 'rec_2603', 'rec_2604', 'rec_2605'].includes(s.id) ||
        s.isDemo ||
        s.id?.startsWith('demo') ||
        /demo|sample|test/i.test(s.remarks || '')
      ) {
        try { deleteSubscriptionReceipt(s.id, 'purge_demo'); } catch (_) {}
      }
    });
  }, [accountBook, subscriptions, deleteAccountBookTransaction, deleteSubscriptionReceipt]);

  // View mode: 'LEDGER' (All Account Book Txns) | 'SUBSCRIPTIONS' (Student Subscriptions)
  const {
    payments: acctPayments = [],
    dues: acctDues = [],
    wings: acctWings = [],
    classes: acctClasses = [],
    unionOfficials: acctOfficials = []
  } = useApp();

  const [activeSection, setActiveSection] = useState(() => {
    return currentUser?.role === 'admin' ? 'pending_expenses' : 'ledger';
  }); // 'pending_expenses' | 'ledger' | 'student_dues' | 'receipts'
  const [studentAcctFilter, setStudentAcctFilter] = useState('all'); // 'all' | 'pending' | 'settled'

  // Backwards compatibility mappings for existing handlers & tests
  const viewMode = activeSection === 'student_dues' ? 'SUBSCRIPTIONS' : 'LEDGER';
  const setViewMode = (mode) => {
    if (mode === 'SUBSCRIPTIONS') setActiveSection('student_dues');
    else setActiveSection('ledger');
  };
  const ledgerSubView = activeSection === 'receipts' ? 'receipts' : activeSection === 'student_dues' ? 'students' : 'cashbook';
  const setLedgerSubView = (sub) => {
    if (sub === 'students') setActiveSection('student_dues');
    else if (sub === 'receipts') setActiveSection('receipts');
    else setActiveSection('ledger');
  };

  // Filters & Search
  const [filterType, setFilterType] = useState('ALL'); // 'ALL' | 'INCOME' | 'EXPENSE'
  const [filterSubcommittee, setFilterSubcommittee] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMonth, setSelectedMonth] = useState('ALL');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');

  // Modals
  const [isTxnModalOpen, setIsTxnModalOpen] = useState(false);
  const [editingTxn, setEditingTxn] = useState(null);
  const [isCashSubModalOpen, setIsCashSubModalOpen] = useState(false);
  const [isReceiptViewOpen, setIsReceiptViewOpen] = useState(false);
  const [viewingReceipt, setViewingReceipt] = useState(null);
  const [isOpeningBalModalOpen, setIsOpeningBalModalOpen] = useState(false);
  const [openingBalInput, setOpeningBalInput] = useState(openingBalance);

  // Keep modal input synced whenever openingBalance updates in Firestore
  React.useEffect(() => {
    setOpeningBalInput(openingBalance);
  }, [openingBalance]);
  const [isPrintRangeModalOpen, setIsPrintRangeModalOpen] = useState(false);
  const [printStartDate, setPrintStartDate] = useState('');
  const [printEndDate, setPrintEndDate] = useState('');

  // Edit Subscription Modal State
  const [isEditSubModalOpen, setIsEditSubModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState(null);
  const [editSubForm, setEditSubForm] = useState({
    amount: 1000,
    date: '',
    paymentMethod: 'Cash',
    remarks: '',
    months: ['Full Year 2026–2027']
  });

  // Form states
  const [txnForm, setTxnForm] = useState({
    date: new Date().toISOString().split('T')[0],
    subcommittee: 'General',
    purpose: '',
    type: 'INCOME', // 'INCOME' | 'EXPENSE'
    amount: '',
    paymentMethod: 'Cash',
    referenceNo: '',
    remarks: ''
  });

  // Cash subscription form state (Configurable Target: studentTargetAmount per student)
  const [subForm, setSubForm] = useState({
    studentId: '',
    months: ['Full Year 2026–2027'],
    amount: studentTargetAmount,
    paymentMethod: 'Cash',
    remarks: 'Annual student union subscription payment'
  });

  const [studentSearchText, setStudentSearchText] = useState('');

  // Official Subscription Desk State
  const [subDeskTab, setSubDeskTab] = useState('counter'); // 'counter' | 'roster' | 'receipts'
  const [rosterClassFilter, setRosterClassFilter] = useState('ALL');
  const [rosterStatusFilter, setRosterStatusFilter] = useState('ALL'); // 'ALL' | 'pending' | 'settled'
  const [rosterSearch, setRosterSearch] = useState('');
  const [selectedRosterIds, setSelectedRosterIds] = useState([]);
  const [isBulkProcessing, setIsBulkProcessing] = useState(false);
  const [lastCollectedReceipt, setLastCollectedReceipt] = useState(null);
  const [counterPaymentMethod, setCounterPaymentMethod] = useState('Cash');
  const [counterSelectedTerm, setCounterSelectedTerm] = useState('Full Year 2026–2027');
  const [counterAmount, setCounterAmount] = useState(studentTargetAmount);
  const [counterRemarks, setCounterRemarks] = useState('');
  const [showCustomAmountInput, setShowCustomAmountInput] = useState(false);
  const [modalDeskTab, setModalDeskTab] = useState('counter');

  // Selected student record for subscription modal
  const selectedSubStudent = useMemo(() => {
    if (!subForm.studentId) return null;
    return students.find(s => s.id === subForm.studentId) || null;
  }, [subForm.studentId, students]);

  // Calculations for selected student (Configurable Annual target per student)
  const studentSubStats = useMemo(() => {
    if (!selectedSubStudent) return { totalPaid: 0, balanceDue: studentTargetAmount, receipts: [] };
    const studentReceipts = (cleanSubscriptions || []).filter(r =>
      r.studentId === selectedSubStudent.id ||
      r.studentCic === selectedSubStudent.cicNo
    );
    const totalPaid = studentReceipts.reduce((sum, r) => sum + Number(r.amount || 0), 0);
    const targetAnnual = studentTargetAmount;
    const balanceDue = Math.max(0, targetAnnual - totalPaid);
    return { totalPaid, balanceDue, receipts: studentReceipts };
  }, [selectedSubStudent, cleanSubscriptions, studentTargetAmount]);

  const acctClassesMap = useMemo(
    () => Object.fromEntries((acctClasses || []).map((c) => [c.id, c])),
    [acctClasses]
  );

  const getStudentClassName = (s) => {
    if (!s) return 'Wafy College';
    return acctClassesMap[s?.classId]?.name || s?.className || s?.classId || 'Wafy College';
  };

  // Detailed Annual Subscription Statistics across all enrolled students
  const subscriptionStats = useMemo(() => {
    const totalStudents = students.length;
    const targetPerStudent = studentTargetAmount;
    const totalTarget = totalStudents * targetPerStudent;

    const paidByStudent = {};
    (cleanSubscriptions || []).forEach(sub => {
      const sid = sub.studentId || sub.studentCic;
      if (sid) {
        paidByStudent[sid] = (paidByStudent[sid] || 0) + Number(sub.amount || 0);
      }
    });

    let totalCollected = 0;
    let fullySettledCount = 0;
    let partialCount = 0;
    let zeroCount = 0;

    students.forEach(s => {
      const paid = paidByStudent[s.id] || (s.cicNo && paidByStudent[s.cicNo]) || 0;
      totalCollected += Math.min(targetPerStudent, paid);
      if (paid >= targetPerStudent) {
        fullySettledCount++;
      } else if (paid > 0) {
        partialCount++;
      } else {
        zeroCount++;
      }
    });

    const extraCollected = (cleanSubscriptions || []).reduce((acc, sub) => acc + Number(sub.amount || 0), 0);
    const overallCollected = Math.max(totalCollected, extraCollected);
    const balancePending = Math.max(0, totalTarget - overallCollected);
    const percentage = totalTarget > 0 ? Math.min(100, Math.round((overallCollected / totalTarget) * 100)) : 0;

    return {
      totalStudents,
      targetPerStudent,
      totalTarget,
      totalCollected: overallCollected,
      balancePending,
      fullySettledCount,
      partialCount,
      zeroCount,
      percentage
    };
  }, [students, cleanSubscriptions, studentTargetAmount]);

  const studentSubSummaryMap = useMemo(() => {
    const map = {};
    (students || []).forEach(s => {
      map[s.id] = { totalPaid: 0, receipts: [] };
    });
    (cleanSubscriptions || []).forEach(sub => {
      const sid = sub.studentId;
      const scic = sub.studentCic;
      const matched = students.find(s => s.id === sid || (scic && s.cicNo && String(s.cicNo).toLowerCase() === String(scic).toLowerCase()));
      const key = matched ? matched.id : (sid || scic);
      if (!map[key]) {
        map[key] = { totalPaid: 0, receipts: [] };
      }
      map[key].totalPaid += Number(sub.amount || 0);
      map[key].receipts.push(sub);
    });
    return map;
  }, [students, cleanSubscriptions]);

  const availableClassesList = useMemo(() => {
    const list = [...(acctClasses || [])];
    const known = new Set(list.map(c => c.id));
    students.forEach(s => {
      if (s.classId && !known.has(s.classId)) {
        list.push({ id: s.classId, name: s.className || s.classId });
        known.add(s.classId);
      } else if (s.className && !known.has(s.className)) {
        list.push({ id: s.className, name: s.className });
        known.add(s.className);
      }
    });
    return list;
  }, [acctClasses, students]);

  const allExpenses = useMemo(() => {
    return (cleanAccountBook || []).filter(t => t.type === 'EXPENSE' || Number(t.expenseAmount) > 0);
  }, [cleanAccountBook]);

  const classBreakdownList = useMemo(() => {
    const seenNames = new Set();
    const uniqueClasses = [];
    (availableClassesList || []).forEach(cls => {
      const normName = String(cls?.name || cls?.id || '').trim().toLowerCase();
      if (!normName || seenNames.has(normName)) return;
      seenNames.add(normName);
      uniqueClasses.push(cls);
    });

    return uniqueClasses
      .map(cls => {
        const clsStudents = (students || []).filter(s => {
          const cName = getStudentClassName(s);
          return s.classId === cls.id || s.className === cls.name || cName === cls.name;
        });
        const count = clsStudents.length;
        const target = count * studentTargetAmount;
        let collected = 0;
        let pendingCount = 0;
        clsStudents.forEach(s => {
          const paid = studentSubSummaryMap[s.id]?.totalPaid || 0;
          collected += paid;
          if (paid < studentTargetAmount) pendingCount++;
        });
        const pending = Math.max(0, target - collected);
        return {
          id: cls.id,
          name: cls.name,
          count,
          target,
          collected,
          pending,
          pendingCount
        };
      })
      .filter(c => c.count > 0)
      .sort((a, b) => String(a.name).localeCompare(String(b.name), undefined, { numeric: true }));
  }, [availableClassesList, students, studentSubSummaryMap, getStudentClassName, studentTargetAmount]);

  // Students list for roster table
  const rosterStudents = useMemo(() => {
    const q = rosterSearch.toLowerCase().trim();
    return students.filter(s => {
      if (rosterClassFilter !== 'ALL') {
        const cName = getStudentClassName(s);
        if (s.classId !== rosterClassFilter && s.className !== rosterClassFilter && cName !== rosterClassFilter) {
          return false;
        }
      }
      const stats = studentSubSummaryMap[s.id] || { totalPaid: 0 };
      const paid = stats.totalPaid;
      if (rosterStatusFilter === 'pending' && paid >= studentTargetAmount) return false;
      if (rosterStatusFilter === 'settled' && paid < studentTargetAmount) return false;

      if (q) {
        const hay = `${s.name || ''} ${s.cicNo || ''} ${getStudentClassName(s)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [students, rosterClassFilter, rosterStatusFilter, rosterSearch, studentSubSummaryMap, acctClassesMap, studentTargetAmount]);

  // Unified Account Engine (Opening Balance + Student Fee Receipts + Subscriptions + Ledger Income/Expense + Pending Dues)
  const {
    unifiedAccountData,
    unifiedSummary,
    processedTxns,
    totalIncome,
    totalExpense,
    finalRunningBalance,
    subscriptionIncome,
    studentAccounts,
    issuedReceipts
  } = useMemo(() => {
    const accountData = buildUnifiedUnionAccount({
      accountBook: cleanAccountBook,
      payments: acctPayments,
      dues: acctDues,
      subscriptions: cleanSubscriptions,
      students,
      wings: acctWings,
      classesMap: acctClassesMap,
      openingBalance,
      filters: {
        filterType,
        filterSubcommittee,
        selectedMonth,
        startDate: filterStartDate,
        endDate: filterEndDate,
        searchQuery
      }
    });

    return {
      unifiedAccountData: accountData,
      unifiedSummary: accountData.summary,
      processedTxns: accountData.filteredTxnsDesc,
      totalIncome: accountData.summary.totalIncome,
      totalExpense: accountData.summary.totalExpense,
      finalRunningBalance: accountData.summary.closingBalance,
      subscriptionIncome: accountData.summary.studentIncome,
      studentAccounts: accountData.studentAccounts,
      issuedReceipts: accountData.issuedReceipts
    };
  }, [
    cleanAccountBook,
    acctPayments,
    acctDues,
    cleanSubscriptions,
    students,
    acctWings,
    acctClassesMap,
    openingBalance,
    filterType,
    filterSubcommittee,
    selectedMonth,
    filterStartDate,
    filterEndDate,
    searchQuery
  ]);

  const filteredStudentAccounts = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return (studentAccounts || []).filter((s) => {
      if (studentAcctFilter === 'pending' && s.pendingAmount <= 0) return false;
      if (studentAcctFilter === 'settled' && (s.pendingAmount > 0 || s.paidAmount <= 0)) return false;
      if (q) {
        const hay = `${s.name} ${s.cicNo} ${s.className} ${s.receiptNos.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [studentAccounts, studentAcctFilter, searchQuery]);

  const filteredIssuedReceipts = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return (issuedReceipts || []).filter((r) => {
      if (filterStartDate && r.date && r.date < filterStartDate) return false;
      if (filterEndDate && r.date && r.date > filterEndDate) return false;
      if (q) {
        const hay = `${r.receiptNo} ${r.studentName} ${r.cicNo} ${r.purpose}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [issuedReceipts, filterStartDate, filterEndDate, searchQuery]);

  const handlePrintAccountStatement = () => {
    const periodLabel =
      filterStartDate || filterEndDate
        ? `${filterStartDate || 'Start'} to ${filterEndDate || 'Present'}`
        : selectedMonth !== 'ALL'
          ? selectedMonth
          : 'Full Academic Year 2026–2027';
    printHtmlDocument({
      title: 'MUSF Official Union Account Statement',
      contentHtml: buildUnionAccountStatementHtml({
        accountData: unifiedAccountData,
        periodLabel,
        unionOfficials: acctOfficials
      })
    });
  };

  const handleWordAccountStatement = () => {
    const periodLabel =
      filterStartDate || filterEndDate
        ? `${filterStartDate || 'Start'} to ${filterEndDate || 'Present'}`
        : selectedMonth !== 'ALL'
          ? selectedMonth
          : 'Full Academic Year 2026–2027';
    downloadWordDocument({
      filename: `MUSF_Union_Account_Statement_${new Date().toISOString().split('T')[0]}`,
      title: 'MUSF Official Union Account Statement',
      contentHtml: buildUnionAccountStatementHtml({
        accountData: unifiedAccountData,
        periodLabel,
        unionOfficials: acctOfficials
      })
    });
  };

  const handleExcelAccountStatement = () => {
    const rows = (unifiedAccountData.filteredTxnsChrono || []).map((t) => ({
      Seq: t.seq,
      Date: t.date || '',
      Category: t.subcommittee || '',
      Particulars: t.purpose || '',
      ReceiptOrRef: t.referenceNo || '',
      Type: t.type,
      Income: t.calculatedIncome,
      Expense: t.calculatedExpense,
      RunningBalance: t.calculatedRunningBalance,
      Mode: t.paymentMethod || '',
      RecordedBy: t.recordedBy || ''
    }));
    exportRowsToExcel(
      rows,
      'Union_Account',
      `MUSF_Union_Account_${new Date().toISOString().split('T')[0]}.xlsx`
    );
  };

  // Open modal for new transaction
  const handleOpenAddTxn = () => {
    setEditingTxn(null);
    setTxnForm({
      date: new Date().toISOString().split('T')[0],
      subcommittee: 'General',
      purpose: '',
      type: 'INCOME',
      amount: '',
      paymentMethod: 'Cash',
      referenceNo: `REF-${Date.now().toString().slice(-4)}`,
      remarks: ''
    });
    setIsTxnModalOpen(true);
  };

  // Open modal for editing transaction
  const handleOpenEditTxn = (txn) => {
    setEditingTxn(txn);
    setTxnForm({
      date: txn.date || new Date().toISOString().split('T')[0],
      subcommittee: txn.subcommittee || 'General',
      purpose: txn.purpose || '',
      type: txn.type || (txn.calculatedIncome > 0 ? 'INCOME' : 'EXPENSE'),
      amount: txn.type === 'EXPENSE' ? txn.calculatedExpense : txn.calculatedIncome,
      paymentMethod: txn.paymentMethod || 'Cash',
      referenceNo: txn.referenceNo || '',
      remarks: txn.remarks || ''
    });
    setIsTxnModalOpen(true);
  };

  // Universal edit handler for any transaction in the ledger (including student subscriptions)
  const handleEditLedgerItem = (item) => {
    if (!item) return;

    // 1. If it's a student subscription entry
    if (
      item.sourceKind === 'subscription' ||
      item.receiptId ||
      String(item.id || '').startsWith('ab_sub_') ||
      item.isSubscriptionReceipt
    ) {
      const recId =
        item.receiptId ||
        (String(item.id || '').startsWith('ab_sub_')
          ? item.id.replace('ab_sub_', '')
          : String(item.id || '').replace('sub_', ''));
      const foundSub = (subscriptions || []).find(
        (s) => s.id === recId || s.receiptNo === item.referenceNo || s.receiptNo === item.receiptId
      );
      if (foundSub) {
        handleOpenEditSub(foundSub);
        return;
      }
      handleOpenEditSub({
        id: recId,
        studentName: item.studentName || item.purpose?.split('—')[1]?.split('(')[0]?.trim() || 'Student',
        studentCic: item.studentCic || item.cicNo || '',
        studentClass: item.studentClass || '',
        amount: item.calculatedIncome || item.incomeAmount || item.amount || 1000,
        date: item.date || new Date().toISOString().split('T')[0],
        paymentMethod: item.paymentMethod || 'Cash',
        remarks: item.remarks || '',
        months: ['Full Year 2026–2027']
      });
      return;
    }

    // 2. Regular Account Book Transaction
    handleOpenEditTxn(item);
  };

  // Universal delete/revoke handler for any transaction in the ledger
  const handleDeleteLedgerItem = async (item) => {
    if (!isTreasurer) {
      alert('Strictly view-only: Only the designated Union Treasurer can delete or void ledger transactions.');
      return;
    }
    if (!item) return;
    if (
      item.sourceKind === 'subscription' ||
      item.receiptId ||
      String(item.id || '').startsWith('ab_sub_') ||
      item.isSubscriptionReceipt
    ) {
      const recId =
        item.receiptId ||
        (String(item.id || '').startsWith('ab_sub_')
          ? item.id.replace('ab_sub_', '')
          : String(item.id || '').replace('sub_', ''));
      await handleDeleteSub(recId);
      return;
    }

    if (item.sourceKind === 'payment' || item.isPaymentReceipt) {
      if (typeof voidPayment === 'function') {
        const reason = window.prompt('Enter reason for voiding this student payment receipt:');
        if (reason) {
          await voidPayment(item.id, reason, treasurerName);
        }
      }
      return;
    }

    await handleDeleteTxn(item.id);
  };

  // Submit transaction form
  const handleSaveTxn = async (e) => {
    e.preventDefault();
    if (!isTreasurer) {
      alert('Strictly view-only: Only the designated Union Treasurer can add or update ledger transactions.');
      return;
    }
    if (!txnForm.purpose.trim() || !txnForm.amount) {
      alert('Please fill in description and amount.');
      return;
    }

    const numAmount = Math.abs(Number(txnForm.amount));
    if (isNaN(numAmount) || numAmount <= 0) {
      alert('Please enter a valid positive amount.');
      return;
    }

    const payload = {
      date: txnForm.date,
      subcommittee: txnForm.subcommittee,
      purpose: txnForm.purpose.trim(),
      type: txnForm.type,
      incomeAmount: txnForm.type === 'INCOME' ? numAmount : 0,
      expenseAmount: txnForm.type === 'EXPENSE' ? numAmount : 0,
      paymentMethod: txnForm.paymentMethod,
      referenceNo: txnForm.referenceNo.trim(),
      remarks: txnForm.remarks.trim(),
      recordedBy: treasurerName,
      timestamp: Date.now()
    };

    if (editingTxn) {
      await updateAccountBookTransaction(editingTxn.id, payload);
    } else {
      await addAccountBookTransaction(payload);
    }

    setIsTxnModalOpen(false);
    setEditingTxn(null);
  };

  // Delete transaction
  const handleDeleteTxn = async (id) => {
    if (!isTreasurer) {
      alert('Strictly view-only: Only the designated Union Treasurer can delete transactions.');
      return;
    }
    if (!window.confirm('Are you sure you want to delete this transaction from the official Account Book?')) return;
    await deleteAccountBookTransaction(id);
  };

  // Share receipt via WhatsApp
  const handleShareReceiptWhatsApp = (receipt) => {
    if (!receipt) return;
    const msg = `*MUSF OFFICIAL UNION RECEIPT*\n` +
      `Receipt No: #${receipt.receiptNo}\n` +
      `Student: ${receipt.studentName} (CIC: ${receipt.studentCic || receipt.cicNo || '—'})\n` +
      `Class: ${receipt.studentClass || '—'}\n` +
      `Amount: ₹${Number(receipt.amount || 0).toLocaleString('en-IN')}\n` +
      `Period: ${Array.isArray(receipt.months) ? receipt.months.join(', ') : receipt.month || 'Full Year 2026–2027'}\n` +
      `Payment Mode: ${receipt.paymentMethod || 'Cash'}\n` +
      `Date: ${receipt.date || new Date().toISOString().split('T')[0]}\n` +
      `Issued By: ${receipt.issuedBy || treasurerName}\n` +
      `Status: Officially Verified & Unlocked ✓`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
  };

  // Quick 1-tap collect for a student
  const handleQuickCollect = async (student, amountToCollect = null, term = 'Full Year 2026–2027', method = 'Cash', remarks = '') => {
    if (!isTreasurer) {
      alert('Only the designated Union Treasurer can record student subscriptions.');
      return null;
    }
    if (!student) return null;
    const targetAmt = amountToCollect !== null && amountToCollect !== undefined ? amountToCollect : studentTargetAmount;
    const numAmount = Number(targetAmt);
    if (isNaN(numAmount) || numAmount <= 0) {
      alert('Please enter a valid payment amount.');
      return null;
    }
    const receipt = await recordStudentSubscription({
      studentId: student.id,
      cicNo: student.cicNo,
      studentName: student.name,
      studentClass: getStudentClassName(student),
      amount: numAmount,
      months: [term],
      paymentMethod: method,
      remarks: remarks || `Annual union subscription (${term})`,
      treasurerName: treasurerName
    });
    if (receipt) {
      setLastCollectedReceipt(receipt);
      setStudentSearchText('');
      setSubForm(prev => ({ ...prev, studentId: '' }));
    }
    return receipt;
  };

  // Bulk collect for selected students
  const handleBulkCollect = async (targetStudents, amountPerStudent = null) => {
    if (!isTreasurer) {
      alert('Only the designated Union Treasurer can record bulk student subscriptions.');
      return;
    }
    if (!targetStudents || targetStudents.length === 0) return;
    const perStudent = amountPerStudent !== null && amountPerStudent !== undefined ? Number(amountPerStudent) : studentTargetAmount;
    const totalAmt = targetStudents.length * perStudent;
    if (!window.confirm(`Are you sure you want to record ₹${perStudent.toLocaleString('en-IN')} cash subscription for all ${targetStudents.length} selected students? Total: ₹${totalAmt.toLocaleString('en-IN')}`)) {
      return;
    }
    setIsBulkProcessing(true);
    try {
      let count = 0;
      for (const st of targetStudents) {
        await recordStudentSubscription({
          studentId: st.id,
          cicNo: st.cicNo,
          studentName: st.name,
          studentClass: getStudentClassName(st),
          amount: perStudent,
          months: ['Full Year 2026–2027'],
          paymentMethod: 'Cash',
          remarks: 'Annual union subscription (Bulk class collection)',
          treasurerName: treasurerName
        });
        count++;
      }
      setSelectedRosterIds([]);
      alert(`✓ Successfully recorded ₹${totalAmt.toLocaleString('en-IN')} for ${count} students! All receipts unlocked.`);
    } catch (err) {
      console.error('Bulk subscription error:', err);
      alert('Bulk collection encountered an issue: ' + (err.message || 'Error'));
    } finally {
      setIsBulkProcessing(false);
    }
  };

  const handleToggleSelectRoster = (studentId) => {
    setSelectedRosterIds(prev =>
      prev.includes(studentId) ? prev.filter(id => id !== studentId) : [...prev, studentId]
    );
  };

  const handleSelectAllPendingRoster = () => {
    const pendingInView = rosterStudents
      .filter(s => {
        const stats = studentSubSummaryMap[s.id] || { totalPaid: 0 };
        return stats.totalPaid < studentTargetAmount;
      })
      .map(s => s.id);

    const allSelected = pendingInView.length > 0 && pendingInView.every(id => selectedRosterIds.includes(id));
    if (allSelected) {
      setSelectedRosterIds(prev => prev.filter(id => !pendingInView.includes(id)));
    } else {
      setSelectedRosterIds(prev => Array.from(new Set([...prev, ...pendingInView])));
    }
  };

  // Submit student cash subscription
  const handleRecordStudentSubscription = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!selectedSubStudent) {
      alert('Please search and select a student.');
      return;
    }
    if (!subForm.months || subForm.months.length === 0) {
      alert('Please select at least one period or month.');
      return;
    }
    const numAmount = Number(subForm.amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      alert('Please enter a valid positive payment amount.');
      return;
    }

    const receipt = await recordStudentSubscription({
      studentId: selectedSubStudent.id,
      cicNo: selectedSubStudent.cicNo,
      studentName: selectedSubStudent.name,
      studentClass: getStudentClassName(selectedSubStudent),
      amount: numAmount,
      months: subForm.months,
      paymentMethod: subForm.paymentMethod,
      remarks: subForm.remarks,
      treasurerName: treasurerName
    });

    setIsCashSubModalOpen(false);
    if (receipt) {
      setLastCollectedReceipt(receipt);
      setViewingReceipt(receipt);
      setIsReceiptViewOpen(true);
    }
  };

  // Save Opening Balance in Firestore (Supports 0 and any positive number cleanly)
  const handleSaveOpeningBalance = (e) => {
    e.preventDefault();
    const num = Number(openingBalInput);
    const val = isNaN(num) || num < 0 ? 0 : num;
    if (typeof updateSettings === 'function') {
      updateSettings({ fundOpeningBalance: val }, currentUser?.name || treasurerName);
    }
    setIsOpeningBalModalOpen(false);
  };

  // Open Edit Subscription Modal
  const handleOpenEditSub = (sub) => {
    setEditingSub(sub);
    setEditSubForm({
      amount: sub.amount || 1000,
      date: sub.date || new Date().toISOString().split('T')[0],
      paymentMethod: sub.paymentMethod || 'Cash',
      remarks: sub.remarks || '',
      months: Array.isArray(sub.months) ? sub.months : [sub.month || 'Full Year 2026–2027']
    });
    setIsEditSubModalOpen(true);
  };

  // Save Edit Subscription
  const handleSaveEditSub = async (e) => {
    e.preventDefault();
    if (!editingSub) return;
    const numAmount = Number(editSubForm.amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      alert('Please enter a valid amount.');
      return;
    }
    if (typeof updateStudentSubscription === 'function') {
      await updateStudentSubscription(editingSub.id, {
        amount: numAmount,
        date: editSubForm.date,
        paymentMethod: editSubForm.paymentMethod,
        remarks: editSubForm.remarks,
        months: editSubForm.months,
        month: editSubForm.months.join(', ')
      }, treasurerName);
    }
    setIsEditSubModalOpen(false);
    setEditingSub(null);
  };

  // Delete/Revoke Subscription
  const handleDeleteSub = async (id) => {
    if (!window.confirm('Are you sure you want to revoke this student subscription receipt? The corresponding income entry in the Account Book will also be deleted.')) return;
    if (typeof deleteSubscriptionReceipt === 'function') {
      await deleteSubscriptionReceipt(id, treasurerName);
    }
  };

  // Print Full Account Book
  const handlePrintAccountBook = () => {
    window.print();
  };

  // Print Selected Days Statement (Clean Date Range Print)
  const handlePrintDateRange = () => {
    const sDate = printStartDate || filterStartDate || '2026-06-01';
    const eDate = printEndDate || filterEndDate || new Date().toISOString().split('T')[0];

    const rangeTxns = [...(accountBook || [])]
      .filter(t => t.date && t.date >= sDate && t.date <= eDate)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    let rangeIncome = 0;
    let rangeExpense = 0;
    rangeTxns.forEach(t => {
      rangeIncome += Number(t.incomeAmount || (t.type === 'INCOME' ? t.amount : 0) || 0);
      rangeExpense += Number(t.expenseAmount || (t.type === 'EXPENSE' ? t.amount : 0) || 0);
    });

    const rowsHtml = rangeTxns.map((t, idx) => `
      <tr style="border-bottom: 1px solid #e2e8f0; font-size: 11px;">
        <td style="padding: 6px 8px; text-align: center;">${idx + 1}</td>
        <td style="padding: 6px 8px; font-family: monospace;">${t.date || '-'}</td>
        <td style="padding: 6px 8px;">${t.subcommittee || 'General'}</td>
        <td style="padding: 6px 8px; font-weight: 600;">${t.purpose || '-'}</td>
        <td style="padding: 6px 8px; text-align: center; font-weight: bold; color: ${t.type === 'INCOME' ? '#047857' : '#b91c1c'}">${t.type}</td>
        <td style="padding: 6px 8px; text-align: right; font-family: monospace; color: #047857;">${Number(t.incomeAmount || (t.type === 'INCOME' ? t.amount : 0)) > 0 ? '+₹' + Number(t.incomeAmount || t.amount).toLocaleString('en-IN') : '-'}</td>
        <td style="padding: 6px 8px; text-align: right; font-family: monospace; color: #b91c1c;">${Number(t.expenseAmount || (t.type === 'EXPENSE' ? t.amount : 0)) > 0 ? '-₹' + Number(t.expenseAmount || t.amount).toLocaleString('en-IN') : '-'}</td>
        <td style="padding: 6px 8px; font-size: 10px;">${t.paymentMethod || 'Cash'} ${t.referenceNo ? `(${t.referenceNo})` : ''}</td>
        <td style="padding: 6px 8px; font-size: 10px; color: #64748b;">${t.remarks || '-'}</td>
      </tr>
    `).join('');

    const htmlDoc = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; padding: 20px; color: #0f172a;">
        <div style="text-align: center; border-bottom: 2px solid #0f2a4a; padding-bottom: 12px; margin-bottom: 16px;">
          <h3 style="margin: 0; font-size: 11px; letter-spacing: 2px; color: #0e7c86; text-transform: uppercase;">Majlis Umariyya Students' Federation (MUSF)</h3>
          <h1 style="margin: 4px 0; font-size: 20px; color: #0f2a4a;">CENTRAL UNION TREASURY • ACCOUNT BOOK STATEMENT</h1>
          <p style="margin: 0; font-size: 12px; color: #475569;">Official Financial Ledger for Period: <strong>${sDate}</strong> to <strong>${eDate}</strong></p>
        </div>

        <div style="display: flex; justify-content: space-between; margin-bottom: 16px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px;">
          <div><span style="font-size: 10px; color: #64748b; display: block;">PERIOD TRANSACTIONS</span><strong style="font-size: 14px;">${rangeTxns.length} records</strong></div>
          <div><span style="font-size: 10px; color: #047857; display: block;">TOTAL INCOME</span><strong style="font-size: 14px; color: #047857;">+₹${rangeIncome.toLocaleString('en-IN')}</strong></div>
          <div><span style="font-size: 10px; color: #b91c1c; display: block;">TOTAL EXPENSES</span><strong style="font-size: 14px; color: #b91c1c;">-₹${rangeExpense.toLocaleString('en-IN')}</strong></div>
          <div><span style="font-size: 10px; color: #0f2a4a; display: block;">NET PERIOD FLOW</span><strong style="font-size: 14px; color: #0f2a4a;">₹${(rangeIncome - rangeExpense).toLocaleString('en-IN')}</strong></div>
        </div>

        <table style="width: 100%; border-collapse: collapse; text-align: left; margin-bottom: 24px;">
          <thead>
            <tr style="background: #0f2a4a; color: white; font-size: 10px; text-transform: uppercase;">
              <th style="padding: 8px; text-align: center;">#</th>
              <th style="padding: 8px;">Date</th>
              <th style="padding: 8px;">Subcommittee</th>
              <th style="padding: 8px;">Purpose / Description</th>
              <th style="padding: 8px; text-align: center;">Type</th>
              <th style="padding: 8px; text-align: right;">Income (₹)</th>
              <th style="padding: 8px; text-align: right;">Expense (₹)</th>
              <th style="padding: 8px;">Method / Ref</th>
              <th style="padding: 8px;">Remarks</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || '<tr><td colspan="9" style="text-align: center; padding: 20px; color: #94a3b8;">No transactions found in this date range.</td></tr>'}
          </tbody>
        </table>

        <div style="margin-top: 40px; display: flex; justify-content: space-between; border-top: 1px solid #cbd5e1; padding-top: 20px; font-size: 11px;">
          <div>
            <p style="margin: 0; font-weight: bold;">${treasurerName}</p>
            <p style="margin: 0; color: #64748b;">Designated Executive Treasurer &bull; MUSF</p>
          </div>
          <div style="text-align: right;">
            <p style="margin: 0; font-weight: bold;">General Secretary / Staff Advisor</p>
            <p style="margin: 0; color: #64748b;">Majlis Umariyya Wafy College</p>
          </div>
        </div>
      </div>
    `;

    printHtmlDocument({
      title: `MUSF-Statement-${sDate}-to-${eDate}`,
      contentHtml: htmlDoc
    });
    setIsPrintRangeModalOpen(false);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* ========================================================================= */}
      {/* 1. CLEAN BENTO HEADER & BALANCE SUMMARY                                   */}
      {/* ========================================================================= */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#07244C] via-[#0A264A] to-[#0E7C86] text-white p-6 sm:p-8 shadow-xl border border-teal-800/40">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-xs border border-white/20 text-[11px] font-bold text-teal-200 uppercase tracking-wider">
                <Receipt className="w-3.5 h-3.5 text-teal-300" />
                <span>Central Union Treasury</span>
              </span>
              <span className="text-xs font-semibold text-slate-200 bg-white/10 px-3 py-1 rounded-full border border-white/15">
                Designated Treasurer: <strong className="font-extrabold text-white">{treasurerName}</strong>
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white">
              ACCOUNT BOOK : 2026–2027
            </h1>
            <p className="text-xs sm:text-sm text-teal-100/90 max-w-xl font-medium leading-relaxed">
              Official Institutional Financial Register of Majlis Umariyya Students' Federation (MUSF). Double-entry verified treasury ledger, student annual subscriptions, and liquid reserves.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="p-4 sm:p-5 rounded-2xl bg-black/30 backdrop-blur-md border border-white/15 shadow-inner text-right min-w-[210px]">
              <span className="text-[11px] uppercase font-bold tracking-wider text-teal-200 block">
                Net Closing Balance
              </span>
              <span className="text-3xl sm:text-4xl font-black text-white font-mono tabular-nums block mt-0.5">
                ₹{finalRunningBalance.toLocaleString('en-IN')}
              </span>
              <span className="text-[11px] text-emerald-300 font-semibold block mt-1 flex items-center justify-end gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Audited Liquid Reserves</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Admin Read-Only Notice Banner */}
      {!isTreasurer && (
        <div className="p-3.5 px-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/80 text-amber-900 dark:text-amber-200 text-xs flex flex-wrap items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              <strong>Admin Audited Overview:</strong> Balance overview &amp; pending expenses only. Sole write, transaction editing, and student receipt issuance authority is held exclusively by designated Executive Treasurer (<strong>{treasurerName}</strong>).
            </span>
          </div>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-xl bg-amber-200/80 dark:bg-amber-900/80 text-amber-900 dark:text-amber-200">
            Read-Only Audited Mode
          </span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. CONSOLIDATED BENTO SUMMARY CARDS (NO DUPLICATES)                       */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Opening Balance with single Edit button */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0D1929] border border-slate-200/90 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Opening Balance
            </span>
            {canEditOpeningBalance && (
              <button
                type="button"
                onClick={() => {
                  setOpeningBalInput(openingBalance);
                  setIsOpeningBalModalOpen(true);
                }}
                className="px-2.5 py-1 rounded-lg text-xs font-bold bg-teal-50 dark:bg-teal-950/60 text-[#0E7C86] dark:text-teal-300 border border-teal-200/80 dark:border-teal-800 hover:bg-teal-100 dark:hover:bg-teal-900/80 transition inline-flex items-center gap-1 cursor-pointer"
                title="Edit Opening Balance"
              >
                <Edit2 className="w-3 h-3" />
                <span>Edit</span>
              </button>
            )}
          </div>
          <div className="my-2">
            <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tabular-nums font-mono">
              ₹{openingBalance.toLocaleString('en-IN')}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              Balance B/F 2026–2027
            </div>
          </div>
        </div>

        {/* Card 2: Total Income */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0D1929] border border-slate-200/90 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
              Total Income
            </span>
            <div className="w-6 h-6 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <TrendingUp className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="my-2">
            <div className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums font-mono">
              +₹{unifiedSummary.totalIncome.toLocaleString('en-IN')}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              Subs: ₹{unifiedSummary.studentIncome.toLocaleString('en-IN')} • Other: ₹{unifiedSummary.otherIncome.toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        {/* Card 3: Total Expenses */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0D1929] border border-slate-200/90 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-rose-700 dark:text-rose-400 uppercase tracking-wider">
              Total Expenses
            </span>
            <div className="w-6 h-6 rounded-lg bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <TrendingDown className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="my-2">
            <div className="text-2xl sm:text-3xl font-black text-rose-600 dark:text-rose-400 tabular-nums font-mono">
              -₹{unifiedSummary.totalExpense.toLocaleString('en-IN')}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              Operational &amp; Wings Outflow
            </div>
          </div>
        </div>

        {/* Card 4: Net / Closing Balance */}
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#0F2A4A] to-[#0E7C86] text-white border border-[#0F2A4A] dark:border-slate-700 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-teal-200 uppercase tracking-wider">
              Closing Reserve
            </span>
            <div className="w-6 h-6 rounded-lg bg-white/20 text-teal-200 flex items-center justify-center">
              <ShieldCheck className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="my-2">
            <div className="text-2xl sm:text-3xl font-black tabular-nums font-mono text-white">
              ₹{unifiedSummary.closingBalance.toLocaleString('en-IN')}
            </div>
            <div className="text-[11px] text-emerald-300 font-medium mt-0.5">
              Audited Active Treasury
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. SEGMENTED SWITCHER & ACTION TOOLBAR                                    */}
      {/* ========================================================================= */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#0D1929] border border-slate-200/90 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Clean, Non-wrapping Segmented Switcher */}
        <div className="inline-flex p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 w-full sm:w-auto overflow-x-auto">
          {(currentUser?.role === 'admin'
            ? [
                { id: 'pending_expenses', label: 'Balance & Expenses', count: allExpenses.length, icon: TrendingDown },
                { id: 'ledger', label: 'Audited Ledger', count: processedTxns.length, icon: FileText },
                { id: 'student_dues', label: 'Student Dues', count: `${unifiedSummary.balancePendingStudentsCount} due`, icon: Users },
                { id: 'receipts', label: 'Receipts', count: issuedReceipts.length, icon: Receipt }
              ]
            : [
                { id: 'ledger', label: 'Ledger', count: processedTxns.length, icon: FileText },
                { id: 'student_dues', label: 'Student Dues', count: `${unifiedSummary.balancePendingStudentsCount} due`, icon: Users },
                { id: 'receipts', label: 'Receipts', count: issuedReceipts.length, icon: Receipt }
              ]
          ).map(tab => {
            const Icon = tab.icon;
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSection(tab.id)}
                className={`flex-1 sm:flex-initial px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-white dark:bg-[#07244C] text-[#07244C] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono ${
                  isActive
                    ? 'bg-teal-100 dark:bg-teal-900/60 text-[#0E7C86] dark:text-teal-300 font-bold'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right: Integrated Actions & Exports */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
          {/* Print Selected Days */}
          <button
            type="button"
            onClick={() => {
              setPrintStartDate(filterStartDate || '2026-06-01');
              setPrintEndDate(filterEndDate || new Date().toISOString().split('T')[0]);
              setIsPrintRangeModalOpen(true);
            }}
            className="px-3 py-1.5 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/40 hover:bg-teal-100 dark:hover:bg-teal-900 text-[#0E7C86] dark:text-teal-300 font-bold text-xs transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
            title="Print transactions for selected date range"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Print Selected Days</span>
          </button>

          {/* Print All / Statement */}
          <button
            type="button"
            onClick={handlePrintAccountStatement}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs transition flex items-center gap-1 cursor-pointer"
            title="Print Full Statement"
          >
            <Printer className="w-3.5 h-3.5 text-slate-500" />
            <span>Print All</span>
          </button>

          {/* Export Excel */}
          <button
            type="button"
            onClick={handleExcelAccountStatement}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs transition flex items-center gap-1 cursor-pointer"
            title="Export to Excel"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600" />
            <span>Excel</span>
          </button>

          {/* Export Word */}
          <button
            type="button"
            onClick={handleWordAccountStatement}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs transition flex items-center gap-1 cursor-pointer"
            title="Export to Word"
          >
            <FileText className="w-3.5 h-3.5 text-blue-600" />
            <span>Word</span>
          </button>

          {/* Treasurer Actions */}
          {isTreasurer && (
            <>
              <button
                type="button"
                onClick={() => setIsCashSubModalOpen(true)}
                className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 active:scale-98 text-white font-bold text-xs transition shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>Record ₹1,000 Fee</span>
              </button>

              <button
                type="button"
                onClick={handleOpenAddTxn}
                className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#07244C] via-[#0E446E] to-[#0E7C86] hover:brightness-110 active:scale-98 text-white font-bold text-xs transition shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Txn</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3.1 ADMIN ONLY: BALANCE & PENDING EXPENSES OVERVIEW                       */}
      {/* ========================================================================= */}
      {activeSection === 'pending_expenses' && (
        <div className="space-y-6">
          {/* Quick Summary of Balance & Outflows */}
          <div className="p-5 rounded-3xl bg-white dark:bg-[#0D1929] border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800/80 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#0E7C86] dark:text-teal-400" />
                  <span>Central Treasury Balance &amp; Outflows</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Audited overview of current liquid balances, verified expenditures, and outstanding student subscription dues.
                </p>
              </div>
              <span className="px-3 py-1 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-[#0E7C86] dark:text-teal-300 font-bold text-xs font-mono">
                Closing Reserve: ₹{unifiedSummary.closingBalance.toLocaleString('en-IN')}
              </span>
            </div>

            {/* 3 Metric Pills */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Opening Balance</span>
                <span className="text-lg font-black text-slate-800 dark:text-slate-100 font-mono">
                  ₹{openingBalance.toLocaleString('en-IN')}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Audited Balance B/F 2026–2027</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-rose-50/60 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-900/60">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400 block">Total Expenses</span>
                <span className="text-lg font-black text-rose-600 dark:text-rose-400 font-mono">
                  -₹{unifiedSummary.totalExpense.toLocaleString('en-IN')}
                </span>
                <span className="text-[10px] text-rose-700/80 dark:text-rose-400/80 block mt-0.5">
                  {allExpenses.length} verified expenditure transactions
                </span>
              </div>

              <div className="p-3.5 rounded-2xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/60">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 block">Student Dues Pending</span>
                <span className="text-lg font-black text-amber-600 dark:text-amber-400 font-mono">
                  ₹{subscriptionStats.balancePending.toLocaleString('en-IN')}
                </span>
                <span className="text-[10px] text-amber-800/80 dark:text-amber-300/80 block mt-0.5">
                  {unifiedSummary.balancePendingStudentsCount} students pending ₹{studentTargetAmount.toLocaleString('en-IN')} fee
                </span>
              </div>
            </div>
          </div>

          {/* Expenses Table (Audited Outflows) */}
          <div className="rounded-3xl bg-white dark:bg-[#0D1929] border border-slate-200/90 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <TrendingDown className="w-4 h-4 text-rose-600" />
                  <span>Itemized Expenses &amp; Disbursed Outflows</span>
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  All expenditure transactions verified by Central Treasury.
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/60 px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-900">
                {allExpenses.length} Records
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[700px]">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    <th className="py-3 px-3.5">Date</th>
                    <th className="py-3 px-3.5">Subcommittee</th>
                    <th className="py-3 px-4">Purpose / Voucher</th>
                    <th className="py-3 px-3.5 text-right">Amount (₹)</th>
                    <th className="py-3 px-3.5">Payment Method</th>
                    <th className="py-3 px-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs text-slate-700 dark:text-slate-200">
                  {allExpenses.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400">
                        <Receipt className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-600 mb-1" />
                        <p className="font-semibold text-xs">No expense transactions recorded yet.</p>
                      </td>
                    </tr>
                  ) : (
                    allExpenses.map((exp) => (
                      <tr key={exp.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-3.5 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                          {exp.date}
                        </td>
                        <td className="py-3 px-3.5">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-semibold">
                            {exp.subcommittee || 'General'}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">
                          <div className="font-semibold">{exp.purpose}</div>
                          {exp.remarks && <div className="text-[10px] text-slate-400">{exp.remarks}</div>}
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                          -₹{Number(exp.expenseAmount || exp.amount || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3.5 text-slate-600 dark:text-slate-400 text-[11px]">
                          {exp.paymentMethod || 'Cash'}
                          {exp.referenceNo && <span className="font-mono text-[10px] text-slate-400 block">{exp.referenceNo}</span>}
                        </td>
                        <td className="py-3 px-3.5">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-[10px] font-bold">
                            Audited
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Class-wise Pending Student Dues Table */}
          <div className="rounded-3xl bg-white dark:bg-[#0D1929] border border-slate-200/90 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-amber-600" />
                  <span>Class-Wise Student Dues Summary</span>
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Target collection ₹{studentTargetAmount.toLocaleString('en-IN')} per student across enrolled classes.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('student_dues')}
                className="text-xs font-bold text-[#0E7C86] dark:text-teal-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>View Full Roster</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[650px]">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    <th className="py-3 px-3.5">Class / Batch</th>
                    <th className="py-3 px-3.5 text-center">Enrolled</th>
                    <th className="py-3 px-3.5 text-right">Target (₹)</th>
                    <th className="py-3 px-3.5 text-right">Collected (₹)</th>
                    <th className="py-3 px-3.5 text-right">Balance Pending (₹)</th>
                    <th className="py-3 px-3.5 text-center">Pending Count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs text-slate-700 dark:text-slate-200">
                  {classBreakdownList.map((cls) => (
                    <tr key={cls.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-3.5 font-bold text-slate-900 dark:text-white">
                        {cls.name}
                      </td>
                      <td className="py-3 px-3.5 text-center font-mono">
                        {cls.count}
                      </td>
                      <td className="py-3 px-3.5 text-right font-mono text-slate-500">
                        ₹{cls.target.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        ₹{cls.collected.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3.5 text-right font-mono font-bold text-amber-600 dark:text-amber-400">
                        ₹{cls.pending.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3.5 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          cls.pendingCount > 0 ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        }`}>
                          {cls.pendingCount} pending
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. TAB 1: CASHBOOK LEDGER                                                 */}
      {/* ========================================================================= */}
      {activeSection === 'ledger' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-[#0D1929] p-3.5 rounded-2xl border border-slate-200/90 dark:border-slate-800">
            {/* Type Filter Buttons */}
            <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
              {[
                { id: 'ALL', label: 'All Transactions' },
                { id: 'INCOME', label: 'Income Only' },
                { id: 'EXPENSE', label: 'Expense Only' }
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterType(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    filterType === tab.id
                      ? 'bg-[#0E7C86] text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Date Range, Search & Subcommittee Filter */}
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
              <div className="flex items-center gap-1 text-xs">
                <input
                  type="date"
                  value={filterStartDate}
                  onChange={(e) => setFilterStartDate(e.target.value)}
                  className="px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-300 outline-none"
                  title="Filter From Date"
                />
                <span className="text-slate-400 font-bold">&ndash;</span>
                <input
                  type="date"
                  value={filterEndDate}
                  onChange={(e) => setFilterEndDate(e.target.value)}
                  className="px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-300 outline-none"
                  title="Filter To Date"
                />
                {(filterStartDate || filterEndDate) && (
                  <button
                    type="button"
                    onClick={() => { setFilterStartDate(''); setFilterEndDate(''); }}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    title="Clear Date Filter"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="relative flex-1 sm:w-48">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search purpose, ref..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
                />
              </div>

              <select
                value={filterSubcommittee}
                onChange={(e) => setFilterSubcommittee(e.target.value)}
                className="py-1.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 outline-none focus:border-[#0E7C86] cursor-pointer"
              >
                <option value="ALL">All Categories</option>
                <option value="__STUDENT_INCOME__">Student Incomes (Fees &amp; Subscriptions)</option>
                {SUBCOMMITTEES.map(sc => (
                  <option key={sc} value={sc}>{sc}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Ledger Table */}
          <div className="rounded-3xl bg-white dark:bg-[#0D1929] border border-slate-200/90 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[900px]">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    <th className="py-3 px-3.5 text-center w-12">#</th>
                    <th className="py-3 px-3.5">Date</th>
                    <th className="py-3 px-3.5">Subcommittee</th>
                    <th className="py-3 px-4">Purpose / Description</th>
                    <th className="py-3 px-3.5 text-center">Type</th>
                    <th className="py-3 px-3.5 text-right">Income (₹)</th>
                    <th className="py-3 px-3.5 text-right">Expense (₹)</th>
                    <th className="py-3 px-3.5 text-right">Running Balance (₹)</th>
                    <th className="py-3 px-3.5">Method & Ref</th>
                    <th className="py-3 px-3.5">Remarks</th>
                    <th className="py-3 px-3.5 text-center w-20">{isTreasurer ? 'Actions' : 'Status'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs text-slate-700 dark:text-slate-200">
                  {/* Initial Row: Opening Balance Row */}
                  <tr className="bg-teal-50/40 dark:bg-teal-950/20 font-semibold">
                    <td className="py-2.5 px-3.5 text-center text-slate-400">0</td>
                    <td className="py-2.5 px-3.5 text-slate-500 font-mono text-[11px]">2026-06-01</td>
                    <td className="py-2.5 px-3.5">
                      <span className="px-2 py-0.5 rounded-md bg-teal-100 dark:bg-teal-900/60 text-[#0E7C86] dark:text-teal-300 text-[10px] font-bold">
                        Central Treasury
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-bold text-[#07244C] dark:text-teal-200">
                      Opening Balance: Academic Year 2026–2027
                    </td>
                    <td className="py-2.5 px-3.5 text-center">
                      <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold">
                        RESERVE
                      </span>
                    </td>
                    <td className="py-2.5 px-3.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      ₹{openingBalance.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 px-3.5 text-right font-mono text-slate-400">-</td>
                    <td className="py-2.5 px-3.5 text-right font-mono font-bold text-[#07244C] dark:text-white">
                      ₹{openingBalance.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 px-3.5 text-slate-500 text-[11px]">Bank Transfer &bull; OB-2627</td>
                    <td className="py-2.5 px-3.5 text-slate-500 text-[11px]">Audited carryover</td>
                    <td className="py-2.5 px-3.5 text-center">
                      {canEditOpeningBalance ? (
                        <button
                          type="button"
                          onClick={() => {
                            setOpeningBalInput(openingBalance);
                            setIsOpeningBalModalOpen(true);
                          }}
                          className="p-1.5 text-[#0E7C86] hover:bg-teal-50 dark:hover:bg-teal-950/60 rounded-lg transition cursor-pointer"
                          title="Edit Opening Balance"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <span className="text-[10px] text-slate-400 font-medium">B/F</span>
                      )}
                    </td>
                  </tr>

                  {processedTxns.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="py-12 text-center text-slate-400">
                        <Receipt className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                        <p className="font-semibold text-sm">No transactions match the selected filters.</p>
                        <p className="text-xs text-slate-500">Record a new transaction or reset filters.</p>
                      </td>
                    </tr>
                  ) : (
                    processedTxns.map((item) => (
                      <tr
                        key={item.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-3.5 text-center font-mono text-slate-400 text-[11px]">
                          {item.seq}
                        </td>
                        <td className="py-3 px-3.5 font-mono text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {item.date}
                        </td>
                        <td className="py-3 px-3.5">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-semibold whitespace-nowrap">
                            {item.subcommittee || 'General'}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-white max-w-xs">
                          <div className="truncate font-semibold">{item.purpose}</div>
                          {item.recordedBy && (
                            <div className="text-[10px] text-slate-400">By: {item.recordedBy}</div>
                          )}
                        </td>
                        <td className="py-3 px-3.5 text-center">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                            item.type === 'INCOME'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                          }`}>
                            {item.type}
                          </span>
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          {item.calculatedIncome > 0 ? `+₹${item.calculatedIncome.toLocaleString('en-IN')}` : '-'}
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                          {item.calculatedExpense > 0 ? `-₹${item.calculatedExpense.toLocaleString('en-IN')}` : '-'}
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          ₹{item.calculatedRunningBalance.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3.5 text-slate-600 dark:text-slate-400 text-[11px]">
                          <div>{item.paymentMethod || 'Cash'}</div>
                          {item.referenceNo && (
                            <div className="font-mono text-[10px] text-slate-400 truncate">{item.referenceNo}</div>
                          )}
                        </td>
                        <td className="py-3 px-3.5 text-slate-500 text-[11px] max-w-[140px] truncate" title={item.remarks}>
                          {item.remarks || '-'}
                        </td>
                        {isTreasurer ? (
                          <td className="py-3 px-3.5 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleEditLedgerItem(item)}
                                className="p-1 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                                title={
                                  item.sourceKind === 'subscription' || item.receiptId || item.isSubscriptionReceipt
                                    ? 'Edit Student Subscription Receipt'
                                    : 'Edit Transaction'
                                }
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteLedgerItem(item)}
                                className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                                title="Delete Transaction / Revoke Receipt"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                              {(item.receiptNo || item.referenceNo) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const rec =
                                      (subscriptions || []).find(
                                        (s) =>
                                          s.id === item.receiptId ||
                                          s.receiptNo === item.referenceNo ||
                                          s.receiptNo === item.receiptId
                                      ) || item;
                                    setViewingReceipt(rec);
                                    setIsReceiptViewOpen(true);
                                  }}
                                  className="p-1 rounded-lg text-slate-400 hover:text-[#0E7C86] hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                                  title="View Official Receipt Voucher"
                                >
                                  <Receipt className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        ) : (
                          <td className="py-3 px-3.5 text-center">
                            {(item.receiptNo || item.referenceNo) ? (
                              <button
                                type="button"
                                onClick={() => {
                                  const rec =
                                    (subscriptions || []).find(
                                      (s) =>
                                        s.id === item.receiptId ||
                                        s.receiptNo === item.referenceNo ||
                                        s.receiptNo === item.receiptId
                                    ) || item;
                                  setViewingReceipt(rec);
                                  setIsReceiptViewOpen(true);
                                }}
                                className="px-2 py-0.5 rounded-lg bg-teal-50 hover:bg-teal-100 dark:bg-teal-950/60 text-[#0E7C86] dark:text-teal-300 font-bold text-[10px] transition cursor-pointer inline-flex items-center gap-1"
                                title="View Audited Voucher"
                              >
                                <Receipt className="w-3 h-3" />
                                <span>Voucher</span>
                              </button>
                            ) : (
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 text-[10px] font-bold">
                                Cleared
                              </span>
                            )}
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. TAB 2: STUDENT ANNUAL SUBSCRIPTION & DUES DESK                         */}
      {/* ========================================================================= */}
      {activeSection === 'student_dues' && (
        <div className="space-y-4">
          {/* Top Header & Analytics Dashboard */}
          <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-[#0D1929] border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-teal-100 dark:bg-teal-900/60 text-[#0E7C86] dark:text-teal-300">
                    <Receipt className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-black text-[#07244C] dark:text-white">
                      Student Annual Subscription Desk (വാർഷിക വരിസംഖ്യ കളക്ഷൻ)
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                      Standard Annual Union Requirement: ₹1,000 / Student / Year • Academic Year 2026–2027
                    </p>
                  </div>
                </div>
              </div>

              {/* Sub-Desk View Switcher */}
              <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 w-full sm:w-auto">
                {[
                  { id: 'counter', label: '⚡ Rapid Counter Desk', icon: Zap },
                  { id: 'roster', label: '📋 Class Roster & Bulk', icon: Users }
                ].map(tab => {
                  const Icon = tab.icon;
                  const isActive = subDeskTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSubDeskTab(tab.id)}
                      className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-white dark:bg-[#07244C] text-[#07244C] dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Subscription Progress & Stat Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block truncate">
                    Target (₹{studentTargetAmount.toLocaleString('en-IN')} / Student)
                  </span>
                  {isTreasurer && (
                    <button
                      type="button"
                      onClick={() => {
                        setTempTargetAmount(studentTargetAmount);
                        setIsTargetModalOpen(true);
                      }}
                      className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-teal-50 dark:bg-teal-950/60 text-[#0E7C86] dark:text-teal-300 border border-teal-200/80 dark:border-teal-800 hover:bg-teal-100 transition inline-flex items-center gap-1 cursor-pointer shrink-0"
                      title="Edit student subscription target amount"
                    >
                      <Edit2 className="w-2.5 h-2.5" />
                      <span>{tr('Edit', 'മാറ്റുക')}</span>
                    </button>
                  )}
                </div>
                <div className="text-base font-black text-slate-800 dark:text-white tabular-nums mt-0.5">
                  ₹{subscriptionStats.totalTarget.toLocaleString('en-IN')}
                </div>
                <span className="text-[10px] text-slate-400 block mt-0.5 font-medium">
                  {subscriptionStats.totalStudents} Enrolled Students
                </span>
              </div>

              <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/50">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 block">Collected So Far</span>
                <div className="text-base font-black text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                  ₹{subscriptionStats.totalCollected.toLocaleString('en-IN')}
                </div>
                <span className="text-[10px] text-emerald-700/70 dark:text-emerald-300/70 block mt-0.5 font-medium">
                  {subscriptionStats.fullySettledCount} Fully Paid • {subscriptionStats.percentage}% Complete
                </span>
              </div>

              <div className="p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 block">Balance Pending</span>
                <div className="text-base font-black text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
                  ₹{subscriptionStats.balancePending.toLocaleString('en-IN')}
                </div>
                <span className="text-[10px] text-amber-700/70 dark:text-amber-300/70 block mt-0.5 font-medium">
                  {subscriptionStats.zeroCount + subscriptionStats.partialCount} Students with Dues
                </span>
              </div>

              <div className="p-3 rounded-2xl bg-gradient-to-br from-[#07244C] to-[#0E7C86] text-white">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300 block">Collection Rate</span>
                <div className="text-base font-black tabular-nums mt-0.5">
                  {subscriptionStats.percentage}%
                </div>
                <div className="w-full bg-white/20 h-1.5 rounded-full overflow-hidden mt-1.5">
                  <div
                    className="bg-emerald-400 h-full rounded-full transition-all duration-500"
                    style={{ width: `${subscriptionStats.percentage}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Last Collected Success Notification */}
            {lastCollectedReceipt && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 animate-in fade-in slide-in-from-top-1 duration-200">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                      ✓ Receipt #{lastCollectedReceipt.receiptNo} Issued for {lastCollectedReceipt.studentName} (₹{Number(lastCollectedReceipt.amount || 0).toLocaleString('en-IN')})
                    </div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                      Auto-credited to Union Account Book • Receipt unlocked on student dashboard
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setViewingReceipt(lastCollectedReceipt);
                      setIsReceiptViewOpen(true);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>View &amp; Print</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShareReceiptWhatsApp(lastCollectedReceipt)}
                    className="px-3 py-1.5 rounded-xl bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-200 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                    title="Share Receipt via WhatsApp"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLastCollectedReceipt(null)}
                    className="p-1 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-emerald-200/50"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* ======================================================================= */}
          {/* SUB-VIEW 1: RAPID COUNTER DESK (INSTANT CIC LOOKUP & 1-TAP ENTRY)       */}
          {/* ======================================================================= */}
          {subDeskTab === 'counter' && (
            <div className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-[#0D1929] border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-5">
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-[#07244C] dark:text-teal-300 mb-2">
                  1. Search Student by CIC Number or Name
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    autoFocus
                    placeholder="Enter CIC Number (e.g. 21229) or Student Name..."
                    value={studentSearchText}
                    onChange={(e) => {
                      const val = e.target.value;
                      setStudentSearchText(val);
                      // Auto-select if exact CIC matches
                      const exact = students.find(s => String(s.cicNo).toLowerCase() === val.trim().toLowerCase());
                      if (exact) {
                        setSubForm(prev => ({ ...prev, studentId: exact.id }));
                      }
                    }}
                    className="w-full pl-11 pr-10 py-3 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white outline-none focus:border-[#0E7C86] focus:bg-white transition"
                  />
                  {studentSearchText && (
                    <button
                      type="button"
                      onClick={() => {
                        setStudentSearchText('');
                        setSubForm(prev => ({ ...prev, studentId: '' }));
                      }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Candidate Suggestions as User Types */}
                {studentSearchText.trim() && (
                  <div className="mt-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto shadow-md">
                    {students
                      .filter(s => {
                        const q = studentSearchText.toLowerCase();
                        return (
                          String(s.cicNo || '').toLowerCase().includes(q) ||
                          String(s.name || '').toLowerCase().includes(q) ||
                          getStudentClassName(s).toLowerCase().includes(q)
                        );
                      })
                      .slice(0, 8)
                      .map(s => {
                        const isSelected = subForm.studentId === s.id;
                        const sStats = studentSubSummaryMap[s.id] || { totalPaid: 0 };
                        const sPaid = sStats.totalPaid;
                        const sBal = Math.max(0, 1000 - sPaid);
                        return (
                          <div
                            key={s.id}
                            onClick={() => {
                              setSubForm(prev => ({ ...prev, studentId: s.id }));
                              setStudentSearchText(`${s.name} (CIC: ${s.cicNo})`);
                            }}
                            className={`p-3 flex items-center justify-between cursor-pointer transition ${
                              isSelected
                                ? 'bg-teal-50 dark:bg-teal-950/60 border-l-4 border-[#0E7C86]'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-[#07244C] dark:text-teal-300 font-bold flex items-center justify-center text-xs">
                                {s.name?.slice(0, 2).toUpperCase() || 'ST'}
                              </div>
                              <div>
                                <div className="text-xs font-bold text-slate-900 dark:text-white">
                                  {s.name}
                                </div>
                                <div className="text-[11px] text-slate-500 font-mono">
                                  CIC: <span className="font-bold text-[#0E7C86]">{s.cicNo}</span> • Class: {getStudentClassName(s)}
                                </div>
                              </div>
                            </div>

                            <div className="text-right">
                              {sPaid >= 1000 ? (
                                <span className="px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold">
                                  ✓ Settled (₹1,000)
                                </span>
                              ) : sPaid > 0 ? (
                                <span className="px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                                  ₹{sPaid} Paid • ₹{sBal} Due
                                </span>
                              ) : (
                                <span className="px-2.5 py-1 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 text-[10px] font-bold">
                                  Pending ₹1,000
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>

              {/* Selected Student Card & Rapid Action Panel */}
              {selectedSubStudent ? (
                <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-teal-50/80 via-white to-blue-50/40 dark:from-slate-800/80 dark:via-slate-800/50 dark:to-teal-950/30 border-2 border-teal-200 dark:border-teal-800 space-y-4">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-[#07244C] text-white flex items-center justify-center font-black text-base shadow-sm">
                        {selectedSubStudent.name?.slice(0, 2).toUpperCase() || 'ST'}
                      </div>
                      <div>
                        <div className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                          <span>{selectedSubStudent.name}</span>
                          <span className="px-2 py-0.5 rounded-lg bg-teal-100 dark:bg-teal-900 text-[#0E7C86] dark:text-teal-300 font-mono text-xs font-bold">
                            CIC {selectedSubStudent.cicNo}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                          Class: <strong className="text-slate-800 dark:text-slate-200">{getStudentClassName(selectedSubStudent)}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-stretch sm:self-auto justify-between sm:justify-end">
                      <div className="text-left sm:text-right">
                        <span className="text-[10px] text-slate-500 font-bold block uppercase">Payment Status</span>
                        {studentSubStats.totalPaid >= 1000 ? (
                          <span className="inline-flex items-center gap-1 text-xs font-black text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Fully Settled (₹{studentSubStats.totalPaid.toLocaleString('en-IN')})</span>
                          </span>
                        ) : studentSubStats.totalPaid > 0 ? (
                          <span className="text-xs font-black text-amber-600 dark:text-amber-400">
                            Paid ₹{studentSubStats.totalPaid} • Balance Due ₹{studentSubStats.balanceDue}
                          </span>
                        ) : (
                          <span className="text-xs font-black text-rose-600 dark:text-rose-400">
                            Unpaid • Full ₹1,000 Due
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Payment Configuration Options */}
                  <div className="pt-2 border-t border-teal-200/60 dark:border-slate-700/80 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Payment Mode
                      </label>
                      <select
                        value={counterPaymentMethod}
                        onChange={(e) => setCounterPaymentMethod(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-white outline-none focus:border-[#0E7C86] cursor-pointer"
                      >
                        <option value="Cash">Cash (Handed to Treasurer)</option>
                        <option value="UPI / GPay">UPI / GPay</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Subscription Term / Period
                      </label>
                      <select
                        value={counterSelectedTerm}
                        onChange={(e) => setCounterSelectedTerm(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-white outline-none focus:border-[#0E7C86] cursor-pointer"
                      >
                        <option value="Full Year 2026–2027">Full Year 2026–2027 (₹{studentTargetAmount.toLocaleString('en-IN')})</option>
                        <option value="Term 1 (June – Oct 2026)">Term 1 (June – Oct 2026 - ₹500)</option>
                        <option value="Term 2 (Nov – Mar 2027)">Term 2 (Nov – Mar 2027 - ₹500)</option>
                      </select>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                          Amount to Collect (₹)
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowCustomAmountInput(!showCustomAmountInput)}
                          className="text-[10px] text-[#0E7C86] font-bold hover:underline"
                        >
                          {showCustomAmountInput ? 'Presets' : 'Custom'}
                        </button>
                      </div>

                      {showCustomAmountInput ? (
                        <input
                          type="number"
                          min="1"
                          value={counterAmount}
                          onChange={(e) => setCounterAmount(Number(e.target.value))}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-black text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
                        />
                      ) : (
                        <div className="flex items-center gap-1.5">
                          {[
                            { amt: studentSubStats.balanceDue || studentTargetAmount, label: `Due (₹${studentSubStats.balanceDue || studentTargetAmount})` },
                            { amt: studentTargetAmount, label: `₹${studentTargetAmount.toLocaleString('en-IN')}` },
                            { amt: Math.round(studentTargetAmount / 2), label: `₹${Math.round(studentTargetAmount / 2).toLocaleString('en-IN')}` }
                          ].map(preset => (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() => setCounterAmount(preset.amt)}
                              className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                                counterAmount === preset.amt
                                  ? 'bg-[#0E7C86] text-white shadow-xs'
                                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 1-Tap Submission Button */}
                  <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <span className="text-xs text-slate-500 font-medium">
                      Pressing collect will record ₹{counterAmount} in Union Account &amp; issue receipt immediately.
                    </span>

                    <button
                      type="button"
                      disabled={!isTreasurer}
                      onClick={async () => {
                        await handleQuickCollect(
                          selectedSubStudent,
                          counterAmount,
                          counterSelectedTerm,
                          counterPaymentMethod,
                          `Annual subscription payment (${counterSelectedTerm})`
                        );
                      }}
                      className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:brightness-110 active:scale-98 text-white font-black text-sm transition shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <Zap className="w-4 h-4 fill-current" />
                      <span>Collect ₹{counterAmount.toLocaleString('en-IN')} &amp; Issue Receipt</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-8 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 text-center text-slate-400 space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 mx-auto flex items-center justify-center">
                    <User className="w-6 h-6" />
                  </div>
                  <p className="font-bold text-sm text-slate-700 dark:text-slate-300">
                    Type a CIC number or student name above to open instant 1-tap collection.
                  </p>
                  <p className="text-xs text-slate-400">
                    Ideal for spot collections at the Treasurer Desk. Auto-receipt generation in 1 click.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ======================================================================= */}
          {/* SUB-VIEW 2: CLASS ROSTER & BULK COLLECTION DESK                         */}
          {/* ======================================================================= */}
          {subDeskTab === 'roster' && (
            <div className="space-y-4">
              {/* Filter Controls */}
              <div className="p-4 rounded-3xl bg-white dark:bg-[#0D1929] border border-slate-200/90 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-500">Class:</span>
                    <select
                      value={rosterClassFilter}
                      onChange={(e) => setRosterClassFilter(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-white outline-none focus:border-[#0E7C86] cursor-pointer"
                    >
                      <option value="ALL">All Classes ({students.length})</option>
                      {availableClassesList.map(c => (
                        <option key={c.id} value={c.id}>{c.name || c.id}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                    {[
                      { id: 'ALL', label: 'All' },
                      { id: 'pending', label: '⚠️ Dues Only' },
                      { id: 'settled', label: '✓ Settled' }
                    ].map(st => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setRosterStatusFilter(st.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                          rosterStatusFilter === st.id
                            ? 'bg-white dark:bg-[#07244C] text-[#07244C] dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative flex-1 sm:w-60">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search roster..."
                      value={rosterSearch}
                      onChange={(e) => setRosterSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleSelectAllPendingRoster}
                    className="px-3 py-1.5 rounded-xl border border-teal-200 dark:border-teal-800 text-[#0E7C86] dark:text-teal-300 font-bold text-xs hover:bg-teal-50 dark:hover:bg-teal-950/60 transition cursor-pointer whitespace-nowrap"
                  >
                    Select All Dues
                  </button>
                </div>
              </div>

              {/* Bulk Collection Sticky Action Bar (When 1+ selected) */}
              {selectedRosterIds.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#07244C] to-[#0E7C86] text-white flex flex-col sm:flex-row items-center justify-between gap-3 shadow-lg animate-in fade-in duration-150">
                  <div className="flex items-center gap-2">
                    <CheckSquare className="w-5 h-5 text-teal-300" />
                    <div>
                      <div className="text-xs font-bold">
                        {selectedRosterIds.length} Students Selected for Bulk ₹{studentTargetAmount.toLocaleString('en-IN')} Collection
                      </div>
                      <div className="text-[11px] text-teal-100">
                        Total Collection Amount: ₹{(selectedRosterIds.length * studentTargetAmount).toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-stretch sm:self-auto justify-end">
                    <button
                      type="button"
                      onClick={() => setSelectedRosterIds([])}
                      className="px-3 py-1.5 rounded-xl border border-white/30 text-white hover:bg-white/10 text-xs font-semibold cursor-pointer"
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      disabled={isBulkProcessing || !isTreasurer}
                      onClick={() => {
                        const targets = students.filter(s => selectedRosterIds.includes(s.id));
                        handleBulkCollect(targets, studentTargetAmount);
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-98 text-slate-950 font-black text-xs transition shadow-md flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Zap className="w-4 h-4 fill-current" />
                      <span>
                        {isBulkProcessing ? 'Processing Receipts...' : `Collect ₹${(selectedRosterIds.length * studentTargetAmount).toLocaleString('en-IN')} in Bulk`}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* Roster Table */}
              <div className="rounded-3xl bg-white dark:bg-[#0D1929] border border-slate-200/90 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[760px]">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        <th className="py-3 px-3.5 w-10 text-center">
                          <input
                            type="checkbox"
                            checked={rosterStudents.length > 0 && selectedRosterIds.length === rosterStudents.length}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedRosterIds(rosterStudents.map(s => s.id));
                              } else {
                                setSelectedRosterIds([]);
                              }
                            }}
                            className="rounded cursor-pointer"
                          />
                        </th>
                        <th className="py-3 px-3.5">Student &amp; CIC</th>
                        <th className="py-3 px-3.5">Class</th>
                        <th className="py-3 px-3.5 text-right">Paid (₹)</th>
                        <th className="py-3 px-3.5 text-right">Balance Due (₹)</th>
                        <th className="py-3 px-3.5 text-center">Status</th>
                        <th className="py-3 px-3.5 text-center w-36">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs text-slate-700 dark:text-slate-200">
                      {rosterStudents.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-12 text-center text-slate-400">
                            No students match the selected class or filters.
                          </td>
                        </tr>
                      ) : (
                        rosterStudents.map((st) => {
                          const stats = studentSubSummaryMap[st.id] || { totalPaid: 0, receipts: [] };
                          const paid = stats.totalPaid;
                          const bal = Math.max(0, studentTargetAmount - paid);
                          const isSelected = selectedRosterIds.includes(st.id);
                          return (
                            <tr
                              key={st.id}
                              className={`transition ${
                                isSelected
                                  ? 'bg-teal-50/60 dark:bg-teal-950/40'
                                  : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                              }`}
                            >
                              <td className="py-3 px-3.5 text-center">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => handleToggleSelectRoster(st.id)}
                                  className="rounded cursor-pointer"
                                />
                              </td>
                              <td className="py-3 px-3.5">
                                <div className="font-bold text-slate-900 dark:text-white">{st.name}</div>
                                <div className="font-mono text-[11px] text-[#0E7C86] dark:text-teal-300">
                                  CIC: {st.cicNo}
                                </div>
                              </td>
                              <td className="py-3 px-3.5 font-medium text-slate-600 dark:text-slate-300">
                                {getStudentClassName(st)}
                              </td>
                              <td className="py-3 px-3.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                ₹{paid.toLocaleString('en-IN')}
                              </td>
                              <td className="py-3 px-3.5 text-right font-mono font-bold text-amber-600 dark:text-amber-400">
                                {bal > 0 ? `₹${bal.toLocaleString('en-IN')}` : '—'}
                              </td>
                              <td className="py-3 px-3.5 text-center">
                                {paid >= studentTargetAmount ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                                    Settled
                                  </span>
                                ) : paid > 0 ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                                    Partial
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                                    Pending
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-3.5 text-center">
                                {bal > 0 ? (
                                  <button
                                    type="button"
                                    disabled={!isTreasurer}
                                    onClick={() => {
                                      const input = window.prompt(`Enter amount to collect from ${st.name} (Pending: ₹${bal}):`, String(bal));
                                      if (input === null) return;
                                      const amt = Number(input);
                                      if (!amt || amt <= 0) return;
                                      handleQuickCollect(st, amt, amt < bal ? 'Partial Payment 2026–2027' : 'Full Year 2026–2027', 'Cash');
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] transition shadow-2xs flex items-center justify-center gap-1 mx-auto cursor-pointer disabled:opacity-50"
                                    title={`Collect ₹${bal} for ${st.name}`}
                                  >
                                    <Zap className="w-3 h-3 fill-current" />
                                    <span>Collect ₹{bal}</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const rec = stats.receipts[0];
                                      if (rec) {
                                        setViewingReceipt(rec);
                                        setIsReceiptViewOpen(true);
                                      } else {
                                        alert('Receipt records are synced to the central treasury.');
                                      }
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[#0E7C86] dark:text-teal-300 font-bold text-[11px] hover:bg-slate-200 transition cursor-pointer"
                                  >
                                    View Receipt
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ======================================================================= */}
          {/* SUB-VIEW 3: ISSUED SUBSCRIPTION RECEIPTS REGISTER                       */}
                  </div>
      )}

      {/* ========================================================================= */}
      {/* 6. TAB 3: UNIFIED RECEIPTS REGISTER                                       */}
      {/* ========================================================================= */}
      {activeSection === 'receipts' && (
        <div className="space-y-4">

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-[#0D1929] p-3.5 rounded-2xl border border-slate-200/90 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-[#0E7C86]" />
                  <span className="text-xs font-bold text-slate-800 dark:text-white">
                    Official Subscriptions Register (All Issued Receipt Records)
                  </span>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-56">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search student or CIC..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
                    />
                  </div>

                  {isTreasurer && (
                    <button
                      type="button"
                      onClick={() => setSubDeskTab('counter')}
                      className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 text-white font-bold text-xs transition shadow-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Counter Entry</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="rounded-3xl bg-white dark:bg-[#0D1929] border border-slate-200/90 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[800px]">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        <th className="py-3 px-3.5">Receipt #</th>
                        <th className="py-3 px-3.5">Date</th>
                        <th className="py-3 px-3.5">Student Name</th>
                        <th className="py-3 px-3.5">CIC No</th>
                        <th className="py-3 px-3.5">Class</th>
                        <th className="py-3 px-3.5">Period / Month</th>
                        <th className="py-3 px-3.5 text-right">Amount (₹)</th>
                        <th className="py-3 px-3.5">Mode</th>
                        <th className="py-3 px-3.5 text-center">Receipt Status</th>
                        <th className="py-3 px-3.5 text-center w-28">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs text-slate-700 dark:text-slate-200">
                      {subscriptions
                        .filter(sub => {
                          if (!searchQuery.trim()) return true;
                          const q = searchQuery.toLowerCase();
                          return sub.studentName?.toLowerCase().includes(q) ||
                            sub.studentCic?.toLowerCase().includes(q) ||
                            sub.receiptNo?.toLowerCase().includes(q);
                        })
                        .length === 0 ? (
                        <tr>
                          <td colSpan={10} className="py-12 text-center text-slate-400">
                            <Receipt className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                            <p className="font-semibold text-sm">No student subscriptions recorded yet.</p>
                          </td>
                        </tr>
                      ) : (
                        subscriptions
                          .filter(sub => {
                            if (!searchQuery.trim()) return true;
                            const q = searchQuery.toLowerCase();
                            return sub.studentName?.toLowerCase().includes(q) ||
                              sub.studentCic?.toLowerCase().includes(q) ||
                              sub.receiptNo?.toLowerCase().includes(q);
                          })
                          .map((sub) => (
                            <tr key={sub.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition">
                              <td className="py-3 px-3.5 font-mono font-bold text-[#0E7C86] text-[11px]">
                                {sub.receiptNo || sub.id}
                              </td>
                              <td className="py-3 px-3.5 font-mono text-slate-500 text-[11px] whitespace-nowrap">
                                {sub.date || '-'}
                              </td>
                              <td className="py-3 px-3.5 font-bold text-slate-900 dark:text-white">
                                {sub.studentName}
                              </td>
                              <td className="py-3 px-3.5 font-mono text-slate-600 dark:text-slate-300">
                                {sub.studentCic}
                              </td>
                              <td className="py-3 px-3.5 text-slate-600 dark:text-slate-400">
                                {sub.studentClass || '-'}
                              </td>
                              <td className="py-3 px-3.5 text-slate-700 dark:text-slate-300 font-medium">
                                {Array.isArray(sub.months) ? sub.months.join(', ') : sub.month || 'Annual 2026–2027'}
                              </td>
                              <td className="py-3 px-3.5 text-right font-mono font-black text-emerald-600 dark:text-emerald-400">
                                ₹{Number(sub.amount || 0).toLocaleString('en-IN')}
                              </td>
                              <td className="py-3 px-3.5 text-slate-500 text-[11px]">
                                {sub.paymentMethod || 'Cash'}
                              </td>
                              <td className="py-3 px-3.5 text-center">
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                                  Unlocked
                                </span>
                              </td>
                              <td className="py-3 px-3.5 text-center">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setViewingReceipt(sub);
                                      setIsReceiptViewOpen(true);
                                    }}
                                    className="px-2 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 dark:bg-teal-950/60 text-[#0E7C86] dark:text-teal-300 font-bold text-[11px] transition cursor-pointer"
                                    title="View & Print Official Receipt"
                                  >
                                    View
                                  </button>

                                  {isTreasurer && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => handleOpenEditSub(sub)}
                                        className="p-1 rounded-lg text-slate-400 hover:text-blue-600 transition cursor-pointer"
                                        title="Edit Subscription Payment"
                                      >
                                        <Edit2 className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteSub(sub.id)}
                                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 transition cursor-pointer"
                                        title="Delete/Revoke Receipt"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
                    </div>
      )}

      {/* ========================================================================= */}
      {/* 5. ADD / EDIT TRANSACTION MODAL (TREASURER ONLY)                          */}
      {/* ========================================================================= */}
      {isTxnModalOpen && (
        <Modal
          isOpen={isTxnModalOpen}
          onClose={() => setIsTxnModalOpen(false)}
          title={editingTxn ? 'Edit Account Book Transaction' : 'Record Official Transaction'}
        >
          <form onSubmit={handleSaveTxn} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Transaction Date *
                </label>
                <input
                  type="date"
                  required
                  value={txnForm.date}
                  onChange={(e) => setTxnForm(prev => ({ ...prev, date: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Subcommittee / Wing *
                </label>
                <select
                  value={txnForm.subcommittee}
                  onChange={(e) => setTxnForm(prev => ({ ...prev, subcommittee: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
                >
                  {SUBCOMMITTEES.map(sc => (
                    <option key={sc} value={sc}>{sc}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Transaction Type *
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTxnForm(prev => ({ ...prev, type: 'INCOME' }))}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    txnForm.type === 'INCOME'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>INCOME (വരവ്)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTxnForm(prev => ({ ...prev, type: 'EXPENSE' }))}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    txnForm.type === 'EXPENSE'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <TrendingDown className="w-3.5 h-3.5" />
                  <span>EXPENSE (ചിലവ്)</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Purpose / Description *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Stage backdrop flex banner printing"
                value={txnForm.purpose}
                onChange={(e) => setTxnForm(prev => ({ ...prev, purpose: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Amount (₹) *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="any"
                  placeholder="5000"
                  value={txnForm.amount}
                  onChange={(e) => setTxnForm(prev => ({ ...prev, amount: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-black text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Payment Method *
                </label>
                <select
                  value={txnForm.paymentMethod}
                  onChange={(e) => setTxnForm(prev => ({ ...prev, paymentMethod: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
                >
                  {PAYMENT_METHODS.map(pm => (
                    <option key={pm} value={pm}>{pm}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Reference No. / Voucher No.
                </label>
                <input
                  type="text"
                  placeholder="e.g. VOUCHER-42 or UPI-98129"
                  value={txnForm.referenceNo}
                  onChange={(e) => setTxnForm(prev => ({ ...prev, referenceNo: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Remarks / Payee / Payer
                </label>
                <input
                  type="text"
                  placeholder="e.g. Paid to Al-Ameen Lights"
                  value={txnForm.remarks}
                  onChange={(e) => setTxnForm(prev => ({ ...prev, remarks: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
                />
              </div>
            </div>

            <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsTxnModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold text-xs hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0c6b74] active:scale-98 text-white font-bold text-xs transition shadow-sm cursor-pointer"
              >
                {editingTxn ? 'Save Changes' : 'Record Transaction'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* 6. EDIT OPENING BALANCE MODAL (TREASURER ONLY)                            */}
      {/* ========================================================================= */}
      {isOpeningBalModalOpen && (
        <Modal
          isOpen={isOpeningBalModalOpen}
          onClose={() => setIsOpeningBalModalOpen(false)}
          title="Edit Union Fund Opening Balance"
        >
          <form onSubmit={handleSaveOpeningBalance} className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Setting the official Opening Balance will cleanly recalibrate all subsequent running balances throughout the 2026–2027 academic year across Firestore.
            </p>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Opening Balance Amount (₹) *
              </label>
              <input
                type="number"
                required
                min="0"
                step="any"
                value={openingBalInput}
                onChange={(e) => setOpeningBalInput(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-base font-black text-slate-900 dark:text-white outline-none focus:border-[#0E7C86]"
              />
            </div>

            <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsOpeningBalModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0c6b74] text-white text-xs font-bold transition shadow-sm cursor-pointer"
              >
                Update Opening Reserve
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* 7. RECORD STUDENT CASH SUBSCRIPTION MODAL (TREASURER ONLY)                 */}
      {/* ========================================================================= */}
      {isCashSubModalOpen && (
        <Modal
          isOpen={isCashSubModalOpen}
          onClose={() => setIsCashSubModalOpen(false)}
          title={`Student Subscription Desk (Annual ₹${studentTargetAmount.toLocaleString('en-IN')} / Year)`}
          maxWidth="max-w-3xl"
        >
          <div className="space-y-4">
            {/* Modal Internal Tab Selector */}
            <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80">
              <button
                type="button"
                onClick={() => setModalDeskTab('counter')}
                className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  modalDeskTab === 'counter'
                    ? 'bg-white dark:bg-[#07244C] text-[#07244C] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>⚡ Rapid CIC / Name Entry</span>
              </button>
              <button
                type="button"
                onClick={() => setModalDeskTab('roster')}
                className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  modalDeskTab === 'roster'
                    ? 'bg-white dark:bg-[#07244C] text-[#07244C] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>📋 Class Roster &amp; Bulk</span>
              </button>
            </div>

            {/* Last Collected Banner inside modal */}
            {lastCollectedReceipt && (
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200 truncate">
                    Receipt #{lastCollectedReceipt.receiptNo} Unlocked for {lastCollectedReceipt.studentName} (₹{Number(lastCollectedReceipt.amount || 0).toLocaleString('en-IN')})
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setViewingReceipt(lastCollectedReceipt);
                      setIsReceiptViewOpen(true);
                    }}
                    className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold"
                  >
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShareReceiptWhatsApp(lastCollectedReceipt)}
                    className="px-2 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-[11px] font-bold"
                  >
                    WhatsApp
                  </button>
                </div>
              </div>
            )}

            {/* TAB 1: RAPID COUNTER */}
            {modalDeskTab === 'counter' && (
              <form onSubmit={handleRecordStudentSubscription} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Search Student (Type CIC Number or Name) *
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      autoFocus
                      placeholder="Type CIC (e.g. 21229) or Student name..."
                      value={studentSearchText}
                      onChange={(e) => {
                        const val = e.target.value;
                        setStudentSearchText(val);
                        const exact = students.find(s => String(s.cicNo).toLowerCase() === val.trim().toLowerCase());
                        if (exact) {
                          setSubForm(prev => ({ ...prev, studentId: exact.id }));
                        }
                      }}
                      className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
                    />
                    {studentSearchText && (
                      <button
                        type="button"
                        onClick={() => {
                          setStudentSearchText('');
                          setSubForm(prev => ({ ...prev, studentId: '' }));
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {studentSearchText.trim() && (
                    <div className="mt-1.5 max-h-36 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 shadow-sm">
                      {students
                        .filter(s => {
                          const q = studentSearchText.toLowerCase();
                          return s.cicNo?.toLowerCase().includes(q) || s.name?.toLowerCase().includes(q) || getStudentClassName(s).toLowerCase().includes(q);
                        })
                        .slice(0, 8)
                        .map(s => {
                          const isSelected = subForm.studentId === s.id;
                          const stats = studentSubSummaryMap[s.id] || { totalPaid: 0 };
                          return (
                            <div
                              key={s.id}
                              onClick={() => {
                                setSubForm(prev => ({ ...prev, studentId: s.id }));
                                setStudentSearchText(`${s.name} (CIC: ${s.cicNo})`);
                              }}
                              className={`p-2 px-3 flex items-center justify-between cursor-pointer transition text-xs ${
                                isSelected
                                  ? 'bg-teal-50 dark:bg-teal-950/50 text-[#0E7C86] font-bold'
                                  : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <User className="w-3.5 h-3.5 text-slate-400" />
                                <div>
                                  <span className="font-bold">{s.name}</span>
                                  <span className="ml-2 font-mono text-[11px] text-slate-400">
                                    (CIC: {s.cicNo}) &bull; {getStudentClassName(s)}
                                  </span>
                                </div>
                              </div>
                              <span className="text-[10px] font-bold text-slate-400">
                                {stats.totalPaid >= studentTargetAmount ? `✓ Paid ₹${studentTargetAmount.toLocaleString('en-IN')}` : `Due ₹${studentTargetAmount - stats.totalPaid}`}
                              </span>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>

                {selectedSubStudent && (
                  <div className="p-3.5 rounded-2xl bg-teal-50/70 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/80 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold text-slate-800 dark:text-white">
                          {selectedSubStudent.name}
                        </span>
                        <span className="ml-2 font-mono text-[#0E7C86] dark:text-teal-300 font-bold">
                          CIC: {selectedSubStudent.cicNo}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500 font-medium">
                        Class: {getStudentClassName(selectedSubStudent)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1 text-center text-xs">
                      <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-teal-100 dark:border-slate-800">
                        <span className="text-[10px] text-slate-500 block">Total Paid (എത്ര കൊടുത്തു)</span>
                        <span className="text-sm font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                          ₹{studentSubStats.totalPaid.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-teal-100 dark:border-slate-800">
                        <span className="text-[10px] text-slate-500 block">Balance Due (എത്ര കൊടുക്കാൻ ഉണ്ട്)</span>
                        <span className="text-sm font-black text-amber-600 dark:text-amber-400 tabular-nums">
                          ₹{studentSubStats.balanceDue.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Academic Term / Period *
                    </label>
                    <select
                      value={subForm.months[0] || 'Full Year 2026–2027'}
                      onChange={(e) => setSubForm(prev => ({ ...prev, months: [e.target.value] }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
                    >
                      <option value="Full Year 2026–2027">Full Year 2026–2027 (Annual ₹{studentTargetAmount.toLocaleString('en-IN')})</option>
                      <option value="Term 1 (June – Oct 2026)">Term 1 (June – Oct 2026 - ₹500)</option>
                      <option value="Term 2 (Nov – Mar 2027)">Term 2 (Nov – Mar 2027 - ₹500)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Payment Mode *
                    </label>
                    <select
                      value={subForm.paymentMethod}
                      onChange={(e) => setSubForm(prev => ({ ...prev, paymentMethod: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
                    >
                      <option value="Cash">Cash (Handed to Treasurer)</option>
                      <option value="UPI / GPay">UPI / GPay</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                    </select>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Cash Amount (₹) *
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setSubForm(prev => ({ ...prev, amount: studentSubStats.balanceDue || studentTargetAmount }))}
                        className="text-[10px] px-2 py-0.5 rounded bg-teal-100 text-[#0E7C86] font-bold"
                      >
                        Set Balance (₹{studentSubStats.balanceDue || studentTargetAmount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSubForm(prev => ({ ...prev, amount: studentTargetAmount }))}
                        className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold"
                      >
                        ₹{studentTargetAmount.toLocaleString('en-IN')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSubForm(prev => ({ ...prev, amount: Math.round(studentTargetAmount / 2) }))}
                        className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold"
                      >
                        ₹{Math.round(studentTargetAmount / 2).toLocaleString('en-IN')}
                      </button>
                    </div>
                  </div>
                  <input
                    type="number"
                    required
                    min="1"
                    value={subForm.amount}
                    onChange={(e) => setSubForm(prev => ({ ...prev, amount: Number(e.target.value) }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-black text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Receipt Remarks (Optional)
                  </label>
                  <input
                    type="text"
                    value={subForm.remarks}
                    onChange={(e) => setSubForm(prev => ({ ...prev, remarks: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
                  />
                </div>

                <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsCashSubModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold text-xs hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 active:scale-98 text-white font-bold text-xs transition shadow-md flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>Issue &amp; Unlock Official Receipt (₹{subForm.amount})</span>
                  </button>
                </div>
              </form>
            )}

            {/* TAB 2: CLASS ROSTER IN MODAL */}
            {modalDeskTab === 'roster' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <select
                    value={rosterClassFilter}
                    onChange={(e) => setRosterClassFilter(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-white outline-none focus:border-[#0E7C86] cursor-pointer"
                  >
                    <option value="ALL">All Classes ({students.length})</option>
                    {availableClassesList.map(c => (
                      <option key={c.id} value={c.id}>{c.name || c.id}</option>
                    ))}
                  </select>

                  <div className="text-xs text-slate-500">
                    Showing {rosterStudents.length} students
                  </div>
                </div>

                <div className="max-h-80 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800">
                  {rosterStudents.map(st => {
                    const stats = studentSubSummaryMap[st.id] || { totalPaid: 0 };
                    const bal = Math.max(0, studentTargetAmount - stats.totalPaid);
                    return (
                      <div key={st.id} className="p-2.5 px-3 flex items-center justify-between text-xs hover:bg-slate-50 dark:hover:bg-slate-800/60">
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">{st.name}</div>
                          <div className="text-[11px] font-mono text-slate-400">
                            CIC: {st.cicNo} &bull; {getStudentClassName(st)}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            stats.totalPaid >= studentTargetAmount ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {stats.totalPaid >= studentTargetAmount ? `Paid ₹${studentTargetAmount.toLocaleString('en-IN')}` : `Due ₹${bal}`}
                          </span>

                          {bal > 0 ? (
                            <button
                              type="button"
                              onClick={() => {
                                const input = window.prompt(`Enter amount to collect from ${st.name} (Pending: ₹${bal}):`, String(bal));
                                if (input === null) return;
                                const amt = Number(input);
                                if (!amt || amt <= 0) return;
                                handleQuickCollect(st, amt, amt < bal ? 'Partial Payment 2026–2027' : 'Full Year 2026–2027', 'Cash');
                              }}
                              className="px-2 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[10px] hover:bg-emerald-500 transition cursor-pointer"
                            >
                              Collect ₹{bal}
                            </button>
                          ) : (
                            <span className="text-[10px] text-emerald-600 font-bold">✓ Clear</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* 8. EDIT STUDENT SUBSCRIPTION MODAL (TREASURER ONLY)                       */}
      {/* ========================================================================= */}
      {isEditSubModalOpen && editingSub && (
        <Modal
          isOpen={isEditSubModalOpen}
          onClose={() => { setIsEditSubModalOpen(false); setEditingSub(null); }}
          title={`Edit Subscription Receipt #${editingSub.receiptNo || editingSub.id}`}
        >
          <form onSubmit={handleSaveEditSub} className="space-y-4">
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
              <span className="font-bold text-slate-900 dark:text-white block">
                {editingSub.studentName} ({editingSub.studentCic})
              </span>
              <span className="text-[11px] text-slate-400 block">
                Class: {editingSub.studentClass || 'Wafy Class'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Payment Date *
                </label>
                <input
                  type="date"
                  required
                  value={editSubForm.date}
                  onChange={(e) => setEditSubForm(prev => ({ ...prev, date: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Amount (₹) *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  value={editSubForm.amount}
                  onChange={(e) => setEditSubForm(prev => ({ ...prev, amount: Number(e.target.value) }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-black text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Payment Mode *
                </label>
                <select
                  value={editSubForm.paymentMethod}
                  onChange={(e) => setEditSubForm(prev => ({ ...prev, paymentMethod: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
                >
                  <option value="Cash">Cash</option>
                  <option value="UPI / GPay">UPI / GPay</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Remarks
                </label>
                <input
                  type="text"
                  value={editSubForm.remarks}
                  onChange={(e) => setEditSubForm(prev => ({ ...prev, remarks: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
                />
              </div>
            </div>

            <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => { setIsEditSubModalOpen(false); setEditingSub(null); }}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0c6b74] text-white text-xs font-bold transition shadow-sm cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* 9. PRINT SELECTED DAYS STATEMENT MODAL                                    */}
      {/* ========================================================================= */}
      {isPrintRangeModalOpen && (
        <Modal
          isOpen={isPrintRangeModalOpen}
          onClose={() => setIsPrintRangeModalOpen(false)}
          title="Print Selected Days Account Statement"
        >
          <div className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Generate an official, audited transaction statement for selected dates. The document includes period opening, itemized income/expense rows, net period balance, and treasurer verification lines.
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  From Date *
                </label>
                <input
                  type="date"
                  value={printStartDate}
                  onChange={(e) => setPrintStartDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  To Date *
                </label>
                <input
                  type="date"
                  value={printEndDate}
                  onChange={(e) => setPrintEndDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
                />
              </div>
            </div>

            <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsPrintRangeModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handlePrintDateRange}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#07244C] via-[#0E446E] to-[#0E7C86] hover:brightness-110 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Generate &amp; Print Statement</span>
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* 10. OFFICIAL RECEIPT VIEWER / PRINT MODAL                                 */}
      {/* ========================================================================= */}
      {isReceiptViewOpen && viewingReceipt && (
        <Modal
          isOpen={isReceiptViewOpen}
          onClose={() => setIsReceiptViewOpen(false)}
          title="Official MUSF Subscription Receipt"
        >
          <div className="space-y-5 print:p-0">
            {/* Printable Receipt Voucher Card */}
            <div className="p-6 rounded-3xl bg-gradient-to-b from-[#F7FAFD] to-white border-2 border-[#0E7C86]/30 text-slate-800 space-y-4 shadow-sm print:border print:shadow-none">
              {/* Header */}
              <div className="text-center pb-3 border-b border-slate-200 space-y-1">
                <span className="text-[10px] font-mono tracking-widest text-[#0E7C86] font-extrabold uppercase">
                  MAJLIS UMARIYYA STUDENTS' FEDERATION (MUSF)
                </span>
                <h3 className="text-base font-black text-[#07244C] tracking-tight">
                  OFFICIAL UNION SUBSCRIPTION RECEIPT
                </h3>
                <p className="text-[11px] text-slate-500 font-medium">
                  Majlis Umariyya Wafy College &bull; Puramannur
                </p>
              </div>

              {/* Receipt Metadata */}
              <div className="flex items-center justify-between text-xs pt-1">
                <div>
                  <span className="text-slate-400 block text-[10px]">Receipt No.</span>
                  <span className="font-mono font-black text-slate-900 text-sm">
                    #{viewingReceipt.receiptNo || viewingReceipt.id}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400 block text-[10px]">Date of Issue</span>
                  <span className="font-mono font-semibold text-slate-800">
                    {viewingReceipt.date || new Date().toISOString().split('T')[0]}
                  </span>
                </div>
              </div>

              {/* Student Details */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Student Name:</span>
                  <span className="font-bold text-slate-900">{viewingReceipt.studentName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">CIC Number:</span>
                  <span className="font-mono font-bold text-slate-900">{viewingReceipt.studentCic}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Class / Section:</span>
                  <span className="font-medium text-slate-800">{viewingReceipt.studentClass || 'Wafy College'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Period Credited:</span>
                  <span className="font-bold text-[#0E7C86]">
                    {Array.isArray(viewingReceipt.months) ? viewingReceipt.months.join(', ') : viewingReceipt.month}
                  </span>
                </div>
              </div>

              {/* Amount Highlight */}
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-emerald-800 font-bold block uppercase tracking-wider">
                    Amount Received
                  </span>
                  <span className="text-xs text-emerald-700 italic">
                    Rupees {Number(viewingReceipt.amount).toLocaleString('en-IN')} Only
                  </span>
                </div>
                <span className="text-2xl font-black text-emerald-900 font-mono">
                  ₹{Number(viewingReceipt.amount).toLocaleString('en-IN')}
                </span>
              </div>

              {/* Signatures & Seal */}
              <div className="pt-4 flex items-end justify-between text-xs border-t border-slate-200">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-teal-50 border border-teal-200 text-[#0E7C86] text-[10px] font-bold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Unlocked & Verified</span>
                  </div>
                  <p className="text-[10px] text-slate-400">Payment Mode: {viewingReceipt.paymentMethod || 'Cash'}</p>
                </div>

                <div className="text-right space-y-1">
                  <span className="text-xs font-bold text-slate-900 block">
                    {viewingReceipt.issuedBy || treasurerName}
                  </span>
                  <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block">
                    Union Treasurer &bull; MUSF
                  </span>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsReceiptViewOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-5 py-2 rounded-xl bg-[#07244C] hover:bg-[#0c3974] text-white text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Receipt</span>
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* EDIT STUDENT SUBSCRIPTION TARGET AMOUNT MODAL (TREASURER ONLY) */}
      {isTargetModalOpen && (
        <Modal
          isOpen={isTargetModalOpen}
          onClose={() => setIsTargetModalOpen(false)}
          title={tr('Set Student Subscription Amount', 'വിദ്യാർത്ഥി സബ്സ്ക്രിപ്ഷൻ തുക മാറ്റുക')}
          maxWidth="max-w-md"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const val = Number(tempTargetAmount);
              if (!val || val <= 0) {
                alert('Please enter a valid subscription amount.');
                return;
              }
              if (!isTreasurer) {
                alert('Strictly view-only: Only the designated Union Treasurer can configure subscription target amounts.');
                return;
              }
              updateSettings(
                {
                  studentSubscriptionTarget: val,
                  annualSubscriptionAmount: val
                },
                treasurerName
              );
              setIsTargetModalOpen(false);
            }}
            className="space-y-4 text-xs"
          >
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {tr('Annual Subscription Target per Student (₹)', 'ഓരോ വിദ്യാർത്ഥിയുടെയും വാർഷിക തുക (₹)')}
              </label>
              <input
                type="number"
                min="1"
                step="1"
                required
                value={tempTargetAmount}
                onChange={(e) => setTempTargetAmount(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono text-base font-bold outline-none focus:border-[#0E7C86]"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {tr(
                  'This amount sets the official annual subscription target, default desk amount, and pending dues for every enrolled student.',
                  'ഈ തുകയാണ് എല്ലാ വിദ്യാർത്ഥികളുടെയും കുടിശ്ശിക കണക്കാക്കാനും സ്വീകരിക്കാനും ഉപയോഗിക്കുക.'
                )}
              </p>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1.5">
                {tr('Quick Presets', 'വേഗത്തിൽ തിരഞ്ഞെടുക്കാൻ')}
              </label>
              <div className="flex flex-wrap gap-2">
                {[500, 750, 1000, 1200, 1500, 2000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTempTargetAmount(preset)}
                    className={`px-3 py-1.5 rounded-lg font-bold transition text-xs cursor-pointer ${
                      Number(tempTargetAmount) === preset
                        ? 'bg-[#0E7C86] text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    ₹{preset.toLocaleString('en-IN')}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsTargetModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0B666E] text-white font-bold cursor-pointer shadow-sm transition"
              >
                Save Subscription Target
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

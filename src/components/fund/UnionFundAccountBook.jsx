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
  Check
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
    deleteSubscriptionReceipt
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

  const treasurerName = designatedTreasurerOfficial?.name || settings.treasurerName || 'Treasurer';

  // Allow Admin to toggle to Treasurer ownership mode for testing or direct intervention
  const [adminOwnershipOverride, setAdminOwnershipOverride] = useState(false);

  // Check if current user is the Designated Executive Treasurer
  // By default, Admin has overview mode, while Treasurer has full ownership
  const isTreasurer = useMemo(() => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return adminOwnershipOverride;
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
  }, [currentUser, designatedTreasurerOfficial, unionOfficials, adminOwnershipOverride]);

  // Configurable Opening Balance: Editable by Treasurer and Admin
  const canEditOpeningBalance =
    isTreasurer ||
    currentUser?.role === 'admin' ||
    currentUser?.role === 'executive';

  // Configurable Opening Balance: Supports exact 0, preserves custom set values, no demo 25k in production
  const openingBalance =
    settings?.fundOpeningBalance !== undefined && settings?.fundOpeningBalance !== null
      ? Number(settings.fundOpeningBalance)
      : (isEmulatorMode ? 25000 : 0);

  // View mode: 'LEDGER' (All Account Book Txns) | 'SUBSCRIPTIONS' (Student Subscriptions)
  const {
    payments: acctPayments = [],
    dues: acctDues = [],
    wings: acctWings = [],
    classes: acctClasses = [],
    unionOfficials: acctOfficials = []
  } = useApp();

  const [viewMode, setViewMode] = useState('LEDGER');
  const [ledgerSubView, setLedgerSubView] = useState('cashbook'); // 'cashbook' | 'students' | 'receipts'
  const [studentAcctFilter, setStudentAcctFilter] = useState('all'); // 'all' | 'pending' | 'settled'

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

  // Cash subscription form state (Target: ₹1,000 per year)
  const [subForm, setSubForm] = useState({
    studentId: '',
    months: ['Full Year 2026–2027'],
    amount: 1000,
    paymentMethod: 'Cash',
    remarks: 'Annual student union subscription payment'
  });

  const [studentSearchText, setStudentSearchText] = useState('');

  // Selected student record for subscription modal
  const selectedSubStudent = useMemo(() => {
    if (!subForm.studentId) return null;
    return students.find(s => s.id === subForm.studentId) || null;
  }, [subForm.studentId, students]);

  // Calculations for selected student (Annual target ₹1,000)
  const studentSubStats = useMemo(() => {
    if (!selectedSubStudent) return { totalPaid: 0, balanceDue: 1000, receipts: [] };
    const studentReceipts = (subscriptions || []).filter(r =>
      r.studentId === selectedSubStudent.id ||
      r.studentCic === selectedSubStudent.cicNo
    );
    const totalPaid = studentReceipts.reduce((sum, r) => sum + Number(r.amount || 0), 0);
    const targetAnnual = 1000; // Required ₹1,000 per year
    const balanceDue = Math.max(0, targetAnnual - totalPaid);
    return { totalPaid, balanceDue, receipts: studentReceipts };
  }, [selectedSubStudent, subscriptions]);

  const acctClassesMap = useMemo(
    () => Object.fromEntries((acctClasses || []).map((c) => [c.id, c])),
    [acctClasses]
  );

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
      accountBook,
      payments: acctPayments,
      dues: acctDues,
      subscriptions,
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
    accountBook,
    acctPayments,
    acctDues,
    subscriptions,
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

  // Submit transaction form
  const handleSaveTxn = async (e) => {
    e.preventDefault();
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
    if (!window.confirm('Are you sure you want to delete this transaction from the official Account Book?')) return;
    await deleteAccountBookTransaction(id);
  };

  // Submit student cash subscription
  const handleRecordStudentSubscription = async (e) => {
    e.preventDefault();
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
      studentClass: selectedSubStudent.className || selectedSubStudent.classId || 'Wafy College',
      amount: numAmount,
      months: subForm.months,
      paymentMethod: subForm.paymentMethod,
      remarks: subForm.remarks,
      treasurerName: treasurerName
    });

    setIsCashSubModalOpen(false);
    if (receipt) {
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
    <div className="space-y-6">
      {/* ========================================================================= */}
      {/* 1. APEX TREASURY HERO & OVERVIEW BANNER                                   */}
      {/* ========================================================================= */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#07244C] via-[#0E446E] to-[#0E7C86] text-white p-6 sm:p-8 shadow-xl shadow-blue-950/20 border border-white/15">
        <div className="absolute -top-16 -right-16 w-64 h-64 rounded-full bg-white/5 pointer-events-none blur-2xl" />
        <div className="absolute -bottom-16 -left-16 w-64 h-64 rounded-full bg-teal-400/10 pointer-events-none blur-2xl" />

        <div className="relative z-10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-xs font-bold text-teal-200 uppercase tracking-wider">
                <Receipt className="w-3.5 h-3.5 text-teal-300" />
                <span>Central Union Treasury</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[11px] font-semibold">
                <ShieldCheck className="w-3 h-3 text-emerald-400" />
                <span>Firestore Ledger Verified</span>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-amber-200 bg-amber-500/20 px-3 py-1 rounded-full backdrop-blur-sm border border-amber-400/30">
                Designated Treasurer: <strong className="font-bold text-white">{treasurerName}</strong>
              </span>
            </div>
          </div>

          <div className="space-y-1 pt-1">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white flex items-center gap-3">
              <span>ACCOUNT BOOK : 2026–2027</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 font-medium max-w-2xl leading-relaxed">
              Official Institutional Financial Register of Majlis Umariyya Students' Federation (MUSF). Real-time income, subcommittees, student cash subscriptions, and receipt issuance.
            </p>
          </div>

          {/* Quick Treasury KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            {/* Opening Balance */}
            <div className="p-3.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-teal-200 block uppercase tracking-wider">
                    Opening Balance
                  </span>
                  {canEditOpeningBalance && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpeningBalInput(openingBalance);
                        setIsOpeningBalModalOpen(true);
                      }}
                      className="text-[10px] font-bold text-teal-200 hover:text-white bg-white/15 hover:bg-white/25 px-2 py-0.5 rounded-lg transition cursor-pointer flex items-center gap-1"
                      title="Edit Opening Balance"
                    >
                      <Edit2 className="w-2.5 h-2.5" />
                      <span>Edit</span>
                    </button>
                  )}
                </div>
                <span className="text-lg sm:text-xl font-black text-white tabular-nums block mt-0.5">
                  ₹{openingBalance.toLocaleString('en-IN')}
                </span>
              </div>
              <span className="text-[10px] text-slate-300 block truncate">Audited starting reserve</span>
            </div>

            {/* Total Income */}
            <div className="p-3.5 rounded-2xl bg-emerald-500/15 backdrop-blur-md border border-emerald-400/30">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-emerald-300 block uppercase tracking-wider">
                  Total Income
                </span>
                <TrendingUp className="w-3.5 h-3.5 text-emerald-300" />
              </div>
              <span className="text-lg sm:text-xl font-black text-emerald-200 tabular-nums block mt-0.5">
                +₹{totalIncome.toLocaleString('en-IN')}
              </span>
              <span className="text-[10px] text-emerald-300/80 block truncate">
                Incl. ₹{subscriptionIncome.toLocaleString('en-IN')} subs
              </span>
            </div>

            {/* Total Expenses */}
            <div className="p-3.5 rounded-2xl bg-rose-500/15 backdrop-blur-md border border-rose-400/30">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-rose-300 block uppercase tracking-wider">
                  Total Expenses
                </span>
                <TrendingDown className="w-3.5 h-3.5 text-rose-300" />
              </div>
              <span className="text-lg sm:text-xl font-black text-rose-200 tabular-nums block mt-0.5">
                -₹{totalExpense.toLocaleString('en-IN')}
              </span>
              <span className="text-[10px] text-rose-300/80 block truncate">Wings & union projects</span>
            </div>

            {/* Net Closing Balance */}
            <div className="p-3.5 rounded-2xl bg-gradient-to-br from-amber-400/20 to-teal-400/20 backdrop-blur-md border border-amber-300/30">
              <span className="text-[11px] font-bold text-amber-200 block uppercase tracking-wider">
                Net Balance
              </span>
              <span className="text-xl sm:text-2xl font-black text-white tabular-nums block mt-0.5">
                ₹{finalRunningBalance.toLocaleString('en-IN')}
              </span>
              <span className="text-[10px] text-teal-200 block truncate">Current liquid treasury</span>
            </div>
          </div>
        </div>
      </div>

      {/* Admin Read-Only Notice Banner */}
      {!isTreasurer && (
        <div className="p-3.5 px-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/80 text-amber-900 dark:text-amber-200 text-xs flex items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              <strong>Admin Read-Only Overview:</strong> Sole write, edit, and student receipt issuance authority is held exclusively by the designated Union Treasurer (<strong className="underline">{treasurerName}</strong>).
            </span>
          </div>
          <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-amber-200/80 dark:bg-amber-900/80 text-amber-900 dark:text-amber-200 font-extrabold shrink-0">
            Audited View
          </span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. TREASURER ACTION BAR & ACCESS GATEWAY                                  */}
      {/* ========================================================================= */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-[#0D1929] border border-slate-200/90 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* View Mode Toggle: Ledger vs Subscriptions */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80">
          <button
            type="button"
            onClick={() => setViewMode('LEDGER')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'LEDGER'
                ? 'bg-white dark:bg-[#07244C] text-[#07244C] dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Account Book Ledger</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('SUBSCRIPTIONS')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'SUBSCRIPTIONS'
                ? 'bg-white dark:bg-[#07244C] text-[#07244C] dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Student Subscriptions ({subscriptions.length})</span>
          </button>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
          {/* Print Selected Days Statement Button */}
          <button
            type="button"
            onClick={() => {
              setPrintStartDate(filterStartDate || '2026-06-01');
              setPrintEndDate(filterEndDate || new Date().toISOString().split('T')[0]);
              setIsPrintRangeModalOpen(true);
            }}
            className="px-3.5 py-2 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/60 dark:bg-teal-950/40 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-[#0E7C86] dark:text-teal-300 font-bold text-xs transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
            title="Print statement for chosen date range"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Print Selected Days</span>
          </button>

          {/* Print Full Ledger */}
          <button
            type="button"
            onClick={handlePrintAccountBook}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs transition flex items-center gap-1.5 cursor-pointer"
            title="Print Official Account Book"
          >
            <Printer className="w-3.5 h-3.5 text-slate-500" />
            <span>Print All</span>
          </button>

          {/* Record Student Cash Payment button (Treasurer only) */}
          {isTreasurer && (
            <button
              type="button"
              onClick={() => setIsCashSubModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 active:scale-98 text-white font-bold text-xs transition shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Record Cash Subscription</span>
            </button>
          )}

          {/* Add Transaction button (Treasurer only) */}
          {isTreasurer && (
            <button
              type="button"
              onClick={handleOpenAddTxn}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#07244C] via-[#0E446E] to-[#0E7C86] hover:brightness-110 active:scale-98 text-white font-bold text-xs transition shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Transaction</span>
            </button>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. PROPER UNION ACCOUNT STATEMENT & LEDGER                             */}
      {/* ========================================================================= */}
      {viewMode === 'LEDGER' ? (
        <div className="space-y-3">
          {/* Unified Account Summary Strip: Opening, Student Incomes, Receipts, Pending Balance, Closing */}
          <div className="rounded-2xl bg-white dark:bg-[#0D1929] border border-slate-200/90 dark:border-slate-800 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#0F2A4A] dark:text-white">
                  Proper Union Account &amp; Financial Statement
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Opening balance + student fee receipts &amp; subscriptions + other income &minus; expenses &amp; pending balances
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {currentUser?.role === 'admin' && (
                  <div className="flex items-center gap-1.5 mr-1">
                    <span className="px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium">
                      Admin Overview
                    </span>
                    <button
                      type="button"
                      onClick={() => setAdminOwnershipOverride((prev) => !prev)}
                      className={`px-2 py-1 rounded-xl text-xs font-semibold cursor-pointer transition ${
                        adminOwnershipOverride
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
                      }`}
                      title="Toggle full transaction edit/delete capabilities for Admin"
                    >
                      {adminOwnershipOverride ? 'Full Ownership: ON' : 'Enable Txn Actions'}
                    </button>
                  </div>
                )}
                {isTreasurer && !adminOwnershipOverride && (
                  <span className="px-2.5 py-1 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1 mr-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Treasurer Full Ownership</span>
                  </span>
                )}
                {canEditOpeningBalance && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpeningBalInput(openingBalance);
                      setIsOpeningBalModalOpen(true);
                    }}
                    className="px-3 py-1.5 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40 text-xs font-semibold text-[#0E7C86] dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/60 inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                    title="Edit Union Fund Opening Balance"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-[#0E7C86]" />
                    <span>Edit Opening Bal</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleExcelAccountStatement}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Excel</span>
                </button>
                <button
                  type="button"
                  onClick={handleWordAccountStatement}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-blue-600" />
                  <span>Word (.doc)</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintAccountStatement}
                  className="px-3 py-1.5 rounded-xl bg-[#0E7C86] hover:bg-[#0B666E] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Statement</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60">
                <div className="text-[11px] text-slate-500">Opening Balance</div>
                <div className="text-sm font-bold text-[#0F2A4A] dark:text-white tabular-nums mt-0.5">
                  ₹{unifiedSummary.openingBalance.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/40">
                <div className="text-[11px] text-emerald-700 dark:text-emerald-300">
                  Student Incomes ({unifiedSummary.receiptsIssuedCount} Rcpts)
                </div>
                <div className="text-sm font-bold text-emerald-700 dark:text-emerald-300 tabular-nums mt-0.5">
                  +₹{unifiedSummary.studentIncome.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/70 dark:border-teal-800/40">
                <div className="text-[11px] text-[#0E7C86] dark:text-teal-300">Other Income</div>
                <div className="text-sm font-bold text-[#0E7C86] dark:text-teal-300 tabular-nums mt-0.5">
                  +₹{unifiedSummary.otherIncome.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-800/40">
                <div className="text-[11px] text-rose-700 dark:text-rose-300">Expenses</div>
                <div className="text-sm font-bold text-rose-700 dark:text-rose-300 tabular-nums mt-0.5">
                  -₹{unifiedSummary.totalExpense.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/40">
                <div className="text-[11px] text-amber-800 dark:text-amber-300">
                  Balance Pending ({unifiedSummary.pendingDuesCount} Dues)
                </div>
                <div className="text-sm font-bold text-amber-800 dark:text-amber-300 tabular-nums mt-0.5">
                  ₹{unifiedSummary.balancePendingTotal.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0F2A4A] text-white border border-[#0F2A4A]">
                <div className="text-[11px] text-slate-300">Closing Balance</div>
                <div className="text-sm font-bold tabular-nums mt-0.5">
                  ₹{unifiedSummary.closingBalance.toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
              {[
                { id: 'cashbook', label: `Cashbook Ledger (${processedTxns.length})` },
                {
                  id: 'students',
                  label: `Student Accounts & Pending (${unifiedSummary.balancePendingStudentsCount} pending)`
                },
                { id: 'receipts', label: `Receipts Issued (${issuedReceipts.length})` }
              ].map((sv) => (
                <button
                  key={sv.id}
                  type="button"
                  onClick={() => setLedgerSubView(sv.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    ledgerSubView === sv.id
                      ? 'bg-[#0E7C86] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {sv.label}
                </button>
              ))}
            </div>
          </div>

          {ledgerSubView === 'students' ? (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-2 bg-white dark:bg-[#0D1929] p-3.5 rounded-2xl border border-slate-200/90 dark:border-slate-800">
                <div className="flex items-center gap-1.5">
                  {[
                    { id: 'all', label: 'All Students' },
                    { id: 'pending', label: `Balance Pending (${unifiedSummary.balancePendingStudentsCount})` },
                    { id: 'settled', label: 'Paid / Settled' }
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setStudentAcctFilter(f.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                        studentAcctFilter === f.id
                          ? 'bg-[#0E7C86] text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search student, CIC or receipt..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
                  />
                </div>
              </div>

              <div className="rounded-3xl bg-white dark:bg-[#0D1929] border border-slate-200/90 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[780px]">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        <th className="py-3 px-3.5">Student &amp; CIC</th>
                        <th className="py-3 px-3.5">Class</th>
                        <th className="py-3 px-3.5">Receipts Issued</th>
                        <th className="py-3 px-3.5 text-right">Paid Income (₹)</th>
                        <th className="py-3 px-3.5 text-right">Balance Pending (₹)</th>
                        <th className="py-3 px-3.5 text-right">Total Billed (₹)</th>
                        <th className="py-3 px-3.5 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs text-slate-700 dark:text-slate-200">
                      {filteredStudentAccounts.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-slate-400">
                            No matching student account records.
                          </td>
                        </tr>
                      ) : (
                        filteredStudentAccounts.slice(0, 120).map((s) => (
                          <tr key={s.studentId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="py-2.5 px-3.5">
                              <div className="font-semibold text-slate-900 dark:text-white">{s.name}</div>
                              {s.cicNo && <div className="text-[11px] text-slate-400 font-mono">CIC {s.cicNo}</div>}
                            </td>
                            <td className="py-2.5 px-3.5 text-slate-600 dark:text-slate-300">
                              {s.className || '—'}
                            </td>
                            <td className="py-2.5 px-3.5 font-mono text-[11px] text-[#0E7C86]">
                              {s.receiptNos.length > 0 ? s.receiptNos.join(', ') : '—'}
                            </td>
                            <td className="py-2.5 px-3.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                              ₹{s.paidAmount.toLocaleString('en-IN')}
                            </td>
                            <td className="py-2.5 px-3.5 text-right font-mono font-bold text-amber-600 dark:text-amber-400">
                              {s.pendingAmount > 0 ? `₹${s.pendingAmount.toLocaleString('en-IN')}` : '—'}
                            </td>
                            <td className="py-2.5 px-3.5 text-right font-mono font-semibold">
                              ₹{s.totalBilled.toLocaleString('en-IN')}
                            </td>
                            <td className="py-2.5 px-3.5 text-center">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                  s.pendingAmount > 0
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                    : s.paidAmount > 0
                                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                                }`}
                              >
                                {s.pendingAmount > 0 ? 'Pending' : s.paidAmount > 0 ? 'Settled' : 'Clear'}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : ledgerSubView === 'receipts' ? (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-2 bg-white dark:bg-[#0D1929] p-3.5 rounded-2xl border border-slate-200/90 dark:border-slate-800">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Unified Receipts Register (Payments R-xxxx &amp; Subscriptions)
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search receipt #, student or CIC..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
                  />
                </div>
              </div>

              <div className="rounded-3xl bg-white dark:bg-[#0D1929] border border-slate-200/90 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[780px]">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        <th className="py-3 px-3.5">Receipt #</th>
                        <th className="py-3 px-3.5">Date</th>
                        <th className="py-3 px-3.5">Student &amp; CIC</th>
                        <th className="py-3 px-3.5">Purpose</th>
                        <th className="py-3 px-3.5">Mode</th>
                        <th className="py-3 px-3.5 text-right">Amount (₹)</th>
                        <th className="py-3 px-3.5 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs text-slate-700 dark:text-slate-200">
                      {filteredIssuedReceipts.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-slate-400">
                            No receipts issued matching search.
                          </td>
                        </tr>
                      ) : (
                        filteredIssuedReceipts.map((r) => (
                          <tr key={`${r.source}_${r.id}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="py-2.5 px-3.5 font-mono font-bold text-[#0E7C86]">
                              {r.receiptNo}
                            </td>
                            <td className="py-2.5 px-3.5 font-mono text-[11px] text-slate-500">
                              {r.date || '—'}
                            </td>
                            <td className="py-2.5 px-3.5">
                              <div className="font-semibold text-slate-900 dark:text-white">{r.studentName}</div>
                              {r.cicNo && <div className="text-[11px] text-slate-400 font-mono">CIC {r.cicNo}</div>}
                            </td>
                            <td className="py-2.5 px-3.5">{r.purpose}</td>
                            <td className="py-2.5 px-3.5 text-slate-500">{r.mode}</td>
                            <td className="py-2.5 px-3.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                              ₹{r.amount.toLocaleString('en-IN')}
                            </td>
                            <td className="py-2.5 px-3.5 text-center">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                  r.status === 'void'
                                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                }`}
                              >
                                {r.status === 'void' ? 'Voided' : 'Issued'}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
          <>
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
                    {(isTreasurer || canEditOpeningBalance) && <th className="py-3 px-3.5 text-center w-20">Actions</th>}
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
                    {(isTreasurer || canEditOpeningBalance) && (
                      <td className="py-2.5 px-3.5 text-center">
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
                      </td>
                    )}
                  </tr>

                  {processedTxns.length === 0 ? (
                    <tr>
                      <td colSpan={(isTreasurer || canEditOpeningBalance) ? 11 : 10} className="py-12 text-center text-slate-400">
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
                            {item.isEditableLedger !== false ? (
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditTxn(item)}
                                  className="p-1 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                                  title="Edit Transaction"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteTxn(item.id)}
                                  className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                                  title="Delete Transaction"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <span
                                className="px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/50 text-[#0E7C86] dark:text-teal-300 text-[10px] font-semibold"
                                title="Auto-synced from issued payment receipt"
                              >
                                {item.receiptNo || 'Receipt'}
                              </span>
                            )}
                          </td>
                        ) : canEditOpeningBalance ? (
                          <td className="py-3 px-3.5 text-center">
                            <span className="text-[10px] text-slate-400 font-medium">Overview</span>
                          </td>
                        ) : null}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          </>
          )}
        </div>
      ) : (
        /* ========================================================================= */
        /* 4. STUDENT SUBSCRIPTIONS & UNLOCKED RECEIPTS REGISTER VIEW                */
        /* ========================================================================= */
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-[#0D1929] p-3.5 rounded-2xl border border-slate-200/90 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#0E7C86]" />
              <span className="text-xs font-bold text-slate-800 dark:text-white">
                Student Subscriptions Register (Standard ₹1,000 / Year Requirement)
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
                  onClick={() => setIsCashSubModalOpen(true)}
                  className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 text-white font-bold text-xs transition shadow-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Record Payment</span>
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
          title="Record Student Subscription (Annual ₹1,000)"
        >
          <form onSubmit={handleRecordStudentSubscription} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Select Student (Search by CIC No. or Name) *
              </label>
              <input
                type="text"
                placeholder="Type CIC number (e.g. 21229) or Student name..."
                value={studentSearchText}
                onChange={(e) => setStudentSearchText(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-white outline-none focus:border-[#0E7C86] mb-2"
              />

              <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
                {students
                  .filter(s => {
                    if (!studentSearchText.trim()) return true;
                    const q = studentSearchText.toLowerCase();
                    return s.cicNo?.toLowerCase().includes(q) || s.name?.toLowerCase().includes(q);
                  })
                  .slice(0, 10)
                  .map(s => {
                    const isSelected = subForm.studentId === s.id;
                    return (
                      <div
                        key={s.id}
                        onClick={() => setSubForm(prev => ({ ...prev, studentId: s.id }))}
                        className={`p-2.5 flex items-center justify-between cursor-pointer transition text-xs ${
                          isSelected
                            ? 'bg-teal-50 dark:bg-teal-950/50 text-[#0E7C86] dark:text-teal-300 font-bold'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <User className="w-3.5 h-3.5 text-slate-400" />
                          <div>
                            <span className="font-bold">{s.name}</span>
                            <span className="ml-2 font-mono text-[11px] text-slate-400">
                              (CIC: {s.cicNo})
                            </span>
                          </div>
                        </div>
                        {isSelected && <Check className="w-4 h-4 text-[#0E7C86]" />}
                      </div>
                    );
                  })}
              </div>
            </div>

            {selectedSubStudent && (
              <div className="p-3 rounded-2xl bg-teal-50/70 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/80 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800 dark:text-white">
                    {selectedSubStudent.name} (CIC: {selectedSubStudent.cicNo})
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {selectedSubStudent.className || 'Wafy Class'}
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

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Period / Academic Term *
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-36 overflow-y-auto p-1 border border-slate-200 dark:border-slate-700 rounded-xl">
                {ACADEMIC_MONTHS.map(m => {
                  const isChecked = subForm.months.includes(m);
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setSubForm(prev => {
                          const nextMonths = isChecked
                            ? prev.months.filter(item => item !== m)
                            : [...prev.months, m];
                          return {
                            ...prev,
                            months: nextMonths.length ? nextMonths : [m]
                          };
                        });
                      }}
                      className={`p-2 rounded-lg text-[11px] font-bold text-left transition flex items-center justify-between cursor-pointer ${
                        isChecked
                          ? 'bg-[#0E7C86] text-white shadow-xs'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      <span className="truncate">{m}</span>
                      {isChecked && <Check className="w-3 h-3 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Cash Amount (₹) *
                </label>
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
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Receipt Remarks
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
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 active:scale-98 text-white font-bold text-xs transition shadow-md flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Issue & Unlock Official Receipt</span>
              </button>
            </div>
          </form>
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
    </div>
  );
};

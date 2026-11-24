import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  Receipt,
  Plus,
  Trash2,
  Edit2,
  Printer,
  Download,
  Filter,
  Search,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Lock,
  Calendar,
  CreditCard,
  User,
  Users,
  Building,
  FileText,
  Sparkles,
  ArrowRight,
  X,
  Check,
  Layers,
  ChevronDown,
  Clock
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { StatusBadge } from '../common/Badge';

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

export const UnionFundAccountBook = ({ onOpenSubscriptionModal }) => {
  const { currentUser } = useAuth();
  const { tr } = useLanguage();
  const {
    accountBook = [],
    subscriptions = [],
    students = [],
    unionOfficials = [],
    settings = {},
    addAccountBookTransaction,
    updateAccountBookTransaction,
    deleteAccountBookTransaction,
    recordStudentSubscription
  } = useApp();

  // Identify designated Treasurer
  const designatedTreasurerOfficial = useMemo(() => {
    return (unionOfficials || []).find(o =>
      o.designation?.toLowerCase().includes('treasurer') ||
      o.role === 'treasurer' ||
      o.username?.toLowerCase() === 'treasurer'
    ) || null;
  }, [unionOfficials]);

  const treasurerName = designatedTreasurerOfficial?.name || settings.treasurerName || 'Treasurer';

  // Check if current user is the Designated Treasurer or Apex Admin
  const isTreasurer = useMemo(() => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return true;
    if (currentUser.role === 'executive') {
      const isDesignationTreasurer = currentUser.designation?.toLowerCase().includes('treasurer');
      const isUsernameTreasurer = currentUser.username?.toLowerCase() === 'treasurer';
      const isMatchOfficial = designatedTreasurerOfficial && (
        designatedTreasurerOfficial.studentId === currentUser.id ||
        designatedTreasurerOfficial.username?.toLowerCase() === currentUser.username?.toLowerCase()
      );
      return Boolean(isDesignationTreasurer || isUsernameTreasurer || isMatchOfficial);
    }
    return false;
  }, [currentUser, designatedTreasurerOfficial]);

  // Configurable Opening Balance
  const openingBalance = Number(settings.fundOpeningBalance || 25000);

  // Filters & Search
  const [filterType, setFilterType] = useState('ALL'); // 'ALL' | 'INCOME' | 'EXPENSE'
  const [filterSubcommittee, setFilterSubcommittee] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMonth, setSelectedMonth] = useState('ALL');

  // Modals
  const [isTxnModalOpen, setIsTxnModalOpen] = useState(false);
  const [editingTxn, setEditingTxn] = useState(null);
  const [isCashSubModalOpen, setIsCashSubModalOpen] = useState(false);
  const [isReceiptViewOpen, setIsReceiptViewOpen] = useState(false);
  const [viewingReceipt, setViewingReceipt] = useState(null);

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

  // Cash subscription form state
  const [subForm, setSubForm] = useState({
    studentId: '',
    months: [ACADEMIC_MONTHS[5]], // Default November 2026
    amount: 1000,
    paymentMethod: 'Cash',
    remarks: 'Monthly student subscription cash entry'
  });

  const [studentSearchText, setStudentSearchText] = useState('');

  // Selected student record for subscription modal
  const selectedSubStudent = useMemo(() => {
    if (!subForm.studentId) return null;
    return students.find(s => s.id === subForm.studentId) || null;
  }, [subForm.studentId, students]);

  // Calculations for selected student
  const studentSubStats = useMemo(() => {
    if (!selectedSubStudent) return { totalPaid: 0, balanceDue: 10000, receipts: [] };
    const studentReceipts = (subscriptions || []).filter(r =>
      r.studentId === selectedSubStudent.id ||
      r.studentCic === selectedSubStudent.cicNo
    );
    const totalPaid = studentReceipts.reduce((sum, r) => sum + Number(r.amount || 0), 0);
    const targetAnnual = 10 * 1000; // 10 academic months * ₹1000 = ₹10,000
    const balanceDue = Math.max(0, targetAnnual - totalPaid);
    return { totalPaid, balanceDue, receipts: studentReceipts };
  }, [selectedSubStudent, subscriptions]);

  // Filtered & Chronologically Ordered Transactions with Running Balance
  const { processedTxns, totalIncome, totalExpense, finalRunningBalance, subscriptionIncome } = useMemo(() => {
    // Sort transactions chronologically
    const sorted = [...(accountBook || [])].sort((a, b) => {
      const dateA = new Date(a.date || a.timestamp || 0).getTime();
      const dateB = new Date(b.date || b.timestamp || 0).getTime();
      return dateA - dateB;
    });

    let currentBalance = openingBalance;
    let sumIncome = 0;
    let sumExpense = 0;
    let sumSubIncome = 0;

    const withBalance = sorted.map((item, idx) => {
      const inc = Number(item.incomeAmount || (item.type === 'INCOME' ? item.amount : 0) || 0);
      const exp = Number(item.expenseAmount || (item.type === 'EXPENSE' ? item.amount : 0) || 0);

      sumIncome += inc;
      sumExpense += exp;
      if (item.subcommittee === 'Student Subscription') {
        sumSubIncome += inc;
      }
      currentBalance = currentBalance + inc - exp;

      return {
        ...item,
        seq: idx + 1,
        calculatedIncome: inc,
        calculatedExpense: exp,
        calculatedRunningBalance: currentBalance
      };
    });

    // Apply Filters for table display
    const filtered = withBalance.filter(item => {
      if (filterType !== 'ALL' && item.type !== filterType) return false;
      if (filterSubcommittee !== 'ALL' && item.subcommittee !== filterSubcommittee) return false;
      if (selectedMonth !== 'ALL') {
        const itemMonth = item.date ? item.date.substring(0, 7) : '';
        if (itemMonth !== selectedMonth) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const purposeMatch = item.purpose?.toLowerCase().includes(q);
        const refMatch = item.referenceNo?.toLowerCase().includes(q);
        const remarksMatch = item.remarks?.toLowerCase().includes(q);
        const subMatch = item.subcommittee?.toLowerCase().includes(q);
        if (!purposeMatch && !refMatch && !remarksMatch && !subMatch) return false;
      }
      return true;
    });

    return {
      processedTxns: filtered.reverse(), // Show newest first in table
      totalIncome: sumIncome,
      totalExpense: sumExpense,
      finalRunningBalance: currentBalance,
      subscriptionIncome: sumSubIncome
    };
  }, [accountBook, openingBalance, filterType, filterSubcommittee, selectedMonth, searchQuery]);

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
      alert('Please select at least one month.');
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

  // Print Account Book
  const handlePrintAccountBook = () => {
    window.print();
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
            <div className="p-3.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15">
              <span className="text-[11px] font-bold text-teal-200 block uppercase tracking-wider">
                Opening Balance
              </span>
              <span className="text-lg sm:text-xl font-black text-white tabular-nums block mt-0.5">
                ₹{openingBalance.toLocaleString('en-IN')}
              </span>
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

      {/* ========================================================================= */}
      {/* 2. TREASURER ACTION BAR & ACCESS GATEWAY                                  */}
      {/* ========================================================================= */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-[#0D1929] border border-slate-200/90 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-[#0E7C86] dark:text-teal-400 flex items-center justify-center">
            <DollarSign className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
              Treasury Controls & Cash Receipts
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {isTreasurer
                ? 'Authorized Access &bull; Full write, edit, delete and student receipt issuance permissions.'
                : 'Audited View Mode &bull; Read-only ledger view. Only the Designated Treasurer has edit permissions.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
          {/* Print button */}
          <button
            type="button"
            onClick={handlePrintAccountBook}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs transition flex items-center gap-1.5 cursor-pointer"
            title="Print Official Account Book"
          >
            <Printer className="w-3.5 h-3.5 text-slate-500" />
            <span>Print Ledger</span>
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
      {/* 3. FILTER, SEARCH & SUBCOMMITTEE TABS                                      */}
      {/* ========================================================================= */}
      <div className="space-y-3">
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

          {/* Search Input & Subcommittee Filter */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search purpose, ref, notes..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
              />
            </div>

            <select
              value={filterSubcommittee}
              onChange={(e) => setFilterSubcommittee(e.target.value)}
              className="py-1.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 outline-none focus:border-[#0E7C86] cursor-pointer"
            >
              <option value="ALL">All Subcommittees</option>
              {SUBCOMMITTEES.map(sc => (
                <option key={sc} value={sc}>{sc}</option>
              ))}
            </select>
          </div>
        </div>

        {/* ===================================================================== */}
        {/* 4. OFFICIAL ACCOUNT BOOK LEDGER TABLE                                */}
        {/* ===================================================================== */}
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
                  {isTreasurer && <th className="py-3 px-3.5 text-center w-20">Actions</th>}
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
                  {isTreasurer && <td className="py-2.5 px-3.5 text-center text-slate-400">-</td>}
                </tr>

                {processedTxns.length === 0 ? (
                  <tr>
                    <td colSpan={isTreasurer ? 11 : 10} className="py-12 text-center text-slate-400">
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
                      <td className="py-3 px-3.5 text-right font-mono font-black text-slate-900 dark:text-white whitespace-nowrap">
                        ₹{item.calculatedRunningBalance.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3.5 text-slate-500 text-[11px] whitespace-nowrap">
                        <span>{item.paymentMethod || 'Cash'}</span>
                        {item.referenceNo && (
                          <span className="block font-mono text-[10px] text-slate-400">
                            #{item.referenceNo}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3.5 text-slate-500 text-[11px] max-w-xs truncate">
                        {item.remarks || '-'}
                      </td>
                      {isTreasurer && (
                        <td className="py-3 px-3.5 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleOpenEditTxn(item)}
                              className="p-1 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 transition"
                              title="Edit Transaction"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTxn(item.id)}
                              className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 transition"
                              title="Delete Transaction"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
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

      {/* ========================================================================= */}
      {/* 5. ADD / EDIT TRANSACTION MODAL                                           */}
      {/* ========================================================================= */}
      {isTxnModalOpen && (
        <Modal
          isOpen={isTxnModalOpen}
          onClose={() => setIsTxnModalOpen(false)}
          title={editingTxn ? 'Edit Account Book Entry' : 'Record New Transaction'}
        >
          <form onSubmit={handleSaveTxn} className="space-y-4">
            {/* Transaction Type Radio */}
            <div className="grid grid-cols-2 gap-3">
              <label className={`p-3 rounded-2xl border flex items-center justify-between cursor-pointer transition ${
                txnForm.type === 'INCOME'
                  ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-bold'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600'
              }`}>
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  <span>INCOME (+)</span>
                </div>
                <input
                  type="radio"
                  name="txnType"
                  value="INCOME"
                  checked={txnForm.type === 'INCOME'}
                  onChange={() => setTxnForm(prev => ({ ...prev, type: 'INCOME' }))}
                  className="sr-only"
                />
                {txnForm.type === 'INCOME' && <Check className="w-4 h-4 text-emerald-600" />}
              </label>

              <label className={`p-3 rounded-2xl border flex items-center justify-between cursor-pointer transition ${
                txnForm.type === 'EXPENSE'
                  ? 'border-rose-500 bg-rose-50/80 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 font-bold'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600'
              }`}>
                <div className="flex items-center gap-2">
                  <TrendingDown className="w-4 h-4 text-rose-600" />
                  <span>EXPENSE (-)</span>
                </div>
                <input
                  type="radio"
                  name="txnType"
                  value="EXPENSE"
                  checked={txnForm.type === 'EXPENSE'}
                  onChange={() => setTxnForm(prev => ({ ...prev, type: 'EXPENSE' }))}
                  className="sr-only"
                />
                {txnForm.type === 'EXPENSE' && <Check className="w-4 h-4 text-rose-600" />}
              </label>
            </div>

            {/* Date & Subcommittee */}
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
                  Subcommittee / Department *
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

            {/* Purpose / Description */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Purpose / Description *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Fine Arts Summit stage lighting & sound equipment"
                value={txnForm.purpose}
                onChange={(e) => setTxnForm(prev => ({ ...prev, purpose: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-white outline-none focus:border-[#0E7C86]"
              />
            </div>

            {/* Amount & Payment Mode */}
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

            {/* Reference No. & Remarks */}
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
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold text-xs hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0c6b74] active:scale-98 text-white font-bold text-xs transition shadow-sm"
              >
                {editingTxn ? 'Save Changes' : 'Record Transaction'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* 6. RECORD STUDENT CASH SUBSCRIPTION MODAL                                */}
      {/* ========================================================================= */}
      {isCashSubModalOpen && (
        <Modal
          isOpen={isCashSubModalOpen}
          onClose={() => setIsCashSubModalOpen(false)}
          title="Record Student Subscription (Monthly ₹1,000)"
        >
          <form onSubmit={handleRecordStudentSubscription} className="space-y-4">
            {/* Student Search and Selection */}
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

              {/* Student Dropdown */}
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

            {/* If Student Selected: Show Current Subscription Status */}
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

            {/* Month Selection */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Academic Month(s) to Credit *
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
                            months: nextMonths,
                            amount: Math.max(1000, nextMonths.length * 1000)
                          };
                        });
                      }}
                      className={`p-2 rounded-lg text-[11px] font-bold text-left transition flex items-center justify-between cursor-pointer ${
                        isChecked
                          ? 'bg-[#0E7C86] text-white shadow-xs'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      <span>{m}</span>
                      {isChecked && <Check className="w-3 h-3" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Amount & Payment Method */}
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

            {/* Remarks */}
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
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold text-xs hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 active:scale-98 text-white font-bold text-xs transition shadow-md flex items-center gap-1.5"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Issue & Unlock Official Receipt</span>
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* 7. OFFICIAL RECEIPT VIEWER / PRINT MODAL                                  */}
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
                  <span className="text-slate-500">Months Credited:</span>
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
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-5 py-2 rounded-xl bg-[#07244C] hover:bg-[#0c3974] text-white text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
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

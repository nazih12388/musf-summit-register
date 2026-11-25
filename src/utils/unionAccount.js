import { toTitleCase } from './format.js';

const PAYMENT_MODE_LABELS = {
  cash: 'Cash',
  upi: 'UPI / GPay',
  bank: 'Bank Transfer',
  other: 'Other'
};

const escapeHtml = (v) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export function formatPaymentModeLabel(mode) {
  const key = String(mode || 'cash').toLowerCase().trim();
  return PAYMENT_MODE_LABELS[key] || mode || 'Cash';
}

const isStudentIncomeLedgerItem = (item) => {
  if (item?.isPaymentReceipt || item?.isSubscriptionReceipt) return true;
  const sub = String(item?.subcommittee || '').toLowerCase();
  return sub === 'student subscription' || sub === 'student fee income';
};

/**
 * Unifies:
 * - Opening balance (`settings.fundOpeningBalance`)
 * - General Account Book entries (`accountBook`: manual Income & Expenses + legacy subscription links)
 * - Sequential Student Payments (`payments` R-0001.. excluding void receipts)
 * - Unlinked legacy Subscriptions (`subscriptions`)
 * - Pending Student Dues (`dues` where `status === 'pending'`)
 *
 * Prevents double counting via `sourcePaymentId` and `ab_sub_<receiptId>` linking.
 */
export function buildUnifiedUnionAccount({
  accountBook = [],
  payments = [],
  dues = [],
  subscriptions = [],
  students = [],
  wings = [],
  classesMap = {},
  openingBalance = 0,
  filters = {}
} = {}) {
  const ob = Number(openingBalance) || 0;
  const wingsById = Object.fromEntries((wings || []).map((w) => [w.id, w]));

  const coveredPaymentIds = new Set();
  const coveredSubscriptionIds = new Set();

  const rawEntries = (accountBook || []).map((item) => {
    if (item.sourcePaymentId) coveredPaymentIds.add(item.sourcePaymentId);
    if (item.receiptId) coveredSubscriptionIds.add(item.receiptId);
    if (typeof item.id === 'string' && item.id.startsWith('ab_sub_')) {
      coveredSubscriptionIds.add(item.id.slice('ab_sub_'.length));
    }

    const isExpense = item.type === 'EXPENSE';
    const inc = isExpense ? 0 : Number(item.incomeAmount ?? (item.type === 'INCOME' ? item.amount : 0)) || 0;
    const exp = isExpense ? Number(item.expenseAmount ?? item.amount) || 0 : 0;

    return {
      ...item,
      sourceKind: item.receiptId || String(item.id || '').startsWith('ab_sub_') ? 'subscription' : 'ledger',
      date: item.date || (item.createdAt ? String(item.createdAt).split('T')[0] : ''),
      incomeAmount: inc,
      expenseAmount: exp,
      isEditableLedger: true
    };
  });

  // Include active student fee receipts from `payments` (not yet represented in accountBook)
  const paymentEntries = (payments || [])
    .filter((p) => p && p.status !== 'void' && !coveredPaymentIds.has(p.id))
    .map((p) => {
      const wingObj = p.wingId ? wingsById[p.wingId] : null;
      const amt = Number(p.amount) || 0;
      return {
        id: p.id,
        date: p.date || (p.createdAt ? String(p.createdAt).split('T')[0] : ''),
        timestamp: p.createdAt ? new Date(p.createdAt).getTime() : 0,
        createdAt: p.createdAt || '',
        subcommittee: wingObj ? `${wingObj.shortName || wingObj.name} Fee` : 'Student Fee Income',
        purpose: `${p.purpose || 'Union fee'} — ${toTitleCase(p.studentName || 'Student')}${p.cicNo ? ` (CIC ${p.cicNo})` : ''}`,
        type: 'INCOME',
        incomeAmount: amt,
        expenseAmount: 0,
        paymentMethod: formatPaymentModeLabel(p.mode),
        referenceNo: p.receiptNo || p.reference || '',
        remarks: p.reference ? `Ref: ${p.reference}` : p.className || 'Receipt issued',
        recordedBy: p.collectedBy || 'Treasurer',
        studentId: p.studentId || '',
        receiptNo: p.receiptNo || '',
        sourceKind: 'payment',
        isPaymentReceipt: true,
        paymentObj: p,
        isEditableLedger: false
      };
    });

  // Defensive: include any unlinked subscription receipt
  const orphanSubEntries = (subscriptions || [])
    .filter((s) => s && !coveredSubscriptionIds.has(s.id))
    .map((s) => ({
      id: `sub_${s.id}`,
      date: s.date || (s.createdAt ? String(s.createdAt).split('T')[0] : ''),
      timestamp: s.timestamp || (s.createdAt ? new Date(s.createdAt).getTime() : 0),
      createdAt: s.createdAt || '',
      subcommittee: 'Student Subscription',
      purpose: `Subscription — ${toTitleCase(s.studentName || 'Student')}${s.studentCic ? ` (CIC ${s.studentCic})` : ''}`,
      type: 'INCOME',
      incomeAmount: Number(s.amount) || 0,
      expenseAmount: 0,
      paymentMethod: s.paymentMethod || 'Cash',
      referenceNo: s.receiptNo || '',
      remarks: s.remarks || 'Unlocked receipt',
      recordedBy: s.issuedBy || 'Treasurer',
      studentId: s.studentId || '',
      receiptNo: s.receiptNo || '',
      sourceKind: 'subscription',
      isSubscriptionReceipt: true,
      isEditableLedger: false
    }));

  const chronological = [...rawEntries, ...paymentEntries, ...orphanSubEntries].sort((a, b) => {
    const da = String(a.date || '');
    const db = String(b.date || '');
    if (da !== db) return da.localeCompare(db);
    const ta = Number(a.timestamp || (a.createdAt ? new Date(a.createdAt).getTime() : 0)) || 0;
    const tb = Number(b.timestamp || (b.createdAt ? new Date(b.createdAt).getTime() : 0)) || 0;
    return ta - tb;
  });

  let runningBalance = ob;
  let totalIncome = 0;
  let totalExpense = 0;
  let studentIncome = 0;
  let otherIncome = 0;

  const ledgerWithBalance = chronological.map((item, idx) => {
    const inc = Number(item.incomeAmount) || 0;
    const exp = Number(item.expenseAmount) || 0;
    totalIncome += inc;
    totalExpense += exp;
    if (inc > 0) {
      if (isStudentIncomeLedgerItem(item)) {
        studentIncome += inc;
      } else {
        otherIncome += inc;
      }
    }
    runningBalance += inc - exp;

    return {
      ...item,
      seq: idx + 1,
      calculatedIncome: inc,
      calculatedExpense: exp,
      calculatedRunningBalance: runningBalance
    };
  });

  // Apply table filters cleanly without distorting running balance
  const {
    filterType = 'ALL',
    filterSubcommittee = 'ALL',
    selectedMonth = 'ALL',
    startDate = '',
    endDate = '',
    searchQuery = ''
  } = filters || {};

  const filteredTxnsChrono = ledgerWithBalance.filter((item) => {
    if (filterType !== 'ALL' && item.type !== filterType) return false;
    if (filterSubcommittee !== 'ALL') {
      if (filterSubcommittee === '__STUDENT_INCOME__') {
        if (!isStudentIncomeLedgerItem(item)) return false;
      } else if (item.subcommittee !== filterSubcommittee) {
        return false;
      }
    }
    if (selectedMonth !== 'ALL') {
      const m = item.date ? String(item.date).substring(0, 7) : '';
      if (m !== selectedMonth) return false;
    }
    if (startDate && item.date && item.date < startDate) return false;
    if (endDate && item.date && item.date > endDate) return false;
    if (searchQuery && searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const hay = [item.purpose, item.referenceNo, item.remarks, item.subcommittee, item.recordedBy]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  // Student-wise Account Register (Paid Receipts vs Pending Balance)
  const studentIndex = new Map();
  const ensureStudentRow = (id, fallback = {}) => {
    const key = id || `cic_${fallback.cicNo || fallback.name || Math.random()}`;
    if (!studentIndex.has(key)) {
      const clsName =
        (fallback.classId && classesMap[fallback.classId]?.name) ||
        fallback.className ||
        '';
      studentIndex.set(key, {
        studentId: key,
        name: fallback.name || 'Student',
        cicNo: fallback.cicNo || '',
        className: clsName,
        paidAmount: 0,
        receiptCount: 0,
        receiptNos: [],
        lastPaidDate: '',
        pendingAmount: 0,
        pendingCount: 0,
        pendingItems: []
      });
    }
    return studentIndex.get(key);
  };

  (students || []).forEach((s) => ensureStudentRow(s.id, s));

  (payments || []).forEach((p) => {
    if (!p || p.status === 'void') return;
    const row = ensureStudentRow(p.studentId, {
      name: p.studentName,
      cicNo: p.cicNo,
      className: p.className
    });
    const amt = Number(p.amount) || 0;
    row.paidAmount += amt;
    row.receiptCount += 1;
    if (p.receiptNo) row.receiptNos.push(p.receiptNo);
    if (p.date && p.date > row.lastPaidDate) row.lastPaidDate = p.date;
  });

  (subscriptions || []).forEach((s) => {
    if (!s) return;
    const row = ensureStudentRow(s.studentId, {
      name: s.studentName,
      cicNo: s.studentCic,
      className: s.studentClass
    });
    const amt = Number(s.amount) || 0;
    row.paidAmount += amt;
    row.receiptCount += 1;
    if (s.receiptNo) row.receiptNos.push(s.receiptNo);
    if (s.date && s.date > row.lastPaidDate) row.lastPaidDate = s.date;
  });

  let balancePendingTotal = 0;
  let pendingDuesCount = 0;

  (dues || []).forEach((d) => {
    if (!d || d.status !== 'pending') return;
    const amt = Number(d.amount) || 0;
    balancePendingTotal += amt;
    pendingDuesCount += 1;
    const row = ensureStudentRow(d.studentId, {
      name: d.studentName,
      cicNo: d.cicNo,
      classId: d.classId
    });
    row.pendingAmount += amt;
    row.pendingCount += 1;
    row.pendingItems.push({
      dueId: d.id,
      feeName: d.feeName || 'Union fee',
      amount: amt,
      dueDate: d.dueDate || ''
    });
  });

  const studentAccounts = Array.from(studentIndex.values())
    .map((r) => ({
      ...r,
      totalBilled: r.paidAmount + r.pendingAmount,
      status: r.pendingAmount > 0 ? 'pending' : r.paidAmount > 0 ? 'settled' : 'none'
    }))
    .sort((a, b) => b.pendingAmount - a.pendingAmount || b.paidAmount - a.paidAmount || a.name.localeCompare(b.name));

  // Combined Receipt Register (sequential R-xxxx payments + legacy subscriptions)
  const issuedReceipts = [
    ...(payments || []).map((p) => ({
      id: p.id,
      receiptNo: p.receiptNo || '—',
      date: p.date || '',
      studentId: p.studentId || '',
      studentName: p.studentName || 'Student',
      cicNo: p.cicNo || '',
      className: p.className || '',
      purpose: p.purpose || 'Union fee',
      amount: Number(p.amount) || 0,
      mode: formatPaymentModeLabel(p.mode),
      status: p.status === 'void' ? 'void' : 'paid',
      collectedBy: p.collectedBy || 'Treasurer',
      source: 'payment',
      raw: p
    })),
    ...(subscriptions || []).map((s) => ({
      id: s.id,
      receiptNo: s.receiptNo || s.id,
      date: s.date || '',
      studentId: s.studentId || '',
      studentName: s.studentName || 'Student',
      cicNo: s.studentCic || '',
      className: s.studentClass || '',
      purpose: Array.isArray(s.months) ? s.months.join(', ') : s.month || 'Subscription',
      amount: Number(s.amount) || 0,
      mode: s.paymentMethod || 'Cash',
      status: 'paid',
      collectedBy: s.issuedBy || 'Treasurer',
      source: 'subscription',
      raw: s
    }))
  ].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  const activeReceiptsCount = issuedReceipts.filter((r) => r.status !== 'void').length;
  const voidReceiptsCount = issuedReceipts.filter((r) => r.status === 'void').length;
  const balancePendingStudentsCount = studentAccounts.filter((r) => r.pendingAmount > 0).length;

  return {
    summary: {
      openingBalance: ob,
      studentIncome,
      otherIncome,
      totalIncome,
      totalExpense,
      closingBalance: runningBalance,
      receiptsIssuedCount: activeReceiptsCount,
      voidReceiptsCount,
      balancePendingTotal,
      pendingDuesCount,
      balancePendingStudentsCount,
      expectedBalanceWithDues: runningBalance + balancePendingTotal
    },
    ledgerChrono: ledgerWithBalance,
    filteredTxnsChrono,
    filteredTxnsDesc: [...filteredTxnsChrono].reverse(),
    studentAccounts,
    issuedReceipts
  };
}

/**
 * Generates an official printable & Word-compatible Union Account Statement HTML fragment.
 */
export function buildUnionAccountStatementHtml({
  accountData,
  periodLabel = 'Full Academic Year 2026–2027',
  unionOfficials = [],
  includeStudentSchedule = true
}) {
  const { summary, filteredTxnsChrono = [], studentAccounts = [] } = accountData;

  const findOfficialName = (roleKw, fallback) => {
    const found = (unionOfficials || []).find((o) =>
      String(o.designation || o.positionId || '')
        .toLowerCase()
        .includes(roleKw)
    );
    return found?.name ? toTitleCase(found.name) : fallback;
  };

  const treasurerName = findOfficialName('treasurer', 'Union Treasurer');
  const chairmanName = findOfficialName('chairman', 'Union Chairman');
  const staffAdvisorName = findOfficialName('advisor', 'Staff Advisor');

  const txnRowsHtml =
    filteredTxnsChrono.length === 0
      ? `<tr><td colspan="7" style="text-align:center; padding:12px; color:#64748B;">No transactions in selected period.</td></tr>`
      : filteredTxnsChrono
          .map(
            (t) => `
        <tr>
          <td style="border:1px solid #CBD5E1; padding:6px 8px; text-align:center;">${t.seq}</td>
          <td style="border:1px solid #CBD5E1; padding:6px 8px; white-space:nowrap;">${escapeHtml(t.date || '—')}</td>
          <td style="border:1px solid #CBD5E1; padding:6px 8px;">${escapeHtml(t.subcommittee || 'General')}</td>
          <td style="border:1px solid #CBD5E1; padding:6px 8px;">${escapeHtml(t.purpose || '')}</td>
          <td style="border:1px solid #CBD5E1; padding:6px 8px;">${escapeHtml(t.referenceNo || '—')}</td>
          <td style="border:1px solid #CBD5E1; padding:6px 8px; text-align:right; color:#15803D;">${t.calculatedIncome > 0 ? `₹${t.calculatedIncome.toLocaleString('en-IN')}` : '—'}</td>
          <td style="border:1px solid #CBD5E1; padding:6px 8px; text-align:right; color:#B91C1C;">${t.calculatedExpense > 0 ? `₹${t.calculatedExpense.toLocaleString('en-IN')}` : '—'}</td>
          <td style="border:1px solid #CBD5E1; padding:6px 8px; text-align:right; font-weight:bold;">₹${t.calculatedRunningBalance.toLocaleString('en-IN')}</td>
        </tr>`
          )
          .join('');

  const activeStudents = studentAccounts.filter((s) => s.paidAmount > 0 || s.pendingAmount > 0);
  const studentRowsHtml =
    activeStudents.length === 0
      ? `<tr><td colspan="6" style="text-align:center; padding:10px; color:#64748B;">No student receipts or pending dues recorded.</td></tr>`
      : activeStudents
          .map(
            (s, i) => `
        <tr>
          <td style="border:1px solid #CBD5E1; padding:6px 8px; text-align:center;">${i + 1}</td>
          <td style="border:1px solid #CBD5E1; padding:6px 8px;">${escapeHtml(toTitleCase(s.name))}${s.cicNo ? ` (${escapeHtml(s.cicNo)})` : ''}</td>
          <td style="border:1px solid #CBD5E1; padding:6px 8px;">${escapeHtml(s.className || '—')}</td>
          <td style="border:1px solid #CBD5E1; padding:6px 8px; font-size:8.5pt;">${escapeHtml(s.receiptNos.join(', ') || '—')}</td>
          <td style="border:1px solid #CBD5E1; padding:6px 8px; text-align:right; color:#15803D;">₹${s.paidAmount.toLocaleString('en-IN')}</td>
          <td style="border:1px solid #CBD5E1; padding:6px 8px; text-align:right; color:${s.pendingAmount > 0 ? '#D97706' : '#64748B'}; font-weight:${s.pendingAmount > 0 ? 'bold' : 'normal'};">₹${s.pendingAmount.toLocaleString('en-IN')}</td>
        </tr>`
          )
          .join('');

  return `
    <div style="font-family:'Noto Sans Malayalam','Calibri','Inter',Arial,sans-serif; color:#0F172A; font-size:10pt;">
      <div style="text-align:center; border-bottom:2px solid #0E7C86; padding-bottom:10px; margin-bottom:14px;">
        <div style="font-size:14pt; font-weight:bold; color:#0F2A4A;">MAJLIS UNION STUDENTS' FEDERATION (MUSF)</div>
        <div style="font-size:11.5pt; font-weight:bold; color:#0E7C86; margin-top:2px;">Official Union Account &amp; Financial Statement</div>
        <div style="font-size:9pt; color:#475569; margin-top:3px;">Period: ${escapeHtml(periodLabel)} &bull; Generated: ${new Date().toLocaleDateString('en-GB')}</div>
      </div>

      <table width="100%" style="border-collapse:collapse; margin-bottom:16px; font-size:9.5pt;">
        <thead>
          <tr style="background:#0F2A4A; color:#FFFFFF;">
            <th colspan="2" style="padding:7px 10px; text-align:left; border:1px solid #0F2A4A;">Union Account Summary</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="border:1px solid #CBD5E1; padding:6px 10px;">Opening Balance (Brought Forward)</td>
            <td style="border:1px solid #CBD5E1; padding:6px 10px; text-align:right; font-weight:bold;">₹${summary.openingBalance.toLocaleString('en-IN')}</td>
          </tr>
          <tr>
            <td style="border:1px solid #CBD5E1; padding:6px 10px;">Student Fee Incomes &amp; Subscriptions (${summary.receiptsIssuedCount} Receipts Issued)</td>
            <td style="border:1px solid #CBD5E1; padding:6px 10px; text-align:right; color:#15803D; font-weight:bold;">+ ₹${summary.studentIncome.toLocaleString('en-IN')}</td>
          </tr>
          <tr>
            <td style="border:1px solid #CBD5E1; padding:6px 10px;">Other Union / Wing Incomes</td>
            <td style="border:1px solid #CBD5E1; padding:6px 10px; text-align:right; color:#15803D; font-weight:bold;">+ ₹${summary.otherIncome.toLocaleString('en-IN')}</td>
          </tr>
          <tr style="background:#F8FAFC;">
            <td style="border:1px solid #CBD5E1; padding:6px 10px; font-weight:bold;">Total Gross Receipts &amp; Income</td>
            <td style="border:1px solid #CBD5E1; padding:6px 10px; text-align:right; font-weight:bold;">₹${summary.totalIncome.toLocaleString('en-IN')}</td>
          </tr>
          <tr>
            <td style="border:1px solid #CBD5E1; padding:6px 10px;">Less: Total Union Expenditure</td>
            <td style="border:1px solid #CBD5E1; padding:6px 10px; text-align:right; color:#B91C1C; font-weight:bold;">- ₹${summary.totalExpense.toLocaleString('en-IN')}</td>
          </tr>
          <tr style="background:#E6F4F5;">
            <td style="border:1px solid #0E7C86; padding:7px 10px; font-weight:bold; color:#0F2A4A;">Closing Balance (Cash &amp; Bank Reserve)</td>
            <td style="border:1px solid #0E7C86; padding:7px 10px; text-align:right; font-weight:bold; font-size:11pt; color:#0E7C86;">₹${summary.closingBalance.toLocaleString('en-IN')}</td>
          </tr>
          <tr style="background:#FEF3E2;">
            <td style="border:1px solid #D97706; padding:6px 10px; font-weight:bold; color:#92400E;">Student Balance Pending (${summary.pendingDuesCount} Pending Dues across ${summary.balancePendingStudentsCount} Students)</td>
            <td style="border:1px solid #D97706; padding:6px 10px; text-align:right; font-weight:bold; color:#92400E;">₹${summary.balancePendingTotal.toLocaleString('en-IN')}</td>
          </tr>
        </tbody>
      </table>

      <div style="font-size:10.5pt; font-weight:bold; color:#0F2A4A; margin-bottom:6px;">1. Cashbook Ledger (Opening Balance to Closing Balance)</div>
      <table width="100%" style="border-collapse:collapse; margin-bottom:16px; font-size:8.8pt;">
        <thead>
          <tr style="background:#F1F5F9; color:#0F2A4A;">
            <th style="border:1px solid #CBD5E1; padding:6px;">#</th>
            <th style="border:1px solid #CBD5E1; padding:6px; text-align:left;">Date</th>
            <th style="border:1px solid #CBD5E1; padding:6px; text-align:left;">Wing / Head</th>
            <th style="border:1px solid #CBD5E1; padding:6px; text-align:left;">Particulars</th>
            <th style="border:1px solid #CBD5E1; padding:6px; text-align:left;">Receipt / Ref</th>
            <th style="border:1px solid #CBD5E1; padding:6px; text-align:right;">Income (₹)</th>
            <th style="border:1px solid #CBD5E1; padding:6px; text-align:right;">Expense (₹)</th>
            <th style="border:1px solid #CBD5E1; padding:6px; text-align:right;">Balance (₹)</th>
          </tr>
        </thead>
        <tbody>
          <tr style="background:#F0FDFA; font-weight:bold;">
            <td style="border:1px solid #CBD5E1; padding:6px 8px; text-align:center;">0</td>
            <td style="border:1px solid #CBD5E1; padding:6px 8px;">Opening</td>
            <td style="border:1px solid #CBD5E1; padding:6px 8px;">Union Treasury</td>
            <td style="border:1px solid #CBD5E1; padding:6px 8px;">Opening Balance Brought Forward</td>
            <td style="border:1px solid #CBD5E1; padding:6px 8px;">OB-2627</td>
            <td style="border:1px solid #CBD5E1; padding:6px 8px; text-align:right;">₹${summary.openingBalance.toLocaleString('en-IN')}</td>
            <td style="border:1px solid #CBD5E1; padding:6px 8px; text-align:right;">—</td>
            <td style="border:1px solid #CBD5E1; padding:6px 8px; text-align:right;">₹${summary.openingBalance.toLocaleString('en-IN')}</td>
          </tr>
          ${txnRowsHtml}
        </tbody>
      </table>

      ${
        includeStudentSchedule
          ? `
        <div style="font-size:10.5pt; font-weight:bold; color:#0F2A4A; margin-bottom:6px;">2. Student Receipts Issued &amp; Balance Pending Schedule</div>
        <table width="100%" style="border-collapse:collapse; margin-bottom:18px; font-size:8.8pt;">
          <thead>
            <tr style="background:#F1F5F9; color:#0F2A4A;">
              <th style="border:1px solid #CBD5E1; padding:6px;">#</th>
              <th style="border:1px solid #CBD5E1; padding:6px; text-align:left;">Student &amp; CIC</th>
              <th style="border:1px solid #CBD5E1; padding:6px; text-align:left;">Class</th>
              <th style="border:1px solid #CBD5E1; padding:6px; text-align:left;">Receipts Issued</th>
              <th style="border:1px solid #CBD5E1; padding:6px; text-align:right;">Paid (₹)</th>
              <th style="border:1px solid #CBD5E1; padding:6px; text-align:right;">Balance Pending (₹)</th>
            </tr>
          </thead>
          <tbody>
            ${studentRowsHtml}
          </tbody>
        </table>`
          : ''
      }

      <table width="100%" style="margin-top:26px; border-collapse:collapse; font-size:9.5pt;">
        <tr>
          <td width="33%" style="text-align:center; vertical-align:bottom;">
            <div style="height:26pt; color:#64748B; font-style:italic;">Sd/-</div>
            <div style="border-top:1px solid #94A3B8; padding-top:4px; font-weight:bold;">${escapeHtml(treasurerName)}</div>
            <div style="color:#475569; font-size:8.5pt;">Union Treasurer</div>
          </td>
          <td width="33%" style="text-align:center; vertical-align:bottom;">
            <div style="height:26pt; color:#64748B; font-style:italic;">Sd/-</div>
            <div style="border-top:1px solid #94A3B8; padding-top:4px; font-weight:bold;">${escapeHtml(chairmanName)}</div>
            <div style="color:#475569; font-size:8.5pt;">Union Chairman</div>
          </td>
          <td width="34%" style="text-align:center; vertical-align:bottom;">
            <div style="height:26pt; color:#64748B; font-style:italic;">Sd/-</div>
            <div style="border-top:1px solid #94A3B8; padding-top:4px; font-weight:bold;">${escapeHtml(staffAdvisorName)}</div>
            <div style="color:#475569; font-size:8.5pt;">Staff Advisor</div>
          </td>
        </tr>
      </table>
    </div>
  `;
}

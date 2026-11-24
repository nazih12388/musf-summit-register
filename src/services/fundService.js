/**
 * Central Union Fund & Account Book Data Service
 * Majlis Umariyya Wafy College - MUSF
 *
 * Implements:
 * 1. ACCOUNT BOOK : 2026-2027 schema
 * 2. Opening balance, running balance, subcommittees, payment methods
 * 3. Monthly ₹1,000 student subscription records & receipt generation
 */

export const INITIAL_ACCOUNT_BOOK = [
  {
    id: 'ab_1',
    date: '2026-06-05',
    subcommittee: 'General',
    purpose: 'Opening Reserve Academic Year 2026–2027',
    type: 'INCOME',
    incomeAmount: 25000,
    expenseAmount: 0,
    paymentMethod: 'Bank Transfer',
    referenceNo: 'OB-2627',
    remarks: 'Audited opening reserve carryover',
    recordedBy: 'Sayyid Munavvar Ali',
    timestamp: 1780704000000
  },
  {
    id: 'ab_2',
    date: '2026-06-18',
    subcommittee: 'Fine Arts',
    purpose: 'Fine Arts Summit stage backdrop, flex printing & signage',
    type: 'EXPENSE',
    incomeAmount: 0,
    expenseAmount: 4800,
    paymentMethod: 'UPI / GPay',
    referenceNo: 'UPI-481920',
    remarks: 'Al-Noor Graphics printing',
    recordedBy: 'Sayyid Munavvar Ali',
    timestamp: 1781827200000
  },
  {
    id: 'ab_3',
    date: '2026-07-12',
    subcommittee: 'College Sports',
    purpose: 'Inter-House Football Championship match balls & whistle kit',
    type: 'EXPENSE',
    incomeAmount: 0,
    expenseAmount: 3200,
    paymentMethod: 'Cash',
    referenceNo: 'VOUCHER-08',
    remarks: 'Champion Sports Calicut',
    recordedBy: 'Sayyid Munavvar Ali',
    timestamp: 1783891200000
  },
  {
    id: 'ab_4',
    date: '2026-08-05',
    subcommittee: 'Student Subscription',
    purpose: 'June & July 2026 Student Monthly Subscriptions (Batch 1)',
    type: 'INCOME',
    incomeAmount: 22000,
    expenseAmount: 0,
    paymentMethod: 'Cash',
    referenceNo: 'REC-SUM-01',
    remarks: 'Verified & deposited into Union Treasury',
    recordedBy: 'Sayyid Munavvar Ali',
    timestamp: 1785974400000
  },
  {
    id: 'ab_5',
    date: '2026-09-15',
    subcommittee: 'Literary & Library',
    purpose: 'College Magazine & Calligraphy Workshop Honorarium',
    type: 'EXPENSE',
    incomeAmount: 0,
    expenseAmount: 2500,
    paymentMethod: 'Bank Transfer',
    referenceNo: 'NEFT-78129',
    remarks: 'Guest Calligrapher Master Class',
    recordedBy: 'Sayyid Munavvar Ali',
    timestamp: 1789516800000
  },
  {
    id: 'ab_6',
    date: '2026-10-22',
    subcommittee: 'Student Subscription',
    purpose: 'August & September 2026 Student Monthly Subscriptions (Batch 2)',
    type: 'INCOME',
    incomeAmount: 26000,
    expenseAmount: 0,
    paymentMethod: 'Cash',
    referenceNo: 'REC-SUM-02',
    remarks: 'Treasury Counter Collections',
    recordedBy: 'Sayyid Munavvar Ali',
    timestamp: 1792713600000
  },
  {
    id: 'ab_7',
    date: '2026-11-10',
    subcommittee: 'Media & IT',
    purpose: 'Union Web App Domain, SSL & Server Bandwidth Renewal',
    type: 'EXPENSE',
    incomeAmount: 0,
    expenseAmount: 1850,
    paymentMethod: 'UPI / GPay',
    referenceNo: 'UPI-918231',
    remarks: 'Cloud Infrastructure Provider',
    recordedBy: 'Sayyid Munavvar Ali',
    timestamp: 1794355200000
  }
];

export const INITIAL_SUBSCRIPTIONS = [
  {
    id: 'rec_2601',
    receiptNo: 'MUSF-REC-2601',
    studentId: 'stud_21229',
    studentCic: '21229',
    studentName: 'Ahamed Nazih V',
    studentClass: 'Aliya 4th Year',
    amount: 1000,
    months: ['June 2026'],
    month: 'June 2026',
    date: '2026-06-10',
    paymentMethod: 'Cash',
    issuedBy: 'Sayyid Munavvar Ali',
    unlocked: true,
    remarks: 'June 2026 Union Monthly Subscription',
    timestamp: 1781136000000
  },
  {
    id: 'rec_2602',
    receiptNo: 'MUSF-REC-2602',
    studentId: 'stud_21229',
    studentCic: '21229',
    studentName: 'Ahamed Nazih V',
    studentClass: 'Aliya 4th Year',
    amount: 1000,
    months: ['July 2026'],
    month: 'July 2026',
    date: '2026-07-12',
    paymentMethod: 'Cash',
    issuedBy: 'Sayyid Munavvar Ali',
    unlocked: true,
    remarks: 'July 2026 Union Monthly Subscription',
    timestamp: 1783891200000
  },
  {
    id: 'rec_2603',
    receiptNo: 'MUSF-REC-2603',
    studentId: 'stud_21229',
    studentCic: '21229',
    studentName: 'Ahamed Nazih V',
    studentClass: 'Aliya 4th Year',
    amount: 1000,
    months: ['August 2026'],
    month: 'August 2026',
    date: '2026-08-15',
    paymentMethod: 'UPI / GPay',
    issuedBy: 'Sayyid Munavvar Ali',
    unlocked: true,
    remarks: 'August 2026 Union Monthly Subscription',
    timestamp: 1786838400000
  },
  {
    id: 'rec_2604',
    receiptNo: 'MUSF-REC-2604',
    studentId: 'stud_21229',
    studentCic: '21229',
    studentName: 'Ahamed Nazih V',
    studentClass: 'Aliya 4th Year',
    amount: 1000,
    months: ['September 2026'],
    month: 'September 2026',
    date: '2026-09-18',
    paymentMethod: 'Cash',
    issuedBy: 'Sayyid Munavvar Ali',
    unlocked: true,
    remarks: 'September 2026 Union Monthly Subscription',
    timestamp: 1789776000000
  },
  {
    id: 'rec_2605',
    receiptNo: 'MUSF-REC-2605',
    studentId: 'stud_21229',
    studentCic: '21229',
    studentName: 'Ahamed Nazih V',
    studentClass: 'Aliya 4th Year',
    amount: 1000,
    months: ['October 2026'],
    month: 'October 2026',
    date: '2026-10-15',
    paymentMethod: 'Cash',
    issuedBy: 'Sayyid Munavvar Ali',
    unlocked: true,
    remarks: 'October 2026 Union Monthly Subscription',
    timestamp: 1792108800000
  }
];

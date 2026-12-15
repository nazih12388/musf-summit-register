/**
 * Pure Node Verification Suite (No Java/Emulator required)
 * Tests Permissions Matrix, Multi-wing scopes, Payment receipts & void exclusion,
 * Firestore rules static invariants, and Project-ID isolation.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DEFAULT_POSITIONS,
  DEFAULT_PERMISSIONS_MATRIX,
  getUserWingIds,
  getEffectivePermissions,
  hasPermission,
  isChairmanOrSecretary,
  isTreasurerUser
} from '../src/config/permissions.js';
import {
  formatReceiptNumber,
  getNextReceiptSequence,
  groupPaymentsByMonth
} from '../src/services/paymentsService.js';
import {
  CERTIFICATE_TEMPLATE_PRESETS,
  resolveCertificateTemplate,
  applyCitationTemplate
} from '../src/utils/certificate.js';
import { isFineArtsWingConvener, matchesMeetingWing } from '../src/utils/wingHelper.js';
import { canStudentSelfRegister, canOfficialSpotRegister } from '../src/utils/wingProgramRules.js';
import { buildUnifiedUnionAccount, buildUnionAccountStatementHtml } from '../src/utils/unionAccount.js';

function runPermissionsTests() {
  assert.ok(DEFAULT_POSITIONS.some((p) => p.id === 'treasurer' && p.name === 'Treasurer'), 'Default Treasurer exists');
  assert.ok(DEFAULT_PERMISSIONS_MATRIX.treasurer.recordPayments === 'all', 'Treasurer records all payments');
  assert.ok(DEFAULT_PERMISSIONS_MATRIX.chairman.editAllWings === true, 'Chairman can access all wings');
  assert.ok(DEFAULT_PERMISSIONS_MATRIX.student.viewPayments === 'own', 'Student sees only own payments');

  const multiWingConv = {
    id: 'u_multi',
    role: 'convener',
    positionId: 'wing_convenor',
    assignedWingId: 'sports',
    assignedWingIds: ['sports', 'fine_arts']
  };
  const wings = [
    { id: 'sports', name: 'Sports', memberIds: [] },
    { id: 'fine_arts', name: 'Fine Arts', memberIds: [] },
    { id: 'literary', name: 'Literary', memberIds: ['stu_x'] }
  ];
  const ids = getUserWingIds(multiWingConv, wings, []);
  assert.deepEqual(ids, ['sports', 'fine_arts'], 'Multi-wing assignment resolves both wings');

  assert.equal(
    hasPermission(multiWingConv, 'managePrograms', { wings, wingId: 'fine_arts' }),
    true,
    'Wing Convenor manages assigned wing'
  );
  assert.equal(
    hasPermission(multiWingConv, 'managePrograms', { wings, wingId: 'literary' }),
    false,
    'Wing Convenor cannot manage unassigned wing'
  );

  // Admin overrides permissions matrix for wing_member -> grant spotRegisterToggle
  const customSettings = {
    permissionsMatrix: {
      wing_member: { ...DEFAULT_PERMISSIONS_MATRIX.wing_member, spotRegisterToggle: 'own_wing' }
    }
  };
  const wingMember = { id: 'u_mem', role: 'convener', positionId: 'wing_member', assignedWingId: 'literary' };
  assert.equal(
    hasPermission(wingMember, 'spotRegisterToggle', { settings: customSettings, wings, wingId: 'literary' }),
    true,
    'Custom permissionsMatrix override grants wing_member spot toggle on own wing'
  );
  assert.equal(
    isChairmanOrSecretary({ role: 'executive', positionId: 'chairman' }, []),
    true
  );
  assert.equal(
    isTreasurerUser({ role: 'executive', positionId: 'treasurer' }, []),
    true
  );
  const studentPerms = getEffectivePermissions({ role: 'student' }, {}, []);
  assert.equal(studentPerms.recordPayments, false, 'Student cannot record payments');
}

function runPaymentsTests() {
  assert.equal(formatReceiptNumber(1), 'R-0001');
  assert.equal(formatReceiptNumber(42), 'R-0042');
  assert.equal(formatReceiptNumber(1205), 'R-1205');

  const samplePayments = [
    { id: '1', receiptNo: 'R-0001', amount: 1000, status: 'paid', date: '2026-11-10' },
    { id: '2', receiptNo: 'R-0002', amount: 500, status: 'void', voidReason: 'Mistake', date: '2026-11-12' },
    { id: '3', receiptNo: 'R-0003', amount: 250, status: 'paid', date: '2026-10-05' }
  ];
  assert.equal(getNextReceiptSequence(samplePayments, 2), 4, 'Next sequential receipt skips no numbers and exceeds max');

  const grouped = groupPaymentsByMonth(samplePayments);
  assert.equal(grouped.length, 2, 'Payments grouped into 2 calendar months');
  const nov = grouped.find((g) => g.key === '2026-11');
  assert.equal(nov.totalPaid, 1000, 'Voided payment R-0002 excluded from monthly net paid total');
}

function runSecurityAndProjectSafetyTests() {
  const firebaseJs = readFileSync('src/services/firebase.js', 'utf8');
  assert.ok(firebaseJs.includes('projectId: "musf-wafy-union"'), 'Must target musf-wafy-union');
  assert.equal(firebaseJs.includes('musf-summit-reg'), false, 'Must NEVER reference musf-summit-reg');

  const rules = readFileSync('firestore.rules', 'utf8');
  assert.equal(rules.includes('allow read: if true;'), false, 'No open wildcard/public read rules');
  assert.equal(rules.includes('allow write: if true;'), false, 'No open write rules');
  assert.ok(rules.includes('match /payments/{paymentId}'), 'Payments collection must have explicit rules');
  assert.ok(rules.includes('allow delete: if false;'), 'Payments and auditLogs must forbid deletion');
  assert.ok(rules.includes('isOwnerStudent(resource.data.studentId)'), 'Payments/dues check student ownership');
  assert.ok(rules.includes('isTreasurer()'), 'Treasurer check present in firestore.rules');

  const fbJson = JSON.parse(readFileSync('firebase.json', 'utf8'));
  assert.equal(fbJson.firestore.rules, 'firestore.rules');
  assert.equal(fbJson.firestore.indexes, 'firestore.indexes.json');
  assert.equal(fbJson.emulators.firestore.port, 8080);

  const authCtx = readFileSync('src/context/AuthContext.jsx', 'utf8');
  assert.ok(authCtx.includes('isEmulatorMode ? INITIAL_STUDENTS : []'), 'Production students array starts empty');

  const printHelper = readFileSync('src/utils/printHelper.js', 'utf8');
  assert.ok(printHelper.includes('export const downloadWordDocument'), 'Word .doc export helper exported');
  assert.ok(printHelper.includes('urn:schemas-microsoft-com:office:word'), 'MS Word MSO namespace present');

  const wingProg = readFileSync('src/components/wing/WingProgramsScreen.jsx', 'utf8');
  assert.ok(wingProg.includes('SummitRegisterModule'), 'Fine Arts Summit wired into WingProgramsScreen');

  const finance = readFileSync('src/components/finance/FinanceConsole.jsx', 'utf8');
  assert.ok(finance.includes('UnionFundAccountBook'), 'Treasurer Ledger Book wired into FinanceConsole');

  const wingWs = readFileSync('src/components/wing/WingWorkspace.jsx', 'utf8');
  assert.ok(wingWs.includes('OfficialMalayalamReportModal'), 'All-wings Official Report modal wired into WingWorkspace');

  // Admin-only password restriction for wing members/officials
  const wingMe = readFileSync('src/components/wing/WingMeScreen.jsx', 'utf8');
  assert.equal(wingMe.includes('ChangePasswordModal'), false, 'Wing members must NOT have self-service ChangePasswordModal');
  const authCode = readFileSync('src/context/AuthContext.jsx', 'utf8');
  assert.ok(authCode.includes("Only Union Admin can set or change wing member"), 'AuthContext blocks official password self-change');
  const adminPeople = readFileSync('src/components/admin/AdminPeopleScreen.jsx', 'utf8');
  assert.ok(adminPeople.includes('Set wing member / official password'), 'AdminPeopleScreen provides direct Admin password control');

  // Certificate templates & prize allocation checks
  assert.ok(CERTIFICATE_TEMPLATE_PRESETS.length >= 4, 'Certificate template presets defined');
  const progTpl = { heading: 'CALLIGRAPHY HONORS', style: 'teal_union' };
  const wingTpl = { heading: 'WING DEFAULT', style: 'classic_navy' };
  assert.deepEqual(
    resolveCertificateTemplate({ certificateTemplate: progTpl }, { certificateTemplate: wingTpl }),
    progTpl,
    'Program-specific certificate template overrides wing default'
  );
  assert.deepEqual(
    resolveCertificateTemplate({}, { certificateTemplate: wingTpl }),
    wingTpl,
    'Falls back to wing default certificate template when program has none'
  );
  const interpolated = applyCitationTemplate('Awarded {place} ({prize}) in {program} by {wing} to {name}.', {
    studentName: 'Ahmed',
    programTitle: 'Elocution',
    place: '1st',
    prizeLabel: 'Gold Medal',
    wingName: 'Literary Wing'
  });
  assert.equal(
    interpolated,
    'Awarded 1st (Gold Medal) in Elocution by Literary Wing to Ahmed.',
    'Citation placeholder interpolation works cleanly'
  );

  // Fine Arts wing ID alias resolution & Summit access
  const customFineArtsWings = [{ id: 'wing_fa_1', code: 'FAW', name: 'Fine Arts Wing', isSummitModule: true }];
  assert.deepEqual(
    getUserWingIds({ role: 'convener', assignedWingId: 'fine-arts' }, [], []),
    ['fine-arts']
  );
  assert.deepEqual(
    getUserWingIds({ role: 'convener', assignedWingId: 'FAW' }, customFineArtsWings, []),
    ['wing_fa_1'],
    'Resolves wing code alias to actual Firestore wing document ID'
  );
  assert.equal(
    isFineArtsWingConvener({ role: 'convener', username: 'convener_finearts' }, customFineArtsWings, []),
    true,
    'Recognizes Fine Arts convener cleanly regardless of custom wing doc ID'
  );
  assert.equal(
    isFineArtsWingConvener({ role: 'convener', assignedWingId: 'sports', designation: 'Sports Convener' }, customFineArtsWings, []),
    false,
    'Non-Fine Arts convener (Sports) must NOT have Fine Arts Summit permissions'
  );
  assert.equal(
    isFineArtsWingConvener({ role: 'official', designation: 'Media Secretary' }, customFineArtsWings, []),
    false,
    'Non-Fine Arts official (Media) must NOT have Fine Arts Summit permissions'
  );
  assert.equal(
    isFineArtsWingConvener({ role: 'student', username: 'student_1' }, customFineArtsWings, []),
    false,
    'General student must NOT have Fine Arts Summit permissions'
  );
}

function runSpotRegistrationAndAccountTests() {
  // 1. Online registration closed vs Spot registration separation
  const closedOnlineProg = {
    id: 'prog_1',
    title: 'Arabic Debate',
    status: 'upcoming',
    isRegistrationOpen: false,
    spotRegistrationOpen: false
  };
  assert.equal(canStudentSelfRegister(closedOnlineProg).ok, false, 'Student self-registration blocked when online registration is closed');
  const autoRes = canOfficialSpotRegister(closedOnlineProg);
  assert.equal(autoRes.ok, true, 'Official with spot permission can spot register even when online student reg is closed');
  assert.equal(autoRes.shouldEnableSpot, true, 'Flags spot switch for opening when spot was not yet open');

  const closedOnlineSpotOpenProg = { ...closedOnlineProg, spotRegistrationOpen: true };
  assert.equal(canStudentSelfRegister(closedOnlineSpotOpenProg).ok, false, 'Students remain closed when only spot desk is open');
  assert.equal(canOfficialSpotRegister(closedOnlineSpotOpenProg).ok, true, 'Wing spot registration works cleanly when online reg is closed');

  const lockedProg = { ...closedOnlineSpotOpenProg, status: 'completed' };
  assert.equal(canOfficialSpotRegister(lockedProg, { autoEnableSpot: true }).ok, false, 'Completed/locked program closes spot registration');

  // 2. Unified Union Account (Opening Balance + Student Payments + Subscriptions without double counting + Pending Dues)
  const acct = buildUnifiedUnionAccount({
    openingBalance: 10000,
    students: [
      { id: 's1', name: 'Fathima', cicNo: '101', classId: 'c1' },
      { id: 's2', name: 'Yusuf', cicNo: '102', classId: 'c1' }
    ],
    classesMap: { c1: { id: 'c1', name: 'D1' } },
    wings: [{ id: 'w1', name: 'Fine Arts Wing', shortName: 'Fine Arts' }],
    payments: [
      { id: 'p1', receiptNo: 'R-0001', studentId: 's1', studentName: 'Fathima', cicNo: '101', amount: 500, purpose: 'Entry fee', date: '2026-11-20', status: 'paid', mode: 'cash' },
      { id: 'p2', receiptNo: 'R-0002', studentId: 's2', studentName: 'Yusuf', cicNo: '102', amount: 999, purpose: 'Voided entry', date: '2026-11-20', status: 'void', mode: 'cash' }
    ],
    subscriptions: [
      { id: 'rec1', receiptNo: 'MUSF-REC-001', studentId: 's2', studentName: 'Yusuf', studentCic: '102', amount: 1000, date: '2026-11-21' }
    ],
    accountBook: [
      { id: 'ab_sub_rec1', receiptId: 'rec1', date: '2026-11-21', subcommittee: 'Student Subscription', purpose: 'Subscription - Yusuf', type: 'INCOME', incomeAmount: 1000, expenseAmount: 0 },
      { id: 'ab_1', date: '2026-11-22', subcommittee: 'Fine Arts', purpose: 'Donation', type: 'INCOME', incomeAmount: 2000, expenseAmount: 0 },
      { id: 'ab_2', date: '2026-11-23', subcommittee: 'Fine Arts', purpose: 'Stage flex', type: 'EXPENSE', incomeAmount: 0, expenseAmount: 1500 }
    ],
    dues: [
      { id: 'd1', studentId: 's1', studentName: 'Fathima', feeName: 'Annual Union Fee', amount: 750, status: 'pending' },
      { id: 'd2', studentId: 's2', studentName: 'Yusuf', feeName: 'Settled Fee', amount: 500, status: 'paid' }
    ]
  });

  assert.equal(acct.summary.openingBalance, 10000);
  assert.equal(acct.summary.studentIncome, 1500, 'Student income equals active payment (500) + subscription (1000) without double counting or void receipts');
  assert.equal(acct.summary.otherIncome, 2000);
  assert.equal(acct.summary.totalIncome, 3500);
  assert.equal(acct.summary.totalExpense, 1500);
  assert.equal(acct.summary.closingBalance, 12000, 'Closing balance = 10000 + 3500 - 1500');
  assert.equal(acct.summary.balancePendingTotal, 750, 'Pending dues excludes paid dues');
  assert.equal(acct.summary.receiptsIssuedCount, 2, 'Active receipts count (p1 + rec1)');
  assert.equal(acct.summary.voidReceiptsCount, 1);

  const stmtHtml = buildUnionAccountStatementHtml({ accountData: acct });
  assert.ok(stmtHtml.includes('10,000') && stmtHtml.includes('12,000') && stmtHtml.includes('750'), 'Statement HTML renders Opening, Closing, and Pending Balance');
  assert.ok(stmtHtml.includes('R-0001'), 'Statement includes student payment receipt number');

  // 3. Static check: SummitRegisterModule destructured variables
  const summitModuleCode = readFileSync(new URL('../src/components/admin/SummitRegisterModule.jsx', import.meta.url), 'utf8');
  assert.ok(
    /teams\s*=/.test(summitModuleCode) && /useApp\(\)/.test(summitModuleCode),
    'SummitRegisterModule correctly destructures teams from useApp()'
  );

  // 4. Static checks: Opening Balance, Treasurer full ownership, and Bulk Class Upgrade
  const fundAccountCode = readFileSync(new URL('../src/components/fund/UnionFundAccountBook.jsx', import.meta.url), 'utf8');
  assert.ok(fundAccountCode.includes('canEditOpeningBalance'), 'UnionFundAccountBook defines canEditOpeningBalance');
  assert.ok(fundAccountCode.includes('handleDeleteTxn') && fundAccountCode.includes('handleOpenEditTxn'), 'UnionFundAccountBook has transaction edit and delete handlers for Treasurer');
  assert.ok(fundAccountCode.includes('handleOpenEditSub') && fundAccountCode.includes('handleDeleteSub'), 'UnionFundAccountBook has subscription edit and delete handlers for Treasurer');
  assert.ok(fundAccountCode.includes('handleQuickCollect') && fundAccountCode.includes('handleBulkCollect'), 'UnionFundAccountBook includes 1-tap quick collect and bulk class subscription collection');
  assert.ok(fundAccountCode.includes('subDeskTab') && fundAccountCode.includes('subscriptionStats'), 'UnionFundAccountBook wires official subscription desk tabs and target statistics');
  assert.ok(fundAccountCode.includes('handleShareReceiptWhatsApp'), 'UnionFundAccountBook includes WhatsApp receipt sharing');
  assert.ok(fundAccountCode.includes("currentUser.role === 'admin'") && fundAccountCode.includes('pending_expenses'), 'UnionFundAccountBook restricts ledger editing to Treasurer only, defaulting Admin to balance & pending expenses');

  const adminPeopleCode = readFileSync(new URL('../src/components/admin/AdminPeopleScreen.jsx', import.meta.url), 'utf8');
  assert.ok(adminPeopleCode.includes('BulkClassChangeModal'), 'AdminPeopleScreen wires up BulkClassChangeModal');

  const bulkModalCode = readFileSync(new URL('../src/components/admin/BulkClassChangeModal.jsx', import.meta.url), 'utf8');
  assert.equal(
    /[\u0D00-\u0D7F]/.test(bulkModalCode),
    false,
    'BulkClassChangeModal contains zero Malayalam characters (full English)'
  );
  assert.ok(
    bulkModalCode.includes('handleFromClassChange') && bulkModalCode.includes('allAvailableClasses'),
    'BulkClassChangeModal includes safe class selection handler and allAvailableClasses discovery'
  );

  const adminMoreCode = readFileSync(new URL('../src/components/admin/AdminMoreScreen.jsx', import.meta.url), 'utf8');
  assert.ok(adminMoreCode.includes('fundOpeningBalance'), 'AdminMoreScreen settings wires up fundOpeningBalance');

  // 5. Zero opening balance must not fall back to demo 25000
  assert.equal(
    !/fundOpeningBalance\s*\|\|\s*25000/.test(fundAccountCode),
    true,
    'UnionFundAccountBook does not use || 25000 fallback which breaks zero balance'
  );
  const zeroAcct = buildUnifiedUnionAccount({
    openingBalance: 0,
    students: [],
    accountBook: [],
    payments: [],
    subscriptions: [],
    dues: []
  });
  // 6. Verify wing components safely gate summit access without undefined currentUser
  const myWingCode = readFileSync(new URL('../src/components/wing/MyWingScreen.jsx', import.meta.url), 'utf8');
  assert.ok(
    myWingCode.includes('canAccessSummit') && !myWingCode.includes('isFineArtsWingConvener(currentUser'),
    'MyWingScreen safely relies on canAccessSummit prop without unbound currentUser'
  );

  const wingHomeCode = readFileSync(new URL('../src/components/wing/WingHomeScreen.jsx', import.meta.url), 'utf8');
  assert.ok(
    wingHomeCode.includes('isFineArtsWingConvener') && /import\s*\{[^}]*isFineArtsWingConvener[^}]*\}\s*from\s*['"][^'"]*wingHelper['"]/.test(wingHomeCode),
    'WingHomeScreen imports isFineArtsWingConvener from wingHelper'
  );

  const wingProgramsCode = readFileSync(new URL('../src/components/wing/WingProgramsScreen.jsx', import.meta.url), 'utf8');
  assert.ok(
    wingProgramsCode.includes('canAccessSummit') && !wingProgramsCode.includes('isFineArtsWingConvener(currentUser'),
    'WingProgramsScreen safely relies on canAccessSummit prop without unbound currentUser'
  );

  const wingWorkspaceCode = readFileSync(new URL('../src/components/wing/WingWorkspace.jsx', import.meta.url), 'utf8');
  assert.equal(
    wingWorkspaceCode.includes('currentWing?'),
    false,
    'WingWorkspace contains no undefined currentWing reference'
  );

  // 7. Minutes across all wings & Treasurer account dashboard assertions
  const wingMinutesCode = readFileSync(new URL('../src/components/wing/WingMinutesSection.jsx', import.meta.url), 'utf8');
  assert.ok(
    wingMinutesCode.includes('matchesMeetingWing'),
    'WingMinutesSection exports matchesMeetingWing for robust multi-wing matching'
  );

  const appContextCode = readFileSync(new URL('../src/context/AppContext.jsx', import.meta.url), 'utf8');
  assert.ok(
    appContextCode.includes('agenda: progData.agenda') && appContextCode.includes('decisions: progData.decisions') && appContextCode.includes('attendees:'),
    'AppContext addWingProgram stores agenda, decisions, attendees for meeting minutes'
  );

  assert.ok(
    wingHomeCode.includes('isTreasurer') && wingHomeCode.includes('Reserve Balance') && wingHomeCode.includes('Account book'),
    'WingHomeScreen has dedicated Treasurer Account view instead of programs count'
  );

  // 8. Strict Treasurer-only Ledger editing & Configurable Student Subscription Target
  assert.ok(
    fundAccountCode.includes('const canEditOpeningBalance = isTreasurer;') ||
    fundAccountCode.includes('const canEditOpeningBalance = isTreasurer'),
    'UnionFundAccountBook restricts opening balance editing strictly to the Treasurer (admin is view-only)'
  );
  assert.ok(
    fundAccountCode.includes('studentTargetAmount') &&
    fundAccountCode.includes('studentSubscriptionTarget') &&
    fundAccountCode.includes('isTargetModalOpen'),
    'UnionFundAccountBook supports configurable student subscription target amount with edit modal'
  );
  assert.ok(
    fundAccountCode.includes('if (!isTreasurer) {') &&
    fundAccountCode.includes('Strictly view-only: Only the designated Union Treasurer can'),
    'UnionFundAccountBook guards transaction saves and deletes to Treasurer only'
  );
  assert.ok(
    fundAccountCode.includes('ChevronRight') &&
    /import\s*\{[^}]*ChevronRight[^}]*\}\s*from\s*['"]lucide-react['"]/.test(fundAccountCode),
    'UnionFundAccountBook imports ChevronRight from lucide-react without runtime ReferenceError'
  );

  // 9. Minutes Navigation & Universal Wing Poster Posting
  assert.equal(matchesMeetingWing('all', 'fine_arts'), true, 'Union-wide minutes match fine_arts');
  assert.equal(matchesMeetingWing('union', 'sports'), true, 'Central union minutes match sports wing');
  assert.equal(matchesMeetingWing('', 'literary'), true, 'Unassigned minutes are not dropped');
  assert.equal(matchesMeetingWing('sports', 'sports'), true, 'Exact wing matches meeting');
  assert.equal(matchesMeetingWing('sports', 'fine_arts'), false, 'Different wings do not match');

  assert.ok(
    wingWorkspaceCode.includes("normalizedTab = tabId === 'myWing' ? 'my_wing' : tabId") &&
    wingWorkspaceCode.includes("case 'my_wing':\n      case 'myWing':") ||
    wingWorkspaceCode.includes("case 'my_wing':") && wingWorkspaceCode.includes("case 'myWing':"),
    'WingWorkspace safely normalizes myWing to my_wing and handles both cases in switch'
  );

  assert.ok(
    myWingCode.includes("id: 'posters'") && myWingCode.includes("activeSegment === 'posters'"),
    'MyWingScreen has dedicated Posters segment with upload and management options'
  );

  assert.ok(
    wingHomeCode.includes('No sub committee posters yet') && wingHomeCode.includes('Upload poster'),
    'WingHomeScreen always renders poster section and upload action even when empty'
  );

  const bannerModalCode = readFileSync(new URL('../src/components/common/BannerSlideManagerModal.jsx', import.meta.url), 'utf8');
  assert.ok(
    bannerModalCode.includes('defaultWingId') && bannerModalCode.includes('setSelectedWingId(defaultWingId)'),
    'BannerSlideManagerModal supports defaultWingId for seamless wing poster upload'
  );
}

runPermissionsTests();
runPaymentsTests();
runSecurityAndProjectSafetyTests();
runSpotRegistrationAndAccountTests();
console.log('PASS: All unit logic & static safety assertions passed (permissions, receipts/void math, spot vs online rules, unified Union account, multi-wing minutes, treasurer account book, projectId, Word/Summit/Minutes/Ledger wiring).');

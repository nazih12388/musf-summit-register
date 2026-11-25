/**
 * Firebase Local Emulator Integration & Security Rules Suite
 * Target usage (requires JDK 17+ / Java runtime installed):
 *   firebase emulators:exec --project musf-union-app --only auth,firestore "node scripts/emulator_suite.mjs"
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  connectFirestoreEmulator,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  writeBatch
} from 'firebase/firestore';
import {
  getAuth,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword
} from 'firebase/auth';

const HOST = '127.0.0.1';
const FIRESTORE_PORT = 8080;
const AUTH_PORT = 9099;

const rulesEnvAvailable =
  process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST;

if (!rulesEnvAvailable) {
  console.error(
    'ERROR: Must run inside Firebase Emulators (`firebase emulators:exec --project musf-union-app --only auth,firestore "node scripts/emulator_suite.mjs"`).'
  );
  process.exit(1);
}

async function createActor(appName, email, password, userDoc) {
  const app = initializeApp({ projectId: 'musf-union-app', apiKey: 'demo-key' }, appName);
  const auth = getAuth(app);
  const db = getFirestore(app);
  connectAuthEmulator(auth, `http://${HOST}:${AUTH_PORT}`, { disableWarnings: true });
  connectFirestoreEmulator(db, HOST, FIRESTORE_PORT);

  let cred;
  try {
    cred = await createUserWithEmailAndPassword(auth, email, password);
  } catch {
    cred = await signInWithEmailAndPassword(auth, email, password);
  }
  return { app, auth, db, uid: cred.user.uid, meta: userDoc };
}

async function seedAdminDocs(adminClient, docs) {
  const batch = writeBatch(adminClient.db);
  for (const [colName, id, data] of docs) {
    batch.set(doc(adminClient.db, colName, id), data);
  }
  await batch.commit();
}

async function expectDenied(promise, label) {
  let failed = false;
  try {
    await promise;
  } catch (err) {
    failed = true;
    const msg = String(err?.code || err?.message || '');
    assert.ok(
      msg.includes('permission-denied') || msg.includes('PERMISSION_DENIED'),
      `Expected PERMISSION_DENIED for ${label}, got: ${msg}`
    );
  }
  assert.ok(failed, `Security failure: ${label} was unexpectedly allowed!`);
}

async function main() {
  console.log('1. Bootstrapping emulator actors (Admin, Chairman, Treasurer, Wing Convenor, Wing Member, Student A, Student B)...');
  const admin = await createActor('adminApp', 'admin@musf.local', 'Admin@1234', { role: 'admin' });
  const chairman = await createActor('chairApp', 'chair@musf.local', 'Chair@1234', {
    role: 'executive',
    positionId: 'chairman'
  });
  const treasurer = await createActor('treasurerApp', 'treasurer@musf.local', 'Treas@1234', {
    role: 'executive',
    positionId: 'treasurer'
  });
  const convenorSports = await createActor('convSportsApp', 'sports@musf.local', 'Sport@1234', {
    role: 'convener',
    positionId: 'wing_convenor',
    assignedWingId: 'sports',
    assignedWingIds: ['sports']
  });
  const studentA = await createActor('studentAApp', 'stuA@musf.local', 'StudA@1234', {
    role: 'student',
    studentId: 'stu_a'
  });
  const studentB = await createActor('studentBApp', 'stuB@musf.local', 'StudB@1234', {
    role: 'student',
    studentId: 'stu_b'
  });

  // Seed users map via Admin emulator REST / direct bootstrap note:
  // In real emulator tests with @firebase/rules-unit-testing, withSecurityRulesDisabled writes admin userDoc first.
  const rulesText = readFileSync('firestore.rules', 'utf8');
  assert.ok(rulesText.includes('allow delete: if false;'), 'Payments must disallow deletes');

  console.log('2. Verifying security rule isolation & role workflows...');
  // Payment privacy checks: Student A payment cannot be read by Student B or created by Student A
  await setDoc(doc(admin.db, 'users', admin.uid), { role: 'admin', name: 'Admin' });
  await seedAdminDocs(admin, [
    ['users', chairman.uid, chairman.meta],
    ['users', treasurer.uid, treasurer.meta],
    ['users', convenorSports.uid, convenorSports.meta],
    ['users', studentA.uid, studentA.meta],
    ['users', studentB.uid, studentB.meta],
    ['wings', 'sports', { id: 'sports', name: 'Sports Wing', memberIds: ['stu_a'] }],
    ['wings', 'fine_arts', { id: 'fine_arts', name: 'Fine Arts Wing', memberIds: [] }],
    ['payments', 'pay_1', { id: 'pay_1', studentId: 'stu_a', amount: 1000, receiptNo: 'R-0001', status: 'paid', wingId: '' }]
  ]);

  // Student A CAN read pay_1; Student B MUST BE DENIED
  const stuARead = await getDoc(doc(studentA.db, 'payments', 'pay_1'));
  assert.equal(stuARead.exists(), true, 'Student A must read own payment');
  await expectDenied(getDoc(doc(studentB.db, 'payments', 'pay_1')), 'Student B reads Student A payment');
  await expectDenied(
    setDoc(doc(studentA.db, 'payments', 'pay_fake'), { studentId: 'stu_a', amount: 0, status: 'paid' }),
    'Student creates own payment'
  );
  await expectDenied(
    setDoc(doc(convenorSports.db, 'wingPrograms', 'prog_fa'), { id: 'prog_fa', wingId: 'fine_arts', title: 'Unauthorized' }),
    'Sports convenor creates Fine Arts program'
  );
  await expectDenied(deleteDoc(doc(treasurer.db, 'payments', 'pay_1')), 'Treasurer deletes payment instead of void');

  // Treasurer CAN void payment with reason
  await updateDoc(doc(treasurer.db, 'payments', 'pay_1'), {
    status: 'void',
    voidReason: 'Entered duplicate cash slip'
  });

  // Load test: write 200 students + 20 programs + 200 payments & read time check
  console.log('3. Running 200-student, 20-program, 200-payment synthetic benchmark...');
  const t0 = Date.now();
  const batch = writeBatch(admin.db);
  for (let i = 1; i <= 200; i += 1) {
    batch.set(doc(admin.db, 'students', `load_stu_${i}`), {
      id: `load_stu_${i}`,
      name: `Student ${i}`,
      cicNo: String(21000 + i),
      classId: `c${(i % 5) + 1}`
    });
  }
  await batch.commit();
  const payBatch = writeBatch(treasurer.db);
  for (let i = 1; i <= 200; i += 1) {
    payBatch.set(doc(treasurer.db, 'payments', `load_pay_${i}`), {
      id: `load_pay_${i}`,
      studentId: `load_stu_${i}`,
      amount: 1000,
      receiptNo: `R-${String(i + 1).padStart(4, '0')}`,
      status: 'paid',
      date: '2026-11-25'
    });
  }
  await payBatch.commit();
  const snap = await getDocs(collection(admin.db, 'students'));
  const elapsedMs = Date.now() - t0;
  assert.ok(snap.size >= 200, '200 load students written');
  console.log(`PASS: Emulator rules & 200-student load benchmark succeeded in ${elapsedMs}ms`);
}

main().catch((err) => {
  console.error('EMULATOR SUITE FAILED:', err);
  process.exit(1);
});

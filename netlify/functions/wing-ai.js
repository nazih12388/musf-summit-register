/**
 * Netlify Serverless Function: Secure, Role-Aware AI Wing Assistant
 * - Verifies Firebase ID token via firebase-admin
 * - Enforces user role scope (student / wing / executive-admin) in backend code
 * - Provides 3 read-only Firestore tools via Gemini function calling:
 *     1. find_student
 *     2. get_attendance
 *     3. get_wing_programs
 * - Never exposes service account keys, passwords, or phone numbers
 */
import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

function getDb() {
  if (process.env.FIREBASE_AUTH_EMULATOR_HOST && globalThis.__TEST_FIRESTORE__) {
    return globalThis.__TEST_FIRESTORE__;
  }
  return getFirestore();
}

const MAX_INPUT_LENGTH = 4000;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

function getCorsHeaders(origin) {
  const allowedExact = new Set([
    'https://musf-wafy-union.web.app',
    'https://musf-wafy-union.firebaseapp.com'
  ]);
  const isLocal =
    typeof origin === 'string' &&
    (/^http:\/\/localhost(:\d+)?$/.test(origin) || /^http:\/\/127\.0\.0\.1(:\d+)?$/.test(origin));

  const allowOrigin =
    origin && (allowedExact.has(origin) || isLocal) ? origin : 'https://musf-wafy-union.web.app';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
    'Content-Type': 'application/json; charset=utf-8'
  };
}

function normalizePrivateKey(key) {
  let k = String(key || '').trim();
  if ((k.startsWith('"') && k.endsWith('"')) || (k.startsWith("'") && k.endsWith("'"))) {
    k = k.slice(1, -1);
  }
  return k.replace(/\\n/g, '\n');
}

function initFirebaseAdmin() {
  if (getApps().length > 0) return { ok: true };

  let rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (rawJson) {
    try {
      rawJson = String(rawJson).trim();
      if ((rawJson.startsWith("'") && rawJson.endsWith("'")) || (rawJson.startsWith('"') && rawJson.endsWith('"'))) {
        rawJson = rawJson.slice(1, -1);
      }
      const parsed = JSON.parse(rawJson);
      const serviceAccount = {
        ...parsed,
        project_id: parsed.project_id || parsed.projectId,
        client_email: parsed.client_email || parsed.clientEmail,
        private_key: normalizePrivateKey(parsed.private_key || parsed.privateKey)
      };
      if (!serviceAccount.project_id || !serviceAccount.client_email || !serviceAccount.private_key) {
        return { ok: false, error: 'FIREBASE_SERVICE_ACCOUNT_KEY is missing project_id, client_email, or private_key.' };
      }
      initializeApp({
        credential: cert(serviceAccount)
      });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Invalid FIREBASE_SERVICE_ACCOUNT_KEY JSON configuration.' };
    }
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (projectId && clientEmail && privateKey) {
    try {
      initializeApp({
        credential: cert({
          projectId: String(projectId).trim(),
          clientEmail: String(clientEmail).trim(),
          privateKey: normalizePrivateKey(privateKey)
        })
      });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Failed to initialize Firebase Admin from environment variables.' };
    }
  }

  if (process.env.FIREBASE_AUTH_EMULATOR_HOST || process.env.FIRESTORE_EMULATOR_HOST) {
    initializeApp({
      projectId: projectId || 'musf-wafy-union'
    });
    return { ok: true };
  }

  return {
    ok: false,
    error:
      'Firebase Admin is not configured. Set FIREBASE_SERVICE_ACCOUNT_KEY (or FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY) in Netlify.'
  };
}

export async function resolveUserContext(decodedToken) {
  const db = getDb();
  const uid = decodedToken.uid;
  const userSnap = await db.collection('users').doc(uid).get();
  if (!userSnap.exists) {
    const err = new Error('Forbidden: No users/{uid} role document found.');
    err.statusCode = 403;
    throw err;
  }
  const userData = userSnap.data() || {};
  const role = String(userData.role || '').trim().toLowerCase();
  if (!role) {
    const err = new Error('Forbidden: User role is missing in users/{uid}.');
    err.statusCode = 403;
    throw err;
  }
  const positionId = String(userData.positionId || '').toLowerCase();
  const assignedWingId = userData.assignedWingId ? String(userData.assignedWingId) : '';
  const assignedWingIds = Array.isArray(userData.assignedWingIds)
    ? userData.assignedWingIds.filter(Boolean).map(String)
    : [];

  if (assignedWingId && assignedWingId !== 'all' && !assignedWingIds.includes(assignedWingId)) {
    assignedWingIds.push(assignedWingId);
  }

  const allWingsRoles = new Set([
    'admin',
    'executive',
    'director',
    'union_director',
    'chairman',
    'secretary',
    'general_secretary',
    'treasurer'
  ]);
  const isAllWings =
    allWingsRoles.has(role) ||
    allWingsRoles.has(positionId) ||
    assignedWingId === 'all';

  const scope = isAllWings
    ? 'all'
    : ['convener', 'wing', 'leader'].includes(role)
      ? 'wing'
      : 'student';

  return {
    uid,
    role,
    positionId,
    scope,
    studentId: userData.studentId ? String(userData.studentId) : null,
    cicNo: userData.cicNo ? String(userData.cicNo) : null,
    name: userData.name ? String(userData.name) : '',
    allowedWingIds: isAllWings ? null : assignedWingIds
  };
}

function sanitizeStudent(docId, data, wingsByMember) {
  return {
    id: docId,
    name: data.name || 'Student',
    cicNo: data.cicNo || '',
    classId: data.classId || '',
    className: data.className || '',
    sectionId: data.sectionId || '',
    teamId: data.teamId || '',
    wingIds: wingsByMember.get(docId) || []
  };
}

async function toolFindStudent(args, userContext) {
  const db = getDb();
  const q = String(args?.query || '').trim().toLowerCase();

  const wingsSnap = await db.collection('wings').get();
  const wingsByMember = new Map();
  wingsSnap.forEach((doc) => {
    const w = doc.data() || {};
    const members = Array.isArray(w.memberIds) ? w.memberIds : [];
    members.forEach((mId) => {
      if (!wingsByMember.has(mId)) wingsByMember.set(mId, []);
      wingsByMember.get(mId).push(doc.id);
    });
  });

  if (userContext.scope === 'student') {
    if (!userContext.studentId && !userContext.cicNo) {
      return { found: false, records: [] };
    }
    if (userContext.studentId) {
      const stuSnap = await db.collection('students').doc(userContext.studentId).get();
      if (!stuSnap.exists) return { found: false, records: [] };
      const ownData = stuSnap.data() || {};
      if (q) {
        const ownName = String(ownData.name || '').toLowerCase();
        const ownCic = String(ownData.cicNo || '').toLowerCase();
        if (!ownName.includes(q) && !ownCic.includes(q)) {
          return {
            found: false,
            records: [],
            error: 'Access denied: students can only view their own record.'
          };
        }
      }
      return {
        found: true,
        records: [sanitizeStudent(stuSnap.id, ownData, wingsByMember)]
      };
    }
  }

  const studentsSnap = await db.collection('students').get();
  const matches = [];

  studentsSnap.forEach((doc) => {
    const d = doc.data() || {};
    if (userContext.scope === 'student') {
      const isOwn =
        doc.id === userContext.studentId ||
        (userContext.cicNo && String(d.cicNo || '').toLowerCase() === userContext.cicNo.toLowerCase());
      if (!isOwn) return;
    } else if (userContext.scope === 'wing' && Array.isArray(userContext.allowedWingIds)) {
      const stuWings = wingsByMember.get(doc.id) || [];
      if (userContext.allowedWingIds.length > 0 && stuWings.length > 0) {
        const hasOverlap = stuWings.some((wId) => userContext.allowedWingIds.includes(wId));
        if (!hasOverlap && !q) return;
      }
    }

    if (q) {
      const nameStr = String(d.name || '').toLowerCase();
      const cicStr = String(d.cicNo || '').toLowerCase();
      if (!nameStr.includes(q) && !cicStr.includes(q)) return;
    }

    matches.push(sanitizeStudent(doc.id, d, wingsByMember));
  });

  return {
    found: matches.length > 0,
    count: matches.length,
    records: matches.slice(0, 25)
  };
}

async function toolGetAttendance(args, userContext) {
  const db = getDb();
  const requestedWingId = args?.wingId ? String(args.wingId).trim() : '';
  const monthFilter = args?.month ? String(args.month).trim() : '';
  const startDate = args?.startDate ? String(args.startDate).trim() : '';
  const endDate = args?.endDate ? String(args.endDate).trim() : '';
  const studentQuery = args?.studentQuery ? String(args.studentQuery).trim().toLowerCase() : '';

  // Enforce wing permission in backend code
  let effectiveWingIds = null;
  if (userContext.scope === 'wing') {
    const allowed = userContext.allowedWingIds || [];
    if (allowed.length === 0) {
      return { found: false, records: [], error: 'No wing assigned to your account.' };
    }
    if (requestedWingId && requestedWingId !== 'all' && !allowed.includes(requestedWingId)) {
      return {
        found: false,
        records: [],
        error: `Access denied: you are only authorized for wing(s): ${allowed.join(', ')}.`
      };
    }
    effectiveWingIds = requestedWingId && requestedWingId !== 'all' ? [requestedWingId] : allowed;
  } else if (userContext.scope === 'all' && requestedWingId && requestedWingId !== 'all') {
    effectiveWingIds = [requestedWingId];
  }

  const [studentsSnap, attSnap, wingProgsSnap, summitsSnap] = await Promise.all([
    db.collection('students').get(),
    db.collection('attendance').get(),
    db.collection('wingPrograms').get(),
    db.collection('summits').get()
  ]);

  const studentsMap = new Map();
  studentsSnap.forEach((d) => {
    const data = d.data() || {};
    studentsMap.set(d.id, {
      id: d.id,
      name: data.name || 'Student',
      cicNo: data.cicNo || '',
      className: data.className || data.classId || ''
    });
  });

  const summitDateMap = new Map();
  summitsSnap.forEach((d) => {
    const s = d.data() || {};
    summitDateMap.set(d.id, String(s.date || s.startDate || '').slice(0, 10));
  });

  // Aggregate per-student attendance counts in backend code
  const statsByStudent = new Map();
  const ensureStat = (sid) => {
    if (!statsByStudent.has(sid)) {
      const stu = studentsMap.get(sid) || { id: sid, name: sid, cicNo: '', className: '' };
      statsByStudent.set(sid, { ...stu, present: 0, absent: 0, totalMarked: 0 });
    }
    return statsByStudent.get(sid);
  };

  const inDateScope = (dateStr) => {
    if (!dateStr) return !monthFilter && !startDate && !endDate;
    if (monthFilter && !dateStr.startsWith(monthFilter)) return false;
    if (startDate && dateStr < startDate) return false;
    if (endDate && dateStr > endDate) return false;
    return true;
  };

  // 1. Summit 3-tier attendance (belongs to fine_arts or all)
  const includeFineArts = !effectiveWingIds || effectiveWingIds.includes('fine_arts');
  if (includeFineArts) {
    attSnap.forEach((doc) => {
      const a = doc.data() || {};
      if (!a.studentId || !a.status) return;
      if (userContext.scope === 'student' && a.studentId !== userContext.studentId) return;
      const dStr = summitDateMap.get(a.summitId) || String(a.timestamp || '').slice(0, 10);
      if (!inDateScope(dStr)) return;

      const row = ensureStat(a.studentId);
      row.totalMarked += 1;
      if (['Present', 'Late', 'Excused'].includes(a.status)) {
        row.present += 1;
      } else if (a.status === 'Absent') {
        row.absent += 1;
      }
    });
  }

  // 2. Wing program attendance
  wingProgsSnap.forEach((doc) => {
    const wp = doc.data() || {};
    if (effectiveWingIds && !effectiveWingIds.includes(wp.wingId)) return;
    const dStr = String(wp.date || '').slice(0, 10);
    if (!inDateScope(dStr)) return;

    const regs = Array.isArray(wp.registeredStudents) ? wp.registeredStudents : [];
    regs.forEach((r) => {
      const sid = r?.studentId || r?.id;
      if (!sid) return;
      if (userContext.scope === 'student' && sid !== userContext.studentId) return;
      if (!r.attendanceStatus) return;

      const row = ensureStat(sid);
      row.totalMarked += 1;
      if (['Present', 'Late', 'Excused'].includes(r.attendanceStatus)) {
        row.present += 1;
      } else if (r.attendanceStatus === 'Absent') {
        row.absent += 1;
      }
    });
  });

  let rows = Array.from(statsByStudent.values())
    .filter((r) => r.totalMarked > 0)
    .map((r) => ({
      id: r.id,
      name: r.name,
      cicNo: r.cicNo,
      className: r.className,
      present: r.present,
      absent: r.absent,
      totalMarked: r.totalMarked,
      percentage: Math.round((r.present / r.totalMarked) * 100)
    }));

  if (studentQuery) {
    rows = rows.filter(
      (r) =>
        String(r.name).toLowerCase().includes(studentQuery) ||
        String(r.cicNo).toLowerCase().includes(studentQuery)
    );
  }

  if (rows.length === 0) {
    return { found: false, records: [], lowestAttendanceStudents: [] };
  }

  const sortedLowest = [...rows].sort((a, b) => a.percentage - b.percentage || b.absent - a.absent);

  return {
    found: true,
    totalStudentsWithRecords: rows.length,
    lowestAttendanceStudents: sortedLowest.slice(0, 10),
    records: sortedLowest.slice(0, 25)
  };
}

async function toolGetWingPrograms(args, userContext) {
  const db = getDb();
  const requestedWingId = args?.wingId ? String(args.wingId).trim() : '';
  const statusFilter = args?.status ? String(args.status).trim().toLowerCase() : '';
  const maxItems = Math.min(30, Math.max(1, Number(args?.limit) || 15));

  let effectiveWingIds = null;
  if (userContext.scope === 'wing') {
    const allowed = userContext.allowedWingIds || [];
    if (allowed.length === 0) {
      return { found: false, records: [], error: 'No wing assigned to your account.' };
    }
    if (requestedWingId && requestedWingId !== 'all' && !allowed.includes(requestedWingId)) {
      return {
        found: false,
        records: [],
        error: `Access denied: you can only view programs for ${allowed.join(', ')}.`
      };
    }
    effectiveWingIds = requestedWingId && requestedWingId !== 'all' ? [requestedWingId] : allowed;
  } else if (requestedWingId && requestedWingId !== 'all') {
    effectiveWingIds = [requestedWingId];
  }

  const snap = await db.collection('wingPrograms').get();
  let list = [];
  snap.forEach((doc) => {
    const p = doc.data() || {};
    if (effectiveWingIds && !effectiveWingIds.includes(p.wingId)) return;
    if (statusFilter && String(p.status || '').toLowerCase() !== statusFilter) return;

    list.push({
      id: doc.id,
      wingId: p.wingId || '',
      title: p.title || 'Program',
      type: p.type || 'activity',
      date: p.date || '',
      time: p.time || '',
      venue: p.venue || '',
      status: p.status || 'upcoming',
      registeredCount: Array.isArray(p.registeredStudents) ? p.registeredStudents.length : 0
    });
  });

  list.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  list = list.slice(0, maxItems);

  return {
    found: list.length > 0,
    count: list.length,
    records: list
  };
}

async function toolGetTeamStandings(args, userContext) {
  const db = getDb();
  const [teamsSnap, marksSnap] = await Promise.all([
    db.collection('teams').get(),
    db.collection('marks').get()
  ]);

  const totals = new Map();
  teamsSnap.forEach((doc) => {
    const t = doc.data() || {};
    totals.set(doc.id, {
      id: doc.id,
      name: t.name || t.title || doc.id,
      color: t.color || '',
      points: 0,
      entriesScored: 0
    });
  });

  marksSnap.forEach((doc) => {
    const m = doc.data() || {};
    const teamId = m.teamId || '';
    const pts = Number(m.points ?? m.totalPoints ?? m.score ?? 0);
    if (!teamId || Number.isNaN(pts)) return;
    if (!totals.has(teamId)) {
      totals.set(teamId, { id: teamId, name: m.teamName || teamId, color: '', points: 0, entriesScored: 0 });
    }
    const row = totals.get(teamId);
    row.points += pts;
    row.entriesScored += 1;
  });

  const standings = Array.from(totals.values())
    .sort((a, b) => b.points - a.points)
    .map((row, idx) => ({ rank: idx + 1, ...row }));

  return {
    found: standings.length > 0,
    count: standings.length,
    records: standings.slice(0, 20),
    viewerRole: userContext.role
  };
}

async function toolGetNotices(args) {
  const db = getDb();
  const maxItems = Math.min(20, Math.max(1, Number(args?.limit) || 8));
  const snap = await db.collection('notices').get();
  const items = [];

  snap.forEach((doc) => {
    const n = doc.data() || {};
    items.push({
      id: doc.id,
      title: n.title || 'Notice',
      message: String(n.message || n.body || n.content || '').slice(0, 300),
      date: String(n.date || n.createdAt || n.timestamp || '').slice(0, 10),
      category: n.category || n.type || 'general'
    });
  });

  items.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const records = items.slice(0, maxItems);
  return {
    found: records.length > 0,
    count: records.length,
    records
  };
}

async function toolGetFundSummary(_args, userContext) {
  const allowedFinanceRoles = new Set(['admin', 'executive', 'director', 'union_director', 'treasurer', 'chairman', 'secretary', 'general_secretary']);
  if (userContext.scope !== 'all' && !allowedFinanceRoles.has(userContext.role) && !allowedFinanceRoles.has(userContext.positionId)) {
    return {
      found: false,
      records: [],
      error: 'Access denied: fund summary is restricted to Union Executives, Director, Treasurer, and Admin.'
    };
  }

  const db = getDb();
  const snap = await db.collection('accountBook').get();
  let totalIncome = 0;
  let totalExpense = 0;
  let entryCount = 0;
  const byCategory = {};

  snap.forEach((doc) => {
    const tx = doc.data() || {};
    const amount = Number(tx.amount || 0);
    if (!Number.isFinite(amount) || amount <= 0) return;
    const type = String(tx.type || '').toLowerCase();
    const category = String(tx.category || 'General').trim();
    entryCount += 1;

    if (type === 'income' || type === 'credit' || type === 'receipt') {
      totalIncome += amount;
      byCategory[category] = (byCategory[category] || 0) + amount;
    } else if (type === 'expense' || type === 'debit' || type === 'payment') {
      totalExpense += amount;
      byCategory[category] = (byCategory[category] || 0) - amount;
    }
  });

  return {
    found: entryCount > 0,
    entryCount,
    totalIncome: Math.round(totalIncome * 100) / 100,
    totalExpense: Math.round(totalExpense * 100) / 100,
    balance: Math.round((totalIncome - totalExpense) * 100) / 100,
    categoryNet: byCategory
  };
}

const TOOL_DECLARATIONS = [
  {
    name: 'find_student',
    description:
      'Find non-sensitive student info (name, CIC number, class, team, wings) by name or CIC number. Enforces caller role permissions.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: {
          type: 'STRING',
          description: 'Student name or CIC number to search for (leave empty for allowed list).'
        }
      }
    }
  },
  {
    name: 'get_attendance',
    description:
      'Get calculated attendance percentages and lowest-attendance students filtered by wing, month (YYYY-MM), date range, or student name/CIC.',
    parameters: {
      type: 'OBJECT',
      properties: {
        wingId: { type: 'STRING', description: 'Optional wing ID (e.g. fine_arts, sports).' },
        month: { type: 'STRING', description: 'Optional month in YYYY-MM format.' },
        startDate: { type: 'STRING', description: 'Optional start date YYYY-MM-DD.' },
        endDate: { type: 'STRING', description: 'Optional end date YYYY-MM-DD.' },
        studentQuery: { type: 'STRING', description: 'Optional student name or CIC filter.' }
      }
    }
  },
  {
    name: 'get_wing_programs',
    description: 'List wing programs/events with dates, venues, and statuses for allowed wings.',
    parameters: {
      type: 'OBJECT',
      properties: {
        wingId: { type: 'STRING', description: 'Optional wing ID.' },
        status: { type: 'STRING', description: 'Optional status filter: upcoming, completed, cancelled.' },
        limit: { type: 'NUMBER', description: 'Max number of programs to return (default 15).' }
      }
    }
  },
  {
    name: 'get_team_standings',
    description: 'Get current team point totals and leaderboard rankings.',
    parameters: {
      type: 'OBJECT',
      properties: {}
    }
  },
  {
    name: 'get_notices',
    description: 'List recent official union notices and announcements.',
    parameters: {
      type: 'OBJECT',
      properties: {
        limit: { type: 'NUMBER', description: 'Max number of notices to return (default 8).' }
      }
    }
  },
  {
    name: 'get_fund_summary',
    description: 'Get union fund income, expense, and balance summary (restricted to executive, director, treasurer, admin).',
    parameters: {
      type: 'OBJECT',
      properties: {}
    }
  }
];

export async function executeToolCall(name, args, userContext) {
  if (name === 'find_student') return toolFindStudent(args, userContext);
  if (name === 'get_attendance') return toolGetAttendance(args, userContext);
  if (name === 'get_wing_programs') return toolGetWingPrograms(args, userContext);
  if (name === 'get_team_standings') return toolGetTeamStandings(args, userContext);
  if (name === 'get_notices') return toolGetNotices(args, userContext);
  if (name === 'get_fund_summary') return toolGetFundSummary(args, userContext);
  return { found: false, records: [], error: `Unknown tool: ${name}` };
}

function buildStaticPrompt(mode, input, language, wingName, role = 'convener') {
  const langLabel = language === 'ml' ? 'Malayalam' : 'English';
  const wingLabel = wingName ? ` for "${wingName}"` : '';

  if (mode === 'report') {
    return (
      `You are an official documentation assistant for MUSF Wafy Union (Majlis Umariyya Wafy College)${wingLabel}. ` +
      `Convert the following rough notes into a clean, formal activity report written in ${langLabel}. ` +
      `Include Title, Date & Venue (only if mentioned; never invent), Summary, and Key Highlights.\n\nRough notes:\n${input}`
    );
  }

  if (mode === 'notice') {
    return (
      `You are a union communications assistant for MUSF Wafy Union${wingLabel} (caller role: ${role}). ` +
      `Convert the following brief instruction into a polished announcement / circular written in ${langLabel}.\n\nInstruction:\n${input}`
    );
  }

  if (mode === 'activity-note') {
    return (
      `You are a helpful student mentor for MUSF Wafy Union. ` +
      `Rewrite the student's rough notes into a clear, concise, formal activity submission note (2–4 sentences + 2 key takeaways) written in ${langLabel}. ` +
      `Never invent facts or dates not mentioned.\n\nStudent notes:\n${input}`
    );
  }

  if (mode === 'speech') {
    return (
      `You are a competition & study coach for college students at Majlis Umariyya Wafy College. ` +
      `Help prepare a structured outline (Opening Hook, 3 Key Points, Memorable Conclusion, and 3 quick delivery tips) in ${langLabel} for the following topic or request.\n\nRequest:\n${input}`
    );
  }

  if (mode === 'criteria') {
    return (
      `You are an experienced cultural & academic festival judge advisor. ` +
      `Create a fair, practical evaluation rubric with weighted scoring criteria (totaling 100 marks) and brief descriptors written in ${langLabel} for the following event.\n\nEvent:\n${input}`
    );
  }

  if (mode === 'feedback') {
    return (
      `You are an experienced judging assistant. ` +
      `Rewrite these rough judging notes into polite, constructive, balanced feedback (Strengths, Areas to Improve, Encouraging Closing) written in ${langLabel}. Never invent details not implied by the notes.\n\nNotes:\n${input}`
    );
  }

  if (mode === 'summary') {
    return (
      `You are a senior executive advisor to the Union Director of MUSF Wafy Union. ` +
      `Turn the following raw updates into a concise Executive Brief in ${langLabel} with: Key Takeaways, Decisions/Approvals Needed, Risks or Watchpoints, and Recommended Next Steps.\n\nUpdates:\n${input}`
    );
  }

  return (
    `Extract structured participant/member rows from the following text. Return ONLY a valid JSON array of objects with keys ` +
    `"name", "class", "chestNo", "id". Do not invent missing values.\n\nText:\n${input}`
  );
}

async function callGemini(apiKey, payload) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (res.status === 429) {
    return {
      ok: false,
      status: 429,
      error: 'Free-tier AI rate limit reached (429). Please wait a minute and try again.'
    };
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const apiErrMsg = json?.error?.message || `Gemini API error (${res.status}).`;
    const isModelRejected = res.status === 404 || /model|not found|not supported/i.test(apiErrMsg);
    return {
      ok: false,
      status: res.status || 502,
      error: isModelRejected
        ? `Gemini model "${GEMINI_MODEL}" was rejected by the API (${res.status}): ${apiErrMsg}`
        : apiErrMsg
    };
  }

  return { ok: true, json };
}

export async function handler(event) {
  const origin = event?.headers?.origin || event?.headers?.Origin || '';
  const headers = getCorsHeaders(origin);

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ ok: false, error: 'Method not allowed. Use POST.' })
    };
  }

  const adminInit = initFirebaseAdmin();
  if (!adminInit.ok) {
    return {
      statusCode: 503,
      headers,
      body: JSON.stringify({ ok: false, error: adminInit.error })
    };
  }

  // Verify Firebase Auth ID Token
  const authHeader = event?.headers?.authorization || event?.headers?.Authorization || '';
  const match = String(authHeader).match(/^Bearer\s+(.+)$/i);
  if (!match || !match[1]) {
    return {
      statusCode: 401,
      headers,
      body: JSON.stringify({ ok: false, error: 'Unauthorized: Missing Bearer ID token.' })
    };
  }

  let decodedToken;
  try {
    decodedToken = await getAuth().verifyIdToken(match[1].trim());
  } catch {
    return {
      statusCode: 401,
      headers,
      body: JSON.stringify({ ok: false, error: 'Unauthorized: Invalid or expired Firebase ID token.' })
    };
  }

  if (decodedToken?.firebase?.sign_in_provider === 'anonymous') {
    return {
      statusCode: 401,
      headers,
      body: JSON.stringify({ ok: false, error: 'Unauthorized: Anonymous sessions are not permitted.' })
    };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 503,
      headers,
      body: JSON.stringify({
        ok: false,
        error: 'GEMINI_API_KEY is not configured on the Netlify server.'
      })
    };
  }

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ ok: false, error: 'Invalid JSON request body.' })
    };
  }

  const mode = String(body.mode || 'chat').trim();
  const language = body.language === 'en' ? 'en' : 'ml';
  const wingName = String(body.wingName || '').trim().slice(0, 80);
  const input = String(body.input || '').trim();
  const history = Array.isArray(body.history) ? body.history.slice(-6) : [];

  const ALLOWED_MODES = [
    'chat',
    'report',
    'notice',
    'parse-list',
    'activity-note',
    'speech',
    'criteria',
    'feedback',
    'summary'
  ];

  if (!ALLOWED_MODES.includes(mode)) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({
        ok: false,
        error: `Invalid mode. Use one of: ${ALLOWED_MODES.join(', ')}.`
      })
    };
  }

  if (!input) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ ok: false, error: 'Please enter some text first.' })
    };
  }

  if (input.length > MAX_INPUT_LENGTH) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({
        ok: false,
        error: `Input exceeds ${MAX_INPUT_LENGTH} characters limit.`
      })
    };
  }

  let userContext;
  try {
    userContext = await resolveUserContext(decodedToken);
  } catch (err) {
    const statusCode = err?.statusCode === 403 ? 403 : 500;
    return {
      statusCode,
      headers,
      body: JSON.stringify({
        ok: false,
        error: statusCode === 403 ? err.message : 'Failed to resolve user profile.'
      })
    };
  }

  try {
    // Mode 1: Role-aware Chat with Gemini Function Calling
    if (mode === 'chat') {
      const langLabel = language === 'ml' ? 'Malayalam' : 'English';
      const systemText =
        `You are the official AI Assistant for MUSF Wafy Union (Majlis Umariyya Wafy College). ` +
        `Reply strictly in ${langLabel}. ` +
        `The verified caller has role="${userContext.role}", scope="${userContext.scope}"` +
        `${userContext.allowedWingIds ? `, allowedWings=[${userContext.allowedWingIds.join(',')}]` : ''}. ` +
        `Use the provided read-only tools (find_student, get_attendance, get_wing_programs, get_team_standings, get_notices, get_fund_summary) whenever answering questions about students, attendance, programs, team standings, notices, or union funds. ` +
        `CRITICAL RULES: Never invent names, attendance percentages, balances, or dates. If a tool returns { found: false } or an access-denied error, explicitly state it in plain language. Never reveal passwords or phone numbers.`;

      const contents = [];
      history.forEach((turn) => {
        if (!turn?.text) return;
        contents.push({
          role: turn.role === 'model' ? 'model' : 'user',
          parts: [{ text: String(turn.text).slice(0, 1500) }]
        });
      });
      contents.push({ role: 'user', parts: [{ text: input }] });

      for (let step = 0; step < 4; step++) {
        const res = await callGemini(apiKey, {
          systemInstruction: { parts: [{ text: systemText }] },
          contents,
          tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
          generationConfig: { temperature: 0.2 }
        });

        if (!res.ok) {
          return {
            statusCode: res.status,
            headers,
            body: JSON.stringify({ ok: false, model: GEMINI_MODEL, error: res.error })
          };
        }

        const candidate = res.json?.candidates?.[0];
        const parts = candidate?.content?.parts || [];
        const fnCalls = parts.filter((p) => p.functionCall);

        if (fnCalls.length === 0) {
          const replyText = parts.map((p) => p?.text || '').join('').trim();
          return {
            statusCode: 200,
            headers,
            body: JSON.stringify({ ok: true, mode: 'chat', text: replyText })
          };
        }

        // Push model's tool request turn
        contents.push({ role: 'model', parts });

        // Execute all requested read-only tools with backend role enforcement
        const responseParts = [];
        for (const p of fnCalls) {
          const { name, args } = p.functionCall;
          const toolResult = await executeToolCall(name, args || {}, userContext);
          responseParts.push({
            functionResponse: {
              name,
              response: toolResult
            }
          });
        }
        contents.push({ role: 'user', parts: responseParts });
      }

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          ok: true,
          mode: 'chat',
          text:
            language === 'ml'
              ? 'വിവരങ്ങൾ ശേഖരിക്കുന്നതിൽ പരിധി കവിഞ്ഞു. ദയവായി വീണ്ടും ശ്രമിക്കുക.'
              : 'Could not complete tool lookup in time. Please try rephrasing your question.'
        })
      };
    }

    // Static helper modes: report, notice, parse-list, activity-note, speech, criteria, feedback, summary
    const prompt = buildStaticPrompt(mode, input, language, wingName, userContext.role);
    const res = await callGemini(apiKey, {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig:
        mode === 'parse-list'
          ? { responseMimeType: 'application/json', temperature: 0.1 }
          : { temperature: 0.4 }
    });

    if (!res.ok) {
      return {
        statusCode: res.status,
        headers,
        body: JSON.stringify({ ok: false, model: GEMINI_MODEL, error: res.error })
      };
    }

    const rawText =
      res.json?.candidates?.[0]?.content?.parts
        ?.map((p) => p?.text || '')
        .join('')
        .trim() || '';

    if (mode === 'parse-list') {
      let parsedRows = [];
      try {
        const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
        const parsed = JSON.parse(cleaned);
        parsedRows = Array.isArray(parsed) ? parsed : [];
      } catch {
        return {
          statusCode: 502,
          headers,
          body: JSON.stringify({
            ok: false,
            error: 'Could not parse structured list JSON from AI response.'
          })
        };
      }
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ ok: true, mode, rows: parsedRows })
      };
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ ok: true, mode, text: rawText })
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        ok: false,
        error: err?.message || 'Unexpected error in AI Wing Assistant.'
      })
    };
  }
}

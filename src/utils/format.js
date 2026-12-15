/**
 * Shared formatting helpers for names, uniform sentence-case UI labels, and greetings.
 *
 * CASING RULE (Sentence case):
 * - Headings, tabs, tiles, buttons, labels, table headers, placeholders, badges, and messages
 *   use sentence case: only the first word starts with a capital letter; the rest is lowercase.
 * - Exceptions that keep capitals: proper nouns/names (people, wing names, summit names,
 *   house teams like Team A, Thamheediyya, Aliya, Skill Summit 11), abbreviations (CIC, ID,
 *   OPS, PDF, UI, QR, MUSF), and standalone "I".
 * - Stored lowercase wing/member names (e.g. "literary", "langauge", "bog") display with
 *   the first letter capitalised via display helpers without mutating saved data.
 */

const PRESERVED_UPPER = new Set([
  'CIC',
  'ID',
  'OPS',
  'PDF',
  'UI',
  'QR',
  'PWA',
  'MUSF',
  'A',
  'B',
  'C'
]);

const PROPER_CASE_WORDS = new Map([
  ['thamheediyya', 'Thamheediyya'],
  ['aliya', 'Aliya'],
  ['wafy', 'Wafy'],
  ['summit', 'Summit'],
  ['team', 'Team'],
  ['malayalam', 'Malayalam'],
  ['english', 'English'],
  ['arabic', 'Arabic'],
  ['urdu', 'Urdu']
]);

export const getTimeGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning,';
  if (hour < 17) return 'Good afternoon,';
  return 'Good evening,';
};

export const toTitleCase = (str) => {
  if (!str) return '';
  return String(str)
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
};

/**
 * Formats UI strings into uniform sentence case while preserving abbreviations and known proper nouns.
 */
export const toSentenceCase = (str) => {
  if (!str) return '';
  const tokens = String(str).trim().split(/\s+/).filter(Boolean);
  return tokens
    .map((token, idx) => {
      const cleanUpper = token.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
      if (cleanUpper && PRESERVED_UPPER.has(cleanUpper)) {
        return token.toUpperCase();
      }
      if (token === 'I') return 'I';
      const lower = token.toLowerCase();
      if (PROPER_CASE_WORDS.has(lower)) {
        return PROPER_CASE_WORDS.get(lower);
      }
      if (idx === 0) {
        return lower.charAt(0).toUpperCase() + lower.slice(1);
      }
      return lower;
    })
    .join(' ');
};

/**
 * Formats stored wing names for display without changing saved data or spellings:
 * - "FINE ARTS" -> "Fine arts"
 * - "literary" / "langauge" / "bog" -> "Literary" / "Langauge" / "Bog"
 * - Preserves intentional mixed proper nouns like "Skill Summit 11"
 */
export const formatWingDisplayName = (str) => {
  if (!str) return '';
  const raw = String(str).trim();
  if (!raw) return '';
  const isAllUpper = raw === raw.toUpperCase() && /[A-Z]/.test(raw);
  const isAllLower = raw === raw.toLowerCase() && /[a-z]/.test(raw);
  if (isAllUpper || isAllLower) {
    const lower = raw.toLowerCase();
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  }
  return raw.charAt(0).toUpperCase() + raw.slice(1);
};

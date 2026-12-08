export const THAMHEEDIYYA_ID = 'thamheediyya';
export const ALIYA_ID = 'aliya';

/**
 * Strictly maps default classes:
 * - Class 1 & Class 2 -> thamheediyya
 * - Class 3, Class 4 & Class 5 -> aliya
 */
export function getDefaultSectionForClass(classOrRef) {
  if (!classOrRef) return null;
  const id = typeof classOrRef === 'string' ? classOrRef : classOrRef.id;
  const name = typeof classOrRef === 'string' ? classOrRef : classOrRef.name;

  const normId = String(id || '').trim().toLowerCase();
  const normName = String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');

  if (normId === 'c1' || normId === 'c2' || normName === 'class 1' || normName === 'class 2') {
    return THAMHEEDIYYA_ID;
  }
  if (
    normId === 'c3' ||
    normId === 'c4' ||
    normId === 'c5' ||
    normName === 'class 3' ||
    normName === 'class 4' ||
    normName === 'class 5'
  ) {
    return ALIYA_ID;
  }
  return null;
}

/**
 * Resolves the effective sectionId for a class object, respecting explicit overrides
 * and falling back to the strict default Class-to-Section mapping.
 */
export function resolveClassSectionId(classObj, fallback = THAMHEEDIYYA_ID) {
  if (!classObj) return fallback;
  return classObj.sectionId || getDefaultSectionForClass(classObj) || fallback;
}

/**
 * Returns a clean display label for a sectionId.
 */
export function getSectionDisplayName(sectionId, sections = []) {
  if (!sectionId) return 'Thamheediyya';
  const found = (sections || []).find((s) => s.id === sectionId);
  if (found?.name) {
    if (found.id === THAMHEEDIYYA_ID) return 'Thamheediyya';
    if (found.id === ALIYA_ID) return 'Aliya';
    return found.name;
  }
  if (sectionId === ALIYA_ID) return 'Aliya';
  if (sectionId === THAMHEEDIYYA_ID) return 'Thamheediyya';
  return sectionId;
}

/**
 * Normalizes section/division strings (e.g. "Aliya (Degree)" -> "aliya", "Thamheediyya" -> "thamheediyya").
 */
export function normalizeSectionId(val) {
  const s = String(val || '').trim().toLowerCase();
  if (!s) return '';
  if (s === 'both' || s === 'all') return 'both';
  if (s.includes('aliya')) return ALIYA_ID;
  if (s.includes('thamheediyya')) return THAMHEEDIYYA_ID;
  return s;
}

/**
 * Resolves a student's effective section from live Firestore class mapping first,
 * then student.sectionId, then default Class 1-2 / 3-5 rules.
 */
export function getEffectiveStudentSectionId(student, classesMap = {}) {
  if (!student) return THAMHEEDIYYA_ID;
  const cls = classesMap?.[student.classId];
  const fromClass = cls?.sectionId ? normalizeSectionId(cls.sectionId) : '';
  if (fromClass) return fromClass;
  const fromDefault = getDefaultSectionForClass(cls || student.className || student.classId);
  if (fromDefault) return fromDefault;
  const fromStudent = student.sectionId ? normalizeSectionId(student.sectionId) : '';
  return fromStudent || THAMHEEDIYYA_ID;
}

/**
 * Checks whether a student belongs to the target program section ("both" matches all).
 */
export function doesStudentMatchProgramSection(student, programSectionId, classesMap = {}) {
  const targetSec = normalizeSectionId(programSectionId);
  if (!targetSec || targetSec === 'both') return true;
  return getEffectiveStudentSectionId(student, classesMap) === targetSec;
}

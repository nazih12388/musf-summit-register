import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  Printer,
  Calendar,
  Filter,
  FileText,
  X,
  Users,
  Layers,
  Edit3,
  Eye,
  RotateCcw,
  Plus,
  Trash2,
  Globe,
  ChevronLeft,
  ChevronRight,
  Download,
  Lock
} from 'lucide-react';
import {
  printHtmlDocument,
  downloadHtmlFile,
  downloadWordDocument
} from '../../utils/printHelper';
import { MusfEmblemSvg } from '../common/MusfEmblemSvg';

// Standard 12 Academic Months across 2026-2027 Academic Year (preserved for compatibility)
export const ACADEMIC_MONTHS = [
  { value: 'all', labelEn: 'All Months (Full Academic Year 2026-27)', labelMl: 'മുഴുവൻ മാസങ്ങളും (2026-27 സമഗ്ര റിപ്പോർട്ട്)' },
  { value: '2026-06', labelEn: 'June 2026', labelMl: '2026 ജൂൺ' },
  { value: '2026-07', labelEn: 'July 2026', labelMl: '2026 ജൂലൈ' },
  { value: '2026-08', labelEn: 'August 2026', labelMl: '2026 ഓഗസ്റ്റ്' },
  { value: '2026-09', labelEn: 'September 2026', labelMl: '2026 സെപ്റ്റംബർ' },
  { value: '2026-10', labelEn: 'October 2026', labelMl: '2026 ഒക്ടോബർ' },
  { value: '2026-11', labelEn: 'November 2026', labelMl: '2026 നവംബർ' },
  { value: '2026-12', labelEn: 'December 2026', labelMl: '2026 ഡിസംബർ' },
  { value: '2027-01', labelEn: 'January 2027', labelMl: '2027 ജനുവരി' },
  { value: '2027-02', labelEn: 'February 2027', labelMl: '2027 ഫെബ്രുവരി' },
  { value: '2027-03', labelEn: 'March 2027', labelMl: '2027 മാർച്ച്' },
  { value: '2027-04', labelEn: 'April 2027', labelMl: '2027 ഏപ്രിൽ' },
  { value: '2027-05', labelEn: 'May 2027', labelMl: '2027 മെയ്' }
];

// Predefined 12 Wings & Committees modeled from MUSF Half Year Report
export const DEFAULT_HALF_YEAR_SECTIONS = [
  {
    id: 'fine_arts',
    wingNameEn: 'Fine Arts Wing',
    wingNameMl: 'ഫൈൻ ആർട്സ് വിംഗ് (Fine Arts Wing)',
    defaultTextEn: "The Fine Arts Wing spearheads co-curricular talents through stage and off-stage artistic summits. Over the past term, master competitive events were scheduled and executed across House Teams (Team A, Team B, Team C), cultivating exceptional talents in classical calligraphy, Quranic recitation, public speaking, and theatrical arts with strict evaluation protocols.",
    defaultTextMl: "വിദ്യാർത്ഥികളുടെ സർഗ്ഗാത്മക പ്രതിഭകളെ പരിപോഷിപ്പിക്കുന്നതിനായി ഫൈൻ ആർട്സ് വിംഗിന്റെ കീഴിൽ ബൃഹത്തായ കലാ സാഹിത്യ സമ്മിറ്റുകൾ സംഘടിപ്പിച്ചു. വാർഷിക ആർട്സ് സമ്മിറ്റിലെ മത്സര ഇനങ്ങളിൽ ടീം എ, ടീം ബി, ടീം സി എന്നീ ഹൗസുകളിലെ വിദ്യാർത്ഥികൾ മാറ്റുരച്ചു. കാലിഗ്രഫി, ഖുർആൻ പാരായണം, മാപ്പിളപ്പാട്ട്, പ്രസംഗം തുടങ്ങിയ വിവിധ ഇനങ്ങളിൽ കർശനമായ ബ്ലൈൻഡ് ഇവാലുവേഷൻ മാനദണ്ഡങ്ങളോടെ മത്സരങ്ങൾ വിജയകരമായി പൂർത്തീകരിച്ചു."
  },
  {
    id: 'literary',
    wingNameEn: 'Literary & Publication Wing',
    wingNameMl: 'സാഹിത്യ വിഭാഗം (Literary Wing)',
    defaultTextEn: "The Literary Wing fostered rich multilingual intellectual discourse through campus manuscript magazines, academic debates, and literary circles in Arabic, English, Urdu, and Malayalam.",
    defaultTextMl: "വിദ്യാർത്ഥികളിൽ എഴുത്തുവാസനയും ചിന്താശേഷിയും വളർത്തുന്നതിനായി സാഹിത്യ വിംഗിന്റെ കീഴിൽ ഹാൻഡ്‌റിട്ടൻ മാഗസിൻ പ്രകാശനം, സംവാദങ്ങൾ, പ്രബന്ധ രചനകൾ എന്നിവ സംഘടിപ്പിച്ചു."
  },
  {
    id: 'sports',
    wingNameEn: 'Sports & Games Wing',
    wingNameMl: 'കായിക വിഭാഗം (Sports Wing)',
    defaultTextEn: "Promoting physical vigor and camaraderie, the Sports Wing staged competitive leagues, football championships, badminton meets, and physical wellness activities.",
    defaultTextMl: "വിദ്യാർത്ഥികളുടെ കായിക ക്ഷമതയും മാനസിക ഉന്മേഷവും ലക്ഷ്യമാക്കി സ്പോർട്സ് വിംഗ് വൈവിധ്യമാർന്ന ടൂർണമെന്റുകൾ സംഘടിപ്പിച്ചു."
  },
  {
    id: 'dawah',
    wingNameEn: 'Beacon of Guidance (Da‘wah & Moral Wing)',
    wingNameMl: 'ബീക്കൺ ഓഫ് ഗൈഡൻസ് (Beacon of Guidance / Da‘wah)',
    defaultTextEn: "Under Beacon of Guidance, spiritual enrichment circles, weekly moral halaqas, and community charity outreach programs were conducted.",
    defaultTextMl: "ധാർമ്മിക മൂല്യങ്ങളും ആത്മീയ സംസ്കരണവും ലക്ഷ്യമിട്ട് ബീക്കൺ ഓഫ് ഗൈഡൻസ് (ദഅ്‌വാ വിംഗ്) ആഴ്ചതോറുമുള്ള ഹൽഖകളും ജീവകാരുണ്യ പ്രവർത്തനങ്ങളും സംഘടിപ്പിച്ചു."
  },
  {
    id: 'research',
    wingNameEn: 'Academic & Research Wing',
    wingNameMl: 'ഗവേഷണ വിഭാഗം (Academic & Research Wing)',
    defaultTextEn: "Dedicated to intellectual inquiry and methodology, the Research Wing convened symposiums and student paper presentations.",
    defaultTextMl: "അക്കാദമിക ഗവേഷണ രീതിശാസ്ത്രങ്ങളെ പരിചയപ്പെടുത്തുന്നതിനായി ഗവേഷണ വിഭാഗം സിമ്പോസിയങ്ങളും സെമിനാറുകളും സംഘടിപ്പിച്ചു."
  },
  {
    id: 'media_it',
    wingNameEn: 'IT & PRD (Public Relations & Media)',
    wingNameMl: 'ഐ.ടി & പി.ആർ.ഡി (IT & Media Wing)',
    defaultTextEn: "The IT and Public Relations Department spearheaded digital broadcasting, official event poster design, and campus photography.",
    defaultTextMl: "യൂണിയന്റെ പ്രവർത്തനങ്ങൾ സമയബന്ധിതമായി കാമ്പസിനകത്തും പുറത്തും എത്തിക്കുന്നതിൽ ഐ.ടി & പി.ആർ.ഡി വകുപ്പ് മികവുറ്റ പ്രവർത്തനങ്ങൾ നടത്തി."
  },
  {
    id: 'library',
    wingNameEn: 'Library Committee',
    wingNameMl: 'ലൈബ്രറി കമ്മിറ്റി (Library Committee)',
    defaultTextEn: "The Library Committee oversaw cataloging, digital indexing, reading circles, and book review colloquiums.",
    defaultTextMl: "കോളേജ് ലൈബ്രറിയുടെ പ്രവർത്തനം കാര്യക്ഷമമായി മുന്നോട്ടുകൊണ്ടുപോകുന്നതിൽ ലൈബ്രറി കമ്മിറ്റി നിർണ്ണായക പങ്കുവഹിച്ചു."
  },
  {
    id: 'medical',
    wingNameEn: 'Medical Board',
    wingNameMl: 'മെഡിക്കൽ ബോർഡ് (Medical Board)',
    defaultTextEn: "The Medical Board ensured campus health and physical safety through first-aid provision and wellness awareness drives.",
    defaultTextMl: "വിദ്യാർത്ഥികളുടെയും കാമ്പസിന്റെയും ആരോഗ്യ സുരക്ഷ മുൻനിർത്തി മെഡിക്കൽ ബോർഡ് മികച്ച പ്രവർത്തനങ്ങൾ കാഴ്ചവെച്ചു."
  },
  {
    id: 'social',
    wingNameEn: 'Social Affairs & Welfare Wing',
    wingNameMl: 'സോഷ്യൽ അഫയേഴ്സ് വിംഗ് (Social Affairs Wing)',
    defaultTextEn: "The Social Affairs Wing supervised student community welfare, mess arrangements, and collective support mechanisms.",
    defaultTextMl: "വിദ്യാർത്ഥികളുടെ ക്ഷേമകാര്യങ്ങളിലും കാമ്പസ് ജീവിത സൗകര്യങ്ങൾ ഉറപ്പുവരുത്തുന്നതിലും സോഷ്യൽ അഫയേഴ്സ് വിംഗ് ശ്രദ്ധേയമായ ഇടപെടലുകൾ നടത്തി."
  },
  {
    id: 'language',
    wingNameEn: 'Language Wing (Arabic, English, Urdu)',
    wingNameMl: 'ലാംഗ്വേജ് വിംഗ് (Language Wing)',
    defaultTextEn: "The Language Wing conducted communicative fluency bootcamps, vocabulary enrichment sessions, and language parlors.",
    defaultTextMl: "അറബിക്, ഇംഗ്ലീഷ്, ഉറുദു ഭാഷകളിലെ പ്രാവീണ്യം വർദ്ധിപ്പിക്കുന്നതിനായി ലാംഗ്വേജ് വിംഗിന്റെ കീഴിൽ സ്പോക്കൺ ക്ലബ്ബുകളും ഭാഷാ ശിൽപ്പശാലകളും സംഘടിപ്പിച്ചു."
  },
  {
    id: 'bank',
    wingNameEn: 'Students Bank Committee',
    wingNameMl: 'സ്റ്റുഡന്റ്സ് ബാങ്ക് കമ്മിറ്റി (Bank Committee)',
    defaultTextEn: "The Students Bank Committee maintained disciplined interest-free micro-savings and transparent account books.",
    defaultTextMl: "വിദ്യാർത്ഥികളിൽ സമ്പാദ്യശീലം വളർത്തുന്നതിനും അത്യാവശ്യ ഘട്ടങ്ങളിൽ സാമ്പത്തിക പിന്തുണ നൽകുന്നതിനുമായി സ്റ്റുഡന്റ്സ് ബാങ്ക് കമ്മിറ്റി പ്രവർത്തിച്ചു."
  },
  {
    id: 'garden',
    wingNameEn: 'Garden & Environmental Committee',
    wingNameMl: 'ഗാർഡൻ കമ്മിറ്റി (Garden Committee)',
    defaultTextEn: "The Garden and Environmental Committee beautified the campus with landscaping, organic cultivation, and green drives.",
    defaultTextMl: "കാമ്പസിനെ ഹരിതാഭവും പ്രകൃതിരമണീയവുമായി നിലനിർത്താൻ ഗാർഡൻ കമ്മിറ്റി നിരന്തരമായി പ്രയത്നിച്ചു."
  }
];

const ACADEMIC_YEAR_MONTHS = ACADEMIC_MONTHS.filter((m) => m.value !== 'all');
const FULL_YEAR_START = '2026-06-01';
const FULL_YEAR_END = '2027-05-31';

const pad2 = (n) => String(n).padStart(2, '0');

function getDaysInMonth(year, month1To12) {
  return new Date(year, month1To12, 0).getDate();
}

function getMonthRange(ym) {
  const [yStr, mStr] = ym.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const last = getDaysInMonth(y, m);
  return {
    start: `${ym}-01`,
    end: `${ym}-${pad2(last)}`
  };
}

function getInitialClampedMonth() {
  const now = new Date();
  const ym = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
  if (ym < '2026-06') return '2026-06';
  if (ym > '2027-05') return '2027-05';
  return ym;
}

function formatDisplayDate(isoDate, isMl) {
  if (!isoDate) return '—';
  const parts = String(isoDate).split('-');
  if (parts.length !== 3) return isoDate;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString(isMl ? 'ml-IN' : 'en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

function normalizeItemDate(item) {
  const raw = item?.date || item?.startDate || '';
  if (raw && /^\d{4}-\d{2}-\d{2}/.test(String(raw))) {
    return String(raw).slice(0, 10);
  }
  if (item?.month && /^\d{4}-\d{2}$/.test(String(item.month))) {
    return `${item.month}-01`;
  }
  return '';
}

export const OfficialMalayalamReportModal = ({
  isOpen,
  onClose,
  defaultWingId = 'all',
  restrictToWingId = null,
  allowedWingIds = null
}) => {
  const {
    wings = [],
    wingPrograms = [],
    programs = [],
    summits = [],
    sections: academicSections = [],
    unionOfficials = [],
    students = [],
    settings = {}
  } = useApp();

  const { currentUser } = useAuth();
  const { lang: globalLang } = useLanguage();

  // Resolve allowed wings for the active user (multi-wing aware)
  const userWingIds = useMemo(() => {
    if (Array.isArray(allowedWingIds) && allowedWingIds.length > 0) return allowedWingIds;
    if (Array.isArray(currentUser?.assignedWingIds) && currentUser.assignedWingIds.length > 0) {
      return currentUser.assignedWingIds;
    }
    if (currentUser?.assignedWingId && currentUser.assignedWingId !== 'all') {
      return [currentUser.assignedWingId];
    }
    const matched = (wings || []).find(
      (w) =>
        w.code?.toLowerCase() === currentUser?.username?.toLowerCase() ||
        w.name?.toLowerCase().includes(currentUser?.username?.replace('convener_', '') || '__none__')
    );
    return matched ? [matched.id] : [];
  }, [allowedWingIds, currentUser, wings]);

  const isConvener = currentUser?.role === 'convener';
  const effectiveRestrictWingId =
    restrictToWingId || (isConvener && userWingIds.length <= 1 ? (userWingIds[0] || 'fine_arts') : null);

  const selectableWings = useMemo(() => {
    if (effectiveRestrictWingId) {
      return (wings || []).filter((w) => w.id === effectiveRestrictWingId);
    }
    if (isConvener && userWingIds.length > 0) {
      return (wings || []).filter((w) => userWingIds.includes(w.id));
    }
    return wings || [];
  }, [wings, effectiveRestrictWingId, isConvener, userWingIds]);

  const currentYear = new Date().getFullYear().toString();
  const academicYearLabel = settings.academicYear || '2026-27';

  // 1. Date Range Calendar State (June 2026 to May 2027)
  const [startDate, setStartDate] = useState(FULL_YEAR_START);
  const [endDate, setEndDate] = useState(FULL_YEAR_END);
  const [pickingStep, setPickingStep] = useState('start'); // 'start' | 'end'
  const [calendarMonth, setCalendarMonth] = useState(() => getInitialClampedMonth());

  // 2. Wing Scope State (locked for logged-in wing convener)
  const [selectedWings, setSelectedWings] = useState(() => {
    if (effectiveRestrictWingId) return [effectiveRestrictWingId];
    if (defaultWingId && defaultWingId !== 'all') return [defaultWingId];
    if (isConvener && userWingIds.length === 1) return [userWingIds[0]];
    return ['all'];
  });

  // 3. Academic Sections Filter: ['all'] or [sectionId, ...]
  const [selectedAcademicSections, setSelectedAcademicSections] = useState(['all']);

  // Expandable filters panel
  const [showFiltersPanel, setShowFiltersPanel] = useState(true);

  // 4. Report Language: 'ml' or 'en'
  const [reportLang, setReportLang] = useState(globalLang || 'ml');

  // 5. View Mode: 'preview' or 'edit'
  const [viewMode, setViewMode] = useState('preview');

  // 6. Custom user edits state
  const [customEdits, setCustomEdits] = useState(null);

  const handleDateTap = (isoDate) => {
    setCustomEdits(null);
    if (pickingStep === 'start') {
      setStartDate(isoDate);
      setEndDate(isoDate);
      setPickingStep('end');
    } else {
      if (isoDate < startDate) {
        setEndDate(startDate);
        setStartDate(isoDate);
      } else {
        setEndDate(isoDate);
      }
      setPickingStep('start');
    }
  };

  const handleShortcutThisMonth = () => {
    setCustomEdits(null);
    const targetYm = getInitialClampedMonth();
    const { start, end } = getMonthRange(targetYm);
    setCalendarMonth(targetYm);
    setStartDate(start);
    setEndDate(end);
    setPickingStep('start');
  };

  const handleShortcutFullYear = () => {
    setCustomEdits(null);
    setStartDate(FULL_YEAR_START);
    setEndDate(FULL_YEAR_END);
    setPickingStep('start');
  };

  const calendarMonthIndex = ACADEMIC_YEAR_MONTHS.findIndex((m) => m.value === calendarMonth);
  const handlePrevCalendarMonth = () => {
    if (calendarMonthIndex > 0) {
      setCalendarMonth(ACADEMIC_YEAR_MONTHS[calendarMonthIndex - 1].value);
    }
  };
  const handleNextCalendarMonth = () => {
    if (calendarMonthIndex >= 0 && calendarMonthIndex < ACADEMIC_YEAR_MONTHS.length - 1) {
      setCalendarMonth(ACADEMIC_YEAR_MONTHS[calendarMonthIndex + 1].value);
    }
  };

  const toggleWing = (wId) => {
    if (effectiveRestrictWingId) return;
    setCustomEdits(null);
    if (wId === 'all') {
      setSelectedWings(['all']);
      return;
    }
    setSelectedWings((prev) => {
      const clean = prev.filter((x) => x !== 'all');
      const next = clean.includes(wId) ? clean.filter((x) => x !== wId) : [...clean, wId];
      if (next.length === 0) {
        return !isConvener ? ['all'] : [selectableWings[0]?.id || wId];
      }
      return next;
    });
  };

  const toggleAcademicSection = (secId) => {
    setCustomEdits(null);
    if (secId === 'all') {
      setSelectedAcademicSections(['all']);
      return;
    }
    setSelectedAcademicSections((prev) => {
      const clean = prev.filter((x) => x !== 'all');
      const next = clean.includes(secId) ? clean.filter((x) => x !== secId) : [...clean, secId];
      return next.length === 0 ? ['all'] : next;
    });
  };

  const [prevModalOpen, setPrevModalOpen] = useState(false);
  if (isOpen !== prevModalOpen) {
    setPrevModalOpen(isOpen);
    if (isOpen) {
      setReportLang(globalLang || 'ml');
      if (effectiveRestrictWingId) {
        setSelectedWings([effectiveRestrictWingId]);
      } else if (defaultWingId && defaultWingId !== 'all') {
        setSelectedWings([defaultWingId]);
      } else if (!isConvener) {
        setSelectedWings(['all']);
      } else if (selectableWings.length > 0) {
        setSelectedWings(selectableWings.map((w) => w.id));
      }
    }
  }

  // Key officials (case-insensitive & positionId/roles aware — never use hardcoded demo names)
  const chairman = useMemo(() => {
    return (
      (unionOfficials || []).find((o) => {
        const des = String(o?.designation || '').toLowerCase();
        const pos = String(o?.positionId || '').toLowerCase();
        const roleStr = String(o?.role || '').toLowerCase();
        const rolesArr = Array.isArray(o?.roles) ? o.roles.map((r) => String(r).toLowerCase()) : [];
        return (
          pos === 'chairman' ||
          roleStr === 'chairman' ||
          rolesArr.includes('chairman') ||
          (des.includes('chairman') && !des.includes('vice'))
        );
      }) || null
    );
  }, [unionOfficials]);

  const genSecretary = useMemo(() => {
    return (
      (unionOfficials || []).find((o) => {
        const des = String(o?.designation || '').toLowerCase();
        const pos = String(o?.positionId || '').toLowerCase();
        const roleStr = String(o?.role || '').toLowerCase();
        const rolesArr = Array.isArray(o?.roles) ? o.roles.map((r) => String(r).toLowerCase()) : [];
        return (
          pos === 'general_secretary' ||
          pos === 'gensec' ||
          roleStr === 'gensec' ||
          roleStr === 'general_secretary' ||
          rolesArr.includes('general_secretary') ||
          rolesArr.includes('gensec') ||
          des.includes('general secretary') ||
          des.includes('gen. secretary') ||
          des.includes('gen secretary') ||
          (des.includes('secretary') && !des.includes('joint'))
        );
      }) || null
    );
  }, [unionOfficials]);

  const unionDirector = useMemo(() => {
    return (
      (unionOfficials || []).find((o) => {
        const des = String(o?.designation || '').toLowerCase();
        const roleStr = String(o?.role || '').toLowerCase();
        const rolesArr = Array.isArray(o?.roles) ? o.roles.map((r) => String(r).toLowerCase()) : [];
        return roleStr === 'director' || rolesArr.includes('director') || des.includes('director');
      }) || null
    );
  }, [unionOfficials]);

  const activeWingIdsList = useMemo(() => {
    if (effectiveRestrictWingId) return [effectiveRestrictWingId];
    if (selectedWings.includes('all')) {
      return isConvener && selectableWings.length > 0
        ? selectableWings.map((w) => w.id)
        : null;
    }
    return selectedWings;
  }, [effectiveRestrictWingId, selectedWings, isConvener, selectableWings]);

  const isSingleWingReport = Array.isArray(activeWingIdsList) && activeWingIdsList.length === 1;
  const singleWingId = isSingleWingReport ? activeWingIdsList[0] : null;
  const scopedWing = useMemo(() => {
    return singleWingId ? (wings || []).find((w) => w.id === singleWingId) || null : null;
  }, [singleWingId, wings]);

  const scopedConvener = useMemo(() => {
    if (!singleWingId) return null;
    return (
      (unionOfficials || []).find(
        (o) =>
          o.assignedWingId === singleWingId ||
          (Array.isArray(o.assignedWingIds) && o.assignedWingIds.includes(singleWingId))
      ) ||
      (currentUser?.role === 'convener' && userWingIds.includes(singleWingId) ? currentUser : null) ||
      null
    );
  }, [singleWingId, unionOfficials, currentUser, userWingIds]);

  const sectionOptions = useMemo(() => {
    if (Array.isArray(academicSections) && academicSections.length > 0) {
      return academicSections.map((s) => {
        const lower = String(s.name || s.id || '').toLowerCase();
        if (lower.includes('thamheed') || lower.includes('tamheed')) {
          return { id: s.id, label: 'Thamheediyya (Preparatory)' };
        }
        if (lower.includes('aliya')) {
          return { id: s.id, label: 'Aliya (Degree)' };
        }
        return { id: s.id, label: s.name };
      });
    }
    return [
      { id: 'thamheediyya', label: 'Thamheediyya (Preparatory)' },
      { id: 'aliya', label: 'Aliya (Degree)' }
    ];
  }, [academicSections]);

  // Build live report structure strictly from actual entered programs within selected date range & sections
  const autoGeneratedData = useMemo(() => {
    const isMl = reportLang === 'ml';
    const isFullYear = startDate === FULL_YEAR_START && endDate === FULL_YEAR_END;
    const isAllSections = selectedAcademicSections.includes('all');
    const sectionFilterSet = isAllSections ? null : new Set(selectedAcademicSections);

    const studentById = new Map((students || []).map((s) => [s.id, s]));
    const studentByCic = new Map(
      (students || []).filter((s) => s.cicNo).map((s) => [String(s.cicNo), s])
    );

    const doesStudentMatchSection = (entryOrWinner) => {
      if (!sectionFilterSet) return true;
      const st =
        (entryOrWinner?.studentId && studentById.get(entryOrWinner.studentId)) ||
        (entryOrWinner?.id && studentById.get(entryOrWinner.id)) ||
        (entryOrWinner?.cicNo && studentByCic.get(String(entryOrWinner.cicNo)));
      if (st?.sectionId) return sectionFilterSet.has(st.sectionId);
      if (entryOrWinner?.sectionId) return sectionFilterSet.has(entryOrWinner.sectionId);
      return false;
    };

    const matchesDateRange = (item) => {
      const d = normalizeItemDate(item);
      if (!d) return isFullYear;
      return d >= startDate && d <= endDate;
    };

    const matchesAcademicSection = (prog) => {
      if (!sectionFilterSet) return true;
      if (Array.isArray(prog.allowedSections) && prog.allowedSections.length > 0) {
        return prog.allowedSections.some((secId) => sectionFilterSet.has(secId));
      }
      if (prog.sectionId) {
        return sectionFilterSet.has(prog.sectionId);
      }
      const regs = Array.isArray(prog.registeredStudents) ? prog.registeredStudents : [];
      if (regs.length === 0) return true;
      const hasMatchingParticipant = regs.some(doesStudentMatchSection);
      const winners = prog.winners || {};
      const winList = [
        winners.firstPlace,
        winners.secondPlace,
        winners.thirdPlace,
        ...(winners.firstPlaces || []),
        ...(winners.secondPlaces || []),
        ...(winners.thirdPlaces || [])
      ].filter(Boolean);
      const hasMatchingWinner = winList.some(doesStudentMatchSection);
      return hasMatchingParticipant || hasMatchingWinner;
    };

    const dateDescriptor = isFullYear
      ? (isMl ? `അക്കാദമിക വർഷം ${academicYearLabel}` : `Academic Year ${academicYearLabel}`)
      : startDate === endDate
        ? formatDisplayDate(startDate, isMl)
        : `${formatDisplayDate(startDate, isMl)} — ${formatDisplayDate(endDate, isMl)}`;

    const sectionFilterNames = sectionOptions
      .filter((s) => sectionFilterSet && sectionFilterSet.has(s.id))
      .map((s) => s.label);
    const sectionFilterLabel =
      sectionFilterNames.length > 0
        ? `${isMl ? 'സെക്ഷൻ ഫിൽട്ടർ' : 'Sections'}: ${sectionFilterNames.join(', ')}`
        : '';

    const filteredWingPrograms = (wingPrograms || []).filter(
      (p) => matchesDateRange(p) && matchesAcademicSection(p)
    );
    const summitsInRange = (summits || []).filter(matchesDateRange);
    const summitIdsInRange = new Set(summitsInRange.map((s) => s.id));
    const filteredSummitPrograms = (programs || []).filter((p) => {
      if (!matchesAcademicSection(p)) return false;
      if (normalizeItemDate(p)) return matchesDateRange(p);
      if (p.summitId && summitIdsInRange.has(p.summitId)) return true;
      return isFullYear;
    });

    const formatWingEventsNarrative = (wingObj, wingProgs, fallbackMl = '', fallbackEn = '') => {
      const isFineArts = wingObj.id === 'fine_arts';
      const thisSummitProgs = isFineArts ? filteredSummitPrograms : [];
      const competitions = wingProgs.filter((p) => p.type === 'competition');
      const activities = wingProgs.filter((p) => p.type === 'activity' || p.type === 'program');
      const meetings = wingProgs.filter((p) => p.type === 'meeting');

      if (wingProgs.length === 0 && thisSummitProgs.length === 0) {
        return null;
      }

      const formatWinnersStr = (w) => {
        if (!w) return '';
        const listFor = (arr, single, label) => {
          const items = (Array.isArray(arr) && arr.length > 0 ? arr : single ? [single] : [])
            .filter(doesStudentMatchSection);
          return items.length > 0 ? `${label}: ${items.map((x) => x.name).join(', ')}` : '';
        };
        const parts = [
          listFor(w.firstPlaces, w.firstPlace, isMl ? 'ഒന്നാം സ്ഥാനം' : '1st'),
          listFor(w.secondPlaces, w.secondPlace, isMl ? 'രണ്ടാം സ്ഥാനം' : '2nd'),
          listFor(w.thirdPlaces, w.thirdPlace, isMl ? 'മൂന്നാം സ്ഥാനം' : '3rd')
        ].filter(Boolean);
        return parts.join(', ');
      };

      if (isMl) {
        let text = fallbackMl ? `${fallbackMl} ` : `${wingObj.name}-ന്റെ ആഭിമുഖ്യത്തിൽ ${dateDescriptor} കാലയളവിൽ മികച്ച പരിപാടികൾ സംഘടിപ്പിച്ചു. `;
        if (activities.length > 0) {
          text += `നടന്ന പരിപാടികൾ: ${activities.map((a) => `"${a.title}" (${a.venue || 'കാമ്പസ്'}, ${a.date || ''})`).join(', ')}. `;
        }
        if (competitions.length > 0) {
          const compList = competitions
            .map((c) => {
              const winStr = formatWinnersStr(c.winners);
              return `"${c.title}" (${c.date || ''})${winStr ? ` [${winStr}]` : ''}`;
            })
            .join('; ');
          text += `നടന്ന മത്സരങ്ങളും വിജയികളും: ${compList}. `;
        }
        if (thisSummitProgs.length > 0) {
          text += `ആർട്സ് സമ്മിറ്റിലെ ${thisSummitProgs.length} മത്സര ഇനങ്ങളിൽ വിദ്യാർത്ഥികൾ പങ്കെടുത്തു. `;
        }
        if (meetings.length > 0) {
          text += `${meetings.length} വിംഗ് യോഗങ്ങൾ ചേർന്നു.`;
        }
        return text.trim();
      }

      let text = fallbackEn
        ? `${fallbackEn} `
        : `The ${wingObj.name} coordinated key initiatives during ${dateDescriptor}. `;
      if (activities.length > 0) {
        text += `Workshops & events conducted: ${activities.map((a) => `"${a.title}" (${a.venue || 'Campus'}, ${a.date || ''})`).join(', ')}. `;
      }
      if (competitions.length > 0) {
        const compList = competitions
          .map((c) => {
            const winStr = formatWinnersStr(c.winners);
            return `"${c.title}" (${c.date || ''})${winStr ? ` — ${winStr}` : ''}`;
          })
          .join('; ');
        text += `Competitions & results: ${compList}. `;
      }
      if (thisSummitProgs.length > 0) {
        text += `${thisSummitProgs.length} Fine Arts Summit events recorded active house participation. `;
      }
      if (meetings.length > 0) {
        text += `${meetings.length} committee review meeting(s) held.`;
      }
      return text.trim();
    };

    let defaultTitle = '';
    if (isSingleWingReport && scopedWing) {
      defaultTitle = isMl
        ? `${scopedWing.name} — പ്രവർത്തന റിപ്പോർട്ട് (${dateDescriptor})`
        : `${scopedWing.name} — Activities Report (${dateDescriptor})`;
    } else if (Array.isArray(activeWingIdsList) && activeWingIdsList.length > 1) {
      const selectedNames = activeWingIdsList
        .map((id) => wings.find((w) => w.id === id)?.shortName || id)
        .join(', ');
      defaultTitle = isMl
        ? `വിംഗ് പ്രവർത്തന റിപ്പോർട്ട് (${selectedNames}) — ${dateDescriptor}`
        : `Selected Wings Activities Report (${selectedNames}) — ${dateDescriptor}`;
    } else {
      defaultTitle = isFullYear
        ? isMl
          ? `അർദ്ധവാർഷിക സമഗ്ര പ്രവർത്തന റിപ്പോർട്ട് ${academicYearLabel}`
          : `Comprehensive Union Activities Report ${academicYearLabel}`
        : isMl
          ? `പ്രവർത്തന റിപ്പോർട്ട് — ${dateDescriptor}`
          : `Activities Report — ${dateDescriptor}`;
    }

    const defaultOpeningSummary = isSingleWingReport && scopedWing
      ? isMl
        ? `മജ്‌ലിസ് ഉമരിയ്യ സ്റ്റുഡന്റ്സ് ഫെഡറേഷൻ (MUSF) ${scopedWing.name}-ന്റെ ആഭിമുഖ്യത്തിൽ ${dateDescriptor} കാലയളവിൽ സംഘടിപ്പിച്ച പരിപാടികളുടെയും മത്സരങ്ങളുടെയും ഔദ്യോഗിക പ്രവർത്തന റിപ്പോർട്ട് താഴെ സമർപ്പിക്കുന്നു.`
        : `Presented herewith is the official activities report of ${scopedWing.name} under the Majlis Umariyya Students' Federation (MUSF) for ${dateDescriptor}${sectionFilterLabel ? ` (${sectionFilterLabel})` : ''}.`
      : isMl
        ? `മജ്‌ലിസ് ഉമരിയ്യ വാഫി കോളേജ് MUSF വിദ്യാർത്ഥി യൂണിയന്റെ കീഴിൽ ${dateDescriptor} കാലയളവിൽ നടന്ന പരിപാടികളുടെ ഔദ്യോഗിക പ്രവർത്തന റിപ്പോർട്ട് താഴെ സമർപ്പിക്കുന്നു.`
        : `Presented herewith is the Majlis Umariyya Students' Federation (MUSF) official activities report for ${dateDescriptor}${sectionFilterLabel ? ` (${sectionFilterLabel})` : ''}.`;

    const defaultConclusion = isMl
      ? `പ്രസ്തുത കാലയളവിൽ ആവിഷ്കരിച്ച പദ്ധതികൾ വിജയകരമായി പൂർത്തിയാക്കാൻ സഹകരിച്ച പ്രിൻസിപ്പൽ, സ്റ്റാഫ് അഡ്വൈസർമാർ, ഉസ്താദുമാർ, യൂണിയൻ ഭാരവാഹികൾ, വിദ്യാർത്ഥികൾ എന്നിവർക്ക് ഹൃദയംഗമമായ നന്ദി രേഖപ്പെടുത്തുന്നു.`
      : `We extend sincere gratitude to our Principal, Staff Advisors, faculty members, Union leaders, and students for their support throughout these initiatives.`;

    const reportSections = [];
    const defaultSecMap = new Map(DEFAULT_HALF_YEAR_SECTIONS.map((s) => [s.id, s]));

    if (Array.isArray(activeWingIdsList)) {
      activeWingIdsList.forEach((wId) => {
        const wObj = wings.find((w) => w.id === wId) || { id: wId, name: wId };
        const matchedTemplate =
          defaultSecMap.get(wId) ||
          (wId === 'academic' ? defaultSecMap.get('research') : null) ||
          (wId === 'media' ? defaultSecMap.get('media_it') : null);
        const wProgs = filteredWingPrograms.filter((p) => p.wingId === wId);
        const narrative = formatWingEventsNarrative(
          wObj,
          wProgs,
          activeWingIdsList.length === 1 ? '' : matchedTemplate?.defaultTextMl || '',
          activeWingIdsList.length === 1 ? '' : matchedTemplate?.defaultTextEn || ''
        );
        if (narrative) {
          reportSections.push({
            id: wId,
            order: reportSections.length + 1,
            title: isMl ? `${wObj.name} പ്രവർത്തനങ്ങൾ` : `${wObj.name} — Programs & Outcomes`,
            narrative
          });
        }
      });
    } else {
      DEFAULT_HALF_YEAR_SECTIONS.forEach((sec) => {
        const matchingPrograms = filteredWingPrograms.filter((p) => {
          if (sec.id === 'research') return p.wingId === 'academic' || p.wingId === 'research';
          if (sec.id === 'media_it') return p.wingId === 'media' || p.wingId === 'media_it';
          return p.wingId === sec.id;
        });
        const narrative = formatWingEventsNarrative(
          { id: sec.id, name: isMl ? sec.wingNameMl : sec.wingNameEn },
          matchingPrograms,
          isFullYear ? sec.defaultTextMl : '',
          isFullYear ? sec.defaultTextEn : ''
        );
        if (narrative) {
          reportSections.push({
            id: sec.id,
            order: reportSections.length + 1,
            title: isMl ? sec.wingNameMl : sec.wingNameEn,
            narrative
          });
        }
      });

      const defaultIds = new Set(DEFAULT_HALF_YEAR_SECTIONS.map((s) => s.id));
      (wings || []).forEach((customWing) => {
        const isKnown =
          defaultIds.has(customWing.id) ||
          (customWing.id === 'academic' && defaultIds.has('research')) ||
          (customWing.id === 'media' && defaultIds.has('media_it'));
        if (isKnown) return;
        const customProgs = filteredWingPrograms.filter((p) => p.wingId === customWing.id);
        const narrative = formatWingEventsNarrative(customWing, customProgs);
        if (narrative) {
          reportSections.push({
            id: customWing.id,
            order: reportSections.length + 1,
            title: customWing.name,
            narrative
          });
        }
      });
    }

    const hasProgramsInRange = reportSections.length > 0;
    const rangeTag = isFullYear ? 'ANN' : `${startDate.replace(/-/g, '')}_${endDate.replace(/-/g, '')}`;
    const scopeTag = isSingleWingReport
      ? scopedWing?.code || singleWingId || 'WING'
      : Array.isArray(activeWingIdsList)
        ? 'MULTI'
        : 'EXEC';
    const refNo = `MUSF/REP/${currentYear}/${scopeTag}-${rangeTag}`;
    const todayFormatted = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });

    return {
      institutionName: settings.collegeName || 'Majlis Umariyya Wafy College, Purang',
      federationName: "MAJLIS UMARIYYA STUDENTS' FEDERATION (MUSF)",
      academicYear: academicYearLabel,
      refNo,
      reportDate: todayFormatted,
      sectionFilterLabel,
      hasProgramsInRange,
      title: defaultTitle,
      showBasmala: true,
      openingSummary: defaultOpeningSummary,
      sections: reportSections,
      conclusion: defaultConclusion,
      gensecName: genSecretary?.name || (isMl ? 'ജനറൽ സെക്രട്ടറി' : 'General Secretary'),
      gensecTitle: isMl ? 'ജനറൽ സെക്രട്ടറി, MUSF' : 'General Secretary, MUSF',
      chairmanName: isSingleWingReport
        ? scopedConvener?.name || (isMl ? 'വിംഗ് കൺവീനർ' : 'Wing Convener')
        : chairman?.name || (isMl ? 'ചെയർമാൻ' : 'Chairman'),
      chairmanTitle: isSingleWingReport
        ? isMl
          ? `${scopedWing?.shortName || ''} വിംഗ് കൺവീനർ`
          : `${scopedWing?.shortName || ''} Wing Convener`
        : isMl
          ? 'ചെയർമാൻ, MUSF'
          : 'Chairman, MUSF',
      staffAdvisorName: unionDirector?.name || 'Jabir Hudawi',
      staffAdvisorTitle: isMl ? 'യൂണിയൻ ഡയറക്ടർ, MUSF' : 'Union Director, MUSF'
    };
  }, [
    startDate,
    endDate,
    selectedAcademicSections,
    sectionOptions,
    activeWingIdsList,
    isSingleWingReport,
    singleWingId,
    reportLang,
    academicYearLabel,
    currentYear,
    settings,
    wingPrograms,
    programs,
    summits,
    wings,
    students,
    genSecretary,
    chairman,
    unionDirector,
    scopedWing,
    scopedConvener
  ]);

  const reportData = customEdits || autoGeneratedData;

  const handleEnterEditMode = () => {
    if (!customEdits) {
      setCustomEdits(JSON.parse(JSON.stringify(autoGeneratedData)));
    }
    setViewMode('edit');
  };

  const handleResetToAuto = () => {
    setCustomEdits(null);
  };

  const updateField = (field, value) => {
    setCustomEdits((prev) => ({
      ...(prev || autoGeneratedData),
      [field]: value
    }));
  };

  const handleUpdateSection = (index, field, value) => {
    const current = customEdits || autoGeneratedData;
    const updated = [...current.sections];
    updated[index] = { ...updated[index], [field]: value };
    setCustomEdits({ ...current, sections: updated });
  };

  const handleAddCustomSection = () => {
    const current = customEdits || autoGeneratedData;
    const isMl = reportLang === 'ml';
    const newSection = {
      id: `custom_sec_${Date.now()}`,
      order: current.sections.length + 1,
      title: isMl ? 'പുതിയ സബ് കമ്മിറ്റി / വിഭാഗം' : 'New Committee / Sub-Wing',
      narrative: isMl
        ? 'പ്രസ്തുത വിഭാഗത്തിന്റെ കീഴിൽ വിവിധ പരിപാടികളും കർമ്മപദ്ധതികളും വിദ്യാർത്ഥി പങ്കാളിത്തത്തോടെ വിജയകരമായി പൂർത്തീകരിച്ചു.'
        : 'Organized and executed relevant initiatives and meetings under this wing with enthusiastic student involvement.'
    };
    setCustomEdits({ ...current, sections: [...current.sections, newSection] });
  };

  const handleDeleteSection = (index) => {
    const current = customEdits || autoGeneratedData;
    const updated = current.sections.filter((_, idx) => idx !== index);
    setCustomEdits({ ...current, sections: updated });
  };

  const triggerPrintAction = () => {
    const printEl = document.getElementById('official-union-report-sheet');
    if (!printEl) {
      window.print();
      return;
    }
    printHtmlDocument({
      title: reportData.title || 'MUSF Official Report',
      contentHtml: printEl.innerHTML,
      orientation: 'portrait'
    });
  };

  const handlePrint = () => {
    if (viewMode === 'edit') {
      setViewMode('preview');
      setTimeout(() => triggerPrintAction(), 200);
      return;
    }
    triggerPrintAction();
  };

  const triggerHtmlDownload = () => {
    const printEl = document.getElementById('official-union-report-sheet');
    if (!printEl) return;
    const scopeSlug = Array.isArray(activeWingIdsList) ? activeWingIdsList.join('_') : 'all_wings';
    const filename = `MUSF_Report_${scopeSlug}_${startDate}_to_${endDate}`;
    downloadHtmlFile(filename, printEl.innerHTML, reportData.title || 'MUSF Report');
  };

  const handleDownloadReportHtml = () => {
    if (viewMode === 'edit') {
      setViewMode('preview');
      setTimeout(() => triggerHtmlDownload(), 200);
      return;
    }
    triggerHtmlDownload();
  };

  const handleDownloadWordDoc = () => {
    const scopeSlug = Array.isArray(activeWingIdsList) ? activeWingIdsList.join('_') : 'all_wings';
    const filename = `MUSF_Report_${scopeSlug}_${startDate}_to_${endDate}`;
    downloadWordDocument({
      filename,
      title: reportData.title || 'MUSF Official Report',
      reportData
    });
  };

  // Build calendar grid for active calendarMonth ('YYYY-MM')
  const calendarGrid = useMemo(() => {
    const [yStr, mStr] = calendarMonth.split('-');
    const year = Number(yStr);
    const month1To12 = Number(mStr);
    const firstWeekday = new Date(year, month1To12 - 1, 1).getDay(); // 0=Sun
    const daysCount = getDaysInMonth(year, month1To12);
    const cells = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push(null);
    }
    for (let day = 1; day <= daysCount; day++) {
      cells.push({
        day,
        iso: `${calendarMonth}-${pad2(day)}`
      });
    }
    return cells;
  }, [calendarMonth]);

  const activeCalendarMonthMeta = ACADEMIC_YEAR_MONTHS[calendarMonthIndex] || ACADEMIC_YEAR_MONTHS[0];

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const wingBadgeText = !Array.isArray(activeWingIdsList)
    ? 'ALL WINGS MASTER'
    : isSingleWingReport
      ? `${String(scopedWing?.shortName || scopedWing?.name || 'Wing').toUpperCase()} REPORT`
      : `${activeWingIdsList.length} WINGS REPORT`;

  const modalNode = (
    <div
      id="official-report-modal-root"
      className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 print:p-0 print:bg-white print:static print:inset-auto"
    >
      <div className="relative w-full max-w-4xl h-[100dvh] sm:h-[94vh] sm:max-h-[94vh] bg-[#F5F7FA] dark:bg-[#0B1522] sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col border-0 sm:border border-slate-200 dark:border-slate-800 print:border-none print:shadow-none print:rounded-none print:w-full print:max-w-none print:h-auto print:max-h-none">

        {/* ========================================================= */}
        {/* HEADER: Teal-blue gradient, rounded bottom, yellow line   */}
        {/* ========================================================= */}
        <div className="print:hidden shrink-0 bg-gradient-to-br from-[#0F2A4A] via-[#134B6E] to-[#0E7C86] text-white rounded-b-3xl border-b-4 border-amber-400 px-4 pt-4 pb-4 sm:px-6 sm:pt-5 sm:pb-5 shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400 text-[#0F2A4A] text-[10px] font-extrabold tracking-wider uppercase">
                <FileText className="w-3 h-3 shrink-0" />
                <span>{wingBadgeText}</span>
              </div>
              <h3 className="font-black text-base sm:text-xl leading-snug break-words">
                {reportLang === 'ml'
                  ? 'MUSF ഔദ്യോഗിക പ്രവർത്തന റിപ്പോർട്ട്'
                  : 'MUSF Official Activity Report'}
              </h3>
              <p className="text-xs text-teal-100 leading-relaxed">
                {reportLang === 'ml'
                  ? 'തീയതികളും വിഭാഗങ്ങളും തിരഞ്ഞെടുത്ത് Word / HTML / PDF റിപ്പോർട്ട് എടുക്കാം'
                  : 'Select date range & sections to preview or export Word, HTML & PDF'}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] rounded-2xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition active:scale-95 cursor-pointer shrink-0"
              aria-label="Close Report"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* TOP ACTIONS: 3 equal buttons */}
          <div className="mt-3.5 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setShowFiltersPanel((prev) => !prev)}
              className="min-h-[44px] px-2 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Filter className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="truncate">
                {showFiltersPanel
                  ? (reportLang === 'ml' ? 'ഫിൽറ്റർ മറയ്ക്കുക' : 'Hide filters')
                  : (reportLang === 'ml' ? 'ഫിൽറ്റർ കാണിക്കുക' : 'Show filters')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setReportLang((prev) => (prev === 'en' ? 'ml' : 'en'))}
              className="min-h-[44px] px-2 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              <span className="truncate">{reportLang === 'en' ? 'മലയാളം' : 'English'}</span>
            </button>

            {viewMode === 'preview' ? (
              <button
                type="button"
                onClick={handleEnterEditMode}
                className="min-h-[44px] px-2 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F2A4A] font-extrabold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{reportLang === 'ml' ? 'എഡിറ്റ്' : 'Edit'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setViewMode('preview')}
                className="min-h-[44px] px-2 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#0F2A4A] font-extrabold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{reportLang === 'ml' ? 'പ്രിവ്യൂ' : 'Preview'}</span>
              </button>
            )}
          </div>
        </div>

        {/* ========================================================= */}
        {/* MAIN SCROLLABLE AREA: Calendar + Filters + Paper Preview  */}
        {/* ========================================================= */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4 sm:px-6 sm:py-5 space-y-4 print:p-0 print:overflow-visible">
          {showFiltersPanel && (
            <div className="print:hidden bg-white dark:bg-[#0F1B2B] rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 sm:p-4 shadow-xs space-y-4">
              {/* Two Boxes showing Start Date & End Date */}
              <div className="grid grid-cols-2 gap-2.5">
                <div
                  className={`p-2.5 rounded-xl border transition ${
                    pickingStep === 'start'
                      ? 'border-[#0E7C86] bg-teal-50/70 dark:bg-teal-950/30'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50'
                  }`}
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {reportLang === 'ml' ? 'തുടങ്ങുന്ന തീയതി' : 'Start Date'}
                  </div>
                  <div className="text-xs sm:text-sm font-extrabold text-[#0F2A4A] dark:text-white mt-0.5 tabular-nums">
                    {formatDisplayDate(startDate, reportLang === 'ml')}
                  </div>
                </div>

                <div
                  className={`p-2.5 rounded-xl border transition ${
                    pickingStep === 'end'
                      ? 'border-[#0E7C86] bg-teal-50/70 dark:bg-teal-950/30'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50'
                  }`}
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {reportLang === 'ml' ? 'അവസാന തീയതി' : 'End Date'}
                  </div>
                  <div className="text-xs sm:text-sm font-extrabold text-[#0F2A4A] dark:text-white mt-0.5 tabular-nums">
                    {formatDisplayDate(endDate, reportLang === 'ml')}
                  </div>
                </div>
              </div>

              {/* Shortcut Buttons */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleShortcutThisMonth}
                  className="min-h-[44px] px-3 py-2 rounded-xl border border-[#0E7C86]/35 bg-teal-50/70 dark:bg-teal-950/30 text-[#0E7C86] dark:text-teal-300 text-xs font-bold hover:bg-teal-100/70 transition cursor-pointer"
                >
                  ഈ മാസം {reportLang === 'en' ? '(This Month)' : ''}
                </button>
                <button
                  type="button"
                  onClick={handleShortcutFullYear}
                  className="min-h-[44px] px-3 py-2 rounded-xl border border-amber-400/50 bg-amber-50/80 dark:bg-amber-950/30 text-[#0F2A4A] dark:text-amber-200 text-xs font-bold hover:bg-amber-100/80 transition cursor-pointer"
                >
                  മുഴുവൻ വർഷം {reportLang === 'en' ? '(Full Year)' : ''}
                </button>
              </div>

              {/* Monthly Calendar (June 2026 - May 2027) */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 sm:p-3 bg-slate-50/60 dark:bg-[#0B1320]">
                <div className="flex items-center justify-between gap-2 pb-2.5">
                  <button
                    type="button"
                    disabled={calendarMonthIndex <= 0}
                    onClick={handlePrevCalendarMonth}
                    className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 disabled:opacity-35 cursor-pointer"
                    aria-label="Previous Month"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <div className="text-center">
                    <div className="text-xs sm:text-sm font-extrabold text-[#0F2A4A] dark:text-white">
                      {reportLang === 'ml' ? activeCalendarMonthMeta.labelMl : activeCalendarMonthMeta.labelEn}
                    </div>
                    <div className="text-[10.5px] text-slate-500 dark:text-slate-400">
                      {pickingStep === 'start'
                        ? (reportLang === 'ml' ? 'ആദ്യ തീയതി തൊടുക' : 'Tap start date')
                        : (reportLang === 'ml' ? 'അവസാന തീയതി തൊടുക (അല്ലെങ്കിൽ ഒരേ ദിവസം)' : 'Tap end date (or same day)')}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={calendarMonthIndex >= ACADEMIC_YEAR_MONTHS.length - 1}
                    onClick={handleNextCalendarMonth}
                    className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 disabled:opacity-35 cursor-pointer"
                    aria-label="Next Month"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-7 text-center text-[10px] font-bold text-slate-400 pb-1">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                    <div key={d}>{d}</div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1">
                  {calendarGrid.map((cell, idx) => {
                    if (!cell) {
                      return <div key={`empty-${idx}`} className="min-h-[44px]" />;
                    }
                    const isStart = cell.iso === startDate;
                    const isEnd = cell.iso === endDate;
                    const isInBetween = cell.iso > startDate && cell.iso < endDate;

                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        onClick={() => handleDateTap(cell.iso)}
                        className={`min-h-[44px] rounded-xl text-xs font-semibold tabular-nums flex items-center justify-center transition cursor-pointer ${
                          isStart || isEnd
                            ? 'bg-[#0E7C86] text-white font-extrabold shadow-xs'
                            : isInBetween
                              ? 'bg-teal-100 dark:bg-teal-900/50 text-[#0F2A4A] dark:text-teal-100'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-800'
                        }`}
                      >
                        {cell.day}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sections Filter */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#0E7C86]" />
                  <span>{reportLang === 'ml' ? 'സെക്ഷനുകൾ (Sections)' : 'Academic Sections'}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => toggleAcademicSection('all')}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      selectedAcademicSections.includes('all')
                        ? 'bg-[#0E7C86] border-[#0E7C86] text-white'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    All Sections
                  </button>
                  {sectionOptions.map((sec) => {
                    const active =
                      !selectedAcademicSections.includes('all') &&
                      selectedAcademicSections.includes(sec.id);
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => toggleAcademicSection(sec.id)}
                        className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          active
                            ? 'bg-[#0E7C86] border-[#0E7C86] text-white'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {sec.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Wing Scope (Locked for logged-in wing convener) */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  {effectiveRestrictWingId ? (
                    <Lock className="w-3.5 h-3.5 text-amber-500" />
                  ) : (
                    <Layers className="w-3.5 h-3.5 text-[#0E7C86]" />
                  )}
                  <span>
                    {effectiveRestrictWingId
                      ? (reportLang === 'ml' ? 'വിംഗ് (ലോക്ക് ചെയ്തത്)' : 'Wing Scope (Locked)')
                      : (reportLang === 'ml' ? 'വിംഗുകൾ തിരഞ്ഞെടുക്കുക' : 'Wings in Report')}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!effectiveRestrictWingId && !isConvener && (
                    <button
                      type="button"
                      onClick={() => toggleWing('all')}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        selectedWings.includes('all')
                          ? 'bg-[#0F2A4A] border-[#0F2A4A] text-white'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      All Wings
                    </button>
                  )}
                  {selectableWings.map((w) => {
                    const active =
                      (!selectedWings.includes('all') && selectedWings.includes(w.id)) ||
                      effectiveRestrictWingId === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        disabled={Boolean(effectiveRestrictWingId)}
                        onClick={() => toggleWing(w.id)}
                        className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                          active
                            ? 'bg-[#0F2A4A] border-[#0F2A4A] text-white'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        } ${effectiveRestrictWingId ? 'cursor-default opacity-90' : 'cursor-pointer'}`}
                      >
                        {w.shortName || w.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* PRE-PRINT EDIT FORM */}
          {viewMode === 'edit' && (
            <div className="print:hidden space-y-4">
              <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Edit3 className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    <strong>{reportLang === 'ml' ? 'റിപ്പോർട്ട് എഡിറ്റർ:' : 'Report Editor:'}</strong>{' '}
                    {reportLang === 'ml' ? 'പ്രിന്റ് എടുക്കും മുൻപ് മാറ്റങ്ങൾ വരുത്താം.' : 'Edit heading, activities, or conclusion before exporting.'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {customEdits && (
                    <button
                      type="button"
                      onClick={handleResetToAuto}
                      className="min-h-[44px] px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-amber-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setViewMode('preview')}
                    className="min-h-[44px] px-3.5 py-1.5 bg-[#0E7C86] text-white rounded-xl font-bold text-xs cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>

              <div className="bg-white dark:bg-[#0F1B2B] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
                <label className="block text-[11px] font-bold text-slate-500 uppercase">
                  Report Heading
                </label>
                <input
                  type="text"
                  value={reportData.title || ''}
                  onChange={(e) => updateField('title', e.target.value)}
                  className="w-full min-h-[44px] p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white"
                />
                <label className="block text-[11px] font-bold text-slate-500 uppercase">
                  Introduction
                </label>
                <textarea
                  rows={3}
                  value={reportData.openingSummary || ''}
                  onChange={(e) => updateField('openingSummary', e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white leading-relaxed"
                />
              </div>

              <div className="bg-white dark:bg-[#0F1B2B] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                    Wing Activities ({reportData.sections.length})
                  </span>
                  <button
                    type="button"
                    onClick={handleAddCustomSection}
                    className="min-h-[44px] px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-[#0E7C86] dark:text-teal-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Section</span>
                  </button>
                </div>

                {reportData.sections.map((sec, idx) => (
                  <div key={sec.id || idx} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={sec.title}
                        onChange={(e) => handleUpdateSection(idx, 'title', e.target.value)}
                        className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => handleDeleteSection(idx)}
                        className="min-w-[44px] min-h-[44px] rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center cursor-pointer"
                        aria-label="Remove section"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      value={sec.narrative}
                      onChange={(e) => handleUpdateSection(idx, 'narrative', e.target.value)}
                      className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs leading-relaxed"
                    />
                  </div>
                ))}

                <label className="block text-[11px] font-bold text-slate-500 uppercase pt-1">
                  Conclusion
                </label>
                <textarea
                  rows={3}
                  value={reportData.conclusion || ''}
                  onChange={(e) => updateField('conclusion', e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white leading-relaxed"
                />
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* WHITE PAPER-STYLE REPORT PREVIEW (Serif Malayalam font)   */}
          {/* ========================================================= */}
          {viewMode === 'preview' && (
            <div
              id="official-union-report-sheet"
              style={{ fontFamily: "'Noto Serif Malayalam', 'Noto Sans Malayalam', Georgia, serif" }}
              className="bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-10 md:p-12 print:border-none print:shadow-none print:rounded-none print:p-0"
            >
              {/* Official MUSF Letterhead Header */}
              <div className="pb-2">
                <div className="flex items-center gap-3 sm:gap-5 justify-between">
                  <div className="shrink-0 flex items-center justify-center">
                    <MusfEmblemSvg className="w-16 h-16 sm:w-24 sm:h-24" color="#002B7F" />
                  </div>
                  <div className="flex-1 text-center space-y-1 min-w-0">
                    <div
                      className="text-sm sm:text-xl font-bold leading-tight"
                      style={{ color: '#002B7F', fontFamily: 'Traditional Arabic, Amiri, Scheherazade, serif', direction: 'rtl' }}
                    >
                      اتحاد الطلبة لمجلس العمرية
                    </div>
                    <div
                      className="text-xs sm:text-lg font-black uppercase leading-tight break-words"
                      style={{ color: '#002B7F' }}
                    >
                      MAJLIS UMARIYYA STUDENTS' FEDERATION
                    </div>
                    <div
                      className="text-xs sm:text-base font-black leading-relaxed break-words"
                      style={{ color: '#002B7F' }}
                    >
                      മജ്‌ലിസ് ഉമരിയ്യ സ്റ്റുഡന്റ്സ് ഫെഡറേഷൻ
                    </div>
                    <div className="text-[10px] sm:text-xs font-semibold text-slate-700 leading-relaxed">
                      മജ്‌ലിസ് നഗർ, പുറമണ്ണൂർ - വളാഞ്ചേരി, മലപ്പുറം ജില്ല - 676 552
                    </div>
                  </div>
                </div>
                <div className="w-full h-[2.5px] bg-[#002B7F] mt-3" />
              </div>

              {/* Ref & Date */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-600 font-sans border-b border-slate-200 pb-2">
                <div>
                  <strong>Ref: </strong>
                  <span className="font-mono">{reportData.refNo}</span>
                </div>
                <div>
                  <strong>Date: </strong>
                  <span>{reportData.reportDate}</span>
                </div>
              </div>

              {/* Heading */}
              <div className="mt-5 text-center space-y-1.5">
                <h2 className="text-base sm:text-xl font-bold text-slate-900 leading-relaxed break-words underline decoration-2 underline-offset-8">
                  {reportData.title}
                </h2>
                {reportData.sectionFilterLabel && (
                  <p className="text-xs font-semibold text-[#0E7C86] font-sans">
                    {reportData.sectionFilterLabel}
                  </p>
                )}
              </div>

              {/* Empty state when no programs match date range & sections */}
              {reportData.sections.length === 0 ? (
                <div className="my-10 p-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-center space-y-1.5">
                  <Calendar className="w-7 h-7 text-slate-400 mx-auto" />
                  <p className="text-sm sm:text-base font-bold text-slate-700 leading-relaxed">
                    ഈ തീയതികളിൽ പരിപാടികൾ ഇല്ല
                  </p>
                  {reportLang === 'en' && (
                    <p className="text-xs text-slate-500">
                      No programs found in the selected date range and sections.
                    </p>
                  )}
                </div>
              ) : (
                <>
                  {reportData.showBasmala !== false && (
                    <div className="my-5 text-center">
                      <span
                        className="text-base sm:text-lg tracking-widest text-slate-800 font-semibold block"
                        style={{ direction: 'rtl', fontFamily: 'Traditional Arabic, Amiri, Scheherazade, serif' }}
                      >
                        بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيم
                      </span>
                    </div>
                  )}

                  {reportData.openingSummary && (
                    <div className="my-4 text-xs sm:text-[13px] leading-relaxed text-slate-800 break-words">
                      <p className="indent-6 leading-relaxed">{reportData.openingSummary}</p>
                    </div>
                  )}

                  {/* Numbered Wing Activities */}
                  <div className="space-y-4 my-5">
                    <div className="border-t border-slate-200 pt-3">
                      <h3 className="font-bold text-xs sm:text-sm uppercase tracking-wider text-slate-900 text-center underline decoration-1 underline-offset-4">
                        {reportLang === 'ml' ? 'പ്രവർത്തന റിപ്പോർട്ട്' : 'Activity & Program Reports'}
                      </h3>
                    </div>

                    {reportData.sections.map((sec, idx) => (
                      <div key={sec.id || idx} className="space-y-1.5 break-inside-avoid">
                        <h4 className="font-bold text-xs sm:text-sm text-slate-900 flex items-start gap-2 leading-relaxed">
                          <span className="w-5 h-5 mt-0.5 rounded-full bg-[#002B7F] text-white font-mono text-[10px] flex items-center justify-center font-bold shrink-0">
                            {idx + 1}
                          </span>
                          <span className="break-words">{sec.title}</span>
                        </h4>
                        <p className="text-xs sm:text-[13px] leading-relaxed text-slate-800 pl-7 break-words">
                          {sec.narrative}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Conclusion */}
                  {reportData.conclusion && (
                    <div className="my-5 text-xs sm:text-[13px] leading-relaxed text-slate-800 border-t border-slate-200 pt-4 break-inside-avoid break-words">
                      <h3 className="font-bold text-xs sm:text-sm uppercase tracking-wider text-slate-900 mb-1.5">
                        {reportLang === 'ml' ? 'ഉപസംഹാരം' : 'Conclusion'}
                      </h3>
                      <p className="indent-6 leading-relaxed">{reportData.conclusion}</p>
                    </div>
                  )}
                </>
              )}

              {/* Signatures Block */}
              <div className="mt-10 pt-5 border-t border-slate-300 grid grid-cols-3 gap-3 text-center font-sans text-[11px] sm:text-xs break-inside-avoid">
                <div className="space-y-1">
                  <div className="h-7 flex items-end justify-center font-serif italic text-slate-400">Sd/-</div>
                  <div className="border-t border-slate-400 pt-1 font-bold text-slate-900 break-words">
                    {reportData.gensecName}
                  </div>
                  <div className="text-[10px] text-slate-600">{reportData.gensecTitle}</div>
                </div>
                <div className="space-y-1">
                  <div className="h-7 flex items-end justify-center font-serif italic text-slate-400">Sd/-</div>
                  <div className="border-t border-slate-400 pt-1 font-bold text-slate-900 break-words">
                    {reportData.chairmanName}
                  </div>
                  <div className="text-[10px] text-slate-600">{reportData.chairmanTitle}</div>
                </div>
                <div className="space-y-1">
                  <div className="h-7 flex items-end justify-center font-serif italic text-slate-400">Sd/-</div>
                  <div className="border-t border-slate-400 pt-1 font-bold text-slate-900 break-words">
                    {reportData.staffAdvisorName}
                  </div>
                  <div className="text-[10px] text-slate-600">{reportData.staffAdvisorTitle}</div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ========================================================= */}
        {/* BOTTOM BAR: Fixed at bottom on phone & desktop            */}
        {/* ========================================================= */}
        <div
          className="print:hidden shrink-0 bg-white dark:bg-[#0F1B2B] border-t border-slate-200 dark:border-slate-800 px-3 pt-2.5 sm:px-6 shadow-[0_-4px_16px_rgba(15,42,74,0.08)]"
          style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
        >
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleDownloadWordDoc}
              className="min-h-[44px] px-2 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span>Word (.doc)</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadReportHtml}
              className="min-h-[44px] px-2 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-[#0F2A4A] dark:text-white border border-slate-200 dark:border-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#0E7C86] shrink-0" />
              <span>HTML</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[44px] px-2 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F2A4A] font-extrabold text-xs flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer shadow-xs"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>Print / PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalNode, document.body);
};

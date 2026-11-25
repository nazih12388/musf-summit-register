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
  Award,
  Users,
  Building,
  Layers,
  Edit3,
  Eye,
  RotateCcw,
  Plus,
  Trash2,
  CheckCircle2,
  Globe,
  Sparkles,
  ShieldCheck,
  ChevronRight,
  MapPin,
  Clock,
  Briefcase,
  Download,
  BookOpen,
  HeartHandshake,
  Trophy,
  Palette,
  GraduationCap,
  Camera,
  Folder
} from 'lucide-react';
import {
  printHtmlDocument,
  downloadHtmlFile,
  downloadWordDocument
} from '../../utils/printHelper';
import { MusfEmblemSvg } from '../common/MusfEmblemSvg';

// Standard 12 Academic Months across 2026-2027 Academic Year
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
    defaultTextEn: "The Literary Wing fostered rich multilingual intellectual discourse through campus manuscript magazines, academic debates, and literary circles in Arabic, English, Urdu, and Malayalam. Interactive creative writing workshops and multilingual paper presentations inspired critical thought and scholarly expression across student batches.",
    defaultTextMl: "വിദ്യാർത്ഥികളിൽ എഴുത്തുവാസനയും ചിന്താശേഷിയും വളർത്തുന്നതിനായി സാഹിത്യ വിംഗിന്റെ കീഴിൽ ഹാൻഡ്‌റിട്ടൻ മാഗസിൻ പ്രകാശനം, സംവാദങ്ങൾ, പ്രബന്ധ രചനകൾ എന്നിവ സംഘടിപ്പിച്ചു. അറബിക്, ഇംഗ്ലീഷ്, ഉറുദു, മലയാളം ഭാഷകളിൽ വൈവിധ്യമാർന്ന ചർച്ചകളും സാഹിത്യ സദസ്സുകളും നടത്തിക്കൊണ്ട് കാമ്പസിൽ മികച്ച ബൗദ്ധികാന്തരീക്ഷം സൃഷ്ടിക്കാൻ ഈ വിഭാഗത്തിന് സാധിച്ചു."
  },
  {
    id: 'sports',
    wingNameEn: 'Sports & Games Wing',
    wingNameMl: 'കായിക വിഭാഗം (Sports Wing)',
    defaultTextEn: "Promoting physical vigor and camaraderie, the Sports Wing staged competitive leagues, football championships, badminton meets, and physical wellness activities with athletic discipline and active participation across all batches.",
    defaultTextMl: "വിദ്യാർത്ഥികളുടെ കായിക ക്ഷമതയും മാനസിക ഉന്മേഷവും ലക്ഷ്യമാക്കി സ്പോർട്സ് വിംഗ് വൈവിധ്യമാർന്ന ടൂർണമെന്റുകൾ സംഘടിപ്പിച്ചു. വാശിയേറിയ ഫുട്ബോൾ ചാമ്പ്യൻഷിപ്പ്, ക്രിക്കറ്റ്, അത്‌ലറ്റിക്സ് എന്നിവ കാമ്പസ് ഗ്രൗണ്ടിൽ വിജയകരമായി നടത്തി. കായികതാരങ്ങൾക്ക് മികച്ച പരിശീലനവും പ്രോത്സാഹനവും നൽകി."
  },
  {
    id: 'dawah',
    wingNameEn: 'Beacon of Guidance (Da‘wah & Moral Wing)',
    wingNameMl: 'ബീക്കൺ ഓഫ് ഗൈഡൻസ് (Beacon of Guidance / Da‘wah)',
    defaultTextEn: "Under Beacon of Guidance, spiritual enrichment circles, weekly moral halaqas, and community charity outreach programs were conducted. Students engaged in selfless humanitarian service, ethical mentoring, and community welfare with dedication.",
    defaultTextMl: "ധാർമ്മിക മൂല്യങ്ങളും ആത്മീയ സംസ്കരണവും ലക്ഷ്യമിട്ട് ബീക്കൺ ഓഫ് ഗൈഡൻസ് (ദഅ്‌വാ വിംഗ്) ആഴ്ചതോറുമുള്ള ഹൽഖകളും തസ്കിയത് മജ്‌ലിസുകളും സംഘടിപ്പിച്ചു. അതോടൊപ്പം ജീവകാരുണ്യ പ്രവർത്തനങ്ങളും കാരുണ്യ കിറ്റ് വിതരണവും വഴി സമൂഹത്തിലെ അർഹരായവരിലേക്ക് കാരുണ്യഹസ്തമെത്തിക്കാൻ വിദ്യാർത്ഥികൾക്ക് സാധിച്ചു."
  },
  {
    id: 'research',
    wingNameEn: 'Academic & Research Wing',
    wingNameMl: 'ഗവേഷണ വിഭാഗം (Academic & Research Wing)',
    defaultTextEn: "Dedicated to intellectual inquiry and methodology, the Research Wing convened symposiums on contemporary Islamic jurisprudence, modern commercial contracts, and bioethics. Selected student researchers presented academic papers under faculty guidance, strengthening scholarly documentation across the institution.",
    defaultTextMl: "അക്കാദമിക ഗവേഷണ രീതിശാസ്ത്രങ്ങളെ പരിചയപ്പെടുത്തുന്നതിനും സമകാലിക വിഷയങ്ങളിൽ കർമ്മശാസ്ത്ര വീക്ഷണം പങ്കുവെക്കുന്നതിനുമായി ഗവേഷണ വിഭാഗം സിമ്പോസിയങ്ങളും സെമിനാറുകളും സംഘടിപ്പിച്ചു. അധ്യാപകരുടെ മേൽനോട്ടത്തിൽ തെരഞ്ഞെടുക്കപ്പെട്ട വിദ്യാർത്ഥികൾ തയ്യാറാക്കിയ ഗവേഷണ പ്രബന്ധങ്ങളുടെ അവതരണവും അവലോകനവും വിജയകരമായി പൂർത്തിയാക്കി."
  },
  {
    id: 'media_it',
    wingNameEn: 'IT & PRD (Public Relations & Media)',
    wingNameMl: 'ഐ.ടി & പി.ആർ.ഡി (IT & Media Wing)',
    defaultTextEn: "The IT and Public Relations Department spearheaded digital broadcasting, official event poster design, portal records, and campus photography. Through verified official channels and digital archives, union programs received timely documentation and widespread visibility.",
    defaultTextMl: "യൂണിയന്റെ പ്രവർത്തനങ്ങൾ സമയബന്ധിതമായി കാമ്പസിനകത്തും പുറത്തും എത്തിക്കുന്നതിൽ ഐ.ടി & പി.ആർ.ഡി വകുപ്പ് മികവുറ്റ പ്രവർത്തനങ്ങൾ നടത്തി. ഡിജിറ്റൽ ബുള്ളറ്റിനുകൾ, ഔദ്യോഗിക സോഷ്യൽ മീഡിയ പോസ്റ്ററുകൾ, ഫോട്ടോ-വീഡിയോ ഡോക്യുമെന്റേഷൻ, യൂണിയൻ പോർട്ടൽ ഡാറ്റാബേസ് മാനേജ്മെന്റ് എന്നിവ ഈ വിഭാഗം നിർവ്വഹിച്ചു."
  },
  {
    id: 'library',
    wingNameEn: 'Library Committee',
    wingNameMl: 'ലൈബ്രറി കമ്മിറ്റി (Library Committee)',
    defaultTextEn: "The Library Committee oversaw the cataloging, systematic maintenance, and digital indexing of academic references and Islamic jurisprudence volumes. Regular reading circles, book review colloquiums, and Reading Day observances motivated students toward extensive research and purposeful study habits.",
    defaultTextMl: "കോളേജ് ലൈബ്രറിയുടെ പ്രവർത്തനം കാര്യക്ഷമമായി മുന്നോട്ടുകൊണ്ടുപോകുന്നതിൽ ലൈബ്രറി കമ്മിറ്റി നിർണ്ണായക പങ്കുവഹിച്ചു. പുതിയ റഫറൻസ് പുസ്തകങ്ങളുടെ കാറ്റലോഗിംഗ്, പുസ്തകാവലോകന സദസ്സുകൾ, വായനാദിനാചരണം എന്നിവ ചിട്ടയായി നടത്തി. വിദ്യാർത്ഥികളിൽ വായനാശീലം പരിപോഷിപ്പിക്കുന്നതിനായി റീഡേഴ്സ് ക്ലബ്ബിന്റെ ആഭിമുഖ്യത്തിൽ പ്രതിമാസ ചർച്ചകളും സംഘടിപ്പിച്ചു."
  },
  {
    id: 'medical',
    wingNameEn: 'Medical Board',
    wingNameMl: 'മെഡിക്കൽ ബോർഡ് (Medical Board)',
    defaultTextEn: "The Medical Board ensured campus health and physical safety through timely first-aid provision, seasonal wellness checks, and healthy lifestyle awareness drives. The campus first-aid unit remained well-stocked with essential emergency remedies and medical care logs.",
    defaultTextMl: "വിദ്യാർത്ഥികളുടെയും കാമ്പസിന്റെയും ആരോഗ്യ സുരക്ഷ മുൻനിർത്തി മെഡിക്കൽ ബോർഡ് മികച്ച പ്രവർത്തനങ്ങൾ കാഴ്ചവെച്ചു. ഫസ്റ്റ് എയ്ഡ് യൂണിറ്റിന്റെ പ്രവർത്തനങ്ങൾ കാര്യക്ഷമമാക്കുകയും, പ്രഥമശുശ്രൂഷാ സാമഗ്രികൾ സമയബന്ധിതമായി ലഭ്യമാക്കുകയും ചെയ്തു. കാമ്പസ് ശുചിത്വ പരിപാലനത്തിലും ആരോഗ്യ ബോധവൽക്കരണത്തിലും മെഡിക്കൽ ബോർഡ് സജീവമായി പങ്കെടുത്തു."
  },
  {
    id: 'social',
    wingNameEn: 'Social Affairs & Welfare Wing',
    wingNameMl: 'സോഷ്യൽ അഫയേഴ്സ് വിംഗ് (Social Affairs Wing)',
    defaultTextEn: "The Social Affairs Wing supervised student community welfare, mess arrangements, and collective support mechanisms. Embodying empathy and social solidarity, volunteers coordinated assistance drives ensuring every student felt supported throughout the academic term.",
    defaultTextMl: "വിദ്യാർത്ഥികളുടെ ക്ഷേമകാര്യങ്ങളിലും കാമ്പസ് ജീവിത സൗകര്യങ്ങൾ ഉറപ്പുവരുത്തുന്നതിലും സോഷ്യൽ അഫയേഴ്സ് വിംഗ് ശ്രദ്ധേയമായ ഇടപെടലുകൾ നടത്തി. മെസ്സ് കൗൺസിൽ പ്രവർത്തനങ്ങൾ ചിട്ടപ്പെടുത്തുകയും, വിദ്യാർത്ഥികളുടെ ആവശ്യങ്ങൾ പരിഹരിക്കുന്നതിനായി യൂണിയൻ എക്സിക്യൂട്ടീവുമായി ചേർന്ന് ക്ഷേമപ്രവർത്തനങ്ങൾ ഏകോപിപ്പിക്കുകയും ചെയ്തു."
  },
  {
    id: 'language',
    wingNameEn: 'Language Wing (Arabic, English, Urdu)',
    wingNameMl: 'ലാംഗ്വേജ് വിംഗ് (Language Wing)',
    defaultTextEn: "The Language Wing conducted communicative fluency bootcamps, daily vocabulary enrichment sessions, and language parlors in Arabic and English. Interactive speaking hours instilled confidence among junior scholars in international communication and academic eloquence.",
    defaultTextMl: "അറബിക്, ഇംഗ്ലീഷ്, ഉറുദു ഭാഷകളിലെ പ്രാവീണ്യം വർദ്ധിപ്പിക്കുന്നതിനായി ലാംഗ്വേജ് വിംഗിന്റെ കീഴിൽ സ്പോക്കൺ ക്ലബ്ബുകളും ഭാഷാ ശിൽപ്പശാലകളും സംഘടിപ്പിച്ചു. ദൈനംദിന സംഭാഷണ പരിശീലനങ്ങളും ഭാഷാ ക്വിസുകളും വിദ്യാർത്ഥികളിൽ വിദേശ ഭാഷകളിലുള്ള പ്രാവീണ്യവും പ്രഭാഷണ പാടവവും ഗണ്യമായി മെച്ചപ്പെടുത്തി."
  },
  {
    id: 'bank',
    wingNameEn: 'Students Bank Committee',
    wingNameMl: 'സ്റ്റുഡന്റ്സ് ബാങ്ക് കമ്മിറ്റി (Bank Committee)',
    defaultTextEn: "The Students Bank Committee maintained disciplined interest-free micro-savings, deposit logs, and emergency cash assistance facilities for enrolled members. Financial books and balances were audited regularly to ensure total transparency and fiscal integrity.",
    defaultTextMl: "വിദ്യാർത്ഥികളിൽ സമ്പാദ്യശീലം വളർത്തുന്നതിനും അത്യാവശ്യ ഘട്ടങ്ങളിൽ സാമ്പത്തിക പിന്തുണ നൽകുന്നതിനുമായി സ്റ്റുഡന്റ്സ് ബാങ്ക് കമ്മിറ്റി പ്രവർത്തിച്ചു. പലിശരഹിത ഇടപാടുകളും കൃത്യമായ അക്കൗണ്ട് ബുക്കുകളും ചിട്ടയായി പരിപാലിക്കുകയും, സാമ്പത്തിക ഇടപാടുകളിൽ പൂർണ്ണമായ സുതാര്യത ഉറപ്പുവരുത്തുകയും ചെയ്തു."
  },
  {
    id: 'garden',
    wingNameEn: 'Garden & Environmental Committee',
    wingNameMl: 'ഗാർഡൻ കമ്മിറ്റി (Garden Committee)',
    defaultTextEn: "The Garden and Environmental Committee beautified the campus perimeter with lush green landscaping, flowering borders, and seasonal organic vegetable cultivation. Green campus cleanliness drives fostered deep environmental consciousness and shared civic pride.",
    defaultTextMl: "കാമ്പസിനെ ഹരിതാഭവും പ്രകൃതിരമണീയവുമായി നിലനിർത്താൻ ഗാർഡൻ കമ്മിറ്റി നിരന്തരമായി പ്രയത്നിച്ചു. പൂന്തോട്ട നിർമ്മാണം, വൃക്ഷത്തൈകൾ നടൽ, ജൈവ പച്ചക്കറി കൃഷി, ശുചീകരണ യജ്ഞങ്ങൾ എന്നിവയിലൂടെ വിദ്യാർത്ഥികളിൽ പരിസ്ഥിതി അവബോധവും പ്രകൃതിസ്നേഹവും വളർത്തിയെടുക്കാൻ സാധിച്ചു."
  }
];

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
    teams = [],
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

  // 1. Multi-Month Filter State: ['all'] or ['YYYY-MM', ...]
  const [selectedMonths, setSelectedMonths] = useState(['all']);

  // 2. Multi-Wing / Report Section Scope: ['all'] or [wingId, ...]
  const [selectedWings, setSelectedWings] = useState(() => {
    if (effectiveRestrictWingId) return [effectiveRestrictWingId];
    if (defaultWingId && defaultWingId !== 'all') return [defaultWingId];
    if (isConvener && userWingIds.length === 1) return [userWingIds[0]];
    return ['all'];
  });

  // 3. Multi-Section Academic Filter: ['all'] or [sectionId, ...] (e.g. Tamheediya, Mutawassitha, Aliya)
  const [selectedAcademicSections, setSelectedAcademicSections] = useState(['all']);

  // Expandable multi-filter bar
  const [showFiltersPanel, setShowFiltersPanel] = useState(true);

  // 4. Report Language: 'en' or 'ml'
  const [reportLang, setReportLang] = useState(globalLang || 'en');

  // 5. View Mode: 'preview' (printable document) or 'edit' (pre-print editor)
  const [viewMode, setViewMode] = useState('preview');

  // 6. Custom user edits state (null if using auto-generated live data)
  const [customEdits, setCustomEdits] = useState(null);

  const toggleMonth = (val) => {
    setCustomEdits(null);
    if (val === 'all') {
      setSelectedMonths(['all']);
      return;
    }
    setSelectedMonths((prev) => {
      const clean = prev.filter((x) => x !== 'all');
      const next = clean.includes(val) ? clean.filter((x) => x !== val) : [...clean, val];
      return next.length === 0 ? ['all'] : next;
    });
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
      setReportLang(globalLang || 'en');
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

  // Key officials
  const chairman = useMemo(() => {
    return unionOfficials.find(o => o.designation === 'Chairman' || o.role === 'chairman') || null;
  }, [unionOfficials]);

  const genSecretary = useMemo(() => {
    return unionOfficials.find(o => o.designation === 'General Secretary' || o.role === 'gensec') || null;
  }, [unionOfficials]);

  const activeWingIdsList = useMemo(() => {
    if (effectiveRestrictWingId) return [effectiveRestrictWingId];
    if (selectedWings.includes('all')) {
      return isConvener && selectableWings.length > 0
        ? selectableWings.map((w) => w.id)
        : null; // null means Executive Master (All Wings)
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

  // Build live report structure strictly from actual entered programs, multi-month & multi-section filters
  const autoGeneratedData = useMemo(() => {
    const isMl = reportLang === 'ml';
    const isAllMonths = selectedMonths.includes('all');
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

    const matchesMonth = (item) => {
      if (isAllMonths) return true;
      return selectedMonths.some(
        (m) => (item?.date && String(item.date).startsWith(m)) || item?.month === m
      );
    };

    const matchesAcademicSection = (prog) => {
      if (!sectionFilterSet) return true;
      if (Array.isArray(prog.allowedSections) && prog.allowedSections.length > 0) {
        return prog.allowedSections.some((secId) => sectionFilterSet.has(secId));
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

    const selectedMonthObjs = selectedMonths
      .map((m) => ACADEMIC_MONTHS.find((x) => x.value === m))
      .filter(Boolean);
    const monthDescriptor = isAllMonths
      ? (isMl ? `അക്കാദമിക വർഷം ${academicYearLabel}` : `Academic Year ${academicYearLabel}`)
      : selectedMonthObjs.map((m) => (isMl ? m.labelMl : m.labelEn)).join(', ');

    const sectionFilterNames = (academicSections || [])
      .filter((s) => sectionFilterSet && sectionFilterSet.has(s.id))
      .map((s) => s.name);
    const sectionFilterLabel = sectionFilterNames.length > 0
      ? `${isMl ? 'സെക്ഷൻ ഫിൽട്ടർ' : 'Sections'}: ${sectionFilterNames.join(', ')}`
      : '';

    const filteredWingPrograms = (wingPrograms || []).filter(
      (p) => matchesMonth(p) && matchesAcademicSection(p)
    );
    const summitsInMonth = (summits || []).filter(matchesMonth);
    const summitIdsInMonth = new Set(summitsInMonth.map((s) => s.id));
    const filteredSummitPrograms = (programs || []).filter((p) => {
      if (isAllMonths) return true;
      if (matchesMonth(p)) return true;
      return Boolean(p.summitId && summitIdsInMonth.has(p.summitId));
    });

    const formatWingEventsNarrative = (wingObj, wingProgs, fallbackMl = '', fallbackEn = '') => {
      const isFineArts = wingObj.id === 'fine_arts';
      const thisSummitProgs = isFineArts ? filteredSummitPrograms : [];
      const competitions = wingProgs.filter((p) => p.type === 'competition');
      const activities = wingProgs.filter((p) => p.type === 'activity' || p.type === 'program');
      const meetings = wingProgs.filter((p) => p.type === 'meeting');

      if (wingProgs.length === 0 && thisSummitProgs.length === 0) {
        if (isAllMonths && (fallbackMl || fallbackEn)) {
          return isMl ? fallbackMl : fallbackEn;
        }
        return isMl
          ? `${wingObj.name} വിഭാഗത്തിൽ തിരഞ്ഞെടുത്ത കാലയളവിൽ പുതിയ പരിപാടികളോ മത്സരങ്ങളോ രേഖപ്പെടുത്തിയിട്ടില്ല.`
          : `No formal activities or competitive events were recorded for ${wingObj.name} during ${monthDescriptor}${sectionFilterNames.length ? ` (${sectionFilterNames.join(', ')})` : ''}.`;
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
        let text = fallbackMl ? `${fallbackMl} ` : `${wingObj.name}-ന്റെ ആഭിമുഖ്യത്തിൽ ${monthDescriptor} കാലയളവിൽ മികച്ച പരിപാടികൾ സംഘടിപ്പിച്ചു. `;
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
        : `The ${wingObj.name} coordinated key initiatives during ${monthDescriptor}. `;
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

    // Report Title & Opening
    let defaultTitle = '';
    if (isSingleWingReport && scopedWing) {
      defaultTitle = isMl
        ? `${scopedWing.name} — പ്രവർത്തന റിപ്പോർട്ട് (${monthDescriptor})`
        : `${scopedWing.name} — Activities Report (${monthDescriptor})`;
    } else if (Array.isArray(activeWingIdsList) && activeWingIdsList.length > 1) {
      const selectedNames = activeWingIdsList
        .map((id) => wings.find((w) => w.id === id)?.shortName || id)
        .join(', ');
      defaultTitle = isMl
        ? `വിംഗ് പ്രവർത്തന റിപ്പോർട്ട് (${selectedNames}) — ${monthDescriptor}`
        : `Selected Wings Activities Report (${selectedNames}) — ${monthDescriptor}`;
    } else {
      defaultTitle = isAllMonths
        ? isMl
          ? `അർദ്ധവാർഷിക സമഗ്ര പ്രവർത്തന റിപ്പോർട്ട് ${academicYearLabel}`
          : `Comprehensive Union Activities Report ${academicYearLabel}`
        : isMl
          ? `പ്രതിമാസ പ്രവർത്തന റിപ്പോർട്ട് — ${monthDescriptor}`
          : `Activities Report — ${monthDescriptor}`;
    }

    const defaultOpeningSummary = isSingleWingReport && scopedWing
      ? isMl
        ? `മജ്‌ലിസ് ഉമരിയ്യ സ്റ്റുഡന്റ്സ് ഫെഡറേഷൻ (MUSF) ${scopedWing.name}-ന്റെ ആഭിമുഖ്യത്തിൽ ${monthDescriptor} കാലയളവിൽ സംഘടിപ്പിച്ച പരിപാടികളുടെയും മത്സരങ്ങളുടെയും ഔദ്യോഗിക പ്രവർത്തന റിപ്പോർട്ട് താഴെ സമർപ്പിക്കുന്നു.`
        : `Presented herewith is the official activities report of ${scopedWing.name} under the Majlis Umariyya Students' Federation (MUSF) for ${monthDescriptor}${sectionFilterLabel ? ` (${sectionFilterLabel})` : ''}.`
      : isMl
        ? `മജ്‌ലിസ് ഉമരിയ്യ വാഫി കോളേജ് MUSF വിദ്യാർത്ഥി യൂണിയന്റെ കീഴിൽ ${monthDescriptor} കാലയളവിൽ നടന്ന പരിപാടികളുടെ ഔദ്യോഗിക പ്രവർത്തന റിപ്പോർട്ട് താഴെ സമർപ്പിക്കുന്നു.`
        : `Presented herewith is the Majlis Umariyya Students' Federation (MUSF) official activities report for ${monthDescriptor}${sectionFilterLabel ? ` (${sectionFilterLabel})` : ''}, summarizing ${filteredWingPrograms.length} recorded wing initiatives and programs.`;

    const defaultConclusion = isMl
      ? `പ്രസ്തുത കാലയളവിൽ ആവിഷ്കരിച്ച പദ്ധതികൾ വിജയകരമായി പൂർത്തിയാക്കാൻ സഹകരിച്ച പ്രിൻസിപ്പൽ, സ്റ്റാഫ് അഡ്വൈസർമാർ, ഉസ്താദുമാർ, യൂണിയൻ ഭാരവാഹികൾ, വിദ്യാർത്ഥികൾ എന്നിവർക്ക് ഹൃദയംഗമമായ നന്ദി രേഖപ്പെടുത്തുന്നു.`
      : `We extend sincere gratitude to our Principal, Staff Advisors, faculty members, Union leaders, and students for their support throughout these initiatives.`;

    // Build Narrative Sections
    const reportSections = [];
    const defaultSecMap = new Map(DEFAULT_HALF_YEAR_SECTIONS.map((s) => [s.id, s]));

    if (Array.isArray(activeWingIdsList)) {
      // Single Wing OR Multi-Wing Selection
      activeWingIdsList.forEach((wId, idx) => {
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
        reportSections.push({
          id: wId,
          order: idx + 1,
          title: isMl ? `${wObj.name} പ്രവർത്തനങ്ങൾ` : `${wObj.name} — Programs & Outcomes`,
          narrative
        });
      });
    } else {
      // Full Executive Master across DEFAULT_HALF_YEAR_SECTIONS + Custom Wings
      DEFAULT_HALF_YEAR_SECTIONS.forEach((sec) => {
        const matchingPrograms = filteredWingPrograms.filter((p) => {
          if (sec.id === 'research') return p.wingId === 'academic' || p.wingId === 'research';
          if (sec.id === 'media_it') return p.wingId === 'media' || p.wingId === 'media_it';
          return p.wingId === sec.id;
        });
        const isFineArts = sec.id === 'fine_arts';
        const hasActualEvents =
          matchingPrograms.length > 0 || (isFineArts && filteredSummitPrograms.length > 0);
        if (!isAllMonths && !hasActualEvents) return;

        reportSections.push({
          id: sec.id,
          order: reportSections.length + 1,
          title: isMl ? sec.wingNameMl : sec.wingNameEn,
          narrative: formatWingEventsNarrative(
            { id: sec.id, name: isMl ? sec.wingNameMl : sec.wingNameEn },
            matchingPrograms,
            sec.defaultTextMl,
            sec.defaultTextEn
          )
        });
      });

      const defaultIds = new Set(DEFAULT_HALF_YEAR_SECTIONS.map((s) => s.id));
      (wings || []).forEach((customWing) => {
        const isKnown =
          defaultIds.has(customWing.id) ||
          (customWing.id === 'academic' && defaultIds.has('research')) ||
          (customWing.id === 'media' && defaultIds.has('media_it'));
        if (isKnown) return;
        const customProgs = filteredWingPrograms.filter((p) => p.wingId === customWing.id);
        if (!isAllMonths && customProgs.length === 0) return;

        reportSections.push({
          id: customWing.id,
          order: reportSections.length + 1,
          title: customWing.name,
          narrative: formatWingEventsNarrative(customWing, customProgs)
        });
      });

      if (reportSections.length === 0) {
        reportSections.push({
          id: 'no_events_found',
          order: 1,
          title: isMl ? 'പ്രവർത്തനങ്ങൾ' : 'Activities Overview',
          narrative: isMl
            ? `${monthDescriptor} കാലയളവിൽ തിരഞ്ഞെടുത്ത വിഭാഗങ്ങളിൽ പരിപാടികൾ ഒന്നും രേഖപ്പെടുത്തിയിട്ടില്ല.`
            : `No formal events matched the selected month(s) and section filters (${monthDescriptor}).`
        });
      }
    }

    const monthTag = isAllMonths ? 'ANN' : selectedMonths.map((m) => m.replace('-', '')).join('_').slice(0, 18);
    const scopeTag = isSingleWingReport
      ? scopedWing?.code || singleWingId || 'WING'
      : Array.isArray(activeWingIdsList)
        ? 'MULTI'
        : 'EXEC';
    const refNo = `MUSF/REP/${currentYear}/${scopeTag}-${monthTag}`;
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
      title: defaultTitle,
      showBasmala: true,
      openingSummary: defaultOpeningSummary,
      sections: reportSections,
      conclusion: defaultConclusion,
      gensecName: genSecretary?.name || (isMl ? 'അഹമ്മദ് മിഖ്ദാദ് കെ.പി' : 'Ahmad Miqdad K P'),
      gensecTitle: isMl ? 'ജനറൽ സെക്രട്ടറി, MUSF' : 'General Secretary, MUSF',
      chairmanName: isSingleWingReport
        ? scopedConvener?.name || (isMl ? 'വിംഗ് കൺവീനർ' : 'Wing Convener')
        : chairman?.name || (isMl ? 'മുഹമ്മദ് ജിർഷാദ് പി.കെ' : 'Mohammed Jirshad P K'),
      chairmanTitle: isSingleWingReport
        ? isMl
          ? `${scopedWing?.shortName || ''} വിംഗ് കൺവീനർ`
          : `${scopedWing?.shortName || ''} Wing Convener`
        : isMl
          ? 'പ്രസിഡന്റ് / ചെയർമാൻ, MUSF'
          : 'President / Chairman, MUSF',
      staffAdvisorName: 'Staff Advisor',
      staffAdvisorTitle: isMl ? 'സ്റ്റാഫ് അഡ്വൈസർ / പ്രിൻസിപ്പൽ' : 'Staff Advisor / Principal'
    };
  }, [
    selectedMonths,
    selectedAcademicSections,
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
    academicSections,
    wings,
    students,
    genSecretary,
    chairman,
    scopedWing,
    scopedConvener
  ]);

  // Current active report data: custom edits if user has modified text in edit mode, otherwise live auto-generated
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
    setCustomEdits(prev => ({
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

  const handlePrint = () => {
    if (viewMode === 'edit') {
      setViewMode('preview');
      setTimeout(() => triggerPrintAction(), 200);
      return;
    }
    triggerPrintAction();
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

  const handleDownloadReportHtml = () => {
    const printEl = document.getElementById('official-union-report-sheet');
    if (!printEl) return;
    const scopeSlug = Array.isArray(activeWingIdsList) ? activeWingIdsList.join('_') : 'all_wings';
    const monthSlug = selectedMonths.join('_');
    const filename = `MUSF_Report_${scopeSlug}_${monthSlug}_${academicYearLabel.replace(/[^a-zA-Z0-9]/g, '_')}`;
    downloadHtmlFile(filename, printEl.innerHTML, reportData.title || 'MUSF Report');
  };

  const handleDownloadWordDoc = () => {
    const scopeSlug = Array.isArray(activeWingIdsList) ? activeWingIdsList.join('_') : 'all_wings';
    const monthSlug = selectedMonths.join('_');
    const filename = `MUSF_Report_${scopeSlug}_${monthSlug}_${academicYearLabel.replace(/[^a-zA-Z0-9]/g, '_')}`;
    downloadWordDocument({
      filename,
      title: reportData.title || 'MUSF Official Report',
      reportData
    });
  };

  // Lock body scroll when modal is open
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

  const modalNode = (
    <div id="official-report-modal-root" className="fixed inset-0 z-[9999] overflow-y-auto bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 print:p-0 print:bg-white print:static print:inset-auto">
      {/* Outer Container with explicit viewport height constraint */}
      <div className="relative w-full max-w-5xl h-[94vh] max-h-[94vh] bg-white dark:bg-[#0B1522] rounded-3xl shadow-2xl overflow-hidden flex flex-col border border-slate-200 dark:border-slate-800 print:border-none print:shadow-none print:rounded-none print:w-full print:max-w-none print:h-auto print:max-h-none">

        {/* ========================================================= */}
        {/* MODAL CONTROL HEADER (Hidden on print) */}
        {/* ========================================================= */}
        <div className="print:hidden p-4 sm:p-5 bg-gradient-to-r from-[#0F2A4A] via-[#163B66] to-[#0E7C86] text-white flex flex-col gap-3.5 shrink-0 shadow-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-amber-400 text-slate-950 font-bold shadow-xs shrink-0">
                <FileText className="w-5 h-5" />
              </span>
              <div>
                <h3 className="font-black text-base sm:text-lg tracking-tight flex items-center gap-2 flex-wrap">
                  <span>{reportLang === 'ml' ? 'MUSF ഔദ്യോഗിക പ്രവർത്തന റിപ്പോർട്ട്' : 'MUSF Official Activities Report'}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/20 text-white font-bold tracking-widest uppercase">
                    {!Array.isArray(activeWingIdsList)
                      ? 'All Wings Master'
                      : isSingleWingReport
                        ? `${scopedWing?.shortName || scopedWing?.name || 'Wing'} Report`
                        : `${activeWingIdsList.length} Wings Selected`}
                  </span>
                </h3>
                <p className="text-xs text-teal-100 font-medium">
                  {reportLang === 'ml'
                    ? 'മാസങ്ങളും സെക്ഷനുകളും വിംഗുകളും തിരഞ്ഞെടുത്ത് Word (.doc) / PDF റിപ്പോർട്ട് എടുക്കാം'
                    : 'Multi-month & multi-section filters • Export as Word (.doc), HTML, or Print/PDF'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="self-end sm:self-auto p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition active:scale-95 cursor-pointer"
              title="Close Modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Interactive Filter Controls Bar */}
          <div className="pt-2 border-t border-white/15 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowFiltersPanel((prev) => !prev)}
                className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Filter className="w-3.5 h-3.5 text-amber-300" />
                <span>
                  {showFiltersPanel ? 'Hide' : 'Select'} Months (
                  {selectedMonths.includes('all') ? 'All' : selectedMonths.length}) &amp; Sections (
                  {selectedAcademicSections.includes('all') ? 'All' : selectedAcademicSections.length})
                </span>
              </button>

              {/* Language Toggle */}
              <button
                type="button"
                onClick={() => setReportLang(prev => prev === 'en' ? 'ml' : 'en')}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs flex items-center gap-1.5 transition active:scale-95 cursor-pointer"
                title="Toggle Language"
              >
                <Globe className="w-3.5 h-3.5 text-cyan-300" />
                <span>{reportLang === 'en' ? 'മലയാളം' : 'English'}</span>
              </button>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Preview vs Edit Toggle */}
              {viewMode === 'preview' ? (
                <button
                  type="button"
                  onClick={handleEnterEditMode}
                  className="px-3 py-1.5 rounded-xl bg-teal-400/25 hover:bg-teal-400/35 border border-teal-300/40 text-teal-100 font-bold text-xs flex items-center gap-1.5 transition active:scale-95 cursor-pointer"
                  title="Edit Report text before exporting"
                >
                  <Edit3 className="w-3.5 h-3.5 text-amber-300" />
                  <span>{reportLang === 'ml' ? 'എഡിറ്റ്' : 'Edit'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setViewMode('preview')}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition active:scale-95 shadow-md cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{reportLang === 'ml' ? 'പ്രിവ്യൂ' : 'Preview'}</span>
                </button>
              )}

              {customEdits && (
                <button
                  type="button"
                  onClick={handleResetToAuto}
                  className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-rose-500/30 border border-white/20 text-slate-200 hover:text-white font-semibold text-xs flex items-center gap-1 transition active:scale-95 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{reportLang === 'ml' ? 'റീസെറ്റ്' : 'Reset'}</span>
                </button>
              )}

              {/* Download Word (.doc) File */}
              <button
                type="button"
                onClick={handleDownloadWordDoc}
                className="px-3.5 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition active:scale-95 cursor-pointer"
                title="Download as Microsoft Word (.doc)"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Word (.doc)</span>
              </button>

              {/* Download HTML */}
              <button
                type="button"
                onClick={handleDownloadReportHtml}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs flex items-center gap-1.5 transition active:scale-95 cursor-pointer"
                title="Download HTML"
              >
                <Download className="w-3.5 h-3.5 text-emerald-300" />
                <span className="hidden sm:inline">HTML</span>
              </button>

              {/* Print / Save PDF Button */}
              <button
                type="button"
                onClick={handlePrint}
                className="px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center gap-2 shadow-lg shadow-amber-400/20 transition active:scale-95 cursor-pointer"
                title="Print or Save as PDF"
              >
                <Printer className="w-4 h-4 text-slate-950" />
                <span>Print / PDF</span>
              </button>
            </div>
          </div>

          {/* Expandable Multi-Month, Multi-Wing & Multi-Section Picker */}
          {showFiltersPanel && (
            <div className="pt-2.5 border-t border-white/15 space-y-2.5 max-h-[210px] overflow-y-auto pr-1 text-xs">
              {/* 1. Multi-select Months */}
              <div className="space-y-1">
                <div className="text-[11px] font-bold text-teal-200 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-300" />
                  <span>{reportLang === 'ml' ? 'മാസങ്ങൾ തിരഞ്ഞെടുക്കുക (ഒന്നോ അതിലധികമോ)' : 'Report Months (select one or multiple)'}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ACADEMIC_MONTHS.map((m) => {
                    const active = selectedMonths.includes(m.value);
                    return (
                      <button
                        key={m.value}
                        type="button"
                        onClick={() => toggleMonth(m.value)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition ${
                          active
                            ? 'bg-amber-400 border-amber-300 text-slate-950'
                            : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                        }`}
                      >
                        {m.value === 'all' ? (reportLang === 'ml' ? 'എല്ലാ മാസങ്ങളും' : 'All Months') : (reportLang === 'ml' ? m.labelMl : m.labelEn)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Multi-select College Academic Sections */}
              {(academicSections || []).length > 0 && (
                <div className="space-y-1">
                  <div className="text-[11px] font-bold text-teal-200 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-cyan-300" />
                    <span>{reportLang === 'ml' ? 'വിഭാഗങ്ങൾ / സെക്ഷൻ (ഒന്നോ അതിലധികമോ)' : 'College Sections (multi-select)'}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleAcademicSection('all')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition ${
                        selectedAcademicSections.includes('all')
                          ? 'bg-emerald-400 border-emerald-300 text-slate-950'
                          : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                      }`}
                    >
                      All Sections
                    </button>
                    {academicSections.map((sec) => {
                      const active = !selectedAcademicSections.includes('all') && selectedAcademicSections.includes(sec.id);
                      return (
                        <button
                          key={sec.id}
                          type="button"
                          onClick={() => toggleAcademicSection(sec.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition ${
                            active
                              ? 'bg-emerald-400 border-emerald-300 text-slate-950'
                              : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                          }`}
                        >
                          {sec.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 3. Multi-select Wings / Report Sections */}
              <div className="space-y-1">
                <div className="text-[11px] font-bold text-teal-200 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-cyan-300" />
                  <span>
                    {effectiveRestrictWingId
                      ? 'Wing Scope (Locked to your wing)'
                      : reportLang === 'ml'
                        ? 'വിംഗുകൾ തിരഞ്ഞെടുക്കുക (ഒന്നോ അതിലധികമോ)'
                        : 'Wings in Report (multi-select)'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {!effectiveRestrictWingId && !isConvener && (
                    <button
                      type="button"
                      onClick={() => toggleWing('all')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition ${
                        selectedWings.includes('all')
                          ? 'bg-white text-[#0F2A4A] border-white'
                          : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                      }`}
                    >
                      All Wings
                    </button>
                  )}
                  {selectableWings.map((w) => {
                    const active = !selectedWings.includes('all') && selectedWings.includes(w.id);
                    return (
                      <button
                        key={w.id}
                        type="button"
                        disabled={Boolean(effectiveRestrictWingId)}
                        onClick={() => toggleWing(w.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                          active || effectiveRestrictWingId === w.id
                            ? 'bg-white text-[#0F2A4A] border-white'
                            : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                        } ${effectiveRestrictWingId ? 'cursor-default' : 'cursor-pointer'}`}
                      >
                        {w.shortName || w.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ========================================================= */}
        {/* PRE-PRINT EDIT FORM (Visible when viewMode === 'edit') */}
        {/* ========================================================= */}
        {viewMode === 'edit' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-50 dark:bg-[#070D14] space-y-5">
            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  <strong>Pre-Print Narrative Editor: </strong>
                  Modify titles, introductory paragraphs, wing details, or conclusions before printing.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setViewMode('preview')}
                className="px-3 py-1 bg-amber-600 text-white rounded-lg font-bold text-xs shrink-0"
              >
                Done Editing &rarr;
              </button>
            </div>

            {/* Title & Ref */}
            <div className="bg-white dark:bg-[#0F1B2B] p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
              <h4 className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-2">
                1. Report Title &amp; Document Reference
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Report Heading</label>
                  <input
                    type="text"
                    value={reportData.title || ''}
                    onChange={(e) => updateField('title', e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Reference Number</label>
                  <input
                    type="text"
                    value={reportData.refNo || ''}
                    onChange={(e) => updateField('refNo', e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Opening Summary */}
            <div className="bg-white dark:bg-[#0F1B2B] p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
              <h4 className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                <BookOpen className="w-4 h-4 text-[#0E7C86]" />
                <span>2. Opening Summary (ആമുഖം)</span>
              </h4>
              <textarea
                rows={4}
                value={reportData.openingSummary || ''}
                onChange={(e) => updateField('openingSummary', e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-normal text-slate-800 dark:text-slate-100 leading-relaxed"
                placeholder="Introductory paragraph..."
              />
            </div>

            {/* Wing-by-Wing Narrative Sections */}
            <div className="bg-white dark:bg-[#0F1B2B] p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                <h4 className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#0E7C86]" />
                  <span>3. Wing &amp; Committee Sections ({reportData.sections.length} Sections)</span>
                </h4>
                <button
                  type="button"
                  onClick={handleAddCustomSection}
                  className="px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-[#0E7C86] dark:text-teal-300 font-bold text-xs flex items-center gap-1.5 transition active:scale-95 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Add Committee / Wing</span>
                </button>
              </div>

              <div className="space-y-4">
                {reportData.sections.map((sec, idx) => (
                  <div key={sec.id || idx} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-1">
                        <span className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-800 font-mono text-xs flex items-center justify-center font-bold text-slate-700 dark:text-slate-300">
                          {idx + 1}
                        </span>
                        <input
                          type="text"
                          value={sec.title || ''}
                          onChange={(e) => handleUpdateSection(idx, 'title', e.target.value)}
                          className="flex-1 font-bold text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteSection(idx)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                        title="Delete section"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <textarea
                      rows={3}
                      value={sec.narrative || ''}
                      onChange={(e) => handleUpdateSection(idx, 'narrative', e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 leading-relaxed"
                      placeholder="Narrative paragraph for this committee..."
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Conclusion */}
            <div className="bg-white dark:bg-[#0F1B2B] p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
              <h4 className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                <span>4. Conclusion (ഉപസംഹാരം)</span>
              </h4>
              <textarea
                rows={4}
                value={reportData.conclusion || ''}
                onChange={(e) => updateField('conclusion', e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 leading-relaxed"
                placeholder="Concluding remarks..."
              />
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* PRINTABLE A4 FORMAL NARRATIVE REPORT BODY */}
        {/* ========================================================= */}
        <div
          id="official-union-report-sheet"
          className="flex-1 overflow-y-auto p-6 sm:p-14 md:p-16 bg-white text-slate-900 font-serif print:p-0 print:m-0 print:overflow-visible"
        >
          {/* Official MUSF Letterhead Header */}
          <div className="pb-2">
            <div className="flex items-center gap-3 sm:gap-6 justify-between">
              {/* Left Side: Official Blue MUSF Emblem / Crest */}
              <div className="shrink-0 flex items-center justify-center">
                <MusfEmblemSvg className="w-20 h-20 sm:w-28 sm:h-28" color="#002B7F" />
              </div>

              {/* Center / Main Header Text Block (Deep Royal Blue #002B7F) */}
              <div className="flex-1 text-center space-y-1">
                {/* Line 1: Arabic Title */}
                <div
                  className="text-base sm:text-xl md:text-2xl font-bold tracking-wide leading-tight"
                  style={{ color: '#002B7F', fontFamily: 'Traditional Arabic, Amiri, Scheherazade, serif', direction: 'rtl' }}
                >
                  اتحاد الطلبة لمجلس العمرية
                </div>

                {/* Line 2: English Bold Caps */}
                <div
                  className="text-sm sm:text-lg md:text-2xl font-black tracking-tight sm:tracking-normal uppercase leading-tight font-serif"
                  style={{ color: '#002B7F' }}
                >
                  MAJLIS UMARIYYA STUDENTS' FEDERATION
                </div>

                {/* Line 3: Malayalam Bold */}
                <div
                  className="text-xs sm:text-base md:text-xl font-black tracking-tight leading-tight font-sans"
                  style={{ color: '#002B7F' }}
                >
                  മജ്‌ലിസ് ഉമരിയ്യ സ്റ്റുഡന്റ്സ് ഫെഡറേഷൻ
                </div>

                {/* Line 4: Campus Address */}
                <div className="text-[10px] sm:text-xs md:text-[13px] font-semibold text-slate-800 leading-tight font-sans mt-0.5">
                  മജ്‌ലിസ് നഗർ, പുറമണ്ണൂർ - വളാഞ്ചേരി, മലപ്പുറം ജില്ല - 676 552
                </div>

                {/* Line 5: Contact Line (Phone & E-mail) */}
                <div className="text-[9px] sm:text-[11px] md:text-xs font-medium text-slate-700 leading-tight font-sans">
                  Phone: 9526343334, E-mail: musfpuramannur@gmail.com
                </div>
              </div>
            </div>

            {/* Bottom Border Rule: Solid Dark Blue Line */}
            <div className="w-full h-[2.5px] bg-[#002B7F] mt-3" />
          </div>

          {/* Reference, Date & Report Title Banner */}
          <div className="mt-4 flex items-center justify-between text-xs text-slate-600 font-sans border-b border-slate-200 pb-2">
            <div>
              <strong>Ref: </strong>
              <span className="font-mono">{reportData.refNo}</span>
            </div>
            <div>
              <strong>Date: </strong>
              <span>{reportData.reportDate}</span>
            </div>
          </div>

          <div className="mt-5 text-center space-y-1">
            <h2 className="text-lg sm:text-xl font-bold tracking-wide text-slate-900 uppercase font-sans underline decoration-2 underline-offset-8">
              {reportData.title}
            </h2>
            {reportData.sectionFilterLabel && (
              <p className="text-xs font-semibold text-[#0E7C86] font-sans">
                {reportData.sectionFilterLabel}
              </p>
            )}
          </div>

          {/* Basmala Calligraphy */}
          {reportData.showBasmala !== false && (
            <div className="my-5 text-center">
              <span className="text-base sm:text-lg font-serif tracking-widest text-slate-800 font-semibold block" style={{ direction: 'rtl', fontFamily: 'Traditional Arabic, Amiri, Scheherazade, serif' }}>
                بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيم
              </span>
            </div>
          )}

          {/* Opening Summary / ആമുഖം */}
          {reportData.openingSummary && (
            <div className="my-5 text-justify leading-relaxed text-xs sm:text-[13px] text-slate-800">
              <h3 className="font-bold text-xs sm:text-sm font-sans uppercase tracking-wider text-slate-900 mb-1.5 flex items-center gap-1.5">
                <span>{reportLang === 'ml' ? 'ആമുഖം (Introduction)' : 'Introduction & Overview'}</span>
              </h3>
              <p className="indent-6 leading-relaxed">
                {reportData.openingSummary}
              </p>
            </div>
          )}

          {/* Wing Narrative Sections */}
          <div className="space-y-5 my-6">
            <div className="border-t border-slate-300 pt-3">
              <h3 className="font-bold text-xs sm:text-sm font-sans uppercase tracking-wider text-slate-900 mb-3 text-center underline decoration-1 underline-offset-4">
                {reportLang === 'ml' ? 'പ്രവർത്തന റിപ്പോർട്ട്' : 'Activity & Program Reports'}
              </h3>
            </div>

            {reportData.sections.map((sec, idx) => (
              <div key={sec.id || idx} className="space-y-1.5 break-inside-avoid">
                <h4 className="font-bold text-xs sm:text-sm font-sans text-slate-900 flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#002B7F] text-white font-mono text-[10px] flex items-center justify-center font-bold">
                    {idx + 1}
                  </span>
                  <span>{sec.title}</span>
                </h4>
                <p className="text-xs sm:text-[12.5px] leading-relaxed text-slate-800 indent-4 text-justify pl-7">
                  {sec.narrative}
                </p>
              </div>
            ))}
          </div>

          {/* Conclusion / ഉപസംഹാരം */}
          {reportData.conclusion && (
            <div className="my-6 text-justify leading-relaxed text-xs sm:text-[13px] text-slate-800 border-t border-slate-200 pt-4 break-inside-avoid">
              <h3 className="font-bold text-xs sm:text-sm font-sans uppercase tracking-wider text-slate-900 mb-1.5">
                <span>{reportLang === 'ml' ? 'ഉപസംഹാരം (Conclusion)' : 'Conclusion'}</span>
              </h3>
              <p className="indent-6 leading-relaxed">
                {reportData.conclusion}
              </p>
            </div>
          )}

          {/* Formal Signatures Block */}
          <div className="mt-12 pt-6 border-t border-slate-300 grid grid-cols-3 gap-4 text-center font-sans text-xs break-inside-avoid">
            <div className="space-y-1">
              <div className="h-9 flex items-end justify-center font-serif italic text-slate-400 text-sm">
                Sd/-
              </div>
              <div className="border-t border-slate-400 pt-1 font-bold text-slate-900">
                {reportData.gensecName}
              </div>
              <div className="text-[11px] text-slate-600">
                {reportData.gensecTitle}
              </div>
            </div>

            <div className="space-y-1">
              <div className="h-9 flex items-end justify-center font-serif italic text-slate-400 text-sm">
                Sd/-
              </div>
              <div className="border-t border-slate-400 pt-1 font-bold text-slate-900">
                {reportData.chairmanName}
              </div>
              <div className="text-[11px] text-slate-600">
                {reportData.chairmanTitle}
              </div>
            </div>

            <div className="space-y-1">
              <div className="h-9 flex items-end justify-center font-serif italic text-slate-400 text-sm">
                Sd/-
              </div>
              <div className="border-t border-slate-400 pt-1 font-bold text-slate-900">
                {reportData.staffAdvisorName}
              </div>
              <div className="text-[11px] text-slate-600">
                {reportData.staffAdvisorTitle}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalNode, document.body);
};

import {
  MessageSquare,
  FileText,
  Megaphone,
  ListChecks,
  BookOpen,
  Sparkles,
  Scale,
  PenLine,
  Briefcase
} from 'lucide-react';

export const AI_MODE_META = {
  chat: {
    id: 'chat',
    label: 'Ask AI',
    icon: MessageSquare,
    placeholderMl: 'നിങ്ങളുടെ ചോദ്യം ഇവിടെ എഴുതുക...',
    placeholderEn: 'Ask a question...'
  },
  report: {
    id: 'report',
    label: 'Polish Report',
    icon: FileText,
    placeholderMl: 'ഉദാ: ഇന്നലെ ഫൈൻ ആർട്സ് വിംഗ് മീറ്റിംഗ് നടന്നു. 25 പേർ പങ്കെടുത്തു...',
    placeholderEn: 'Paste rough Malayalam, Manglish, or English notes to format into a formal report...'
  },
  notice: {
    id: 'notice',
    label: 'Draft Notice',
    icon: Megaphone,
    placeholderMl: 'ഉദാ: നാളെ 2 മണിക്ക് ഓഡിറ്റോറിയത്തിൽ എല്ലാവരും എത്തണം...',
    placeholderEn: 'Enter a short instruction to turn into a ready-to-share circular...'
  },
  'parse-list': {
    id: 'parse-list',
    label: 'Parse List',
    icon: ListChecks,
    placeholderMl: 'ഉദാ: WhatsApp-ൽ നിന്ന് കോപ്പി ചെയ്ത പേരുകളുടെ ലിസ്റ്റ് ഇവിടെ പേസ്റ്റ് ചെയ്യുക...',
    placeholderEn: 'Paste messy WhatsApp participant list to extract Name, Class, and Chest No / ID...'
  },
  'activity-note': {
    id: 'activity-note',
    label: 'Activity Note',
    icon: PenLine,
    placeholderMl: 'ഉദാ: ഇന്ന് കോളേജിൽ പ്രസംഗ മത്സരത്തിൽ പങ്കെടുത്തു, നല്ല അനുഭവമായിരുന്നു...',
    placeholderEn: 'Write brief notes about what you did to polish into an activity submission...'
  },
  speech: {
    id: 'speech',
    label: 'Prep Coach',
    icon: BookOpen,
    placeholderMl: 'ഉദാ: "സാങ്കേതികവിദ്യയും മൂല്യങ്ങളും" എന്ന വിഷയത്തിൽ 3 മിനിറ്റ് പ്രസംഗത്തിന് outline വേണം...',
    placeholderEn: 'Enter a topic for a speech outline, essay structure, or competition prep tips...'
  },
  criteria: {
    id: 'criteria',
    label: 'Rubric Helper',
    icon: Scale,
    placeholderMl: 'ഉദാ: മലയാളം പ്രസംഗം / മാപ്പിളപ്പാട്ട് / ഉപന്യാസം — വിലയിരുത്തൽ മാനദണ്ഡങ്ങൾ...',
    placeholderEn: 'Enter an event name (e.g., Malayalam Speech, Essay, Quiz) for scoring criteria...'
  },
  feedback: {
    id: 'feedback',
    label: 'Polish Remarks',
    icon: Sparkles,
    placeholderMl: 'ഉദാ: ശബ്ദം നല്ലതാണ്, സമയം കുറച്ച് നീണ്ടു, തുടക്കം കൂടുതൽ ശക്തമാക്കാം...',
    placeholderEn: 'Paste quick judging notes to rewrite into constructive, balanced feedback...'
  },
  summary: {
    id: 'summary',
    label: 'Exec Brief',
    icon: Briefcase,
    placeholderMl: 'ഉദാ: വിവിധ വിംഗുകളിൽ നിന്നുള്ള അപ്‌ഡേറ്റുകൾ ചുരുക്കി പ്രധാന തീരുമാനങ്ങൾ നൽകുക...',
    placeholderEn: 'Paste updates or notes to generate an executive brief with key action items...'
  }
};

export const ROLE_AI_CONFIG = {
  student: {
    title: 'AI Student Guide',
    subtitle: 'Study, Prep & Campus Assistant',
    accentGradient: 'from-[#0F2A4A] to-[#0E7C86]',
    defaultMode: 'chat',
    modes: ['chat', 'activity-note', 'speech'],
    quickPrompts: {
      ml: [
        'എന്റെ ഹാജർ വിവരം കാണിക്കുക',
        'വരുന്ന പ്രോഗ്രാമുകൾ ഏതെല്ലാമാണ്?',
        'അവസാനത്തെ അറിയിപ്പുകൾ എന്തൊക്കെയാണ്?'
      ],
      en: [
        'Show my attendance summary',
        'What are the upcoming programs?',
        'Any recent union notices?'
      ]
    }
  },
  convener: {
    title: 'AI Wing Assistant',
    subtitle: 'Wing Reports, Attendance & Lists',
    accentGradient: 'from-[#0F2A4A] to-[#0E7C86]',
    defaultMode: 'chat',
    modes: ['chat', 'report', 'notice', 'parse-list'],
    quickPrompts: {
      ml: [
        'ഹാജർ കുറവുള്ള വിദ്യാർത്ഥികൾ ആരൊക്കെയാണ്?',
        'വരുന്ന വിംഗ് പ്രോഗ്രാമുകൾ ഏതെല്ലാമാണ്?',
        'അവസാനത്തെ അറിയിപ്പുകൾ കാണിക്കുക'
      ],
      en: [
        'Who has the lowest attendance?',
        'List upcoming wing programs',
        'Show latest notices'
      ]
    }
  },
  executive: {
    title: 'AI Executive Assistant',
    subtitle: 'Union Overview, Minutes & Circulars',
    accentGradient: 'from-[#0F2A4A] to-[#1D4E89]',
    defaultMode: 'chat',
    modes: ['chat', 'report', 'notice', 'parse-list'],
    quickPrompts: {
      ml: [
        'ടീം പോയിന്റ് നില കാണിക്കുക',
        'ഫണ്ട് ബാലൻസ് ചുരുക്കം നൽകുക',
        'എല്ലാ വിംഗുകളിലെയും വരുന്ന പ്രോഗ്രാമുകൾ'
      ],
      en: [
        'Show current team standings',
        'Summarize the union fund balance',
        'List upcoming programs across wings'
      ]
    }
  },
  admin: {
    title: 'AI Admin Copilot',
    subtitle: 'All-Access Analytics & Operations',
    accentGradient: 'from-[#0F2A4A] to-[#0E7C86]',
    defaultMode: 'chat',
    modes: ['chat', 'report', 'notice', 'parse-list'],
    quickPrompts: {
      ml: [
        'ടീം പോയിന്റ് നിലയും റാങ്കും',
        'ഫണ്ട് വരുമാന-ചെലവ് ചുരുക്കം',
        'ഹാജർ കുറവുള്ള വിദ്യാർത്ഥികൾ'
      ],
      en: [
        'Show current team standings',
        'Summarize union fund income & expense',
        'Find students with lowest attendance'
      ]
    }
  },
  leader: {
    title: 'AI Team Leader Assistant',
    subtitle: 'Team Updates, Nominee Lists & Messages',
    accentGradient: 'from-[#0F2A4A] to-[#0D7377]',
    defaultMode: 'chat',
    modes: ['chat', 'notice', 'parse-list', 'report'],
    quickPrompts: {
      ml: [
        'ടീം പോയിന്റ് നില കാണിക്കുക',
        'വരുന്ന പ്രോഗ്രാമുകൾ ഏതെല്ലാമാണ്?',
        'അവസാനത്തെ അറിയിപ്പുകൾ എന്തൊക്കെയാണ്?'
      ],
      en: [
        'Check current team standings',
        'What are the upcoming programs?',
        'Show recent notices'
      ]
    }
  },
  judge: {
    title: 'AI Judge Assistant',
    subtitle: 'Rubrics, Schedule & Judging Remarks',
    accentGradient: 'from-[#1E293B] to-[#0E7C86]',
    defaultMode: 'criteria',
    modes: ['chat', 'criteria', 'feedback'],
    quickPrompts: {
      ml: [
        'വരുന്ന പ്രോഗ്രാമുകളുടെ ഷെഡ്യൂൾ',
        'അവസാനത്തെ അറിയിപ്പുകൾ കാണിക്കുക'
      ],
      en: [
        'Show upcoming program schedule',
        'Show latest union notices'
      ]
    }
  },
  director: {
    title: 'AI Director Advisor',
    subtitle: 'Leadership Insights, Standings & Briefs',
    accentGradient: 'from-[#0F2A4A] to-[#334155]',
    defaultMode: 'chat',
    modes: ['chat', 'summary', 'notice', 'report'],
    quickPrompts: {
      ml: [
        'യൂണിയൻ ഫണ്ട് ചുരുക്കം നൽകുക',
        'ടീം പോയിന്റ് നില കാണിക്കുക',
        'ഹാജർ കുറവുള്ള വിദ്യാർത്ഥികൾ'
      ],
      en: [
        'Summarize union fund balance',
        'Show current team standings',
        'List upcoming programs'
      ]
    }
  }
};

export function getAIConfigForRole(role = 'student') {
  const normalized = String(role || 'student').toLowerCase().trim();
  const base = ROLE_AI_CONFIG[normalized] || ROLE_AI_CONFIG.student;
  return {
    role: normalized,
    ...base,
    modeItems: base.modes.map((id) => AI_MODE_META[id]).filter(Boolean)
  };
}

import {
  Home,
  Folder,
  Calendar,
  Trophy,
  User,
  Users,
  ClipboardCheck,
  Award,
  Scale,
  MoreHorizontal,
  BarChart3
} from 'lucide-react';

/**
 * Canonical Role-Based Navigation & Feature Ownership Config
 *
 * Golden Rule: EVERY FEATURE LIVES IN EXACTLY ONE PLACE.
 * - Max 5 items per role on BottomBar (<768px) and Sidebar (>=768px), in identical order.
 * - Each feature ID appears in strictly ONE tab per role (verified by validateNavigationConfig).
 * - Notices & notifications live ONLY in the header bell across every role.
 */

export const ROLES = {
  STUDENT: 'student',
  CONVENER: 'convener', // Wing member
  EXECUTIVE: 'executive', // Chairman / Secretary (apex executive committee)
  ADMIN: 'admin',
  LEADER: 'leader', // Summit team leader
  JUDGE: 'judge',
  DIRECTOR: 'director'
};

export const ROLE_PRIORITY = [
  ROLES.ADMIN,
  ROLES.DIRECTOR,
  ROLES.EXECUTIVE,
  ROLES.CONVENER,
  ROLES.JUDGE,
  ROLES.LEADER,
  ROLES.STUDENT
];

export const ROLE_LABELS = {
  [ROLES.STUDENT]: { en: 'Student', ml: 'വിദ്യാർത്ഥി' },
  [ROLES.CONVENER]: { en: 'Sub committee member', ml: 'സബ് കമ്മിറ്റി അംഗം' },
  [ROLES.EXECUTIVE]: { en: 'Executive council', ml: 'എക്സിക്യൂട്ടീവ്' },
  [ROLES.DIRECTOR]: { en: 'Union Director', ml: 'യൂണിയൻ ഡയറക്ടർ' },
  [ROLES.ADMIN]: { en: 'Admin', ml: 'അഡ്മിൻ' },
  [ROLES.LEADER]: { en: 'Team leader', ml: 'ടീം ലീഡർ' },
  [ROLES.JUDGE]: { en: 'Judge', ml: 'ജഡ്ജ്' }
};

export const ROLE_NAV_CONFIG = {
  [ROLES.STUDENT]: {
    defaultTab: 'home',
    bellFeature: 'notices_notifications',
    tabs: [
      {
        id: 'home',
        label: 'Home',
        labelMl: 'ഹോം',
        icon: Home,
        features: ['student_greeting', 'next_up_program', 'coming_up_preview', 'union_leaders_preview', 'your_wings_preview']
      },
      {
        id: 'wings',
        label: 'Sub committees',
        labelMl: 'സബ് കമ്മിറ്റികൾ',
        icon: Folder,
        segments: [
          { id: 'wings', label: 'Sub committees', labelMl: 'സബ് കമ്മിറ്റികൾ' },
          { id: 'leaders', label: 'Leaders', labelMl: 'ഭാരവാഹികൾ' }
        ],
        features: ['wings_directory', 'wing_detail', 'leaders_directory']
      },
      {
        id: 'programs',
        label: 'Programs',
        labelMl: 'പരിപാടികൾ',
        icon: Calendar,
        segments: [
          { id: 'upcoming', label: 'Upcoming', labelMl: 'വരാനിരിക്കുന്നവ' },
          { id: 'my_programs', label: 'My programs', labelMl: 'എന്റെ പരിപാടികൾ' },
          { id: 'summit', label: 'Summit', labelMl: 'സമ്മിറ്റ്' }
        ],
        features: ['programs_upcoming', 'programs_mine', 'summit_student']
      },
      {
        id: 'activity',
        label: 'Activity',
        labelMl: 'പ്രവർത്തനങ്ങൾ',
        icon: Award,
        segments: [
          { id: 'requests', label: 'My activities', labelMl: 'പ്രവർത്തനങ്ങൾ' },
          { id: 'prizes', label: 'Prizes', labelMl: 'സമ്മാനങ്ങൾ' }
        ],
        features: ['student_activity_requests', 'medal_counts', 'prizes_list', 'certificates_download']
      },
      {
        id: 'me',
        label: 'Me',
        labelMl: 'ഞാൻ',
        icon: User,
        features: [
          'profile',
          'achievements',
          'student_fund_receipts',
          'role_switcher',
          'settings_language',
          'settings_dark_mode',
          'settings_reduce_motion',
          'settings_change_password',
          'logout'
        ]
      }
    ]
  },

  [ROLES.CONVENER]: {
    defaultTab: 'home',
    bellFeature: 'notices_notifications',
    tabs: [
      {
        id: 'home',
        label: 'Home',
        labelMl: 'ഹോം',
        icon: Home,
        features: ['convener_greeting', 'my_wing_snapshot', 'next_wing_program']
      },
      {
        id: 'my_wing',
        label: 'My sub committee',
        labelMl: 'എന്റെ സബ് കമ്മിറ്റി',
        icon: Folder,
        badgeKey: 'pendingJoinRequests',
        features: ['wing_members', 'wing_notices', 'wing_join_requests']
      },
      {
        id: 'programs',
        label: 'Programs',
        labelMl: 'പരിപാടികൾ',
        icon: Calendar,
        features: ['manage_wing_programs', 'program_detail_hub', 'spot_registration', 'program_attendance']
      },
      {
        id: 'results',
        label: 'Results',
        labelMl: 'ഫലങ്ങൾ',
        icon: Trophy,
        badgeKey: 'resultsDue',
        features: ['enter_wing_results', 'publish_wing_results']
      },
      {
        id: 'me',
        label: 'Me',
        labelMl: 'ഞാൻ',
        icon: User,
        features: [
          'profile',
          'treasurer_finance',
          'role_switcher',
          'settings_language',
          'settings_dark_mode',
          'settings_reduce_motion',
          'settings_change_password',
          'logout'
        ]
      }
    ]
  },

  [ROLES.EXECUTIVE]: {
    defaultTab: 'home',
    bellFeature: 'notices_notifications',
    tabs: [
      {
        id: 'home',
        label: 'Home',
        labelMl: 'ഹോം',
        icon: Home,
        features: ['executive_greeting', 'executive_needs_attention', 'union_snapshot']
      },
      {
        id: 'my_wing',
        label: 'My sub committee',
        labelMl: 'സബ് കമ്മിറ്റികൾ',
        icon: Folder,
        badgeKey: 'pendingJoinRequests',
        features: ['all_wings_directory_edit', 'wing_join_requests', 'wing_notices']
      },
      {
        id: 'programs',
        label: 'Programs',
        labelMl: 'പരിപാടികൾ',
        icon: Calendar,
        features: ['all_wings_programs_manage', 'program_detail_hub', 'spot_registration', 'program_attendance']
      },
      {
        id: 'results',
        label: 'Results',
        labelMl: 'ഫലങ്ങൾ',
        icon: Trophy,
        badgeKey: 'resultsDue',
        features: ['all_wings_results_publish']
      },
      {
        id: 'me',
        label: 'Me',
        labelMl: 'ഞാൻ',
        icon: User,
        features: [
          'profile',
          'treasurer_fund_book',
          'role_switcher',
          'settings_language',
          'settings_dark_mode',
          'settings_reduce_motion',
          'settings_change_password',
          'logout'
        ]
      }
    ]
  },

  [ROLES.ADMIN]: {
    defaultTab: 'home',
    bellFeature: 'notices_notifications',
    tabs: [
      {
        id: 'home',
        label: 'Home',
        labelMl: 'ഹോം',
        icon: Home,
        features: ['admin_greeting', 'admin_needs_attention', 'admin_fund_readonly']
      },
      {
        id: 'people',
        label: 'People',
        labelMl: 'അംഗങ്ങൾ',
        icon: Users,
        segments: [
          { id: 'students', label: 'Students', labelMl: 'വിദ്യാർത്ഥികൾ' },
          { id: 'office_bearers', label: 'Office bearers', labelMl: 'ഭാരവാഹികൾ' }
        ],
        features: ['students_directory', 'students_import', 'user_accounts', 'office_bearers']
      },
      {
        id: 'wings',
        label: 'Sub committees',
        labelMl: 'സബ് കമ്മിറ്റികൾ',
        icon: Folder,
        features: ['admin_wings_manage', 'admin_council_minutes']
      },
      {
        id: 'programs',
        label: 'Programs',
        labelMl: 'പരിപാടികൾ',
        icon: Calendar,
        features: ['admin_programs_all', 'admin_summit_manage', 'admin_attendance', 'admin_marks', 'admin_certificates']
      },
      {
        id: 'more',
        label: 'More',
        labelMl: 'കൂടുതൽ',
        icon: MoreHorizontal,
        features: [
          'admin_reports',
          'admin_notices',
          'permissions_matrix',
          'admin_settings',
          'audit_log',
          'current_session',
          'settings_language',
          'settings_dark_mode',
          'settings_reduce_motion',
          'logout'
        ]
      }
    ]
  },

  [ROLES.LEADER]: {
    defaultTab: 'home',
    bellFeature: 'notices_notifications',
    tabs: [
      {
        id: 'home',
        label: 'Home',
        labelMl: 'ഹോം',
        icon: Home,
        features: ['leader_greeting', 'team_next_up', 'team_standing_preview']
      },
      {
        id: 'schedule',
        label: 'Schedule',
        labelMl: 'ഷെഡ്യൂൾ',
        icon: Calendar,
        features: ['team_schedule']
      },
      {
        id: 'attendance',
        label: 'Attendance',
        labelMl: 'ഹാജർ',
        icon: ClipboardCheck,
        features: ['summit_attendance']
      },
      {
        id: 'team',
        label: 'Team',
        labelMl: 'ടീം',
        icon: Users,
        features: ['team_members', 'team_nominations']
      },
      {
        id: 'results',
        label: 'Results',
        labelMl: 'ഫലങ്ങൾ',
        icon: Trophy,
        features: ['summit_results', 'summit_marks', 'team_standings']
      }
    ]
  },

  [ROLES.JUDGE]: {
    defaultTab: 'home',
    bellFeature: 'notices_notifications',
    tabs: [
      {
        id: 'home',
        label: 'Home',
        labelMl: 'ഹോം',
        icon: Home,
        features: ['judge_greeting', 'assigned_next_up']
      },
      {
        id: 'programs',
        label: 'Programs',
        labelMl: 'പരിപാടികൾ',
        icon: Calendar,
        features: ['assigned_programs_list']
      },
      {
        id: 'marks',
        label: 'Marks',
        labelMl: 'മാർക്കുകൾ',
        icon: Scale,
        badgeKey: 'pendingEvaluations',
        features: ['mark_entry', 'submitted_evaluations']
      },
      {
        id: 'me',
        label: 'Me',
        labelMl: 'ഞാൻ',
        icon: User,
        features: [
          'profile',
          'role_switcher',
          'settings_language',
          'settings_dark_mode',
          'settings_reduce_motion',
          'settings_change_password',
          'logout'
        ]
      }
    ]
  },

  [ROLES.DIRECTOR]: {
    defaultTab: 'overview',
    bellFeature: 'notices_notifications',
    tabs: [
      {
        id: 'overview',
        label: 'Overview',
        labelMl: 'അവലോകനം',
        icon: Home,
        features: ['director_kpis', 'director_posters']
      },
      {
        id: 'insights',
        label: 'Insights',
        labelMl: 'നിരീക്ഷണം',
        icon: BarChart3,
        features: ['director_insights_classes', 'director_insights_union', 'director_insights_wings']
      },
      {
        id: 'requests',
        label: 'Requests',
        labelMl: 'അപേക്ഷകൾ',
        icon: ClipboardCheck,
        badgeKey: 'pendingRequests',
        features: ['director_activity_requests']
      },
      {
        id: 'calendar',
        label: 'Calendar',
        labelMl: 'കലണ്ടർ',
        icon: Calendar,
        features: ['wing_calendar_schedule']
      },
      {
        id: 'people',
        label: 'People',
        labelMl: 'അംഗങ്ങൾ',
        icon: Users,
        features: ['director_student_participation', 'director_officials']
      }
    ]
  }
};

export const getTabsForRole = (role) => {
  const normalized = String(role || ROLES.STUDENT).toLowerCase();
  return ROLE_NAV_CONFIG[normalized]?.tabs || ROLE_NAV_CONFIG[ROLES.STUDENT].tabs;
};

export const getDefaultTabForRole = (role) => {
  const normalized = String(role || ROLES.STUDENT).toLowerCase();
  return ROLE_NAV_CONFIG[normalized]?.defaultTab || 'home';
};

export const getHighestRole = (availableRoles = [], fallbackRole = ROLES.STUDENT) => {
  if (!Array.isArray(availableRoles) || availableRoles.length === 0) {
    return fallbackRole;
  }
  const normalized = availableRoles.map((r) => String(r).toLowerCase());
  for (const r of ROLE_PRIORITY) {
    if (normalized.includes(r)) return r;
  }
  return normalized[0] || fallbackRole;
};

export const getFeatureTab = (role, featureId) => {
  const tabs = getTabsForRole(role);
  return tabs.find((tab) => Array.isArray(tab.features) && tab.features.includes(featureId))?.id || null;
};

/**
 * Runtime integrity check to guarantee max 5 tabs per role and zero duplicate features.
 */
export const validateNavigationConfig = () => {
  const issues = [];
  for (const [role, config] of Object.entries(ROLE_NAV_CONFIG)) {
    if (config.tabs.length > 5) {
      issues.push(`Role "${role}" exceeds max 5 tabs (${config.tabs.length}).`);
    }
    const seenFeatures = new Map();
    const seenIds = new Set();
    for (const tab of config.tabs) {
      if (seenIds.has(tab.id)) {
        issues.push(`Role "${role}" has duplicate tab id "${tab.id}".`);
      }
      seenIds.add(tab.id);
      for (const feat of tab.features || []) {
        if (seenFeatures.has(feat)) {
          issues.push(`Role "${role}" duplicates feature "${feat}" in "${seenFeatures.get(feat)}" and "${tab.id}".`);
        } else {
          seenFeatures.set(feat, tab.id);
        }
      }
    }
  }
  return { valid: issues.length === 0, issues };
};

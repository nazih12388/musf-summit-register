import React, { useState, useMemo } from 'react';
import {
  Wallet,
  BarChart3,
  Bell,
  ShieldCheck,
  Award,
  Image,
  SlidersHorizontal,
  Clock,
  LogOut,
  Moon,
  Sun,
  Globe,
  Plus,
  Trash2,
  RotateCcw,
  FileText,
  BookOpen
} from 'lucide-react';
import {
  Hero,
  Card,
  ListRow,
  Tag,
  SectionHeader,
  SegmentedControl,
  DataTable,
  Sheet,
  EmptyState,
  PosterSlider
} from '@/components/ui';
import { useReducedMotionPreference } from '@/utils/motion';
import { useLanguage } from '../../context/LanguageContext';
import {
  DEFAULT_POSITIONS,
  DEFAULT_PERMISSIONS_MATRIX,
  PERMISSION_DEFINITIONS
} from '../../config/permissions';
import { FinanceConsole } from '../finance/FinanceConsole';
import { UnionFundAccountBook } from '../fund/UnionFundAccountBook';
import { AttendanceAndSpotReport } from '../wing/AttendanceAndSpotReport';
import { NoticesManagement } from './NoticesManagement';
import { BannerSlideManagerModal } from '../common/BannerSlideManagerModal';
import { OfficialMalayalamReportModal } from '../reports/OfficialMalayalamReportModal';
import { ClassWiseActivityReportModal } from '../reports/ClassWiseActivityReportModal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { BackupDataCard } from './BackupDataCard';
import { isEmulatorMode } from '../../services/firebase';

const SCOPE_OPTIONS_WING = [
  { id: 'off', label: 'Off', value: false },
  { id: 'own_wing', label: 'Own sub committee', value: 'own_wing' },
  { id: 'all', label: 'All', value: 'all' }
];

const SCOPE_OPTIONS_BOOL = [
  { id: 'off', label: 'Off', value: false },
  { id: 'on', label: 'Enabled', value: true }
];

function isWingCapableKey(key) {
  return ![
    'overrideLockedAttendance',
    'editAllWings'
  ].includes(key);
}

export const AdminMoreScreen = ({
  initialSubView = null,
  currentUser,
  wings = [],
  wingPrograms = [],
  students = [],
  banners = [],
  auditLogs = [],
  settings = {},
  isDark,
  setIsDark,
  actorName = 'admin',
  onAddBanner,
  onDeleteBanner,
  onUpdateSettings,
  onUpdatePermissionsMatrix,
  onUpdatePositions,
  onLoadMoreAuditLogs,
  onLogout
}) => {
  const { tr, lang, toggleLanguage } = useLanguage();
  const { reduceMotion, toggleReduceMotion } = useReducedMotionPreference();

  const [subView, setSubView] = useState(initialSubView);
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);

  // Reports modals
  const [malayalamReportOpen, setMalayalamReportOpen] = useState(false);
  const [classReportOpen, setClassReportOpen] = useState(false);

  // Home content / Banner manager modal
  const [bannerModalOpen, setBannerModalOpen] = useState(false);

  // Positions management state
  const positionsList = useMemo(
    () => (Array.isArray(settings?.positions) && settings.positions.length > 0 ? settings.positions : DEFAULT_POSITIONS),
    [settings?.positions]
  );
  const [addPosOpen, setAddPosOpen] = useState(false);
  const [posForm, setPosForm] = useState({ name: '', category: 'wing' });

  // Permissions matrix editor state
  const [selectedPosKey, setSelectedPosKey] = useState('treasurer');
  const [matrixDraft, setMatrixDraft] = useState(
    () => settings?.permissionsMatrix || DEFAULT_PERMISSIONS_MATRIX
  );
  const [matrixSavedToast, setMatrixSavedToast] = useState('');

  // Settings draft
  const [academicYearDraft, setAcademicYearDraft] = useState(settings?.academicYear || '2026–2027');
  const [openingBalanceDraft, setOpeningBalanceDraft] = useState(
    () =>
      settings?.fundOpeningBalance !== undefined && settings?.fundOpeningBalance !== null
        ? settings.fundOpeningBalance
        : (isEmulatorMode ? 25000 : 0)
  );
  const [activityScaleDraft, setActivityScaleDraft] = useState(() => ({
    College: settings?.activityPointsScale?.College ?? 5,
    District: settings?.activityPointsScale?.District ?? 10,
    State: settings?.activityPointsScale?.State ?? 15,
    National: settings?.activityPointsScale?.National ?? 20,
    Other: settings?.activityPointsScale?.Other ?? 5
  }));

  React.useEffect(() => {
    if (settings?.fundOpeningBalance !== undefined && settings?.fundOpeningBalance !== null) {
      setOpeningBalanceDraft(settings.fundOpeningBalance);
    }
  }, [settings?.fundOpeningBalance]);

  React.useEffect(() => {
    if (settings?.activityPointsScale) {
      setActivityScaleDraft({
        College: settings.activityPointsScale.College ?? 5,
        District: settings.activityPointsScale.District ?? 10,
        State: settings.activityPointsScale.State ?? 15,
        National: settings.activityPointsScale.National ?? 20,
        Other: settings.activityPointsScale.Other ?? 5
      });
    }
  }, [settings?.activityPointsScale]);

  const [settingsSavedToast, setSettingsSavedToast] = useState('');

  const localDark = isDark !== undefined ? isDark : document.documentElement.classList.contains('dark');

  const handleToggleDark = () => {
    const next = !localDark;
    if (typeof setIsDark === 'function') {
      setIsDark(next);
    } else if (next) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('musf_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('musf_theme', 'light');
    }
  };

  // Subview: Union Account Book & Statement
  if (subView === 'account' || subView === 'ledger') {
    return (
      <div className="space-y-6 pb-8 select-none">
        <Hero
          variant="inner"
          hasOverlap={false}
          title={tr('Union Treasury & Account Book', 'യൂണിയൻ അക്കൗണ്ട് ബുക്ക്')}
          subtitle={tr('Opening balance, student fees, receipts, running ledger & statements', 'വരവ്-ചെലവ് ലെഡ്ജറും ഔദ്യോഗിക സ്റ്റേറ്റ്‌മെന്റും')}
          onBack={() => setSubView(null)}
        />
        <div className="px-4 sm:px-6">
          <UnionFundAccountBook />
        </div>
      </div>
    );
  }

  // Subview: Finance
  if (subView === 'finance') {
    return <FinanceConsole onBack={() => setSubView(null)} />;
  }

  // Subview: Notices
  if (subView === 'notices') {
    return (
      <div className="space-y-6 pb-8 select-none">
        <Hero
          variant="inner"
          hasOverlap={false}
          title={tr('Notices & broadcasts', 'അറിയിപ്പുകൾ')}
          subtitle={tr('Publish notices & circulars to sub committees or all students', 'യൂണിയൻ അറിയിപ്പുകൾ നൽകുക')}
          onBack={() => setSubView(null)}
        />
        <div className="px-4 sm:px-6">
          <NoticesManagement />
        </div>
      </div>
    );
  }

  // Subview: Reports
  if (subView === 'reports') {
    return (
      <div className="space-y-6 pb-8 select-none">
        <Hero
          variant="inner"
          hasOverlap={false}
          title={tr('Reports & exports', 'റിപ്പോർട്ടുകൾ')}
          subtitle={tr('Spot vs Online registration, attendance & official reports', 'അറ്റൻഡൻസ് & ഔദ്യോഗിക റിപ്പോർട്ടുകൾ')}
          onBack={() => setSubView(null)}
        />

        <div className="px-4 sm:px-6 space-y-6">
          <div className="space-y-2.5">
            <SectionHeader title={tr('Official union reports', 'ഔദ്യോഗിക റിപ്പോർട്ടുകൾ')} />
            <Card noPadding divided>
              <ListRow
                icon={FileText}
                iconTone="teal"
                title={tr('Official Malayalam half-year report', 'ഔദ്യോഗിക മലയാളം റിപ്പോർട്ട്')}
                subtitle={tr('Printable bilingual activity & achievements dossier', 'പ്രിന്റ് ചെയ്യാവുന്ന റിപ്പോർട്ട്')}
                onClick={() => setMalayalamReportOpen(true)}
              />
              <ListRow
                icon={BarChart3}
                iconTone="amber"
                title={tr('Class-wise activity report', 'ക്ലാസ് അടിസ്ഥാനത്തിലുള്ള റിപ്പോർട്ട്')}
                subtitle={tr('Student participation & Excel export by class', 'ക്ലാസ് തിരിച്ചുള്ള വിവരങ്ങൾ')}
                onClick={() => setClassReportOpen(true)}
              />
            </Card>
          </div>

          <div className="space-y-2.5">
            <SectionHeader title={tr('Program spot vs online & attendance', 'പ്രോഗ്രാം & അറ്റൻഡൻസ് റിപ്പോർട്ട്')} />
            <AttendanceAndSpotReport
              wingPrograms={wingPrograms}
              wings={wings}
              students={students}
            />
          </div>
        </div>

        <OfficialMalayalamReportModal
          isOpen={malayalamReportOpen}
          onClose={() => setMalayalamReportOpen(false)}
        />
        <ClassWiseActivityReportModal
          isOpen={classReportOpen}
          onClose={() => setClassReportOpen(false)}
        />
      </div>
    );
  }

  // Subview: Permissions Matrix
  if (subView === 'permissions') {
    const activePosPerms =
      matrixDraft[selectedPosKey] || DEFAULT_PERMISSIONS_MATRIX[selectedPosKey] || {};

    const setPermValue = (key, value) => {
      setMatrixDraft((prev) => ({
        ...prev,
        [selectedPosKey]: {
          ...(prev[selectedPosKey] || DEFAULT_PERMISSIONS_MATRIX[selectedPosKey] || {}),
          [key]: value
        }
      }));
    };

    const handleSaveMatrix = () => {
      onUpdatePermissionsMatrix?.(matrixDraft, actorName);
      setMatrixSavedToast('Permissions matrix saved to Firestore');
      setTimeout(() => setMatrixSavedToast(''), 2500);
    };

    const handleResetDefaults = () => {
      setMatrixDraft(DEFAULT_PERMISSIONS_MATRIX);
      onUpdatePermissionsMatrix?.(DEFAULT_PERMISSIONS_MATRIX, actorName);
      setMatrixSavedToast('Reset to default role permissions');
      setTimeout(() => setMatrixSavedToast(''), 2500);
    };

    return (
      <div className="space-y-6 pb-8 select-none">
        <Hero
          variant="inner"
          hasOverlap={false}
          title={tr('Permissions matrix', 'അനുമതികൾ')}
          subtitle={tr('Configure role-based capabilities across sub committees and payments', 'ഓരോ പദവിയുടെയും അധികാരങ്ങൾ ക്രമീകരിക്കുക')}
          onBack={() => setSubView(null)}
          action={
            <button
              type="button"
              onClick={handleSaveMatrix}
              className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-white text-[#0E7C86] text-[13px] font-medium cursor-pointer"
            >
              Save
            </button>
          }
        />

        <div className="px-4 sm:px-6 space-y-5">
          {matrixSavedToast && (
            <div className="px-4 py-3 rounded-[12px] bg-[#E0F2F1] text-[#0E7C86] text-[13px] font-medium">
              {matrixSavedToast}
            </div>
          )}

          {/* Role selector pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {[
              ...positionsList.filter((p) => p.id !== 'admin'),
              { id: 'student', name: 'Student' }
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPosKey(p.id)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-[10px] text-xs font-medium whitespace-nowrap cursor-pointer ${
                  selectedPosKey === p.id
                    ? 'bg-[#0E7C86] text-white'
                    : 'bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08] text-slate-700 dark:text-slate-300'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>

          <Card noPadding divided>
            {PERMISSION_DEFINITIONS.map((def) => {
              const currentVal = activePosPerms[def.key];
              const isWingCapable = isWingCapableKey(def.key) && selectedPosKey !== 'student';
              const options = isWingCapable ? SCOPE_OPTIONS_WING : SCOPE_OPTIONS_BOOL;

              return (
                <div
                  key={def.key}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-[14px] font-medium text-[#0F2A4A] dark:text-slate-100">
                      {def.label}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Key: {def.key}
                    </div>
                  </div>
                  <div className="inline-flex rounded-[10px] bg-slate-100 dark:bg-white/[0.06] p-1 gap-1 shrink-0 self-start sm:self-auto">
                    {options.map((opt) => {
                      const isActive =
                        opt.value === false
                          ? !currentVal
                          : opt.value === true
                          ? currentVal === true || currentVal === 'all'
                          : currentVal === opt.value || (opt.value === 'all' && currentVal === true);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPermValue(def.key, opt.value)}
                          className={`min-h-[34px] px-3 rounded-[8px] text-xs font-medium cursor-pointer transition ${
                            isActive
                              ? 'bg-[#0E7C86] text-white'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </Card>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleSaveMatrix}
              className="flex-1 min-h-[44px] py-2.5 px-4 rounded-[10px] bg-[#0E7C86] text-white text-[13px] font-medium cursor-pointer"
            >
              Save permissions matrix
            </button>
            <button
              type="button"
              onClick={handleResetDefaults}
              className="min-h-[44px] px-4 py-2.5 rounded-[10px] border border-[#E2E8F0] dark:border-white/[0.1] text-slate-600 dark:text-slate-300 text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reset defaults
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Subview: Positions Manager
  if (subView === 'positions') {
    const handleCreatePosition = (e) => {
      e.preventDefault();
      const trimmed = posForm.name.trim();
      if (!trimmed) return;
      const slug = trimmed
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '');
      if (!slug || positionsList.some((p) => p.id === slug)) return;

      const next = [
        ...positionsList,
        {
          id: slug,
          name: trimmed,
          category: posForm.category,
          isDefault: false,
          order: positionsList.length + 1
        }
      ];
      onUpdatePositions?.(next, actorName);
      setPosForm({ name: '', category: 'wing' });
      setAddPosOpen(false);
    };

    const handleDeletePosition = (id) => {
      const next = positionsList.filter((p) => p.id !== id);
      onUpdatePositions?.(next, actorName);
    };

    return (
      <div className="space-y-6 pb-8 select-none">
        <Hero
          variant="inner"
          hasOverlap={false}
          title={tr('Positions', 'പദവികൾ')}
          subtitle={tr('Official union council & sub committee roles (includes Treasurer)', 'ഭാരവാഹി പദവികൾ')}
          onBack={() => setSubView(null)}
          action={
            <button
              type="button"
              onClick={() => setAddPosOpen(true)}
              className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-white/15 hover:bg-white/25 text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add position</span>
            </button>
          }
        />

        <div className="px-4 sm:px-6 space-y-4">
          <SectionHeader title="Active union positions" count={positionsList.length} />
          <Card noPadding divided>
            {positionsList.map((pos, idx) => (
              <ListRow
                key={pos.id}
                icon={Award}
                iconTone={pos.category === 'executive' ? 'amber' : 'teal'}
                title={pos.name}
                subtitle={`Category: ${pos.category} • Key: ${pos.id}`}
                statusBadge={
                  pos.isDefault ? <Tag variant="grey">Default</Tag> : <Tag variant="teal">Custom</Tag>
                }
                showChevron={false}
                action={
                  !pos.isDefault ? (
                    <button
                      type="button"
                      onClick={() => handleDeletePosition(pos.id)}
                      className="p-2 rounded-[8px] text-[#DC2626] cursor-pointer"
                      title="Delete custom position"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  ) : null
                }
                index={idx}
              />
            ))}
          </Card>
        </div>

        <Sheet isOpen={addPosOpen} onClose={() => setAddPosOpen(false)} title="Add union position">
          <form onSubmit={handleCreatePosition} className="space-y-3 text-[13px]">
            <input
              type="text"
              required
              value={posForm.name}
              onChange={(e) => setPosForm({ ...posForm, name: e.target.value })}
              placeholder="Position title (e.g. Media Coordinator)"
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
            />
            <SegmentedControl
              layoutIdPrefix="posCatSeg"
              value={posForm.category}
              onChange={(val) => setPosForm({ ...posForm, category: val })}
              options={[
                { id: 'wing', label: 'Sub committee scoped' },
                { id: 'executive', label: 'Executive (All sub committees)' }
              ]}
            />
            <button
              type="submit"
              className="w-full min-h-[44px] py-2.5 rounded-[10px] bg-[#0E7C86] text-white font-medium cursor-pointer"
            >
              Add position
            </button>
          </form>
        </Sheet>
      </div>
    );
  }

  // Subview: Home Content / Posters
  if (subView === 'home_content') {
    return (
      <div className="space-y-6 pb-8 select-none">
        <Hero
          variant="inner"
          hasOverlap={false}
          title={tr('Home content & posters', 'ഹോം പോസ്റ്ററുകൾ')}
          subtitle={tr('Manage student & union home page slides', 'ബാനർ സ്ലൈഡുകൾ നിയന്ത്രിക്കുക')}
          onBack={() => setSubView(null)}
          action={
            <button
              type="button"
              onClick={() => setBannerModalOpen(true)}
              className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-white/15 hover:bg-white/25 text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Manage posters</span>
            </button>
          }
        />

        <div className="px-4 sm:px-6 space-y-5">
          {banners.length === 0 ? (
            <EmptyState
              icon={Image}
              title="No home posters uploaded yet"
              subtitle="Add event posters or union circulars to feature in Settings & Home"
              actionLabel="Upload poster"
              onAction={() => setBannerModalOpen(true)}
            />
          ) : (
            <PosterSlider banners={banners} />
          )}
        </div>

        <BannerSlideManagerModal
          isOpen={bannerModalOpen}
          onClose={() => setBannerModalOpen(false)}
          banners={banners}
          onAddBanner={onAddBanner}
          onDeleteBanner={onDeleteBanner}
          wings={wings}
          currentUser={currentUser}
        />
      </div>
    );
  }

  // Subview: Settings
  if (subView === 'settings') {
    const handleSaveYear = (e) => {
      e.preventDefault();
      onUpdateSettings?.({ academicYear: academicYearDraft.trim() || '2026–2027' }, actorName);
      setSettingsSavedToast('Settings saved');
      setTimeout(() => setSettingsSavedToast(''), 2500);
    };

    const handleSaveOpeningBalance = (e) => {
      e.preventDefault();
      const num = Number(openingBalanceDraft);
      const val = isNaN(num) || num < 0 ? 0 : num;
      onUpdateSettings?.({ fundOpeningBalance: val }, actorName);
      setSettingsSavedToast(
        tr(
          `Opening balance updated to ₹${val.toLocaleString('en-IN')}`,
          `ഓപ്പണിംഗ് ബാലൻസ് ₹${val.toLocaleString('en-IN')} ആയി മാറ്റി`
        )
      );
      setTimeout(() => setSettingsSavedToast(''), 2500);
    };

    const handleSaveActivityScale = (e) => {
      e.preventDefault();
      const cleaned = {
        College: Math.max(0, Number(activityScaleDraft.College) || 0),
        District: Math.max(0, Number(activityScaleDraft.District) || 0),
        State: Math.max(0, Number(activityScaleDraft.State) || 0),
        National: Math.max(0, Number(activityScaleDraft.National) || 0),
        Other: Math.max(0, Number(activityScaleDraft.Other) || 0)
      };
      onUpdateSettings?.({ activityPointsScale: cleaned }, actorName);
      setSettingsSavedToast('Activity points scale saved');
      setTimeout(() => setSettingsSavedToast(''), 2500);
    };

    return (
      <div className="space-y-6 pb-8 select-none">
        <Hero
          variant="inner"
          hasOverlap={false}
          title={tr('Settings', 'ക്രമീകരണങ്ങൾ')}
          subtitle={tr('Academic session, language & theme', 'അക്കാദമിക് വർഷവും തീമും')}
          onBack={() => setSubView(null)}
        />

        <div className="px-4 sm:px-6 space-y-5">
          {settingsSavedToast && (
            <div className="px-4 py-3 rounded-[12px] bg-[#E0F2F1] text-[#0E7C86] text-[13px] font-medium">
              {settingsSavedToast}
            </div>
          )}

          <BackupDataCard
            settings={settings}
            onUpdateSettings={onUpdateSettings}
            actorName={actorName}
          />

          <Card>
            <form onSubmit={handleSaveYear} className="space-y-3 text-[13px]">
              <label className="block font-medium text-[#0F2A4A] dark:text-slate-100">
                Active academic year
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={academicYearDraft}
                  onChange={(e) => setAcademicYearDraft(e.target.value)}
                  className="flex-1 px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1]"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-[10px] bg-[#0E7C86] text-white font-medium cursor-pointer"
                >
                  Save
                </button>
              </div>
            </form>
          </Card>

          <Card>
            <form onSubmit={handleSaveOpeningBalance} className="space-y-3 text-[13px]">
              <div className="flex items-center justify-between">
                <label className="block font-medium text-[#0F2A4A] dark:text-slate-100">
                  {tr('Union Fund Opening Balance (₹)', 'യൂണിയൻ ഫണ്ട് ഓപ്പണിംഗ് ബാലൻസ് (₹)')}
                </label>
                <span className="text-xs text-slate-400">Audited starting reserve</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={openingBalanceDraft}
                  onChange={(e) => setOpeningBalanceDraft(e.target.value)}
                  className="flex-1 px-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1] font-mono font-bold"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-[10px] bg-[#0E7C86] text-white font-medium cursor-pointer"
                >
                  Save
                </button>
              </div>
            </form>
          </Card>

          <Card>
            <form onSubmit={handleSaveActivityScale} className="space-y-3 text-[13px]">
              <div className="flex items-center justify-between gap-2">
                <label className="block font-medium text-[#0F2A4A] dark:text-slate-100">
                  Activity points scale (Union director defaults)
                </label>
                <span className="text-xs text-slate-400">Pre-suggested points</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {['College', 'District', 'State', 'National', 'Other'].map((lvl) => (
                  <div key={lvl}>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      {lvl}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={activityScaleDraft[lvl]}
                      onChange={(e) =>
                        setActivityScaleDraft((prev) => ({ ...prev, [lvl]: e.target.value }))
                      }
                      className="w-full px-3 py-2 min-h-[40px] rounded-[10px] bg-white dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-white/[0.1] font-mono font-semibold"
                    />
                  </div>
                ))}
              </div>
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-[10px] bg-[#0E7C86] text-white font-medium cursor-pointer"
              >
                Save points scale
              </button>
            </form>
          </Card>

          <Card noPadding divided>
            <ListRow
              icon={Globe}
              iconTone="teal"
              title={tr('Language', 'ഭാഷ')}
              trailingText={lang === 'ml' ? 'മലയാളം' : 'English'}
              onClick={toggleLanguage}
            />
            <ListRow
              icon={localDark ? Sun : Moon}
              iconTone="amber"
              title={tr('Appearance', 'തീം')}
              trailingText={localDark ? tr('Dark', 'ഡാർക്ക്') : tr('Light', 'ലൈറ്റ്')}
              onClick={handleToggleDark}
            />
            <ListRow
              icon={SlidersHorizontal}
              iconTone="grey"
              title={tr('Reduce animations', 'ആനിമേഷനുകൾ കുറയ്ക്കുക')}
              trailingText={reduceMotion ? 'On' : 'Off'}
              onClick={toggleReduceMotion}
            />
          </Card>
        </div>
      </div>
    );
  }

  // Subview: Audit Log
  if (subView === 'audit') {
    const auditCols = [
      {
        key: 'timestamp',
        label: 'Time',
        sortable: true,
        render: (l) => (l.timestamp ? new Date(l.timestamp).toLocaleString() : '—')
      },
      { key: 'actor', label: 'Actor', sortable: true },
      { key: 'action', label: 'Action', sortable: true },
      { key: 'details', label: 'Details' }
    ];

    return (
      <div className="space-y-6 pb-8 select-none">
        <Hero
          variant="inner"
          hasOverlap={false}
          title={tr('Audit log', 'പ്രവർത്തന രേഖ')}
          subtitle={tr('Chronological system & permission change trail', 'എല്ലാ മാറ്റങ്ങളുടെയും രേഖ')}
          onBack={() => setSubView(null)}
        />

        <div className="px-4 sm:px-6 space-y-4">
          <DataTable
            rows={auditLogs}
            columns={auditCols}
            searchPlaceholder="Search actor, action, or details..."
            searchKeys={['actor', 'action', 'details']}
            renderMobileRow={(l, idx) => (
              <ListRow
                key={l.id || idx}
                icon={Clock}
                iconTone="grey"
                title={l.details || l.action}
                subtitle={`${l.actor || 'System'} • ${l.action}`}
                trailingText={l.timestamp ? new Date(l.timestamp).toLocaleDateString() : ''}
                showChevron={false}
                index={idx}
              />
            )}
          />

          {auditLogs.length >= 50 && onLoadMoreAuditLogs && (
            <button
              type="button"
              onClick={onLoadMoreAuditLogs}
              className="w-full min-h-[44px] py-2.5 rounded-[12px] border border-[#E2E8F0] dark:border-white/[0.1] text-[13px] font-medium text-[#0E7C86] dark:text-teal-300 cursor-pointer"
            >
              Load older audit entries (+50)
            </button>
          )}
        </div>
      </div>
    );
  }

  // Root Admin More Directory (ONE canonical home per feature)
  return (
    <div className="space-y-6 pb-8 select-none">
      <Hero
        variant="inner"
        hasOverlap={false}
        title={tr('More', 'കൂടുതൽ')}
        subtitle={tr('Finance, reports, permissions, governance & settings', 'യൂണിയൻ ക്രമീകരണങ്ങളും സേവനങ്ങളും')}
      />

      <div className="px-4 sm:px-6 space-y-6">
        <div className="space-y-2.5">
          <SectionHeader title={tr('Operations', 'പ്രവർത്തനങ്ങൾ')} />
          <Card noPadding divided>
            <ListRow
              icon={BookOpen}
              iconTone="amber"
              title={tr('Union Account Statement & Ledger', 'യൂണിയൻ അക്കൗണ്ട് ബുക്ക് & സ്റ്റേറ്റ്‌മെന്റ്')}
              subtitle={tr('Opening balance, student incomes, receipts, balance pending & statements', 'ഔദ്യോഗിക അക്കൗണ്ട് സ്റ്റേറ്റ്‌മെന്റ്, ലെഡ്ജർ, ബാക്കി തുക')}
              onClick={() => setSubView('account')}
            />
            <ListRow
              icon={Wallet}
              iconTone="teal"
              title={tr('Finance & payments desk', 'ധനകാര്യം & രസീതുകൾ')}
              subtitle={tr('Payments, sequential receipts (R-0001), dues & closings', 'വരവും രസീതുകളും')}
              onClick={() => setSubView('finance')}
            />
            <ListRow
              icon={BarChart3}
              iconTone="amber"
              title={tr('Reports', 'റിപ്പോർട്ടുകൾ')}
              subtitle={tr('Spot vs Online, attendance, Malayalam & class reports', 'വിവരങ്ങളും റിപ്പോർട്ടുകളും')}
              onClick={() => setSubView('reports')}
            />
            <ListRow
              icon={Bell}
              iconTone="teal"
              title={tr('Notices', 'അറിയിപ്പുകൾ')}
              subtitle={tr('Broadcast notices & circulars to students', 'അറിയിപ്പുകൾ പ്രസിദ്ധീകരിക്കുക')}
              onClick={() => setSubView('notices')}
            />
          </Card>
        </div>

        <div className="space-y-2.5">
          <SectionHeader title={tr('Governance & content', 'ഭരണവും ഉള്ളടക്കവും')} />
          <Card noPadding divided>
            <ListRow
              icon={ShieldCheck}
              iconTone="navy"
              title={tr('Permissions matrix', 'അനുമതി പട്ടിക')}
              subtitle={tr('Fine-grained scopes for sub committees, programs & finance', 'ഓരോ പദവിക്കും അനുമതികൾ')}
              onClick={() => setSubView('permissions')}
            />
            <ListRow
              icon={Award}
              iconTone="teal"
              title={tr('Positions', 'പദവികൾ')}
              subtitle={`${positionsList.length} roles including Treasurer`}
              onClick={() => setSubView('positions')}
            />
            <ListRow
              icon={Image}
              iconTone="amber"
              title={tr('Home content', 'ഹോം പോസ്റ്ററുകൾ')}
              subtitle={`${banners.length} active poster slides`}
              onClick={() => setSubView('home_content')}
            />
          </Card>
        </div>

        <div className="space-y-2.5">
          <SectionHeader title={tr('System', 'സിസ്റ്റം')} />
          <Card noPadding divided>
            <ListRow
              icon={SlidersHorizontal}
              iconTone="grey"
              title={tr('Settings', 'ക്രമീകരണങ്ങൾ')}
              subtitle={`Academic year ${settings?.academicYear || '2026–2027'} • ${lang === 'ml' ? 'മലയാളം' : 'English'}`}
              onClick={() => setSubView('settings')}
            />
            <ListRow
              icon={Clock}
              iconTone="grey"
              title={tr('Audit log', 'പ്രവർത്തന രേഖ')}
              subtitle={`${auditLogs.length} recorded actions`}
              onClick={() => setSubView('audit')}
            />
            <ListRow
              icon={LogOut}
              iconTone="rose"
              title={tr('Sign out', 'ലോഗ് ഔട്ട്')}
              onClick={() => setConfirmLogoutOpen(true)}
            />
          </Card>
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmLogoutOpen}
        onClose={() => setConfirmLogoutOpen(false)}
        onConfirm={() => onLogout?.()}
        title={tr('Sign out?', 'ലോഗ് ഔട്ട് ചെയ്യണോ?')}
        message={tr('Are you sure you want to sign out of the Administrator portal?', 'അഡ്മിൻ പോർട്ടലിൽ നിന്ന് ലോഗ് ഔട്ട് ചെയ്യണോ?')}
        confirmLabel={tr('Sign out', 'ലോഗ് ഔട്ട്')}
        isDestructive
      />
    </div>
  );
};

export default AdminMoreScreen;

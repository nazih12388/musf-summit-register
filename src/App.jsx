import React, { useState, useEffect } from 'react';
import { useAuth } from './context/AuthContext';
import { useApp } from './context/AppContext';
import { LoginPage } from './components/auth/LoginPage';
import { Navbar } from './components/common/Navbar';
import { MobileTabBar } from './components/common/MobileTabBar';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { TeamLeaderDashboard } from './components/leader/TeamLeaderDashboard';
import { JudgeDashboard } from './components/judge/JudgeDashboard';
import { DirectorDashboard } from './components/director/DirectorDashboard';
import { StudentDashboard } from './components/student/StudentDashboard';
import { UnionExecutiveDashboard } from './components/executive/UnionExecutiveDashboard';
import { WingConvenerDashboard } from './components/convener/WingConvenerDashboard';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { SplashScreen } from './components/common/SplashScreen';
import { QuotaBanner } from './components/common/QuotaBanner';
import { WriteErrorToast } from './components/common/WriteErrorToast';
import { UpdatePrompt } from './components/common/UpdatePrompt';
import { ProgramListPdfPreviewModal } from './components/common/ProgramListPdfPreviewModal';
import { BroadcastNotificationPopup } from './components/common/BroadcastNotificationPopup';
import { PushPermissionPill } from './components/common/PushPermissionPill';
import { FloatingNotificationTicker } from './components/common/FloatingNotificationTicker';
import { DesignSystemPage } from '@/components/dev/DesignSystemPage';
import { isFineArtsWingConvener } from './utils/wingHelper';
import { isChairmanOrSecretary, resolvePositionKey } from './config/permissions';

export function AppContent() {
  const { currentUser } = useAuth();
  const { setActiveScreen, setExecutiveMinutesEnabled, wings = [], unionOfficials = [] } = useApp();

  // Strictly gate Private Executive Meeting Minutes subscription to Union Executives & Fine Arts Officials / Admin
  useEffect(() => {
    const posKey = currentUser ? resolvePositionKey(currentUser, unionOfficials) : '';
    const isExecRole = Boolean(
      currentUser && (
        currentUser.role === 'executive' ||
        currentUser.category === 'executive' ||
        ['chairman', 'general_secretary', 'treasurer', 'vice_chairman', 'joint_secretary', 'executive'].includes(posKey) ||
        isChairmanOrSecretary(currentUser, unionOfficials)
      )
    );
    const canAccessExecutiveMinutes = Boolean(
      currentUser && (
        currentUser.role === 'admin' ||
        isExecRole ||
        isFineArtsWingConvener(currentUser, wings, unionOfficials)
      )
    );
    if (typeof setExecutiveMinutesEnabled === 'function') {
      setExecutiveMinutesEnabled(canAccessExecutiveMinutes);
    }
  }, [currentUser, wings, unionOfficials, setExecutiveMinutesEnabled]);

  // Dark Mode State with strict localStorage priority
  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem('musf_theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      localStorage.setItem('musf_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('musf_theme', 'light');
    }
  }, [isDark]);

  // Active Tab state for navigation
  const [activeTab, setActiveTab] = useState('home');

  // Synchronize active navigation screen to lazy Firestore sync manager
  useEffect(() => {
    if (typeof setActiveScreen === 'function') {
      setActiveScreen(activeTab);
    }
  }, [activeTab, setActiveScreen]);

  // Reset active tab when authenticated user identity changes
  const currentAuthKey = currentUser
    ? currentUser.id || currentUser.username || currentUser.role
    : null;
  const [prevAuthKey, setPrevAuthKey] = useState(null);
  if (currentAuthKey !== prevAuthKey) {
    setPrevAuthKey(currentAuthKey);
    if (currentUser) {
      if (
        currentUser.role === 'admin' ||
        currentUser.role === 'executive' ||
        currentUser.role === 'convener' ||
        currentUser.role === 'student'
      ) {
        setActiveTab('home');
      } else if (currentUser.role === 'leader') {
        setActiveTab('overview');
      } else if (currentUser.role === 'judge') {
        setActiveTab('evaluation');
      }
    }
  }

  // Opening Splash Animation State (plays on initial app launch)
  const [showSplash, setShowSplash] = useState(() => {
    try {
      if (window.location.search.includes('nosplash')) return false;
      return !sessionStorage.getItem('musf_splash_seen');
    } catch {
      return true;
    }
  });

  // Mobile Drawer State
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const isDesignSystemRoute =
    typeof window !== 'undefined' &&
    (window.location.pathname.includes('/dev/design-system') ||
      window.location.pathname.includes('/dev') ||
      window.location.search.includes('dev=1'));

  return (
    <>
      {showSplash && (
        <SplashScreen
          onFinished={() => {
            setShowSplash(false);
            try {
              sessionStorage.setItem('musf_splash_seen', 'true');
            } catch {}
          }}
        />
      )}
      <UpdatePrompt />

      {isDesignSystemRoute ? (
        <DesignSystemPage isDark={isDark} setIsDark={setIsDark} />
      ) : !currentUser ? (
        <LoginPage
          isDark={isDark}
          setIsDark={setIsDark}
        />
      ) : currentUser.role === 'director' ? (
        <DirectorDashboard />
      ) : currentUser.role === 'student' ||
          currentUser.role === 'convener' ||
          currentUser.role === 'executive' ||
          currentUser.role === 'admin' ||
          currentUser.role === 'leader' ||
          currentUser.role === 'judge' ? (
        <>
          <QuotaBanner />
          <ErrorBoundary onReset={() => setActiveTab('home')}>
            {currentUser.role === 'student' && (
              <StudentDashboard
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                isDark={isDark}
                setIsDark={setIsDark}
              />
            )}
            {currentUser.role === 'convener' && (
              <WingConvenerDashboard
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                isDark={isDark}
                setIsDark={setIsDark}
              />
            )}
            {currentUser.role === 'executive' && (
              <UnionExecutiveDashboard
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                isDark={isDark}
                setIsDark={setIsDark}
              />
            )}
            {currentUser.role === 'admin' && (
              <AdminDashboard
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                isDark={isDark}
                setIsDark={setIsDark}
              />
            )}
            {currentUser.role === 'leader' && (
              <TeamLeaderDashboard
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                isDark={isDark}
                setIsDark={setIsDark}
              />
            )}
            {currentUser.role === 'judge' && (
              <JudgeDashboard
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                isDark={isDark}
                setIsDark={setIsDark}
              />
            )}
          </ErrorBoundary>
          <WriteErrorToast />
          <BroadcastNotificationPopup setActiveTab={setActiveTab} />
          <PushPermissionPill />
          <UpdatePrompt />
        </>
      ) : (
        <div className="min-h-[100dvh] flex flex-col bg-[#F6F8FB] dark:bg-[#080E18] text-slate-800 dark:text-slate-100 font-sans transition-colors duration-200">
          {/* Top Navbar: hidden on mobile for student & convener roles so native colored hero and docked bottom bar govern mobile without side drawer */}
          {currentUser?.role === 'student' || currentUser?.role === 'convener' ? (
            <div className="hidden md:block">
              <Navbar
                isDark={isDark}
                setIsDark={setIsDark}
                activeTab={activeTab}
                setActiveTab={setActiveTab}
              />
            </div>
          ) : (
            <Navbar
              isDark={isDark}
              setIsDark={setIsDark}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
            />
          )}

          {/* Quota & Offline Alert Banner */}
          <QuotaBanner />

          <div className="flex-1 flex w-full">
            {/* Main Content Viewport with centered container max-w-[1200px] */}
            <main className={`flex-1 overflow-y-auto min-w-0 bg-[#F6F8FB] dark:bg-[#080E18] ${
              currentUser?.role === 'student' || currentUser?.role === 'executive' || currentUser?.role === 'admin' || currentUser?.role === 'convener'
                ? 'p-0 pb-24 md:pb-28'
                : 'p-3 sm:p-6 lg:p-8 pb-24 md:pb-8'
            }`}>
              <div className="max-w-[1200px] mx-auto w-full">
                {/* Floating Animated Running Announcement Ticker */}
                {currentUser?.role !== 'student' && (
                  <FloatingNotificationTicker setActiveTab={setActiveTab} />
                )}

                <ErrorBoundary onReset={() => setActiveTab('dashboard')}>
                  <div key={activeTab} className="animate-slide-up">
                    {activeTab === 'dev_design_system' ? (
                      <DesignSystemPage isDark={isDark} setIsDark={setIsDark} />
                    ) : (
                      <>
                        {currentUser.role === 'admin' && (
                          <AdminDashboard activeTab={activeTab} setActiveTab={setActiveTab} />
                        )}
                        {currentUser.role === 'executive' && (
                          <UnionExecutiveDashboard activeTab={activeTab} setActiveTab={setActiveTab} />
                        )}
                        {currentUser.role === 'convener' && (
                          <WingConvenerDashboard activeTab={activeTab} setActiveTab={setActiveTab} />
                        )}
                        {currentUser.role === 'leader' && (
                          <TeamLeaderDashboard activeTab={activeTab} setActiveTab={setActiveTab} />
                        )}
                        {currentUser.role === 'judge' && (
                          <JudgeDashboard activeTab={activeTab} setActiveTab={setActiveTab} />
                        )}
                        {currentUser.role === 'student' && (
                          <StudentDashboard activeTab={activeTab} setActiveTab={setActiveTab} />
                        )}
                      </>
                    )}
                  </div>
                </ErrorBoundary>
              </div>
            </main>
          </div>

          {/* Persistent Mobile Bottom Navigation Bar (< 1024px) - hidden for students, executives, admins, and conveners as per unified design spec */}
          {currentUser?.role !== 'student' && currentUser?.role !== 'executive' && currentUser?.role !== 'admin' && currentUser?.role !== 'convener' && (
            <MobileTabBar
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              onOpenMore={() => setMobileDrawerOpen(prev => !prev)}
              isMoreOpen={mobileDrawerOpen}
            />
          )}

          {/* Realtime Write Error Toast */}
          <WriteErrorToast />

          {/* Animated Broadcast Notification Pop-up Window */}
          <BroadcastNotificationPopup setActiveTab={setActiveTab} />
          <PushPermissionPill />

          {/* Service Worker Update Prompt */}
          <UpdatePrompt />

          {/* Mobile/PWA & In-App Program List PDF Preview Modal */}
          <ProgramListPdfPreviewModal />
        </div>
      )}
    </>
  );
}

export default function App() {
  return <AppContent />;
}

import React, { lazy, Suspense, useEffect, useState } from 'react';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import ProfileModal from './components/ProfileModal';
import { checkBackendHealth } from './services/api';
const UnderwaterBackground3D = lazy(() => import('./components/UnderwaterBackground3D'));
const Overview = lazy(() => import('./pages/Overview'));
const SonarAnalysis = lazy(() => import('./pages/SonarAnalysis'));
const DetectionResults = lazy(() => import('./pages/DetectionResults'));
const ModelEvaluation = lazy(() => import('./pages/ModelEvaluation'));
const SystemWorkflow = lazy(() => import('./pages/SystemWorkflow'));
const DatasetInfo = lazy(() => import('./pages/DatasetInfo'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const DEFAULT_PROFILE = {
  name: 'User',
  role: 'Profile',
  vessel: 'RV SAGAR NIDHI // CH-04',
  clearance: 'LEVEL 4 - SUBSEA SPECIALIST',
  avatarUrl: null,
};

function BackgroundLoadingFallback() {
  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
      style={{
        background: 'radial-gradient(ellipse at 50% 25%, #05182f 0%, #030d1a 65%, #01060d 100%)',
        willChange: 'transform',
      }}
      aria-hidden="true"
    />
  );
}

function PageLoadingFallback() {
  return (
    <div className="flex min-h-[240px] items-center justify-center" role="status" aria-live="polite">
      <div className="hud-panel flex items-center gap-3 rounded-xl border border-sonar-border bg-slate-950/70 px-5 py-4">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-sonar-cyan border-t-transparent" aria-hidden="true" />
        <span className="font-mono-data text-xs text-slate-300">Loading page...</span>
      </div>
    </div>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState('results');
  const [backendStatus, setBackendStatus] = useState({ online: false });
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [userProfile, setUserProfile] = useState(() => {
    try {
      const saved = localStorage.getItem('marine_ai_user_profile');
      return saved ? JSON.parse(saved) : DEFAULT_PROFILE;
    } catch {
      return DEFAULT_PROFILE;
    }
  });

  useEffect(() => {
    let mounted = true;
    const refreshBackendStatus = () => {
      checkBackendHealth().then((status) => {
        if (mounted) setBackendStatus(status);
      });
    };

    refreshBackendStatus();
    const statusTimer = setInterval(refreshBackendStatus, 15000);
    return () => {
      mounted = false;
      clearInterval(statusTimer);
    };
  }, []);

  const handleSaveProfile = (updated) => {
    setUserProfile(updated);
    try { localStorage.setItem('marine_ai_user_profile', JSON.stringify(updated)); } catch {}
  };

  return (
    /*
      Simple full-height flex column.
      Header → fixed height row at top.
      Row below → sidebar + scrollable main, fills the remainder.
      The 3D canvas is position:fixed behind everything — it never participates in layout.
      Result: completely stable, zero reflow, zero gaps.
    */
    <div className="relative h-screen flex flex-col bg-[#020a13] text-slate-100 font-sans selection:bg-cyan-500/30 selection:text-cyan-200 overflow-hidden">

      {/* 3D background — fixed, behind everything, does not affect layout */}
      <Suspense fallback={<BackgroundLoadingFallback />}>
        <UnderwaterBackground3D />
      </Suspense>

      {/* Header — always visible, never moves, flex-shrink-0 */}
      <div className="relative z-40 flex-shrink-0">
        <Header
          onQuickUploadClick={() => setActiveTab('analysis')}
          backendStatus={backendStatus}
          userProfile={userProfile}
          onOpenProfileModal={() => setIsProfileModalOpen(true)}
        />
      </div>

      {/* Body row — fills remaining height, never shifts */}
      <div className="relative z-10 flex flex-1 overflow-hidden">

        {/* Sidebar — fixed width, full height of this row */}
        <Sidebar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          backendStatus={backendStatus}
        />

        {/* Main content — the ONLY scrollable element */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-4 md:p-6">
          <Suspense fallback={<PageLoadingFallback />}>
            {activeTab === 'overview'    && <Overview setActiveTab={setActiveTab} />}
            {activeTab === 'analysis'   && <SonarAnalysis />}
            {activeTab === 'results'    && <DetectionResults onOpenAnalysis={() => setActiveTab('analysis')} />}
            {activeTab === 'evaluation' && <ModelEvaluation />}
            {activeTab === 'workflow'   && <SystemWorkflow />}
            {activeTab === 'dataset'    && <DatasetInfo />}
            {activeTab === 'settings'   && <SettingsPage />}
          </Suspense>
        </main>
      </div>

      {/* Profile modal — portalled above all content */}
      <ProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        profile={userProfile}
        onSaveProfile={handleSaveProfile}
      />
    </div>
  );
}

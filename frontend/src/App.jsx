import React, { lazy, Suspense, useEffect, useState } from 'react';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import { checkBackendHealth } from './services/api';

const UnderwaterBackground3D = lazy(() => import('./components/UnderwaterBackground3D'));
const Overview = lazy(() => import('./pages/Overview'));
const SonarAnalysis = lazy(() => import('./pages/SonarAnalysis'));
const ModelComparison = lazy(() => import('./pages/ModelComparison'));
const DetectionHistory = lazy(() => import('./pages/DetectionHistory'));
const AboutProject = lazy(() => import('./pages/AboutProject'));

function BackgroundLoadingFallback() {
  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
      style={{
        background: 'radial-gradient(ellipse at 50% 20%, #071e38 0%, #030e1c 65%, #01060d 100%)',
      }}
      aria-hidden="true"
    />
  );
}

function PageLoadingFallback() {
  return (
    <div className="flex min-h-[260px] items-center justify-center" role="status" aria-live="polite">
      <div className="rounded-xl border border-cyan-500/25 bg-slate-950/80 px-5 py-4 flex items-center gap-3">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" aria-hidden="true" />
        <span className="font-mono text-xs text-slate-300">Loading workspace...</span>
      </div>
    </div>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [backendStatus, setBackendStatus] = useState({ online: false });
  const [sessionHistory, setSessionHistory] = useState([]);
  const [comparisonSeed, setComparisonSeed] = useState(null);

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

  const handleRecordDetection = (entry) => {
    setSessionHistory((prev) => [entry, ...prev].slice(0, 30));
  };

  const handleSendToComparison = ({ file, previewDataUrl, confidenceThreshold, iouThreshold }) => {
    setComparisonSeed({
      id: Date.now(),
      file,
      previewDataUrl,
      confidenceThreshold,
      iouThreshold,
    });
    setActiveTab('compare');
  };

  return (
    <div className="relative h-screen flex flex-col bg-[#020a13] text-slate-100 font-sans selection:bg-cyan-500/30 selection:text-cyan-200 overflow-hidden">
      <Suspense fallback={<BackgroundLoadingFallback />}>
        <UnderwaterBackground3D />
      </Suspense>

      <Header
        onQuickUploadClick={() => setActiveTab('analysis')}
        backendStatus={backendStatus}
        onToggleMobileNav={() => setMobileNavOpen((prev) => !prev)}
      />

      <div className="relative z-10 flex flex-1 overflow-hidden">
        <Sidebar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          backendStatus={backendStatus}
          historyCount={sessionHistory.length}
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
        />

        <main className="flex-1 overflow-y-auto overflow-x-hidden p-4 md:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto">
            <Suspense fallback={<PageLoadingFallback />}>
              {activeTab === 'overview' && (
                <Overview
                  setActiveTab={setActiveTab}
                  backendStatus={backendStatus}
                  sessionHistory={sessionHistory}
                />
              )}
              {activeTab === 'analysis' && (
                <SonarAnalysis
                  onRecordDetection={handleRecordDetection}
                  onCompareWithOtherModel={handleSendToComparison}
                />
              )}
              {activeTab === 'compare' && (
                <ModelComparison
                  key={comparisonSeed?.id || 'empty'}
                  initialSeed={comparisonSeed}
                  onRecordDetection={handleRecordDetection}
                />
              )}
              {activeTab === 'history' && (
                <DetectionHistory
                  history={sessionHistory}
                  onClearHistory={() => setSessionHistory([])}
                  onOpenDetection={() => setActiveTab('analysis')}
                />
              )}
              {activeTab === 'about' && <AboutProject backendStatus={backendStatus} />}
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  );
}

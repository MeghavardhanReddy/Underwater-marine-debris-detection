import React, { useState, useEffect, useRef, useCallback } from 'react';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import UnderwaterBackground3D from './components/UnderwaterBackground3D';
import ProfileModal from './components/ProfileModal';
import Overview from './pages/Overview';
import SonarAnalysis from './pages/SonarAnalysis';
import DetectionResults from './pages/DetectionResults';
import ModelEvaluation from './pages/ModelEvaluation';
import SystemWorkflow from './pages/SystemWorkflow';
import DatasetInfo from './pages/DatasetInfo';
import SettingsPage from './pages/SettingsPage';
import {
  checkBackendHealth,
  getScanRecord,
  normalizeScanPayload,
  resolveMediaUrl,
  updateDetectionReview,
} from './services/api';

const DEFAULT_PROFILE = {
  name: 'Lead Hydrographer',
  role: 'R&D Mission Lead',
  vessel: 'RV SAGAR NIDHI // CH-04',
  clearance: 'LEVEL 4 - SUBSEA SPECIALIST',
  avatarUrl: null,
};

const STORAGE_KEYS = {
  tab: 'marine_ai_active_tab',
  scanId: 'marine_ai_active_scan_id',
  targetId: 'marine_ai_selected_target_id',
};

function readSessionValue(key, fallback = null) {
  try {
    return sessionStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function writeSessionValue(key, value) {
  try {
    if (value === null || value === undefined || value === '') {
      sessionStorage.removeItem(key);
    } else {
      sessionStorage.setItem(key, String(value));
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export default function App() {
  const [activeTab, setActiveTabState] = useState(() => readSessionValue(STORAGE_KEYS.tab, 'results'));
  const [backendStatus, setBackendStatus] = useState({ online: false });
  const [activeScan, setActiveScan] = useState(null);
  const [isRestoringScan, setIsRestoringScan] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return Boolean(params.get('scan_id') || readSessionValue(STORAGE_KEYS.scanId));
  });
  const [selectedTargetId, setSelectedTargetIdState] = useState(() =>
    readSessionValue(STORAGE_KEYS.targetId, null)
  );
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [userProfile, setUserProfile] = useState(() => {
    try {
      const saved = localStorage.getItem('marine_ai_user_profile');
      return saved ? JSON.parse(saved) : DEFAULT_PROFILE;
    } catch {
      return DEFAULT_PROFILE;
    }
  });

  const activeObjectUrlRef = useRef(null);
  const activeScanRef = useRef(activeScan);

  useEffect(() => {
    activeScanRef.current = activeScan;
  }, [activeScan]);

  const setActiveTab = useCallback((tab) => {
    setActiveTabState(tab);
    writeSessionValue(STORAGE_KEYS.tab, tab);
  }, []);

  const setSelectedTargetId = useCallback((targetId) => {
    setSelectedTargetIdState(targetId);
    writeSessionValue(STORAGE_KEYS.targetId, targetId);
  }, []);

  // Revoke any managed object URL on unmount
  useEffect(() => {
    return () => {
      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
        activeObjectUrlRef.current = null;
      }
    };
  }, []);

  // Check backend health and restore latest active scan_id after page refresh
  useEffect(() => {
    let mounted = true;
    checkBackendHealth().then((status) => {
      if (mounted) setBackendStatus(status);
    });

    const params = new URLSearchParams(window.location.search);
    const savedScanId = params.get('scan_id') || readSessionValue(STORAGE_KEYS.scanId);

    if (savedScanId) {
      getScanRecord(savedScanId).then((res) => {
        if (!mounted) return;
        setIsRestoringScan(false);

        if (res.success && res.data) {
          const normalized = normalizeScanPayload(res.data, { fromRecord: true });
          const mediaUrl = resolveMediaUrl(res.data.image);
          setActiveScan({
            scanId: normalized.scan_id,
            imageUrl: mediaUrl,
            isObjectUrl: false,
            result: normalized,
            source: 'restored-record',
            warning: null,
            isSyntheticSample: false,
          });

          const savedTarget = readSessionValue(STORAGE_KEYS.targetId);
          const hasSavedTarget = normalized.detections.some((d) => d.displayId === savedTarget);
          const nextTargetId = hasSavedTarget
            ? savedTarget
            : (normalized.detections[0]?.displayId || null);
          setSelectedTargetId(nextTargetId);
        } else {
          writeSessionValue(STORAGE_KEYS.scanId, null);
        }
      });
    }

    return () => {
      mounted = false;
    };
  }, [setSelectedTargetId]);

  const handleScanComplete = useCallback(
    ({ result, imageUrl, isObjectUrl = false, source = 'live-backend', warning = null, isSyntheticSample = false }) => {
      const normalized = normalizeScanPayload(result, { fromRecord: false });
      if (!normalized) return;

      if (
        activeObjectUrlRef.current &&
        activeObjectUrlRef.current !== imageUrl
      ) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
      }
      activeObjectUrlRef.current = isObjectUrl ? imageUrl : null;

      setActiveScan({
        scanId: normalized.scan_id,
        imageUrl: imageUrl || null,
        isObjectUrl,
        result: normalized,
        source,
        warning,
        isSyntheticSample,
      });

      writeSessionValue(STORAGE_KEYS.scanId, normalized.scan_id);
      const firstTargetId = normalized.detections[0]?.displayId || null;
      setSelectedTargetId(firstTargetId);
    },
    [setSelectedTargetId]
  );

  const handleInspectTarget = useCallback(
    (targetId) => {
      if (targetId) {
        setSelectedTargetId(targetId);
      }
      setActiveTab('results');
    },
    [setSelectedTargetId, setActiveTab]
  );

  const handleUpdateDetectionReview = useCallback(async (displayId, newStatus) => {
    const currentScan = activeScanRef.current;
    const targetDet = currentScan?.result?.detections?.find((det) => det.displayId === displayId);

    if (!targetDet) {
      return { success: false, error: 'Selected detection could not be located.' };
    }
    if (targetDet.is_simulated) {
      return {
        success: false,
        error: 'Simulated detections cannot be approved or saved as verified records.',
      };
    }
    if (!targetDet.recordUuid) {
      return {
        success: false,
        error: 'Detection is missing a persisted database UUID; review cannot be saved.',
      };
    }

    const res = await updateDetectionReview(targetDet.recordUuid, newStatus);
    if (!res.success) {
      return {
        success: false,
        error: res.error || 'Backend failed to persist verification status.',
      };
    }

    const confirmedStatus = res.data?.review_status || newStatus;
    setActiveScan((prev) => {
      if (!prev?.result?.detections) return prev;
      return {
        ...prev,
        result: {
          ...prev.result,
          detections: prev.result.detections.map((det) =>
            det.displayId === displayId ? { ...det, review_status: confirmedStatus } : det
          ),
        },
      };
    });

    return { success: true, data: res.data };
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
      <UnderwaterBackground3D />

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
        <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />

        {/* Main content — the ONLY scrollable element */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-4 md:p-6">
          {activeTab === 'overview'    && <Overview setActiveTab={setActiveTab} />}
          {activeTab === 'analysis'   && (
            <SonarAnalysis
              activeScan={activeScan}
              onScanComplete={handleScanComplete}
              onInspectTarget={handleInspectTarget}
            />
          )}
          {activeTab === 'results'    && (
            <DetectionResults
              activeScan={activeScan}
              isRestoringScan={isRestoringScan}
              selectedTargetId={selectedTargetId}
              onSelectTarget={setSelectedTargetId}
              onUpdateDetectionReview={handleUpdateDetectionReview}
              onNavigateToAnalysis={() => setActiveTab('analysis')}
            />
          )}
          {activeTab === 'evaluation' && <ModelEvaluation />}
          {activeTab === 'workflow'   && <SystemWorkflow />}
          {activeTab === 'dataset'    && <DatasetInfo />}
          {activeTab === 'settings'   && <SettingsPage />}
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

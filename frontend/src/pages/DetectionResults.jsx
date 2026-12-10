import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Download,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Sliders,
  AlertTriangle,
  Activity,
  Radar,
  ShieldCheck,
  Image as ImageIcon,
  Info,
} from 'lucide-react';
import { computeSvgLabelLayout } from '../services/api';

function getBoxColor(det) {
  if (det.model_source === 'subpipe' || det.class_id === 0) return '#f5a623';
  if (det.model_source === 'ghostvision' || det.class_id === 1) return '#00f2fe';
  return '#a78bfa';
}

function formatProvenance(det) {
  if (det.is_simulated) return 'Simulated Fallback';
  if (det.model_source_origin === 'inferred-from-record') {
    const label = det.model_source === 'subpipe' ? 'SubPipe' : 'GhostVision';
    return `${label} (inferred from class_id on record reload)`;
  }
  if (det.model_source === 'subpipe') return 'SubPipe YOLOv8n (reported live, 640px)';
  if (det.model_source === 'ghostvision') return 'GhostVision YOLOv8n (reported live, 512px)';
  return 'Unavailable';
}

export default function DetectionResults({
  activeScan,
  isRestoringScan = false,
  selectedTargetId,
  onSelectTarget,
  onUpdateDetectionReview,
  onNavigateToAnalysis,
}) {
  const [activeViewTab, setActiveViewTab] = useState('overlay'); // 'overlay' | 'raw' | 'heatmap'
  const [invertContrast, setInvertContrast] = useState(false);
  const [showAcousticShadows, setShowAcousticShadows] = useState(true);
  const [showGraticule, setShowGraticule] = useState(true);
  const [zoomLevel, setZoomLevel] = useState(100);
  const [minConfidence, setMinConfidence] = useState(0);
  const [selectedClassFilter, setSelectedClassFilter] = useState('all');
  const [sortBy, setSortBy] = useState('confidence-desc');
  const [failedImageUrl, setFailedImageUrl] = useState(null);
  const [isSavingReview, setIsSavingReview] = useState(false);
  const [reviewErrorState, setReviewErrorState] = useState(null);
  const [viewerWidth, setViewerWidth] = useState(0);
  const viewerScrollRef = useRef(null);
  const imageLoadFailed = Boolean(activeScan?.imageUrl && failedImageUrl === activeScan.imageUrl);

  const scanResult = activeScan?.result || null;

  useEffect(() => {
    const el = viewerScrollRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;

    const updateWidth = () => {
      setViewerWidth(el.clientWidth);
    };
    updateWidth();

    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, [scanResult]);
  const rawDetections = useMemo(() => scanResult?.detections || [], [scanResult]);
  const modelsExecuted = scanResult?.models_executed || null;
  const telemetry = scanResult?.telemetry || {};
  const assumptions = scanResult?.assumptions_used || { is_assumed: true };

  const availableClasses = useMemo(() => {
    const set = new Set(['Pipeline', 'Crab-Pot']);
    for (const det of rawDetections) {
      if (det.class_name) set.add(det.class_name);
    }
    return [...set];
  }, [rawDetections]);

  const filteredTargets = useMemo(() => {
    const threshold = minConfidence / 100;
    const filtered = rawDetections.filter((det) => {
      if (det.confidence < threshold) return false;
      if (selectedClassFilter !== 'all' && det.class_name !== selectedClassFilter) return false;
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'shadow-desc') {
        return (b.shadow?.length || 0) - (a.shadow?.length || 0);
      }
      if (sortBy === 'height-desc') {
        return (b.dimensions?.height || 0) - (a.dimensions?.height || 0);
      }
      return (b.confidence || 0) - (a.confidence || 0);
    });
  }, [rawDetections, minConfidence, selectedClassFilter, sortBy]);

  if (isRestoringScan && !scanResult) {
    return (
      <div className="hud-panel rounded-xl p-8 border border-sonar-border text-center space-y-2">
        <div className="font-tech text-base font-bold text-sonar-cyan">
          Restoring Previous Sonar Scan...
        </div>
        <div className="text-xs font-mono-data text-slate-400">
          Fetching persisted scan record and detection manifest from backend.
        </div>
      </div>
    );
  }

  if (!scanResult) {
    return (
      <div className="hud-panel rounded-xl p-8 border border-sonar-border text-center space-y-4 max-w-2xl mx-auto mt-6">
        <Radar className="w-12 h-12 text-sonar-cyan/70 mx-auto" />
        <h2 className="font-tech text-xl font-bold text-white tracking-wide">
          No Active Sonar Analysis Loaded
        </h2>
        <p className="text-xs text-slate-300 font-sans leading-relaxed max-w-md mx-auto">
          Upload a side-scan sonar image in Sonar Analysis to run SubPipe (Pipeline) and GhostVision (Crab-Pot) YOLOv8n inference and inspect real detection coordinates here.
        </p>
        <button
          type="button"
          onClick={onNavigateToAnalysis}
          className="px-4 py-2 rounded-lg bg-sonar-cyan hover:bg-cyan-300 text-slate-950 font-tech font-bold text-xs tracking-wider shadow-glow-cyan transition-all"
        >
          Go to Sonar Analysis
        </button>
      </div>
    );
  }

  const currentTarget =
    filteredTargets.find((t) => t.displayId === selectedTargetId) ||
    filteredTargets[0] ||
    null;

  const isPartialFailure = Boolean(
    modelsExecuted?.failed?.length > 0 && modelsExecuted?.successful?.length > 0
  );
  const isSimulated = Boolean(
    activeScan?.source === 'calibrated-demo' ||
      scanResult.model_status === 'simulated-calibrated' ||
      scanResult.model_status === 'calibrated-benchmark' ||
      rawDetections.some((d) => d.is_simulated)
  );

  const imgW = scanResult.image_size?.width || 0;
  const imgH = scanResult.image_size?.height || 0;

  const maxBaseH = 460;
  const availableW = Math.max(120, viewerWidth - 24);
  const hasMeasuredViewer = imgW > 0 && imgH > 0 && viewerWidth > 0;
  const fitScale = hasMeasuredViewer ? Math.min(availableW / imgW, maxBaseH / imgH) : 1;
  const zoomedW = hasMeasuredViewer ? Math.max(1, Math.round(imgW * fitScale * (zoomLevel / 100))) : null;
  const zoomedH = hasMeasuredViewer ? Math.max(1, Math.round(imgH * fitScale * (zoomLevel / 100))) : null;

  const targetKey = currentTarget ? `${scanResult.scan_id || scanResult.filename}:${currentTarget.displayId}` : null;
  const reviewError = reviewErrorState && reviewErrorState.targetKey === targetKey ? reviewErrorState.message : null;
  const canPersistReview = Boolean(currentTarget && !currentTarget.is_simulated && currentTarget.recordUuid);

  const isApproved = currentTarget && !currentTarget.is_simulated
    ? (currentTarget.review_status || '').toLowerCase().includes('approved')
    : false;

  const handleToggleReview = async () => {
    if (!currentTarget || isSavingReview || !canPersistReview) return;
    const nextStatus = isApproved
      ? 'Pending Marine Hydrographer Sign-off'
      : 'Approved by Hydrographer';
    setIsSavingReview(true);
    setReviewErrorState(null);

    try {
      const res = await onUpdateDetectionReview?.(currentTarget.displayId, nextStatus);
      if (!res?.success) {
        setReviewErrorState({
          targetKey,
          message: res?.error || 'Failed to save verification status.',
        });
      }
    } catch (err) {
      setReviewErrorState({
        targetKey,
        message: err?.message || 'Unexpected error saving verification status.',
      });
    } finally {
      setIsSavingReview(false);
    }
  };

  const imageFilterParts = [];
  if (invertContrast) imageFilterParts.push('invert(1)');
  if (activeViewTab === 'heatmap') imageFilterParts.push('contrast(1.35) saturate(1.25)');
  const imageFilter = imageFilterParts.length ? imageFilterParts.join(' ') : undefined;

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(scanResult, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(scanResult.filename || 'sonar_scan').replace(/\.[^.]+$/, '')}_detections.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Sub-bar / Breadcrumbs & Global Run Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-2 border-b border-sonar-border/50">
        <div>
          <div className="text-[11px] font-mono-data text-slate-400 flex flex-wrap items-center gap-2">
            <span>SONAR SCANS</span>
            <span>/</span>
            <span className="text-sonar-cyan font-semibold">
              {scanResult.scan_id
                ? `SCAN #${scanResult.scan_id.slice(0, 8).toUpperCase()}`
                : scanResult.filename}
            </span>
            <span>/</span>
            <span className="text-slate-300">{scanResult.filename}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 mt-1">
            <h1 className="font-tech text-xl md:text-2xl font-bold tracking-wide text-white">
              Acoustic Detection Records & Granular Analysis
            </h1>
            <span
              className={`text-[10px] font-mono-data px-2 py-0.5 rounded border ${
                isSimulated
                  ? 'bg-amber-950/80 text-amber-300 border-amber-500/40'
                  : 'bg-emerald-950/80 text-emerald-300 border-emerald-500/30'
              }`}
            >
              {scanResult.model_status}
            </span>
            {activeScan?.source === 'restored-record' && (
              <span className="text-[10px] font-mono-data px-2 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-700">
                RESTORED FROM /RECORDS/
              </span>
            )}
          </div>
        </div>

        {/* Action button toolbar */}
        <div className="flex flex-wrap items-center gap-2 font-tech text-xs">
          <button
            type="button"
            onClick={handleExportJson}
            className="px-3 py-1.5 rounded hud-panel hover:bg-slate-800 text-slate-200 flex items-center gap-1.5 transition-all"
          >
            <Download className="w-3.5 h-3.5 text-sonar-cyan" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={onNavigateToAnalysis}
            className="px-3 py-1.5 rounded bg-sonar-cyan/20 text-sonar-cyan border border-sonar-cyan/40 hover:bg-sonar-cyan/30 flex items-center gap-1.5 transition-all"
          >
            <Radar className="w-3.5 h-3.5" />
            <span>New Analysis</span>
          </button>
        </div>
      </div>

      {/* Simulated Fallback Warning Banner */}
      {isSimulated && (
        <div className="p-3.5 rounded-xl bg-amber-950/50 border border-amber-500/50 text-xs flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
          <div>
            <div className="font-tech font-bold text-amber-300 tracking-wide">
              SIMULATED FALLBACK DATA — NOT LIVE YOLO DETECTIONS
            </div>
            <p className="text-amber-200/90 font-sans mt-0.5">
              {activeScan?.warning ||
                'These records were generated by calibrated simulation fallback (is_simulated=true).'}
            </p>
          </div>
        </div>
      )}

      {/* Partial Model Failure Banner */}
      {!isSimulated && isPartialFailure && (
        <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-500/40 text-xs flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
          <div>
            <div className="font-tech font-bold text-amber-300 tracking-wide">
              PARTIAL MODEL EXECUTION WARNING ({scanResult.model_status})
            </div>
            <p className="text-slate-200 font-mono-data mt-0.5">
              Succeeded: {modelsExecuted.successful.join(', ')} | Failed: {modelsExecuted.failed.join(', ')}
            </p>
          </div>
        </div>
      )}

      {/* Synthetic Test Image Notice */}
      {activeScan?.isSyntheticSample && (
        <div className="p-2.5 rounded-lg bg-slate-900/80 border border-amber-500/30 text-[11px] font-mono-data text-amber-300 flex items-center gap-2">
          <Info className="w-4 h-4 flex-shrink-0" />
          <span>Input image is a locally generated synthetic test PNG, not authentic hydrographic sonar imagery.</span>
        </div>
      )}

      {/* Main Grid: 2-column layout (Viewer + Inspection Panel) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column (8 cols): Sonar Image Viewer + Reference Telemetry */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          <div className="hud-panel rounded-xl overflow-hidden border border-sonar-border">
            {/* Viewer Header Tabs & Assumed Parameters */}
            <div className="px-4 py-2.5 bg-sonar-navy/90 border-b border-sonar-border flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 bg-slate-950/70 p-1 rounded-lg border border-sonar-border/50">
                <button
                  type="button"
                  onClick={() => setActiveViewTab('overlay')}
                  className={`px-3 py-1 rounded text-xs font-tech font-medium transition-all ${
                    activeViewTab === 'overlay'
                      ? 'bg-sonar-cyan text-slate-950 font-bold shadow-glow-cyan'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Detection Overlay
                </button>
                <button
                  type="button"
                  onClick={() => setActiveViewTab('raw')}
                  className={`px-3 py-1 rounded text-xs font-tech font-medium transition-all ${
                    activeViewTab === 'raw'
                      ? 'bg-sonar-cyan text-slate-950 font-bold shadow-glow-cyan'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Raw Image
                </button>
                <button
                  type="button"
                  onClick={() => setActiveViewTab('heatmap')}
                  className={`px-3 py-1 rounded text-xs font-tech font-medium transition-all ${
                    activeViewTab === 'heatmap'
                      ? 'bg-sonar-cyan text-slate-950 font-bold shadow-glow-cyan'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Contrast Preview
                </button>
              </div>

              <div className="text-xs font-mono-data text-slate-300 flex items-center gap-3">
                <span>
                  FREQ (ASSUMED): <strong className="text-sonar-cyan">{scanResult.acoustic_frequency}</strong>
                </span>
                <span className="text-slate-600">|</span>
                <span>
                  SWATH (ASSUMED): <strong className="text-sonar-teal">{scanResult.swath_width}</strong>
                </span>
              </div>
            </div>

            {/* Image + SVG Overlay Container */}
            <div className="relative bg-[#02070e]">
              <div
                ref={viewerScrollRef}
                className="h-[500px] overflow-auto p-3 flex"
              >
                {activeScan?.imageUrl && !imageLoadFailed ? (
                  <div
                    className="relative flex-shrink-0 m-auto transition-all duration-150"
                    style={zoomedW && zoomedH ? { width: `${zoomedW}px`, height: `${zoomedH}px` } : undefined}
                  >
                    <img
                      src={activeScan.imageUrl}
                      alt={scanResult.filename}
                      onError={() => setFailedImageUrl(activeScan.imageUrl)}
                      style={{ filter: imageFilter }}
                      className={
                        zoomedW && zoomedH
                          ? 'block w-full h-full rounded border border-sonar-border/30 shadow-2xl'
                          : 'block max-w-full max-h-[460px] w-auto h-auto rounded border border-sonar-border/30 shadow-2xl'
                      }
                    />

                    {imgW > 0 && imgH > 0 && (
                      <svg
                        viewBox={`0 0 ${imgW} ${imgH}`}
                        preserveAspectRatio="none"
                        className="absolute inset-0 w-full h-full"
                        aria-label="Interactive sonar detection boxes"
                      >
                        {/* Optional Graticule Grid */}
                        {showGraticule && (
                          <g stroke="rgba(0, 242, 254, 0.16)" strokeWidth="1" vectorEffect="non-scaling-stroke">
                            {[0.25, 0.5, 0.75].map((frac) => (
                              <React.Fragment key={frac}>
                                <line x1={0} y1={imgH * frac} x2={imgW} y2={imgH * frac} />
                                <line x1={imgW * frac} y1={0} x2={imgW * frac} y2={imgH} />
                              </React.Fragment>
                            ))}
                          </g>
                        )}

                        {/* Live / Filtered Bounding Boxes */}
                        {activeViewTab !== 'raw' &&
                          filteredTargets.map((det) => {
                            const [x1, y1, x2, y2] = det.bbox;
                            const w = Math.max(1, x2 - x1);
                            const h = Math.max(1, y2 - y1);
                            const color = getBoxColor(det);
                            const isSelected = currentTarget?.displayId === det.displayId;
                            const labelText = showAcousticShadows
                              ? `${det.displayId}: ${det.class_name} ${(det.confidence * 100).toFixed(0)}% (h~${det.dimensions.height}m)`
                              : `${det.displayId}: ${det.class_name} ${(det.confidence * 100).toFixed(0)}%`;
                            const {
                              displayText,
                              fontSize,
                              labelX,
                              labelY,
                              labelW,
                              labelH,
                              textX,
                              textY,
                            } = computeSvgLabelLayout({ text: labelText, x1, y1, imgW, imgH });

                            return (
                              <g
                                key={det.displayId}
                                onClick={() => onSelectTarget?.(det.displayId)}
                                className="cursor-pointer"
                              >
                                <rect
                                  x={x1}
                                  y={y1}
                                  width={w}
                                  height={h}
                                  fill={isSelected ? color : 'transparent'}
                                  fillOpacity={isSelected ? 0.1 : 0}
                                  stroke={color}
                                  strokeWidth={isSelected ? '3.5' : '2'}
                                  vectorEffect="non-scaling-stroke"
                                />
                                <rect
                                  x={labelX}
                                  y={labelY}
                                  width={labelW}
                                  height={labelH}
                                  fill={color}
                                  fillOpacity={isSelected ? '0.98' : '0.82'}
                                />
                                <text
                                  x={textX}
                                  y={textY}
                                  fill="#051322"
                                  fontSize={fontSize}
                                  fontFamily="JetBrains Mono, monospace"
                                  fontWeight="bold"
                                >
                                  {displayText}
                                </text>
                              </g>
                            );
                          })}
                      </svg>
                    )}
                  </div>
                ) : (
                  <div className="m-auto text-center text-slate-400 space-y-2 p-6">
                    <ImageIcon className="w-10 h-10 mx-auto text-slate-600" />
                    <div className="text-xs font-mono-data">
                      {imageLoadFailed
                        ? 'Persisted image could not be loaded from backend media endpoint.'
                        : 'Image URL unavailable for this scan.'}
                    </div>
                  </div>
                )}
              </div>

              {/* Resolution & Magnification Overlays (pinned outside scrollbox) */}
              <div className="absolute bottom-3 left-4 pointer-events-none font-mono-data text-[10px] text-amber-300 bg-slate-950/80 px-2.5 py-1 rounded border border-amber-400/30">
                ORIG DIM: {imgW} × {imgH} px
              </div>

              <div className="absolute bottom-3 right-4 pointer-events-none font-mono-data text-[10px] text-sonar-cyan bg-slate-950/80 px-2.5 py-1 rounded border border-sonar-cyan/30">
                MAGNIFICATION: {zoomLevel}%
              </div>
            </div>

            {/* Viewer Control Toolbar */}
            <div className="px-4 py-2.5 bg-sonar-navy/80 border-t border-sonar-border flex flex-wrap items-center justify-between gap-3 text-xs font-tech">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.min(180, z + 15))}
                  className="p-1.5 rounded hud-panel hover:bg-slate-800 text-slate-300"
                  title="Zoom In"
                >
                  <ZoomIn className="w-4 h-4 text-sonar-cyan" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.max(70, z - 15))}
                  className="p-1.5 rounded hud-panel hover:bg-slate-800 text-slate-300"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4 text-sonar-cyan" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomLevel(100)}
                  className="p-1.5 rounded hud-panel hover:bg-slate-800 text-slate-300"
                  title="Reset Zoom"
                >
                  <RotateCcw className="w-4 h-4 text-slate-400" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setInvertContrast(!invertContrast)}
                  className={`px-3 py-1.5 rounded border transition-all ${
                    invertContrast
                      ? 'bg-amber-400 text-slate-950 font-bold border-amber-300'
                      : 'hud-panel text-slate-300 border-sonar-border hover:bg-slate-800'
                  }`}
                >
                  Invert Contrast
                </button>
                <button
                  type="button"
                  onClick={() => setShowAcousticShadows(!showAcousticShadows)}
                  className={`px-3 py-1.5 rounded border transition-all ${
                    showAcousticShadows
                      ? 'bg-sonar-cyan text-slate-950 font-bold border-cyan-300'
                      : 'hud-panel text-slate-300 border-sonar-border hover:bg-slate-800'
                  }`}
                >
                  Est. Height Tags
                </button>
                <button
                  type="button"
                  onClick={() => setShowGraticule(!showGraticule)}
                  className={`px-3 py-1.5 rounded border font-mono-data text-xs ${
                    showGraticule
                      ? 'bg-sonar-teal text-slate-950 font-bold'
                      : 'hud-panel text-slate-400'
                  }`}
                >
                  Graticule: {showGraticule ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (document.fullscreenElement) {
                      document.exitFullscreen();
                    } else {
                      document.documentElement.requestFullscreen();
                    }
                  }}
                  className="p-1.5 rounded hud-panel hover:bg-slate-800 text-slate-300"
                >
                  <Maximize2 className="w-4 h-4 text-sonar-cyan" />
                </button>
              </div>
            </div>

            {/* Baseline Hydrographic Telemetry Bar (Explicitly Labeled Assumed Defaults) */}
            <div className="px-4 py-2 bg-slate-950/90 border-t border-sonar-border/40 text-[11px] font-mono-data flex flex-wrap items-center justify-between gap-4 text-slate-300">
              <div className="flex items-center gap-2">
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 border border-amber-500/30">
                  ASSUMED BASELINE
                </span>
                <span className="text-slate-500">LAT:</span>
                <span className="text-sonar-cyan">{telemetry.latitude || 'N/A'}</span>
                <span className="text-slate-600">|</span>
                <span className="text-slate-500">LON:</span>
                <span className="text-sonar-cyan">{telemetry.longitude || 'N/A'}</span>
              </div>
              <div className="flex items-center gap-4">
                <span>
                  DEPTH (DEFAULT): <strong className="text-emerald-400">{telemetry.seabed_depth_m ?? 'N/A'} m</strong>
                </span>
                <span>
                  SALINITY: <strong className="text-cyan-300">{telemetry.salinity_psu ?? 'N/A'} PSU</strong>
                </span>
                <span>
                  TEMP: <strong className="text-amber-300">{telemetry.temperature_c ?? 'N/A'}°C</strong>
                </span>
              </div>
            </div>
          </div>

          {/* Hydrographic Assumptions & Reference Profile Card */}
          <div className="hud-panel rounded-xl p-4 border border-sonar-border">
            <div className="flex flex-wrap items-center justify-between pb-2 mb-2 border-b border-sonar-border/40 gap-2">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-amber-400" />
                <span className="font-tech text-xs tracking-wider text-slate-200 uppercase font-bold">
                  ACOUSTIC PHYSICS ASSUMPTIONS & INFERENCE SUMMARY
                </span>
              </div>
              <div className="text-[11px] font-mono-data text-amber-300">
                {assumptions.is_assumed ? 'ESTIMATED HYDROGRAPHIC DEFAULTS (NOT XTF SENSOR DATA)' : 'MEASURED TELEMETRY'}
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-[11px] font-mono-data">
              <div className="p-2.5 rounded bg-slate-950/70 border border-slate-800">
                <div className="text-[10px] text-slate-400">RESOLUTION (ASSUMED)</div>
                <div className="text-slate-200 font-bold mt-0.5">{scanResult.swath_resolution}</div>
              </div>
              <div className="p-2.5 rounded bg-slate-950/70 border border-slate-800">
                <div className="text-[10px] text-slate-400">TOWFISH ALT (ASSUMED)</div>
                <div className="text-slate-200 font-bold mt-0.5">
                  {assumptions.towfish_altitude_m ?? 12.5} m
                </div>
              </div>
              <div className="p-2.5 rounded bg-slate-950/70 border border-slate-800">
                <div className="text-[10px] text-slate-400">SLANT RANGE (ASSUMED)</div>
                <div className="text-slate-200 font-bold mt-0.5">
                  {assumptions.slant_range_m ?? 42.0} m
                </div>
              </div>
              <div className="p-2.5 rounded bg-slate-950/70 border border-slate-800">
                <div className="text-[10px] text-slate-400">CPU LATENCY</div>
                <div className="text-emerald-400 font-bold mt-0.5">
                  {scanResult.inference_time_ms.toFixed(1)} ms
                </div>
              </div>
            </div>
            <p className="text-[11px] text-slate-400 font-sans mt-2.5">
              {assumptions.description}
            </p>
          </div>
        </div>

        {/* Right Column (4 cols): Detailed Selected Object Inspector & Swath Index */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-4">
          {/* Selected Object Detail Card */}
          {currentTarget ? (
            <div className="hud-panel rounded-xl p-4 border border-sonar-border space-y-3.5">
              {/* Header info */}
              <div className="flex items-center justify-between pb-2 border-b border-sonar-border">
                <div className="flex items-center gap-1.5 text-xs font-mono-data text-sonar-cyan">
                  <span className="w-2 h-2 rounded-full bg-sonar-cyan animate-pulse" />
                  <span>SELECTED OBJECT: #{currentTarget.displayId}</span>
                </div>
                <div className="hud-badge-teal px-2 py-0.5 rounded text-[11px] font-mono-data font-bold">
                  {(currentTarget.confidence * 100).toFixed(1)}% CONF
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-tech text-lg font-bold text-white tracking-wide">
                    {currentTarget.class_name}
                  </h2>
                  <span
                    className={`text-[10px] font-mono-data px-2 py-0.5 rounded border ${
                      currentTarget.is_simulated
                        ? 'bg-amber-950/70 text-amber-300 border-amber-500/40'
                        : 'bg-emerald-950/70 text-emerald-300 border-emerald-500/40'
                    }`}
                  >
                    {currentTarget.is_simulated ? 'SIMULATED' : 'LIVE YOLO'}
                  </span>
                </div>
                <div className="text-xs font-mono-data text-slate-400 mt-0.5">
                  Category: {currentTarget.category}
                </div>
                <div className="text-[11px] font-mono-data text-slate-400 mt-0.5">
                  Source: <span className="text-sonar-cyan">{formatProvenance(currentTarget)}</span>
                </div>
              </div>

              {/* 4-Box Metrics Grid (Explicitly marked estimated via assumed physics) */}
              <div className="grid grid-cols-2 gap-2 text-xs font-mono-data">
                <div className="p-2.5 rounded-lg bg-slate-950/70 border border-sonar-border/40">
                  <div className="text-[10px] text-slate-400 uppercase">EST. LENGTH (ASSUMED)</div>
                  <div className="text-base font-bold text-amber-400 mt-0.5">
                    {currentTarget.dimensions.length} m
                  </div>
                  <div className="text-[9px] text-slate-500">From bbox × 0.08 m/px</div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950/70 border border-sonar-border/40">
                  <div className="text-[10px] text-slate-400 uppercase">EST. WIDTH (ASSUMED)</div>
                  <div className="text-base font-bold text-amber-400 mt-0.5">
                    {currentTarget.dimensions.width} m
                  </div>
                  <div className="text-[9px] text-slate-500">From bbox × 0.08 m/px</div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950/70 border border-sonar-border/40">
                  <div className="text-[10px] text-slate-400 uppercase">EST. SHADOW (ASSUMED)</div>
                  <div className="text-base font-bold text-sonar-cyan mt-0.5">
                    {currentTarget.shadow.length} m
                  </div>
                  <div className="text-[9px] text-slate-500">Angle: {currentTarget.shadow.angle}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950/70 border border-sonar-border/40">
                  <div className="text-[10px] text-slate-400 uppercase">EST. HEIGHT (ASSUMED)</div>
                  <div className="text-base font-bold text-sonar-cyan mt-0.5">
                    {currentTarget.dimensions.height} m
                  </div>
                  <div className="text-[9px] text-slate-500">Shadow trigonometry baseline</div>
                </div>
              </div>

              {/* Deep physical telemetry rows */}
              <div className="space-y-1.5 text-[11px] font-mono-data bg-slate-950/50 p-2.5 rounded-lg border border-slate-800">
                <div className="flex justify-between">
                  <span className="text-slate-400">ORIG BBOX [X1,Y1,X2,Y2]:</span>
                  <span className="text-amber-300 font-semibold">[{currentTarget.bbox.join(', ')}]</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">EST. VOLUME (ASSUMED):</span>
                  <span className="text-slate-200">{currentTarget.dimensions.volume} m³</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">BASELINE BACKSCATTER:</span>
                  <span className="text-slate-200">{currentTarget.backscatter_db}</span>
                </div>
                <div className="flex justify-between items-start gap-2">
                  <span className="text-slate-400 flex-shrink-0">ACOUSTIC PROFILE:</span>
                  <span className="text-sonar-teal text-right text-[10px]">{currentTarget.acoustic_signature}</span>
                </div>
              </div>

              {/* Risk Assessment Box */}
              <div className="p-2.5 rounded-lg bg-amber-950/30 border border-amber-500/40 text-xs">
                <div className="flex items-center gap-1.5 font-tech text-amber-300 font-bold mb-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>RISK ASSESSMENT: {currentTarget.risk_level}</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed font-sans">
                  {currentTarget.risk_details || 'Class-based hazard baseline.'}
                </p>
              </div>

              {/* Review Status & Approval Button */}
              <div className="pt-1 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase font-mono-data">REVIEW STATUS:</div>
                    <div className="flex items-center gap-1.5 text-amber-400 text-[11px] font-medium">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isApproved
                            ? 'bg-emerald-400'
                            : currentTarget.is_simulated
                            ? 'bg-slate-500'
                            : 'bg-amber-400 animate-pulse'
                        }`}
                      />
                      <span>
                        {currentTarget.is_simulated
                          ? 'Simulated Only (Not Certifiable)'
                          : currentTarget.review_status}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!canPersistReview || isSavingReview}
                    onClick={handleToggleReview}
                    className={`px-3 py-1.5 rounded font-tech text-xs font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                      isApproved
                        ? 'bg-emerald-500 text-slate-950 shadow-glow-teal'
                        : 'bg-sonar-cyan text-slate-950 hover:bg-cyan-300 shadow-glow-cyan'
                    }`}
                  >
                    {currentTarget.is_simulated
                      ? 'Simulated Only'
                      : !currentTarget.recordUuid
                      ? 'Not Persisted'
                      : isSavingReview
                      ? 'Saving...'
                      : isApproved
                      ? 'Record Verified'
                      : 'Approve Record'}
                  </button>
                </div>
                {reviewError && (
                  <div className="p-2 rounded bg-red-950/50 border border-red-500/40 text-[11px] font-mono-data text-red-300">
                    {reviewError}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="hud-panel rounded-xl p-5 border border-sonar-border space-y-2 text-center">
              <ShieldCheck className="w-8 h-8 text-amber-400 mx-auto" />
              <div className="font-tech text-base font-bold text-white">
                {rawDetections.length === 0 ? '0 Objects Detected' : 'No Matching Detections'}
              </div>
              <p className="text-xs text-slate-300 font-sans leading-relaxed">
                {rawDetections.length === 0
                  ? '"No detected objects" does not guarantee that the seabed is free of debris. Field operations require certified hydrographic verification.'
                  : 'Adjust the Target Manifest Filters below to view detections returned by the models.'}
              </p>
            </div>
          )}

          {/* Target Manifest Filters */}
          <div className="hud-panel rounded-xl p-3.5 border border-sonar-border space-y-3">
            <div className="flex items-center justify-between text-xs font-tech font-bold text-slate-200 border-b border-sonar-border pb-1.5">
              <span className="flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-sonar-cyan" /> TARGET MANIFEST FILTERS
              </span>
              <span className="text-[10px] font-mono-data text-sonar-teal font-normal">
                {filteredTargets.length} / {rawDetections.length} Targets
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-mono-data">
              <div>
                <label className="text-[10px] text-slate-400 block mb-1">TARGET CLASS</label>
                <select
                  value={selectedClassFilter}
                  onChange={(e) => setSelectedClassFilter(e.target.value)}
                  className="w-full bg-slate-950/80 border border-sonar-border rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-sonar-cyan"
                >
                  <option value="all">All Classes</option>
                  {availableClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] text-slate-400 block mb-1">SORT BY</label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="w-full bg-slate-950/80 border border-sonar-border rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-sonar-cyan"
                >
                  <option value="confidence-desc">Confidence (High to Low)</option>
                  <option value="shadow-desc">Est. Shadow Length (Max to Min)</option>
                  <option value="height-desc">Est. Height (Max to Min)</option>
                </select>
              </div>
            </div>

            {/* Slider */}
            <div>
              <div className="flex justify-between text-[10px] font-mono-data text-slate-400 mb-1">
                <span>MIN DISPLAY CONFIDENCE:</span>
                <span className="text-amber-400 font-bold">{minConfidence}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="95"
                value={minConfidence}
                onChange={(e) => setMinConfidence(Number(e.target.value))}
                className="w-full accent-amber-400 bg-slate-800 rounded h-1 cursor-pointer"
              />
            </div>
          </div>

          {/* Swath Manifest Index Table */}
          <div className="hud-panel rounded-xl p-3.5 border border-sonar-border space-y-2">
            <div className="flex items-center justify-between text-xs font-tech font-bold text-slate-200 border-b border-sonar-border pb-1.5">
              <span>SWATH MANIFEST INDEX</span>
              <span className="text-[10px] font-mono-data text-emerald-400 font-normal">
                {filteredTargets.length} {filteredTargets.length === 1 ? 'DETECTION' : 'DETECTIONS'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-[11px] font-mono-data text-left">
                <thead>
                  <tr className="text-slate-500 border-b border-slate-800">
                    <th className="py-1">ID</th>
                    <th className="py-1">CLASS</th>
                    <th className="py-1">CONF.</th>
                    <th className="py-1">EST. HEIGHT</th>
                    <th className="py-1 text-right">STATE</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredTargets.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-4 text-center text-slate-400 font-sans">
                        No detections match current filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredTargets.map((tgt) => {
                      const isSelected = currentTarget?.displayId === tgt.displayId;
                      return (
                        <tr
                          key={tgt.displayId}
                          onClick={() => onSelectTarget?.(tgt.displayId)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-cyan-950/40 text-white'
                              : 'hover:bg-slate-800/40 text-slate-300'
                          }`}
                        >
                          <td className="py-2 text-sonar-cyan font-semibold">#{tgt.displayId}</td>
                          <td className="py-2">
                            <div className="font-medium text-slate-200">{tgt.class_name}</div>
                          </td>
                          <td className="py-2 text-emerald-400 font-bold">
                            {(tgt.confidence * 100).toFixed(1)}%
                          </td>
                          <td className="py-2 text-[10px] text-slate-400">
                            {tgt.dimensions.height} m
                          </td>
                          <td className="py-2 text-right">
                            <span
                              className={`text-[9px] px-2 py-0.5 rounded font-bold ${
                                isSelected
                                  ? 'bg-amber-400 text-slate-950'
                                  : tgt.is_simulated
                                  ? 'bg-amber-950/70 text-amber-300 border border-amber-500/30'
                                  : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              {isSelected ? 'FOCUSED' : tgt.is_simulated ? 'SIM' : 'LIVE'}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

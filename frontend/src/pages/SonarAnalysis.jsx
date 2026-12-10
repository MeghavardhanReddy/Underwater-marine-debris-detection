import React, { useState, useRef, useEffect } from 'react';
import {
  Play,
  RefreshCw,
  ShieldCheck,
  FileUp,
  Zap,
  AlertTriangle,
  AlertCircle,
  Image as ImageIcon,
} from 'lucide-react';
import { renderSonarWaterfall } from '../utils/sonarCanvas';
import { predictSonarImage, normalizeScanPayload, computeSvgLabelLayout } from '../services/api';

function getDetectionColor(det) {
  if (det.model_source === 'subpipe' || det.class_id === 0) return '#f5a623';
  if (det.model_source === 'ghostvision' || det.class_id === 1) return '#00f2fe';
  return '#a78bfa';
}

function summarizeHazardBreakdown(detections) {
  if (!detections.length) return '0 anomalies detected';
  let highOrCrit = 0;
  let modOrLow = 0;
  for (const det of detections) {
    const level = (det.risk_level || '').toUpperCase();
    if (level.includes('CRITICAL') || level.includes('HIGH')) {
      highOrCrit += 1;
    } else {
      modOrLow += 1;
    }
  }
  return `${highOrCrit} High/Crit / ${modOrLow} Mod/Low`;
}

function summarizeClasses(detections) {
  if (!detections.length) return 'None Detected';
  const unique = [...new Set(detections.map((d) => d.class_name).filter(Boolean))];
  if (unique.length === 0) return 'Unclassified';
  if (unique.length <= 2) return unique.join(' & ');
  return `${unique.slice(0, 2).join(', ')} +${unique.length - 2}`;
}

export default function SonarAnalysis({ activeScan, onScanComplete, onInspectTarget }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState(null);
  const [localImageDims, setLocalImageDims] = useState({ width: 0, height: 0 });
  const [previewLoadError, setPreviewLoadError] = useState(false);
  const [isSyntheticSample, setIsSyntheticSample] = useState(false);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [apiError, setApiError] = useState(null);

  const [confidenceThreshold, setConfidenceThreshold] = useState(0.65);
  const [iouThreshold, setIouThreshold] = useState(0.50);
  const [applyClahe, setApplyClahe] = useState(true);
  const [applySlantRange, setApplySlantRange] = useState(true);

  const fileInputRef = useRef(null);

  // Revoke local preview object URL whenever it changes or unmounts
  useEffect(() => {
    if (!localPreviewUrl) return undefined;
    return () => {
      URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      processSelectedFile(file, false);
    }
  };

  const processSelectedFile = (file, synthetic = false) => {
    setSelectedFile(file);
    setLocalPreviewUrl(file ? URL.createObjectURL(file) : null);
    setLocalImageDims({ width: 0, height: 0 });
    setPreviewLoadError(false);
    setIsSyntheticSample(synthetic);
    setApiError(null);
  };

  // Generate a real PNG blob from synthetic procedural waterfall (clearly labeled as synthetic test data)
  const handleLoadSample = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 400;
    renderSonarWaterfall(canvas, {
      invertContrast: false,
      showAcousticShadows: true,
      showGraticule: false,
      claheActive: false,
      showBoundingBoxes: false,
    });

    canvas.toBlob((blob) => {
      if (!blob) {
        setApiError('Unable to generate synthetic test PNG in this browser.');
        return;
      }
      const sample = new File([blob], 'synthetic_test_sonar.png', { type: 'image/png' });
      processSelectedFile(sample, true);
    }, 'image/png');
  };

  const handleRunInference = async () => {
    if (isAnalyzing || !selectedFile) return;
    setIsAnalyzing(true);
    setApiError(null);

    try {
      const response = await predictSonarImage(selectedFile, {
        confidenceThreshold,
        iouThreshold,
        applyClahe,
      });

      if (!response.success) {
        setApiError(response.error || 'Prediction request failed.');
        return;
      }

      const normalized = normalizeScanPayload(response.data, { fromRecord: false });
      const handedOffUrl = URL.createObjectURL(selectedFile);
      onScanComplete?.({
        result: normalized,
        imageUrl: handedOffUrl,
        isObjectUrl: true,
        source: response.source || 'live-backend',
        warning: response.warning || null,
        isSyntheticSample,
      });
      setSelectedFile(null);
      setLocalPreviewUrl(null);
    } catch (err) {
      setApiError(err?.message || 'Unexpected error during sonar analysis.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Display local unsubmitted file if user picked a new one, otherwise show active scan
  const showingNewSelection = Boolean(selectedFile);
  const analysisResult = !showingNewSelection ? activeScan?.result || null : null;
  const displayImageUrl = showingNewSelection ? localPreviewUrl : (activeScan?.imageUrl || null);
  const displayFilename = showingNewSelection
    ? selectedFile.name
    : (analysisResult?.filename || 'No file selected');
  const displayIsSynthetic = showingNewSelection
    ? isSyntheticSample
    : Boolean(activeScan?.isSyntheticSample);

  const detections = analysisResult?.detections || [];
  const modelsExecuted = analysisResult?.models_executed || null;
  const isPartialFailure = Boolean(
    modelsExecuted?.failed?.length > 0 && modelsExecuted?.successful?.length > 0
  );
  const isSimulated = Boolean(
    analysisResult && (
      activeScan?.source === 'calibrated-demo' ||
      analysisResult.model_status === 'simulated-calibrated' ||
      analysisResult.model_status === 'calibrated-benchmark' ||
      detections.some((d) => d.is_simulated)
    )
  );

  const imgW = analysisResult?.image_size?.width || localImageDims.width || 0;
  const imgH = analysisResult?.image_size?.height || localImageDims.height || 0;

  return (
    <div className="space-y-4">
      {/* Top Banner */}
      <div className="hud-panel rounded-xl p-4 border border-sonar-border flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono-data text-slate-400">
            <span className="text-emerald-400 font-bold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              ACOUSTIC RUNTIME READY
            </span>
            <span>//</span>
            <span className="text-sonar-cyan">
              {analysisResult?.scan_id
                ? `SCAN #${analysisResult.scan_id.slice(0, 8).toUpperCase()}`
                : 'AWAITING SCAN'}
            </span>
            <span>/</span>
            <span>{analysisResult?.model_status || 'Dual YOLOv8n Pipeline'}</span>
          </div>
          <h1 className="font-tech text-xl md:text-2xl font-bold text-white tracking-wide mt-1">
            Acoustic Sonar Upload & Real-Time Inference
          </h1>
          <p className="text-xs text-slate-300 max-w-3xl font-sans mt-0.5">
            Ingest side-scan sonar imagery (.png, .jpg, .webp) to run SubPipe (Pipeline) and GhostVision (Crab-Pot) YOLOv8n detectors with physical dimension estimation.
          </p>
        </div>

        {/* Synthetic Test Image Generator */}
        <div className="flex-shrink-0">
          <button
            type="button"
            onClick={handleLoadSample}
            className="px-3.5 py-2 rounded-lg hud-panel hover:bg-slate-800 border border-sonar-cyan/40 text-xs font-tech text-slate-200 flex items-center gap-2 transition-all shadow-glow-cyan"
          >
            <Zap className="w-4 h-4 text-amber-400" />
            <div className="text-left">
              <div className="text-[10px] text-amber-300 uppercase">SYNTHETIC TEST DATA</div>
              <div className="font-bold text-sonar-cyan text-xs">Generate Synthetic Test PNG</div>
            </div>
          </button>
        </div>
      </div>

      {/* Upload Dropzone Card */}
      <div className="hud-panel rounded-xl p-5 border border-sonar-border space-y-4">
        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const file = e.dataTransfer.files?.[0];
            if (file) processSelectedFile(file, false);
          }}
          className="border-2 border-dashed border-sonar-border/80 hover:border-sonar-cyan rounded-xl p-6 text-center cursor-pointer transition-colors bg-slate-950/40 hover:bg-cyan-950/20 group"
        >
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".png,.jpg,.jpeg,.webp"
            className="hidden"
          />
          <div className="w-12 h-12 rounded-full border border-sonar-cyan/40 bg-sonar-navy/80 flex items-center justify-center mx-auto text-sonar-cyan group-hover:scale-110 transition-transform shadow-glow-cyan">
            <FileUp className="w-6 h-6" />
          </div>
          <h3 className="font-tech text-base font-bold text-white tracking-wide mt-3">
            {selectedFile ? `Selected: ${selectedFile.name}` : 'Upload Side-Scan Sonar Imagery'}
          </h3>
          {displayIsSynthetic && (
            <div className="inline-block mt-1.5 px-2.5 py-0.5 rounded bg-amber-950/80 border border-amber-500/40 text-[10px] font-mono-data text-amber-300">
              SYNTHETIC TEST IMAGE — NOT AUTHENTIC SONAR TELEMETRY
            </div>
          )}
          <p className="text-xs text-slate-400 max-w-md mx-auto mt-1">
            Drag and drop a sonar image here, or browse local files (.jpg, .png, .webp up to 20MB).
          </p>
          <div className="flex items-center justify-center gap-2 mt-3 font-mono-data text-[10px] text-slate-500">
            <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700">.JPG</span>
            <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700">.PNG</span>
            <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700">.WEBP</span>
            <span>Max 20MB per image</span>
          </div>

          <div className="flex items-center justify-center gap-3 mt-4">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
              className="px-4 py-1.5 rounded-lg bg-sonar-panel border border-sonar-border hover:bg-slate-800 text-xs font-tech text-slate-200"
            >
              Browse Local Files
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleLoadSample();
              }}
              className="px-4 py-1.5 rounded-lg bg-sonar-teal/20 text-sonar-teal border border-sonar-teal/40 hover:bg-sonar-teal/30 text-xs font-tech font-bold"
            >
              Load Synthetic Test PNG
            </button>
          </div>
        </div>

        {/* Inference Tuning Bar & CTA */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center pt-2">
          {/* Confidence Slider */}
          <div className="md:col-span-3 bg-slate-950/60 p-2.5 rounded-lg border border-sonar-border/40">
            <div className="flex justify-between text-xs font-mono-data text-slate-400 mb-1">
              <span>Confidence Threshold:</span>
              <span className="text-sonar-cyan font-bold">{(confidenceThreshold * 100).toFixed(0)}%</span>
            </div>
            <input
              type="range"
              min="0.30"
              max="0.95"
              step="0.05"
              value={confidenceThreshold}
              onChange={(e) => setConfidenceThreshold(Number(e.target.value))}
              className="w-full accent-sonar-cyan bg-slate-800 h-1 rounded cursor-pointer"
            />
          </div>

          {/* IOU Slider */}
          <div className="md:col-span-3 bg-slate-950/60 p-2.5 rounded-lg border border-sonar-border/40">
            <div className="flex justify-between text-xs font-mono-data text-slate-400 mb-1">
              <span>IOU NMS Overlap:</span>
              <span className="text-sonar-teal font-bold">{iouThreshold.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.20"
              max="0.80"
              step="0.05"
              value={iouThreshold}
              onChange={(e) => setIouThreshold(Number(e.target.value))}
              className="w-full accent-sonar-teal bg-slate-800 h-1 rounded cursor-pointer"
            />
          </div>

          {/* Toggle Switches */}
          <div className="md:col-span-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setApplyClahe(!applyClahe)}
              className={`flex-1 py-2 px-2.5 rounded-lg text-xs font-tech font-medium border transition-all ${
                applyClahe
                  ? 'bg-sonar-cyan/20 text-sonar-cyan border-sonar-cyan shadow-glow-cyan'
                  : 'bg-slate-950/50 text-slate-400 border-slate-800'
              }`}
            >
              ADAPTIVE CLAHE
            </button>
            <button
              type="button"
              onClick={() => setApplySlantRange(!applySlantRange)}
              title="Visual indicator; backend uses hydrographic default slant-range baseline"
              className={`flex-1 py-2 px-2.5 rounded-lg text-xs font-tech font-medium border transition-all ${
                applySlantRange
                  ? 'bg-sonar-teal/20 text-sonar-teal border-sonar-teal'
                  : 'bg-slate-950/50 text-slate-400 border-slate-800'
              }`}
            >
              SLANT-RANGE COR.
            </button>
          </div>

          {/* Run Inference CTA Button */}
          <div className="md:col-span-3">
            <button
              type="button"
              onClick={handleRunInference}
              disabled={isAnalyzing || !selectedFile}
              className="w-full py-2.5 px-4 rounded-lg bg-sonar-cyan hover:bg-cyan-300 text-slate-950 font-tech font-bold text-sm tracking-wider flex items-center justify-center gap-2 shadow-glow-cyan active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isAnalyzing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-slate-950" />
                  <span>Processing Waterfall...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-slate-950" />
                  <span>Analyze Sonar Image</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Explicit Backend Error Banner */}
      {apiError && (
        <div className="p-3.5 rounded-xl bg-red-950/50 border border-red-500/50 text-xs flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
          <div>
            <div className="font-tech font-bold text-red-300 tracking-wide">
              Backend Validation / Inference Error
            </div>
            <p className="text-red-200 font-mono-data mt-0.5">{apiError}</p>
          </div>
        </div>
      )}

      {/* Simulated Fallback Warning Banner */}
      {analysisResult && isSimulated && (
        <div className="p-3.5 rounded-xl bg-amber-950/50 border border-amber-500/50 text-xs flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
          <div>
            <div className="font-tech font-bold text-amber-300 tracking-wide">
              SIMULATED FALLBACK RESULTS — NOT LIVE YOLO DETECTIONS
            </div>
            <p className="text-amber-200/90 font-sans mt-0.5">
              {activeScan?.warning ||
                'Live models did not succeed for this request. Showing calibrated demonstration detections (is_simulated=true).'}
            </p>
          </div>
        </div>
      )}

      {/* Partial Model Failure Warning Banner */}
      {analysisResult && !isSimulated && isPartialFailure && (
        <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-500/40 text-xs flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
          <div>
            <div className="font-tech font-bold text-amber-300 tracking-wide">
              PARTIAL MODEL COVERAGE ({analysisResult.model_status})
            </div>
            <p className="text-slate-200 font-mono-data mt-0.5">
              Succeeded: {modelsExecuted.successful.join(', ')} | Failed: {modelsExecuted.failed.join(', ')}
            </p>
          </div>
        </div>
      )}

      {/* Dual Side-by-Side Sonar Viewers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left: Raw Uploaded Image */}
        <div className="hud-panel rounded-xl overflow-hidden border border-sonar-border">
          <div className="px-4 py-2 bg-sonar-navy/90 border-b border-sonar-border flex items-center justify-between text-xs font-tech">
            <div className="flex items-center gap-2 font-bold text-slate-200">
              <span className="w-2 h-2 rounded-full bg-slate-400" />
              <span>RAW SONAR INPUT IMAGE</span>
            </div>
            <div className="font-mono-data text-[10px] text-slate-400 truncate max-w-[200px]">
              {displayFilename}
            </div>
          </div>
          <div className="p-2 bg-[#02070e] flex items-center justify-center min-h-[340px]">
            {displayImageUrl && !previewLoadError ? (
              <img
                src={displayImageUrl}
                alt={displayFilename}
                onLoad={(e) => {
                  setLocalImageDims({
                    width: e.currentTarget.naturalWidth,
                    height: e.currentTarget.naturalHeight,
                  });
                }}
                onError={() => setPreviewLoadError(true)}
                className="block max-w-full max-h-[380px] w-auto h-auto rounded border border-sonar-border/30"
              />
            ) : (
              <div className="text-center text-slate-500 space-y-2 p-6">
                <ImageIcon className="w-10 h-10 mx-auto text-slate-600" />
                <div className="text-xs font-mono-data">
                  {previewLoadError
                    ? 'Image format cannot be previewed in browser.'
                    : 'No sonar image selected yet.'}
                </div>
              </div>
            )}
          </div>
          <div className="px-3 py-1.5 bg-slate-950/80 border-t border-sonar-border/40 text-[10px] font-mono-data text-slate-400 flex justify-between">
            <span>{imgW > 0 && imgH > 0 ? `RESOLUTION: ${imgW} × ${imgH} px` : 'ORIGINAL INPUT'}</span>
            <span>{displayIsSynthetic ? 'SYNTHETIC TEST PNG' : 'UPLOADED IMAGE'}</span>
          </div>
        </div>

        {/* Right: Annotated YOLO Output */}
        <div className="hud-panel rounded-xl overflow-hidden border border-sonar-border">
          <div className="px-4 py-2 bg-sonar-navy/90 border-b border-sonar-border flex items-center justify-between text-xs font-tech">
            <div className="flex items-center gap-2 font-bold text-sonar-cyan">
              <span className="w-2 h-2 rounded-full bg-sonar-cyan animate-pulse" />
              <span>YOLOv8-MARINE (DETECTION OVERLAY)</span>
            </div>
            <div className="font-mono-data text-[10px] text-emerald-400">
              {analysisResult
                ? `${detections.length} ${detections.length === 1 ? 'ANOMALY' : 'ANOMALIES'} BOUNDED`
                : 'AWAITING INFERENCE TRIGGER'}
            </div>
          </div>
          <div className="p-2 bg-[#02070e] flex items-center justify-center min-h-[340px] relative">
            {displayImageUrl && !previewLoadError ? (
              <div className="relative inline-block max-w-full">
                <img
                  src={displayImageUrl}
                  alt={`${displayFilename} annotated`}
                  className="block max-w-full max-h-[380px] w-auto h-auto rounded border border-sonar-border/30"
                />
                {analysisResult && imgW > 0 && imgH > 0 && detections.length > 0 && (
                  <svg
                    viewBox={`0 0 ${imgW} ${imgH}`}
                    preserveAspectRatio="none"
                    className="absolute inset-0 w-full h-full"
                    aria-label="Detection bounding box overlay"
                  >
                    {detections.map((det) => {
                      const [x1, y1, x2, y2] = det.bbox;
                      const w = Math.max(1, x2 - x1);
                      const h = Math.max(1, y2 - y1);
                      const color = getDetectionColor(det);
                      const labelText = `${det.displayId}: ${det.class_name} ${(det.confidence * 100).toFixed(0)}%`;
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
                          onClick={() => onInspectTarget?.(det.displayId)}
                          className="cursor-pointer"
                        >
                          <rect
                            x={x1}
                            y={y1}
                            width={w}
                            height={h}
                            fill="transparent"
                            stroke={color}
                            strokeWidth="2.5"
                            vectorEffect="non-scaling-stroke"
                          />
                          <rect
                            x={labelX}
                            y={labelY}
                            width={labelW}
                            height={labelH}
                            fill={color}
                            fillOpacity="0.92"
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
              <div className="text-center text-slate-500 space-y-2 p-6">
                <ImageIcon className="w-10 h-10 mx-auto text-slate-600" />
                <div className="text-xs font-mono-data">Upload an image to run detection.</div>
              </div>
            )}

            {!analysisResult && (
              <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm flex flex-col items-center justify-center p-4 text-center">
                <Play className="w-10 h-10 text-sonar-cyan/70 mb-2 animate-bounce" />
                <div className="font-tech text-base font-bold text-white">
                  {selectedFile ? 'Click "Analyze Sonar Image" Above' : 'Select a Sonar Image Above'}
                </div>
                <div className="text-xs text-slate-400 max-w-xs mt-1">
                  Runs SubPipe and GhostVision YOLOv8n inference in original pixel coordinates.
                </div>
              </div>
            )}
          </div>
          <div className="px-3 py-1.5 bg-slate-950/80 border-t border-sonar-border/40 text-[10px] font-mono-data text-slate-400 flex justify-between">
            <span className="text-sonar-cyan">
              {analysisResult
                ? `${detections.length} TARGET ${detections.length === 1 ? 'REGION' : 'REGIONS'} IDENTIFIED`
                : '0 TARGET REGIONS'}
            </span>
            <span className="text-sonar-teal">
              {analysisResult?.model_status || 'IDLE'}
            </span>
          </div>
        </div>
      </div>

      {/* Performance & Metrics Strip */}
      {analysisResult && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 font-mono-data text-xs">
          <div className="hud-panel rounded-lg p-3 border border-sonar-border">
            <div className="text-[10px] text-slate-400">TOTAL TARGETS</div>
            <div className="text-xl font-bold text-sonar-cyan mt-1">
              {String(detections.length).padStart(2, '0')} Object{detections.length === 1 ? '' : 's'}
            </div>
            <div className="text-[9px] text-slate-500">{summarizeHazardBreakdown(detections)}</div>
          </div>
          <div className="hud-panel rounded-lg p-3 border border-sonar-border">
            <div className="text-[10px] text-slate-400">CLASSIFICATION</div>
            <div className="text-base font-bold text-white mt-1 truncate">
              {summarizeClasses(detections)}
            </div>
            <div className="text-[9px] text-slate-500">
              {isSimulated ? 'Simulated Fallback' : 'Live YOLO Taxonomy'}
            </div>
          </div>
          <div className="hud-panel rounded-lg p-3 border border-sonar-border">
            <div className="text-[10px] text-slate-400">INFERENCE SPEED</div>
            <div className="text-xl font-bold text-emerald-400 mt-1">
              {analysisResult.inference_time_ms.toFixed(1)} ms
            </div>
            <div className="text-[9px] text-slate-500 truncate">{analysisResult.model_status} (CPU)</div>
          </div>
          <div className="hud-panel rounded-lg p-3 border border-sonar-border">
            <div className="text-[10px] text-slate-400">SWATH RESOLUTION</div>
            <div className="text-base font-bold text-amber-400 mt-1">
              {analysisResult.swath_resolution}
            </div>
            <div className="text-[9px] text-slate-500">
              {analysisResult.acoustic_frequency}
              {analysisResult.assumptions_used?.is_assumed ? ' (Assumed)' : ''}
            </div>
          </div>
          <div className="hud-panel rounded-lg p-3 border border-sonar-border">
            <div className="text-[10px] text-slate-400">POST-PROCESS</div>
            <div className="text-xl font-bold text-sonar-teal mt-1">
              {analysisResult.postprocess_time_ms.toFixed(1)} ms
            </div>
            <div className="text-[9px] text-slate-500">NMS + Acoustic Physics</div>
          </div>
        </div>
      )}

      {/* Detections Manifest Table */}
      {analysisResult && (
        <div className="hud-panel rounded-xl p-4 border border-sonar-border space-y-3">
          <div className="flex items-center justify-between text-xs font-tech font-bold text-white border-b border-sonar-border pb-2">
            <span>DETECTION MANIFEST DETAILS</span>
            <span className="text-[10px] font-mono-data text-sonar-cyan font-normal">
              {analysisResult.model_status} {isSimulated ? '(SIMULATED)' : '(LIVE)'}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono-data text-left">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800 text-[11px]">
                  <th className="py-2">TARGET ID</th>
                  <th className="py-2">CLASSIFICATION TAG</th>
                  <th className="py-2">SOURCE</th>
                  <th className="py-2">CONFIDENCE</th>
                  <th className="py-2">BOUNDING BOX [px]</th>
                  <th className="py-2">EST. AREA (ASSUMED)</th>
                  <th className="py-2">ACOUSTIC REMARKS</th>
                  <th className="py-2 text-right">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {detections.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-slate-400 font-sans">
                      <div className="font-semibold text-slate-200">
                        0 objects detected above {(confidenceThreshold * 100).toFixed(0)}% confidence threshold.
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">
                        "No detected objects" does not guarantee the seabed is free of debris.
                      </div>
                    </td>
                  </tr>
                ) : (
                  detections.map((det) => (
                    <tr key={det.displayId} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-2.5 font-bold text-sonar-cyan">#{det.displayId}</td>
                      <td className="py-2.5 font-semibold text-slate-200">{det.class_name}</td>
                      <td className="py-2.5">
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded border ${
                            det.is_simulated
                              ? 'bg-amber-950/60 text-amber-300 border-amber-500/40'
                              : 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40'
                          }`}
                        >
                          {det.is_simulated
                            ? 'SIMULATED'
                            : (det.model_source || 'YOLO').toUpperCase()}
                        </span>
                      </td>
                      <td className="py-2.5 text-emerald-400 font-bold">
                        {(det.confidence * 100).toFixed(1)}%
                      </td>
                      <td className="py-2.5 text-slate-400 text-[11px]">[{det.bbox.join(', ')}]</td>
                      <td className="py-2.5 text-amber-300">
                        {(det.dimensions.length * det.dimensions.width).toFixed(1)} m²
                      </td>
                      <td className="py-2.5 text-slate-400 text-[11px] max-w-xs truncate">
                        {det.acoustic_signature}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onInspectTarget?.(det.displayId)}
                          className="px-2.5 py-1 rounded bg-sonar-panel border border-sonar-border hover:bg-sonar-cyan hover:text-slate-950 font-tech text-xs transition-colors"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Mandatory Official Validation Notice per Problem Statement Rules */}
      <div className="p-3.5 rounded-lg bg-slate-950/80 border border-amber-500/30 text-xs flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-tech font-bold text-amber-300 tracking-wide text-xs">
            Official Validation & Research Notice
          </div>
          <p className="text-[11px] text-slate-300 leading-relaxed font-sans">
            Physical dimensions, acoustic shadows, and telemetry shown for PNG/JPG/WebP uploads rely on assumed hydrographic baseline defaults (0.08 m/px swath resolution, 12.5 m towfish altitude, 42.0 m slant range), not live XTF sensor measurements.
            <strong> "No detected objects" does not guarantee that the seabed is free of debris.</strong> Field operations require certified hydrographic verification.
          </p>
        </div>
      </div>
    </div>
  );
}

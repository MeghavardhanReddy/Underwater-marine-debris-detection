import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson,
  FileUp,
  GitCompare,
  Layers,
  Play,
  RefreshCw,
  Sliders,
  Trash2,
} from 'lucide-react';
import SonarImageViewer from '../components/SonarImageViewer';
import { downloadAnnotatedImage, getDetectionColors } from '../utils/sonarExport';
import {
  checkBackendHealth,
  fetchAvailableModels,
  predictSonarImage,
} from '../services/api';
import {
  MAX_UPLOAD_BYTES,
  resetInference,
  runInference,
  validateImageFile,
} from '../utils/inferenceDisplay';

function fileToDataUrl(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

export default function SonarAnalysis({ onRecordDetection, onCompareWithOtherModel }) {
  const [models, setModels] = useState([]);
  const [selectedModelId, setSelectedModelId] = useState('');
  const [modelsLoading, setModelsLoading] = useState(true);
  const [modelsError, setModelsError] = useState('');
  const [backendStatus, setBackendStatus] = useState({ online: false });

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewDataUrl, setPreviewDataUrl] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const [confidenceThreshold, setConfidenceThreshold] = useState(0.25);
  const [iouThreshold, setIouThreshold] = useState(0.45);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [analysisError, setAnalysisError] = useState('');

  const fileInputRef = useRef(null);
  const requestSequence = useRef(0);
  const lastRecordedRef = useRef(null);

  const inferenceState = { setAnalysisResult, setAnalysisError, setIsAnalyzing };

  const selectedModel = useMemo(
    () => models.find((m) => m.model_id === selectedModelId) || null,
    [models, selectedModelId],
  );

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchAvailableModels(), checkBackendHealth()])
      .then(([availableModels, health]) => {
        if (cancelled) return;
        setModels(availableModels);
        setBackendStatus(health);
        const initialModel = availableModels.find((m) => m.checkpoint_available) || availableModels[0];
        setSelectedModelId(initialModel?.model_id || '');
        if (availableModels.length === 0) {
          setModelsError('The backend has no registered models available.');
        }
      })
      .catch(async (error) => {
        if (cancelled) return;
        setModelsError(error.message || 'Could not load models from the backend.');
        setBackendStatus(await checkBackendHealth());
      })
      .finally(() => {
        if (!cancelled) setModelsLoading(false);
      });

    return () => {
      cancelled = true;
      requestSequence.current += 1;
    };
  }, []);

  useEffect(() => {
    if (!previewUrl) return undefined;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  useEffect(() => {
    if (!analysisResult || !onRecordDetection) return;
    if (lastRecordedRef.current === analysisResult) return;
    lastRecordedRef.current = analysisResult;

    const detections = analysisResult.detections || [];
    const classes = [...new Set(detections.map((d) => d.class_name))];
    const maxConf = detections.length
      ? Math.max(...detections.map((d) => Number(d.confidence || 0)))
      : null;

    onRecordDetection({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestampIso: new Date().toISOString(),
      timestampLabel: new Date().toLocaleTimeString(),
      filename: analysisResult.filename,
      modelId: analysisResult.model_id,
      modelName: analysisResult.model_name,
      detectionCount: detections.length,
      classes,
      maxConfidence: maxConf,
      inferenceTimeMs: analysisResult.inference_time_ms,
      device: analysisResult.device,
      confidenceThreshold,
      iouThreshold,
      thumbnailUrl: previewDataUrl || '',
      rawResult: analysisResult,
    });
  }, [analysisResult, onRecordDetection, previewDataUrl, confidenceThreshold, iouThreshold]);

  const selectImage = async (file) => {
    resetInference(requestSequence, inferenceState);
    try {
      validateImageFile(file);
      const objUrl = URL.createObjectURL(file);
      setSelectedFile(file);
      setPreviewUrl(objUrl);
      const dataUrl = await fileToDataUrl(file);
      setPreviewDataUrl(dataUrl);
    } catch (error) {
      setSelectedFile(null);
      setPreviewUrl('');
      setPreviewDataUrl('');
      setAnalysisError(error.message);
    }
  };

  const handleClearImage = () => {
    resetInference(requestSequence, inferenceState);
    setSelectedFile(null);
    setPreviewUrl('');
    setPreviewDataUrl('');
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (file) selectImage(file);
    event.target.value = '';
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) selectImage(file);
  };

  const handleModelSelect = (modelId) => {
    if (modelId === selectedModelId) return;
    setSelectedModelId(modelId);
    resetInference(requestSequence, inferenceState);
  };

  const handleRunInference = async () => {
    if (!selectedFile || !selectedModel || isAnalyzing) return;
    if (!selectedModel.checkpoint_available) {
      setAnalysisError('The selected model checkpoint is unavailable on the backend.');
      return;
    }

    await runInference(
      requestSequence,
      selectedFile,
      {
        modelId: selectedModel.model_id,
        confidenceThreshold,
        iouThreshold,
      },
      predictSonarImage,
      inferenceState,
    );
  };

  const handleDownloadJson = () => {
    if (!analysisResult) return;
    const blob = new Blob([JSON.stringify(analysisResult, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const baseName = (analysisResult.filename || 'sonar-detection').replace(/\.[^.]+$/, '');
    a.href = url;
    a.download = `${baseName}_${analysisResult.model_id}_results.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const detections = useMemo(() => analysisResult?.detections || [], [analysisResult]);
  const classBreakdown = useMemo(() => {
    const counts = {};
    detections.forEach((d) => {
      counts[d.class_name] = (counts[d.class_name] || 0) + 1;
    });
    return Object.entries(counts);
  }, [detections]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Sonar Detection Workspace
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Upload a side-scan sonar image, choose a YOLOv8n model, and inspect live detections.
          </p>
        </div>
        <div
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono border self-start ${
            backendStatus.online
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
          }`}
        >
          <span className={`w-2 h-2 rounded-full ${backendStatus.online ? 'bg-emerald-400' : 'bg-amber-400'}`} />
          <span>{backendStatus.online ? 'FastAPI Ready' : 'Backend Offline'}</span>
        </div>
      </div>

      {/* Main Two-Column Workflow */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Controls Column (Steps 1, 2, 3) */}
        <div className="xl:col-span-5 space-y-5">
          {/* STEP 1: Upload Sonar Image */}
          <section className="rounded-2xl border border-slate-800/90 bg-[#051324]/90 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-md bg-cyan-400/15 border border-cyan-400/40 text-cyan-300 font-mono text-xs font-bold flex items-center justify-center">
                  1
                </span>
                <h3 className="text-sm font-semibold text-white">Upload Sonar Image</h3>
              </div>
              {selectedFile && (
                <button
                  type="button"
                  onClick={handleClearImage}
                  className="text-xs text-slate-400 hover:text-rose-300 flex items-center gap-1 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`rounded-xl border-2 border-dashed p-5 text-center transition-all ${
                isDragging
                  ? 'border-cyan-400 bg-cyan-500/10'
                  : 'border-slate-700/80 bg-slate-950/50 hover:border-cyan-500/50'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".png,.jpg,.jpeg,.bmp,.webp,image/png,image/jpeg,image/bmp,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
              <FileUp className="w-8 h-8 text-cyan-400 mx-auto mb-2.5" />
              {selectedFile ? (
                <div className="space-y-1">
                  <div className="text-sm font-medium text-white truncate px-2">{selectedFile.name}</div>
                  <div className="text-xs font-mono text-slate-400">
                    {(selectedFile.size / 1024).toFixed(1)} KB · Ready for inference
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="text-sm text-slate-200 font-medium">
                    Drag &amp; drop a side-scan sonar image here
                  </p>
                  <p className="text-xs text-slate-400">
                    Supported formats: PNG, JPG, JPEG, BMP, WebP (max {Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))} MB)
                  </p>
                </div>
              )}

              <div className="mt-4 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 rounded-lg border border-cyan-400/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-200 text-xs font-semibold transition-colors"
                >
                  {selectedFile ? 'Replace Image' : 'Browse Files'}
                </button>
              </div>
            </div>
          </section>

          {/* STEP 2: Select AI Model & Thresholds */}
          <section className="rounded-2xl border border-slate-800/90 bg-[#051324]/90 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-md bg-cyan-400/15 border border-cyan-400/40 text-cyan-300 font-mono text-xs font-bold flex items-center justify-center">
                2
              </span>
              <h3 className="text-sm font-semibold text-white">Select AI Model</h3>
            </div>

            {modelsError && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                <span>{modelsError}</span>
              </div>
            )}

            {modelsLoading ? (
              <div className="text-xs font-mono text-slate-400 py-3">Loading registered models...</div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {models.map((m) => {
                  const active = m.model_id === selectedModelId;
                  const displayAlias = m.model_id === 'crab_pot' ? 'crab_pot_v3' : m.model_id;
                  return (
                    <button
                      key={m.model_id}
                      type="button"
                      onClick={() => handleModelSelect(m.model_id)}
                      className={`text-left rounded-xl p-4 border transition-all ${
                        active
                          ? 'border-cyan-400/70 bg-cyan-500/10 shadow-[0_0_20px_-8px_rgba(0,242,254,0.45)]'
                          : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-mono text-cyan-300">
                            {displayAlias} · {m.image_size}×{m.image_size}
                          </div>
                          <div className="text-sm font-semibold text-white mt-0.5">
                            {m.model_name}
                          </div>
                        </div>
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                            m.checkpoint_available
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                              : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                          }`}
                        >
                          {m.checkpoint_available ? 'Available' : 'Missing'}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-400">
                        <span>Dataset: <strong className="text-slate-200 font-medium">{m.dataset}</strong></span>
                        <span>Class: <strong className="text-slate-200 font-medium">{(m.class_names || []).join(', ')}</strong></span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Threshold Sliders */}
            <div className="pt-2 border-t border-slate-800/80 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <Sliders className="w-3.5 h-3.5 text-teal-400" />
                <span>Inference Thresholds</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Confidence</span>
                    <span className="font-mono text-cyan-300">{confidenceThreshold.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min="0.05"
                    max="0.95"
                    step="0.05"
                    value={confidenceThreshold}
                    onChange={(e) => setConfidenceThreshold(Number(e.target.value))}
                    className="w-full accent-cyan-400"
                  />
                </label>

                <label className="block space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">NMS IoU</span>
                    <span className="font-mono text-teal-300">{iouThreshold.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min="0.10"
                    max="0.95"
                    step="0.05"
                    value={iouThreshold}
                    onChange={(e) => setIouThreshold(Number(e.target.value))}
                    className="w-full accent-teal-400"
                  />
                </label>
              </div>
            </div>
          </section>

          {/* STEP 3: Run Detection */}
          <section className="rounded-2xl border border-slate-800/90 bg-[#051324]/90 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-md bg-cyan-400/15 border border-cyan-400/40 text-cyan-300 font-mono text-xs font-bold flex items-center justify-center">
                3
              </span>
              <h3 className="text-sm font-semibold text-white">Run Detection</h3>
            </div>

            <button
              type="button"
              disabled={!selectedFile || !selectedModel || isAnalyzing || !selectedModel?.checkpoint_available}
              onClick={handleRunInference}
              className="w-full py-3.5 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-[0_0_25px_-6px_rgba(0,242,254,0.5)] disabled:shadow-none"
            >
              {isAnalyzing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Running YOLOv8 Inference...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>Run Detection</span>
                </>
              )}
            </button>

            {analysisError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200 flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
                <span>{analysisError}</span>
              </div>
            )}
          </section>
        </div>

        {/* Right Results Column (Steps 4 & 5) */}
        <div className="xl:col-span-7 space-y-5">
          {/* STEP 4: Detection Results Viewer */}
          <section className="rounded-2xl border border-slate-800/90 bg-[#051324]/90 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-md bg-cyan-400/15 border border-cyan-400/40 text-cyan-300 font-mono text-xs font-bold flex items-center justify-center">
                  4
                </span>
                <h3 className="text-sm font-semibold text-white">Detection Results</h3>
              </div>

              {analysisResult && (
                <div className="flex items-center gap-3 text-xs font-mono">
                  <span className="px-2.5 py-1 rounded-md bg-cyan-500/10 text-cyan-300 border border-cyan-400/25">
                    {detections.length} {detections.length === 1 ? 'Detection' : 'Detections'}
                  </span>
                  <span className="text-slate-400">
                    {analysisResult.inference_time_ms} ms · <span className="uppercase">{analysisResult.device}</span>
                  </span>
                </div>
              )}
            </div>

            <SonarImageViewer
              imageUrl={previewUrl}
              alt={selectedFile?.name || 'Sonar preview'}
              detections={detections}
              imageSize={analysisResult?.image_size || null}
              emptyLabel="Step 1: Upload a PNG, JPG, JPEG, BMP, or WebP sonar image to preview and analyze."
            />
          </section>

          {/* STEP 5: Results Summary */}
          <section className="rounded-2xl border border-slate-800/90 bg-[#051324]/90 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-md bg-cyan-400/15 border border-cyan-400/40 text-cyan-300 font-mono text-xs font-bold flex items-center justify-center">
                  5
                </span>
                <h3 className="text-sm font-semibold text-white">Results Summary</h3>
              </div>
              {analysisResult && (
                <span className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Completed
                </span>
              )}
            </div>

            {!analysisResult ? (
              <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/40 p-5 text-center text-xs text-slate-400">
                Run detection on an uploaded sonar image to view class breakdown, confidence scores, and export options.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3">
                    <div className="text-slate-500 text-[10px] uppercase">Model Used</div>
                    <div className="text-white font-semibold mt-1 truncate">{analysisResult.model_name}</div>
                  </div>
                  <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3">
                    <div className="text-slate-500 text-[10px] uppercase">Detections</div>
                    <div className="text-cyan-300 font-mono font-bold text-base mt-0.5">{detections.length}</div>
                  </div>
                  <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3">
                    <div className="text-slate-500 text-[10px] uppercase">Processing Time</div>
                    <div className="text-teal-300 font-mono font-semibold mt-1">
                      {analysisResult.inference_time_ms != null ? `${analysisResult.inference_time_ms} ms` : 'Not available'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3">
                    <div className="text-slate-500 text-[10px] uppercase">Device / Size</div>
                    <div className="text-slate-200 font-mono mt-1 uppercase">
                      {analysisResult.device || 'N/A'} · {analysisResult.image_size?.width}×{analysisResult.image_size?.height}
                    </div>
                  </div>
                </div>

                {/* Class Breakdown & Individual Detections */}
                {detections.length === 0 ? (
                  <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs text-slate-300">
                    No objects exceeded the current confidence threshold ({confidenceThreshold.toFixed(2)}).
                    You can lower the confidence threshold or compare with the other model.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-slate-400 flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5 text-cyan-400" />
                        Classes:
                      </span>
                      {classBreakdown.map(([cls, count]) => (
                        <span
                          key={cls}
                          className="px-2.5 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-400/30 text-cyan-200 font-mono"
                        >
                          {cls}: {count}
                        </span>
                      ))}
                    </div>

                    <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-800/90 divide-y divide-slate-800/70 bg-slate-950/50">
                      {detections.map((det, idx) => {
                        const colors = getDetectionColors(det.class_name);
                        return (
                          <div key={det.id || idx} className="px-3.5 py-2 flex items-center justify-between text-xs font-mono">
                            <span className="flex items-center gap-2">
                              <span className={`w-2 h-2 rounded-full ${colors.bg}`} />
                              <span className="text-slate-300">{det.id || `DET-${idx + 1}`}</span>
                              <span className="text-white font-semibold">{det.class_name}</span>
                            </span>
                            <span className="text-cyan-300 font-semibold">
                              {(Number(det.confidence || 0) * 100).toFixed(1)}%
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-wrap gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => downloadAnnotatedImage(previewUrl, analysisResult)}
                    className="px-3.5 py-2 rounded-lg border border-cyan-400/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-200 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Annotated Image</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <FileJson className="w-3.5 h-3.5 text-teal-400" />
                    <span>Download JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleClearImage}
                    className="px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Run Another Detection</span>
                  </button>
                  {onCompareWithOtherModel && selectedFile && (
                    <button
                      type="button"
                      onClick={() => onCompareWithOtherModel({
                        file: selectedFile,
                        previewDataUrl,
                        confidenceThreshold,
                        iouThreshold,
                      })}
                      className="px-3.5 py-2 rounded-lg border border-teal-400/40 bg-teal-500/10 hover:bg-teal-500/20 text-teal-200 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                    >
                      <GitCompare className="w-3.5 h-3.5" />
                      <span>Compare Using Other Model</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

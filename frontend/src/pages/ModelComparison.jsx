import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  FileUp,
  GitCompare,
  Info,
  Play,
  RefreshCw,
} from 'lucide-react';
import SonarImageViewer from '../components/SonarImageViewer';
import { fetchAvailableModels, predictSonarImage } from '../services/api';
import { MAX_UPLOAD_BYTES, validateImageFile } from '../utils/inferenceDisplay';

export default function ModelComparison({ initialSeed = null, onRecordDetection }) {
  const [models, setModels] = useState([]);
  const [modelsError, setModelsError] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [confidenceThreshold, setConfidenceThreshold] = useState(0.25);
  const [iouThreshold, setIouThreshold] = useState(0.45);

  const [isComparing, setIsComparing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [resultsByModel, setResultsByModel] = useState({});

  const fileInputRef = useRef(null);
  const sequenceRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    fetchAvailableModels()
      .then((list) => {
        if (!cancelled) setModels(list);
      })
      .catch((err) => {
        if (!cancelled) setModelsError(err.message || 'Could not load models from backend.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!initialSeed?.file) return;
    sequenceRef.current += 1;
    setSelectedFile(initialSeed.file);
    setPreviewUrl(URL.createObjectURL(initialSeed.file));
    if (initialSeed.confidenceThreshold != null) setConfidenceThreshold(initialSeed.confidenceThreshold);
    if (initialSeed.iouThreshold != null) setIouThreshold(initialSeed.iouThreshold);
    setResultsByModel({});
    setErrorMsg('');
  }, [initialSeed]);

  useEffect(() => {
    if (!previewUrl) return undefined;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const handleSelectFile = (file) => {
    sequenceRef.current += 1;
    setResultsByModel({});
    setErrorMsg('');
    try {
      validateImageFile(file);
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    } catch (err) {
      setSelectedFile(null);
      setPreviewUrl('');
      setErrorMsg(err.message);
    }
  };

  const handleRunComparison = async () => {
    if (!selectedFile || isComparing) return;
    const targetModels = models.filter((m) => m.checkpoint_available);
    if (targetModels.length === 0) {
      setErrorMsg('No available models returned by the backend.');
      return;
    }

    const reqId = ++sequenceRef.current;
    setIsComparing(true);
    setErrorMsg('');
    setResultsByModel({});

    try {
      const collected = {};
      // Run sequentially because the backend InferenceManager loads one active model at a time
      for (const m of targetModels) {
        const res = await predictSonarImage(selectedFile, {
          modelId: m.model_id,
          confidenceThreshold,
          iouThreshold,
        });
        if (reqId !== sequenceRef.current) return;
        collected[m.model_id] = res;
        setResultsByModel({ ...collected });

        if (onRecordDetection) {
          const dets = res.detections || [];
          onRecordDetection({
            id: `${Date.now()}-${m.model_id}`,
            timestampIso: new Date().toISOString(),
            timestampLabel: new Date().toLocaleTimeString(),
            filename: res.filename,
            modelId: res.model_id,
            modelName: res.model_name,
            detectionCount: dets.length,
            classes: [...new Set(dets.map((d) => d.class_name))],
            maxConfidence: dets.length ? Math.max(...dets.map((d) => Number(d.confidence || 0))) : null,
            inferenceTimeMs: res.inference_time_ms,
            device: res.device,
            confidenceThreshold,
            iouThreshold,
            thumbnailUrl: initialSeed?.previewDataUrl || '',
            rawResult: res,
          });
        }
      }
    } catch (err) {
      if (reqId === sequenceRef.current) {
        setErrorMsg(err.message || 'Model comparison failed.');
      }
    } finally {
      if (reqId === sequenceRef.current) {
        setIsComparing(false);
      }
    }
  };

  const crabResult = resultsByModel.crab_pot || null;
  const pipeResult = resultsByModel.pipeline || null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
          <GitCompare className="w-6 h-6 text-cyan-400" />
          <span>Side-by-Side Model Comparison</span>
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
          Run both GhostVision Crab-Pot (<code className="font-mono text-cyan-300">crab_pot_v3</code>) and SubPipeMiniSSS Pipeline detectors on the same sonar image.
        </p>
      </div>

      {/* Controls Bar */}
      <section className="rounded-2xl border border-slate-800/90 bg-[#051324]/90 p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.bmp,.webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleSelectFile(f);
                e.target.value = '';
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2.5 rounded-xl border border-cyan-400/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-200 text-xs font-semibold flex items-center gap-2 transition-colors"
            >
              <FileUp className="w-4 h-4" />
              <span>{selectedFile ? 'Change Sonar Image' : 'Upload Sonar Image'}</span>
            </button>
            <div className="text-xs text-slate-300 font-mono">
              {selectedFile
                ? `${selectedFile.name} (${(selectedFile.size / 1024).toFixed(1)} KB)`
                : `PNG, JPG, JPEG, BMP, WebP (max ${Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))} MB)`}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-xs">
              <span className="text-slate-400">Conf:</span>
              <input
                type="range"
                min="0.05"
                max="0.95"
                step="0.05"
                value={confidenceThreshold}
                onChange={(e) => setConfidenceThreshold(Number(e.target.value))}
                className="w-24 accent-cyan-400"
              />
              <span className="font-mono text-cyan-300 w-9">{confidenceThreshold.toFixed(2)}</span>
            </label>

            <label className="flex items-center gap-2 text-xs">
              <span className="text-slate-400">IoU:</span>
              <input
                type="range"
                min="0.10"
                max="0.95"
                step="0.05"
                value={iouThreshold}
                onChange={(e) => setIouThreshold(Number(e.target.value))}
                className="w-24 accent-teal-400"
              />
              <span className="font-mono text-teal-300 w-9">{iouThreshold.toFixed(2)}</span>
            </label>

            <button
              type="button"
              disabled={!selectedFile || isComparing}
              onClick={handleRunComparison}
              className="px-5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs flex items-center gap-2 transition-all"
            >
              {isComparing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Running Both Models...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>Compare Both Models</span>
                </>
              )}
            </button>
          </div>
        </div>

        {(modelsError || errorMsg) && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
            <span>{errorMsg || modelsError}</span>
          </div>
        )}

        <div className="rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-[11px] text-slate-400 flex items-start gap-2">
          <Info className="w-3.5 h-3.5 text-cyan-400 flex-shrink-0 mt-0.5" />
          <span>
            Each model is trained for a distinct target class (Crab-Pot vs. Pipeline) and evaluated sequentially via <code className="font-mono text-cyan-300">POST /predict</code>. Single-image comparison illustrates qualitative output differences and does not measure overall model accuracy.
          </span>
        </div>
      </section>

      {/* Three-Pane Visual Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Original */}
        <div className="rounded-2xl border border-slate-800/90 bg-[#051324]/90 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Original Input</h3>
            <span className="text-[11px] font-mono text-slate-400">Reference</span>
          </div>
          <SonarImageViewer
            imageUrl={previewUrl}
            alt="Original sonar input"
            compact
            showControls={false}
            emptyLabel="Upload an image above to compare."
          />
        </div>

        {/* Model 1: Crab-Pot */}
        <div className="rounded-2xl border border-amber-500/30 bg-[#051324]/90 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-mono text-amber-300 uppercase">crab_pot_v3</div>
              <h3 className="text-sm font-semibold text-white">GhostVision Crab-Pot</h3>
            </div>
            {crabResult && (
              <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/30">
                {crabResult.detections.length} det
              </span>
            )}
          </div>
          <SonarImageViewer
            imageUrl={previewUrl}
            alt="Crab-Pot detection result"
            detections={crabResult?.detections || []}
            imageSize={crabResult?.image_size || null}
            compact
            emptyLabel="Click Compare Both Models to run Crab-Pot inference."
          />
          {crabResult && (
            <div className="text-xs font-mono space-y-1 pt-1 text-slate-300">
              <div className="flex justify-between">
                <span className="text-slate-500">Classes:</span>
                <span>{[...new Set(crabResult.detections.map((d) => d.class_name))].join(', ') || 'None'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Confidences:</span>
                <span>
                  {crabResult.detections.length
                    ? crabResult.detections.map((d) => `${(d.confidence * 100).toFixed(1)}%`).join(', ')
                    : '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Inference Time:</span>
                <span className="text-cyan-300">{crabResult.inference_time_ms} ms ({crabResult.device})</span>
              </div>
            </div>
          )}
        </div>

        {/* Model 2: Pipeline */}
        <div className="rounded-2xl border border-cyan-500/30 bg-[#051324]/90 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-mono text-cyan-300 uppercase">pipeline</div>
              <h3 className="text-sm font-semibold text-white">SubPipeMiniSSS Pipeline</h3>
            </div>
            {pipeResult && (
              <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                {pipeResult.detections.length} det
              </span>
            )}
          </div>
          <SonarImageViewer
            imageUrl={previewUrl}
            alt="Pipeline detection result"
            detections={pipeResult?.detections || []}
            imageSize={pipeResult?.image_size || null}
            compact
            emptyLabel="Click Compare Both Models to run Pipeline inference."
          />
          {pipeResult && (
            <div className="text-xs font-mono space-y-1 pt-1 text-slate-300">
              <div className="flex justify-between">
                <span className="text-slate-500">Classes:</span>
                <span>{[...new Set(pipeResult.detections.map((d) => d.class_name))].join(', ') || 'None'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Confidences:</span>
                <span>
                  {pipeResult.detections.length
                    ? pipeResult.detections.map((d) => `${(d.confidence * 100).toFixed(1)}%`).join(', ')
                    : '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Inference Time:</span>
                <span className="text-cyan-300">{pipeResult.inference_time_ms} ms ({pipeResult.device})</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

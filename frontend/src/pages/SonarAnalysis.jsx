import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileUp,
  Play,
  RefreshCw,
  ServerCog,
} from 'lucide-react';
import {
  checkBackendHealth,
  fetchAvailableModels,
  predictSonarImage,
} from '../services/api';
import { bboxToPercentStyle, MAX_UPLOAD_BYTES, validateImageFile } from '../utils/inferenceDisplay';

const modelAccent = {
  crab_pot: 'border-amber-400 text-amber-300',
  pipeline: 'border-sonar-cyan text-sonar-cyan',
};

export default function SonarAnalysis() {
  const [models, setModels] = useState([]);
  const [selectedModelId, setSelectedModelId] = useState('');
  const [modelsLoading, setModelsLoading] = useState(true);
  const [modelsError, setModelsError] = useState('');
  const [backendStatus, setBackendStatus] = useState({ online: false });
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [confidenceThreshold, setConfidenceThreshold] = useState(0.25);
  const [iouThreshold, setIouThreshold] = useState(0.45);
  const [analysisError, setAnalysisError] = useState('');

  const selectedModel = useMemo(
    () => models.find((model) => model.model_id === selectedModelId) || null,
    [models, selectedModelId],
  );

  useEffect(() => {
    let cancelled = false;
    setModelsLoading(true);
    Promise.all([fetchAvailableModels(), checkBackendHealth()])
      .then(([availableModels, health]) => {
        if (cancelled) return;
        setModels(availableModels);
        setBackendStatus(health);
        const initialModel = availableModels.find((model) => model.checkpoint_available)
          || availableModels[0];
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
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!previewUrl) return undefined;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const selectImage = (file) => {
    setAnalysisResult(null);
    setAnalysisError('');
    try {
      validateImageFile(file);
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    } catch (error) {
      setSelectedFile(null);
      setPreviewUrl('');
      setAnalysisError(error.message);
    }
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (file) selectImage(file);
    event.target.value = '';
  };

  const handleRunInference = async () => {
    if (!selectedFile || !selectedModel || isAnalyzing) return;
    if (!selectedModel.checkpoint_available) {
      setAnalysisError('The selected model checkpoint is unavailable on the backend.');
      return;
    }

    setIsAnalyzing(true);
    setAnalysisError('');
    setAnalysisResult(null);
    try {
      const result = await predictSonarImage(selectedFile, {
        modelId: selectedModel.model_id,
        confidenceThreshold,
        iouThreshold,
      });
      setAnalysisResult(result);
    } catch (error) {
      setAnalysisError(error.message || 'Prediction failed. Check the backend and try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const accent = modelAccent[selectedModelId] || 'border-sonar-cyan text-sonar-cyan';

  return (
    <div className="space-y-4">
      <section className="hud-panel rounded-xl p-4 border border-sonar-border flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono-data text-slate-400">
            <span className={`flex items-center gap-1.5 font-bold ${backendStatus.online ? 'text-emerald-400' : 'text-amber-400'}`}>
              <span className={`w-2 h-2 rounded-full ${backendStatus.online ? 'bg-emerald-400' : 'bg-amber-400'}`} />
              {backendStatus.online ? 'BACKEND ONLINE' : 'BACKEND UNAVAILABLE'}
            </span>
            <span>//</span>
            <span className="text-sonar-cyan">MODEL INFERENCE</span>
          </div>
          <h1 className="font-tech text-xl md:text-2xl font-bold text-white tracking-wide mt-1">
            Sonar Image Analysis
          </h1>
          <p className="text-xs text-slate-300 max-w-3xl font-sans mt-1">
            Run either trained detector on an image. Results and boxes below come directly from the backend response.
          </p>
        </div>
        <div className="text-[11px] text-slate-400 font-mono-data flex items-center gap-2">
          <ServerCog className="w-4 h-4 text-sonar-cyan" />
          {backendStatus.managerReady ? 'MODEL MANAGER READY' : 'CHECKING MODEL MANAGER'}
        </div>
      </section>

      {(modelsError || (!backendStatus.online && backendStatus.error)) && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-950/30 p-3 text-xs text-amber-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{modelsError || backendStatus.error}</span>
        </div>
      )}
      {analysisError && (
        <div role="alert" className="rounded-lg border border-red-500/40 bg-red-950/30 p-3 text-xs text-red-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{analysisError}</span>
        </div>
      )}

      <section className="hud-panel rounded-xl p-5 border border-sonar-border space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <label className="block lg:col-span-1">
            <span className="block text-[10px] font-mono-data text-slate-400 uppercase mb-1.5">Detection model</span>
            <select
              value={selectedModelId}
              onChange={(event) => {
                setSelectedModelId(event.target.value);
                setAnalysisResult(null);
                setAnalysisError('');
              }}
              disabled={modelsLoading || models.length === 0}
              className="w-full rounded-lg bg-slate-950 text-white border border-sonar-border px-3 py-2.5 text-sm focus:border-sonar-cyan outline-none disabled:opacity-50"
            >
              {modelsLoading && <option value="">Loading models…</option>}
              {!modelsLoading && models.length === 0 && <option value="">No models available</option>}
              {models.map((model) => (
                <option key={model.model_id} value={model.model_id} disabled={!model.checkpoint_available}>
                  {model.model_id} — {model.model_name}{model.checkpoint_available ? '' : ' (checkpoint unavailable)'}
                </option>
              ))}
            </select>
          </label>

          <div className="lg:col-span-2 rounded-lg bg-slate-950/60 border border-sonar-border/50 p-3">
            {selectedModel ? (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                <span className={`font-bold border-l-2 pl-2 ${accent}`}>{selectedModel.model_name}</span>
                <span className="text-slate-400">Dataset: <b className="text-slate-200">{selectedModel.dataset || '—'}</b></span>
                <span className="text-slate-400">Classes: <b className="text-slate-200">{selectedModel.class_names?.join(', ') || '—'}</b></span>
                <span className="text-slate-400">Image size: <b className="text-slate-200">{selectedModel.image_size}px</b></span>
                <span className={selectedModel.checkpoint_available ? 'text-emerald-400' : 'text-amber-400'}>
                  {selectedModel.checkpoint_available ? 'Checkpoint available' : 'Checkpoint unavailable'}
                </span>
              </div>
            ) : (
              <div className="text-xs text-slate-400">{modelsLoading ? 'Loading model configuration…' : 'Model configuration is unavailable.'}</div>
            )}
          </div>
        </div>

        <div
          onClick={() => document.getElementById('sonar-image-input')?.click()}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            const file = event.dataTransfer.files?.[0];
            if (file) selectImage(file);
          }}
          className="border-2 border-dashed border-sonar-border/80 hover:border-sonar-cyan rounded-xl p-5 text-center cursor-pointer transition-colors bg-slate-950/40 hover:bg-cyan-950/20 group"
        >
          <input
            id="sonar-image-input"
            type="file"
            accept=".png,.jpg,.jpeg,.bmp,.webp"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="w-11 h-11 rounded-full border border-sonar-cyan/40 bg-sonar-navy/80 flex items-center justify-center mx-auto text-sonar-cyan group-hover:scale-105 transition-transform">
            <FileUp className="w-5 h-5" />
          </div>
          <h2 className="font-tech text-base font-bold text-white mt-2">
            {selectedFile ? selectedFile.name : 'Upload or drop an image'}
          </h2>
          <p className="text-xs text-slate-400 mt-1">PNG, JPG, JPEG, BMP, or WebP · 15 MB maximum</p>
          {selectedFile && (
            <p className="text-[10px] text-slate-500 mt-1">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
          <div className="bg-slate-950/60 p-3 rounded-lg border border-sonar-border/40">
            <div className="flex justify-between text-xs font-mono-data text-slate-400 mb-2">
              <span>Confidence threshold</span>
              <span className="text-sonar-cyan font-bold">{confidenceThreshold.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={confidenceThreshold}
              onChange={(event) => setConfidenceThreshold(Number(event.target.value))}
              className="w-full accent-sonar-cyan"
            />
          </div>
          <div className="bg-slate-950/60 p-3 rounded-lg border border-sonar-border/40">
            <div className="flex justify-between text-xs font-mono-data text-slate-400 mb-2">
              <span>IoU threshold</span>
              <span className="text-sonar-teal font-bold">{iouThreshold.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={iouThreshold}
              onChange={(event) => setIouThreshold(Number(event.target.value))}
              className="w-full accent-sonar-teal"
            />
          </div>
          <button
            type="button"
            onClick={handleRunInference}
            disabled={isAnalyzing || !selectedFile || !selectedModel || !selectedModel.checkpoint_available}
            className="w-full h-full min-h-[54px] py-3 px-4 rounded-lg bg-sonar-cyan hover:bg-cyan-300 text-slate-950 font-tech font-bold text-sm tracking-wider flex items-center justify-center gap-2 shadow-glow-cyan disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isAnalyzing ? (
              <><RefreshCw className="w-4 h-4 animate-spin" /><span>Running inference…</span></>
            ) : (
              <><Play className="w-4 h-4 fill-slate-950" /><span>Run inference</span></>
            )}
          </button>
        </div>

        {selectedFile && selectedModel && (
          <p className="text-[10px] text-slate-500 font-mono-data">
            Upload limit {MAX_UPLOAD_BYTES / 1024 / 1024} MB · Confidence and IoU are sent with this request.
          </p>
        )}
      </section>

      {previewUrl && (
        <section className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <ImagePanel title="Selected image" imageUrl={previewUrl} fileName={selectedFile?.name} />
          <div className="hud-panel rounded-xl overflow-hidden border border-sonar-border">
            <div className="px-4 py-2 bg-sonar-navy/90 border-b border-sonar-border flex items-center justify-between text-xs">
              <span className="font-tech font-bold text-sonar-cyan">MODEL OUTPUT</span>
              {analysisResult && <span className="text-slate-400 font-mono-data">{analysisResult.detections.length} DETECTION{analysisResult.detections.length === 1 ? '' : 'S'}</span>}
            </div>
            {!analysisResult ? (
              <div className="min-h-[280px] flex items-center justify-center p-6 text-center text-xs text-slate-400">
                {isAnalyzing ? 'Waiting for model output…' : 'Run inference to draw returned YOLO boxes over this image.'}
              </div>
            ) : (
              <div className="p-3 bg-[#02070e] min-h-[280px] flex items-center justify-center">
                <div className="relative inline-block max-w-full">
                  <img src={previewUrl} alt="Selected sonar image with model detections" className="block max-w-full max-h-[520px] w-auto h-auto rounded" />
                  <div className="absolute inset-0">
                    {analysisResult.detections.map((detection) => (
                      <div
                        key={detection.id}
                        style={bboxToPercentStyle(detection.bbox, analysisResult.image_size)}
                        className={`absolute border-2 ${selectedModelId === 'crab_pot' ? 'border-amber-300' : 'border-cyan-300'}`}
                        title={`${detection.class_name}: ${(detection.confidence * 100).toFixed(1)}%`}
                      >
                        <span className={`absolute left-0 bottom-full whitespace-nowrap px-1.5 py-0.5 text-[10px] font-mono-data text-slate-950 ${selectedModelId === 'crab_pot' ? 'bg-amber-300' : 'bg-cyan-300'}`}>
                          {detection.class_name} · {(detection.confidence * 100).toFixed(1)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {analysisResult && (
        <section className="space-y-3">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono-data">
            <Metric label="Model" value={analysisResult.model_name} />
            <Metric label="Image" value={analysisResult.filename} detail={`${analysisResult.image_size.width} × ${analysisResult.image_size.height}px`} />
            <Metric label="Detections" value={String(analysisResult.detections.length)} detail={analysisResult.detections.length ? 'Returned by backend' : 'No objects above the selected threshold'} />
            <Metric label="Inference" value={`${analysisResult.inference_time_ms} ms`} detail={analysisResult.device ? `Device: ${analysisResult.device}` : 'Device not reported'} />
          </div>

          <div className="hud-panel rounded-xl p-4 border border-sonar-border space-y-3">
            <div className="flex items-center justify-between border-b border-sonar-border pb-2">
              <span className="font-tech text-xs font-bold text-white tracking-wider">PREDICTION RESULTS</span>
              <span className={`text-[10px] font-mono-data border-l-2 pl-2 ${modelAccent[analysisResult.model_id] || 'border-sonar-cyan text-sonar-cyan'}`}>{analysisResult.model_name}</span>
            </div>
            {analysisResult.detections.length === 0 ? (
              <div className="rounded-lg bg-slate-950/60 p-4 text-sm text-slate-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                No detections for this image at the selected confidence and IoU thresholds.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs font-mono-data text-left">
                  <thead>
                    <tr className="text-slate-400 border-b border-slate-800">
                      <th className="py-2 pr-3">ID</th>
                      <th className="py-2 pr-3">CLASS</th>
                      <th className="py-2 pr-3">CONFIDENCE</th>
                      <th className="py-2">BOX [x1, y1, x2, y2]</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {analysisResult.detections.map((detection) => (
                      <tr key={detection.id}>
                        <td className="py-2.5 pr-3 text-slate-400">{detection.id}</td>
                        <td className={`py-2.5 pr-3 font-semibold ${selectedModelId === 'crab_pot' ? 'text-amber-300' : 'text-cyan-300'}`}>{detection.class_name}</td>
                        <td className="py-2.5 pr-3 text-emerald-300">{(detection.confidence * 100).toFixed(1)}%</td>
                        <td className="py-2.5 text-slate-300">
                          {detection.bbox.x1.toFixed(1)}, {detection.bbox.y1.toFixed(1)}, {detection.bbox.x2.toFixed(1)}, {detection.bbox.y2.toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function ImagePanel({ title, imageUrl, fileName }) {
  return (
    <div className="hud-panel rounded-xl overflow-hidden border border-sonar-border">
      <div className="px-4 py-2 bg-sonar-navy/90 border-b border-sonar-border flex items-center justify-between text-xs">
        <span className="font-tech font-bold text-slate-200">{title}</span>
        <span className="text-[10px] text-slate-500 font-mono-data truncate ml-3">{fileName}</span>
      </div>
      <div className="p-3 bg-[#02070e] min-h-[280px] flex items-center justify-center">
        <img src={imageUrl} alt="Selected sonar image" className="block max-w-full max-h-[520px] w-auto h-auto rounded" />
      </div>
    </div>
  );
}

function Metric({ label, value, detail }) {
  return (
    <div className="hud-panel rounded-lg p-3 border border-sonar-border min-w-0">
      <div className="text-[10px] text-slate-400 uppercase">{label}</div>
      <div className="text-sm font-bold text-white mt-1 truncate" title={value}>{value}</div>
      {detail && <div className="text-[10px] text-slate-500 mt-1">{detail}</div>}
    </div>
  );
}

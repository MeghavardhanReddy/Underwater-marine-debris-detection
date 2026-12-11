import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Cpu,
  GitCompare,
  History,
  Radar,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { API_BASE_URL, fetchAvailableModels } from '../services/api';

export default function Overview({ setActiveTab, backendStatus, sessionHistory = [] }) {
  const [models, setModels] = useState([]);
  const [modelsError, setModelsError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchAvailableModels()
      .then((list) => {
        if (!cancelled) {
          setModels(list);
          setModelsError('');
        }
      })
      .catch((err) => {
        if (!cancelled) setModelsError(err.message || 'Unable to fetch models.');
      });
    return () => {
      cancelled = true;
    };
  }, [backendStatus?.online]);

  const online = Boolean(backendStatus?.online);

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="rounded-2xl border border-cyan-500/25 bg-gradient-to-br from-[#06182c]/95 via-[#041223]/95 to-[#030c18]/95 p-6 lg:p-8 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono bg-cyan-500/10 text-cyan-300 border border-cyan-400/25">
              <Radar className="w-3.5 h-3.5" />
              <span>SIH 26057 · Side-Scan Sonar Object Detection</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              AI-Powered Underwater Marine Debris &amp; Anomaly Detection
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Analyze side-scan sonar imagery using two registered YOLOv8n detectors —
              GhostVision Crab-Pot Detection and SubPipeMiniSSS Pipeline Detection —
              through a FastAPI inference service with lazy GPU/CPU fallback.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-3 flex-shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('analysis')}
              className="px-5 py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 shadow-[0_0_25px_-6px_rgba(0,242,254,0.55)] transition-all active:scale-[0.98]"
            >
              <Radar className="w-4 h-4" />
              <span>Start Sonar Detection</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('compare')}
              className="px-5 py-3 rounded-xl border border-cyan-400/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-200 font-semibold text-sm flex items-center justify-center gap-2 transition-all"
            >
              <GitCompare className="w-4 h-4" />
              <span>Compare Models</span>
            </button>
          </div>
        </div>
      </section>

      {/* Live System Status Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-800/90 bg-[#051324]/90 p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5 font-medium">
              <Server className="w-4 h-4 text-cyan-400" />
              Backend Connection
            </span>
            <span className={`font-mono font-semibold ${online ? 'text-emerald-400' : 'text-amber-400'}`}>
              {online ? 'ONLINE' : 'OFFLINE'}
            </span>
          </div>
          <div className="text-lg font-semibold text-white">
            {online ? 'FastAPI Service Ready' : 'Backend Unreachable'}
          </div>
          <div className="text-xs font-mono text-slate-400 truncate">
            Endpoint: {API_BASE_URL}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#051324]/90 p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5 font-medium">
              <Cpu className="w-4 h-4 text-teal-400" />
              Inference Engine
            </span>
            <span className="font-mono text-slate-300 uppercase">
              {backendStatus?.device || 'Idle'}
            </span>
          </div>
          <div className="text-lg font-semibold text-white">
            {backendStatus?.modelLoaded
              ? `Loaded: ${backendStatus.activeModelId}`
              : backendStatus?.managerReady
                ? 'Manager Ready (Lazy Load)'
                : 'Not Available'}
          </div>
          <div className="text-xs text-slate-400">
            {online
              ? `${backendStatus?.details?.available_model_count ?? 0} of ${backendStatus?.details?.registered_model_count ?? 0} checkpoints verified`
              : 'Start FastAPI backend to verify checkpoints'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#051324]/90 p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5 font-medium">
              <Activity className="w-4 h-4 text-cyan-400" />
              Session Detections
            </span>
            <span className="font-mono text-cyan-300">Browser Session</span>
          </div>
          <div className="text-lg font-semibold text-white">
            {sessionHistory.length} {sessionHistory.length === 1 ? 'Run Recorded' : 'Runs Recorded'}
          </div>
          <div className="text-xs text-slate-400">
            In-memory history for the current browser session
          </div>
        </div>
      </section>

      {/* Registered Models */}
      <section className="rounded-2xl border border-slate-800/90 bg-[#051324]/90 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-white">Registered Detection Models</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Live metadata from <code className="font-mono text-cyan-300">GET /models</code>
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-teal-400" />
            Protected Registry
          </span>
        </div>

        {modelsError && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
            {modelsError}
          </div>
        )}

        {models.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {models.map((m) => (
              <div
                key={m.model_id}
                className="rounded-xl border border-cyan-500/20 bg-slate-950/65 p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-cyan-300 uppercase">
                      {m.model_id === 'crab_pot' ? 'crab_pot_v3 · ID: crab_pot' : `ID: ${m.model_id}`}
                    </div>
                    <h4 className="text-base font-semibold text-white mt-0.5">{m.model_name}</h4>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono ${
                      m.checkpoint_available
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    {m.checkpoint_available ? 'Ready' : 'Missing'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs pt-1">
                  <div className="rounded-lg bg-slate-900/80 p-2.5 border border-slate-800">
                    <div className="text-slate-500 text-[10px] uppercase">Dataset</div>
                    <div className="text-slate-200 font-medium mt-0.5 truncate">{m.dataset}</div>
                  </div>
                  <div className="rounded-lg bg-slate-900/80 p-2.5 border border-slate-800">
                    <div className="text-slate-500 text-[10px] uppercase">Classes</div>
                    <div className="text-slate-200 font-medium mt-0.5 truncate">
                      {(m.class_names || []).join(', ') || 'Not available'}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-900/80 p-2.5 border border-slate-800">
                    <div className="text-slate-500 text-[10px] uppercase">Input Size</div>
                    <div className="text-cyan-300 font-mono font-medium mt-0.5">{m.image_size}×{m.image_size}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : !modelsError && (
          <div className="text-xs text-slate-400 font-mono py-4">
            Loading model metadata...
          </div>
        )}
      </section>

      {/* Recent Session Detection Activity */}
      <section className="rounded-2xl border border-slate-800/90 bg-[#051324]/90 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-white flex items-center gap-2">
            <History className="w-4 h-4 text-cyan-400" />
            Recent Detection Activity
          </h3>
          {sessionHistory.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className="text-xs text-cyan-300 hover:text-cyan-200 font-medium"
            >
              View All History →
            </button>
          )}
        </div>

        {sessionHistory.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/40 p-6 text-center space-y-2">
            <p className="text-sm text-slate-400">No detections have been run in this browser session yet.</p>
            <button
              type="button"
              onClick={() => setActiveTab('analysis')}
              className="text-xs text-cyan-300 hover:text-cyan-200 font-medium"
            >
              Upload a sonar image to run your first detection →
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {sessionHistory.slice(0, 4).map((item) => (
              <div key={item.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  {item.thumbnailUrl && (
                    <img
                      src={item.thumbnailUrl}
                      alt={item.filename}
                      className="w-10 h-10 rounded-lg object-cover border border-slate-700 flex-shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-slate-200 font-medium truncate">{item.filename}</div>
                    <div className="text-slate-400 font-mono text-[11px]">
                      {item.modelName} · {item.timestampLabel}
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono flex-shrink-0">
                  <div className="text-cyan-300 font-semibold">{item.detectionCount} detections</div>
                  <div className="text-slate-500 text-[11px]">
                    {item.inferenceTimeMs != null ? `${item.inferenceTimeMs} ms` : 'Not available'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

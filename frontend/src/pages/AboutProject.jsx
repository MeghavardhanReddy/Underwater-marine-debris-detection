import React from 'react';
import {
  ArrowRight,
  Cpu,
  Database,
  Layers,
  Radar,
  Server,
  Sparkles,
} from 'lucide-react';

const WORKFLOW_STEPS = [
  'Sonar Image',
  'Image Upload',
  'Validation & Preprocessing',
  'YOLOv8 Detection',
  'Bounding Boxes & Confidence',
  'FastAPI Backend',
  'React Dashboard',
  'Results Visualization',
];

export default function AboutProject({ backendStatus }) {
  const models = backendStatus?.details?.models || [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
          About the Project
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
          SIH 26057 — AI-Powered Underwater Marine Debris &amp; Anomaly Detection using Side-Scan Sonar Imagery
        </p>
      </div>

      {/* Problem Statement & Solution */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-slate-800/90 bg-[#051324]/90 p-6 space-y-3">
          <h3 className="text-base font-semibold text-white flex items-center gap-2">
            <Radar className="w-4 h-4 text-cyan-400" />
            Problem Statement &amp; Sonar Modality
          </h3>
          <p className="text-sm text-slate-300 leading-relaxed">
            Optical underwater cameras suffer severe attenuation and turbidity in coastal and deep-water environments. Side-Scan Sonar (SSS) maps wide seafloor swaths acoustically, capturing bright target returns paired with dark acoustic shadows. Manual review of long sonar waterfalls is slow and error-prone, creating a need for automated target localization.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800/90 bg-[#051324]/90 p-6 space-y-3">
          <h3 className="text-base font-semibold text-white flex items-center gap-2">
            <Cpu className="w-4 h-4 text-teal-400" />
            Implemented Detection Architecture
          </h3>
          <p className="text-sm text-slate-300 leading-relaxed">
            The current system serves two single-class YOLOv8n object detectors through a FastAPI inference backend and a React + Vite visualization dashboard. Uploaded PNG, JPG, JPEG, BMP, or WebP images (up to 15 MB) are validated via Pillow, resized by Ultralytics YOLO to the registered model&apos;s configured input size (<code className="font-mono text-cyan-300">640×640</code>), and returned with pixel bounding boxes, confidence scores, and inference latency.
          </p>
        </div>
      </section>

      {/* Architecture Pipeline Diagram */}
      <section className="rounded-2xl border border-cyan-500/25 bg-[#051324]/90 p-6 space-y-4">
        <h3 className="text-base font-semibold text-white flex items-center gap-2">
          <Layers className="w-4 h-4 text-cyan-400" />
          End-to-End Inference Workflow
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          {WORKFLOW_STEPS.map((step, idx) => (
            <React.Fragment key={step}>
              <div className="px-3.5 py-2 rounded-xl border border-cyan-500/25 bg-slate-950/75 text-xs font-medium text-slate-200">
                <span className="text-cyan-400 font-mono mr-1.5">0{idx + 1}</span>
                {step}
              </div>
              {idx < WORKFLOW_STEPS.length - 1 && (
                <ArrowRight className="w-4 h-4 text-slate-500 flex-shrink-0" />
              )}
            </React.Fragment>
          ))}
        </div>
      </section>

      {/* Registered Models & Stack */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-slate-800/90 bg-[#051324]/90 p-6 space-y-4">
          <h3 className="text-base font-semibold text-white flex items-center gap-2">
            <Database className="w-4 h-4 text-cyan-400" />
            Implemented Models
          </h3>
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-1.5">
              <div className="font-mono text-amber-300">1. GhostVision Crab-Pot Detector (crab_pot_v3)</div>
              <p className="text-slate-300 leading-relaxed">
                YOLOv8n trained on the GhostVision Side-Scan Sonar dataset (640×640, single class: <code className="font-mono text-white">Crab-Pot</code>) to localize derelict crab pots and small acoustic contacts.
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-1.5">
              <div className="font-mono text-cyan-300">2. SubPipeMiniSSS Pipeline Detector (pipeline)</div>
              <p className="text-slate-300 leading-relaxed">
                YOLOv8n trained on the SubPipeMiniSSS Side-Scan Sonar dataset (640×640, single class: <code className="font-mono text-white">Pipeline</code>) to detect subsea pipeline structures.
              </p>
            </div>
            {models.length > 0 && (
              <div className="text-[11px] font-mono text-slate-400">
                Live registry reports {models.length} registered models.
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800/90 bg-[#051324]/90 p-6 space-y-4">
          <h3 className="text-base font-semibold text-white flex items-center gap-2">
            <Server className="w-4 h-4 text-teal-400" />
            Technology Stack &amp; Future Work
          </h3>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-3">
              <div className="text-slate-500 text-[10px] uppercase">Frontend</div>
              <div className="text-slate-200 font-medium mt-0.5">React 19, Vite, Tailwind CSS, Lucide</div>
            </div>
            <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-3">
              <div className="text-slate-500 text-[10px] uppercase">Backend</div>
              <div className="text-slate-200 font-medium mt-0.5">FastAPI, Pillow, Ultralytics YOLOv8</div>
            </div>
          </div>

          <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4 space-y-1.5">
            <div className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Planned Future Work (Not Yet Implemented)
            </div>
            <ul className="text-xs text-slate-300 space-y-1 list-disc list-inside">
              <li>Stage 2 multi-class shipwreck and marine debris expansion (e.g., AI4Shipwrecks pending dataset acquisition).</li>
              <li>Native XTF sonar waterfall ingestion and persistent database-backed mission history.</li>
              <li>Expanded independent multi-survey evaluation across additional sonar recordings.</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}

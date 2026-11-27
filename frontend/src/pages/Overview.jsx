import React from 'react';
import { Radar, Workflow, Crosshair, ArrowRight } from 'lucide-react';
export default function Overview({ setActiveTab }) {
  return <div className="space-y-5">
    <div className="hud-panel rounded-xl p-6 border border-sonar-border relative overflow-hidden"><div className="relative z-10 max-w-4xl space-y-3">
      <div className="flex items-center gap-2 text-xs font-mono-data"><span className="px-2 py-0.5 rounded bg-cyan-950/90 text-sonar-cyan border border-sonar-cyan/40">SMART INDIA HACKATHON // PROBLEM STATEMENT ID: 26057</span><span className="text-slate-400">•</span><span className="text-emerald-400 font-semibold">TWO-MODEL DETECTION APPLICATION</span></div>
      <h1 className="font-tech text-2xl md:text-3xl font-bold text-white tracking-wide">AI-Powered Underwater Marine Debris and Anomaly Detection System</h1>
      <p className="text-xs md:text-sm text-slate-300 font-sans leading-relaxed">Upload a side-scan sonar image and run one of the registered Ultralytics YOLO detectors: GhostVision for Crab-Pot targets or SubPipeMiniSSS for Pipeline targets. The application displays returned class labels, confidence scores, and bounding boxes.</p>
      <div className="flex flex-wrap items-center gap-3 pt-2">
        <button onClick={() => setActiveTab('analysis')} className="px-4 py-2 rounded-lg bg-sonar-cyan hover:bg-cyan-300 text-slate-950 font-tech font-bold text-xs tracking-wider flex items-center gap-2 shadow-glow-cyan transition-all"><Radar className="w-4 h-4 stroke-[2.5]" /><span>Launch Sonar Analysis</span><ArrowRight className="w-3.5 h-3.5" /></button>
        <button onClick={() => setActiveTab('results')} className="px-4 py-2 rounded-lg hud-panel hover:bg-slate-800 text-slate-200 font-tech font-bold text-xs tracking-wider flex items-center gap-2 transition-all"><Crosshair className="w-4 h-4 text-sonar-teal" /><span>Open Detection Results</span></button>
        <button onClick={() => setActiveTab('workflow')} className="px-4 py-2 rounded-lg hud-panel hover:bg-slate-800 text-slate-200 font-tech font-bold text-xs tracking-wider flex items-center gap-2 transition-all"><Workflow className="w-4 h-4 text-amber-400" /><span>View System Workflow</span></button>
      </div>
    </div></div>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono-data">
      <div className="hud-panel rounded-xl p-4 border border-sonar-border"><div className="text-[10px] text-slate-400 uppercase">REGISTERED DETECTORS</div><div className="text-xl font-bold text-sonar-cyan mt-1">2 models</div><div className="text-[10px] text-slate-500 mt-0.5">GhostVision · SubPipeMiniSSS</div></div>
      <div className="hud-panel rounded-xl p-4 border border-sonar-border"><div className="text-[10px] text-slate-400 uppercase">DETECTION CLASSES</div><div className="text-xl font-bold text-sonar-teal mt-1">1 per model</div><div className="text-[10px] text-slate-500 mt-0.5">Crab-Pot · Pipeline</div></div>
      <div className="hud-panel rounded-xl p-4 border border-sonar-border"><div className="text-[10px] text-slate-400 uppercase">CONFIGURED INFERENCE SIZES</div><div className="text-xl font-bold text-amber-400 mt-1">512 · 640 px</div><div className="text-[10px] text-slate-500 mt-0.5">GhostVision · SubPipeMiniSSS</div></div>
    </div>
  </div>;
}
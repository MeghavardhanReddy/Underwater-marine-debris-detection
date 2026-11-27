import React from 'react';
import { ArrowRight, ClipboardList, Image as ImageIcon } from 'lucide-react';

export default function DetectionResults({ onOpenAnalysis }) {
  return (
    <div className="space-y-4">
      <section className="hud-panel rounded-xl p-4 border border-sonar-border">
        <div className="flex items-center gap-2 text-xs font-mono-data text-slate-400">
          <span className="text-sonar-cyan font-bold">MODEL OUTPUT</span>
          <span>//</span>
          <span>DETECTION RESULTS</span>
        </div>
        <h1 className="font-tech text-xl md:text-2xl font-bold text-white tracking-wide mt-1">
          Detection Results
        </h1>
        <p className="text-xs text-slate-300 mt-1">
          Results are created by a live backend prediction from Sonar Analysis.
        </p>
      </section>

      <section className="hud-panel rounded-xl border border-sonar-border p-8 md:p-12 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-full bg-sonar-cyan/10 border border-sonar-cyan/30 flex items-center justify-center text-sonar-cyan">
          <ClipboardList className="w-7 h-7" />
        </div>
        <h2 className="font-tech text-lg font-bold text-white">No saved prediction in this view</h2>
        <p className="text-sm text-slate-400 max-w-xl mx-auto">
          Upload an image and run either registered detector to see its actual classes, confidence scores, and bounding boxes. This page no longer shows sample detections or inferred object dimensions.
        </p>
        <button
          type="button"
          onClick={onOpenAnalysis}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sonar-cyan text-slate-950 font-tech font-bold text-xs"
        >
          <ImageIcon className="w-4 h-4" />
          Open Sonar Analysis
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>
    </div>
  );
}

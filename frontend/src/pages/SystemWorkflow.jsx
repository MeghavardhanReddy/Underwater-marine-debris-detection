import React from 'react';
import { Workflow } from 'lucide-react';
const steps=[
 {code:'01',title:'Choose an image',description:'Upload a sonar raster image in PNG, JPG, JPEG, BMP, or WebP format.'},
 {code:'02',title:'Validate upload',description:'FastAPI checks the supported extension, 15 MB upload limit, and actual image content.'},
 {code:'03',title:'Select a registered model',description:'The request includes crab_pot or pipeline, plus the selected confidence and IoU thresholds.'},
 {code:'04',title:'Resolve model configuration',description:'The AIML registry supplies the selected model metadata and checkpoint path to the inference manager.'},
 {code:'05',title:'Run YOLO detection',description:'The manager loads and runs the selected Ultralytics YOLO checkpoint, using its configured image size and available device.'},
 {code:'06',title:'Return structured results',description:'The API returns class IDs and names, confidence scores, bounding boxes, image size, timing, and available model/device metadata.'},
 {code:'07',title:'Review detections',description:'React displays the uploaded image with returned boxes, labels, and confidence values, including an empty state when none are returned.'},
];
export default function SystemWorkflow() {
 return <div className="space-y-4">
  <section className="hud-panel rounded-xl p-4 border border-sonar-border"><div className="flex items-center gap-2 text-xs font-mono-data text-slate-400"><Workflow className="w-4 h-4 text-sonar-cyan"/><span className="text-sonar-cyan font-bold">IMPLEMENTED INFERENCE WORKFLOW</span></div><h1 className="font-tech text-xl md:text-2xl font-bold text-white tracking-wide mt-1">Image Upload to Detection Results</h1><p className="text-xs text-slate-300 max-w-3xl mt-1">This view describes the current React, FastAPI, and AIML inference path. It does not represent raw sonar telemetry processing or an acoustic preprocessing pipeline.</p></section>
  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">{steps.map(step=><article key={step.code} className="hud-panel rounded-xl p-4 border border-sonar-border"><div className="flex items-center gap-2 text-[10px] font-mono-data text-sonar-cyan"><span className="rounded bg-cyan-950/70 border border-sonar-cyan/30 px-1.5 py-0.5">{step.code}</span><span>INFERENCE STEP</span></div><h2 className="font-tech text-sm font-bold text-white mt-3">{step.title}</h2><p className="text-xs text-slate-300 font-sans leading-relaxed mt-2">{step.description}</p></article>)}</div>
  <section className="hud-panel rounded-xl p-4 border border-dashed border-slate-700"><h2 className="font-tech text-xs font-bold text-slate-200">Future scope</h2><p className="text-xs text-slate-400 mt-2">Raw XTF/JSF ingestion, acoustic corrections, shadow-based height estimation, cloud synchronization, and feedback-driven retraining are not implemented in the current application.</p></section>
 </div>;
}
import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, RefreshCw, Server, Globe } from 'lucide-react';
import { API_BASE_URL, checkBackendHealth } from '../services/api';
export default function SettingsPage() {
 const [isChecking,setIsChecking]=useState(false);
 const [healthStatus,setHealthStatus]=useState(null);
 const testConnection=async()=>{setIsChecking(true);const status=await checkBackendHealth();setHealthStatus(status);setIsChecking(false);};
 useEffect(()=>{testConnection();},[]);
 return <div className="space-y-4 max-w-4xl">
  <div className="hud-panel rounded-xl p-4 border border-sonar-border"><div className="flex items-center gap-2 text-xs font-mono-data text-slate-400"><span className="text-sonar-cyan font-bold">SYSTEM SETTINGS</span><span>//</span><span>BACKEND STATUS AND API INFORMATION</span></div><h1 className="font-tech text-xl md:text-2xl font-bold text-white tracking-wide mt-1">Backend Connection</h1><p className="text-xs text-slate-300 font-sans mt-0.5">Configure VITE_API_URL before starting Vite. Detection confidence and IoU thresholds are set on Sonar Analysis.</p></div>
  <section className="hud-panel rounded-xl p-5 border border-sonar-border space-y-4">
   <div className="flex items-center justify-between border-b border-sonar-border pb-3"><div className="flex items-center gap-2"><Server className="w-4 h-4 text-sonar-cyan"/><span className="font-tech text-sm font-bold text-white">FastAPI Service</span></div><span className="text-[10px] font-mono-data text-slate-400">VITE_API_URL</span></div>
   <div><label htmlFor="api-base-url" className="text-xs font-mono-data text-slate-300 block mb-1.5">API base URL used by this frontend:</label><input id="api-base-url" type="text" value={API_BASE_URL} readOnly className="w-full bg-slate-950/80 border border-sonar-border rounded-lg px-3 py-2 text-xs font-mono-data text-slate-200"/><p className="text-[11px] text-slate-500 mt-2">This value is read-only here. Set VITE_API_URL in the frontend environment before launching the Vite development server.</p></div>
   <button onClick={testConnection} disabled={isChecking} className="px-4 py-2 rounded-lg bg-sonar-cyan text-slate-950 font-tech font-bold text-xs flex items-center gap-2 hover:bg-cyan-300 transition-all disabled:opacity-50">{isChecking?<RefreshCw className="w-3.5 h-3.5 animate-spin"/>:<Globe className="w-3.5 h-3.5"/>}<span>Test Health</span></button>
   {healthStatus&&<div className={'p-3 rounded-lg border text-xs font-mono-data flex items-center justify-between '+(healthStatus.online?'bg-emerald-950/40 border-emerald-500/40 text-emerald-300':'bg-amber-950/30 border-amber-500/40 text-amber-300')}><div className="flex items-center gap-2">{healthStatus.online?<CheckCircle2 className="w-4 h-4 text-emerald-400"/>:<AlertCircle className="w-4 h-4 text-amber-400"/>}<span>{healthStatus.online?'Backend Online (Model Loaded: '+(healthStatus.modelLoaded?'YES':'NO')+')':'Backend Offline — prediction unavailable'}</span></div><span className="text-[10px] uppercase font-bold">{healthStatus.online?'CONNECTED':'OFFLINE'}</span></div>}
  </section>
  <section className="hud-panel rounded-xl p-5 border border-sonar-border space-y-3"><h2 className="font-tech text-sm font-bold text-white border-b border-sonar-border pb-2">Backend API endpoints</h2><div className="space-y-2 font-mono-data text-xs">
   <div className="p-2.5 rounded bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-3"><span className="text-slate-200">GET /health</span><span className="text-slate-400 text-right">Backend and model-manager health, including active-model state</span></div>
   <div className="p-2.5 rounded bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-3"><span className="text-slate-200">GET /models</span><span className="text-slate-400 text-right">Registered model metadata</span></div>
   <div className="p-2.5 rounded bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-3"><span className="text-slate-200">POST /predict</span><span className="text-slate-400 text-right">JSON detections with class, confidence, bounding box, and available response metadata</span></div>
  </div></section>
 </div>;
}
import React from 'react';
import { CheckCircle2, Menu, Radar, Upload } from 'lucide-react';

export default function Header({
  onQuickUploadClick,
  backendStatus,
  onToggleMobileNav,
}) {
  const online = Boolean(backendStatus?.online);
  const loadedModel = backendStatus?.modelLoaded
    ? backendStatus?.details?.models?.find((m) => m.model_id === backendStatus.activeModelId)?.model_name
      || backendStatus.activeModelId
    : null;

  return (
    <header className="flex-shrink-0 w-full z-40 border-b border-cyan-500/20 bg-[#04101f]/95 backdrop-blur-md px-4 lg:px-6 py-3 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleMobileNav}
          className="lg:hidden p-2 rounded-lg border border-slate-700/80 bg-slate-900/70 text-slate-200 hover:border-cyan-400/50 hover:text-cyan-300 transition-colors"
          aria-label="Toggle navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="w-10 h-10 rounded-xl border border-cyan-400/35 bg-gradient-to-br from-cyan-500/20 to-teal-500/10 flex items-center justify-center shadow-[0_0_20px_-6px_rgba(0,242,254,0.45)]">
          <Radar className="w-5 h-5 text-cyan-300" />
        </div>

        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base sm:text-lg font-semibold tracking-tight text-white">
              Subsea Sonar AI
            </h1>
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-medium bg-cyan-500/10 text-cyan-300 border border-cyan-400/25">
              SIH 26057
            </span>
          </div>
          <p className="text-xs text-slate-400 hidden sm:block">
            Underwater Marine Debris &amp; Anomaly Detection · Side-Scan Sonar
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3">
        <div
          className={`hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono border ${
            online
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
          }`}
        >
          {online ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <span className="w-2 h-2 rounded-full bg-amber-400" />
          )}
          <span>{online ? 'FastAPI Connected' : 'Backend Offline'}</span>
          {online && loadedModel && (
            <span className="text-slate-400 border-l border-slate-700 pl-2">
              Active: <span className="text-cyan-300">{loadedModel}</span>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onQuickUploadClick}
          className="px-3.5 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-xs flex items-center gap-2 transition-all shadow-[0_0_20px_-5px_rgba(0,242,254,0.5)] active:scale-[0.98]"
        >
          <Upload className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>Run Detection</span>
        </button>
      </div>
    </header>
  );
}

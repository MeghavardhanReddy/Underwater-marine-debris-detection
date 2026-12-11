import React from 'react';
import {
  BookOpen,
  Cpu,
  GitCompare,
  History,
  LayoutDashboard,
  Radar,
  Wifi,
  X,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'analysis', label: 'Sonar Detection', icon: Radar },
  { id: 'compare', label: 'Model Comparison', icon: GitCompare },
  { id: 'history', label: 'Detection History', icon: History },
  { id: 'about', label: 'About Project', icon: BookOpen },
];

export default function Sidebar({
  activeTab,
  setActiveTab,
  backendStatus,
  historyCount = 0,
  mobileOpen = false,
  onCloseMobile,
}) {
  const backendConnected = Boolean(backendStatus?.online);
  const models = backendStatus?.details?.models || [];
  const activeModel = backendStatus?.modelLoaded
    ? models.find((m) => m.model_id === backendStatus.activeModelId)
    : null;

  const content = (
    <aside className="w-64 flex-shrink-0 border-r border-cyan-500/20 bg-[#041120]/95 backdrop-blur-md flex flex-col justify-between p-4 h-full overflow-y-auto">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-1">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-cyan-300/80">
              Navigation
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              YOLOv8 Sonar Suite
            </div>
          </div>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/70"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <nav className="space-y-1.5" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (onCloseMobile) onCloseMobile();
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-cyan-400/15 text-cyan-300 border border-cyan-400/40 shadow-[0_0_20px_-8px_rgba(0,242,254,0.45)]'
                    : 'text-slate-300 border border-transparent hover:text-white hover:bg-slate-800/55'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-cyan-300' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </span>
                {item.id === 'history' && historyCount > 0 && (
                  <span className="text-[11px] font-mono px-1.5 py-0.5 rounded-md bg-slate-800 text-cyan-300 border border-slate-700">
                    {historyCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400 flex items-center gap-1.5 font-medium">
              <Cpu className="w-3.5 h-3.5 text-teal-400" />
              Registered Models
            </span>
            <span className="font-mono text-slate-300">
              {backendConnected ? `${backendStatus?.details?.available_model_count ?? models.length}/${backendStatus?.details?.registered_model_count ?? models.length}` : '—'}
            </span>
          </div>
          {models.length > 0 ? (
            <div className="space-y-1.5">
              {models.map((m) => (
                <div
                  key={m.model_id}
                  className="flex items-center justify-between text-[11px] rounded-lg bg-slate-900/70 px-2.5 py-1.5 border border-slate-800/80"
                >
                  <span className="text-slate-200 truncate pr-2">{m.model_id}</span>
                  <span className={m.checkpoint_available ? 'text-emerald-400 font-mono' : 'text-amber-400 font-mono'}>
                    {m.checkpoint_available ? `${m.image_size}px` : 'Missing'}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-slate-500">
              {backendConnected ? 'No models returned by /health.' : 'Connect FastAPI backend to inspect models.'}
            </p>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-cyan-500/20 bg-slate-950/75 p-3.5 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-slate-400 flex items-center gap-1.5">
            <Wifi className="w-3.5 h-3.5 text-teal-400" />
            API Status
          </span>
          <span className={`font-mono font-semibold ${backendConnected ? 'text-emerald-400' : 'text-amber-400'}`}>
            {backendConnected ? 'ONLINE' : 'OFFLINE'}
          </span>
        </div>
        <div className="border-t border-slate-800/90 pt-2 space-y-1 text-[11px] font-mono">
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Loaded:</span>
            <span className="text-cyan-300 truncate text-right">
              {activeModel?.model_name || (backendStatus?.modelLoaded ? backendStatus.activeModelId : 'Lazy (on first run)')}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Device:</span>
            <span className="text-slate-300 uppercase">
              {backendStatus?.device || 'Idle'}
            </span>
          </div>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-full">{content}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}

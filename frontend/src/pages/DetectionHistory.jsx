import React, { useState } from 'react';
import {
  Clock,
  FileJson,
  History,
  Radar,
  Trash2,
  X,
} from 'lucide-react';
import SonarImageViewer from '../components/SonarImageViewer';

export default function DetectionHistory({ history = [], onClearHistory, onOpenDetection }) {
  const [selectedEntry, setSelectedEntry] = useState(null);

  const handleDownloadJson = (entry) => {
    if (!entry?.rawResult) return;
    const blob = new Blob([JSON.stringify(entry.rawResult, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(entry.filename || 'detection').replace(/\.[^.]+$/, '')}_${entry.modelId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <History className="w-6 h-6 text-cyan-400" />
            <span>Session Detection History</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            In-memory browser session log of inferences executed via FastAPI (not persisted on backend).
          </p>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setSelectedEntry(null);
              onClearHistory();
            }}
            className="px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-rose-300 text-xs font-medium flex items-center gap-1.5 self-start transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Session History</span>
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-[#051324]/70 p-10 text-center space-y-3">
          <Radar className="w-10 h-10 text-slate-600 mx-auto" />
          <div className="text-base font-semibold text-slate-200">No Session Detections Yet</div>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Run an inference on the Sonar Detection or Model Comparison page to inspect thumbnails, timestamps, and detection breakdowns here.
          </p>
          <button
            type="button"
            onClick={onOpenDetection}
            className="mt-2 px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-xs transition-colors"
          >
            Go to Sonar Detection
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className={`${selectedEntry ? 'lg:col-span-6' : 'lg:col-span-12'} space-y-3`}>
            {history.map((item) => {
              const active = selectedEntry?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedEntry(item)}
                  className={`w-full text-left rounded-xl border p-4 flex items-center justify-between gap-4 transition-all ${
                    active
                      ? 'border-cyan-400/60 bg-cyan-500/10'
                      : 'border-slate-800/90 bg-[#051324]/90 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {item.thumbnailUrl ? (
                      <img
                        src={item.thumbnailUrl}
                        alt={item.filename}
                        className="w-14 h-14 rounded-lg object-cover border border-slate-700 flex-shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-lg border border-slate-800 bg-slate-950 flex items-center justify-center flex-shrink-0">
                        <Radar className="w-5 h-5 text-slate-600" />
                      </div>
                    )}
                    <div className="min-w-0 space-y-1">
                      <div className="text-sm font-semibold text-white truncate">{item.filename}</div>
                      <div className="text-xs text-cyan-300 font-mono">{item.modelName}</div>
                      <div className="text-[11px] text-slate-400 font-mono flex items-center gap-2">
                        <Clock className="w-3 h-3" />
                        <span>{item.timestampLabel}</span>
                        <span>·</span>
                        <span>Conf ≥ {Number(item.confidenceThreshold || 0.25).toFixed(2)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right font-mono flex-shrink-0 space-y-1">
                    <div className="text-sm font-bold text-white">
                      {item.detectionCount} {item.detectionCount === 1 ? 'obj' : 'objs'}
                    </div>
                    <div className="text-[11px] text-teal-300">
                      {item.maxConfidence != null ? `Max ${(item.maxConfidence * 100).toFixed(1)}%` : 'No hits'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {item.inferenceTimeMs != null ? `${item.inferenceTimeMs} ms` : '—'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {selectedEntry && (
            <div className="lg:col-span-6 rounded-2xl border border-cyan-500/30 bg-[#051324]/95 p-5 space-y-4 sticky top-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-mono text-cyan-300">{selectedEntry.modelName}</div>
                  <h3 className="text-base font-semibold text-white truncate">{selectedEntry.filename}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedEntry(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                  aria-label="Close detail"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <SonarImageViewer
                imageUrl={selectedEntry.thumbnailUrl}
                alt={selectedEntry.filename}
                detections={selectedEntry.rawResult?.detections || []}
                imageSize={selectedEntry.rawResult?.image_size || null}
                compact
                emptyLabel="Thumbnail unavailable for this session entry."
              />

              <div className="flex items-center justify-between text-xs font-mono text-slate-300 pt-1">
                <span>
                  Detections: <strong className="text-cyan-300">{selectedEntry.detectionCount}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => handleDownloadJson(selectedEntry)}
                  className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 flex items-center gap-1.5"
                >
                  <FileJson className="w-3.5 h-3.5 text-teal-400" />
                  <span>Export JSON</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

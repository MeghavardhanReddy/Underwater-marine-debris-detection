import React, { useEffect, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { bboxToPercentStyle } from '../utils/inferenceDisplay';

export function getDetectionColors(className = '') {
  const lower = String(className).toLowerCase();
  if (lower.includes('crab')) {
    return {
      border: 'border-amber-400',
      bg: 'bg-amber-400',
      text: 'text-slate-950',
      stroke: '#fbbf24',
    };
  }
  return {
    border: 'border-cyan-400',
    bg: 'bg-cyan-400',
    text: 'text-slate-950',
    stroke: '#22d3ee',
  };
}

export async function downloadAnnotatedImage(imageSrc, result) {
  if (!imageSrc || !result) return;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
    img.src = imageSrc;
  });

  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || result.image_size?.width || img.width;
  canvas.height = img.naturalHeight || result.image_size?.height || img.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const detections = result.detections || [];
  const scale = Math.max(1, Math.round(canvas.width / 640));

  detections.forEach((det) => {
    const { x1, y1, x2, y2 } = det.bbox || {};
    if (![x1, y1, x2, y2].every(Number.isFinite)) return;
    const colors = getDetectionColors(det.class_name);
    ctx.strokeStyle = colors.stroke;
    ctx.lineWidth = 2.5 * scale;
    ctx.strokeRect(x1, y1, Math.max(0, x2 - x1), Math.max(0, y2 - y1));

    const label = `${det.class_name} ${(Number(det.confidence || 0) * 100).toFixed(1)}%`;
    ctx.font = `bold ${12 * scale}px Inter, system-ui, sans-serif`;
    const textWidth = ctx.measureText(label).width;
    const boxH = 18 * scale;
    const labelY = y1 >= boxH ? y1 - boxH : y1;
    ctx.fillStyle = colors.stroke;
    ctx.fillRect(x1, labelY, textWidth + 10 * scale, boxH);
    ctx.fillStyle = '#020a13';
    ctx.fillText(label, x1 + 5 * scale, labelY + 13 * scale);
  });

  const baseName = (result.filename || 'sonar-detection').replace(/\.[^.]+$/, '');
  const link = document.createElement('a');
  link.download = `${baseName}_${result.model_id}_annotated.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export default function SonarImageViewer({
  imageUrl,
  alt = 'Sonar image',
  detections = [],
  imageSize = null,
  showControls = true,
  compact = false,
  emptyLabel = 'Upload a sonar image to preview',
}) {
  const containerRef = useRef(null);
  const [zoom, setZoom] = useState(1);
  const [fitMode, setFitMode] = useState(true);
  const [showBoxes, setShowBoxes] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement === containerRef.current));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const handleZoomIn = () => {
    setFitMode(false);
    setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))));
  };

  const handleZoomOut = () => {
    setFitMode(false);
    setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))));
  };

  const handleFit = () => {
    setFitMode(true);
    setZoom(1);
  };

  const handleReset = () => {
    setFitMode(true);
    setZoom(1);
    setShowBoxes(true);
  };

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    try {
      if (document.fullscreenElement === containerRef.current) {
        await document.exitFullscreen();
      } else if (containerRef.current.requestFullscreen) {
        await containerRef.current.requestFullscreen();
      }
    } catch {
      // Ignore if fullscreen is blocked by browser policy
    }
  };

  return (
    <div
      ref={containerRef}
      className={`rounded-xl border border-slate-800/90 bg-[#020810] flex flex-col overflow-hidden ${
        isFullscreen ? 'h-screen w-screen' : ''
      }`}
    >
      {showControls && imageUrl && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-800/90 bg-slate-950/80 text-xs">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleZoomOut}
              className="p-1.5 rounded-lg border border-slate-800 bg-slate-900/80 text-slate-300 hover:text-cyan-300 hover:border-cyan-500/40 transition-colors"
              title="Zoom out"
              aria-label="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono text-[11px] text-slate-300 w-12 text-center">
              {fitMode ? 'FIT' : `${Math.round(zoom * 100)}%`}
            </span>
            <button
              type="button"
              onClick={handleZoomIn}
              className="p-1.5 rounded-lg border border-slate-800 bg-slate-900/80 text-slate-300 hover:text-cyan-300 hover:border-cyan-500/40 transition-colors"
              title="Zoom in"
              aria-label="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleFit}
              className={`px-2 py-1 rounded-lg border text-[11px] font-medium transition-colors ${
                fitMode
                  ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                  : 'border-slate-800 bg-slate-900/80 text-slate-300 hover:text-white'
              }`}
            >
              Fit
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="p-1.5 rounded-lg border border-slate-800 bg-slate-900/80 text-slate-300 hover:text-white transition-colors"
              title="Reset view"
              aria-label="Reset view"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {detections.length > 0 && (
              <button
                type="button"
                onClick={() => setShowBoxes((v) => !v)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 transition-colors ${
                  showBoxes
                    ? 'border-teal-500/40 bg-teal-500/15 text-teal-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                {showBoxes ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{showBoxes ? 'Annotated' : 'Original'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={toggleFullscreen}
              className="p-1.5 rounded-lg border border-slate-800 bg-slate-900/80 text-slate-300 hover:text-cyan-300 hover:border-cyan-500/40 transition-colors"
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      )}

      <div
        className={`flex-1 overflow-auto flex items-center justify-center p-3 ${
          compact ? 'min-h-[260px] max-h-[380px]' : isFullscreen ? 'h-full' : 'min-h-[360px] max-h-[560px]'
        }`}
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(14, 116, 144, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(14, 116, 144, 0.08) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      >
        {imageUrl ? (
          <div
            className="relative inline-block transition-transform duration-150 ease-out"
            style={
              fitMode
                ? undefined
                : { width: `${Math.round(zoom * 100)}%`, maxWidth: 'none' }
            }
          >
            <img
              src={imageUrl}
              alt={alt}
              className={`block rounded select-none ${
                fitMode ? 'max-h-[490px] w-auto max-w-full object-contain' : 'w-full h-auto'
              }`}
            />
            {showBoxes && imageSize && detections.map((det, idx) => {
              const style = bboxToPercentStyle(det.bbox, imageSize);
              const colors = getDetectionColors(det.class_name);
              return (
                <div
                  key={det.id || idx}
                  style={style}
                  className={`absolute border-2 ${colors.border} pointer-events-none`}
                >
                  <span
                    className={`absolute -top-5 left-0 px-1.5 py-0.5 rounded-t text-[10px] font-mono font-bold whitespace-nowrap shadow ${colors.bg} ${colors.text}`}
                  >
                    {det.class_name} {(Number(det.confidence || 0) * 100).toFixed(1)}%
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-12 px-4 text-slate-500 text-xs font-mono">
            {emptyLabel}
          </div>
        )}
      </div>
    </div>
  );
}

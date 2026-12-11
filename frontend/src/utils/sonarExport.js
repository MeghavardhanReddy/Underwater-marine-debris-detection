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

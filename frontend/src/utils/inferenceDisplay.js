export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export function resetInference(sequence, { setAnalysisResult, setAnalysisError, setIsAnalyzing }) {
  sequence.current += 1;
  setAnalysisResult(null);
  setAnalysisError('');
  setIsAnalyzing(false);
}

export async function runInference(sequence, file, options, predict, {
  setAnalysisResult, setAnalysisError, setIsAnalyzing,
}) {
  const requestId = ++sequence.current;
  setIsAnalyzing(true);
  setAnalysisError('');
  setAnalysisResult(null);
  try {
    const result = await predict(file, options);
    if (requestId === sequence.current) setAnalysisResult(result);
  } catch (error) {
    if (requestId === sequence.current) {
      setAnalysisError(error.message || 'Prediction failed. Check the backend and try again.');
    }
  } finally {
    if (requestId === sequence.current) setIsAnalyzing(false);
  }
}

const ALLOWED_IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'bmp', 'webp']);

export function validateImageFile(file) {
  if (!file) throw new Error('Choose an image file first.');

  const extension = String(file.name || '').split('.').pop().toLowerCase();
  if (!ALLOWED_IMAGE_EXTENSIONS.has(extension)) {
    throw new Error('Use a PNG, JPG, JPEG, BMP, or WebP image.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('The image exceeds the 15 MB upload limit.');
  }
  return true;
}

export function bboxToPercentStyle(bbox, imageSize) {
  const imageWidth = Number(imageSize?.width);
  const imageHeight = Number(imageSize?.height);
  const x1 = Number(bbox?.x1);
  const y1 = Number(bbox?.y1);
  const x2 = Number(bbox?.x2);
  const y2 = Number(bbox?.y2);

  if (
    !Number.isFinite(imageWidth) || imageWidth <= 0 ||
    !Number.isFinite(imageHeight) || imageHeight <= 0 ||
    ![x1, y1, x2, y2].every(Number.isFinite)
  ) {
    throw new Error('Cannot scale a bounding box without valid image dimensions.');
  }

  const clamp = (value, max) => Math.min(max, Math.max(0, value));
  const left = clamp(x1, imageWidth);
  const top = clamp(y1, imageHeight);
  const right = clamp(x2, imageWidth);
  const bottom = clamp(y2, imageHeight);

  return {
    left: `${(left / imageWidth) * 100}%`,
    top: `${(top / imageHeight) * 100}%`,
    width: `${(Math.max(0, right - left) / imageWidth) * 100}%`,
    height: `${(Math.max(0, bottom - top) / imageHeight) * 100}%`,
  };
}

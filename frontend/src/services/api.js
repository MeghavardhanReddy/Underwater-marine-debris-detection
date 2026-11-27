import { validateImageFile } from '../utils/inferenceDisplay.js';

const configuredApiUrl = import.meta.env?.VITE_API_URL;
export const API_BASE_URL = (configuredApiUrl || 'http://localhost:8000').replace(/\/+$/, '');

async function requestJson(path, { timeoutMs = 10000, ...options } = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  let response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      signal: controller.signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('The backend request timed out. Please try again.');
    }
    throw new Error(`Cannot reach the backend at ${API_BASE_URL}. Check that FastAPI is running.`);
  } finally {
    clearTimeout(timeoutId);
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = payload.detail;
    const message = Array.isArray(detail)
      ? detail.map((item) => item.msg || 'Invalid request').join('; ')
      : detail;
    throw new Error(message || `Backend request failed (${response.status}).`);
  }
  return payload;
}

export async function checkBackendHealth() {
  try {
    const details = await requestJson('/health', { timeoutMs: 5000 });
    return {
      online: details.backend_ready !== false,
      managerReady: Boolean(details.model_manager_ready),
      modelLoaded: Boolean(details.model_loaded),
      activeModelId: details.active_model_id ?? null,
      device: details.device ?? null,
      status: details.status || 'unknown',
      details,
    };
  } catch (error) {
    return {
      online: false,
      managerReady: false,
      modelLoaded: false,
      activeModelId: null,
      device: null,
      error: error.message,
    };
  }
}

export async function fetchAvailableModels() {
  const payload = await requestJson('/models', { timeoutMs: 10000 });
  if (!Array.isArray(payload.models)) {
    throw new Error('The backend returned an invalid model list.');
  }
  return payload.models;
}

export async function predictSonarImage(file, options = {}) {
  validateImageFile(file);
  const { modelId, confidenceThreshold = 0.25, iouThreshold = 0.45 } = options;

  if (!modelId) throw new Error('Select a detection model.');
  for (const [name, value] of [
    ['Confidence threshold', confidenceThreshold],
    ['IoU threshold', iouThreshold],
  ]) {
    if (!Number.isFinite(Number(value)) || Number(value) < 0 || Number(value) > 1) {
      throw new Error(`${name} must be between 0 and 1.`);
    }
  }

  const formData = new FormData();
  formData.append('file', file, file.name);
  formData.append('model_id', modelId);
  formData.append('confidence_threshold', String(confidenceThreshold));
  formData.append('iou_threshold', String(iouThreshold));

  const result = await requestJson('/predict', {
    method: 'POST',
    body: formData,
    // The first request can include lazy model loading and a CPU fallback.
    timeoutMs: 120000,
  });

  if (!result.success || !Array.isArray(result.detections) || !result.image_size) {
    throw new Error('The backend returned an invalid prediction response.');
  }
  return result;
}

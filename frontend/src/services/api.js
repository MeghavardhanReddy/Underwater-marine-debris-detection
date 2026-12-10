/**
 * Centralized API Service for Marine AI Detection System
 * SIH Problem Statement ID: 26057
 * Connects to Django REST Framework backend and provides explicit offline demo fallback.
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/**
 * Resolve a relative Django /media/ URL or full URL into a fetchable image URL.
 */
export function resolveMediaUrl(url) {
  if (!url || typeof url !== 'string') return null;
  if (/^(https?:|blob:|data:)/i.test(url)) return url;
  const base = API_BASE_URL.replace(/\/+$/, '');
  const path = url.startsWith('/') ? url : `/${url}`;
  return `${base}${path}`;
}

/**
 * Normalize a detection item from either POST /predict or GET /records/<id>/
 * into a single canonical frontend shape while preserving provenance honesty.
 */
export function normalizeDetection(det, index = 0, options = {}) {
  if (!det || typeof det !== 'object') return null;

  const isRecordReload = !!options.fromRecord;
  const displayId = det.det_id || det.id || `DET-${String(index + 1).padStart(2, '0')}`;
  const recordUuid = det.record_uuid || (det.det_id && det.id !== det.det_id ? det.id : null);

  const rawBbox = Array.isArray(det.bbox) && det.bbox.length === 4 ? det.bbox : [0, 0, 0, 0];
  const bbox = rawBbox.map((v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  });

  const dims = det.dimensions && typeof det.dimensions === 'object' ? det.dimensions : {};
  const shadow = det.shadow && typeof det.shadow === 'object' ? det.shadow : {};
  const classId = Number.isInteger(det.class_id) ? det.class_id : Number(det.class_id ?? 0);

  let modelSource = det.model_source || null;
  let modelSourceOrigin = modelSource ? 'reported-live' : 'unavailable';

  if (!modelSource && isRecordReload && !det.is_simulated) {
    if (classId === 0) {
      modelSource = 'subpipe';
      modelSourceOrigin = 'inferred-from-record';
    } else if (classId === 1) {
      modelSource = 'ghostvision';
      modelSourceOrigin = 'inferred-from-record';
    }
  } else if (det.is_simulated && !modelSource) {
    modelSource = 'simulated';
    modelSourceOrigin = 'simulated';
  }

  return {
    ...det,
    displayId,
    id: displayId,
    recordUuid,
    class_id: Number.isFinite(classId) ? classId : 0,
    class_name: det.class_name || 'Unknown Anomaly',
    category: det.category || 'Unclassified Anomaly',
    confidence: Number.isFinite(Number(det.confidence)) ? Number(det.confidence) : 0,
    bbox,
    dimensions: {
      length: Number.isFinite(Number(dims.length)) ? Number(dims.length) : 0,
      width: Number.isFinite(Number(dims.width)) ? Number(dims.width) : 0,
      height: Number.isFinite(Number(dims.height)) ? Number(dims.height) : 0,
      volume: Number.isFinite(Number(dims.volume)) ? Number(dims.volume) : 0,
    },
    shadow: {
      length: Number.isFinite(Number(shadow.length)) ? Number(shadow.length) : 0,
      angle: shadow.angle || 'N/A',
    },
    acoustic_signature: det.acoustic_signature || 'No acoustic signature notes available',
    risk_level: det.risk_level || 'UNSPECIFIED',
    risk_details: det.risk_details || '',
    review_status: det.review_status || 'Pending Marine Hydrographer Sign-off',
    backscatter_db: det.backscatter_db || 'N/A',
    is_simulated: Boolean(det.is_simulated),
    model_source: modelSource,
    model_source_origin: modelSourceOrigin,
  };
}

/**
 * Normalize a scan response from either POST /predict or GET /records/<id>/.
 */
export function normalizeScanPayload(raw, options = {}) {
  if (!raw || typeof raw !== 'object') return null;
  const fromRecord = !!options.fromRecord;

  const rawDetections = Array.isArray(raw.detections) ? raw.detections : [];
  const detections = rawDetections
    .map((det, idx) => normalizeDetection(det, idx, { fromRecord }))
    .filter(Boolean);

  const imageSize = raw.image_size && typeof raw.image_size === 'object'
    ? {
        width: Number(raw.image_size.width) || 0,
        height: Number(raw.image_size.height) || 0,
      }
    : { width: 0, height: 0 };

  const telemetry = raw.telemetry && typeof raw.telemetry === 'object' ? raw.telemetry : {};
  const modelsExecuted = raw.models_executed || telemetry.models_executed || null;
  const scanId = raw.scan_id || (fromRecord ? raw.id : null) || null;

  return {
    ...raw,
    scan_id: scanId,
    filename: raw.filename || 'sonar_scan.png',
    image_size: imageSize,
    inference_time_ms: Number.isFinite(Number(raw.inference_time_ms)) ? Number(raw.inference_time_ms) : 0,
    postprocess_time_ms: Number.isFinite(Number(raw.postprocess_time_ms)) ? Number(raw.postprocess_time_ms) : 0,
    model_status: raw.model_status || 'unknown',
    swath_resolution: raw.swath_resolution || 'N/A',
    acoustic_frequency: raw.acoustic_frequency || 'N/A',
    swath_width: raw.swath_width || 'N/A',
    detections,
    telemetry,
    models_executed: modelsExecuted,
    assumptions_used: raw.assumptions_used || {
      is_assumed: true,
      source: 'hydrographic-defaults',
      description: 'Acoustic parameters are assumed hydrographic baselines; not measured from sensor or XTF telemetry.',
    },
  };
}

/**
 * Compute clamped SVG badge dimensions & coordinates so bounding-box labels
 * never clip past image borders on narrow images, long class names, or right-edge targets.
 */
export function computeSvgLabelLayout({ text, x1, y1, imgW, imgH }) {
  const safeW = Math.max(1, Number(imgW) || 1);
  const safeH = Math.max(1, Number(imgH) || 1);
  const fontSize = Math.max(6, Math.min(20, Math.round(Math.min(safeW, safeH) * 0.026)));
  const charWidth = fontSize * 0.62;
  const horizontalPad = Math.max(4, Math.round(fontSize * 0.65));
  const maxBoxW = Math.max(16, safeW - 2);
  const maxChars = Math.max(3, Math.floor((maxBoxW - horizontalPad) / charWidth));
  const rawText = String(text || '');
  const displayText =
    rawText.length > maxChars ? `${rawText.slice(0, Math.max(1, maxChars - 1))}…` : rawText;

  const labelW = Math.min(maxBoxW, Math.round(displayText.length * charWidth + horizontalPad));
  const labelH = Math.max(10, Math.round(fontSize * 1.45));
  const labelX = Math.max(0, Math.min(Number(x1) || 0, safeW - labelW));
  const rawY1 = Number(y1) || 0;
  const labelY =
    rawY1 >= labelH + 2 ? rawY1 - labelH : Math.max(0, Math.min(rawY1, safeH - labelH));

  return {
    displayText,
    fontSize,
    labelX,
    labelY,
    labelW,
    labelH,
    textX: labelX + Math.round(horizontalPad * 0.5),
    textY: labelY + Math.round(labelH * 0.76),
  };
}

export async function checkBackendHealth() {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);

    const response = await fetch(`${API_BASE_URL}/health`, {
      method: 'GET',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      return {
        online: false,
        modelLoaded: false,
        statusText: `Backend returned status ${response.status}`,
      };
    }

    const data = await response.json();
    return {
      online: true,
      modelLoaded: !!data.model_loaded,
      details: data,
    };
  } catch (err) {
    return {
      online: false,
      modelLoaded: false,
      error: err.message || 'Backend connection failed',
      mockMode: true,
    };
  }
}

/**
 * Predict underwater debris and anomalies on an uploaded sonar image
 * @param {File} file - Uploaded sonar image file (PNG, JPG, WebP)
 * @param {Object} options - { confidenceThreshold, iouThreshold, applyClahe, model }
 */
export async function predictSonarImage(file, options = {}) {
  const formData = new FormData();
  formData.append('file', file);
  if (options.confidenceThreshold !== undefined && options.confidenceThreshold !== null) {
    formData.append('confidence_threshold', options.confidenceThreshold);
  }
  if (options.iouThreshold !== undefined && options.iouThreshold !== null) {
    formData.append('iou_threshold', options.iouThreshold);
  }
  if (options.applyClahe !== undefined && options.applyClahe !== null) {
    formData.append('apply_clahe', options.applyClahe);
  }
  if (options.model !== undefined && options.model !== null) {
    formData.append('model', options.model);
  }

  let response;
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000); // 12s timeout for ML inference

    response = await fetch(`${API_BASE_URL}/predict`, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
  } catch (networkErr) {
    // Only fall back to simulated demonstration mode when backend is unreachable or timed out
    console.warn('Backend unreachable, falling back to simulated offline demo:', networkErr.message);

    await new Promise((resolve) => setTimeout(resolve, 450));

    const reason =
      networkErr?.name === 'AbortError'
        ? 'Backend request timed out after 12 seconds.'
        : 'Backend service offline or unreachable.';

    return {
      success: true,
      source: 'calibrated-demo',
      isSimulatedFallback: true,
      warning: `${reason} Showing simulated offline demonstration results.`,
      data: generateCalibratedInference(file?.name),
    };
  }

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const fieldErrors = errorData?.errors && typeof errorData.errors === 'object'
      ? Object.entries(errorData.errors)
          .map(([field, msgs]) => `${field}: ${Array.isArray(msgs) ? msgs.join(', ') : String(msgs)}`)
          .join('; ')
      : '';
    const detail = errorData?.detail || `Server error (${response.status})`;
    return {
      success: false,
      status: response.status,
      source: 'backend-error',
      error: fieldErrors ? `${detail} — ${fieldErrors}` : detail,
      errorDetails: errorData,
    };
  }

  try {
    const result = await response.json();
    if (!result || typeof result !== 'object' || !Array.isArray(result.detections)) {
      return {
        success: false,
        status: response.status,
        source: 'invalid-response',
        error: 'Backend returned an unexpected or incomplete JSON payload.',
      };
    }

    return {
      success: true,
      data: result,
      source: 'live-backend',
    };
  } catch (parseErr) {
    return {
      success: false,
      status: response.status,
      source: 'invalid-response',
      error: `Failed to parse backend JSON response: ${parseErr.message}`,
    };
  }
}

/**
 * Retrieve a previously persisted SonarScan record by UUID for page refresh recovery.
 */
export async function getScanRecord(scanId) {
  if (!scanId) {
    return { success: false, error: 'Missing scanId' };
  }
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);
    const response = await fetch(`${API_BASE_URL}/records/${encodeURIComponent(scanId)}/`, {
      method: 'GET',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return {
        success: false,
        status: response.status,
        error: errorData?.detail || `Failed to load scan record (${response.status})`,
      };
    }

    const data = await response.json();
    return { success: true, data };
  } catch (err) {
    return {
      success: false,
      error: err.message || 'Network error while restoring scan record',
    };
  }
}

/**
 * Persist review sign-off status for a persisted DetectionItem UUID.
 */
export async function updateDetectionReview(detectionUuid, reviewStatus) {
  if (!detectionUuid || !reviewStatus) {
    return { success: false, error: 'Missing detection ID or review status' };
  }
  try {
    const response = await fetch(
      `${API_BASE_URL}/detections/${encodeURIComponent(detectionUuid)}/review/`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ review_status: reviewStatus }),
      }
    );
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return {
        success: false,
        status: response.status,
        error: errorData?.detail || `Review update failed (${response.status})`,
      };
    }
    const data = await response.json();
    return { success: true, data };
  } catch (err) {
    return {
      success: false,
      error: err.message || 'Network error while updating review status',
    };
  }
}

/**
 * Calibrated benchmark inference conforming strictly to SIH-26057 schema
 */
export function generateCalibratedInference(fileName = 'sonar_waterfall_swath.png') {
  return {
    filename: fileName,
    image_size: { width: 1024, height: 768 },
    inference_time_ms: 38.4,
    postprocess_time_ms: 12.1,
    model_status: 'calibrated-benchmark',
    swath_resolution: '0.08 m/px',
    acoustic_frequency: '360 kHz',
    swath_width: '120 m',
    detections: [
      {
        id: 'DET-01',
        class_id: 0,
        class_name: 'Sunken Shipping Container',
        category: 'Metal Anomaly / Heavy Cargo',
        confidence: 0.942,
        bbox: [582, 341, 772, 486], // [xmin, ymin, xmax, ymax]
        dimensions: { length: 6.1, width: 2.4, height: 2.6, volume: 38.06 },
        shadow: { length: 8.9, angle: '042° True' },
        acoustic_signature: 'Specular metallic reflection + sharp shadow',
        risk_level: 'MODERATE HAZARD',
        risk_details: 'Navigational snag hazard for bottom-trawling gear; potential marine cargo leakage.',
        review_status: 'Pending Marine Hydrographer Sign-off',
        backscatter_db: '+28.4 dB',
        is_simulated: true,
        model_source: 'simulated',
      },
      {
        id: 'DET-02',
        class_id: 1,
        class_name: 'Ghost Fishing Net & Trawl',
        category: 'Synthetic Polymer Hazard',
        confidence: 0.887,
        bbox: [480, 290, 610, 410],
        dimensions: { length: 8.4, width: 4.2, height: 0.9, volume: 15.2 },
        shadow: { length: 4.1, angle: '038° True' },
        acoustic_signature: 'High diffuse backscatter + tangled fibrous matrix',
        risk_level: 'HIGH BIOLOGICAL HAZARD',
        risk_details: 'Active ghost-fishing entangling benthic fauna; high risk to subsea ROVs.',
        review_status: 'Verified by Acoustic Signature',
        backscatter_db: '+19.6 dB',
        is_simulated: true,
        model_source: 'simulated',
      },
      {
        id: 'DET-03',
        class_id: 2,
        class_name: 'Industrial Debris Cluster',
        category: 'Unclassified Metallic Silt Accumulation',
        confidence: 0.714,
        bbox: [680, 480, 750, 560],
        dimensions: { length: 2.1, width: 1.8, height: 0.8, volume: 3.02 },
        shadow: { length: 2.3, angle: '045° True' },
        acoustic_signature: 'Patchy irregular shadow with scattered speckle return',
        risk_level: 'LOW HAZARD',
        risk_details: 'Submerged scattered piping or ballast weight fragments.',
        review_status: 'Pending Verification',
        backscatter_db: '+14.2 dB',
        is_simulated: true,
        model_source: 'simulated',
      }
    ],
    telemetry: {
      latitude: '14°18\'22.4"N',
      longitude: '74°29\'08.1"E',
      seabed_depth_m: 48.5,
      salinity_psu: 35.0,
      temperature_c: 22.4,
      receive_beams: 256,
      peak_return: '+28.4 dB @ Beam 140',
    },
    assumptions_used: {
      is_assumed: true,
      swath_resolution_m_px: 0.08,
      towfish_altitude_m: 12.5,
      slant_range_m: 42.0,
      shadow_length_multiplier: 1.45,
      shadow_angle: '042° True',
      source: 'hydrographic-defaults',
      description: 'Offline demonstration fallback using assumed hydrographic baselines.',
    },
  };
}

export { API_BASE_URL };

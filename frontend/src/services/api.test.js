import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { checkBackendHealth, fetchAvailableModels, predictSonarImage } from './api.js';

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('loads the dynamic model list from GET /models', async () => {
  globalThis.fetch = async (url) => {
    assert.equal(url, 'http://localhost:8000/models');
    return Response.json({ models: [{ model_id: 'crab_pot' }, { model_id: 'pipeline' }] });
  };
  const models = await fetchAvailableModels();
  assert.deepEqual(models.map((model) => model.model_id), ['crab_pot', 'pipeline']);
});

test('health reports backend unavailability without entering mock mode', async () => {
  globalThis.fetch = async () => { throw new TypeError('offline'); };
  const health = await checkBackendHealth();
  assert.equal(health.online, false);
  assert.match(health.error, /FastAPI is running/);
  assert.equal('mockMode' in health, false);
});

test('sends the selected model and thresholds in multipart form data', async () => {
  let requestUrl;
  let requestBody;
  globalThis.fetch = async (url, options) => {
    requestUrl = url;
    requestBody = options.body;
    return Response.json({
      success: true,
      image_size: { width: 20, height: 10 },
      detections: [],
    });
  };
  const file = new Blob(['image bytes'], { type: 'image/png' });
  Object.defineProperty(file, 'name', { value: 'sonar.png' });

  for (const modelId of ['crab_pot', 'pipeline']) {
    const response = await predictSonarImage(file, {
      modelId,
      confidenceThreshold: 0.25,
      iouThreshold: 0.45,
    });
    assert.equal(requestUrl, 'http://localhost:8000/predict');
    assert.equal(requestBody.get('file').name, 'sonar.png');
    assert.equal(requestBody.get('model_id'), modelId);
    assert.equal(requestBody.get('confidence_threshold'), '0.25');
    assert.equal(requestBody.get('iou_threshold'), '0.45');
    assert.deepEqual(response.detections, []);
  }
});

test('surfaces API errors and rejects invalid files without calling the backend', async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return Response.json({ detail: 'Unknown model_id: crab_pot' }, { status: 404 });
  };
  const image = new Blob(['image bytes'], { type: 'image/png' });
  Object.defineProperty(image, 'name', { value: 'sonar.png' });
  await assert.rejects(
    predictSonarImage(image, { modelId: 'crab_pot' }),
    /Unknown model_id: crab_pot/,
  );
  await assert.rejects(
    predictSonarImage({ name: 'survey.xtf', size: 1 }, { modelId: 'pipeline' }),
    /PNG, JPG/,
  );
  assert.equal(calls, 1, 'the invalid XTF file must be rejected before fetch');
});

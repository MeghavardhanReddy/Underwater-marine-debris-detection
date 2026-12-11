import assert from 'node:assert/strict';
import test from 'node:test';
import { resetInference, runInference, validateImageFile } from './inferenceDisplay.js';

function setup() {
  const sequence = { current: 0 };
  const state = { result: null, error: '', loading: false };
  const setters = {
    setAnalysisResult(value) { state.result = value; },
    setAnalysisError(value) { state.error = value; },
    setIsAnalyzing(value) { state.loading = value; },
  };
  let modelId = 'pipeline';
  let file = { name: 'survey.png', size: 10 };

  return {
    state,
    sequence,
    selectModel(value) {
      resetInference(sequence, setters);
      modelId = value;
    },
    selectImage(value) {
      resetInference(sequence, setters);
      try {
        validateImageFile(value);
        file = value;
      } catch (error) {
        file = null;
        setters.setAnalysisError(error.message);
      }
    },
    submit() {
      const response = Promise.withResolvers();
      const submitted = {};
      const done = runInference(sequence, file, { modelId }, (image, options) => {
        Object.assign(submitted, { image, modelId: options.modelId });
        return response.promise;
      }, setters);
      return { ...response, done, submitted };
    },
  };
}

test('switching models discards a pending success, even after switching back', async () => {
  for (const switchBack of [false, true]) {
    const ui = setup();
    const old = ui.submit();
    ui.selectModel('crab_pot');
    if (switchBack) ui.selectModel('pipeline');
    assert.equal(ui.state.loading, false);
    old.resolve('old result');
    await old.done;
    assert.deepEqual(ui.state, { result: null, error: '', loading: false });
  }
});

test('same-name image replacement isolates the new request from an older failure and finally', async () => {
  const ui = setup();
  const old = ui.submit();
  const replacement = { name: old.submitted.image.name, size: 10 };
  ui.selectImage(replacement);
  const current = ui.submit();
  assert.equal(current.submitted.image, replacement);
  assert.notEqual(current.submitted.image, old.submitted.image);
  old.reject(new Error('old failure'));
  await old.done;
  assert.deepEqual(ui.state, { result: null, error: '', loading: true });
  current.resolve('replacement result');
  await current.done;
  assert.deepEqual(ui.state, { result: 'replacement result', error: '', loading: false });
});

test('invalid image selection keeps its validation error after a stale failure', async () => {
  const ui = setup();
  const old = ui.submit();
  ui.selectImage({ name: 'survey.xtf', size: 1 });
  const validationError = ui.state.error;
  assert.match(validationError, /PNG, JPG/);
  old.reject(new Error('old failure'));
  await old.done;
  assert.deepEqual(ui.state, { result: null, error: validationError, loading: false });
});

test('new model result survives an older request finishing last', async () => {
  const ui = setup();
  const old = ui.submit();
  ui.selectModel('crab_pot');
  const current = ui.submit();
  assert.equal(old.submitted.modelId, 'pipeline');
  assert.equal(current.submitted.modelId, 'crab_pot');
  current.resolve('current result');
  await current.done;
  old.resolve('old result');
  await old.done;
  assert.deepEqual(ui.state, { result: 'current result', error: '', loading: false });
});

test('a current failure is displayed and releases loading', async () => {
  const ui = setup();
  const current = ui.submit();
  current.reject(new Error('current failure'));
  await current.done;
  assert.deepEqual(ui.state, { result: null, error: 'current failure', loading: false });
});

test('invalidating the sequence on unmount suppresses all late state writes', async () => {
  const ui = setup();
  const old = ui.submit();
  ui.sequence.current += 1;
  Object.freeze(ui.state);
  old.resolve('old result');
  await old.done;
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { bboxToPercentStyle, MAX_UPLOAD_BYTES, validateImageFile } from './inferenceDisplay.js';

test('accepts backend-supported image extensions, case-insensitively', () => {
  for (const name of ['a.png', 'b.JPG', 'c.jpeg', 'd.bmp', 'e.webp']) {
    assert.equal(validateImageFile({ name, size: 1 }), true);
  }
});

test('rejects XTF, unsupported files, and files over 15 MB', () => {
  assert.throws(() => validateImageFile({ name: 'survey.xtf', size: 10 }), /PNG, JPG/);
  assert.throws(() => validateImageFile({ name: 'huge.png', size: MAX_UPLOAD_BYTES + 1 }), /15 MB/);
});

test('scales backend pixel boxes to percentages of the displayed image', () => {
  assert.deepEqual(
    bboxToPercentStyle(
      { x1: 100, y1: 50, x2: 300, y2: 250 },
      { width: 1000, height: 500 },
    ),
    { left: '10%', top: '10%', width: '20%', height: '40%' },
  );
});

test('clamps boxes to image edges and rejects invalid dimensions', () => {
  assert.deepEqual(
    bboxToPercentStyle(
      { x1: -5, y1: 10, x2: 110, y2: 60 },
      { width: 100, height: 50 },
    ),
    { left: '0%', top: '20%', width: '100%', height: '80%' },
  );
  assert.throws(() => bboxToPercentStyle({}, { width: 0, height: 10 }), /valid image dimensions/);
});

import * as assert from 'assert';
import { dragOnScale, Range } from '../../webview/dragScale';

suite('dragScale', () => {
  const base: Range = [0, 100];
  const limits: Range = [1, 999];
  /** Where a value sits on a scale: 0 = low end, 1 = high end. */
  const place = (value: number, [low, high]: Range) => (value - low) / (high - low);

  test('inside the graph, reads the value off the scale and leaves the scale alone', () => {
    assert.deepStrictEqual(dragOnScale(base, 0.424, 0, 30, limits), { value: 42, scale: base });
    assert.deepStrictEqual(dragOnScale([-3, 5], 0, 0, 30, limits), { value: 1, scale: [-3, 5] });
  });

  test('past the high edge, doubles the value at every step and keeps it on the edge', () => {
    for (const [beyond, value] of [[30, 160], [60, 320], [90, 640]]) {
      const dragged = dragOnScale(base, 0.8, beyond, 30, limits);
      assert.strictEqual(dragged.value, value);
      assert.strictEqual(dragged.scale[0], 0);
      assert.ok(Math.abs(place(value, dragged.scale) - 0.8) < 1e-9);
    }
  });

  test('past the low edge, halves the value at every step and keeps it on the edge', () => {
    const dragged = dragOnScale([400, 1800], 0.05, -90, 90, [0, 1000]);
    assert.strictEqual(dragged.value, 235);
    assert.strictEqual(dragged.scale[1], 1800);
    assert.ok(Math.abs(place(235, dragged.scale) - 0.05) < 1e-9);
  });

  test('stops at the limits', () => {
    assert.strictEqual(dragOnScale(base, 0.8, 500, 30, limits).value, 999);
    assert.strictEqual(dragOnScale(base, 0.1, -500, 30, limits).value, 1);
  });

  test('keeps the scale when the limit is already on the graph', () => {
    assert.deepStrictEqual(dragOnScale(base, 0.9, 200, 30, [0, 50]), { value: 50, scale: base });
    assert.deepStrictEqual(dragOnScale([-20, 100], 0.05, -200, 30, limits), { value: 1, scale: [-20, 100] });
  });
});

import * as assert from 'assert';
import { displayViewport, displayViewports } from '../../viewportDisplay';

suite('displayViewport', () => {
  test('shows a common width for one within 1%', () => {
    assert.strictEqual(displayViewport(1024.93, []), 1024);
    assert.strictEqual(displayViewport(1279.4, []), 1280);
    assert.strictEqual(displayViewport(769.5, []), 768);
  });

  test('rounds to a whole number when no candidate is near', () => {
    assert.strictEqual(displayViewport(600.53, [700, 1100]), 601);
    assert.strictEqual(displayViewport(849.4, []), 849);
  });

  test('prefers the widths from the settings', () => {
    // 600 is not in the common list, but the default setting makes it a candidate.
    assert.strictEqual(displayViewport(600.53, [600, 1200]), 600);
    // 1024 is a common width and closer to 1015, but 1010 comes from the settings.
    assert.strictEqual(displayViewport(1015, [1010, 1200]), 1010);
  });

  test('takes the closest candidate within the tolerance', () => {
    assert.strictEqual(displayViewport(1203, [1200, 1210]), 1200);
    assert.strictEqual(displayViewport(1207, [1200, 1210]), 1210);
  });

  test('keeps a width that is already round', () => {
    assert.strictEqual(displayViewport(500, [600, 1200]), 500);
    assert.strictEqual(displayViewport(0, [600, 1200]), 0);
  });

  test('keeps the two ends apart when both would snap to the same width', () => {
    // 1190 and 1210 are both within 1% of the configured 1200.
    assert.deepStrictEqual(displayViewports(1190, 1210, [600, 1200]), [1190, 1210]);
    // Not even whole numbers tell these apart.
    assert.deepStrictEqual(displayViewports(1200.2, 1200.4, [1200]), [1200.2, 1200.4]);
  });

  test('snaps both ends as usual when they stay apart', () => {
    assert.deepStrictEqual(displayViewports(600.53, 1024.93, [600, 1200]), [600, 1024]);
  });
});

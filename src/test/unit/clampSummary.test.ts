import * as assert from 'assert';
import { clampSummary, codeLensTitle, codeLensTooltip, isContainerUnit, rangeText, usesRem, widthName } from '../../clampSummary';

suite('clampSummary', () => {
  test('writes each range with an en dash and the unit once', () => {
    assert.strictEqual(rangeText('12', '28px'), '12 – 28px');
    assert.deepStrictEqual(clampSummary({ fromSize: 12, toSize: 28, fromWidth: 320, toWidth: 1280 }, 'vw', 16, [320, 1280]), {
      size: '12 – 28px',
      width: '320 – 1280px',
      container: false,
    });
  });

  test('rounds sizes to whole pixels and snaps widths as the hover does', () => {
    const summary = clampSummary({ fromSize: 27.6, toSize: 56.2, fromWidth: 320.4, toWidth: 1279.4 }, 'vw', 16, [320, 1280]);
    assert.strictEqual(summary.size, '28 – 56px');
    assert.strictEqual(summary.width, '320 – 1280px');
  });

  test('the CodeLens shows a size icon and a viewport icon', () => {
    const summary = clampSummary({ fromSize: 16, toSize: 28, fromWidth: 320, toWidth: 1280 }, 'vi', 16, [320, 1280]);
    assert.strictEqual(codeLensTitle(summary), '$(text-size)\u00a016 – 28px\u00a0\u00a0\u00a0$(device-desktop)\u00a0320 – 1280px');
    assert.strictEqual(codeLensTooltip(summary), 'SIZE 16 – 28px | VIEWPORT 320 – 1280px');
  });

  test('container units get the container icon and label', () => {
    for (const unit of ['cqi', 'cqw']) {
      const summary = clampSummary({ fromSize: 16, toSize: 28, fromWidth: 320, toWidth: 1280 }, unit, 16, [320, 1280]);
      assert.strictEqual(codeLensTitle(summary), '$(text-size)\u00a016 – 28px\u00a0\u00a0\u00a0$(layout)\u00a0320 – 1280px');
      assert.strictEqual(codeLensTooltip(summary), 'SIZE 16 – 28px | CONTAINER 320 – 1280px');
    }
  });

  test('names the width after the unit: VIEWPORT for vw and vi, CONTAINER for cq units', () => {
    for (const unit of ['vw', 'vi', 'svw', 'lvw', 'dvw', 'svi', 'lvi', 'dvi']) {
      assert.strictEqual(widthName(isContainerUnit(unit)), 'VIEWPORT', unit);
    }
    for (const unit of ['cqi', 'cqw']) {
      assert.strictEqual(widthName(isContainerUnit(unit)), 'CONTAINER', unit);
    }
  });

  test('tells a clamp() written in rem from one in px only', () => {
    assert.strictEqual(usesRem('clamp(1rem, 0.75rem + 0.667vw, 1.25rem)'), true);
    assert.strictEqual(usesRem('clamp(16px, 12px + 0.667vw, 1.5REM)'), true);
    assert.strictEqual(usesRem('clamp(16px, 12px + 0.667vw, 20px)'), false);
  });
});

import * as assert from 'assert';
import {
  ClampSpec,
  ClampOptions,
  roundedText,
  pxToRem,
  buildClamp,
  shouldWrapWithCalc,
  sizeAt,
  validateInput,
} from '../../clamp';
import { findClampExpressions, parseClamp } from '../../parseClamp';

const spec = (fromSize: number, toSize: number, fromWidth = 600, toWidth = 1200, rootFontSize = 16): ClampSpec => ({
  fromSize,
  toSize,
  fromWidth,
  toWidth,
  rootFontSize,
});

/** Short form for the examples: "from, to[, fromWidth, toWidth, base]". */
const specFrom = (text: string): ClampSpec => {
  const [from, to, fromWidth, toWidth, base] = text.split(',').map(Number);
  return spec(from, to, fromWidth, toWidth, base);
};

const make = (text: string, options: ClampOptions = {}) => buildClamp(specFrom(text), options);

suite('roundedText', () => {
  const cases: Array<[number, number, string]> = [
    [1.23456, 3, '1.235'],
    [1.2, 3, '1.2'],
    [2, 3, '2'],
    [-0.0001, 3, '0'],
    [0, 3, '0'],
    [10.5, 0, '11'],
  ];
  for (const [value, places, expected] of cases) {
    test(`${value} to ${places} places is ${expected}`, () => {
      assert.strictEqual(roundedText(value, places), expected);
    });
  }
});

suite('pxToRem', () => {
  test('divides by the root size, 16 by default', () => {
    assert.strictEqual(pxToRem(24), '1.5rem');
    assert.strictEqual(pxToRem(0), '0rem');
  });

  test('divides by a custom root size', () => {
    assert.strictEqual(pxToRem(20, 10), '2rem');
  });
});

suite('buildClamp', () => {
  test('grows with the width between the two sizes', () => {
    assert.strictEqual(buildClamp(spec(14, 18)), 'clamp(0.875rem, 0.625rem + 0.667vw, 1.125rem)');
    assert.strictEqual(buildClamp(spec(18, 30, 400, 1000)), 'clamp(1.125rem, 0.625rem + 2vw, 1.875rem)');
  });

  test('shrinks with the width when the first size is larger', () => {
    assert.strictEqual(buildClamp(spec(24, 16)), 'clamp(1rem, 2rem - 1.333vw, 1.5rem)');
  });

  test('starts from width 0', () => {
    assert.strictEqual(buildClamp(spec(10, 20, 0, 500)), 'clamp(0.625rem, 0.625rem + 2vw, 1.25rem)');
  });

  test('follows the root size', () => {
    assert.strictEqual(buildClamp(spec(12, 18, 600, 1200, 12)), 'clamp(1rem, 0.5rem + 1vw, 1.5rem)');
  });

  test('collapses to one value when both sizes match', () => {
    assert.strictEqual(buildClamp(spec(18, 18)), '1.125rem');
  });

  test('wraps the middle value in calc() on request', () => {
    assert.strictEqual(
      buildClamp(spec(14, 18), { wrapWithCalc: true }),
      'clamp(0.875rem, calc(0.625rem + 0.667vw), 1.125rem)',
    );
  });

  test('can use cqi instead of vw', () => {
    assert.strictEqual(buildClamp(spec(14, 18), { unit: 'cqi' }), 'clamp(0.875rem, 0.625rem + 0.667cqi, 1.125rem)');
  });

  test('has no comment in the output', () => {
    assert.ok(!buildClamp(spec(14, 18)).includes('/*'));
  });
});

suite('shouldWrapWithCalc', () => {
  test('auto wraps only in Less', () => {
    assert.strictEqual(shouldWrapWithCalc('auto', 'less'), true);
    assert.strictEqual(shouldWrapWithCalc('auto', 'scss'), false);
    assert.strictEqual(shouldWrapWithCalc('auto', 'css'), false);
  });

  test('always and never ignore the language', () => {
    assert.strictEqual(shouldWrapWithCalc('always', 'css'), true);
    assert.strictEqual(shouldWrapWithCalc('never', 'less'), false);
  });
});

suite('findClampExpressions', () => {
  test('finds clamp() with nested parentheses', () => {
    const line = '  font-size: clamp(1rem, calc(0.75rem + 0.667vw), 1.25rem); margin: clamp(1px, 2vw, 3px);';
    const found = findClampExpressions(line);
    assert.deepStrictEqual(found.map((m) => m.text), [
      'clamp(1rem, calc(0.75rem + 0.667vw), 1.25rem)',
      'clamp(1px, 2vw, 3px)',
    ]);
    assert.strictEqual(line.slice(found[0].start, found[0].end), found[0].text);
  });

  test('finds a clamp() nested in another one', () => {
    const inner = 'clamp(1rem, 0.75rem + 0.667vw, 1.25rem)';
    const found = findClampExpressions(`a { x: clamp(1rem, ${inner}, 2rem); y: max(${inner}, 1px); }`);
    assert.deepStrictEqual(found.map((m) => m.text), [`clamp(1rem, ${inner}, 2rem)`, inner, inner]);
  });

  test('ignores an unclosed clamp(', () => {
    assert.deepStrictEqual(findClampExpressions('clamp(1rem, 2vw'), []);
  });

  test('keeps looking after an unclosed clamp(', () => {
    const found = findClampExpressions('a { width: clamp(1rem, 2vw }\nb { width: clamp(1px, 2vw, 3px); }');
    assert.deepStrictEqual(found.map((m) => m.text), ['clamp(1px, 2vw, 3px)']);
  });

  test('reads a clamp() split over lines', () => {
    const text = '  --size: clamp(\n    1rem,\n    0.75rem + 0.667vw,\n    1.25rem\n  );';
    const [found] = findClampExpressions(text);
    assert.strictEqual(found.text, 'clamp(\n    1rem,\n    0.75rem + 0.667vw,\n    1.25rem\n  )');
    assert.deepStrictEqual(parseClamp(found.text, 16)?.input, {
      fromSize: 16, toSize: 20, fromWidth: 600, toWidth: 1200, rootFontSize: 16,
    });
  });
});

suite('parseClamp', () => {
  const roundTrip = (text: string, options: ClampOptions = {}) => {
    const input = specFrom(text);
    const parsed = parseClamp(buildClamp(input, options), input.rootFontSize);
    assert.ok(parsed, `could not parse ${text}`);
    assert.deepStrictEqual(parsed.input, input, text);
    assert.strictEqual(parsed.wrapWithCalc, Boolean(options.wrapWithCalc));
    assert.strictEqual(parsed.unit, options.unit ?? 'vw');
  };

  test('reads back what it generates', () => {
    roundTrip('16, 20');
    roundTrip('18, 30, 400, 1000');
    roundTrip('20, 28, 600, 1200');
    roundTrip('14, 18, 320, 1280');
    roundTrip('15.5, 22, 360, 1440');
    roundTrip('12, 64, 400, 1600');
    roundTrip('10, 20, 0, 500');
    roundTrip('20, 16');
    roundTrip('12, 18, 600, 1200, 12');
    roundTrip('16, 24, 375, 1440', { wrapWithCalc: true });
    roundTrip('16, 24, 320, 960', { unit: 'cqi' });
    roundTrip('16, 24, 320, 960', { unit: 'vi' });
    roundTrip('24, 16, 320, 960', { unit: 'cqi', wrapWithCalc: true });
  });

  test('reads Fluid Type Scale output, which uses vi with the slope first', () => {
    for (const text of [
      'clamp(1rem, 0.34vi + 0.91rem, 1.19rem)',
      'clamp(1.25rem, 0.61vi + 1.1rem, 1.58rem)',
      'clamp(3.05rem, 3.54vi + 2.17rem, 5rem)',
    ]) {
      const parsed = parseClamp(text, 16);
      assert.ok(parsed, text);
      assert.strictEqual(parsed.unit, 'vi');
    }
  });

  test('reads a clamp() without an intercept and the small, large and dynamic viewport units', () => {
    assert.deepStrictEqual(parseClamp('clamp(1rem, 4vw, 2rem)', 16)?.input, {
      fromSize: 16, toSize: 32, fromWidth: 400, toWidth: 800, rootFontSize: 16,
    });
    for (const unit of ['svw', 'lvw', 'dvw', 'svi', 'lvi', 'dvi', 'cqw']) {
      const parsed = parseClamp(`clamp(1rem, 0.75rem + 0.667${unit}, 1.25rem)`, 16);
      assert.strictEqual(parsed?.unit, unit);
    }
  });

  test('reads back a wide range of values as the same output', () => {
    // Some inputs write the same text (10→12px over 768–1920px and 760–1910px),
    // so check that the parsed values generate the same clamp() again.
    for (const min of [10, 14, 16, 18, 24]) {
      for (const max of [12, 20, 32, 48]) {
        for (const [vmin, vmax] of [[320, 1200], [375, 1440], [600, 1200], [768, 1920]]) {
          if (min === max) {
            continue;
          }
          const output = make(`${min}, ${max}, ${vmin}, ${vmax}`);
          const parsed = parseClamp(output, 16);
          assert.ok(parsed, output);
          assert.strictEqual(buildClamp(parsed.input), output);
          assert.strictEqual(parsed.input.fromSize, min);
          assert.strictEqual(parsed.input.toSize, max);
        }
      }
    }
  });

  test('prefers viewports that write the same numbers again', () => {
    // 370–995px is within rounding of this clamp() too, but writes 0.82rem.
    const output = make('14, 15.5, 375, 1000');
    assert.strictEqual(output, 'clamp(0.875rem, 0.819rem + 0.24vw, 0.969rem)');
    const parsed = parseClamp(output, 16);
    assert.strictEqual(parsed?.input.fromWidth, 375);
    assert.strictEqual(parsed?.input.toWidth, 1000);
  });

  test('skips negative viewports while searching', () => {
    // (-1, 767) is within rounding and comes before (0, 768).
    const parsed = parseClamp(make('15.5, 20, 0, 768'), 16);
    assert.strictEqual(parsed?.input.fromWidth, 0);
    assert.strictEqual(parsed?.input.toWidth, 768);
  });

  test('keeps the written bounds when no round size fits', () => {
    // With base 1, 1.2345px is written as 1.234rem: 1.23 would write 1.23rem instead.
    const input = {
      fromSize: 1.2345, toSize: 1.3456, fromWidth: 600, toWidth: 1200, rootFontSize: 1,
    };
    const output = buildClamp(input);
    const parsed = parseClamp(output, 1);
    assert.ok(parsed, output);
    assert.strictEqual(buildClamp(parsed.input), output);
  });

  test('tries every size that writes the bound', () => {
    // 10.26px also writes 0.641rem, but only 10.25px leads to viewports that write the rest.
    const input = {
      fromSize: 10.25, toSize: 11.1, fromWidth: 375, toWidth: 400, rootFontSize: 16,
    };
    const parsed = parseClamp(buildClamp(input), 16);
    assert.deepStrictEqual(parsed?.input, input);
  });

  test('reads a size right at the edge of the rounding', () => {
    // 0.168rem is 2.688px, and 2.68px is 0.008px away: just inside, though floating point says otherwise.
    const input = {
      fromSize: 2.68, toSize: 36.27, fromWidth: 1447, toWidth: 1653, rootFontSize: 16,
    };
    const parsed = parseClamp(buildClamp(input), 16);
    assert.deepStrictEqual(parsed?.input, input);
  });

  test('reads values no round viewports write again from the line through the bounds', () => {
    // No round viewports write this text again, so the viewports come from the line itself.
    const output = buildClamp({
      fromSize: 10, toSize: 12, fromWidth: 1234.567, toWidth: 1280, rootFontSize: 16,
    });
    assert.strictEqual(output, 'clamp(0.625rem, -2.772rem + 4.402vw, 0.75rem)');
    const parsed = parseClamp(output, 16);
    assert.strictEqual(parsed?.input.fromSize, 10);
    assert.strictEqual(parsed?.input.toSize, 12);
    assert.ok(Math.abs((parsed?.input.fromWidth ?? 0) - 1234.567) < 1);
    assert.ok(Math.abs((parsed?.input.toWidth ?? 0) - 1280) < 1);
  });

  test('reads a generator that rounds to 2 decimals', () => {
    // 16→24px over 320–1280px, written to 2 places: this extension writes 0.833rem + 0.833vw.
    const parsed = parseClamp('clamp(1rem, 0.83rem + 0.83vw, 1.5rem)', 16);
    assert.ok(parsed);
    assert.strictEqual(parsed.input.fromSize, 16);
    assert.strictEqual(parsed.input.toSize, 24);
    assert.ok(Math.abs(parsed.input.fromWidth - 320) <= 20);
    assert.ok(Math.abs(parsed.input.toWidth - 1280) <= 20);
    // The viewports that were read write the same clamp() again.
    assert.strictEqual(buildClamp(parsed.input), 'clamp(1rem, 0.83rem + 0.83vw, 1.5rem)');
  });

  test('reads a generator that rounds to 4 decimals', () => {
    const parsed = parseClamp('clamp(1rem, 0.8333rem + 0.8333vw, 1.5rem)', 16);
    assert.ok(parsed);
    assert.ok(Math.abs(parsed.input.fromWidth - 320) <= 5);
    assert.ok(Math.abs(parsed.input.toWidth - 1280) <= 5);
  });

  test('reads a hand-edited bound as other viewports', () => {
    // Max edited from 1.5rem to 1.75rem: the line now meets it at about 1040px, not 1000px.
    const parsed = parseClamp('clamp(1rem, 0.667rem + 1.667vw, 1.75rem)', 16);
    assert.ok(parsed);
    assert.strictEqual(parsed.input.toSize, 28);
    assert.ok(Math.abs(parsed.input.toWidth - 1040) <= 20);
  });

  test('reads nothing where the line meets a bound at a negative viewport', () => {
    assert.strictEqual(parseClamp('clamp(1rem, 2rem + 1vw, 3rem)', 16), undefined);
  });

  test('accepts the fluid part first and px units', () => {
    const parsed = parseClamp('clamp(16px, 0.667vw + 12px, 20px)', 16);
    assert.deepStrictEqual(parsed?.input, {
      fromSize: 16, toSize: 20, fromWidth: 600, toWidth: 1200, rootFontSize: 16,
    });
  });

  test('ignores clamp() values it did not make', () => {
    assert.strictEqual(parseClamp('clamp(1rem, 2vw, 1rem)', 16), undefined);
    assert.strictEqual(parseClamp('clamp(1rem, var(--x), 3rem)', 16), undefined);
    assert.strictEqual(parseClamp('clamp(2rem, 1rem + 1vw, 1rem)', 16), undefined);
    assert.strictEqual(parseClamp('clamp(1rem, calc(0.75rem + 0.667vw, 1.25rem)', 16), undefined);
  });
});

suite('validateInput', () => {
  const input = { fromSize: 16, toSize: 20, fromWidth: 600, toWidth: 1200, rootFontSize: 16 };

  test('accepts valid numbers', () => {
    assert.strictEqual(validateInput(input), undefined);
  });

  test('names what is wrong', () => {
    assert.strictEqual(validateInput({ ...input, fromSize: NaN }), 'notANumber');
    assert.strictEqual(validateInput({ ...input, toSize: -1 }), 'negativeSize');
    assert.strictEqual(validateInput({ ...input, fromWidth: 1200 }), 'viewportOrder');
    assert.strictEqual(validateInput({ ...input, rootFontSize: 0 }), 'rootFontSize');
  });
});

suite('sizeAt', () => {
  const input = { fromSize: 16, toSize: 20, fromWidth: 600, toWidth: 1200, rootFontSize: 16 };

  test('follows the line between the viewports and stays within the sizes', () => {
    assert.strictEqual(sizeAt(input, 300), 16);
    assert.strictEqual(sizeAt(input, 900), 18);
    assert.strictEqual(sizeAt(input, 2000), 20);
    assert.strictEqual(sizeAt({ ...input, fromSize: 20, toSize: 16 }, 900), 18);
  });
});

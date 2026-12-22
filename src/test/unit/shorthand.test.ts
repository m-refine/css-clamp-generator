import * as assert from 'assert';
import { validateInput } from '../../clamp';
import { readShorthand, shorthandAt, shorthandInSelection } from '../../shorthand';

const DEFAULTS = { fromWidth: 320, toWidth: 1280, rootFontSize: 16 };

suite('Shorthand', () => {
  const read = (text: string) => {
    const { fromSize, toSize, fromWidth, toWidth, rootFontSize } = readShorthand(text, DEFAULTS);
    return [fromSize, toSize, fromWidth, toWidth, rootFontSize];
  };

  test('reads up to five numbers and fills in the rest from the defaults', () => {
    assert.deepStrictEqual(read('16, 24'), [16, 24, 320, 1280, 16]);
    assert.deepStrictEqual(read('16, 24, 375'), [16, 24, 375, 1280, 16]);
    assert.deepStrictEqual(read('16, 24, 375, 1440'), [16, 24, 375, 1440, 16]);
    assert.deepStrictEqual(read('16, 24, 375, 1440, 10'), [16, 24, 375, 1440, 10]);
  });

  test('takes the defaults for empty places', () => {
    assert.deepStrictEqual(read('16, 24, , 1440'), [16, 24, 320, 1440, 16]);
    assert.deepStrictEqual(read('16, 20, , , 14'), [16, 20, 320, 1280, 14]);
    assert.deepStrictEqual(read('16, 24,'), [16, 24, 320, 1280, 16]);
  });

  test('reads px, rem sizes, decimals and no spaces', () => {
    assert.deepStrictEqual(read('16px, 24.5px'), [16, 24.5, 320, 1280, 16]);
    assert.deepStrictEqual(read('.5,24'), [0.5, 24, 320, 1280, 16]);
    assert.deepStrictEqual(read('1rem, 1.5rem'), [16, 24, 320, 1280, 16]);
    assert.deepStrictEqual(read('1rem, 24px, 375px, 1440px, 10'), [10, 24, 375, 1440, 10]);
    assert.deepStrictEqual(read('24, 16'), [24, 16, 320, 1280, 16]);
  });

  test('finds numbers that cannot make a clamp(), so they can be reported', () => {
    const errorOf = (text: string) => {
      const match = shorthandInSelection(text);
      assert.ok(match, text);
      return validateInput(readShorthand(match.text, DEFAULTS));
    };
    assert.strictEqual(errorOf('16, 24'), undefined);
    assert.strictEqual(errorOf('-16, 24'), 'negativeSize');
    assert.strictEqual(errorOf('16, 24, 1440, 375'), 'viewportOrder');
    assert.strictEqual(errorOf('16, 24, 375, 375'), 'viewportOrder');
    assert.strictEqual(errorOf('16, 24, , , 0'), 'rootFontSize');
  });

  test('finds the whole value at the cursor, ends included', () => {
    const line = 'a { font-size: 16, 24; margin: 8px,16px,375,1440 !important }';
    const at = (character: number) => shorthandAt(line, character)?.text;
    assert.deepStrictEqual(shorthandAt(line, 15), { start: 15, end: 21, text: '16, 24' });
    assert.strictEqual(at(21), '16, 24');
    assert.strictEqual(at(14), undefined);
    assert.strictEqual(at(22), undefined);
    assert.strictEqual(at(35), '8px,16px,375,1440');
  });

  test('finds values in variables, style attributes and before comments', () => {
    for (const line of ['$size: 16, 24;', '--size: 16, 24', '<p style="font-size: 16, 24">', 'font-size: 16, 24 // h1']) {
      assert.strictEqual(shorthandAt(line, line.indexOf('16'))?.text, '16, 24', line);
    }
  });

  test('leaves other values at the cursor alone', () => {
    for (const line of [
      'color: rgb(16, 24, 32);',
      'transition-timing-function: cubic-bezier(16, 24, 32, 1);',
      'margin: 16px 24px;',
      'flex: 16 24;',
      'font-size: 16;',
      'font-size: 16em, 24em;',
      'x: 16, 24, 20rem;',
      'x: 16, 24, 375, 1440, 16, 2;',
      'x: 16, 24, auto;',
    ]) {
      assert.strictEqual(shorthandAt(line, line.indexOf('16')), undefined, line);
    }
  });

  test('takes a selection that is only the numbers', () => {
    assert.deepStrictEqual(shorthandInSelection(' 16, 24 '), { start: 1, end: 7, text: '16, 24' });
    assert.strictEqual(shorthandInSelection('16px, 24px, , 1440')?.text, '16px, 24px, , 1440');
    for (const text of ['16', '16 24', '16, 24;', ', 24', '16, 24, a', '16, 24, 375, 1440, 16, 2', '']) {
      assert.strictEqual(shorthandInSelection(text), undefined, text);
    }
  });
});

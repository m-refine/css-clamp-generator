import * as assert from 'assert';
import type * as vscode from 'vscode';
import { EditTarget, followChanges } from '../../panel/editTarget';

// "a { font-size: clamp(1rem, 0.5rem + 1vw, 2rem); }": the clamp() starts at 15.
const TEXT = 'clamp(1rem, 0.5rem + 1vw, 2rem)';
const target = (): EditTarget => ({
  uri: undefined as unknown as vscode.Uri,
  offset: 15,
  text: TEXT,
  lost: false,
  wrapWithCalc: false,
  rootFontSize: 16,
});
const change = (rangeOffset: number, rangeLength: number, text: string) => ({
  rangeOffset,
  rangeLength,
  text,
});

suite('followChanges', () => {
  test('moves past text added or removed before the clamp()', () => {
    const t = target();
    followChanges(t, [change(0, 0, '/* note */\n')]);
    assert.deepStrictEqual([t.offset, t.lost], [26, false]);
    followChanges(t, [change(0, 11, '')]);
    assert.deepStrictEqual([t.offset, t.lost], [15, false]);
  });

  test('stays put for edits after it or right at its edges', () => {
    const t = target();
    followChanges(t, [change(15 + TEXT.length, 0, ' !important'), change(15, 0, '')]);
    assert.deepStrictEqual([t.offset, t.lost], [15, false]);
    followChanges(t, [change(15, 0, ' ')]);
    assert.deepStrictEqual([t.offset, t.lost], [16, false]);
  });

  test('is lost once an edit touches the clamp() itself', () => {
    const t = target();
    followChanges(t, [change(20, 3, '2rem')]);
    assert.strictEqual(t.lost, true);

    const removed = target();
    followChanges(removed, [change(10, TEXT.length + 10, '')]);
    assert.strictEqual(removed.lost, true);
  });

  test('applies several changes from one edit', () => {
    // Multi-cursor edits arrive last-first, each in the coordinates before the edit.
    const t = target();
    followChanges(t, [change(60, 0, 'x'), change(5, 0, 'ab'), change(0, 1, '')]);
    assert.deepStrictEqual([t.offset, t.lost], [16, false]);
  });
});

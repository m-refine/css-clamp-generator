import { ClampDefaults, ClampSpec } from './clamp';

export interface ShorthandMatch {
  /** Offset of the first number in the searched text. */
  start: number;
  /** Offset just after the last number or comma. */
  end: number;
  text: string;
}

const NUMBER = String.raw`-?(?:\d+(?:\.\d+)?|\.\d+)`;
const SIZE = `${NUMBER}(?:px|rem)?`;
const PX = `${NUMBER}(?:px)?`;
const LIST = String.raw`${SIZE}\s*,\s*${SIZE}(?:\s*,\s*(?:${PX})?){0,3}`;

const SELECTED = new RegExp(`^${LIST}$`, 'i');
const WHOLE_VALUE = new RegExp(String.raw`:\s*(${LIST})(?=\s*(?:[;}"'!]|/[/*]|$))`, 'gi');

/** Finds the shorthand when it is all that is selected. */
export function shorthandInSelection(selected: string): ShorthandMatch | undefined {
  const text = selected.trim();
  if (!SELECTED.test(text)) {
    return undefined;
  }
  const start = selected.indexOf(text);
  return { start, end: start + text.length, text };
}

/** Finds the shorthand at a cursor when it is the whole value of a declaration. */
export function shorthandAt(line: string, character: number): ShorthandMatch | undefined {
  for (const match of line.matchAll(WHOLE_VALUE)) {
    const text = match[1].trimEnd();
    const start = match.index + match[0].length - match[1].length;
    const end = start + text.length;
    if (start <= character && character <= end) {
      return { start, end, text };
    }
  }
  return undefined;
}

/** Reads `min size, max size, min width, max width, base size`, with the defaults for those left out. */
export function readShorthand(text: string, defaults: ClampDefaults): ClampSpec {
  const parts = text.split(',').map((part) => part.trim());
  const px = (index: number) => (parts[index] ? parseFloat(parts[index]) : undefined);
  const rootFontSize = px(4) ?? defaults.rootFontSize;
  const size = (index: number) => (px(index) ?? NaN) * (/rem$/i.test(parts[index]) ? rootFontSize : 1);
  return {
    fromSize: size(0),
    toSize: size(1),
    fromWidth: px(2) ?? defaults.fromWidth,
    toWidth: px(3) ?? defaults.toWidth,
    rootFontSize,
  };
}

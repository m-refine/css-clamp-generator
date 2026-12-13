import { ClampSpec, FluidUnit, roundedText } from './clamp';

export interface ParsedClamp {
  input: ClampSpec;
  /** The preferred value was wrapped in calc(). */
  wrapWithCalc: boolean;
  unit: FluidUnit;
}

export interface ClampMatch {
  /** Offset of `clamp(` in the searched text. */
  start: number;
  /** Offset just after the closing parenthesis. */
  end: number;
  text: string;
}

const NUMBER = String.raw`-?(?:\d+(?:\.\d*)?|\.\d+)`;
const LENGTH = String.raw`(${NUMBER})(rem|px)`;
const FLUID = String.raw`(${NUMBER})(vw|vi|cqi|svw|lvw|dvw|svi|lvi|dvi|cqw)`;

/**
 * clamp(MIN, [calc(] INTERCEPT ± SLOPE(vw|vi|cqi) [)], MAX)
 * or clamp(MIN, [calc(] SLOPE(vw|vi|cqi) ± INTERCEPT [)], MAX)
 */
const INTERCEPT_FIRST = new RegExp(
  String.raw`^clamp\(\s*${LENGTH}\s*,\s*(calc\(\s*)?${LENGTH}\s*([+-])\s*${FLUID}\s*(\))?\s*,\s*${LENGTH}\s*\)$`,
  'i',
);
const FLUID_FIRST = new RegExp(
  String.raw`^clamp\(\s*${LENGTH}\s*,\s*(calc\(\s*)?${FLUID}\s*([+-])\s*${LENGTH}\s*(\))?\s*,\s*${LENGTH}\s*\)$`,
  'i',
);
const SLOPE_ONLY = new RegExp(
  String.raw`^clamp\(\s*${LENGTH}\s*,\s*(calc\(\s*)?${FLUID}\s*(\))?\s*,\s*${LENGTH}\s*\)$`,
  'i',
);

/** Finds every `clamp(...)` in a piece of text, with balanced parentheses. */
export function findClampExpressions(text: string): ClampMatch[] {
  const matches: ClampMatch[] = [];
  const pattern = /\bclamp\(/gi;
  let found: RegExpExecArray | null;

  while ((found = pattern.exec(text)) !== null) {
    let depth = 0;
    let end = -1;
    for (let i = found.index + found[0].length - 1; i < text.length; i++) {
      if (text[i] === '(') {
        depth++;
      } else if (text[i] === ')') {
        depth--;
        if (depth === 0) {
          end = i + 1;
          break;
        }
      }
    }
    if (end === -1) {
      // An unclosed clamp(, such as one being typed: look for the next one.
      continue;
    }
    matches.push({ start: found.index, end, text: text.slice(found.index, end) });
    // Keep searching inside this one too: a clamp() can hold another clamp().
    pattern.lastIndex = found.index + found[0].length;
  }

  return matches;
}

/**
 * Reads a clamp() value and works out the sizes and viewports behind it. Round values that
 * write the same numbers again are preferred, so this extension's own output reads back
 * as typed; other generators round differently, so the line through the bounds is the fallback.
 * Returns undefined for a clamp() of another shape, or one that has no sensible viewports.
 */
export function parseClamp(text: string, rootFontSize: number): ParsedClamp | undefined {
  const compact = text.trim();
  let minText: [string, string];
  let maxText: [string, string];
  let interceptText: [string, string];
  let slopeText: string;
  let unit: string;
  let sign: string;
  let open: string | undefined;
  let close: string | undefined;

  let m = INTERCEPT_FIRST.exec(compact);
  const interceptFirst = m !== null;
  if (m) {
    minText = [m[1], m[2]];
    open = m[3];
    interceptText = [m[4], m[5]];
    sign = m[6];
    slopeText = m[7];
    unit = m[8];
    close = m[9];
    maxText = [m[10], m[11]];
  } else {
    m = FLUID_FIRST.exec(compact);
    if (m) {
      minText = [m[1], m[2]];
      open = m[3];
      slopeText = m[4];
      unit = m[5];
      sign = m[6];
      interceptText = [m[7], m[8]];
      close = m[9];
      maxText = [m[10], m[11]];
    } else {
      // No intercept: `clamp(1rem, 4vw, 2rem)` is the line through the origin.
      m = SLOPE_ONLY.exec(compact);
      if (!m) {
        return undefined;
      }
      minText = [m[1], m[2]];
      open = m[3];
      slopeText = m[4];
      unit = m[5];
      sign = '+';
      interceptText = ['0', 'px'];
      close = m[6];
      maxText = [m[7], m[8]];
    }
  }

  if (Boolean(open) !== Boolean(close) || rootFontSize <= 0) {
    return undefined;
  }

  const toPx = ([value, unit]: [string, string]) =>
    unit.toLowerCase() === 'rem' ? Number(value) * rootFontSize : Number(value);
  const unitScale = ([, unit]: [string, string]) => (unit.toLowerCase() === 'rem' ? rootFontSize : 1);

  const minPx = toPx(minText);
  const maxPx = toPx(maxText);
  let interceptPx = toPx(interceptText);
  let slope = Number(slopeText) / 100;

  // `SLOPEvw - INTERCEPT` negates the intercept; `INTERCEPT - SLOPEvw` negates the slope.
  if (sign === '-') {
    if (interceptFirst) {
      slope = -slope;
    } else {
      interceptPx = -interceptPx;
    }
  }

  if (slope === 0 || minPx >= maxPx || minPx < 0) {
    return undefined;
  }

  // The numbers as written, with the sign folded in.
  const writtenIntercept = Number(interceptText[0]) * (sign === '-' && !interceptFirst ? -1 : 1);
  const writtenSlope = Number(slopeText) * (sign === '-' && interceptFirst ? -1 : 1);

  // Sizes and viewports are only known within the rounding of the written numbers.
  const errorOf = (written: [string, string], decimals: number) =>
    roundingError(written[0], decimals) * unitScale(written);
  const slopeErrorOf = (decimals: number) => roundingError(slopeText, decimals) / 100;
  const viewportError = (exact: number, decimals: number) => {
    const sizeError = Math.max(errorOf(minText, decimals), errorOf(maxText, decimals));
    return (
      (sizeError + errorOf(interceptText, decimals)) / Math.abs(slope) +
      (Math.abs(exact) * slopeErrorOf(decimals)) / Math.abs(slope)
    );
  };
  const viewportCandidates = (size: number, decimals: number) => {
    const exact = (size - interceptPx) / slope;
    return candidates(exact, viewportError(exact, decimals), [100, 50, 10, 5, 1]);
  };

  /**
   * Round sizes and viewports that write the same numbers again when the generator
   * rounds to `decimals` places, roundest first. Undefined when there are none.
   */
  const findRoundValues = (decimals: number): ClampSpec | undefined => {
    const sizeError = Math.max(errorOf(minText, decimals), errorOf(maxText, decimals));
    // Every size that writes the same bound again, roundest first.
    const sizesFor = (written: [string, string]) =>
      candidates(toPx(written), sizeError, [1, 0.5, 0.1, 0.05, 0.01]).filter(
        (size) => Number(roundedText(size / unitScale(written), decimals)) === Number(written[0]),
      );
    // A growing value starts at min; a shrinking one starts at max.
    const startSizes = sizesFor(slope > 0 ? minText : maxText);
    const endSizes = sizesFor(slope > 0 ? maxText : minText);

    // Viewports that, with these sizes, write the slope and intercept that were read.
    const viewportsFor = (startSize: number, endSize: number): [number, number] | undefined => {
      const writesSame = (vmin: number, vmax: number) => {
        const candidateSlope = (endSize - startSize) / (vmax - vmin);
        const candidateIntercept = startSize - candidateSlope * vmin;
        return (
          Number(roundedText(candidateSlope * 100, decimals)) === writtenSlope &&
          Number(roundedText(candidateIntercept / unitScale(interceptText), decimals)) === writtenIntercept
        );
      };
      const minCandidates = viewportCandidates(startSize, decimals).filter((vmin) => vmin >= 0);
      const maxCandidates = viewportCandidates(endSize, decimals);
      for (let rank = 0; rank < minCandidates.length + maxCandidates.length; rank++) {
        for (let i = 0; i <= rank; i++) {
          const vmin = minCandidates[i];
          const vmax = maxCandidates[rank - i];
          if (vmin !== undefined && vmax !== undefined && vmin < vmax && writesSame(vmin, vmax)) {
            return [vmin, vmax];
          }
        }
      }
      return undefined;
    };

    // Roundest sizes first; the first pair with matching viewports wins.
    for (let rank = 0; rank < startSizes.length + endSizes.length; rank++) {
      for (let i = 0; i <= rank; i++) {
        const startSize = startSizes[i];
        const endSize = endSizes[rank - i];
        const viewports = startSize !== undefined && endSize !== undefined ? viewportsFor(startSize, endSize) : undefined;
        if (viewports) {
          return {
            fromSize: startSize,
            toSize: endSize,
            fromWidth: viewports[0],
            toWidth: viewports[1],
            rootFontSize,
          };
        }
      }
    }
    return undefined;
  };

  /**
   * For a clamp() that no round values write again (another generator's rounding, or a
   * hand edit): the sizes are the bounds, and the viewports are where the line meets them.
   */
  const readLine = (): ClampSpec | undefined => {
    const [startSize, endSize] = slope > 0 ? [minPx, maxPx] : [maxPx, minPx];
    const decimals = 3;
    // A viewport that is only known to within a wide margin is not made to look round.
    const pick = (size: number) => {
      const exact = (size - interceptPx) / slope;
      const error = viewportError(exact, decimals);
      return error > MAX_SNAP_ERROR ? Number(exact.toFixed(2)) : viewportCandidates(size, decimals)[0];
    };
    const fromWidth = pick(startSize);
    const toWidth = pick(endSize);
    if (fromWidth < 0 || fromWidth >= toWidth) {
      return undefined;
    }
    return { fromSize: startSize, toSize: endSize, fromWidth, toWidth, rootFontSize };
  };

  // This extension writes 3 decimals; some generators write 2. Exact matches come first.
  const input = findRoundValues(3) ?? findRoundValues(2) ?? readLine();
  if (!input) {
    return undefined;
  }

  const wrapWithCalc = Boolean(open);
  const fluidUnit = unit.toLowerCase() as FluidUnit;
  return { input, wrapWithCalc, unit: fluidUnit };
}

/** A viewport known only this closely (in px) is shown as a round number; wider is shown as computed. */
const MAX_SNAP_ERROR = 50;

/**
 * Half of the last decimal place a number was rounded to. Generators drop trailing zeros,
 * so `2` may be 2.000 or 2.00: the number is taken to have at least `minDecimals` places.
 */
function roundingError(value: string, minDecimals: number): number {
  const decimals = value.includes('.') ? value.split('.')[1].length : 0;
  return 0.5 * 10 ** -Math.max(decimals, minDecimals);
}

/** Numbers within `error` of `value`, roundest first. */
function candidates(value: number, error: number, steps: number[]): number[] {
  const found: number[] = [];
  // A value right at the rounding boundary can land a hair outside it in floating point.
  const within = (candidate: number) => Math.abs(candidate - value) <= error + 1e-9 * Math.max(1, Math.abs(value));
  for (const step of steps) {
    const center = Math.round(value / step);
    const reach = Math.ceil(error / step);
    // Nearest multiples first, then the others within reach.
    const multiples = [center];
    for (let k = 1; k <= Math.min(reach, 20); k++) {
      multiples.push(center - k, center + k);
    }
    for (const multiple of multiples) {
      const rounded = Number((multiple * step).toFixed(4));
      if (within(rounded) && !found.includes(rounded)) {
        found.push(rounded);
      }
    }
  }
  // Nothing round fits: keep the value, to two decimals when that is still within the error.
  const fallback = Number(value.toFixed(2));
  found.push(within(fallback) ? fallback : value);
  return found;
}

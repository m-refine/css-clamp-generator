export interface ClampDefaults {
  fromWidth: number;
  toWidth: number;
  rootFontSize: number;
}

/** vw and vi follow the viewport (vi is its inline size); cqi follows the nearest container (container queries). */
export type FluidUnit = 'vw' | 'vi' | 'cqi' | ReadOnlyFluidUnit;

/** Variants that are read and written back as they are, but not offered in the panel's toggle. */
export type ReadOnlyFluidUnit = 'svw' | 'lvw' | 'dvw' | 'svi' | 'lvi' | 'dvi' | 'cqw';

export const FLUID_UNITS: readonly FluidUnit[] = ['vw', 'vi', 'cqi'];

export interface ClampOptions {
  /** Wrap the preferred value in calc(). Needed for Less, which otherwise evaluates `rem + vw`. */
  wrapWithCalc?: boolean;
  /** Unit of the fluid part. Defaults to vw. */
  unit?: FluidUnit;
}

export type CalcMode = 'auto' | 'always' | 'never';

export interface ClampSpec {
  fromSize: number;
  toSize: number;
  fromWidth: number;
  toWidth: number;
  rootFontSize: number;
}

/** Rounds to `places` decimals and prints without trailing zeros (and never as "-0"). */
export function roundedText(value: number, places: number): string {
  return String(Number(value.toFixed(places)) + 0);
}

export function pxToRem(px: number, rootSize = 16): string {
  return `${roundedText(px / rootSize, 3)}rem`;
}

export type InputError = 'notANumber' | 'negativeSize' | 'viewportOrder' | 'rootFontSize';

/** Checks numbers that are already parsed, as the generator panel has them. */
export function validateInput(input: ClampSpec): InputError | undefined {
  const { fromSize, toSize, fromWidth, toWidth, rootFontSize } = input;
  if ([fromSize, toSize, fromWidth, toWidth, rootFontSize].some((n) => !Number.isFinite(n))) {
    return 'notANumber';
  }
  if (fromSize < 0 || toSize < 0) {
    return 'negativeSize';
  }
  if (fromWidth < 0 || fromWidth >= toWidth) {
    return 'viewportOrder';
  }
  if (rootFontSize <= 0) {
    return 'rootFontSize';
  }
  return undefined;
}

/** The size a clamp() resolves to at a viewport width, in px. */
export function sizeAt(input: ClampSpec, viewport: number): number {
  const { fromSize, toSize, fromWidth, toWidth } = input;
  const slope = (toSize - fromSize) / (toWidth - fromWidth);
  const size = fromSize + slope * (viewport - fromWidth);
  return Math.min(Math.max(size, Math.min(fromSize, toSize)), Math.max(fromSize, toSize));
}

export function buildClamp(spec: ClampSpec, options: ClampOptions = {}): string {
  const { fromSize, toSize, fromWidth, toWidth, rootFontSize: root } = spec;

  if (fromSize === toSize) {
    return pxToRem(fromSize, root);
  }

  // The preferred value is the straight line through (fromWidth, fromSize) and (toWidth, toSize),
  // written as `offset + slope * 100 unit`.
  const perPx = (toSize - fromSize) / (toWidth - fromWidth);
  const offset = fromSize - perPx * fromWidth;
  const perHundred = perPx * 100;
  const operator = perHundred < 0 ? '-' : '+';
  const unit = options.unit ?? 'vw';

  const line = [pxToRem(offset, root), operator, roundedText(Math.abs(perHundred), 3) + unit].join(' ');
  const preferred = options.wrapWithCalc ? `calc(${line})` : line;

  const lower = pxToRem(Math.min(fromSize, toSize), root);
  const upper = pxToRem(Math.max(fromSize, toSize), root);
  return `clamp(${lower}, ${preferred}, ${upper})`;
}

/** Languages whose compilers evaluate `rem + vw` inside clamp() unless it is wrapped in calc(). */
const CALC_LANGUAGES = new Set(['less']);

export function shouldWrapWithCalc(mode: CalcMode, languageId: string): boolean {
  if (mode === 'always') {
    return true;
  }
  if (mode === 'never') {
    return false;
  }
  return CALC_LANGUAGES.has(languageId);
}

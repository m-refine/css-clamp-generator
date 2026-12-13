/** Common viewport widths a clamp() is often written for. */
export const COMMON_VIEWPORTS = [
  320, 375, 390, 414, 430, 576, 640, 768, 992, 1024, 1200, 1280, 1366, 1400, 1440, 1536, 1920,
];

/** How close, as a share of the candidate, a width has to be to show as that candidate. */
const TOLERANCE = 0.01;

function nearest(value: number, candidates: readonly number[]): number | undefined {
  let best: number | undefined;
  for (const candidate of candidates) {
    if (Math.abs(value - candidate) <= candidate * TOLERANCE && (best === undefined || Math.abs(value - candidate) < Math.abs(value - best))) {
      best = candidate;
    }
  }
  return best;
}

/**
 * The width to show for one worked out from a clamp(). Such a width carries the rounding of the
 * numbers in the clamp(), so it comes out as 1024.93 for a clamp() written for 1024.
 * Within 1% of a width from the settings it shows that one; failing that, within 1% of a common
 * width it shows that one; otherwise it is rounded to a whole number.
 */
export function displayViewport(value: number, configured: readonly number[]): number {
  return nearest(value, configured) ?? nearest(value, COMMON_VIEWPORTS) ?? Math.round(value);
}

/**
 * The widths to show for the two ends of a clamp(). Each is rounded on its own, unless that makes
 * them equal or reverses them (1190 and 1210 both next to a configured 1200): then the interval
 * would vanish, so they are rounded to whole numbers, or kept to two decimals if even that merges them.
 */
export function displayViewports(
  min: number,
  max: number,
  configured: readonly number[],
): [number, number] {
  const snapped: [number, number] = [displayViewport(min, configured), displayViewport(max, configured)];
  if (snapped[0] < snapped[1] || !(min < max)) {
    return snapped;
  }
  const whole: [number, number] = [Math.round(min), Math.round(max)];
  if (whole[0] < whole[1]) {
    return whole;
  }
  return [Number(min.toFixed(2)), Number(max.toFixed(2))];
}

/** The low and high end of a scale, or of what a number may be. */
export type Range = readonly [number, number];

/**
 * The number a dragged handle stands for, a multiple of `step` within `limits`, and the scale to show it on.
 *
 * `base` is the scale the drag started with, `at` the handle's place on it (0 = low end, 1 = high end) and `beyond` how
 * far the pointer is past the graph's edge: above 0 past the high edge, below 0 past the low one, 0 inside.
 *
 * Inside the graph the value is read off the scale. Past an edge, `at` stays on that edge while the value doubles (or
 * halves) every `doubling` px, and the scale widens so that the value sits on the edge. Both follow from where the
 * pointer is alone, so the value rests when the pointer does and comes back when it comes back.
 */
export function dragOnScale(
  base: Range,
  at: number,
  beyond: number,
  doubling: number,
  limits: Range,
  step = 1,
): { value: number; scale: Range } {
  const edge = base[0] + at * (base[1] - base[0]);
  const lowest = Math.ceil(limits[0] / step) * step;
  const highest = Math.floor(limits[1] / step) * step;
  const snap = (value: number) => Math.max(Math.min(Math.round(value / step) * step, highest), lowest);
  if (beyond === 0) {
    return { value: snap(edge), scale: base };
  }
  // Doubling needs something to double: an edge at 0 or under counts as half a pixel.
  const value = snap(Math.max(edge, 0.5) * 2 ** (beyond / doubling));
  // The scale only ever widens: a value the graph already shows (at a limit, or not yet past the edge) needs no more room.
  if (beyond > 0) {
    return { value, scale: value > edge ? [base[0], base[0] + (value - base[0]) / at] : base };
  }
  return { value, scale: value < edge ? [(value - at * base[1]) / (1 - at), base[1]] : base };
}

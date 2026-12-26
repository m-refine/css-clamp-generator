import { ClampSpec, FluidUnit, roundedText, buildClamp, validateInput } from '../clamp';
import { isContainerUnit, widthName } from '../clampSummary';
import { FromPanel, PanelFields, PanelStrings, ToPanel } from '../panel/messages';
import { Range, dragOnScale } from './dragScale';

interface VsCodeApi {
  postMessage(message: FromPanel): void;
  getState(): SavedState | undefined;
  setState(state: SavedState): void;
}

interface SavedState {
  fields: PanelFields;
  draft?: PanelFields;
}

declare function acquireVsCodeApi(): VsCodeApi;

const vscode = acquireVsCodeApi();
const strings = JSON.parse(document.getElementById('strings')!.textContent!) as PanelStrings;

const byId = <T extends HTMLElement | SVGElement>(id: string) => document.getElementById(id) as unknown as T;

const fieldIds = ['min', 'max', 'vmin', 'vmax', 'base'] as const;
const inputs = Object.fromEntries(fieldIds.map((id) => [id, byId<HTMLInputElement>(id)])) as Record<
  (typeof fieldIds)[number],
  HTMLInputElement
>;
const el = {
  mode: byId<HTMLElement>('mode'),
  modeLabelInsert: byId<HTMLElement>('mode-label-insert'),
  modeLabelEdit: byId<HTMLElement>('mode-label-edit'),
  modeLabelIdle: byId<HTMLElement>('mode-label-idle'),
  modeHintIdle: byId<HTMLElement>('mode-hint-idle'),
  modeHintInsert: byId<HTMLElement>('mode-hint-insert'),
  modeHintEdit: byId<HTMLElement>('mode-hint-edit'),
  error: byId<HTMLElement>('error'),
  output: byId<HTMLElement>('output'),
  insert: byId<HTMLButtonElement>('insert'),
  insertLabel: byId<HTMLElement>('insert-label'),
  copy: byId<HTMLButtonElement>('copy'),
  copyLabel: byId<HTMLElement>('copy-label'),
  reset: byId<HTMLButtonElement>('reset'),
  graph: byId<HTMLElement>('graph'),
  svg: byId<SVGSVGElement>('graph-svg'),
  area: byId<SVGPolygonElement>('graph-area'),
  band: byId<SVGRectElement>('graph-band'),
  axis: byId<SVGLineElement>('graph-axis'),
  tip: byId<HTMLElement>('graph-tip'),
  tipOver: byId<HTMLElement>('graph-tip-over'),
  line: byId<SVGPolylineElement>('graph-line'),
  guideMin: byId<SVGLineElement>('graph-vmin-line'),
  guideMax: byId<SVGLineElement>('graph-vmax-line'),
  knobMin: byId<HTMLElement>('h-min'),
  knobMax: byId<HTMLElement>('h-max'),
  barMin: byId<HTMLElement>('h-vmin'),
  barMax: byId<HTMLElement>('h-vmax'),
  stepper: byId<HTMLElement>('stepper'),
  capValues: byId<HTMLElement>('cap-values'),
  capViewport: byId<HTMLElement>('cap-viewport'),
  probe: byId<HTMLElement>('graph-probe'),
  probeLine: byId<SVGLineElement>('graph-probe-line'),
  probeDot: byId<HTMLElement>('graph-probe-dot'),
  probeSize: byId<HTMLElement>('graph-probe-size'),
  probeWidth: byId<HTMLElement>('graph-probe-width'),
  probeWidthName: byId<HTMLElement>('graph-probe-width-name'),
  fieldsWidthName: byId<HTMLElement>('fields-width-name'),
};
/** The four numbers of the curve, each with its handle on the graph. */
type CurveKey = 'min' | 'max' | 'vmin' | 'vmax';
const curveKeys: readonly CurveKey[] = ['min', 'max', 'vmin', 'vmax'];
const handles: Record<CurveKey, HTMLElement> = {
  min: el.knobMin,
  max: el.knobMax,
  vmin: el.barMin,
  vmax: el.barMax,
};
const fieldBox = (key: CurveKey) => inputs[key].closest('.field') as HTMLElement;
/** Makes a field's input as wide as its digits, so the unit sits right after the number. */
function fitWidth(input: HTMLInputElement): void {
  input.style.width = `${Math.min(Math.max(input.value.length, 1), 12) + 0.5}ch`;
}
/** Why a handle shows its value: the pointer is over it, it or its number has the focus, or it is dragged. */
const active: { hover?: CurveKey; focus?: CurveKey; drag?: CurveKey } = {};
const insertShortcut = navigator.platform.startsWith('Mac') ? '⌘Enter' : 'Ctrl+Enter';
const unitButtons = [byId<HTMLButtonElement>('unit-vw'), byId<HTMLButtonElement>('unit-vi'), byId<HTMLButtonElement>('unit-cqi')];

const saved = vscode.getState();
let fields: PanelFields | undefined = saved?.draft ?? saved?.fields;
// State saved before the unit field existed takes the configured unit once the extension sends it.
let savedWithoutUnit = fields !== undefined && !fields.unit;
if (fields && savedWithoutUnit) {
  fields = { ...fields, unit: 'vw' };
}
let context: { hasEditor: boolean; wrapWithCalc: boolean; file?: string; line?: number } = {
  hasEditor: false,
  wrapWithCalc: false,
};
let editing:
  | { file: string; line: number; current: string; wrapWithCalc: boolean; saved?: PanelFields }
  | undefined;
let sent: PanelFields | undefined;
let draft: PanelFields | undefined;
let defaults: PanelFields | undefined;
let copiedTimer: ReturnType<typeof setTimeout> | undefined;

/** Space kept free above the curve for the value tip, and below it for the axis and the width handles. */
const PLOT_TOP = 22;
const PLOT_BOTTOM = 22;
/** Room between the curve's ends and the plot's edges: under the low end, enough to clear the width grips. */
const CURVE_TOP = 6;
const CURVE_BOTTOM = 30;
/** The height a width handle reacts over: its grip (24px, ending 10px under the axis) and a little above it. */
const BAR_HEIGHT = 34;
/** The narrowest and widest viewport the graph shows. While a handle is dragged, they change only when it leaves the graph. */
let domainMin = 0;
let domainMax = 0;
/** The size range the graph shows while a handle is dragged (and settles after it), so the curve does not rescale under the pointer. */
let heldSizes: Range | undefined;
let lastValid: ClampSpec | undefined;
/** Where the pointer is over the graph (in graph px), when it is not on a handle. */
let probeX: number | undefined;


function format(template: string, ...args: string[]): string {
  return template.replace(/\{(\d+)\}/g, (_, index: string) => args[Number(index)] ?? '');
}

/** Shows a place as `file:line`, with the wording in the user's language for screen readers. */
function renderLocation(target: HTMLElement, file: string | undefined, line: number | undefined): void {
  const [visible, spoken] = Array.from(target.children);
  const known = file !== undefined && line !== undefined;
  visible.textContent = known ? `${file}:${line}` : '';
  spoken.textContent = known ? format(strings.editHint, file, String(line)) : '';
}

function px(value: number): string {
  return `${roundedText(value, 2)}px`;
}

function currentInput(f: PanelFields): ClampSpec {
  // px values are whole numbers: anything with decimals (typed, or saved by an earlier version) is rounded.
  const number = (text: string) => (text.trim() === '' ? NaN : Math.round(Number(text)));
  return {
    fromSize: number(f.min),
    toSize: number(f.max),
    fromWidth: number(f.vmin),
    toWidth: number(f.vmax),
    rootFontSize: number(f.base),
  };
}

/**
 * Both axes follow the real proportions, centered on the plot: the gap between the two widths is their share of
 * 1.5 times the larger width (kept between 20% and 70% of the graph), and the rise is the size change's share of
 * 0.75 times the larger size, or of 8px for small sizes, so that a 1px step stays small.
 */
const WIDTH_SCALE = 1.5;
const MIN_WIDTH_SHARE = 0.2;
const MAX_WIDTH_SHARE = 0.7;
const SIZE_SCALE = 0.75;
const MIN_SIZE_SPAN = 8;

function fitDomain(fromWidth: number, toWidth: number): void {
  if (!Number.isFinite(fromWidth) || !Number.isFinite(toWidth) || toWidth <= fromWidth) {
    return;
  }
  const share = Math.min(Math.max((toWidth - fromWidth) / (toWidth * WIDTH_SCALE), MIN_WIDTH_SHARE), MAX_WIDTH_SHARE);
  const span = (toWidth - fromWidth) / share;
  const mid = (fromWidth + toWidth) / 2;
  domainMin = mid - span / 2;
  domainMax = mid + span / 2;
}

function sizeRange(input: ClampSpec): Range {
  const lo = Math.min(input.fromSize, input.toSize);
  const hi = Math.max(input.fromSize, input.toSize);
  const span = Math.max(hi * SIZE_SCALE, hi - lo, MIN_SIZE_SPAN);
  const mid = (lo + hi) / 2;
  return [mid - span / 2, mid + span / 2];
}

interface Geometry {
  width: number;
  height: number;
  X: (width: number) => number;
  Y: (size: number) => number;
  widthAt: (x: number) => number;
}

/** The rows of the graph the curve's sizes are spread over, in graph px. */
function plotArea(height: number): { bottom: number; plot: number } {
  const bottom = height - PLOT_BOTTOM - CURVE_BOTTOM;
  return { bottom, plot: bottom - PLOT_TOP - CURVE_TOP };
}

function geometry(input: ClampSpec): Geometry {
  const width = el.graph.clientWidth;
  const height = el.graph.clientHeight;
  const sizes = heldSizes ?? sizeRange(input);
  const { bottom, plot } = plotArea(height);
  const span = domainMax - domainMin;
  return {
    width,
    height,
    X: (w) => ((w - domainMin) / span) * width,
    Y: (size) => bottom - ((size - sizes[0]) / (sizes[1] - sizes[0])) * plot,
    widthAt: (x) => domainMin + (x / width) * span,
  };
}

function setFields(next: PanelFields, save = true): void {
  fields = next;
  if (save) {
    vscode.setState({ fields, draft });
  }
  render();
}

function replaceFields(next: PanelFields): void {
  fitDomain(Number(next.vmin), Number(next.vmax));
  setFields(next);
  for (const id of fieldIds) {
    if (inputs[id].value !== next[id]) {
      inputs[id].value = next[id];
      if (document.activeElement === inputs[id]) {
        inputs[id].select();
      }
    }
  }
}

function sameFields(a: PanelFields, b: PanelFields): boolean {
  return fieldIds.every((id) => Number(a[id]) === Number(b[id])) && a.unit === b.unit;
}

/** The clamp() the fields stand for: Update keeps a calc() that is already there, so this is what it would write. */
function outputFor(input: ClampSpec, f: PanelFields): string {
  const wrapWithCalc = context.wrapWithCalc || Boolean(editing?.wrapWithCalc);
  return buildClamp(input, { wrapWithCalc, unit: f.unit });
}

/**
 * Case and spacing around brackets and commas do not change what a clamp() means.
 * Spaces around + and - do (calc(1rem+1vw) is invalid), so those are only collapsed.
 */
function normalized(text: string): string {
  return text
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\s*([(),])\s*/g, '$1')
    .toLowerCase();
}

/** In edit mode, whether Update would write what the editor already holds. */
function unchanged(f: PanelFields): boolean {
  if (!editing) {
    return false;
  }
  const input = currentInput(f);
  return !validateInput(input) && normalized(outputFor(input, f)) === normalized(editing.current);
}

function render(): void {
  if (!fields) {
    return;
  }
  const f = fields;

  for (const id of fieldIds) {
    // A number being typed in is left alone, except while its handle is dragged.
    if ((document.activeElement !== inputs[id] || active.drag === id) && inputs[id].value !== f[id]) {
      inputs[id].value = f[id];
    }
  }
  for (const id of fieldIds) {
    fitWidth(inputs[id]);
  }
  for (const button of unitButtons) {
    const selected = button.dataset.unit === f.unit;
    button.setAttribute('aria-checked', String(selected));
    button.tabIndex = selected ? 0 : -1;
  }
  const name = widthName(isContainerUnit(f.unit));
  for (const label of [el.capViewport, el.probeWidthName, el.fieldsWidthName]) {
    if (label.textContent !== name) {
      label.textContent = name;
    }
  }

  const input = currentInput(f);
  const error = validateInput(input);

  el.error.hidden = !error;
  el.error.textContent = error ? strings.errors[error] : '';
  el.mode.dataset.mode = editing ? 'edit' : context.hasEditor ? 'insert' : 'idle';
  // Only the active mode's texts take space, so the box is as tall as what it shows.
  el.modeLabelInsert.textContent = strings.insertMode;
  el.modeLabelEdit.textContent = strings.editMode;
  el.modeLabelIdle.textContent = strings.idleMode;
  el.modeHintIdle.textContent = strings.idleHint;
  renderLocation(el.modeHintInsert, context.file, context.line);
  renderLocation(el.modeHintEdit, editing?.file, editing?.line);
  el.insert.dataset.action = editing ? 'update' : 'insert';
  const insertLabel = editing ? strings.update : strings.insert;
  el.insertLabel.textContent = insertLabel;
  el.insert.title = `${insertLabel} (${insertShortcut})`;
  el.insert.disabled = Boolean(error) || (!editing && !context.hasEditor) || unchanged(f);
  el.copy.disabled = Boolean(error);
  const resetTo = editing ? editing.saved : defaults;
  const resetLabel = editing ? strings.revertChanges : strings.resetDefaults;
  el.reset.hidden = !editing && !defaults;
  el.reset.disabled = !resetTo || sameFields(f, resetTo);
  el.reset.title = resetLabel;
  el.reset.setAttribute('aria-label', resetLabel);

  if (!error) {
    lastValid = input;
    // A drag sets the scale itself; it is refitted once the pointer is released.
    if (!heldSizes) {
      fitDomain(input.fromWidth, input.toWidth);
    }
    el.output.textContent = outputFor(input, f);
  } else {
    el.output.textContent = '—';
  }
  // While a field holds something unusable, the graph keeps the last good curve.
  el.graph.classList.toggle('is-empty', !lastValid);
  if (lastValid) {
    renderGraph(lastValid);
  }
  placeStepper();
}

function place(node: HTMLElement, x: number, y?: number): void {
  node.style.left = `${x}px`;
  if (y !== undefined) {
    node.style.top = `${y}px`;
  }
}

function clampX(x: number, width: number, margin: number): number {
  return Math.min(Math.max(x, margin), width - margin);
}

function renderGraph(input: ClampSpec): void {
  const g = geometry(input);
  if (g.width === 0) {
    return;
  }
  const { X, Y } = g;
  const { fromSize: a, toSize: b, fromWidth, toWidth } = input;
  const floor = g.height - PLOT_BOTTOM;
  el.svg.setAttribute('viewBox', `0 0 ${g.width} ${g.height}`);

  const curve = [
    [domainMin, a],
    [fromWidth, a],
    [toWidth, b],
    [domainMax, b],
  ]
    .map(([w, size]) => `${X(w).toFixed(2)},${Y(size).toFixed(2)}`)
    .join(' ');
  el.line.setAttribute('points', curve);
  el.area.setAttribute('points', `${curve} ${X(domainMax).toFixed(2)},${floor} 0,${floor}`);

  for (const [line, w] of [
    [el.guideMin, fromWidth],
    [el.guideMax, toWidth],
  ] as const) {
    line.setAttribute('x1', X(w).toFixed(2));
    line.setAttribute('x2', X(w).toFixed(2));
    line.setAttribute('y1', '0');
    line.setAttribute('y2', String(floor));
  }
  el.band.setAttribute('x', X(fromWidth).toFixed(2));
  el.band.setAttribute('width', Math.max(X(toWidth) - X(fromWidth), 0).toFixed(2));
  el.band.setAttribute('y', '0');
  el.band.setAttribute('height', String(floor));
  el.axis.setAttribute('x1', '0');
  el.axis.setAttribute('x2', String(g.width));
  el.axis.setAttribute('y1', String(floor));
  el.axis.setAttribute('y2', String(floor));

  place(el.knobMin, X(fromWidth), Y(a));
  place(el.knobMax, X(toWidth), Y(b));
  // A width handle reacts only around its grip, across the axis at the bottom; above it, the pointer reads the curve.
  for (const bar of [el.barMin, el.barMax]) {
    bar.style.top = `${floor + 10 - BAR_HEIGHT}px`;
  }
  place(el.barMin, X(fromWidth));
  place(el.barMax, X(toWidth));
  el.capViewport.style.top = `${floor}px`;
  el.capViewport.classList.remove('is-below');

  el.graph.setAttribute('aria-label', format(strings.graphLabel, px(a), px(fromWidth), px(b), px(toWidth)));

  placeTips(g, input);
  placeProbe(g, input);
  placeCaptions(floor);
}

/** A caption steps aside when a handle, the tip or the values under the pointer would cover it. */
function placeCaptions(floor: number): void {
  const rects = (...nodes: HTMLElement[]) => nodes.filter((node) => !node.hidden).map((node) => node.getBoundingClientRect());
  el.capValues.classList.toggle('is-hidden', covers(el.capValues, rects(el.knobMin, el.knobMax, el.tip, el.tipOver, el.probe)));
  // The width name sits on the axis; a grip in the way sends it under the line (below the grips' reach), and only the tip or the pointer's values hide it.
  const grips = [gripRect(el.barMin), gripRect(el.barMax)];
  if (covers(el.capViewport, grips)) {
    el.capViewport.classList.add('is-below');
    el.capViewport.style.top = `${floor + 11}px`;
  }
  el.capViewport.classList.toggle('is-hidden', covers(el.capViewport, rects(el.tip, el.tipOver, el.probe)));
}

/** The size the clamp() gives at a viewport width. */
function sizeAtWidth(input: ClampSpec, w: number): number {
  const { fromSize: a, toSize: b, fromWidth, toWidth } = input;
  if (w <= fromWidth) {
    return a;
  }
  if (w >= toWidth) {
    return b;
  }
  return a + ((b - a) * (w - fromWidth)) / (toWidth - fromWidth);
}

/** At the pointer's width: a line down to the axis, a dot on the curve, and the size and width beside the dot. */
function placeProbe(g: Geometry, input: ClampSpec): void {
  const shown =
    probeX !== undefined && active.drag === undefined && lastValid !== undefined && g.widthAt(probeX) >= 0;
  el.probe.hidden = !shown;
  el.probeDot.hidden = !shown;
  el.probeLine.setAttribute('visibility', shown ? 'visible' : 'hidden');
  if (!shown) {
    return;
  }
  const x = Math.min(Math.max(probeX!, 0), g.width);
  const w = Math.round(g.widthAt(x));
  const size = sizeAtWidth(input, w);
  const y = g.Y(size);
  const floor = g.height - PLOT_BOTTOM;
  el.probeLine.setAttribute('x1', x.toFixed(2));
  el.probeLine.setAttribute('x2', x.toFixed(2));
  el.probeLine.setAttribute('y1', '0');
  el.probeLine.setAttribute('y2', String(floor));
  place(el.probeDot, x, y);
  // The size is fractional between the two widths, so it keeps one decimal; the width is a whole number.
  el.probeSize.textContent = size.toFixed(1);
  el.probeWidth.textContent = String(w);
  const boxWidth = el.probe.offsetWidth;
  const boxHeight = el.probe.offsetHeight;
  // Beside the dot, on the side with more room, and just above it.
  const left = x > g.width * 0.55 ? x - 10 - boxWidth : x + 10;
  const top = y - boxHeight + 4;
  place(
    el.probe,
    Math.min(Math.max(left, 2), g.width - 2 - boxWidth),
    Math.min(Math.max(top, 2), floor - boxHeight),
  );
}

function setProbe(x: number | undefined): void {
  if (x === probeX) {
    return;
  }
  probeX = x;
  if (lastValid) {
    const g = geometry(lastValid);
    placeProbe(g, lastValid);
    placeCaptions(g.height - PLOT_BOTTOM);
  }
}

// Over the graph, the values at the pointer's width show; on a handle, the handle's own value shows instead, and on the reset button nothing does.
el.graph.addEventListener('pointermove', (event) => {
  const onControl = (event.target as HTMLElement).closest('.knob, .bar, .reset') !== null;
  if (event.pointerType === 'touch' || onControl || active.drag !== undefined) {
    setProbe(undefined);
    return;
  }
  setProbe(event.clientX - el.graph.getBoundingClientRect().left);
});
el.graph.addEventListener('pointerleave', () => setProbe(undefined));

function covers(caption: HTMLElement, others: DOMRect[]): boolean {
  const box = caption.getBoundingClientRect();
  return others.some((r) => box.left < r.right && box.right > r.left && box.top < r.bottom && box.bottom > r.top);
}

/** The visible part of a width handle: its grip, across the axis at the bottom. */
function gripRect(bar: HTMLElement): DOMRect {
  const r = bar.getBoundingClientRect();
  return new DOMRect(r.left + r.width / 2 - 6, r.bottom - 22, 12, 22);
}

/**
 * Shows the value of the active handle just above it, inside the graph. While one is selected, the value of another
 * handle under the pointer shows as well, in front.
 */
function placeTips(g: Geometry, input: ClampSpec): void {
  const key = active.drag ?? active.focus ?? active.hover;
  const over = active.drag === undefined && active.hover !== key ? active.hover : undefined;
  for (const k of curveKeys) {
    const shown = k === key || k === over;
    handles[k].classList.toggle('is-linked', shown && active.drag === undefined);
    handles[k].classList.toggle('is-over', k === over);
    fieldBox(k).classList.toggle('is-linked', shown && document.activeElement !== inputs[k]);
  }
  placeTip(el.tip, key, g, input);
  placeTip(el.tipOver, over, g, input);
}

function placeTip(tip: HTMLElement, key: CurveKey | undefined, g: Geometry, input: ClampSpec): void {
  tip.hidden = !key;
  if (!key) {
    return;
  }
  const values: Record<CurveKey, [number, number, number]> = {
    min: [input.fromWidth, input.fromSize, input.fromSize],
    max: [input.toWidth, input.toSize, input.toSize],
    vmin: [input.fromWidth, NaN, input.fromWidth],
    vmax: [input.toWidth, NaN, input.toWidth],
  };
  const [w, size, shown] = values[key];
  tip.textContent = px(shown);
  const half = tip.offsetWidth / 2;
  const height = tip.offsetHeight;
  const anchor = Number.isNaN(size) ? g.height - PLOT_BOTTOM - 10 : g.Y(size) - 9;
  // Above the handle when there is room, otherwise below it.
  const top = anchor - 6 - height >= 2 ? anchor - 6 - height : anchor + 24;
  place(tip, clampX(g.X(w), g.width, half + 4), top);
}

function update(key: keyof PanelFields, value: string): void {
  if (fields) {
    setFields({ ...fields, [key]: value });
  }
}

/** px values are whole numbers. */
const num = (value: number) => String(Math.round(value));

/** How far the pointer travels before a press on a handle becomes a drag; a plain click leaves the value as it is. */
const DRAG_THRESHOLD = 3;

/** Where each handle's value sits on the graph, in graph px. */
function anchorOf(key: CurveKey, g: Geometry, input: ClampSpec): { x: number; y: number } {
  switch (key) {
    case 'min':
      return { x: g.X(input.fromWidth), y: g.Y(input.fromSize) };
    case 'max':
      return { x: g.X(input.toWidth), y: g.Y(input.toSize) };
    case 'vmin':
      return { x: g.X(input.fromWidth), y: 0 };
    case 'vmax':
      return { x: g.X(input.toWidth), y: 0 };
  }
}

/** How far past the graph's edge the pointer goes for the value to double (or halve), in px: up and down, and sideways. */
const SIZE_DOUBLING = 30;
const WIDTH_DOUBLING = 90;
/** Where a handle stops at the graph's edges, in px from them, so that it stays in sight and grabbable. */
const EDGE_MARGIN = 14;
/** A size handle stops this far above the axis, clear of the width grips. */
const FLOOR_MARGIN = 22;
/** How far a drag raises a number. One that was typed higher keeps its own value as the limit. */
const MAX_SIZE = 999;
const MAX_WIDTH = 9999;
const WIDTH_STEP = 10;

/** What a handle's number may be during a drag: the widths stay in order, 10px apart. */
function dragLimits(key: CurveKey, start: ClampSpec): Range {
  switch (key) {
    case 'min':
      return [1, Math.max(MAX_SIZE, start.fromSize)];
    case 'max':
      return [1, Math.max(MAX_SIZE, start.toSize)];
    case 'vmin':
      return [0, Math.max(start.toWidth - 10, 0)];
    case 'vmax':
      return [start.fromWidth + 10, Math.max(MAX_WIDTH, start.toWidth, start.fromWidth + 10)];
  }
}

/**
 * Turns a handle's position (in graph px, also outside the graph) into its number, and fits the graph's scale to it.
 * `base` is the scale of the handle's axis when the drag started, `limits` what the number may be.
 */
function dragTo(key: CurveKey, x: number, y: number, base: Range, limits: Range): void {
  const width = el.graph.clientWidth;
  const height = el.graph.clientHeight;
  if (key === 'min' || key === 'max') {
    const { bottom, plot } = plotArea(height);
    const edgeY = Math.min(Math.max(y, EDGE_MARGIN), height - PLOT_BOTTOM - FLOOR_MARGIN);
    const { value, scale } = dragOnScale(base, (bottom - edgeY) / plot, edgeY - y, SIZE_DOUBLING, limits);
    heldSizes = scale;
    update(key, String(value));
    return;
  }
  const edgeX = clampX(x, width, EDGE_MARGIN);
  const { value, scale } = dragOnScale(base, edgeX / width, x - edgeX, WIDTH_DOUBLING, limits, WIDTH_STEP);
  [domainMin, domainMax] = scale;
  update(key, String(value));
}

const SETTLE_MS = 220;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
/** The running animation frame while the scale glides to its place after a drag. */
let settling: number | undefined;

function endSettling(): void {
  if (settling !== undefined) {
    cancelAnimationFrame(settling);
    settling = undefined;
  }
  heldSizes = undefined;
  render();
}

/** After a drag, the scale glides to where it fits the new numbers, so the eye can follow the handle there. */
function settle(input: ClampSpec): void {
  const from = [...(heldSizes ?? sizeRange(input)), domainMin, domainMax];
  fitDomain(input.fromWidth, input.toWidth);
  const to = [...sizeRange(input), domainMin, domainMax];
  const start = performance.now();
  const step = () => {
    const t = Math.min((performance.now() - start) / SETTLE_MS, 1);
    if (t === 1 || reducedMotion.matches) {
      endSettling();
      return;
    }
    const eased = 1 - (1 - t) ** 3;
    const [low, high, left, right] = from.map((value, index) => value + (to[index] - value) * eased);
    heldSizes = [low, high];
    domainMin = left;
    domainMax = right;
    render();
    settling = requestAnimationFrame(step);
  };
  step();
}

/**
 * Pointer drag on a handle.
 * The handle keeps the spot where it was grabbed under the pointer, so only the pointer's travel changes the value.
 */
function dragHandle(key: CurveKey): void {
  const handle = handles[key];
  handle.addEventListener('pointerdown', (event) => {
    if (!fields || event.button !== 0) {
      return;
    }
    event.preventDefault();
    if (settling !== undefined) {
      endSettling();
    }
    // Taking hold of a handle is taking hold of its number: the number gets the focus.
    inputs[key].focus();
    handle.setPointerCapture(event.pointerId);
    handle.classList.add('is-dragging');
    active.drag = key;
    const start = lastValid ?? currentInput(fields);
    heldSizes = sizeRange(start);
    const base: Range = key === 'min' || key === 'max' ? heldSizes : [domainMin, domainMax];
    const limits = dragLimits(key, start);
    const rect0 = el.graph.getBoundingClientRect();
    const anchor = anchorOf(key, geometry(start), start);
    const grab = { x: event.clientX - rect0.left - anchor.x, y: event.clientY - rect0.top - anchor.y };
    const origin = { x: event.clientX, y: event.clientY };
    let moved = false;
    const onMove = (e: PointerEvent) => {
      if (!moved) {
        if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) < DRAG_THRESHOLD) {
          return;
        }
        moved = true;
      }
      const rect = el.graph.getBoundingClientRect();
      dragTo(key, e.clientX - rect.left - grab.x, e.clientY - rect.top - grab.y, base, limits);
    };
    const onEnd = () => {
      handle.classList.remove('is-dragging');
      active.drag = undefined;
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onEnd);
      handle.removeEventListener('pointercancel', onEnd);
      settle(lastValid ?? start);
      inputs[key].select();
    };
    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onEnd);
    handle.addEventListener('pointercancel', onEnd);
  });
}

curveKeys.forEach(dragHandle);

// A handle shows its value on the graph while the pointer is over it, and while it or its number has the focus.
for (const key of curveKeys) {
  handles[key].addEventListener('pointerenter', () => {
    active.hover = key;
    render();
  });
  handles[key].addEventListener('pointerleave', () => {
    if (active.hover === key) {
      active.hover = undefined;
      render();
    }
  });
  inputs[key].addEventListener('focus', () => {
    active.focus = key;
    render();
  });
  inputs[key].addEventListener('blur', () => {
    if (active.focus === key) {
      active.focus = undefined;
      render();
    }
  });
  // A handle and its number are one stop: a handle that gets the focus hands it to the number.
  handles[key].addEventListener('focus', () => {
    inputs[key].focus();
    inputs[key].select();
  });
}

// Keyboard: Up/Down step the focused number by 1px, Shift by 10px (the browser's own step is 1 whatever the modifier).
for (const id of fieldIds) {
  inputs[id].addEventListener('keydown', (event) => {
    if (!fields || !event.shiftKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) {
      return;
    }
    event.preventDefault();
    const current = Number(inputs[id].value);
    const value = num(Math.max((Number.isFinite(current) ? current : 0) + (event.key === 'ArrowUp' ? 10 : -10), 0));
    inputs[id].value = value;
    inputs[id].select();
    update(id, value);
  });
}

// Plain click/arrow = 1px for every field; Shift = 10px.
// The stepper: arrows at the right edge of the number being edited or pointed at, just left of its unit. It overlays padding that is always there.
let focused: HTMLInputElement | undefined;
let hovered: HTMLInputElement | undefined;
const STEPS: Record<(typeof fieldIds)[number], [number, number]> = {
  min: [1, 10],
  max: [1, 10],
  base: [1, 10],
  vmin: [1, 10],
  vmax: [1, 10],
};

function steppedInput(): HTMLInputElement | undefined {
  return hovered ?? focused;
}

function setHovered(input: HTMLInputElement | undefined): void {
  hovered?.closest('.field')?.classList.remove('is-hovered');
  hovered = input;
  hovered?.closest('.field')?.classList.add('is-hovered');
  placeStepper();
}

function placeStepper(): void {
  const stepped = steppedInput();
  if (!stepped) {
    el.stepper.hidden = true;
    return;
  }
  // The arrows sit at the right edge of the number, beside the unit cell, over the padding kept for them.
  const field = stepped.closest('.field') ?? stepped;
  const rect = field.getBoundingClientRect();
  const unit = field.querySelector('.field__unit');
  el.stepper.hidden = false;
  el.stepper.style.left = `${(unit ?? field).getBoundingClientRect()[unit ? 'left' : 'right'] - 17}px`;
  el.stepper.style.top = `${rect.top + 1}px`;
  el.stepper.style.height = `${rect.height - 2}px`;
}

document.addEventListener('focusin', (event) => {
  const target = event.target;
  focused = target instanceof HTMLInputElement && target.classList.contains('num') ? target : undefined;
  placeStepper();
});
document.addEventListener('focusout', (event) => {
  if (event.target === focused) {
    focused = undefined;
    placeStepper();
  }
});
// The pointer may cross from a field onto the arrows over it, and back, without leaving the number.
for (const id of fieldIds) {
  const input = inputs[id];
  const field = input.closest<HTMLElement>('.field') ?? input;
  field.addEventListener('pointerenter', () => {
    setHovered(input);
  });
  field.addEventListener('pointerleave', (event) => {
    if (hovered === input && !el.stepper.contains(event.relatedTarget as Node | null)) {
      setHovered(undefined);
    }
  });
}
el.stepper.addEventListener('pointerleave', (event) => {
  const field = hovered?.closest('.field');
  if (hovered && !field?.contains(event.relatedTarget as Node | null)) {
    setHovered(undefined);
  }
});
// Pressing an arrow must not take the focus away from the number; the click then puts it on the number stepped.
el.stepper.addEventListener('mousedown', (event) => event.preventDefault());
el.stepper.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest('button');
  const stepped = steppedInput();
  if (!button || !stepped || !fields) {
    return;
  }
  const id = stepped.id as (typeof fieldIds)[number];
  const [step, fine] = STEPS[id];
  const current = Number(stepped.value);
  const next = (Number.isFinite(current) ? current : 0) + Number(button.dataset.step) * (event.shiftKey ? fine : step);
  const value = num(Math.max(next, 0));
  // render() leaves the focused number alone (so typing is not disturbed), so the arrows write the new value into it themselves.
  // Otherwise the box keeps showing the old number and the next press starts from it again.
  stepped.focus();
  stepped.value = value;
  stepped.select();
  update(id, value);
});
window.addEventListener('resize', render);
document.addEventListener('scroll', placeStepper, true);
new ResizeObserver(() => render()).observe(el.graph);

for (const id of fieldIds) {
  inputs[id].addEventListener('input', () => update(id, inputs[id].value));
  // A number with decimals becomes a whole number once the field is left.
  inputs[id].addEventListener('change', () => {
    const value = inputs[id].value.trim();
    if (value !== '' && Number.isFinite(Number(value)) && !Number.isInteger(Number(value))) {
      update(id, num(Number(value)));
    }
  });
}
const UNIT_STEPS: Record<string, number> = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
unitButtons.forEach((button, index) => {
  button.addEventListener('click', () => update('unit', button.dataset.unit as FluidUnit));
  button.addEventListener('keydown', (event) => {
    const step = UNIT_STEPS[event.key];
    if (!step || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) {
      return;
    }
    event.preventDefault();
    const next = unitButtons[(index + step + unitButtons.length) % unitButtons.length];
    update('unit', next.dataset.unit as FluidUnit);
    next.focus();
  });
});

el.insert.addEventListener('click', () => {
  if (fields) {
    sent = editing ? fields : undefined;
    vscode.postMessage({ type: editing ? 'update' : 'insert', input: currentInput(fields), unit: fields.unit });
  }
});
el.reset.addEventListener('click', () => {
  const resetTo = editing ? editing.saved : defaults;
  if (resetTo) {
    replaceFields(resetTo);
  }
});
el.copy.addEventListener('click', () => {
  if (fields) {
    vscode.postMessage({
      type: 'copy',
      input: currentInput(fields),
      unit: fields.unit,
      wrapWithCalc: Boolean(editing?.wrapWithCalc),
    });
  }
});

document.addEventListener('keydown', (event) => {
  if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey) {
    return;
  }
  const modified = event.ctrlKey || event.metaKey;
  if (event.key === 'Enter' && modified) {
    event.preventDefault();
    if (!event.repeat) {
      el.insert.click();
    }
  } else if (event.key === 'Escape' && !modified) {
    event.preventDefault();
    vscode.postMessage({ type: 'focusEditor' });
  }
});

window.addEventListener('message', (event: MessageEvent<ToPanel>) => {
  const message = event.data;
  switch (message.type) {
    case 'init':
      defaults = message.defaults;
      if (!fields) {
        setFields(message.defaults);
      } else if (savedWithoutUnit) {
        savedWithoutUnit = false;
        setFields({ ...fields, unit: message.defaults.unit });
      } else {
        render();
      }
      break;
    case 'context':
      context = {
        hasEditor: message.hasEditor,
        wrapWithCalc: message.wrapWithCalc,
        file: message.file,
        line: message.line,
      };
      render();
      break;
    case 'load':
      if (!editing) {
        draft = fields;
      }
      editing = {
        file: message.file,
        line: message.line,
        current: message.current,
        wrapWithCalc: message.wrapWithCalc,
        saved: message.current ? message.fields : undefined,
      };
      replaceFields(message.fields);
      break;
    case 'targetLost':
      if (editing) {
        editing.current = '';
        editing.saved = undefined;
        render();
      }
      break;
    case 'updated':
      if (editing) {
        editing.current = message.current;
        editing.saved = sent;
        render();
      }
      break;
    case 'editEnded': {
      editing = undefined;
      const restored = draft;
      draft = undefined;
      if (restored) {
        replaceFields(restored);
      } else {
        render();
      }
      break;
    }
    case 'focusField':
      if (document.hasFocus()) {
        inputs.min.focus();
        inputs.min.select();
      }
      break;
    case 'copied':
      el.copyLabel.textContent = strings.copied;
      el.copy.title = strings.copied;
      el.copy.classList.add('is-done');
      clearTimeout(copiedTimer);
      copiedTimer = setTimeout(() => {
        el.copyLabel.textContent = strings.copy;
        el.copy.title = strings.copy;
        el.copy.classList.remove('is-done');
      }, 1500);
      break;
  }
});

render();
vscode.postMessage({ type: 'ready' });

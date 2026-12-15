import { roundedText } from './clamp';
import { displayViewports } from './viewportDisplay';

export interface ClampSummary {
  size: string;
  width: string;
  container: boolean;
}

export const SIZE_ICON = 'text-size';
export const VIEWPORT_ICON = 'device-desktop';
export const CONTAINER_ICON = 'layout';
// CodeLens lays its label out with flexbox, which drops ordinary spaces next to icons.
const NBSP = '\u00a0';

export function isContainerUnit(unit: string): boolean {
  return unit.startsWith('cq');
}

export function widthName(container: boolean): string {
  return container ? 'CONTAINER' : 'VIEWPORT';
}

export function rangeText(from: string, to: string): string {
  return `${from} – ${to}`;
}

export function clampSummary(
  input: { fromSize: number; toSize: number; fromWidth: number; toWidth: number },
  unit: string,
  rootFontSize: number,
  configuredWidths: readonly number[],
): ClampSummary {
  const [fromWidth, toWidth] = displayViewports(input.fromWidth, input.toWidth, configuredWidths);
  return {
    size: rangeText(String(Math.round(input.fromSize)), `${Math.round(input.toSize)}px`),
    width: rangeText(roundedText(fromWidth, 2), `${roundedText(toWidth, 2)}px`),
    container: isContainerUnit(unit),
  };
}

export function widthIcon(summary: ClampSummary): string {
  return summary.container ? CONTAINER_ICON : VIEWPORT_ICON;
}

export function codeLensTitle(summary: ClampSummary): string {
  return `$(${SIZE_ICON})${NBSP}${summary.size}${NBSP.repeat(3)}$(${widthIcon(summary)})${NBSP}${summary.width}`;
}

export function codeLensTooltip(summary: ClampSummary): string {
  return `SIZE ${summary.size} | ${widthName(summary.container)} ${summary.width}`;
}

export function usesRem(clampText: string): boolean {
  return /\drem/i.test(clampText);
}

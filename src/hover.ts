import * as vscode from 'vscode';
import { roundedText, pxToRem } from './clamp';
import { readConfig } from './config';
import { displayViewports } from './viewportDisplay';
import { clampAt } from './documentClamps';
import { EDIT_COMMAND, editArgs, editCommandUri } from './editArgs';

/** Secondary text, in the colour the theme uses for descriptions. */
const muted = (text: string) => `<span style="color:var(--vscode-descriptionForeground);">${text}</span>`;

export class ClampHoverProvider implements vscode.HoverProvider {
  provideHover(document: vscode.TextDocument, position: vscode.Position): vscode.Hover | undefined {
    const { rootFontSize, fromWidth: configuredMin, toWidth: configuredMax } = readConfig(document.uri);
    const clamp = clampAt(document, position, rootFontSize);
    if (!clamp) {
      return undefined;
    }

    const { fromSize, toSize } = clamp.parsed.input;
    // The widths are worked out from rounded numbers, so they are shown rounded too.
    const configured = [configuredMin, configuredMax];
    const [fromWidth, toWidth] = displayViewports(
      clamp.parsed.input.fromWidth,
      clamp.parsed.input.toWidth,
      configured,
    );
    const px = (value: number) => `${roundedText(value, 2)}px`;
    const strong = (text: string) => `<b>${text}</b>`;
    const gap = (count: number) => '&nbsp;'.repeat(count);
    const row = (...cells: string[]) => `<tr>${cells.map((text) => `<td>${text}</td>`).join('')}</tr>`;
    // Min sits left of the arrow and max right of it, so no MIN/MAX heading is needed.
    const span = (from: string, to: string) => [strong(from) + gap(2), muted('→') + gap(2), strong(to)];
    const label = (text: string) => text + gap(4);
    // Sizes are whole pixels like the panel's. Each rem sits on a second line in its px cell,
    // so it stays close to its px while the WIDTH row keeps the normal row spacing. Cells
    // align to the middle, so the label and arrow get an empty second line to stay level
    // with the px values.
    const secondLine = (first: string, second = gap(1)) => `${first}<br>${second}`;
    const [fromCell, arrow, toCell] = span(`${Math.round(fromSize)}px`, `${Math.round(toSize)}px`);
    const table = [
      row(
        secondLine(label(vscode.l10n.t('SIZE'))),
        secondLine(fromCell, muted(pxToRem(fromSize, rootFontSize))),
        secondLine(arrow),
        secondLine(toCell, muted(pxToRem(toSize, rootFontSize))),
      ),
      row(label(vscode.l10n.t('WIDTH')), ...span(px(fromWidth), px(toWidth))),
    ].join('');

    const markdown = new vscode.MarkdownString('', true);
    markdown.supportHtml = true;
    markdown.isTrusted = { enabledCommands: [EDIT_COMMAND] };
    markdown.appendMarkdown(`<table>${table}</table>\n`);
    // clamp() does not record the base it was made with, so say which one the px values assume.
    markdown.appendMarkdown(
      `\n---\n\n${muted(vscode.l10n.t('1rem = {0}', px(rootFontSize)))} · ` +
        `[$(edit) ${vscode.l10n.t('Edit clamp()')}](${editCommandUri(editArgs(document, clamp))})`,
    );

    return new vscode.Hover(markdown, clamp.range);
  }
}

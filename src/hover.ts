import * as vscode from 'vscode';
import { roundedText } from './clamp';
import { clampSummary, SIZE_ICON, usesRem, widthIcon } from './clampSummary';
import { readConfig } from './config';
import { clampAt } from './documentClamps';
import { EDIT_COMMAND, editArgs, editCommandUri } from './editArgs';

/** Secondary text, in the colour the theme uses for descriptions. */
const muted = (text: string) => `<span style="color:var(--vscode-descriptionForeground);">${text}</span>`;

export class ClampHoverProvider implements vscode.HoverProvider {
  provideHover(document: vscode.TextDocument, position: vscode.Position): vscode.Hover | undefined {
    const { rootFontSize, fromWidth: configuredMin, toWidth: configuredMax, display } = readConfig(document.uri);
    if (display !== 'hover') {
      return undefined;
    }
    const clamp = clampAt(document, position, rootFontSize);
    if (!clamp) {
      return undefined;
    }

    // The widths are worked out from rounded numbers, so they are shown rounded too.
    const summary = clampSummary(clamp.parsed.input, clamp.parsed.unit, rootFontSize, [configuredMin, configuredMax]);
    const gap = (count: number) => '&nbsp;'.repeat(count);
    const row = (...cells: string[]) => `<tr>${cells.map((text) => `<td>${text}</td>`).join('')}</tr>`;
    // $(icon) is not replaced inside raw HTML, so the codicon is written as the span it renders to.
    const label = (icon: string) => `<span class="codicon codicon-${icon}"></span>` + gap(3);
    const table = [row(label(SIZE_ICON), summary.size), row(label(widthIcon(summary)), summary.width)].join('');

    const markdown = new vscode.MarkdownString('', true);
    markdown.supportHtml = true;
    markdown.isTrusted = { enabledCommands: [EDIT_COMMAND] };
    markdown.appendMarkdown(`<table>${table}</table>\n`);
    // clamp() does not record the base it was made with, so say which one the px values assume.
    if (usesRem(clamp.text)) {
      markdown.appendMarkdown(`\n${muted(vscode.l10n.t('Based on 1rem = {0}', `${roundedText(rootFontSize, 2)}px`))}\n`);
    }
    markdown.appendMarkdown(
      `\n---\n\n[$(edit) ${vscode.l10n.t('Edit clamp()')}](${editCommandUri(editArgs(document, clamp))})`,
    );

    return new vscode.Hover(markdown, clamp.range);
  }
}

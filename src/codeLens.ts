import * as vscode from 'vscode';
import { roundedText } from './clamp';
import { clampSummary, codeLensTitle, codeLensTooltip, usesRem } from './clampSummary';
import { readConfig } from './config';
import { documentClamps } from './documentClamps';
import { EDIT_COMMAND, editArgs } from './editArgs';

export class ClampCodeLensProvider implements vscode.CodeLensProvider, vscode.Disposable {
  private readonly changed = new vscode.EventEmitter<void>();
  readonly onDidChangeCodeLenses = this.changed.event;
  private readonly listener = vscode.workspace.onDidChangeConfiguration((event) => {
    if (event.affectsConfiguration('cssClampGenerator')) {
      this.changed.fire();
    }
  });

  provideCodeLenses(document: vscode.TextDocument): vscode.CodeLens[] {
    const { rootFontSize, fromWidth, toWidth, display } = readConfig(document.uri);
    if (display !== 'codeLens') {
      return [];
    }
    return documentClamps(document, rootFontSize).map((clamp) => {
      const summary = clampSummary(clamp.parsed.input, clamp.parsed.unit, rootFontSize, [fromWidth, toWidth]);
      const values = [
        codeLensTooltip(summary),
        ...(usesRem(clamp.text) ? [vscode.l10n.t('Based on 1rem = {0}', `${roundedText(rootFontSize, 2)}px`)] : []),
      ];
      const tooltip = ['CSS Clamp Generator', '', ...values, '', vscode.l10n.t('Edit clamp()')];
      return new vscode.CodeLens(clamp.range, {
        title: codeLensTitle(summary),
        tooltip: tooltip.join('\n'),
        command: EDIT_COMMAND,
        arguments: [editArgs(document, clamp)],
      });
    });
  }

  dispose() {
    this.listener.dispose();
    this.changed.dispose();
  }
}

import * as vscode from 'vscode';
import { clampSummary, codeLensTitle, codeLensTooltip } from './clampSummary';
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
    const { rootFontSize, fromWidth, toWidth, showCodeLens } = readConfig(document.uri);
    if (!showCodeLens) {
      return [];
    }
    return documentClamps(document, rootFontSize).map((clamp) => {
      const summary = clampSummary(clamp.parsed.input, clamp.parsed.unit, rootFontSize, [fromWidth, toWidth]);
      return new vscode.CodeLens(clamp.range, {
        title: codeLensTitle(summary),
        tooltip: `CSS Clamp Generator\n${codeLensTooltip(summary)}\n${vscode.l10n.t('Edit clamp()')}`,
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

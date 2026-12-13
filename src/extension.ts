import * as vscode from 'vscode';
import { readConfig } from './config';
import { clampAt } from './documentClamps';
import { EDIT_COMMAND, EditArgs, editArgs } from './editArgs';
import { ClampHoverProvider } from './hover';
import { ClampPanelProvider } from './panel/ClampPanelProvider';

const ALL_DOCUMENTS: vscode.DocumentSelector = [{ scheme: 'file' }, { scheme: 'untitled' }];

export function activate(context: vscode.ExtensionContext) {
  const panel = new ClampPanelProvider(context.extensionUri);
  context.subscriptions.push(
    panel,
    vscode.window.registerWebviewViewProvider(ClampPanelProvider.viewId, panel),
    vscode.commands.registerCommand('cssClampGenerator.openGenerator', () => panel.open()),
    vscode.commands.registerCommand(EDIT_COMMAND, async (args?: EditArgs) => {
      const target = args ?? clampAtCursor();
      if (!target) {
        void vscode.window.showInformationMessage(
          vscode.l10n.t('Place the cursor on a clamp(min, intercept + slope vw, max) value.'),
        );
        return;
      }
      await panel.startEdit(target);
    }),
    vscode.languages.registerHoverProvider(ALL_DOCUMENTS, new ClampHoverProvider()),
  );
}

function clampAtCursor(): EditArgs | undefined {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    return undefined;
  }
  const clamp = clampAt(editor.document, editor.selection.active, readConfig(editor.document.uri).rootFontSize);
  return clamp ? editArgs(editor.document, clamp) : undefined;
}

export function deactivate() {}

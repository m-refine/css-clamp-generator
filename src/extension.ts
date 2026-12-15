import * as vscode from 'vscode';
import { readConfig } from './config';
import { clampAt } from './documentClamps';
import { EDIT_COMMAND, EditArgs, editArgs } from './editArgs';
import { ClampCodeLensProvider } from './codeLens';
import { ClampHoverProvider } from './hover';
import { ClampPanelProvider } from './panel/ClampPanelProvider';

const ALL_DOCUMENTS: vscode.DocumentSelector = [{ scheme: 'file' }, { scheme: 'untitled' }];

export function activate(context: vscode.ExtensionContext) {
  const panel = new ClampPanelProvider(context.extensionUri);
  const codeLens = new ClampCodeLensProvider();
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
    vscode.commands.registerCommand('cssClampGenerator.toggleCodeLens', () => {
      const config = vscode.workspace.getConfiguration('cssClampGenerator');
      // A workspace value wins over the user one, so it is the one to flip.
      const target =
        config.inspect<boolean>('showCodeLens')?.workspaceValue === undefined
          ? vscode.ConfigurationTarget.Global
          : vscode.ConfigurationTarget.Workspace;
      return config.update('showCodeLens', !config.get<boolean>('showCodeLens', true), target);
    }),
    vscode.languages.registerHoverProvider(ALL_DOCUMENTS, new ClampHoverProvider()),
    codeLens,
    vscode.languages.registerCodeLensProvider(ALL_DOCUMENTS, codeLens),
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

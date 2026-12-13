import * as vscode from 'vscode';
import type { EditTarget } from './editTarget';

/** Marks the clamp() being edited in the editor with a faint green background, so it is clear which one the panel changes. */
export class EditHighlight implements vscode.Disposable {
  private readonly decoration = vscode.window.createTextEditorDecorationType({
    // Green, the same as the edit mode in the panel, so it is not mistaken for the grey or blue highlights VS Code puts on the same word or selection.
    dark: { backgroundColor: 'rgba(76, 200, 120, 0.2)' },
    light: { backgroundColor: 'rgba(40, 150, 80, 0.18)' },
    borderRadius: '2px',
  });
  private marked: vscode.TextEditor[] = [];

  /** Marks the target in every visible editor of its document, or clears the mark when there is none to show. */
  show(target?: EditTarget): void {
    const editors = target && !target.lost
      ? vscode.window.visibleTextEditors.filter((editor) => editor.document.uri.toString() === target.uri.toString())
      : [];
    for (const editor of this.marked) {
      if (!editors.includes(editor)) {
        editor.setDecorations(this.decoration, []);
      }
    }
    for (const editor of editors) {
      const { document } = editor;
      editor.setDecorations(this.decoration, [
        new vscode.Range(document.positionAt(target!.offset), document.positionAt(target!.offset + target!.text.length)),
      ]);
    }
    this.marked = editors;
  }

  dispose(): void {
    this.decoration.dispose();
  }
}

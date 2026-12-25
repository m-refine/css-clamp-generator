import * as vscode from 'vscode';
import { ClampSpec, FluidUnit, buildClamp, shouldWrapWithCalc, validateInput } from '../clamp';
import { readConfig } from '../config';
import { clampAt } from '../documentClamps';
import { EditArgs, editArgs } from '../editArgs';
import { inputErrorMessages } from '../messages';
import { parseClamp } from '../parseClamp';
import { readShorthand, shorthandAt, shorthandInSelection } from '../shorthand';
import { EditHighlight } from './editHighlight';
import { EditTarget, followChanges } from './editTarget';
import { panelHtml } from './html';
import { FromPanel, PanelFields, ToPanel } from './messages';

/** The panel works in whole px, so a clamp() written with decimals opens rounded. */
function wholePx(input: ClampSpec): ClampSpec {
  const fromWidth = Math.round(input.fromWidth);
  let toWidth = Math.round(input.toWidth);
  // Two viewports less than 1px apart would round to the same width: keep the interval.
  if (input.fromWidth < input.toWidth && toWidth <= fromWidth) {
    toWidth = fromWidth + 1;
  }
  return {
    fromSize: Math.round(input.fromSize),
    toSize: Math.round(input.toSize),
    fromWidth,
    toWidth,
    rootFontSize: Math.round(input.rootFontSize),
  };
}

interface Conversion {
  range: vscode.Range;
  input: ClampSpec;
  text: string;
}

export class ClampPanelProvider implements vscode.WebviewViewProvider, vscode.Disposable {
  static readonly viewId = 'cssClampGenerator.panel';

  private view?: vscode.WebviewView;
  private ready = false;
  private pendingLoad?: ToPanel;
  /** Open asked for the keyboard: the first number takes the focus once the panel is ready. */
  private pendingFocus = false;
  private lastEditor?: vscode.TextEditor;
  /** The clamp() being edited, while the panel shows Update instead of Insert. */
  private editTarget?: EditTarget;
  private readonly highlight = new EditHighlight();
  private updating = false;
  private readonly disposables: vscode.Disposable[] = [];

  constructor(private readonly extensionUri: vscode.Uri) {
    this.lastEditor = vscode.window.activeTextEditor;
    this.disposables.push(
      vscode.window.onDidChangeActiveTextEditor((editor) => {
        // Focusing the panel leaves no active editor: keep the last one as the target.
        if (editor) {
          this.lastEditor = editor;
        }
        this.postContext();
        if (editor) {
          void this.followCursor(editor);
        }
      }),
      vscode.window.onDidChangeVisibleTextEditors(() => {
        this.postContext();
        this.highlight.show(this.editTarget);
      }),
      vscode.workspace.onDidChangeConfiguration((event) => {
        if (event.affectsConfiguration('cssClampGenerator')) {
          if (this.ready) {
            this.postDefaults();
          }
          this.postContext();
        }
      }),
      vscode.window.onDidChangeTextEditorSelection((event) => {
        if (event.textEditor === vscode.window.activeTextEditor) {
          this.postContext();
          void this.followCursor(event.textEditor);
        }
      }),
      vscode.workspace.onDidChangeTextDocument((event) => {
        const target = this.editTarget;
        if (target && event.document.uri.toString() === target.uri.toString()) {
          if (this.pendingLoad) {
            // The queued load no longer matches the document: the ready handshake reads the cursor again.
            this.pendingLoad = undefined;
            this.editTarget = undefined;
            this.highlight.show();
            return;
          }
          const wasLost = target.lost;
          followChanges(target, event.contentChanges);
          this.highlight.show(target);
          // Update's own edit touches the clamp() too, and then sends 'updated' instead.
          if (!wasLost && target.lost && !this.updating) {
            this.post({ type: 'targetLost' });
          }
        }
      }),
    );
  }

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    view.webview.options = {
      enableScripts: true,
      localResourceRoots: [
        vscode.Uri.joinPath(this.extensionUri, 'media'),
        vscode.Uri.joinPath(this.extensionUri, 'dist'),
      ],
    };
    view.webview.html = panelHtml(view.webview, this.extensionUri);
    view.webview.onDidReceiveMessage((message: FromPanel) => this.receive(message), null, this.disposables);
    // A hidden view loses its page: messages wait until the page says it is ready again.
    view.onDidChangeVisibility(
      () => {
        if (!view.visible) {
          this.ready = false;
        }
      },
      null,
      this.disposables,
    );
    view.onDidDispose(
      () => {
        this.view = undefined;
        this.ready = false;
        // A load queued for this view would put the next one in edit mode with nothing to update.
        this.editTarget = undefined;
        this.highlight.show();
        this.pendingLoad = undefined;
      },
      null,
      this.disposables,
    );
  }

  dispose(): void {
    this.disposables.forEach((disposable) => disposable.dispose());
    this.highlight.dispose();
  }

  /** The editor a value goes into: the last text editor that is still visible. */
  private targetEditor(): vscode.TextEditor | undefined {
    const active = vscode.window.activeTextEditor;
    if (active) {
      return active;
    }
    const visible = vscode.window.visibleTextEditors;
    const last = this.lastEditor;
    if (!last) {
      return undefined;
    }
    // The same file can be open in two groups: prefer the very editor that was last used.
    return visible.includes(last) ? last : visible.find((editor) => editor.document === last.document);
  }

  private post(message: ToPanel): void {
    void this.view?.webview.postMessage(message);
  }

  private postContext(): void {
    const editor = this.targetEditor();
    const config = readConfig(editor?.document.uri);
    this.post({
      type: 'context',
      hasEditor: editor !== undefined,
      wrapWithCalc: shouldWrapWithCalc(config.calcMode, editor?.document.languageId ?? ''),
      file: editor && editor.document.uri.path.split('/').pop(),
      // With several cursors, the primary one is shown.
      line: editor && editor.selection.active.line + 1,
    });
  }

  private postDefaults(): void {
    const config = readConfig(this.targetEditor()?.document.uri);
    const defaults: PanelFields = {
      min: String(config.fromSize),
      max: String(config.toSize),
      vmin: String(config.fromWidth),
      vmax: String(config.toWidth),
      base: String(config.rootFontSize),
      unit: config.unit,
    };
    this.post({ type: 'init', defaults });
  }

  private async receive(message: FromPanel): Promise<void> {
    switch (message.type) {
      case 'ready': {
        this.ready = true;
        this.postDefaults();
        this.postContext();
        if (this.pendingLoad) {
          this.post(this.pendingLoad);
          this.pendingLoad = undefined;
        } else {
          // The page came back without the value it was editing (or never had it): load it again from the cursor.
          if (this.editTarget) {
            this.editTarget = undefined;
            this.highlight.show();
          }
          const editor = this.targetEditor();
          if (editor) {
            await this.followCursor(editor);
          }
        }
        if (this.pendingFocus) {
          this.pendingFocus = false;
          this.post({ type: 'focusField' });
        }
        break;
      }
      case 'update':
        await this.update(message.input, message.unit);
        break;
      case 'insert':
        await this.insert(message.input, message.unit);
        break;
      case 'copy':
        await this.copy(message.input, message.unit, message.wrapWithCalc);
        break;
      case 'focusEditor':
        await this.focusEditor();
        break;
    }
  }

  async run(): Promise<void> {
    await (readConfig().shortcutKey === 'convertOnly' ? this.convertOnly() : this.open());
  }

  /**
   * Opens the panel for the keyboard: numbers like `16, 24` at the cursor become a clamp() first,
   * then edit mode on the clamp() at the cursor, insert mode elsewhere, with the first number
   * ready for typing.
   */
  async open(): Promise<void> {
    // Focusing the panel leaves no active editor: read the cursor first.
    const editor = vscode.window.activeTextEditor;
    const conversions = editor ? this.findConversions(editor) : [];
    if (editor && conversions.length > 0) {
      const converted = await this.convert(editor, conversions);
      if (!converted) {
        return;
      }
      await this.startEdit(converted.args, { focus: true, input: converted.input });
    } else {
      await vscode.commands.executeCommand(`${ClampPanelProvider.viewId}.focus`);
      if (editor) {
        // The value goes in before the focus, so nothing typed into the number is replaced by it.
        await this.followCursor(editor);
      }
    }
    if (this.ready) {
      this.post({ type: 'focusField' });
    } else {
      // Asked only now: the ready handshake sends the queued value first, then the focus.
      this.pendingFocus = true;
    }
  }

  /** Turns the numbers at the cursors into clamp() values and leaves the focus in the editor. */
  async convertOnly(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    const conversions = editor ? this.findConversions(editor) : [];
    if (!editor || conversions.length === 0) {
      void vscode.window.showInformationMessage(
        vscode.l10n.t('Place the cursor on numbers like 16, 24 to turn them into a clamp().'),
      );
      return;
    }
    await this.convert(editor, conversions);
    await this.followCursor(editor);
  }

  /** The shorthand at each cursor or selection, in document order. */
  private findConversions({ document, selections }: vscode.TextEditor): Conversion[] {
    const config = readConfig(document.uri);
    const wrapWithCalc = shouldWrapWithCalc(config.calcMode, document.languageId);
    const found: Conversion[] = [];
    for (const selection of [...selections].sort((a, b) => a.start.compareTo(b.start))) {
      const { line, character } = selection.active;
      const match = selection.isEmpty
        ? shorthandAt(document.lineAt(line).text, character)
        : shorthandInSelection(document.getText(selection));
      if (!match) {
        continue;
      }
      const base = document.offsetAt(selection.isEmpty ? new vscode.Position(line, 0) : selection.start);
      const range = new vscode.Range(document.positionAt(base + match.start), document.positionAt(base + match.end));
      const last = found[found.length - 1];
      if (last && range.start.isBefore(last.range.end)) {
        continue;
      }
      const input = readShorthand(match.text, config);
      found.push({ range, input, text: buildClamp(input, { wrapWithCalc, unit: config.unit }) });
    }
    return found;
  }

  /** Writes the clamp() values, and returns the one to edit when there is a single cursor. */
  private async convert(
    editor: vscode.TextEditor,
    conversions: Conversion[],
  ): Promise<{ args: EditArgs; input: ClampSpec } | undefined> {
    const { document } = editor;
    const single = editor.selections.length === 1;
    const error = conversions.map(({ input }) => validateInput(input)).find((found) => found !== undefined);
    if (error) {
      void vscode.window.showWarningMessage(inputErrorMessages()[error]);
    }
    const valid = conversions.filter(({ input }) => !validateInput(input));
    if (valid.length === 0) {
      return undefined;
    }

    this.updating = true;
    try {
      const applied = await editor.edit((builder) => {
        for (const { range, text } of valid) {
          builder.replace(range, text);
        }
      });
      if (!applied) {
        void vscode.window.showErrorMessage(vscode.l10n.t('Could not update the clamp() value.'));
        return undefined;
      }
      if (!single) {
        return undefined;
      }
      const [{ range, input, text }] = valid;
      const end = range.start.translate(0, text.length);
      editor.selection = new vscode.Selection(end, end);
      const clamp = clampAt(document, end, input.rootFontSize);
      return clamp && { args: editArgs(document, clamp), input };
    } finally {
      this.updating = false;
    }
  }

  /** Edits the clamp() the cursor is in, and stops when the cursor leaves it (also for one chosen by hand). */
  private async followCursor(editor: vscode.TextEditor): Promise<void> {
    if (!this.view || this.updating) {
      return;
    }
    // With several cursors, the primary one decides.
    const { document, selection } = editor;
    const clamp = clampAt(document, selection.active, readConfig(document.uri).rootFontSize);
    if (!clamp) {
      if (this.editTarget) {
        this.endEdit();
      }
      return;
    }
    const offset = document.offsetAt(clamp.range.start);
    const target = this.editTarget;
    if (target && !target.lost && target.uri.toString() === document.uri.toString() && target.offset === offset) {
      return;
    }
    await this.startEdit(editArgs(document, clamp), { focus: false });
  }

  /** Loads a clamp() from a document into the panel; Update then writes it back. */
  async startEdit(
    args: EditArgs,
    options: { focus: boolean; input?: ClampSpec } = { focus: true },
  ): Promise<void> {
    const uri = vscode.Uri.parse(args.uri);
    const config = readConfig(uri);
    const document = await vscode.workspace.openTextDocument(uri);
    const rootFontSize = options.input?.rootFontSize ?? config.rootFontSize;
    const parsed = parseClamp(args.text, rootFontSize);
    if (!parsed) {
      void vscode.window.showInformationMessage(vscode.l10n.t('This clamp() value cannot be read.'));
      return;
    }

    const range = new vscode.Range(...args.start, ...args.end);
    this.editTarget = {
      uri,
      offset: document.offsetAt(range.start),
      text: args.text,
      lost: document.getText(range) !== args.text,
      wrapWithCalc: parsed.wrapWithCalc,
      rootFontSize,
    };
    const input = wholePx(options.input ?? parsed.input);
    const load: ToPanel = {
      type: 'load',
      file: uri.path.split('/').pop() ?? uri.path,
      line: args.start[0] + 1,
      // Already changed in the document: nothing to compare with, so Update stays available.
      current: this.editTarget.lost ? '' : args.text,
      wrapWithCalc: parsed.wrapWithCalc,
      fields: {
        min: String(input.fromSize),
        max: String(input.toSize),
        vmin: String(input.fromWidth),
        vmax: String(input.toWidth),
        base: String(input.rootFontSize),
        unit: parsed.unit,
      },
    };

    this.highlight.show(this.editTarget);
    if (this.view && this.ready) {
      this.post(load);
    } else {
      this.pendingLoad = load;
    }
    if (options.focus) {
      await vscode.commands.executeCommand(`${ClampPanelProvider.viewId}.focus`);
    }
  }

  private endEdit(): void {
    this.editTarget = undefined;
    // A load queued while the view was hidden is for the value just left.
    this.pendingLoad = undefined;
    this.highlight.show();
    this.post({ type: 'editEnded' });
  }

  private async update(input: ClampSpec, unit: FluidUnit): Promise<void> {
    const target = this.editTarget;
    if (!target || validateInput(input)) {
      return;
    }
    const document = await vscode.workspace.openTextDocument(target.uri);
    const range = new vscode.Range(
      document.positionAt(target.offset),
      document.positionAt(target.offset + target.text.length),
    );
    // Only the clamp() that was loaded is replaced: never another one with the same text.
    if (target.lost || document.getText(range) !== target.text) {
      void vscode.window.showWarningMessage(
        vscode.l10n.t('The clamp() value was changed or removed, so it was not updated.'),
      );
      this.endEdit();
      return;
    }

    const config = readConfig(document.uri);
    const wrapWithCalc = target.wrapWithCalc || shouldWrapWithCalc(config.calcMode, document.languageId);
    const edit = new vscode.WorkspaceEdit();
    const text = buildClamp(input, { wrapWithCalc, unit });
    edit.replace(document.uri, range, text);
    this.updating = true;
    try {
      if (!(await vscode.workspace.applyEdit(edit))) {
        // Read-only and similar documents refuse the edit: stay in edit mode so it can be retried.
        void vscode.window.showErrorMessage(vscode.l10n.t('Could not update the clamp() value.'));
        return;
      }
    } finally {
      this.updating = false;
    }
    // Stay in edit mode on the new value, so the next change updates it again.
    target.text = text;
    target.lost = false;
    // Another clamp() may have been loaded while the edit was being applied: its panel state is not ours to touch.
    if (this.editTarget === target) {
      this.post({ type: 'updated', current: text });
      this.highlight.show(target);
      const last = this.targetEditor();
      const editor =
        last?.document === document
          ? last
          : vscode.window.visibleTextEditors.find((candidate) => candidate.document === document);
      const end = document.positionAt(target.offset + text.length);
      await vscode.window.showTextDocument(document, {
        viewColumn: editor?.viewColumn,
        selection: new vscode.Range(end, end),
      });
    }
  }

  private valueFor(
    input: ClampSpec,
    unit: FluidUnit,
    document?: vscode.TextDocument,
    forceCalc = false,
  ): string | undefined {
    if (validateInput(input)) {
      return undefined;
    }
    const config = readConfig(document?.uri);
    const wrapWithCalc = forceCalc || shouldWrapWithCalc(config.calcMode, document?.languageId ?? '');
    return buildClamp(input, { wrapWithCalc, unit });
  }

  private async insert(input: ClampSpec, unit: FluidUnit): Promise<void> {
    const editor = this.targetEditor();
    if (!editor) {
      void vscode.window.showWarningMessage(vscode.l10n.t('Open a file to insert the value.'));
      return;
    }
    const value = this.valueFor(input, unit, editor.document);
    if (!value) {
      return;
    }
    const { document } = editor;
    const ranges = editor.selections
      .map((selection) => ({ start: document.offsetAt(selection.start), end: document.offsetAt(selection.end) }))
      .sort((a, b) => a.start - b.start);
    const applied = await editor.edit((builder) => {
      for (const selection of editor.selections) {
        builder.replace(selection, value);
      }
    });
    if (!applied) {
      return;
    }
    let shift = 0;
    const ends = ranges.map(({ start, end }) => {
      const offset = start + shift + value.length;
      shift += value.length - (end - start);
      return document.positionAt(offset);
    });
    const shown = await vscode.window.showTextDocument(document, editor.viewColumn);
    shown.selections = ends.map((position) => new vscode.Selection(position, position));
    shown.revealRange(new vscode.Range(ends[0], ends[0]));
  }

  private async focusEditor(): Promise<void> {
    const editor = this.targetEditor();
    if (editor?.viewColumn === undefined) {
      await vscode.commands.executeCommand('workbench.action.focusActiveEditorGroup');
      return;
    }
    await vscode.window.showTextDocument(editor.document, editor.viewColumn);
  }

  private async copy(input: ClampSpec, unit: FluidUnit, wrapWithCalc = false): Promise<void> {
    const value = this.valueFor(input, unit, this.targetEditor()?.document, wrapWithCalc);
    if (!value) {
      return;
    }
    await vscode.env.clipboard.writeText(value);
    this.post({ type: 'copied' });
  }
}

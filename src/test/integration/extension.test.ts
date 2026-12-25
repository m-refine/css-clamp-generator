import * as assert from 'assert';
import * as path from 'path';
import * as vscode from 'vscode';
import { ClampPanelProvider } from '../../panel/ClampPanelProvider';
import { EditTarget, followChanges } from '../../panel/editTarget';

const EXTENSION_ROOT = path.resolve(__dirname, '../../..');

async function activate(): Promise<void> {
  const extension = vscode.extensions.all.find(
    (candidate) => path.resolve(candidate.extensionPath) === EXTENSION_ROOT,
  );
  assert.ok(extension, 'extension under test not found');
  await extension.activate();
}

async function openEditor(content: string, language = 'css'): Promise<vscode.TextEditor> {
  const document = await vscode.workspace.openTextDocument({ content, language });
  return vscode.window.showTextDocument(document);
}

function setDisplay(display: string | undefined): Thenable<void> {
  return vscode.workspace
    .getConfiguration('cssClampGenerator')
    .update('display', display, vscode.ConfigurationTarget.Global);
}

function hoverText(hovers: vscode.Hover[]): string {
  return hovers
    .flatMap((hover) => hover.contents)
    .map((content) => (typeof content === 'string' ? content : content.value))
    .join('\n');
}

suite('Extension', () => {
  suiteSetup(activate);

  teardown(() => vscode.commands.executeCommand('workbench.action.closeAllEditors'));

  suite('Hover', () => {
    suiteSetup(() => setDisplay('hover'));
    suiteTeardown(() => setDisplay(undefined));

    test('hovering clamp() shows the sizes per viewport', async () => {
      const editor = await openEditor('a { font-size: clamp(1rem, 0.75rem + 0.667vw, 1.25rem); }');
      const hovers = await vscode.commands.executeCommand<vscode.Hover[]>(
        'vscode.executeHoverProvider',
        editor.document.uri,
        new vscode.Position(0, 20),
      );
      const text = hoverText(hovers);
      assert.ok(text.includes('<td>600 – 1200px</td>'), text);
      assert.ok(text.includes('<td>16 – 20px</td>') && !text.includes('<b>') && !text.includes('1 – 1.25rem'), text);
      assert.ok(text.includes('command:cssClampGenerator.edit'), text);
      assert.ok(text.indexOf('Based on 1rem = 16px') < text.indexOf('---'), text);
      assert.ok(text.includes('codicon-text-size') && text.includes('codicon-device-desktop'), text);
    });

    test('the hover follows edits to the document', async () => {
      const editor = await openEditor('a { font-size: clamp(1rem, 0.75rem + 0.667vw, 1.25rem); }');
      const hover = async () =>
        hoverText(
          await vscode.commands.executeCommand<vscode.Hover[]>(
            'vscode.executeHoverProvider',
            editor.document.uri,
            new vscode.Position(0, 20),
          ),
        );
      assert.ok((await hover()).includes('<td>16 – 20px</td>'));
      await editor.edit((builder) =>
        builder.replace(new vscode.Range(0, 15, 0, 54), 'clamp(1.25rem, 0.75rem + 1.333vw, 1.75rem)'),
      );
      const text = await hover();
      assert.ok(text.includes('<td>20 – 28px</td>'), text);
    });

    test('hovering a clamp() split over lines by a formatter', async () => {
      // How Prettier writes a clamp() that does not fit on one line.
      const editor = await openEditor(
        ':root {\n  --font-size-section-heading-large: clamp(\n    1rem,\n    0.75rem + 0.667vw,\n    1.25rem\n  );\n}\n',
      );
      for (const position of [new vscode.Position(1, 40), new vscode.Position(3, 8), new vscode.Position(5, 2)]) {
        const hovers = await vscode.commands.executeCommand<vscode.Hover[]>(
          'vscode.executeHoverProvider',
          editor.document.uri,
          position,
        );
        const text = hoverText(hovers);
        assert.ok(text.includes('<td>16 – 20px</td>'), `line ${position.line}: ${text}`);
      }
    });

    test('hovering a cqi clamp() shows the container icon', async () => {
      const editor = await openEditor('a { font-size: clamp(1rem, 0.75rem + 0.667cqi, 1.25rem); }');
      const hovers = await vscode.commands.executeCommand<vscode.Hover[]>(
        'vscode.executeHoverProvider',
        editor.document.uri,
        new vscode.Position(0, 20),
      );
      assert.ok(hoverText(hovers).includes('codicon-layout'), hoverText(hovers));
    });

    test('hovering another clamp() shows nothing from this extension', async () => {
      const editor = await openEditor('a { font-size: clamp(1rem, 2vw, 3rem); }');
      const hovers = await vscode.commands.executeCommand<vscode.Hover[]>(
        'vscode.executeHoverProvider',
        editor.document.uri,
        new vscode.Position(0, 20),
      );
      assert.ok(!hoverText(hovers).includes('CSS Clamp Generator'));
    });

    test('the hover leaves out the 1rem note when the clamp() has no rem', async () => {
      const editor = await openEditor('a { font-size: clamp(16px, 12px + 0.667vw, 20px); }');
      const hovers = await vscode.commands.executeCommand<vscode.Hover[]>(
        'vscode.executeHoverProvider',
        editor.document.uri,
        new vscode.Position(0, 20),
      );
      const text = hoverText(hovers);
      assert.ok(text.includes('16 – 20px') && !text.includes('1rem'), text);
    });
  });

  test('the CodeLens leaves out the 1rem note when the clamp() has no rem', async () => {
    const editor = await openEditor('a { font-size: clamp(16px, 12px + 0.667vw, 20px); }');
    const lenses = await vscode.commands.executeCommand<vscode.CodeLens[]>(
      'vscode.executeCodeLensProvider',
      editor.document.uri,
    );
    const tooltip = lenses.find((lens) => lens.command?.command === 'cssClampGenerator.edit')?.command?.tooltip;
    assert.strictEqual(tooltip, 'CSS Clamp Generator\n\nSIZE 16 – 20px | VIEWPORT 600 – 1200px\n\nEdit clamp()');
  });

  test('each clamp() on a line gets a CodeLens that opens it for editing', async () => {
    const editor = await openEditor(
      'a { margin: clamp(1rem, 0.75rem + 0.667vw, 1.25rem) clamp(1rem, 0.75rem + 0.667cqi, 1.25rem); }',
    );
    const lenses = await vscode.commands.executeCommand<vscode.CodeLens[]>(
      'vscode.executeCodeLensProvider',
      editor.document.uri,
    );
    const ours = lenses.filter((lens) => lens.command?.command === 'cssClampGenerator.edit');
    assert.deepStrictEqual(
      ours.map((lens) => lens.command?.title),
      ['$(text-size)\u00a016 – 20px\u00a0\u00a0\u00a0$(device-desktop)\u00a0600 – 1200px', '$(text-size)\u00a016 – 20px\u00a0\u00a0\u00a0$(layout)\u00a0600 – 1200px'],
    );
    assert.strictEqual(
      ours[0].command?.tooltip,
      'CSS Clamp Generator\n\nSIZE 16 – 20px | VIEWPORT 600 – 1200px\nBased on 1rem = 16px\n\nEdit clamp()',
    );
  });

  test('the display setting shows the CodeLens, the hover or neither', async () => {
    const editor = await openEditor('a { font-size: clamp(1rem, 0.75rem + 0.667vw, 1.25rem); }');
    const shown = async () => {
      const hovers = await vscode.commands.executeCommand<vscode.Hover[]>(
        'vscode.executeHoverProvider',
        editor.document.uri,
        new vscode.Position(0, 20),
      );
      const lenses = await vscode.commands.executeCommand<vscode.CodeLens[]>(
        'vscode.executeCodeLensProvider',
        editor.document.uri,
      );
      return { hover: hoverText(hovers).includes('16 – 20px'), codeLens: lenses.length > 0 };
    };
    assert.deepStrictEqual(await shown(), { hover: false, codeLens: true });
    try {
      await setDisplay('hover');
      assert.deepStrictEqual(await shown(), { hover: true, codeLens: false });
      await setDisplay('off');
      assert.deepStrictEqual(await shown(), { hover: false, codeLens: false });
    } finally {
      await setDisplay(undefined);
    }
  });

  suite('Shorthand', () => {
    const open = () => vscode.commands.executeCommand('cssClampGenerator.openGenerator');

    test('numbers at the cursor become a clamp() with the cursor at its end', async () => {
      const editor = await openEditor('a { font-size: 16, 24; }');
      editor.selection = new vscode.Selection(0, 17, 0, 17);
      await open();
      const value = 'clamp(1rem, 0.833rem + 0.833vw, 1.5rem)';
      assert.strictEqual(editor.document.getText(), `a { font-size: ${value}; }`);
      assert.strictEqual(editor.selection.active.character, 15 + value.length);
    });

    test('the fifth number sets the base size', async () => {
      const editor = await openEditor('a { font-size: 16, 20, 600, 1200, 10; }');
      editor.selection = new vscode.Selection(0, 17, 0, 17);
      await open();
      assert.strictEqual(editor.document.getText(), 'a { font-size: clamp(1.6rem, 1.2rem + 0.667vw, 2rem); }');
    });

    test('sizes that shrink stay in order, and equal sizes become rem', async () => {
      const editor = await openEditor('a { font-size: 20, 16, 600, 1200; margin: 16, 16; }');
      editor.selections = [new vscode.Selection(0, 17, 0, 17), new vscode.Selection(0, 43, 0, 43)];
      await open();
      assert.strictEqual(editor.document.getText(), 'a { font-size: clamp(1rem, 1.5rem - 0.667vw, 1.25rem); margin: 1rem; }');
    });

    test('Less files get calc()', async () => {
      const editor = await openEditor('a { font-size: 16, 20, 600, 1200; }', 'less');
      editor.selection = new vscode.Selection(0, 17, 0, 17);
      await open();
      assert.strictEqual(
        editor.document.getText(),
        'a { font-size: clamp(1rem, calc(0.75rem + 0.667vw), 1.25rem); }',
      );
    });

    test('several cursors and selections are converted at once', async () => {
      const editor = await openEditor('a { font-size: 16, 20, 600, 1200; }\nb { margin: 16, 20, 600, 1200 0; }\nc {}');
      editor.selections = [
        new vscode.Selection(1, 12, 1, 29),
        new vscode.Selection(0, 16, 0, 16),
        new vscode.Selection(0, 20, 0, 20),
        new vscode.Selection(2, 3, 2, 3),
      ];
      await open();
      const value = 'clamp(1rem, 0.75rem + 0.667vw, 1.25rem)';
      assert.strictEqual(editor.document.getText(), `a { font-size: ${value}; }\nb { margin: ${value} 0; }\nc {}`);
      assert.strictEqual(vscode.window.activeTextEditor, editor);
      await vscode.commands.executeCommand('undo');
      assert.ok(editor.document.getText().startsWith('a { font-size: 16, 20, 600, 1200; }\nb { margin: 16, 20'));
    });

    test('numbers that cannot make a clamp() and other values stay as they are', async () => {
      for (const content of ['a { font-size: 16, 24, 1440, 375; }', 'a { color: rgb(16, 24, 32); }', 'a { flex: 16 24; }']) {
        const editor = await openEditor(content);
        const character = content.indexOf('16');
        editor.selection = new vscode.Selection(0, character, 0, character);
        await open();
        assert.strictEqual(editor.document.getText(), content);
      }
    });
  });

  test('the command opens the panel or only converts, as shortcutKey says', async () => {
    const configuration = vscode.workspace.getConfiguration('cssClampGenerator');
    const panel = new ClampPanelProvider(vscode.Uri.file(EXTENSION_ROOT));
    const calls: string[] = [];
    panel.open = async () => void calls.push('open');
    panel.convertOnly = async () => void calls.push('convertOnly');
    try {
      await panel.run();
      await configuration.update('shortcutKey', 'convertOnly', vscode.ConfigurationTarget.Global);
      await panel.run();
      assert.deepStrictEqual(calls, ['open', 'convertOnly']);
    } finally {
      await configuration.update('shortcutKey', undefined, vscode.ConfigurationTarget.Global);
      panel.dispose();
    }
  });

  suite('Convert only', () => {
    const convert = () => vscode.commands.executeCommand('cssClampGenerator.convert');

    test('numbers become a clamp() and the focus stays in the editor', async () => {
      const editor = await openEditor('a { font-size: 16, 24; }');
      editor.selection = new vscode.Selection(0, 17, 0, 17);
      await convert();
      const value = 'clamp(1rem, 0.833rem + 0.833vw, 1.5rem)';
      assert.strictEqual(editor.document.getText(), `a { font-size: ${value}; }`);
      assert.strictEqual(editor.selection.active.character, 15 + value.length);
      assert.strictEqual(vscode.window.activeTextEditor, editor);
    });

    test('a clamp() and other values stay as they are', async () => {
      for (const content of ['a { font-size: clamp(1rem, 0.75rem + 0.667vw, 1.25rem); }', 'a { color: red; }']) {
        const editor = await openEditor(content);
        editor.selection = new vscode.Selection(0, 13, 0, 13);
        await convert();
        assert.strictEqual(editor.document.getText(), content);
        assert.strictEqual(vscode.window.activeTextEditor, editor);
      }
    });
  });

  test('the edit target follows a multi-cursor edit', async () => {
    const text = 'clamp(1rem, 0.5rem + 1vw, 2rem)';
    const editor = await openEditor(`a { font-size: ${text}; }\nb { font-size: ${text}; }\n`);
    const document = editor.document;
    const target: EditTarget = {
      uri: document.uri,
      offset: document.getText().lastIndexOf(text),
      text,
      lost: false,
      wrapWithCalc: false,
      rootFontSize: 16,
    };
    const listener = vscode.workspace.onDidChangeTextDocument((event) => followChanges(target, event.contentChanges));
    try {
      // Type at the start of both lines and at the end of the document in one edit.
      editor.selections = [
        new vscode.Selection(0, 0, 0, 0),
        new vscode.Selection(1, 0, 1, 0),
        new vscode.Selection(2, 0, 2, 0),
      ];
      await editor.edit((builder) => editor.selections.forEach((selection) => builder.insert(selection.start, '/**/')));
      assert.strictEqual(target.lost, false);
      assert.strictEqual(document.getText().slice(target.offset, target.offset + text.length), text);
      assert.strictEqual(document.positionAt(target.offset).line, 1);

      await editor.edit((builder) =>
        builder.replace(
          new vscode.Range(document.positionAt(target.offset + 6), document.positionAt(target.offset + 7)),
          '2',
        ),
      );
      assert.strictEqual(target.lost, true);
    } finally {
      listener.dispose();
    }
  });
});

import * as assert from 'assert';
import * as path from 'path';
import * as vscode from 'vscode';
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

function hoverText(hovers: vscode.Hover[]): string {
  return hovers
    .flatMap((hover) => hover.contents)
    .map((content) => (typeof content === 'string' ? content : content.value))
    .join('\n');
}

suite('Extension', () => {
  suiteSetup(activate);

  teardown(() => vscode.commands.executeCommand('workbench.action.closeAllEditors'));

  test('hovering clamp() shows the sizes per viewport', async () => {
    const editor = await openEditor('a { font-size: clamp(1rem, 0.75rem + 0.667vw, 1.25rem); }');
    const hovers = await vscode.commands.executeCommand<vscode.Hover[]>(
      'vscode.executeHoverProvider',
      editor.document.uri,
      new vscode.Position(0, 20),
    );
    const text = hoverText(hovers);
    assert.ok(text.includes('600px'), text);
    assert.ok(text.includes('<b>16px</b>') && text.includes('<b>20px</b>'), text);
    assert.ok(text.includes('command:cssClampGenerator.edit'), text);
    assert.ok(text.includes('1rem = 16px'), text);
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
    assert.ok((await hover()).includes('<b>20px</b>'));
    await editor.edit((builder) =>
      builder.replace(new vscode.Range(0, 15, 0, 54), 'clamp(1.25rem, 0.75rem + 1.333vw, 1.75rem)'),
    );
    const text = await hover();
    assert.ok(text.includes('<b>28px</b>') && !text.includes('<b>16px</b>'), text);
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
      assert.ok(text.includes('<b>16px</b>') && text.includes('<b>20px</b>'), `line ${position.line}: ${text}`);
    }
  });

  test('hovering a cqi clamp() labels the widths too', async () => {
    const editor = await openEditor('a { font-size: clamp(1rem, 0.75rem + 0.667cqi, 1.25rem); }');
    const hovers = await vscode.commands.executeCommand<vscode.Hover[]>(
      'vscode.executeHoverProvider',
      editor.document.uri,
      new vscode.Position(0, 20),
    );
    assert.ok(hoverText(hovers).includes('WIDTH'));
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

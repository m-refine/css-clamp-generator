import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';

const manifest = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../package.json'), 'utf8')) as {
  contributes: { configuration: { properties: Record<string, { default: unknown; minimum?: number }> } };
};
const settings = manifest.contributes.configuration.properties;

suite('Default values', () => {
  test('sizes default to 16-24px and viewports to 320-1280px', () => {
    assert.strictEqual(settings['cssClampGenerator.defaultMinSize'].default, 16);
    assert.strictEqual(settings['cssClampGenerator.defaultMaxSize'].default, 24);
    assert.strictEqual(settings['cssClampGenerator.defaultMinViewport'].default, 320);
    assert.strictEqual(settings['cssClampGenerator.defaultMaxViewport'].default, 1280);
  });

  test('the fallbacks in readConfig match the manifest defaults', () => {
    const source = fs.readFileSync(path.resolve(__dirname, '../../../src/config.ts'), 'utf8');
    for (const key of ['defaultMinSize', 'defaultMaxSize', 'defaultMinViewport', 'defaultMaxViewport']) {
      const fallback = new RegExp(`'${key}',\\s*(\\d+)`).exec(source)?.[1];
      assert.strictEqual(Number(fallback), settings[`cssClampGenerator.${key}`].default, key);
    }
  });
});

suite('Keyboard shortcut', () => {
  const keybindings = (
    JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../package.json'), 'utf8')) as {
      contributes: { keybindings: { command: string; key: string; mac: string; when: string }[] };
    }
  ).contributes.keybindings;

  test('Ctrl+Alt+C (⇧⌥C on Mac) runs the one command, whatever shortcutKey says', () => {
    const key = { key: 'ctrl+alt+c', mac: 'shift+alt+c' };
    assert.strictEqual(settings['cssClampGenerator.shortcutKey'].default, 'panel');
    assert.deepStrictEqual(keybindings, [
      {
        command: 'cssClampGenerator.openGenerator',
        ...key,
        when: 'editorTextFocus',
      },
    ]);
  });
});

suite('Command Palette', () => {
  const { commands, menus } = (
    JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../package.json'), 'utf8')) as {
      contributes: {
        commands: { command: string }[];
        menus: { commandPalette: { command: string; when: string }[] };
      };
    }
  ).contributes;

  test('only Create or Edit clamp() is listed', () => {
    const hidden = menus.commandPalette.filter(({ when }) => when === 'false').map(({ command }) => command);
    const listed = commands.map(({ command }) => command).filter((command) => !hidden.includes(command));
    assert.deepStrictEqual(listed, ['cssClampGenerator.openGenerator']);
  });
});

import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.resolve(__dirname, '../../..');
const readJson = (file: string) => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8')) as Record<string, unknown>;

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === 'test' ? [] : sourceFiles(full);
    }
    return full.endsWith('.ts') ? [full] : [];
  });
}

/** Strings passed to vscode.l10n.t() or the panel's t() helper. */
function usedStrings(): Set<string> {
  const used = new Set<string>();
  const pattern = /(?:l10n\.t|\bt)\(\s*'((?:[^'\\]|\\.)*)'/g;
  for (const file of sourceFiles(path.join(ROOT, 'src'))) {
    const text = fs.readFileSync(file, 'utf8');
    for (const match of text.matchAll(pattern)) {
      used.add(match[1].replace(/\\'/g, "'"));
    }
  }
  return used;
}

/** Languages with a translation, beside English. Add the language code here and its two JSON files. */
const LANGUAGES = ['ja', 'zh-cn', 'zh-tw', 'ko', 'es', 'pt-br', 'fr', 'de', 'ru', 'tr'];

const placeholders = (text: string) => (text.match(/\{\d+\}/g) ?? []).sort();

suite('Translations', () => {
  for (const lang of LANGUAGES) {
    test(`every UI string has a ${lang} translation`, () => {
      const bundle = readJson(`l10n/bundle.l10n.${lang}.json`);
      const missing = [...usedStrings()].filter((text) => !(text in bundle));
      assert.deepStrictEqual(missing, []);
    });

    test(`the ${lang} bundle has no unused strings`, () => {
      const used = usedStrings();
      const unused = Object.keys(readJson(`l10n/bundle.l10n.${lang}.json`)).filter((text) => !used.has(text));
      assert.deepStrictEqual(unused, []);
    });

    test(`the ${lang} bundle keeps every {n} placeholder`, () => {
      const bundle = readJson(`l10n/bundle.l10n.${lang}.json`);
      for (const [text, translated] of Object.entries(bundle)) {
        assert.deepStrictEqual(placeholders(String(translated)), placeholders(text), text);
      }
    });
  }

  test('package.json placeholders exist in every language', () => {
    const manifest = fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8');
    const keys = [...manifest.matchAll(/"%([^%"]+)%"/g)].map((match) => match[1]);
    for (const file of ['package.nls.json', ...LANGUAGES.map((lang) => `package.nls.${lang}.json`)]) {
      const nls = readJson(file);
      assert.deepStrictEqual(keys.filter((key) => !(key in nls)), [], file);
      assert.deepStrictEqual(Object.keys(nls).sort(), [...new Set(keys)].sort(), file);
    }
  });
});

# CSS Clamp Generator

Create and edit fluid CSS `clamp()` values without leaving VS Code.

- **Stay in your editor.** Set two sizes and two widths on a graph, and insert the `clamp()` at the cursor. No browser tab to switch to.
- **Read any `clamp()` at a glance.** A CodeLens above each value, or a hover if you prefer, shows its sizes and widths in px. Click it to change the value in place. No more notes like `/* 16 – 28px */`.

![Set the size with the arrows and insert a clamp() at the cursor, then click the CodeLens above it, change the size and replace the value](media/demo.gif)

## Features

- **Generator panel**: set the sizes and widths by dragging the graph, typing numbers or clicking the arrows, and insert the value at the cursor. Open it from the keyboard with **Ctrl+Alt+C** (**⇧⌥C** on Mac).
- **CodeLens or hover, your choice**: see the sizes and widths of each `clamp()` value in px, in a line above it or when you point at it. Click to edit the value.
- **Edit later**: put the cursor in a `clamp()` value and the panel loads it. Change it and replace it in place.
- **vw, vi or cqi**: scale with the viewport (`vi` is its inline size), or with the container for container queries.
- **Any file**: CSS, SCSS, Less, Sass, Stylus, and styles inside HTML, Vue, Svelte or JSX.
- **11 languages**: English, Japanese, Chinese (Simplified and Traditional), Korean, Spanish, Portuguese (Brazil), French, German, Russian and Turkish. The panel follows the display language of VS Code.

The output is a plain `clamp()`, ready to paste:

```css
font-size: clamp(1rem, 0.75rem + 0.667vw, 1.25rem);
```

## Install

- **VS Code**: search for **CSS Clamp Generator** in the Extensions view (**Ctrl+Shift+X**, **⇧⌘X** on Mac), or install it from the [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=m-refine.css-clamp-generator).
- **VSCodium, Cursor, Windsurf and other editors that use Open VSX**: install it from [Open VSX](https://open-vsx.org/extension/m-refine/css-clamp-generator).
- **Quick Open**: press **Ctrl+P** (**⌘P** on Mac), paste `ext install m-refine.css-clamp-generator` and press Enter.

## Create a value

1. Click the CSS Clamp Generator icon in the activity bar, or press **Ctrl+Alt+C** (**⇧⌥C** on Mac) in an editor. The panel opens with the cursor in the MIN size field, so you can type right away. The key runs **CSS Clamp Generator: Create or Edit clamp()**, which is also in the Command Palette.
2. Set the MIN and MAX of SIZE and WIDTH: type them in the fields, click the arrows that appear when you point at a field, or drag the points and the handles on the graph. Next to the output, choose the unit (`vw`, `vi` or `cqi`) and the px value of 1rem. The first values come from the settings.
3. Click **Insert at cursor**. The value goes into every selection of the last editor you used. To put it on the clipboard instead, click the copy icon at the top right of the output.

When the values can't make a `clamp()`, the panel tells you which value to change.

### Keyboard shortcut

**Ctrl+Alt+C** (**⇧⌥C** on Mac) works while you type in an editor. With the cursor in a `clamp()` value, the panel opens in **Edit mode** with that value loaded; anywhere else, it opens ready to insert.

In the panel, **Ctrl+Enter** (**⌘Enter** on Mac) does the same as **Insert at cursor** or **Replace value**, and **Esc** goes back to the editor without inserting or replacing anything.

To use another key, open **Keyboard Shortcuts** (**Ctrl+K Ctrl+S**, **⌘K ⌘S** on Mac), search for **CSS Clamp Generator: Create or Edit clamp()** and record the key you want. Change it too if Ctrl+Alt+C types a character on your keyboard layout (AltGr+C, as on Polish keyboards).

### Turn numbers into a clamp()

Type the sizes as the value and press the same key. The numbers become a `clamp()`, and the panel opens in **Edit mode** on it:

```css
font-size: 16, 24;
/* becomes */
font-size: clamp(1rem, 0.833rem + 0.833vw, 1.5rem);
```

The order is min size, max size, min width, max width and the px value of 1rem, as in `16, 24, 375, 1440, 16`. Only the two sizes are required. The rest come from the settings when you leave them out or empty, as in `16, 24, , 1440`. Numbers are in px, with or without `px`, and the sizes can also be in `rem`.

- Without a selection, the numbers must be the whole value of the property, so the ones in `rgb(16, 24, 32)` stay as they are.
- Select the numbers to convert them anywhere.
- With several cursors or selections, all of them are converted and the focus stays in the editor.

To use the key only for this, set `cssClampGenerator.shortcutKey` to `convertOnly`. **Create or Edit clamp()** then never opens the panel, whether you run it with the default key, your own key or the Command Palette. You can still open the panel from the activity bar, the CodeLens or the hover.

## Check and edit a value

A CodeLens above the line of each `clamp()` value shows the MIN and MAX of its size and width in px, with an icon for the size and one for the viewport (or the container, for `cq*` units). Several values on one line get one CodeLens each. Click the CodeLens to edit the value. Sizes in rem are converted with 1rem = `cssClampGenerator.rootFontSize`, and the tooltip says so.

To see them when you hover the value instead, set `cssClampGenerator.display` to `hover`. Set it to `off` to show neither. The CodeLens also follows `editor.codeLens`.

![With display set to hover, pointing at a clamp() value shows its sizes and widths](media/hover.png)

To change a value:

1. Put the cursor inside it. The panel switches to **Edit mode**, loads the values and shows the file and line. You can also click **Edit clamp()** in the hover, click the CodeLens above it, or press **Ctrl+Alt+C** (**⇧⌥C** on Mac) with the cursor in it.
2. Change the values in the panel.
3. Click **Replace value**. The `clamp()` in the file is replaced, and the focus goes back to the editor with the cursor at the end of the value.

Move the cursor out of the value to go back to insert mode. While you keep typing in the file, the panel follows the value you're editing.

### Tips for editing

- Values split over several lines by a formatter work too.
- Values from other generators work too, including `clamp(1rem, 4vw, 2rem)` without an intercept and the `svw`, `lvw`, `dvw`, `svi`, `lvi`, `dvi` and `cqw` units. **Replace value** keeps the unit as written.
- The panel reads the sizes and widths back from the rounded numbers in `clamp()`, so the numbers it writes can differ slightly from the original. The output in the panel shows exactly what **Replace value** will write.
- When several widths give the same `clamp()` (like 768–1920px and 760–1910px for 10–12px), the panel picks the rounder widths.

## Less

Less calculates `0.75rem + 0.667vw` inside `clamp()` on its own. To keep the value as written, the extension wraps that part in `calc()` in Less files:

```less
font-size: clamp(1rem, calc(0.75rem + 0.667vw), 1.25rem);
```

Change this with `cssClampGenerator.wrapWithCalc`.

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `cssClampGenerator.defaultMinSize` | `16` | The size, in pixels, at the minimum width. |
| `cssClampGenerator.defaultMaxSize` | `24` | The size, in pixels, at the maximum width. |
| `cssClampGenerator.defaultMinViewport` | `320` | The width, in pixels, where the size starts to change. |
| `cssClampGenerator.defaultMaxViewport` | `1280` | The width, in pixels, where the size stops changing. |
| `cssClampGenerator.rootFontSize` | `16` | The pixel size that equals 1rem. |
| `cssClampGenerator.unit` | `vw` | The unit of the fluid part: `vw`, `vi` or `cqi`. |
| `cssClampGenerator.wrapWithCalc` | `auto` | When to wrap the fluid part in `calc()`: `auto` (Less only), `always` or `never`. |
| `cssClampGenerator.display` | `codeLens` | Where to show the sizes and widths of each `clamp()` value: `codeLens` (above its line), `hover` or `off`. |
| `cssClampGenerator.shortcutKey` | `panel` | What **Create or Edit clamp()** (**Ctrl+Alt+C**, or **⇧⌥C** on Mac) does: `panel` (convert numbers and open the panel) or `convertOnly` (convert numbers, never open the panel). |

To use other defaults in one project, put them in `.vscode/settings.json`:

```json
{
  "cssClampGenerator.defaultMinSize": 14,
  "cssClampGenerator.defaultMaxSize": 18,
  "cssClampGenerator.defaultMinViewport": 375,
  "cssClampGenerator.defaultMaxViewport": 1440,
  "cssClampGenerator.rootFontSize": 16,
  "cssClampGenerator.unit": "vw"
}
```

## Feedback and contributing

Found a bug or have an idea? Open an [issue](https://github.com/m-refine/css-clamp-generator/issues). To build the extension from source or run the tests, see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

CSS Clamp Generator is open source under the [Mozilla Public License 2.0](LICENSE). Use it freely, at work or anywhere else. If you share a changed version of its files, share those files under MPL-2.0 too.

## Credits

Inspired by [Clamp it!](https://github.com/maliMirkec/clamp-it) by Silvestar Bistrović.

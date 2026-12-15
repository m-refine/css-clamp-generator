# Changelog

## [1.1.0] - 2026-12-16

- A CodeLens above each `clamp()` value shows its sizes and widths, with an icon for the size and one for the viewport (or the container, for `cq*` units). Click it to edit the value. Several values on one line get one CodeLens each.
- The hover shows the same icons in place of the SIZE and WIDTH labels and drops the rem row. When the value uses rem, a note under the values says "Based on 1rem = 16px".
- The panel calls the width VIEWPORT, or CONTAINER for `cq*` units, on the graph, in the pointer readout and in the fields.
- New settings: `cssClampGenerator.showCodeLens` and `cssClampGenerator.showHover`. The CodeLens also follows `editor.codeLens`.
- New command: **CSS Clamp Generator: Toggle CodeLens**.

## [1.0.1] - 2026-12-14

- Tightened the gap between SIZE and WIDTH in the `clamp()` hover.

## [1.0.0] - 2026-12-13

The first release.

- A generator panel in the activity bar with a graph you drag to set the sizes and viewport widths. Insert the value at the cursor or copy it.
- **Ctrl+Alt+C** (**⌃⌘C** on Mac) in an editor opens the panel, loads the `clamp()` at the cursor or gets ready to insert one, and puts the cursor in the min size field. Same as **CSS Clamp Generator: Open Generator**.
- Hovering a `clamp()` value shows the size at each viewport.
- Putting the cursor in a `clamp()` value loads it into the panel and updates it in place. Also **Edit clamp()** in the hover and **CSS Clamp Generator: Edit clamp() at Cursor**. The value being edited gets a faint green background, the same green as the panel's edit mode in the editor.
- In insert mode the panel shows the file and line of the cursor where the value goes in, as edit mode does for the `clamp()` being edited.
- `vi` (viewport inline size, as in Fluid Type Scale output) and `cqi` (container queries) as fluid units besides `vw`, in the panel and with `cssClampGenerator.unit`.
- Values without an intercept (`clamp(1rem, 4vw, 2rem)`) and the `svw`, `lvw`, `dvw`, `svi`, `lvi`, `dvi` and `cqw` units can be edited too. Update keeps the unit as written.
- The fluid part is wrapped in `calc()` only in Less files, where Less would break the value. Change this with `cssClampGenerator.wrapWithCalc` (`auto`, `always`, `never`).
- Defaults follow common web tools: sizes 16–24px, viewport widths 320–1280px. Change them with `cssClampGenerator.defaultMinSize`, `defaultMaxSize`, `defaultMinViewport` and `defaultMaxViewport`.
- Translations: Japanese, Chinese (Simplified and Traditional), Korean, Spanish, Portuguese (Brazil), French, German, Russian and Turkish.

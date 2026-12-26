# Changelog

## [1.5.0] - 2026-12-27

- The command **Open Generator** is now **Create or Edit clamp()**. Keys you recorded for it keep working.
- `cssClampGenerator.shortcutKey` now applies to that command itself. With `convertOnly`, it never opens the panel, also with your own key or from the Command Palette.
- **Convert Numbers to clamp()** and **Edit clamp() at Cursor** are no longer listed in the Command Palette, as **Create or Edit clamp()** covers both. Keys you recorded for them keep working.
- Dragging a handle past the edge of the graph keeps changing the value. The farther you pull, the faster it changes. The handle and its value stay at the edge, and the graph widens to fit.
- Dragging a VIEWPORT or CONTAINER handle now moves the width in steps of 10px. Typing a number and the arrow keys still set any whole number.
- When you let go of a handle, the graph moves smoothly to its new scale.
- With one handle selected, pointing at another shows the values of both.
- Pointing at a number field no longer shows its value on the graph.
- Small sizes are easier to set by dragging: the handles no longer jump so far for each 1px.
- Fixed: the border of a number field and the highlight of its handle went away while you pointed at the arrows.
- Fixed: after numbers were converted, a panel that loaded late could take the focus from the editor you had moved on to.

## [1.4.0] - 2026-12-24

- The settings for the default values and the root font size are now listed first, in the same order as the numbers that turn into a `clamp()`: minimum size, maximum size, minimum viewport, maximum viewport, root font size.
- The place shown next to the mode in the panel is now written as `style.css:78`, the file name and the line number, in every language.
- New setting: `cssClampGenerator.shortcutKey`. Set it to `convertOnly` to use **Ctrl+Alt+C** (**⇧⌥C** on Mac) only for turning numbers like `16, 24` into a `clamp()`, without opening the panel.
- New command: **CSS Clamp Generator: Convert Numbers to clamp()**.
- Fixed: four-digit numbers in the VIEWPORT and CONTAINER fields were cut off at some panel widths.

## [1.3.0] - 2026-12-23

- On Mac, the default key that opens the panel is now **⇧⌥C** instead of **⌃⌘C**. On Windows and Linux it is still **Ctrl+Alt+C**.
- **Ctrl+Enter** (**⌘Enter** on Mac) in the panel inserts or replaces the value, like the button.
- **Replace value** moves the focus to the editor and puts the cursor at the end of the value, as Insert does.
- **Esc** in the panel moves the focus back to the editor.
- The unit switch (`vw`, `vi`, `cqi`) is one Tab stop, and the arrow keys change the unit.
- Numbers like `16, 24` turn into a `clamp()` with the key that opens the panel, which then opens in edit mode on the new value. The widths and the base size can follow, as in `16, 24, 375, 1440, 16`. Several cursors or selections are converted at once.
- The mode (Insert, Edit or Standby) is shown at the top of the panel instead of above the value.
- The panel no longer shows the "Size and width" heading. The reset button moves to the top right corner of the graph.
- The up and down arrows of a number field show while the pointer is over it, not only when it has the focus. Clicking an arrow steps that number and moves the focus to it.
- Fixed: opening the panel for the first time from a CodeLens or the hover link opened it in insert mode instead of loading the `clamp()` value.

## [1.2.1] - 2026-12-17

- The README opens with a short intro and a demo GIF.
- The extension description, category and keywords are updated.

## [1.2.0] - 2026-12-17

- One setting, `cssClampGenerator.display`, chooses how `clamp()` values are shown in the editor: `codeLens` (the default), `hover` or `off`. It replaces `cssClampGenerator.showCodeLens` and `cssClampGenerator.showHover`, which are moved to the new setting at startup.
- The **CSS Clamp Generator: Toggle CodeLens** command is removed. Use the `cssClampGenerator.display` setting instead.
- The panel graph follows the real values: its slope and the gap between the widths scale with the sizes and widths, and the graph stays centered.
- At 960px and wider the panel lays out in three columns.
- Insert moves the focus to the editor and puts the cursor at the end of the inserted value.
- Leaving edit mode brings back the values insert mode had before, instead of keeping the edited `clamp()`'s values.
- A reset button next to the heading brings back the settings' defaults in insert mode, and the value the file holds in edit mode.
- The width fields are framed in the accent color, like the size fields.
- The **Replace value** button uses swap arrows.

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

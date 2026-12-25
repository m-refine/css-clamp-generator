import * as vscode from 'vscode';
import { widthName } from '../clampSummary';
import { inputErrorMessages } from '../messages';
import { PanelStrings } from './messages';

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

function nonce(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < 32; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export function panelStrings(): PanelStrings {
  return {
    copy: vscode.l10n.t('Copy'),
    copied: vscode.l10n.t('Copied'),
    graphLabel: vscode.l10n.t('{0} at {1}, {2} at {3}'),
    insert: vscode.l10n.t('Insert at cursor'),
    update: vscode.l10n.t('Replace value'),
    resetDefaults: vscode.l10n.t('Reset to defaults'),
    revertChanges: vscode.l10n.t('Revert changes'),
    insertMode: vscode.l10n.t('Insert mode'),
    editMode: vscode.l10n.t('Edit mode'),
    idleMode: vscode.l10n.t('Standby'),
    idleHint: vscode.l10n.t('Open a file and place the cursor to insert the value there'),
    editHint: vscode.l10n.t('{0}, line {1}'),
    increase: vscode.l10n.t('Increase'),
    decrease: vscode.l10n.t('Decrease'),
    errors: inputErrorMessages(),
  };
}

export function panelHtml(webview: vscode.Webview, extensionUri: vscode.Uri): string {
  const script = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, 'dist', 'webview.js'));
  const style = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, 'media', 'panel.css'));
  const n = nonce();
  const t = (text: string, ...args: string[]) => escapeHtml(vscode.l10n.t(text, ...args));
  const strings = JSON.stringify(panelStrings()).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="${escapeHtml(vscode.env.language)}">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${n}'; img-src ${webview.cspSource};">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link rel="stylesheet" href="${style}">
<title>CSS Clamp Generator</title>
</head>
<body>
<main class="panel">
  <div class="layout">
    <div id="body" class="layout__body">
      <div id="mode" class="mode" data-mode="insert">
        <span class="mode__badge">
          <span class="mode__label">
            <span id="mode-label-insert" data-for="insert"></span>
            <span id="mode-label-edit" data-for="edit"></span>
            <span id="mode-label-idle" data-for="idle"></span>
          </span>
        </span>
        <span class="mode__hint">
          <span id="mode-hint-insert" data-for="insert"><span aria-hidden="true"></span><span class="sr-only"></span></span>
          <span id="mode-hint-edit" data-for="edit"><span aria-hidden="true"></span><span class="sr-only"></span></span>
          <span id="mode-hint-idle" data-for="idle"></span>
        </span>
      </div>
      <section class="section" aria-labelledby="curve-heading">
        <h2 id="curve-heading" class="sr-only">${t('Size and width')}</h2>
        <div id="graph" class="graph">
          <svg id="graph-svg" class="graph__svg" aria-hidden="true">
            <defs>
              <linearGradient id="graph-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" class="graph__fill-top"></stop>
                <stop offset="1" class="graph__fill-bottom"></stop>
              </linearGradient>
            </defs>
            <rect id="graph-band" class="graph__band"></rect>
            <polygon id="graph-area" class="graph__area"></polygon>
            <line id="graph-vmin-line" class="graph__guide"></line>
            <line id="graph-vmax-line" class="graph__guide"></line>
            <line id="graph-axis" class="graph__axis"></line>
            <polyline id="graph-line" class="graph__line"></polyline>
            <line id="graph-probe-line" class="graph__probe" visibility="hidden"></line>
          </svg>
          <span id="cap-values" class="cap cap--values" aria-hidden="true">${t('SIZE')}</span>
          <span id="cap-viewport" class="cap cap--viewport" aria-hidden="true">${widthName(false)}</span>
          <button id="reset" class="reset" type="button" title="${t('Reset to defaults')}" aria-label="${t('Reset to defaults')}" hidden>
            <svg class="reset__svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8a5 5 0 1 0 1.5-3.6"/><path d="M3.3 2v2.7H6"/></svg>
          </button>
          <div id="h-vmin" class="bar" tabindex="-1" aria-hidden="true" title="${t('Min width')}"></div>
          <div id="h-vmax" class="bar" tabindex="-1" aria-hidden="true" title="${t('Max width')}"></div>
          <div id="h-min" class="knob" tabindex="-1" aria-hidden="true" title="${t('Minimum size')}"></div>
          <div id="h-max" class="knob" tabindex="-1" aria-hidden="true" title="${t('Maximum size')}"></div>
          <span id="graph-tip" class="tip" aria-hidden="true" hidden></span>
          <span id="graph-tip-over" class="tip tip--over" aria-hidden="true" hidden></span>
          <span id="graph-probe-dot" class="probe-dot" aria-hidden="true" hidden></span>
          <span id="graph-probe" class="probe" aria-hidden="true" hidden><span class="probe__name">${t('SIZE')}</span><span class="probe__value"><span id="graph-probe-size"></span><span class="probe__unit">px</span></span><span id="graph-probe-width-name" class="probe__name">${widthName(false)}</span><span class="probe__value"><span id="graph-probe-width"></span><span class="probe__unit">px</span></span></span>
        </div>
        <div class="fields">
          <span class="fields__col fields__col--min" aria-hidden="true">${t('MIN')}</span>
          <span class="fields__col fields__col--max" aria-hidden="true">${t('MAX')}</span>
          <span class="fields__row fields__row--size" aria-hidden="true"><span class="glyph glyph--knob"></span><span class="fields__name">${t('SIZE')}</span></span>
          <span class="fields__cap" aria-hidden="true">${t('MIN')}</span>
          <span class="fields__cap" aria-hidden="true">${t('MAX')}</span>
          <label class="field field--min-size" data-for="min"><input id="min" class="num field__input" type="number" inputmode="numeric" min="0" step="1" aria-label="${t('Minimum size')}"><span class="field__unit">px</span></label>
          <label class="field field--max-size" data-for="max"><input id="max" class="num field__input" type="number" inputmode="numeric" min="0" step="1" aria-label="${t('Maximum size')}"><span class="field__unit">px</span></label>
          <span class="fields__row fields__row--width" aria-hidden="true"><span class="glyph glyph--bar"></span><span id="fields-width-name" class="fields__name">${widthName(false)}</span></span>
          <span class="fields__cap" aria-hidden="true">${t('MIN')}</span>
          <span class="fields__cap" aria-hidden="true">${t('MAX')}</span>
          <label class="field field--min-width" data-for="vmin"><input id="vmin" class="num field__input" type="number" inputmode="numeric" min="0" step="1" aria-label="${t('Min width')}"><span class="field__unit">px</span></label>
          <label class="field field--max-width" data-for="vmax"><input id="vmax" class="num field__input" type="number" inputmode="numeric" min="0" step="1" aria-label="${t('Max width')}"><span class="field__unit">px</span></label>
        </div>
        <p id="error" class="message message--error" role="alert" hidden></p>
      </section>
    </div>

    <footer class="layout__footer actionbar">
      <div class="output" role="group" aria-label="${t('Output')}">
        <div class="output__bar">
          <div class="segmented" role="radiogroup" aria-label="${t('Unit')}">
            <button id="unit-vw" class="segmented__item" type="button" role="radio" data-unit="vw" title="${t('Scale with the viewport width')}">vw</button>
            <button id="unit-vi" class="segmented__item" type="button" role="radio" data-unit="vi" title="${t('Scale with the inline size of the viewport')}">vi</button>
            <button id="unit-cqi" class="segmented__item" type="button" role="radio" data-unit="cqi" title="${t('Scale with the width of the nearest container')}">cqi</button>
          </div>
          <div class="base" title="${t('The font size 1rem stands for')}">
            <span class="base__icon" aria-hidden="true"></span>1rem =
            <label class="field field--compact"><input id="base" class="num field__input" type="number" inputmode="numeric" min="0" step="1" aria-label="${t('Base size')}"><span class="field__unit">px</span></label>
          </div>
        </div>
        <div class="output__body">
          <output id="output" class="output__code"></output>
          <button id="copy" class="copy" type="button" title="${t('Copy')}">
            <svg class="copy__svg copy__svg--copy" viewBox="0 0 16 16" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 3.5V3A1.5 1.5 0 0 0 9 1.5H4A1.5 1.5 0 0 0 2.5 3v5A1.5 1.5 0 0 0 4 9.5h.5"/></svg>
            <svg class="copy__svg copy__svg--done" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8"/></svg>
            <span id="copy-label" class="sr-only">${t('Copy')}</span>
          </button>
        </div>
      </div>
      <button id="insert" class="button button--primary" type="button" data-action="insert" aria-keyshortcuts="Control+Enter Meta+Enter">
        <svg class="button__svg" data-for="insert" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg>
        <svg class="button__svg" data-for="update" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5.5h9.5M10 3l2.5 2.5L10 8"/><path d="M13 10.5H3.5M6 8l-2.5 2.5L6 13"/></svg>
        <span id="insert-label">${t('Insert at cursor')}</span>
      </button>
    </footer>
  </div>
</main>
<div id="stepper" class="stepper" hidden>
  <button type="button" data-step="1" tabindex="-1" aria-label="${t('Increase')}">\u25B2</button>
  <button type="button" data-step="-1" tabindex="-1" aria-label="${t('Decrease')}">\u25BC</button>
</div>
<script nonce="${n}" id="strings" type="application/json">${strings}</script>
<script nonce="${n}" src="${script}"></script>
</body>
</html>`;
}

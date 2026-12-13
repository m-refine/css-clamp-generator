import * as vscode from 'vscode';
import { findClampExpressions, parseClamp, ParsedClamp } from './parseClamp';

export interface DocumentClamp {
  range: vscode.Range;
  text: string;
  parsed: ParsedClamp;
}

/** The last search of each document, reused until the document or the base size changes. */
const cache = new WeakMap<vscode.TextDocument, { version: number; rootFontSize: number; clamps: DocumentClamp[] }>();

/**
 * clamp() values in the document that this extension can read back.
 * Formatters break long clamp() values over several lines, so the whole text is searched,
 * once per version of the document.
 */
export function documentClamps(document: vscode.TextDocument, rootFontSize: number): DocumentClamp[] {
  const cached = cache.get(document);
  if (cached && cached.version === document.version && cached.rootFontSize === rootFontSize) {
    return cached.clamps;
  }
  const clamps = searchDocument(document, rootFontSize);
  cache.set(document, { version: document.version, rootFontSize, clamps });
  return clamps;
}

function searchDocument(document: vscode.TextDocument, rootFontSize: number): DocumentClamp[] {
  const text = document.getText();
  const result: DocumentClamp[] = [];
  for (const match of findClampExpressions(text)) {
    const parsed = parseClamp(match.text, rootFontSize);
    if (parsed) {
      result.push({
        range: new vscode.Range(document.positionAt(match.start), document.positionAt(match.end)),
        text: match.text,
        parsed,
      });
    }
  }
  return result;
}

export function clampAt(
  document: vscode.TextDocument,
  position: vscode.Position,
  rootFontSize: number,
): DocumentClamp | undefined {
  return documentClamps(document, rootFontSize).find((clamp) => clamp.range.contains(position));
}

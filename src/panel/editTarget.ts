import type * as vscode from 'vscode';

export interface EditTarget {
  uri: vscode.Uri;
  /** Where the clamp() starts, kept up to date as the document changes. */
  offset: number;
  text: string;
  /** Set once an edit touches the clamp() itself. */
  lost: boolean;
  wrapWithCalc: boolean;
  /** The base size the panel was loaded with: the panel's base field keeps it when the setting changes. */
  rootFontSize: number;
}

/** The parts of a document change that moving the target needs. */
export type Change = Pick<vscode.TextDocumentContentChangeEvent, 'rangeOffset' | 'rangeLength' | 'text'>;

/** Moves the target past edits made before it, and marks it lost when an edit touches it. */
export function followChanges(target: EditTarget, changes: readonly Change[]): void {
  const start = target.offset;
  const end = start + target.text.length;
  let shift = 0;
  for (const change of changes) {
    const changeEnd = change.rangeOffset + change.rangeLength;
    if (changeEnd <= start) {
      shift += change.text.length - change.rangeLength;
    } else if (change.rangeOffset >= end) {
      continue;
    } else {
      target.lost = true;
    }
  }
  target.offset += shift;
}

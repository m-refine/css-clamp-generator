import * as vscode from 'vscode';
import { DocumentClamp } from './documentClamps';

/** Where a clamp() to edit is: plain data, so it can travel in a command URI. */
export interface EditArgs {
  uri: string;
  /** Start and end as [line, character]: a formatted clamp() can span lines. */
  start: [number, number];
  end: [number, number];
  text: string;
}

export const EDIT_COMMAND = 'cssClampGenerator.edit';

export function editArgs(document: vscode.TextDocument, clamp: DocumentClamp): EditArgs {
  return {
    uri: document.uri.toString(),
    start: [clamp.range.start.line, clamp.range.start.character],
    end: [clamp.range.end.line, clamp.range.end.character],
    text: clamp.text,
  };
}

export function editCommandUri(args: EditArgs): string {
  return `command:${EDIT_COMMAND}?${encodeURIComponent(JSON.stringify([args]))}`;
}

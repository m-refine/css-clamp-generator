import * as vscode from 'vscode';
import { InputError } from './clamp';

/** Messages for numbers that are parsed but not usable. Used by the panel. */
export function inputErrorMessages(): Record<InputError, string> {
  return {
    notANumber: vscode.l10n.t('Fill in every field with a number.'),
    negativeSize: vscode.l10n.t('Enter sizes of 0 or more.'),
    viewportOrder: vscode.l10n.t('Set the min viewport between 0 and the max viewport.'),
    rootFontSize: vscode.l10n.t('Set the base font size to more than 0.'),
  };
}

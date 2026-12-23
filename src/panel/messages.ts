import { ClampSpec, FluidUnit, InputError } from '../clamp';

/** Values the panel's fields hold, as typed. */
export interface PanelFields {
  min: string;
  max: string;
  vmin: string;
  vmax: string;
  base: string;
  unit: FluidUnit;
}

export interface PanelStrings {
  copy: string;
  copied: string;
  graphLabel: string;
  insert: string;
  update: string;
  resetDefaults: string;
  revertChanges: string;
  insertMode: string;
  editMode: string;
  /** The mode shown while there is no editor to insert into. */
  idleMode: string;
  /** Says what to do to get an editor to insert into. */
  idleHint: string;
  /** Read by screen readers. Says where Insert puts the value, or which clamp() Update replaces: {0} is the file, {1} the line. */
  editHint: string;
  increase: string;
  decrease: string;
  /** Shown when Update would write the value differently: {0} is the new clamp(). */
  errors: Record<InputError, string>;
}

/** Messages from the extension to the panel. */
export type ToPanel =
  | { type: 'init'; defaults: PanelFields }
  | {
      type: 'context';
      hasEditor: boolean;
      wrapWithCalc: boolean;
      /** Where Insert puts the value: the file and line of the cursor (the last one, when the editor has lost focus). */
      file?: string;
      line?: number;
    }
  | { type: 'copied' }
  | { type: 'focusField' }
  | {
      type: 'load';
      fields: PanelFields;
      file: string;
      line: number;
      /** The clamp() as it stands in the editor, to tell whether Update would change anything. */
      current: string;
      /** The clamp() is wrapped in calc(): Update keeps it so. */
      wrapWithCalc: boolean;
    }
  | { type: 'updated'; current: string }
  /** The clamp() was edited or removed outside the panel: Update has to stay available to say so. */
  | { type: 'targetLost' }
  | { type: 'editEnded' };

/** Messages from the panel to the extension. */
export type FromPanel =
  | { type: 'ready' }
  | { type: 'insert'; input: ClampSpec; unit: FluidUnit }
  | { type: 'copy'; input: ClampSpec; unit: FluidUnit; wrapWithCalc?: boolean }
  | { type: 'update'; input: ClampSpec; unit: FluidUnit }
  | { type: 'focusEditor' };

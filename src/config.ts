import * as vscode from 'vscode';
import { CalcMode, ClampDefaults, FLUID_UNITS, FluidUnit } from './clamp';

export const DISPLAYS = ['codeLens', 'hover', 'off'] as const;
export type Display = (typeof DISPLAYS)[number];

export const SHORTCUT_KEYS = ['panel', 'convertOnly'] as const;
export type ShortcutKey = (typeof SHORTCUT_KEYS)[number];

export interface ClampConfig extends ClampDefaults {
  fromSize: number;
  toSize: number;
  calcMode: CalcMode;
  unit: FluidUnit;
  display: Display;
  shortcutKey: ShortcutKey;
}

export function readConfig(scope?: vscode.ConfigurationScope): ClampConfig {
  const config = vscode.workspace.getConfiguration('cssClampGenerator', scope);
  return {
    fromSize: config.get<number>('defaultMinSize', 16),
    toSize: config.get<number>('defaultMaxSize', 24),
    fromWidth: config.get<number>('defaultMinViewport', 320),
    toWidth: config.get<number>('defaultMaxViewport', 1280),
    rootFontSize: config.get<number>('rootFontSize', 16),
    calcMode: config.get<CalcMode>('wrapWithCalc', 'auto'),
    unit: FLUID_UNITS.find((unit) => unit === config.get<string>('unit')) ?? 'vw',
    display: DISPLAYS.find((display) => display === config.get<string>('display')) ?? 'codeLens',
    shortcutKey: SHORTCUT_KEYS.find((value) => value === config.get<string>('shortcutKey')) ?? 'panel',
  };
}

const LEGACY_SCOPES = [
  [vscode.ConfigurationTarget.Global, 'globalValue'],
  [vscode.ConfigurationTarget.Workspace, 'workspaceValue'],
] as const;

export async function migrateDisplaySetting(): Promise<void> {
  const config = vscode.workspace.getConfiguration('cssClampGenerator');
  const codeLens = config.inspect<boolean>('showCodeLens');
  const hover = config.inspect<boolean>('showHover');
  const display = config.inspect<string>('display');
  let showCodeLens = true;
  let showHover = true;
  let inherited: string = 'codeLens';
  for (const [target, key] of LEGACY_SCOPES) {
    let current = display?.[key];
    if (codeLens?.[key] !== undefined || hover?.[key] !== undefined) {
      showCodeLens = codeLens?.[key] ?? showCodeLens;
      showHover = hover?.[key] ?? showHover;
      const migrated: Display = showCodeLens ? 'codeLens' : showHover ? 'hover' : 'off';
      if (current === undefined && migrated !== inherited) {
        await config.update('display', migrated, target);
        current = migrated;
      }
      await config.update('showCodeLens', undefined, target);
      await config.update('showHover', undefined, target);
    }
    inherited = current ?? inherited;
  }
}

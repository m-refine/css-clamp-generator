import * as vscode from 'vscode';
import { CalcMode, ClampDefaults, FLUID_UNITS, FluidUnit } from './clamp';

export interface ClampConfig extends ClampDefaults {
  fromSize: number;
  toSize: number;
  calcMode: CalcMode;
  unit: FluidUnit;
  showHover: boolean;
  showCodeLens: boolean;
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
    showHover: config.get<boolean>('showHover', true),
    showCodeLens: config.get<boolean>('showCodeLens', true),
  };
}

import type { Theme } from '../engine/model';
import type { Op } from '../engine/ops';
import type { Editor } from './editor';
import { editorTheme, themeOps } from './master-view';

export type SchemeColors = Record<'dk1' | 'lt1' | 'dk2' | 'lt2' | 'accent1' | 'accent2' | 'accent3' | 'accent4' | 'accent5' | 'accent6' | 'hlink' | 'folHlink', string>;
export interface ColourScheme { id: string; label: string; colors: SchemeColors }
export interface ThemeVariant { id: string; label: string; title: string; make: (c: Record<string, string>) => Record<string, string> }

const S = (id: string, label: string, c: string[]): ColourScheme => ({ id, label, colors: { dk1: c[0], lt1: c[1], dk2: c[2], lt2: c[3], accent1: c[4], accent2: c[5], accent3: c[6], accent4: c[7], accent5: c[8], accent6: c[9], hlink: c[10], folHlink: c[11] } });

export const COLOUR_SCHEMES: ColourScheme[] = [
  S('form', 'Form', ['#111111', '#FFFFFF', '#17151B', '#F4F3F1', '#F97316', '#3B82F6', '#10B981', '#A855F7', '#EAB308', '#EF4444', '#3B82F6', '#A855F7']),
  S('harbor', 'Harbor', ['#0F1E2E', '#FFFFFF', '#1D3A57', '#EAF1F7', '#1F6FB2', '#2BA3A0', '#F2A541', '#E4572E', '#6C8EAD', '#8FBF4D', '#1F6FB2', '#6C8EAD']),
  S('meadow', 'Meadow', ['#16241A', '#FFFFFF', '#2C4A33', '#F1F5EC', '#3F8F4E', '#9BBF3B', '#E0B33A', '#C8553D', '#5B8E9C', '#8A6BB0', '#3F8F4E', '#8A6BB0']),
  S('kiln', 'Kiln', ['#24130C', '#FFFBF6', '#4A2A1C', '#F6EDE3', '#C2541E', '#E39B3B', '#7C8C4A', '#3E7C8C', '#A23E48', '#6B4E9B', '#C2541E', '#A23E48']),
  S('slate', 'Slate', ['#14181D', '#FFFFFF', '#2A323C', '#EEF1F4', '#4C6A88', '#7A8FA3', '#3FA7A0', '#D08C3B', '#B75D69', '#8E7CC3', '#4C6A88', '#8E7CC3']),
  S('orchid', 'Orchid', ['#1C1224', '#FFFFFF', '#3A2550', '#F5EEF9', '#8E44AD', '#D35D9C', '#F0A04B', '#3BA99C', '#5468D4', '#E05A5A', '#8E44AD', '#D35D9C']),
  S('tide', 'Tide', ['#0A1A22', '#FFFFFF', '#123848', '#E8F4F7', '#0E8FA8', '#13B5A0', '#F4C542', '#F2734B', '#3D6BD8', '#9C5BC4', '#0E8FA8', '#3D6BD8']),
  S('citrus', 'Citrus', ['#1E1E12', '#FFFFFF', '#3D3D1E', '#FBFAEC', '#E2A400', '#83B828', '#F26B1D', '#00A3A3', '#D23F73', '#5C6BC0', '#E2A400', '#D23F73']),
  S('ink', 'Ink', ['#0B0B0B', '#FFFFFF', '#2B2B2B', '#F2F2F2', '#3A3A3A', '#6B6B6B', '#8F8F8F', '#B3B3B3', '#4F4F4F', '#D1D1D1', '#3A3A3A', '#6B6B6B']),
];

const ACCENTS = ['accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'];

function rotate(c: Record<string, string>, by: number): Record<string, string> {
  const out = { ...c };
  ACCENTS.forEach((k, i) => { out[k] = c[ACCENTS[(i + by) % ACCENTS.length]]; });
  out.hlink = out.accent1;
  return out;
}

export const THEME_VARIANTS: ThemeVariant[] = [
  { id: 'swap', label: 'Light and dark', title: 'Swap the light and dark theme colours', make: (c) => ({ ...c, dk1: c.lt1, lt1: c.dk1, dk2: c.lt2, lt2: c.dk2 }) },
  { id: 'shift1', label: 'Accents shifted', title: 'Move each accent colour one place along', make: (c) => rotate(c, 1) },
  { id: 'shift2', label: 'Accents shifted twice', title: 'Move each accent colour two places along', make: (c) => rotate(c, 2) },
  { id: 'reverse', label: 'Accents reversed', title: 'Reverse the order of the accent colours', make: (c) => { const out = { ...c }; ACCENTS.forEach((k, i) => { out[k] = c[ACCENTS[ACCENTS.length - 1 - i]]; }); out.hlink = out.accent1; return out; } },
];

export function themeColors(ed: Editor): Record<string, string> {
  return { ...(editorTheme(ed) as Theme).colors };
}

function colorOps(ed: Editor, next: Record<string, string>): Op[] {
  const cur = themeColors(ed);
  return Object.entries(next).filter(([k, v]) => (cur[k] ?? '').toUpperCase() !== v.toUpperCase()).flatMap(([k, v]) => themeOps(ed, 'colors', k, v.toUpperCase()));
}

export function applyScheme(ed: Editor, id: string): boolean {
  const s = COLOUR_SCHEMES.find((x) => x.id === id);
  if (!s) return false;
  const ops = colorOps(ed, s.colors);
  return ops.length ? ed.apply(ops, `Colours ${s.label}`) : false;
}

export function applyVariant(ed: Editor, id: string): boolean {
  const v = THEME_VARIANTS.find((x) => x.id === id);
  if (!v) return false;
  const ops = colorOps(ed, v.make(themeColors(ed)));
  return ops.length ? ed.apply(ops, `Variant ${v.label}`) : false;
}

export function activeScheme(ed: Editor): string {
  const cur = themeColors(ed);
  const hit = COLOUR_SCHEMES.find((s) => Object.entries(s.colors).every(([k, v]) => (cur[k] ?? '').toUpperCase() === v));
  return hit?.id ?? '';
}

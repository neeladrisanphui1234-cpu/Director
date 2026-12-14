import type { Faction, FactionTheme } from './types';

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return [6, 182, 212];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function toHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [clampByte(r), clampByte(g), clampByte(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixHex(hexA: string, hexB: string, t: number): string {
  const [r1, g1, b1] = parseHex(hexA);
  const [r2, g2, b2] = parseHex(hexB);
  return toHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

export function buildFactionTheme(
  id: string,
  name: string,
  primary: string,
  accent?: string
): FactionTheme {
  const highlight = mixHex(primary, '#ffffff', 0.42);
  const shadow = mixHex(primary, '#090d16', 0.52);
  const armor = mixHex('#1e293b', primary, 0.2);
  const armorShadow = mixHex('#090d16', primary, 0.14);
  const armorHighlight = accent ?? highlight;
  const visor = accent ?? highlight;
  const tracer = mixHex(primary, '#ffffff', 0.25);

  return {
    id,
    name,
    primary,
    highlight,
    shadow,
    armor,
    armorHighlight,
    armorShadow,
    visor,
    tracer,
  };
}

export const FACTION_PRESETS: FactionTheme[] = [
  // Default Force A: Cyan & Gold
  {
    id: 'cyan_gold',
    name: 'Cyan / Gold',
    primary: '#06b6d4',
    highlight: '#67e8f9',
    shadow: '#0e7490',
    armor: '#334155',
    armorHighlight: '#fbbf24',
    armorShadow: '#1e293b',
    visor: '#fbbf24',
    tracer: '#22d3ee',
  },
  // Default Force B: Crimson
  {
    id: 'crimson',
    name: 'Crimson',
    primary: '#dc2626',
    highlight: '#fca5a5',
    shadow: '#7f1d1d',
    armor: '#442727',
    armorHighlight: '#ef4444',
    armorShadow: '#1f1212',
    visor: '#fb7185',
    tracer: '#f43f5e',
  },
  buildFactionTheme('emerald_spec', 'Emerald', '#10b981', '#a7f3d0'),
  buildFactionTheme('solar_amber', 'Solar Gold', '#f59e0b', '#fef08a'),
  buildFactionTheme('cobalt_strike', 'Cobalt', '#3b82f6', '#93c5fd'),
  buildFactionTheme('neon_violet', 'Violet', '#8b5cf6', '#ddd6fe'),
  buildFactionTheme('plasma_magenta', 'Magenta', '#ec4899', '#fbcfe8'),
  buildFactionTheme('toxic_lime', 'Venom Lime', '#84cc16', '#ecfccb'),
  buildFactionTheme('inferno_orange', 'Inferno', '#f97316', '#fed7aa'),
  buildFactionTheme('arctic_white', 'Arctic Steel', '#e2e8f0', '#38bdf8'),
];

export const DEFAULT_FACTION_THEMES: Record<Faction, FactionTheme> = {
  blue: FACTION_PRESETS[0],
  red: FACTION_PRESETS[1],
};

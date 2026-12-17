import type { FactionTheme } from './types';
import { WORLD_MASTER_COUNTRY_ASSETS, type CountryAssetPack } from './worldMasterCountryAssets';
import { drawWavingFlag } from './factionFlags';

export type CoalitionSide = 'A' | 'B';

export interface CoalitionPreset {
  id: string;
  label: string;
  coalitionA: string[];
  coalitionB: string[];
}

export const COALITION_PRESETS: CoalitionPreset[] = [
  {
    id: 'korean_peninsula',
    label: 'Korea Crisis (3 vs 3)',
    coalitionA: ['JP', 'KR', 'US'],
    coalitionB: ['KP', 'CN', 'RU'],
  },
  {
    id: 'indo_pacific',
    label: 'Indo-Pacific (4 vs 2)',
    coalitionA: ['US', 'JP', 'KR', 'TW'],
    coalitionB: ['CN', 'KP'],
  },
  {
    id: 'europe_east',
    label: 'Eastern Europe (4 vs 1)',
    coalitionA: ['UA', 'US', 'GB', 'DE'],
    coalitionB: ['RU'],
  },
  {
    id: 'middle_east',
    label: 'Middle East (2 vs 1)',
    coalitionA: ['IL', 'US'],
    coalitionB: ['IR'],
  },
];

export interface ResolvedCombatants {
  attackerTheme: FactionTheme;
  defenderTheme: FactionTheme;
  attackerCodes: string[];
  defenderCodes: string[];
  attackerSide: CoalitionSide;
  defenderSide: CoalitionSide;
}

/**
 * Resolves which faction/coalition is attacking vs defending for any beat.
 * Removes hardcoded Slot A (blue) = air/attacker, Slot B (red) = ground/defender assumptions.
 */
export function resolveAttackerDefender(
  b: FactionTheme,
  r: FactionTheme,
  attackerSide: CoalitionSide = 'B',
  coalitionA?: string[],
  coalitionB?: string[],
): ResolvedCombatants {
  const normA = (coalitionA && coalitionA.length > 0 ? coalitionA : [b.id || 'JP']).map((c) => c.toUpperCase());
  const normB = (coalitionB && coalitionB.length > 0 ? coalitionB : [r.id || 'KP']).map((c) => c.toUpperCase());
  if (attackerSide === 'A') {
    return {
      attackerTheme: b,
      defenderTheme: r,
      attackerCodes: normA,
      defenderCodes: normB,
      attackerSide: 'A',
      defenderSide: 'B',
    };
  }
  return {
    attackerTheme: r,
    defenderTheme: b,
    attackerCodes: normB,
    defenderCodes: normA,
    attackerSide: 'B',
    defenderSide: 'A',
  };
}

/**
 * Looks up a country's asset pack from worldMasterCountryAssets.ts
 * so uploaded country landmarks & hardware definitions actively feed scenes.
 */
export function getCountryAssetPack(code: string): CountryAssetPack | undefined {
  return WORLD_MASTER_COUNTRY_ASSETS[code.trim().toUpperCase()];
}

export function getCoalitionAssetPacks(codes: string[]): CountryAssetPack[] {
  const seen = new Set<string>();
  const out: CountryAssetPack[] = [];
  for (const raw of codes) {
    const k = raw.trim().toUpperCase();
    if (!k || seen.has(k)) continue;
    seen.add(k);
    const pack = WORLD_MASTER_COUNTRY_ASSETS[k];
    if (pack) out.push(pack);
  }
  return out;
}

/**
 * Returns primary iconic city landmark metadata for backdrop/HUD grounding.
 */
export function getCoalitionLandmarkLabel(codes: string[]): string {
  const packs = getCoalitionAssetPacks(codes);
  if (packs.length === 0) return '';
  const city = packs[0].cities?.[0];
  return city ? `${city.city.toUpperCase()} · ${city.region.toUpperCase()}` : packs[0].name.toUpperCase();
}

/**
 * Draws a crisp staggered coalition flag cluster (supports 1 to 6+ nations together)
 * on a shared command post, bunker, or checkpoint without overlapping flags.
 */
export function drawCoalitionFlagCluster(
  c: CanvasRenderingContext2D,
  fallbackTheme: FactionTheme,
  codes: string[] | undefined,
  anchorX: number,
  anchorY: number,
  flagWidth: number,
  t: number,
  opts?: { staffHeight?: number; maxFlags?: number; flip?: boolean },
): void {
  const staffH = opts?.staffHeight ?? 140;
  const maxFlags = Math.max(1, Math.min(6, opts?.maxFlags ?? 5));
  const flip = opts?.flip ?? false;
  const list = (codes && codes.length > 0 ? codes : [fallbackTheme.id || '']).slice(0, maxFlags);

  // Single country fallback: draw standard theme waving flag
  if (list.length <= 1) {
    c.save();
    c.strokeStyle = '#cbd5e1';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(anchorX, anchorY);
    c.lineTo(anchorX, anchorY - staffH);
    c.stroke();
    drawWavingFlag(c, fallbackTheme, anchorX, anchorY - staffH + 4, flagWidth, flagWidth * 0.64, t, { flip });
    c.restore();
    return;
  }

  // Multi-country coalition echelon cluster (2 to 6 flags)
  const spacing = Math.max(24, flagWidth * 0.78);
  const startX = anchorX - ((list.length - 1) * spacing) / 2;
  const miniW = Math.max(28, flagWidth * 0.84);
  const miniH = miniW * 0.64;

  c.save();
  for (let i = 0; i < list.length; i++) {
    const code = list[i].toUpperCase();
    const px = startX + i * spacing;
    const hVar = staffH - Math.abs(i - (list.length - 1) / 2) * 14;
    const py = anchorY - hVar;

    // Pole
    c.strokeStyle = '#d1d5db';
    c.lineWidth = 3.2;
    c.beginPath();
    c.moveTo(px, anchorY);
    c.lineTo(px, py);
    c.stroke();

    // Finial ball
    c.fillStyle = '#f5c542';
    c.beginPath();
    c.arc(px, py - 2, 3.5, 0, Math.PI * 2);
    c.fill();

    // Build theme matching FactionTheme interface exactly (using worldMasterCountryAssets palette)
    const pack = WORLD_MASTER_COUNTRY_ASSETS[code];
    const themeLike: FactionTheme = {
      ...fallbackTheme,
      id: code,
      name: pack?.name ?? code,
      primary: pack?.primaryColor ?? fallbackTheme.primary,
      highlight: pack?.accentColor ?? fallbackTheme.highlight,
    };
    drawWavingFlag(c, themeLike, px, py + 2, miniW, miniH, t + i * 0.45, { flip });

    // Subtle ISO chip at pole base so viewers can read 3v5 alliances cleanly
    c.fillStyle = 'rgba(10, 14, 24, 0.88)';
    c.fillRect(px - 16, py + miniH + 5, 32, 14);
    c.fillStyle = '#f8fafc';
    c.font = 'bold 10px monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(code.slice(0, 2), px, py + miniH + 12);
  }
  c.restore();
}

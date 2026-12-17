import type { Faction, FactionTheme, ScenarioId } from './types';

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

export interface TacticalArmorPalette {
  armor: string;
  armorHighlight: string;
  armorShadow: string;
}

export const DEFAULT_TACTICAL_ARMOR: TacticalArmorPalette = {
  armor: '#4d5866',
  armorHighlight: '#6e7a8a',
  armorShadow: '#2f3742',
};

export const COUNTRY_ARMOR_PALETTES: Record<string, TacticalArmorPalette> = {
  JP: { armor: '#52606d', armorHighlight: '#7b8794', armorShadow: '#323f4b' },
  KP: { armor: '#4a5240', armorHighlight: '#656e59', armorShadow: '#2d3326' },
  KR: { armor: '#4b5548', armorHighlight: '#6b7667', armorShadow: '#2e352c' },
  US: { armor: '#5f6c7b', armorHighlight: '#8592a2', armorShadow: '#3b4652' },
  CN: { armor: '#4a5c6a', armorHighlight: '#6d8191', armorShadow: '#2d3a44' },
  RU: { armor: '#465359', armorHighlight: '#65767e', armorShadow: '#2a3338' },
  IN: { armor: '#5b634b', armorHighlight: '#7d856a', armorShadow: '#383e2e' },
  PK: { armor: '#5d5b49', armorHighlight: '#7c7963', armorShadow: '#38372b' },
};

export function buildFactionTheme(
  id: string,
  name: string,
  primary: string,
  accent?: string,
  armorPalette: TacticalArmorPalette = DEFAULT_TACTICAL_ARMOR
): FactionTheme {
  const highlight = mixHex(primary, '#ffffff', 0.42);
  const shadow = mixHex(primary, '#090d16', 0.52);
  const { armor, armorHighlight, armorShadow } = armorPalette;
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
  {
    id: 'nato',
    name: 'NATO',
    primary: '#003399',
    highlight: '#93c5fd',
    shadow: '#001a4d',
    armor: '#1e293b',
    armorHighlight: '#ffffff',
    armorShadow: '#0f172a',
    visor: '#60a5fa',
    tracer: '#60a5fa',
  },
];

export const DEFAULT_FACTION_THEMES: Record<Faction, FactionTheme> = {
  blue: FACTION_PRESETS[0],
  red: FACTION_PRESETS[1],
};

// ============================================================================
// Worldwide Country Dataset (~196 UN-recognized countries + Taiwan)
// ============================================================================

export type CountryRegion =
  | 'Asia'
  | 'Europe'
  | 'Middle East'
  | 'Americas'
  | 'Africa'
  | 'Oceania';

export type FlagPattern =
  | 'h3'
  | 'v3'
  | 'h2'
  | 'v2'
  | 'canton'
  | 'nordic'
  | 'cross'
  | 'saltire'
  | 'chevron'
  | 'diagonal'
  | 'solid';

export type FlagEmblem =
  | 'none'
  | 'star'
  | 'stars_canton'
  | 'disc'
  | 'crescent'
  | 'chakra'
  | 'shield'
  | 'diamond'
  | 'maple'
  | 'star6'
  | 'sun'
  | 'eagle'
  | 'nato_compass';

export interface FlagDescriptor {
  pattern: FlagPattern;
  colors: [string, string, string?];
  cantonColor?: string;
  emblem?: FlagEmblem;
  emblemColor?: string;
  stripes?: number;
}

export interface CountryPreset {
  iso: string;
  name: string;
  region: CountryRegion;
  primary: string;
  secondary: string;
  highlight: string;
  flag: FlagDescriptor;
}

type CountryTuple = [
  iso: string,
  name: string,
  region: CountryRegion,
  primary: string,
  secondary: string,
  highlight: string,
  pattern: FlagPattern,
  c1: string,
  c2: string,
  c3?: string,
  emblem?: FlagEmblem,
  emblemColor?: string,
  cantonColor?: string,
  stripes?: number,
];

// Compact declarative registry of all 193 UN Member States + Vatican City, Palestine & Taiwan (196 total)
const RAW_COUNTRIES: CountryTuple[] = [
  // Asia
  ['AF', 'Afghanistan', 'Asia', '#15803d', '#dc2626', '#facc15', 'v3', '#111827', '#dc2626', '#15803d', 'shield', '#f8fafc'],
  ['AM', 'Armenia', 'Asia', '#d90012', '#0033a0', '#f2a800', 'h3', '#d90012', '#0033a0', '#f2a800', 'none'],
  ['AZ', 'Azerbaijan', 'Asia', '#0092bc', '#e4002b', '#00af66', 'h3', '#0092bc', '#e4002b', '#00af66', 'crescent', '#ffffff'],
  ['BD', 'Bangladesh', 'Asia', '#006a4e', '#f42a41', '#86efac', 'solid', '#006a4e', '#f42a41', undefined, 'disc', '#f42a41'],
  ['BT', 'Bhutan', 'Asia', '#ff4e12', '#ffd520', '#ffffff', 'diagonal', '#ffd520', '#ff4e12', '#ff4e12', 'eagle', '#ffffff'],
  ['BN', 'Brunei', 'Asia', '#f7e017', '#111827', '#ef4444', 'diagonal', '#f7e017', '#ffffff', '#111827', 'shield', '#dc2626'],
  ['KH', 'Cambodia', 'Asia', '#032ea1', '#e00025', '#93c5fd', 'h3', '#032ea1', '#e00025', '#032ea1', 'chakra', '#ffffff'],
  ['CN', 'China', 'Asia', '#de2910', '#ffde00', '#fca5a5', 'solid', '#de2910', '#ffde00', undefined, 'stars_canton', '#ffde00'],
  ['GE', 'Georgia', 'Asia', '#e11d48', '#ffffff', '#fda4af', 'cross', '#ffffff', '#da291c', undefined, 'none'],
  ['IN', 'India', 'Asia', '#ff9933', '#138808', '#38bdf8', 'h3', '#ff9933', '#ffffff', '#138808', 'chakra', '#000080'],
  ['ID', 'Indonesia', 'Asia', '#ce1126', '#ffffff', '#fda4af', 'h2', '#ce1126', '#ffffff'],
  ['JP', 'Japan', 'Asia', '#e11d48', '#f8fafc', '#fda4af', 'solid', '#ffffff', '#bc002d', undefined, 'disc', '#bc002d'],
  ['KZ', 'Kazakhstan', 'Asia', '#00afca', '#fec50c', '#7dd3fc', 'solid', '#00afca', '#fec50c', undefined, 'sun', '#fec50c'],
  ['KG', 'Kyrgyzstan', 'Asia', '#e8112d', '#ffef00', '#fde047', 'solid', '#e8112d', '#ffef00', undefined, 'sun', '#ffef00'],
  ['LA', 'Laos', 'Asia', '#ce1126', '#002868', '#93c5fd', 'h3', '#ce1126', '#002868', '#ce1126', 'disc', '#ffffff'],
  ['MY', 'Malaysia', 'Asia', '#010066', '#cc0001', '#ffcc00', 'canton', '#cc0001', '#ffffff', undefined, 'crescent', '#ffcc00', '#010066', 14],
  ['MV', 'Maldives', 'Asia', '#d21034', '#007e3a', '#86efac', 'solid', '#d21034', '#007e3a', undefined, 'crescent', '#ffffff'],
  ['MN', 'Mongolia', 'Asia', '#015197', '#da2032', '#ffd900', 'v3', '#da2032', '#015197', '#da2032', 'sun', '#ffd900'],
  ['MM', 'Myanmar', 'Asia', '#ea2839', '#34b233', '#fecb00', 'h3', '#fecb00', '#34b233', '#ea2839', 'star', '#ffffff'],
  ['NP', 'Nepal', 'Asia', '#dc143c', '#003893', '#fda4af', 'chevron', '#dc143c', '#dc143c', '#003893', 'sun', '#ffffff'],
  ['KP', 'North Korea', 'Asia', '#ed1c27', '#024fa2', '#fca5a5', 'h3', '#024fa2', '#ed1c27', '#024fa2', 'star', '#ffffff'],
  ['PK', 'Pakistan', 'Asia', '#01411c', '#ffffff', '#4ade80', 'v2', '#ffffff', '#01411c', undefined, 'crescent', '#ffffff'],
  ['PH', 'Philippines', 'Asia', '#0038a8', '#ce1126', '#fcd116', 'chevron', '#0038a8', '#ce1126', '#ffffff', 'sun', '#fcd116'],
  ['SG', 'Singapore', 'Asia', '#ef3340', '#ffffff', '#fda4af', 'h2', '#ef3340', '#ffffff', undefined, 'crescent', '#ffffff'],
  ['KR', 'South Korea', 'Asia', '#0047a0', '#cd2e3a', '#60a5fa', 'solid', '#ffffff', '#0047a0', '#cd2e3a', 'disc', '#cd2e3a'],
  ['LK', 'Sri Lanka', 'Asia', '#8d153a', '#ffbe29', '#fb923c', 'solid', '#8d153a', '#ffbe29', undefined, 'shield', '#ffbe29'],
  ['TW', 'Taiwan', 'Asia', '#000095', '#fe0000', '#60a5fa', 'canton', '#fe0000', '#fe0000', undefined, 'sun', '#ffffff', '#000095', 1],
  ['TJ', 'Tajikistan', 'Asia', '#cc0000', '#006600', '#f8c300', 'h3', '#cc0000', '#ffffff', '#006600', 'sun', '#f8c300'],
  ['TH', 'Thailand', 'Asia', '#2d2a4a', '#a51931', '#60a5fa', 'h3', '#a51931', '#2d2a4a', '#a51931', 'none'],
  ['TL', 'Timor-Leste', 'Asia', '#dc241f', '#ffc726', '#fde047', 'chevron', '#dc241f', '#dc241f', '#111827', 'star', '#ffffff'],
  ['TM', 'Turkmenistan', 'Asia', '#00843d', '#d22630', '#86efac', 'solid', '#00843d', '#d22630', undefined, 'crescent', '#ffffff'],
  ['UZ', 'Uzbekistan', 'Asia', '#0099b5', '#1eb53a', '#67e8f9', 'h3', '#0099b5', '#ffffff', '#1eb53a', 'crescent', '#ffffff'],
  ['VN', 'Vietnam', 'Asia', '#da251d', '#ffff00', '#fde047', 'solid', '#da251d', '#ffff00', undefined, 'star', '#ffff00'],

  // Middle East
  ['BH', 'Bahrain', 'Middle East', '#da291c', '#ffffff', '#fda4af', 'v2', '#ffffff', '#da291c'],
  ['CY', 'Cyprus', 'Middle East', '#d57800', '#4e5b31', '#fcd34d', 'solid', '#ffffff', '#d57800', undefined, 'shield', '#d57800'],
  ['IR', 'Iran', 'Middle East', '#da0000', '#239f40', '#fca5a5', 'h3', '#239f40', '#ffffff', '#da0000', 'shield', '#da0000'],
  ['IQ', 'Iraq', 'Middle East', '#ce1126', '#007a3d', '#fda4af', 'h3', '#ce1126', '#ffffff', '#111827', 'shield', '#007a3d'],
  ['IL', 'Israel', 'Middle East', '#0038b8', '#ffffff', '#60a5fa', 'h3', '#0038b8', '#ffffff', '#0038b8', 'star6', '#0038b8'],
  ['JO', 'Jordan', 'Middle East', '#007a3d', '#ce1126', '#86efac', 'chevron', '#111827', '#ffffff', '#ce1126', 'star', '#ffffff'],
  ['KW', 'Kuwait', 'Middle East', '#007a3d', '#ce1126', '#86efac', 'chevron', '#007a3d', '#ffffff', '#111827', 'none'],
  ['LB', 'Lebanon', 'Middle East', '#ee161f', '#00a651', '#86efac', 'h3', '#ee161f', '#ffffff', '#ee161f', 'maple', '#00a651'],
  ['OM', 'Oman', 'Middle East', '#db161b', '#008000', '#fca5a5', 'h3', '#ffffff', '#db161b', '#008000', 'shield', '#ffffff'],
  ['PS', 'Palestine', 'Middle East', '#007a3d', '#ce1126', '#86efac', 'chevron', '#111827', '#ffffff', '#ce1126', 'none'],
  ['QA', 'Qatar', 'Middle East', '#8d1b3d', '#ffffff', '#f472b6', 'v2', '#ffffff', '#8d1b3d'],
  ['SA', 'Saudi Arabia', 'Middle East', '#006c35', '#ffffff', '#4ade80', 'solid', '#006c35', '#ffffff', undefined, 'shield', '#ffffff'],
  ['SY', 'Syria', 'Middle East', '#ce1126', '#007a3d', '#fca5a5', 'h3', '#ce1126', '#ffffff', '#111827', 'star', '#007a3d'],
  ['TR', 'Turkey', 'Middle East', '#e30a17', '#ffffff', '#fda4af', 'solid', '#e30a17', '#ffffff', undefined, 'crescent', '#ffffff'],
  ['AE', 'United Arab Emirates', 'Middle East', '#00732f', '#ff0000', '#86efac', 'h3', '#00732f', '#ffffff', '#111827', 'shield', '#ff0000'],
  ['YE', 'Yemen', 'Middle East', '#ce1126', '#111827', '#fca5a5', 'h3', '#ce1126', '#ffffff', '#111827', 'none'],

  // Europe
  ['AL', 'Albania', 'Europe', '#e41e20', '#111827', '#fca5a5', 'solid', '#e41e20', '#111827', undefined, 'eagle', '#111827'],
  ['AD', 'Andorra', 'Europe', '#10069f', '#fedd00', '#d50032', 'v3', '#10069f', '#fedd00', '#d50032', 'shield', '#d50032'],
  ['AT', 'Austria', 'Europe', '#ed2939', '#ffffff', '#fda4af', 'h3', '#ed2939', '#ffffff', '#ed2939', 'none'],
  ['BY', 'Belarus', 'Europe', '#c8313e', '#4aa657', '#fda4af', 'h2', '#c8313e', '#4aa657'],
  ['BE', 'Belgium', 'Europe', '#fdda24', '#ef3340', '#fef08a', 'v3', '#111827', '#fdda24', '#ef3340', 'none'],
  ['BA', 'Bosnia & Herzegovina', 'Europe', '#002395', '#fecb00', '#93c5fd', 'diagonal', '#002395', '#fecb00', '#002395', 'stars_canton', '#ffffff'],
  ['BG', 'Bulgaria', 'Europe', '#00966e', '#d62612', '#86efac', 'h3', '#ffffff', '#00966e', '#d62612', 'none'],
  ['HR', 'Croatia', 'Europe', '#171796', '#ff0000', '#93c5fd', 'h3', '#ff0000', '#ffffff', '#171796', 'shield', '#ff0000'],
  ['CZ', 'Czechia', 'Europe', '#11457e', '#d7141a', '#60a5fa', 'chevron', '#ffffff', '#d7141a', '#11457e', 'none'],
  ['DK', 'Denmark', 'Europe', '#c8102e', '#ffffff', '#fda4af', 'nordic', '#c8102e', '#ffffff'],
  ['EE', 'Estonia', 'Europe', '#0072ce', '#111827', '#7dd3fc', 'h3', '#0072ce', '#111827', '#ffffff', 'none'],
  ['FI', 'Finland', 'Europe', '#003580', '#ffffff', '#60a5fa', 'nordic', '#ffffff', '#003580'],
  ['FR', 'France', 'Europe', '#0055a4', '#ef4135', '#60a5fa', 'v3', '#0055a4', '#ffffff', '#ef4135', 'none'],
  ['DE', 'Germany', 'Europe', '#dd0000', '#ffce00', '#fde047', 'h3', '#111827', '#dd0000', '#ffce00', 'none'],
  ['GR', 'Greece', 'Europe', '#0d5eaf', '#ffffff', '#7dd3fc', 'canton', '#0d5eaf', '#ffffff', undefined, 'none', '#ffffff', '#0d5eaf', 9],
  ['HU', 'Hungary', 'Europe', '#436f4d', '#cd2a3e', '#86efac', 'h3', '#cd2a3e', '#ffffff', '#436f4d', 'none'],
  ['IS', 'Iceland', 'Europe', '#02529c', '#dc1e35', '#60a5fa', 'nordic', '#02529c', '#dc1e35', '#ffffff'],
  ['IE', 'Ireland', 'Europe', '#169b62', '#ff883e', '#86efac', 'v3', '#169b62', '#ffffff', '#ff883e', 'none'],
  ['IT', 'Italy', 'Europe', '#009246', '#ce2b37', '#86efac', 'v3', '#009246', '#ffffff', '#ce2b37', 'none'],
  ['LV', 'Latvia', 'Europe', '#9e3039', '#ffffff', '#fda4af', 'h3', '#9e3039', '#ffffff', '#9e3039', 'none'],
  ['LI', 'Liechtenstein', 'Europe', '#002b7f', '#ce1126', '#93c5fd', 'h2', '#002b7f', '#ce1126', undefined, 'shield', '#ffd700'],
  ['LT', 'Lithuania', 'Europe', '#fdb913', '#006a44', '#c1272d', 'h3', '#fdb913', '#006a44', '#c1272d', 'none'],
  ['LU', 'Luxembourg', 'Europe', '#00a1de', '#ed2939', '#7dd3fc', 'h3', '#ed2939', '#ffffff', '#00a1de', 'none'],
  ['MT', 'Malta', 'Europe', '#cf142b', '#ffffff', '#fda4af', 'v2', '#ffffff', '#cf142b', undefined, 'shield', '#94a3b8'],
  ['MD', 'Moldova', 'Europe', '#0046ae', '#ffd200', '#cc092f', 'v3', '#0046ae', '#ffd200', '#cc092f', 'shield', '#92400e'],
  ['MC', 'Monaco', 'Europe', '#ce1126', '#ffffff', '#fda4af', 'h2', '#ce1126', '#ffffff'],
  ['ME', 'Montenegro', 'Europe', '#c40308', '#d3ae3b', '#fde047', 'solid', '#c40308', '#d3ae3b', undefined, 'eagle', '#d3ae3b'],
  ['NL', 'Netherlands', 'Europe', '#21468b', '#ae1c28', '#60a5fa', 'h3', '#ae1c28', '#ffffff', '#21468b', 'none'],
  ['MK', 'North Macedonia', 'Europe', '#d20000', '#ffe600', '#fde047', 'solid', '#d20000', '#ffe600', undefined, 'sun', '#ffe600'],
  ['NO', 'Norway', 'Europe', '#ba0c2f', '#00205b', '#60a5fa', 'nordic', '#ba0c2f', '#00205b', '#ffffff'],
  ['PL', 'Poland', 'Europe', '#dc143c', '#ffffff', '#fda4af', 'h2', '#ffffff', '#dc143c'],
  ['PT', 'Portugal', 'Europe', '#006600', '#ff0000', '#ffcc00', 'v2', '#006600', '#ff0000', undefined, 'shield', '#ffcc00'],
  ['RO', 'Romania', 'Europe', '#002b7f', '#fcd116', '#ce1126', 'v3', '#002b7f', '#fcd116', '#ce1126', 'none'],
  ['RU', 'Russia', 'Europe', '#d52b1e', '#0039a6', '#fca5a5', 'h3', '#ffffff', '#0039a6', '#d52b1e', 'none'],
  ['SM', 'San Marino', 'Europe', '#5eb6e4', '#ffffff', '#bae6fd', 'h2', '#ffffff', '#5eb6e4', undefined, 'shield', '#facc15'],
  ['RS', 'Serbia', 'Europe', '#c6363c', '#0c4076', '#fca5a5', 'h3', '#c6363c', '#0c4076', '#ffffff', 'shield', '#facc15'],
  ['SK', 'Slovakia', 'Europe', '#0b4ea2', '#ee1c25', '#60a5fa', 'h3', '#ffffff', '#0b4ea2', '#ee1c25', 'shield', '#ee1c25'],
  ['SI', 'Slovenia', 'Europe', '#005da4', '#ed1c24', '#60a5fa', 'h3', '#ffffff', '#005da4', '#ed1c24', 'shield', '#005da4'],
  ['ES', 'Spain', 'Europe', '#aa151b', '#f1bf00', '#fde047', 'h3', '#aa151b', '#f1bf00', '#aa151b', 'shield', '#aa151b'],
  ['SE', 'Sweden', 'Europe', '#006aa7', '#fecc02', '#fde047', 'nordic', '#006aa7', '#fecc02'],
  ['CH', 'Switzerland', 'Europe', '#da291c', '#ffffff', '#fda4af', 'cross', '#da291c', '#ffffff'],
  ['UA', 'Ukraine', 'Europe', '#0057b7', '#ffd700', '#fde047', 'h2', '#0057b7', '#ffd700'],
  ['GB', 'United Kingdom', 'Europe', '#012169', '#c8102e', '#60a5fa', 'saltire', '#012169', '#c8102e', '#ffffff'],
  ['VA', 'Vatican City', 'Europe', '#ffe000', '#ffffff', '#fef08a', 'v2', '#ffe000', '#ffffff', undefined, 'shield', '#d97706'],

  // Americas
  ['AG', 'Antigua & Barbuda', 'Americas', '#ce1126', '#0072c6', '#fcd116', 'chevron', '#111827', '#0072c6', '#ce1126', 'sun', '#fcd116'],
  ['AR', 'Argentina', 'Americas', '#74acdf', '#ffffff', '#f6b40e', 'h3', '#74acdf', '#ffffff', '#74acdf', 'sun', '#f6b40e'],
  ['BS', 'Bahamas', 'Americas', '#00778b', '#ffc72c', '#67e8f9', 'chevron', '#00778b', '#ffc72c', '#111827', 'none'],
  ['BB', 'Barbados', 'Americas', '#00267f', '#ffc726', '#93c5fd', 'v3', '#00267f', '#ffc726', '#00267f', 'shield', '#111827'],
  ['BZ', 'Belize', 'Americas', '#171696', '#d90f19', '#93c5fd', 'h3', '#d90f19', '#171696', '#d90f19', 'disc', '#ffffff'],
  ['BO', 'Bolivia', 'Americas', '#d52b1e', '#f9e300', '#007934', 'h3', '#d52b1e', '#f9e300', '#007934', 'shield', '#f9e300'],
  ['BR', 'Brazil', 'Americas', '#009c3b', '#ffdf00', '#4ade80', 'solid', '#009c3b', '#ffdf00', undefined, 'diamond', '#ffdf00'],
  ['CA', 'Canada', 'Americas', '#d80621', '#ffffff', '#fda4af', 'v3', '#d80621', '#ffffff', '#d80621', 'maple', '#d80621'],
  ['CL', 'Chile', 'Americas', '#0039a6', '#d52b1e', '#60a5fa', 'canton', '#ffffff', '#d52b1e', undefined, 'star', '#ffffff', '#0039a6', 2],
  ['CO', 'Colombia', 'Americas', '#fcd116', '#003893', '#ce1126', 'h3', '#fcd116', '#003893', '#ce1126', 'none'],
  ['CR', 'Costa Rica', 'Americas', '#002b7f', '#ce1126', '#60a5fa', 'h3', '#002b7f', '#ce1126', '#002b7f', 'none'],
  ['CU', 'Cuba', 'Americas', '#002a8f', '#cf142b', '#60a5fa', 'chevron', '#002a8f', '#ffffff', '#cf142b', 'star', '#ffffff'],
  ['DM', 'Dominica', 'Americas', '#006b3f', '#fcd116', '#d41c30', 'cross', '#006b3f', '#fcd116', '#111827', 'disc', '#d41c30'],
  ['DO', 'Dominican Republic', 'Americas', '#002d62', '#ce1126', '#60a5fa', 'cross', '#002d62', '#ffffff', '#ce1126', 'shield', '#fcd116'],
  ['EC', 'Ecuador', 'Americas', '#ffdd00', '#034ea2', '#ed1c24', 'h3', '#ffdd00', '#034ea2', '#ed1c24', 'shield', '#92400e'],
  ['SV', 'El Salvador', 'Americas', '#0f47af', '#ffffff', '#60a5fa', 'h3', '#0f47af', '#ffffff', '#0f47af', 'shield', '#facc15'],
  ['GD', 'Grenada', 'Americas', '#ce1126', '#fcd116', '#007a5e', 'saltire', '#007a5e', '#fcd116', '#ce1126', 'star', '#fcd116'],
  ['GT', 'Guatemala', 'Americas', '#4997d0', '#ffffff', '#7dd3fc', 'v3', '#4997d0', '#ffffff', '#4997d0', 'shield', '#22c55e'],
  ['GY', 'Guyana', 'Americas', '#009e49', '#fcd116', '#ce1126', 'chevron', '#009e49', '#fcd116', '#ce1126', 'none'],
  ['HT', 'Haiti', 'Americas', '#00209f', '#d21034', '#60a5fa', 'h2', '#00209f', '#d21034', undefined, 'shield', '#ffffff'],
  ['HN', 'Honduras', 'Americas', '#00bce4', '#ffffff', '#7dd3fc', 'h3', '#00bce4', '#ffffff', '#00bce4', 'star', '#00bce4'],
  ['JM', 'Jamaica', 'Americas', '#009b3a', '#fed100', '#86efac', 'saltire', '#009b3a', '#fed100', '#111827'],
  ['MX', 'Mexico', 'Americas', '#006847', '#ce1126', '#4ade80', 'v3', '#006847', '#ffffff', '#ce1126', 'eagle', '#78350f'],
  ['NI', 'Nicaragua', 'Americas', '#0067c6', '#ffffff', '#7dd3fc', 'h3', '#0067c6', '#ffffff', '#0067c6', 'shield', '#facc15'],
  ['PA', 'Panama', 'Americas', '#005293', '#d21034', '#60a5fa', 'canton', '#ffffff', '#005293', undefined, 'star', '#d21034', '#ffffff', 2],
  ['PY', 'Paraguay', 'Americas', '#d52b1e', '#0038a8', '#fda4af', 'h3', '#d52b1e', '#ffffff', '#0038a8', 'disc', '#facc15'],
  ['PE', 'Peru', 'Americas', '#d91023', '#ffffff', '#fda4af', 'v3', '#d91023', '#ffffff', '#d91023', 'none'],
  ['KN', 'Saint Kitts & Nevis', 'Americas', '#009e49', '#ce1126', '#fcd116', 'diagonal', '#009e49', '#ce1126', '#111827', 'star', '#ffffff'],
  ['LC', 'Saint Lucia', 'Americas', '#66ccff', '#fcd116', '#bae6fd', 'solid', '#66ccff', '#fcd116', undefined, 'diamond', '#111827'],
  ['VC', 'St. Vincent & Grenadines', 'Americas', '#0072c6', '#fcd116', '#009e60', 'v3', '#0072c6', '#fcd116', '#009e60', 'diamond', '#009e60'],
  ['SR', 'Suriname', 'Americas', '#377e3f', '#b40a2d', '#ecc81d', 'h3', '#377e3f', '#b40a2d', '#377e3f', 'star', '#ecc81d'],
  ['TT', 'Trinidad & Tobago', 'Americas', '#ce1126', '#111827', '#fda4af', 'diagonal', '#ce1126', '#ce1126', '#111827'],
  ['US', 'United States', 'Americas', '#1d4ed8', '#b22234', '#93c5fd', 'canton', '#b22234', '#ffffff', undefined, 'stars_canton', '#ffffff', '#3c3b6e', 13],
  ['UY', 'Uruguay', 'Americas', '#0038a8', '#ffffff', '#fcd116', 'canton', '#ffffff', '#0038a8', undefined, 'sun', '#fcd116', '#ffffff', 9],
  ['VE', 'Venezuela', 'Americas', '#ffcc00', '#00247d', '#cf142b', 'h3', '#ffcc00', '#00247d', '#cf142b', 'star', '#ffffff'],

  // Africa
  ['DZ', 'Algeria', 'Africa', '#006233', '#d21034', '#4ade80', 'v2', '#006233', '#ffffff', undefined, 'crescent', '#d21034'],
  ['AO', 'Angola', 'Africa', '#cc092f', '#111827', '#ffcb00', 'h2', '#cc092f', '#111827', undefined, 'chakra', '#ffcb00'],
  ['BJ', 'Benin', 'Africa', '#008751', '#fcd116', '#e8112d', 'v2', '#008751', '#fcd116', '#e8112d'],
  ['BW', 'Botswana', 'Africa', '#6da9d2', '#111827', '#bae6fd', 'h3', '#6da9d2', '#111827', '#6da9d2', 'none'],
  ['BF', 'Burkina Faso', 'Africa', '#ef2b2d', '#009e49', '#fcd116', 'h2', '#ef2b2d', '#009e49', undefined, 'star', '#fcd116'],
  ['BI', 'Burundi', 'Africa', '#ce1126', '#1eb53a', '#86efac', 'saltire', '#ce1126', '#ffffff', '#1eb53a', 'star6', '#ce1126'],
  ['CV', 'Cabo Verde', 'Africa', '#003893', '#cf2027', '#f7d116', 'h3', '#003893', '#cf2027', '#003893', 'star', '#f7d116'],
  ['CM', 'Cameroon', 'Africa', '#007a5e', '#ce1126', '#fcd116', 'v3', '#007a5e', '#ce1126', '#fcd116', 'star', '#fcd116'],
  ['CF', 'Central African Rep.', 'Africa', '#003082', '#d21034', '#ffce00', 'h3', '#003082', '#ffffff', '#289728', 'star', '#ffce00'],
  ['TD', 'Chad', 'Africa', '#002664', '#fecb00', '#c60c30', 'v3', '#002664', '#fecb00', '#c60c30', 'none'],
  ['KM', 'Comoros', 'Africa', '#3d8e33', '#ffc61e', '#ce1126', 'chevron', '#ffc61e', '#3a75c4', '#3d8e33', 'crescent', '#ffffff'],
  ['CG', 'Congo', 'Africa', '#009543', '#fbde4a', '#dc241f', 'diagonal', '#009543', '#dc241f', '#fbde4a'],
  ['CD', 'DR Congo', 'Africa', '#007fff', '#ce1021', '#f7d618', 'diagonal', '#007fff', '#007fff', '#ce1021', 'star', '#f7d618'],
  ['CI', "Côte d'Ivoire", 'Africa', '#f77f00', '#009e60', '#fed7aa', 'v3', '#f77f00', '#ffffff', '#009e60', 'none'],
  ['DJ', 'Djibouti', 'Africa', '#6ab2e7', '#12ad2b', '#bae6fd', 'chevron', '#6ab2e7', '#12ad2b', '#ffffff', 'star', '#d7141a'],
  ['EG', 'Egypt', 'Africa', '#ce1126', '#c09300', '#fca5a5', 'h3', '#ce1126', '#ffffff', '#111827', 'eagle', '#c09300'],
  ['GQ', 'Equatorial Guinea', 'Africa', '#3e9a00', '#0073ce', '#e32118', 'chevron', '#3e9a00', '#e32118', '#0073ce', 'maple', '#3e9a00'],
  ['ER', 'Eritrea', 'Africa', '#ea0437', '#12ad2b', '#4189dd', 'chevron', '#12ad2b', '#4189dd', '#ea0437', 'shield', '#ffc726'],
  ['SZ', 'Eswatini', 'Africa', '#3e5eb9', '#b10c0c', '#ffd900', 'h3', '#3e5eb9', '#b10c0c', '#3e5eb9', 'shield', '#ffffff'],
  ['ET', 'Ethiopia', 'Africa', '#078930', '#fcdd09', '#da121a', 'h3', '#078930', '#fcdd09', '#da121a', 'star', '#0f47af'],
  ['GA', 'Gabon', 'Africa', '#009e60', '#fcd116', '#3a75c4', 'h3', '#009e60', '#fcd116', '#3a75c4', 'none'],
  ['GM', 'Gambia', 'Africa', '#ce1126', '#0c1c8c', '#3a7728', 'h3', '#ce1126', '#0c1c8c', '#3a7728', 'none'],
  ['GH', 'Ghana', 'Africa', '#ce1126', '#fcd116', '#006b3f', 'h3', '#ce1126', '#fcd116', '#006b3f', 'star', '#111827'],
  ['GN', 'Guinea', 'Africa', '#ce1126', '#fcd116', '#009460', 'v3', '#ce1126', '#fcd116', '#009460', 'none'],
  ['GW', 'Guinea-Bissau', 'Africa', '#ce1126', '#fcd116', '#009e49', 'v2', '#ce1126', '#fcd116', '#009e49', 'star', '#111827'],
  ['KE', 'Kenya', 'Africa', '#bb0000', '#006600', '#fca5a5', 'h3', '#111827', '#bb0000', '#006600', 'shield', '#ffffff'],
  ['LS', 'Lesotho', 'Africa', '#00209f', '#009543', '#60a5fa', 'h3', '#00209f', '#ffffff', '#009543', 'shield', '#111827'],
  ['LR', 'Liberia', 'Africa', '#bf0a30', '#002868', '#fda4af', 'canton', '#bf0a30', '#ffffff', undefined, 'star', '#ffffff', '#002868', 11],
  ['LY', 'Libya', 'Africa', '#e70013', '#239e46', '#86efac', 'h3', '#e70013', '#111827', '#239e46', 'crescent', '#ffffff'],
  ['MG', 'Madagascar', 'Africa', '#fc3d32', '#007e3a', '#86efac', 'v2', '#ffffff', '#fc3d32', '#007e3a'],
  ['MW', 'Malawi', 'Africa', '#ce1126', '#339e35', '#fca5a5', 'h3', '#111827', '#ce1126', '#339e35', 'sun', '#ce1126'],
  ['ML', 'Mali', 'Africa', '#14b53a', '#fcd116', '#ce1126', 'v3', '#14b53a', '#fcd116', '#ce1126', 'none'],
  ['MR', 'Mauritania', 'Africa', '#00a95c', '#ffd700', '#86efac', 'h3', '#d01c1f', '#00a95c', '#d01c1f', 'crescent', '#ffd700'],
  ['MU', 'Mauritius', 'Africa', '#ea2839', '#1a206d', '#ffd500', 'h3', '#ea2839', '#1a206d', '#00a551', 'none'],
  ['MA', 'Morocco', 'Africa', '#c1272d', '#006233', '#fca5a5', 'solid', '#c1272d', '#006233', undefined, 'star', '#006233'],
  ['MZ', 'Mozambique', 'Africa', '#007168', '#d21034', '#fce100', 'chevron', '#007168', '#fce100', '#d21034', 'star', '#fce100'],
  ['NA', 'Namibia', 'Africa', '#003580', '#d21034', '#009543', 'diagonal', '#003580', '#009543', '#d21034', 'sun', '#ffce00'],
  ['NE', 'Niger', 'Africa', '#e05206', '#0db02b', '#fdba74', 'h3', '#e05206', '#ffffff', '#0db02b', 'disc', '#e05206'],
  ['NG', 'Nigeria', 'Africa', '#008751', '#ffffff', '#4ade80', 'v3', '#008751', '#ffffff', '#008751', 'none'],
  ['RW', 'Rwanda', 'Africa', '#00a1de', '#fad201', '#20603d', 'h3', '#00a1de', '#fad201', '#20603d', 'sun', '#e5be01'],
  ['ST', 'São Tomé & Príncipe', 'Africa', '#12ad2b', '#ffce00', '#d21034', 'chevron', '#12ad2b', '#ffce00', '#d21034', 'star', '#111827'],
  ['SN', 'Senegal', 'Africa', '#00853f', '#fdef42', '#e31b23', 'v3', '#00853f', '#fdef42', '#e31b23', 'star', '#00853f'],
  ['SC', 'Seychelles', 'Africa', '#003f87', '#d62828', '#fcd856', 'diagonal', '#003f87', '#007a3d', '#d62828'],
  ['SL', 'Sierra Leone', 'Africa', '#1eb53a', '#0072c6', '#86efac', 'h3', '#1eb53a', '#ffffff', '#0072c6', 'none'],
  ['SO', 'Somalia', 'Africa', '#4189dd', '#ffffff', '#93c5fd', 'solid', '#4189dd', '#ffffff', undefined, 'star', '#ffffff'],
  ['ZA', 'South Africa', 'Africa', '#007a4d', '#ffb612', '#4ade80', 'chevron', '#e03c31', '#001489', '#007a4d', 'none'],
  ['SS', 'South Sudan', 'Africa', '#0f47af', '#da121a', '#078930', 'chevron', '#111827', '#078930', '#0f47af', 'star', '#fcdd09'],
  ['SD', 'Sudan', 'Africa', '#d21034', '#007229', '#fca5a5', 'chevron', '#d21034', '#111827', '#007229', 'none'],
  ['TZ', 'Tanzania', 'Africa', '#1eb53a', '#00a3dd', '#fcd116', 'diagonal', '#1eb53a', '#00a3dd', '#111827'],
  ['TG', 'Togo', 'Africa', '#006a4e', '#ffce00', '#d21034', 'canton', '#006a4e', '#ffce00', undefined, 'star', '#ffffff', '#d21034', 5],
  ['TN', 'Tunisia', 'Africa', '#e70013', '#ffffff', '#fda4af', 'solid', '#e70013', '#ffffff', undefined, 'crescent', '#e70013'],
  ['UG', 'Uganda', 'Africa', '#fcdc04', '#d90000', '#fef08a', 'h3', '#111827', '#fcdc04', '#d90000', 'disc', '#ffffff'],
  ['ZM', 'Zambia', 'Africa', '#198a00', '#ef7d00', '#4ade80', 'solid', '#198a00', '#ef7d00', undefined, 'eagle', '#ef7d00'],
  ['ZW', 'Zimbabwe', 'Africa', '#006400', '#ffd200', '#d40000', 'chevron', '#006400', '#ffd200', '#ffffff', 'star', '#d40000'],

  // Oceania
  ['AU', 'Australia', 'Oceania', '#00008b', '#ff0000', '#60a5fa', 'canton', '#00008b', '#00008b', undefined, 'stars_canton', '#ffffff', '#012169', 1],
  ['FJ', 'Fiji', 'Oceania', '#68bfe5', '#002868', '#bae6fd', 'canton', '#68bfe5', '#68bfe5', undefined, 'shield', '#ce1126', '#012169', 1],
  ['KI', 'Kiribati', 'Oceania', '#ce1126', '#003f87', '#fcd116', 'h2', '#ce1126', '#003f87', undefined, 'sun', '#fcd116'],
  ['MH', 'Marshall Islands', 'Oceania', '#003893', '#dd7500', '#93c5fd', 'diagonal', '#003893', '#003893', '#dd7500', 'sun', '#ffffff'],
  ['FM', 'Micronesia', 'Oceania', '#75b2dd', '#ffffff', '#bae6fd', 'solid', '#75b2dd', '#ffffff', undefined, 'stars_canton', '#ffffff'],
  ['NR', 'Nauru', 'Oceania', '#002b7f', '#ffc61e', '#93c5fd', 'h3', '#002b7f', '#ffc61e', '#002b7f', 'star', '#ffffff'],
  ['NZ', 'New Zealand', 'Oceania', '#00247d', '#cc142b', '#60a5fa', 'canton', '#00247d', '#00247d', undefined, 'stars_canton', '#cc142b', '#012169', 1],
  ['PW', 'Palau', 'Oceania', '#0085ca', '#ffd100', '#7dd3fc', 'solid', '#0085ca', '#ffd100', undefined, 'disc', '#ffd100'],
  ['PG', 'Papua New Guinea', 'Oceania', '#ce1126', '#111827', '#fcd116', 'diagonal', '#111827', '#ce1126', '#ce1126', 'eagle', '#fcd116'],
  ['WS', 'Samoa', 'Oceania', '#ce1126', '#002b7f', '#fca5a5', 'canton', '#ce1126', '#ce1126', undefined, 'stars_canton', '#ffffff', '#002b7f', 1],
  ['SB', 'Solomon Islands', 'Oceania', '#0051ba', '#215b33', '#fcd116', 'diagonal', '#0051ba', '#215b33', '#fcd116', 'stars_canton', '#ffffff'],
  ['TO', 'Tonga', 'Oceania', '#c10000', '#ffffff', '#fda4af', 'canton', '#c10000', '#c10000', undefined, 'shield', '#c10000', '#ffffff', 1],
  ['TV', 'Tuvalu', 'Oceania', '#009cde', '#fedd00', '#7dd3fc', 'canton', '#009cde', '#009cde', undefined, 'stars_canton', '#fedd00', '#012169', 1],
  ['VU', 'Vanuatu', 'Oceania', '#d21034', '#009543', '#fdce12', 'chevron', '#d21034', '#009543', '#111827', 'disc', '#fdce12'],
];

export const COUNTRIES: CountryPreset[] = RAW_COUNTRIES.map(
  ([iso, name, region, primary, secondary, highlight, pattern, c1, c2, c3, emblem, emblemColor, cantonColor, stripes]): CountryPreset => ({
    iso,
    name,
    region,
    primary,
    secondary,
    highlight,
    flag: {
      pattern,
      colors: c3 ? [c1, c2, c3] : [c1, c2],
      emblem: emblem ?? 'none',
      emblemColor,
      cantonColor,
      stripes,
    },
  })
).sort((a, b) => a.name.localeCompare(b.name));

export const COUNTRY_BY_ISO: Record<string, CountryPreset> = Object.fromEntries(
  COUNTRIES.map((c) => [c.iso, c])
);

export function countryToFactionTheme(countryOrIso: CountryPreset | string): FactionTheme {
  const country =
    typeof countryOrIso === 'string'
      ? COUNTRY_BY_ISO[countryOrIso.toUpperCase()]
      : countryOrIso;
  if (!country) return DEFAULT_FACTION_THEMES.blue;

  const armorPalette = COUNTRY_ARMOR_PALETTES[country.iso] ?? DEFAULT_TACTICAL_ARMOR;
  const base = buildFactionTheme(
    `country:${country.iso}`,
    country.name,
    country.primary,
    country.highlight,
    armorPalette
  );
  return {
    ...base,
    highlight: country.highlight,
    visor: country.highlight,
  };
}

export function getCountryByThemeId(themeId: string): CountryPreset | undefined {
  if (!themeId) return undefined;
  if (themeId.startsWith('country:')) {
    return COUNTRY_BY_ISO[themeId.slice(8).toUpperCase()];
  }
  return COUNTRY_BY_ISO[themeId.toUpperCase()];
}

export function searchCountries(query: string, region?: CountryRegion | 'All'): CountryPreset[] {
  const q = query.trim().toLowerCase();
  return COUNTRIES.filter((c) => {
    if (region && region !== 'All' && c.region !== region) return false;
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.iso.toLowerCase().includes(q) ||
      c.region.toLowerCase().includes(q)
    );
  });
}

// ============================================================================
// Production Studio Scenario / Theater Selector Presets
// ============================================================================

export type ProductionTheaterId =
  | 'global_custom'
  | 'ladakh'
  | 'hormuz'
  | 'taiwan'
  | 'eastern_europe'
  | 'red_sea'
  | 'arctic'
  | 'korean_peninsula';

export interface ProductionTheaterDef {
  id: ProductionTheaterId;
  label: string;
  shortLabel: string;
  scenarioId: ScenarioId;
  defaultBlueIso?: string;
  defaultRedIso?: string;
  promptHint: string;
  mapHeader: string;
}

export const PRODUCTION_THEATERS: ProductionTheaterDef[] = [
  {
    id: 'global_custom',
    label: 'Global / Custom',
    shortLabel: 'Global',
    scenarioId: 'city_skyline',
    promptHint: 'Global flashpoint crisis escalation',
    mapHeader: 'GLOBAL THEATER · STRATEGIC OVERVIEW',
  },
  {
    id: 'ladakh',
    label: 'Ladakh',
    shortLabel: 'Ladakh',
    scenarioId: 'ladakh',
    defaultBlueIso: 'IN',
    defaultRedIso: 'CN',
    promptHint: 'Ladakh 4,900m ridge flashpoint: armored brigades clash along the LAC',
    mapHeader: 'LADAKH SECTOR · LINE OF ACTUAL CONTROL',
  },
  {
    id: 'hormuz',
    label: 'Hormuz',
    shortLabel: 'Hormuz',
    scenarioId: 'hormuz',
    defaultBlueIso: 'US',
    defaultRedIso: 'IR',
    promptHint: 'Strait of Hormuz chokepoint standoff: tanker blockade and naval escorts',
    mapHeader: 'STRAIT OF HORMUZ · MARITIME CHOKEPOINT',
  },
  {
    id: 'taiwan',
    label: 'Taiwan Strait',
    shortLabel: 'Taiwan',
    scenarioId: 'taiwan',
    defaultBlueIso: 'TW',
    defaultRedIso: 'CN',
    promptHint: 'Taiwan Strait crisis: air intercepts, coastal missiles, and amphibious buildup',
    mapHeader: 'TAIWAN STRAIT · MEDIAN LINE',
  },
  {
    id: 'eastern_europe',
    label: 'Eastern Europe',
    shortLabel: 'E. Europe',
    scenarioId: 'city_skyline',
    defaultBlueIso: 'UA',
    defaultRedIso: 'RU',
    promptHint: 'Eastern European frontline clash: artillery duels, drones, and winter armor push',
    mapHeader: 'EASTERN EUROPE · FRONTIER CORRIDOR',
  },
  {
    id: 'red_sea',
    label: 'Red Sea',
    shortLabel: 'Red Sea',
    scenarioId: 'hormuz',
    defaultBlueIso: 'US',
    defaultRedIso: 'YE',
    promptHint: 'Red Sea shipping lane crisis: anti-ship missiles and destroyer air defense',
    mapHeader: 'BAB EL-MANDEB · RED SEA CORRIDOR',
  },
  {
    id: 'arctic',
    label: 'Arctic',
    shortLabel: 'Arctic',
    scenarioId: 'antarctica',
    defaultBlueIso: 'NO',
    defaultRedIso: 'RU',
    promptHint: 'High North Arctic standoff: icebreaker corridors, submarines, and radar stations',
    mapHeader: 'ARCTIC CIRCLE · HIGH NORTH CORRIDOR',
  },
  {
    id: 'korean_peninsula',
    label: 'Korean Peninsula',
    shortLabel: 'Korea',
    scenarioId: 'taiwan',
    defaultBlueIso: 'KR',
    defaultRedIso: 'KP',
    promptHint: 'Korean Peninsula DMZ escalation: artillery readiness and missile defense scramble',
    mapHeader: 'KOREAN PENINSULA · 38TH PARALLEL',
  },
];

export function getProductionTheater(id: ProductionTheaterId): ProductionTheaterDef {
  return PRODUCTION_THEATERS.find((t) => t.id === id) ?? PRODUCTION_THEATERS[0];
}

export const NATO_FLAG_DESCRIPTOR: FlagDescriptor = {
  pattern: 'solid',
  colors: ['#003399', '#ffffff'],
  emblem: 'nato_compass',
  emblemColor: '#ffffff',
};

const FACTION_ALIAS_TO_ISO: Record<string, string> = {
  INDIA: 'IN',
  IN: 'IN',
  IND: 'IN',
  PAKISTAN: 'PK',
  PK: 'PK',
  PAK: 'PK',
  USA: 'US',
  US: 'US',
  'U.S.': 'US',
  'U.S.A.': 'US',
  AMERICA: 'US',
  UNITED_STATES: 'US',
  'UNITED STATES': 'US',
  CHINA: 'CN',
  CN: 'CN',
  CHN: 'CN',
  PRC: 'CN',
  TAIWAN: 'TW',
  TW: 'TW',
  TWN: 'TW',
  ROC: 'TW',
  RUSSIA: 'RU',
  RU: 'RU',
  RUS: 'RU',
  UKRAINE: 'UA',
  UA: 'UA',
  UKR: 'UA',
  ISRAEL: 'IL',
  ISR: 'IL',
  IRAN: 'IR',
  IRN: 'IR',
  UK: 'GB',
  GBR: 'GB',
  BRITAIN: 'GB',
  GREAT_BRITAIN: 'GB',
  UNITED_KINGDOM: 'GB',
  JAPAN: 'JP',
  JPN: 'JP',
  FRANCE: 'FR',
  FRA: 'FR',
  GERMANY: 'DE',
  DEU: 'DE',
  TURKEY: 'TR',
  TURKIYE: 'TR',
  TUR: 'TR',
  SAUDI_ARABIA: 'SA',
  SAU: 'SA',
  UAE: 'AE',
  AUSTRALIA: 'AU',
  AUS: 'AU',
  CANADA: 'CA',
  CAN: 'CA',
  NORTH_KOREA: 'KP',
  PRK: 'KP',
  SOUTH_KOREA: 'KR',
  KOR: 'KR',
};

export function resolveFactionTheme(input: string): FactionTheme | undefined {
  const raw = input.trim();
  if (!raw) return undefined;
  const upper = raw.toUpperCase().replace(/\s+/g, ' ');
  const keyNorm = upper.replace(/[\s-]+/g, '_');

  if (keyNorm === 'NATO') {
    return FACTION_PRESETS.find((p) => p.id === 'nato');
  }
  if (keyNorm === 'CYAN' || keyNorm === 'CYAN_GOLD' || keyNorm === 'CYAN_/_GOLD') {
    return FACTION_PRESETS[0];
  }
  if (keyNorm === 'CRIMSON' || keyNorm === 'RED') {
    return FACTION_PRESETS[1];
  }

  const presetMatch = FACTION_PRESETS.find(
    (p) => p.id.toUpperCase() === keyNorm || p.name.toUpperCase() === upper,
  );
  if (presetMatch) return presetMatch;

  if (raw.startsWith('country:')) {
    const c = COUNTRY_BY_ISO[raw.slice(8).toUpperCase()];
    if (c) return countryToFactionTheme(c);
  }

  const mappedIso = FACTION_ALIAS_TO_ISO[keyNorm] ?? FACTION_ALIAS_TO_ISO[upper];
  if (mappedIso && COUNTRY_BY_ISO[mappedIso]) {
    return countryToFactionTheme(COUNTRY_BY_ISO[mappedIso]);
  }

  if (COUNTRY_BY_ISO[upper]) {
    return countryToFactionTheme(COUNTRY_BY_ISO[upper]);
  }

  const byName = COUNTRIES.find((c) => c.name.toUpperCase() === upper);
  if (byName) return countryToFactionTheme(byName);

  return undefined;
}

export function getFlagDescriptorForTheme(theme?: FactionTheme): FlagDescriptor | undefined {
  if (!theme) return undefined;
  if (theme.id === 'nato' || theme.name.toUpperCase() === 'NATO') {
    return NATO_FLAG_DESCRIPTOR;
  }
  return getCountryByThemeId(theme.id)?.flag;
}

export interface NamedFactionOption {
  key: string;
  label: string;
  theme: FactionTheme;
  flag?: FlagDescriptor;
}

export const NAMED_FACTION_OPTIONS: NamedFactionOption[] = [
  'INDIA',
  'PAKISTAN',
  'USA',
  'CHINA',
  'TAIWAN',
  'RUSSIA',
  'UKRAINE',
  'NATO',
  'CYAN',
  'CRIMSON',
].map((key) => {
  const theme = resolveFactionTheme(key) ?? DEFAULT_FACTION_THEMES.blue;
  const labelMap: Record<string, string> = {
    INDIA: 'India',
    PAKISTAN: 'Pakistan',
    USA: 'USA',
    CHINA: 'China',
    TAIWAN: 'Taiwan',
    RUSSIA: 'Russia',
    UKRAINE: 'Ukraine',
    NATO: 'NATO',
    CYAN: 'Cyan',
    CRIMSON: 'Crimson',
  };
  return {
    key,
    label: labelMap[key] ?? theme.name,
    theme,
    flag: getFlagDescriptorForTheme(theme),
  };
});

export function resolveProductionTheater(input: string): ProductionTheaterId | undefined {
  const upper = input.trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (!upper) return undefined;
  const exact = PRODUCTION_THEATERS.find(
    (t) =>
      t.id.toUpperCase() === upper ||
      t.label.toUpperCase().replace(/[\s-]+/g, '_') === upper ||
      t.shortLabel.toUpperCase().replace(/[\s-]+/g, '_') === upper,
  );
  if (exact) return exact.id;
  if (upper.includes('LADAKH') || upper.includes('GALWAN') || upper.includes('LAC')) return 'ladakh';
  if (upper.includes('HORMUZ') || upper.includes('PERSIAN')) return 'hormuz';
  if (upper.includes('TAIWAN') || upper.includes('STRAIT')) return 'taiwan';
  if (upper.includes('UKRAINE') || upper.includes('EUROPE') || upper.includes('DONBAS')) return 'eastern_europe';
  if (upper.includes('RED_SEA') || upper.includes('MANDEB') || upper.includes('YEMEN')) return 'red_sea';
  if (upper.includes('ARCTIC') || upper.includes('ANTARCTICA') || upper.includes('POLAR')) return 'arctic';
  if (upper.includes('KOREA') || upper.includes('DMZ')) return 'korean_peninsula';
  if (upper.includes('GLOBAL') || upper.includes('CUSTOM') || upper.includes('CITY')) return 'global_custom';
  return undefined;
}

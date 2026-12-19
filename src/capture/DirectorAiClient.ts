import {
  SCENE_CATALOG,
  SCENE_GENERATOR_CINEMA_GUIDE,
  applyEraGuardrails,
  getSceneById,
  inferSemanticCatalogSceneId,
  isSceneAllowedInEra,
  isSceneId,
  resolveOrComposeBeatScene,
  sanitizeSceneSpecForEra,
  type SceneId,
} from '../sim/sceneCatalog';
import type { HistoricalEra, ScenarioId, SceneSpec } from '../sim/types';
import type { ShotCue } from './ProductionRenderer';

/**
 * Director AI Client:
 * 1) Plans 8-beat vertical Shorts scripts targeting 44–47s via server-side /api/director/script
 *    (Gemini / optional Groq configured via server Secrets).
 * 2) Runs strict post-validation: 8–12 word concrete-stake Beat 1 hook, zero naval scenes on landlocked
 *    scenarios (ladakh, city_skyline), and zero medical/evac scenes on armor-rush narration.
 * 3) Generates per-beat documentary voiceover via server-side /api/director/tts and auto-sizes beat durations.
 */

const TARGET_MIN_SEC = 44.0;
const TARGET_MAX_SEC = 47.0;
const TARGET_MID_SEC = 45.5;

export interface DirectorBeatInput {
  beat?: number;
  sceneId?: string;
  voText?: string;
  narration?: string;
  hookLabel?: string;
  durationSec?: number;
  cameraMode?: string;
  sceneSpec?: SceneSpec;
}

export interface DirectorPlan {
  shots: ShotCue[];
  source: 'groq' | 'gemini' | 'local';
  ttsSource: 'orus' | 'none';
  totalDurationSec: number;
  scenarioId?: ScenarioId;
  validationNotes: string[];
  note?: string;
  ttsError?: string;
}

export interface PlanOptions {
  scenarioId?: ScenarioId;
  era?: HistoricalEra;
  maxShots?: number;
  generateVoiceover?: boolean;
  voiceName?: string;
  onProgress?: (message: string, progress: number) => void;
}

const NAVAL_BLOCKED_RAW_IDS = new Set<string>([
  'SHIP_SINKING',
  'SIM_SHIP_SINKING',
  ...SCENE_CATALOG.filter((d) => d.group === 'NAVAL').map((d) => d.id),
  'CARRIER_CATAPULT',
  'FLEET_SORTIE_LINE',
  'SUB_SURFACE_TRANSIT',
  'MARITIME_WATER_CANNON',
  'PORT_BLOCKADE_YARD',
  'SUBSEA_CABLE_SEVER',
  'GPS_SPOOF_DRIFT',
]);

const MEDICAL_RAW_IDS = new Set<string>([
  'MEDIC_EVAC',
  'MEDIC_CPR_EVAC',
  'SIM_MEDIC_EVAC',
  'FIELD_HOSPITAL_TENT',
]);

const LANDLOCKED_BRIEF_RE =
  /\b(ladakh|galwan|himalaya\w*|pangong|karakoram|kashmir|siachen|tibet|delhi|kolkata|city_skyline|landlocked|highland|mountain pass|indo-gangetic|line of actual control)\b/i;

const MARITIME_BRIEF_RE =
  /\b(hormuz|taiwan|strait|ocean|naval|navy|fleet|carrier|submarine|torpedo|blockade|chokepoint|tanker|amphibious|maritime|sea lane)\b/i;

const ARMOR_RUSH_RE =
  /\b(tank|tanks|armor|armour|armored|armoured|column|brigade|convoy|ifv|mechanized|blitz|rollout|artillery|shelling|assault|push|advance|rush|panzer|battalion)\b/i;

const MEDICAL_RE =
  /\b(medic|medics|wounded|casualt\w*|triage|hospital|evacuat\w*|bleeding|surgeon|stretcher|cpr|injur\w*)\b/i;

const LAND_POOL_LADAKH: SceneId[] = [
  'FROZEN_RIDGE_AMBUSH',
  'MOUNTAIN_TROOP_COLUMN',
  'TANK_COLUMN_ROLLOUT',
  'HOWITZER_FIRING_BATTERY',
  'MORTAR_BARRAGE_GRID',
  'MLRS_POD_ELEVATE',
  'SAM_DISH_LOCK',
  'BORDER_PATROL_CLASH',
  'DOGFIGHT_FLARES',
  'VICTORY_OR_STALEMATE_MAP',
  'ARTILLERY_BATTERY_MARCH',
  'BURNING_WRECKAGE_DAWN',
];

const LAND_POOL_CITY: SceneId[] = [
  'AIR_RAID_SIREN_SPIN',
  'NIGHT_CURFEW_BLACKOUT',
  'SAM_DISH_LOCK',
  'BREACH_COUNTDOWN',
  'GRID_ARC_FLASH',
  'TICKER_FLASH_CRASH',
  'WAR_ROOM_TABLE_SLAM',
  'CEASEFIRE_TABLE_SIGNING',
  'AWACS_SWEEP',
  'BLACKHAWK_FAST_ROPE',
];

const GENERAL_POOL: SceneId[] = [
  'AWACS_SWEEP',
  'CARRIER_CATAPULT',
  'DOGFIGHT_FLARES',
  'CIWS_SPIN_UP',
  'TANK_COLUMN_ROLLOUT',
  'HOWITZER_FIRING_BATTERY',
  'WAR_ROOM_TABLE_SLAM',
  'BREAKING_NEWS_BROADCAST',
  'VICTORY_OR_STALEMATE_MAP',
];

const ARMOR_POOL: SceneId[] = [
  'TANK_COLUMN_ROLLOUT',
  'HOWITZER_FIRING_BATTERY',
  'MORTAR_BARRAGE_GRID',
  'MECH_IFV_CONVOY',
  'AUTOLOADER_CHAMBER',
  'RAIL_ARMOR_DEPLOYMENT',
  'MLRS_POD_ELEVATE',
  'BRIDGE_PONTOON_CROSSING',
];

const WWI_FALLBACK_POOL: SceneId[] = [
  'HOWITZER_FIRING_BATTERY',
  'MORTAR_BARRAGE_GRID',
  'TROOP_MARCH_MOBILIZATION',
  'TANK_COLUMN_ROLLOUT',
  'DOGFIGHT_FLARES',
  'BORDER_PATROL_CLASH',
  'RED_PHONE_HOTLINE',
  'EMERGENCY_CABINET_HUDDLE',
  'VICTORY_OR_STALEMATE_MAP',
];

const WWII_FALLBACK_POOL: SceneId[] = [
  'ARMORED_COLUMN_ADVANCE',
  'SAM_DISH_LOCK',
  'DOGFIGHT_FLARES',
  'HOWITZER_FIRING_BATTERY',
  'FIGHTER_WING_FLYPAST',
  'NAVAL_CARRIER_STRIKE_GROUP',
  'SILO_HATCH_UNSEAL',
  'EMERGENCY_CABINET_HUDDLE',
  'VICTORY_OR_STALEMATE_MAP',
];

const TRAILING_STOP_WORDS = new Set([
  'a',
  'across',
  'after',
  'an',
  'and',
  'as',
  'at',
  'before',
  'between',
  'by',
  'for',
  'from',
  'in',
  'into',
  'near',
  'of',
  'on',
  'or',
  'over',
  'the',
  'to',
  'toward',
  'under',
  'until',
  'with',
]);

export function isLandlockedScenario(scenarioId?: ScenarioId, brief = ''): boolean {
  if (scenarioId === 'ladakh' || scenarioId === 'city_skyline') return true;
  if (scenarioId === 'hormuz' || scenarioId === 'taiwan') return false;
  return LANDLOCKED_BRIEF_RE.test(brief) && !MARITIME_BRIEF_RE.test(brief);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function ensureTerminalPunctuation(text: string): string {
  const clean = text.trim().replace(/[,;:\-]+$/, '');
  if (!clean) return 'Heavy forces strike across the contested flashpoint before dawn.';
  return /[.!?]$/.test(clean) ? clean : `${clean}.`;
}

function buildBeatOneFallbackClause(
  sceneId: SceneId,
  scenarioId?: ScenarioId,
  brief = '',
  era: HistoricalEra = 'MODERN',
): string[] {
  if (era === 'WWI') {
    if (scenarioId === 'hormuz' || scenarioId === 'taiwan' || MARITIME_BRIEF_RE.test(brief)) {
      return ['Dreadnought', 'squadrons', 'and', 'torpedoes', 'clash', 'across', 'the', 'contested', 'sea', 'lane.'];
    }
    return ['At', 'dawn,', 'heavy', 'trench', 'howitzers', 'shatter', 'the', 'frozen', 'western', 'ridge', 'line.'];
  }
  if (era === 'WWII') {
    if (scenarioId === 'hormuz' || scenarioId === 'taiwan' || MARITIME_BRIEF_RE.test(brief)) {
      return ['Battleships', 'and', 'prop', 'squadrons', 'clash', 'across', 'the', 'contested', 'coastal', 'strait.'];
    }
    return ['At', '04:00,', 'heavy', 'armored', 'columns', 'roll', 'out', 'under', 'Flak', '88', 'fire.'];
  }
  if (scenarioId === 'ladakh' || /ladakh|galwan|ridge|mountain/i.test(brief)) {
    return ['At', '4,900', 'meters,', 'armored', 'columns', 'clash', 'across', 'the', 'frozen', 'ridge', 'pass.'];
  }
  if (scenarioId === 'city_skyline' || /city|delhi|kolkata|metro/i.test(brief)) {
    return ['Air-raid', 'sirens', 'scream', 'above', 'the', 'blacked-out', 'capital', 'as', 'interceptors', 'lock', 'targets.'];
  }
  if (scenarioId === 'hormuz' || /hormuz|tanker|strait/i.test(brief)) {
    return ['Warships', 'seal', 'the', 'narrow', 'oil', 'strait,', 'halting', 'global', 'tankers', 'at', 'gunpoint.'];
  }
  if (scenarioId === 'taiwan' || /taiwan|amphib|beach/i.test(brief)) {
    return ['Landing', 'craft', 'storm', 'contested', 'coastal', 'cliffs', 'under', 'heavy', 'radar-guided', 'missile', 'fire.'];
  }
  if (scenarioId === 'antarctica' || /antarctica|ice|polar/i.test(brief)) {
    return ['Forward', 'armor', 'races', 'across', 'the', 'frozen', 'shelf', 'to', 'seize', 'polar', 'radars.'];
  }
  const spec = getSceneById(sceneId);
  const words = spec.aiHint
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .split(/\s+/)
    .filter(Boolean);
  return ['At', '04:00,', ...words, 'before', 'rival', 'forces', 'seal', 'the', 'frontline.'];
}

/**
 * Enforces Beat 1 rule: strictly 8–12 words stating a concrete physical stake immediately,
 * stripping weak "What if / Imagine / Today we" openings.
 */
export function enforceBeatOneHook(
  rawText: string | undefined,
  brief: string,
  sceneId: SceneId,
  scenarioId?: ScenarioId,
  era: HistoricalEra = 'MODERN',
): string {
  let cleaned = (rawText ?? '').trim();
  cleaned = cleaned
    .replace(
      /^(?:what\s+would\s+happen\s+if|what\s+if|imagine(?:\s+(?:a\s+(?:world|scenario|situation|war)\s+where|if))?|in\s+this\s+video|today\s+we(?:'ll|\s+will)?\s+(?:see|look\s+at|explore)|welcome\s+back|let'?s\s+(?:see|imagine))\b[:,;\s]*/i,
      '',
    )
    .replace(/["“”]/g, '')
    .replace(/[.!?]+$/g, '')
    .trim();

  let tokens = cleaned.split(/\s+/).filter(Boolean);
  const padPool = buildBeatOneFallbackClause(sceneId, scenarioId, brief, era);

  if (tokens.length < 3) {
    tokens = [...padPool];
  } else if (tokens.length < 8) {
    tokens[tokens.length - 1] = tokens[tokens.length - 1].replace(/[.!?]+$/g, '');
    const tail = ['before', 'rival', 'forces', 'seal', 'the', 'border'];
    for (const w of tail) {
      if (tokens.length >= 9) break;
      tokens.push(w);
    }
    while (tokens.length < 8) {
      tokens.push(padPool[tokens.length % padPool.length].replace(/[.!?]+$/g, ''));
    }
  }

  if (tokens.length > 12) {
    let clauseEnd = -1;
    for (let i = 11; i >= 7; i--) {
      if (/[,;]$/.test(tokens[i])) {
        clauseEnd = i + 1;
        break;
      }
    }
    tokens = tokens.slice(0, clauseEnd > 0 ? clauseEnd : 12);
    while (tokens.length > 8 && TRAILING_STOP_WORDS.has(tokens[tokens.length - 1].toLowerCase().replace(/[^a-z]/g, ''))) {
      tokens.pop();
    }
  }

  const joined = tokens.join(' ').replace(/\s*[.!?]+\s*$/g, '');
  const capped = joined.charAt(0).toUpperCase() + joined.slice(1);
  return ensureTerminalPunctuation(capped);
}

function synthesizeDocumentaryLine(
  sceneId: SceneId,
  beatNum: number,
  brief: string,
  era: HistoricalEra = 'MODERN',
): string {
  const spec = getSceneById(sceneId);
  const topicWord =
    brief
      .trim()
      .split(/\s+/)
      .filter((w) => w.length > 3)[0]
      ?.replace(/[^a-zA-Z0-9-]/g, '') || 'the sector';
  const hint = spec.aiHint.trim().replace(/\.$/, '');
  const pressurePhrase =
    era === 'WWI'
      ? 'sustained artillery bombardment'
      : era === 'WWII'
        ? 'heavy flak and armor pressure'
        : 'heavy electronic pressure';
  const reconPhrase =
    era === 'WWI'
      ? 'biplane reconnaissance'
      : era === 'WWII'
        ? 'prop fighter reconnaissance'
        : 'continuous aerial reconnaissance';
  if (beatNum === 2) return `Within minutes across ${topicWord}, ${hint} to establish immediate forward fire superiority.`;
  if (beatNum === 3) return `As escalation widens, ${hint}, forcing commanders to commit reserve units immediately.`;
  if (beatNum === 4) return `Under ${pressurePhrase}, ${hint} along the primary supply corridor.`;
  if (beatNum === 5) return `Deep inside high command, ${hint} while front-line crews brace for counterfire.`;
  if (beatNum === 6) return `Supply lines tighten fast as ${hint} under ${reconPhrase}.`;
  if (beatNum === 7) return `With casualties climbing, ${hint} before both sides exhaust critical ammunition stocks.`;
  return `By dawn, ${hint}, locking a tense new frontline across the disputed border.`;
}

function estimateVoDuration(voText: string, beatIndex: number): number {
  const words = Math.max(6, countWords(voText));
  const raw = words / 2.6 + (beatIndex === 0 ? 0.5 : 0.75);
  return clamp(Number(raw.toFixed(2)), 3.8, 7.2);
}

export function normalizeRuntimeToTarget(
  durations: number[],
  minFloor: number[] = [],
): number[] {
  if (!durations.length) return [];
  const total = durations.reduce((a, b) => a + b, 0);
  if (total >= TARGET_MIN_SEC && total <= TARGET_MAX_SEC) {
    return durations.map((d) => Number(d.toFixed(2)));
  }

  // Only scale smoothly when shot count represents a full Short (7+ beats) or total exceeds ceiling;
  // for 8-beat plans this guarantees total sits inside [44.0, 47.0].
  const target = TARGET_MID_SEC;
  const scale = total > 0 ? target / total : 1;
  const scaled = durations.map((d, i) => {
    const floor = minFloor[i] ?? 2.6;
    const ceil = Math.max(floor, 8.8);
    return Number(clamp(d * scale, floor, ceil).toFixed(2));
  });

  // Fine-tune sum into [44.0, 47.0] without breaking any floor
  let sum = scaled.reduce((a, b) => a + b, 0);
  if (sum < TARGET_MIN_SEC || sum > TARGET_MAX_SEC) {
    const delta = Number((target - sum).toFixed(2));
    for (let pass = 0; pass < 3 && Math.abs(target - sum) > 0.05; pass++) {
      const remDelta = target - sum;
      const perBeat = remDelta / scaled.length;
      for (let i = 0; i < scaled.length; i++) {
        const floor = minFloor[i] ?? 2.6;
        const next = Number(clamp(scaled[i] + perBeat, floor, 9.5).toFixed(2));
        sum += next - scaled[i];
        scaled[i] = next;
      }
    }
    void delta;
  }
  return scaled.map((d) => Number(d.toFixed(2)));
}

function buildLocalBeats(
  brief: string,
  maxShots = 8,
  scenarioId?: ScenarioId,
  era: HistoricalEra = 'MODERN',
): DirectorBeatInput[] {
  const words = brief.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);
  const landlocked = isLandlockedScenario(scenarioId, brief);

  const allowedCatalog = SCENE_CATALOG.filter(
    (d) => !(landlocked && NAVAL_BLOCKED_RAW_IDS.has(d.id)) && isSceneAllowedInEra(d.id, era),
  );

  const scored = allowedCatalog.map((d) => {
    const hay = `${d.id} ${d.label} ${d.subtitle} ${d.aiHint}`.toLowerCase();
    let score = 0;
    for (const w of words) {
      if (hay.includes(w)) score += 1 + (d.aiHint.toLowerCase().includes(w) ? 1 : 0);
    }
    return { d, score };
  });

  const hits = scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score || a.d.index - b.d.index);
  const fallbackPool =
    era === 'WWI'
      ? WWI_FALLBACK_POOL
      : era === 'WWII'
        ? WWII_FALLBACK_POOL
        : scenarioId === 'city_skyline'
          ? LAND_POOL_CITY
          : landlocked
            ? LAND_POOL_LADAKH
            : GENERAL_POOL;

  const picked = hits.slice(0, maxShots).map((h) => h.d.id);
  for (const id of fallbackPool) {
    if (picked.length >= maxShots) break;
    if (landlocked && NAVAL_BLOCKED_RAW_IDS.has(id)) continue;
    if (!isSceneAllowedInEra(id, era)) continue;
    if (!picked.includes(id)) picked.push(id);
  }
  for (const d of allowedCatalog) {
    if (picked.length >= maxShots) break;
    if (!picked.includes(d.id)) picked.push(d.id);
  }

  picked.sort((a, b) => getSceneById(a).index - getSceneById(b).index);

  return picked.slice(0, maxShots).map((sceneId, i) => ({
    beat: i + 1,
    sceneId,
    hookLabel: getSceneById(sceneId).label.toUpperCase(),
    voText:
      i === 0
        ? enforceBeatOneHook('', brief, sceneId, scenarioId, era)
        : synthesizeDocumentaryLine(sceneId, i + 1, brief, era),
  }));
}

/**
 * Deterministic post-validation run on AI (Groq/Gemini) and local outputs:
 * - Hard-blocks anachronistic tech/scenes in WWI (1914-1918) and WWII (1939-1945) via Era Guardrails.
 * - Hard-blocks SHIP_SINKING and all naval scenes on landlocked scenarios (ladakh, city_skyline).
 * - Hard-blocks MEDIC_EVAC / FIELD_HOSPITAL_TENT on armor-rush narration.
 * - Enforces Beat 1 concrete-stake 8–12 word hook.
 * - Targets 44–47s total Short runtime across an 8-beat sequence.
 */
export function validateDirectorBeats(
  rawBeats: DirectorBeatInput[],
  opts: { brief: string; scenarioId?: ScenarioId; era?: HistoricalEra; maxShots?: number },
): { shots: ShotCue[]; totalDurationSec: number; validationNotes: string[] } {
  const maxShots = Math.max(1, opts.maxShots ?? 8);
  const era: HistoricalEra = opts.era ?? 'MODERN';
  const landlocked = isLandlockedScenario(opts.scenarioId, opts.brief);
  const validationNotes: string[] = [];
  const used = new Set<SceneId>();

  const defaultPool =
    era === 'WWI'
      ? WWI_FALLBACK_POOL
      : era === 'WWII'
        ? WWII_FALLBACK_POOL
        : opts.scenarioId === 'city_skyline'
          ? LAND_POOL_CITY
          : landlocked
            ? LAND_POOL_LADAKH
            : GENERAL_POOL;

  const isEligible = (id: SceneId): boolean =>
    !used.has(id) && !(landlocked && NAVAL_BLOCKED_RAW_IDS.has(id)) && isSceneAllowedInEra(id, era);

  const pickUnused = (preferred: SceneId[]): SceneId => {
    for (const id of preferred) {
      if (isEligible(id)) return id;
    }
    for (const id of defaultPool) {
      if (isEligible(id)) return id;
    }
    for (const d of SCENE_CATALOG) {
      if (isEligible(d.id)) return d.id;
    }
    const base = defaultPool.find((id) => isSceneAllowedInEra(id, era) && !(landlocked && NAVAL_BLOCKED_RAW_IDS.has(id)));
    return base ?? 'HOWITZER_FIRING_BATTERY';
  };

  const localSeed = buildLocalBeats(opts.brief, maxShots, opts.scenarioId, era);
  const seeded: DirectorBeatInput[] = rawBeats.slice(0, maxShots);
  while (seeded.length < maxShots) {
    seeded.push(localSeed[seeded.length % localSeed.length]);
  }

  const shots: ShotCue[] = [];
  const rawDurations: number[] = [];

  for (let i = 0; i < seeded.length; i++) {
    const raw = seeded[i];
    const rawId = String(raw.sceneId ?? '').trim().toUpperCase();
    let voText = String(raw.voText ?? raw.narration ?? '').trim();
    let sceneId: SceneId | null = null;

    if (landlocked && NAVAL_BLOCKED_RAW_IDS.has(rawId)) {
      sceneId = pickUnused(defaultPool);
      validationNotes.push(`Blocked naval scene ${rawId} in landlocked theater -> ${sceneId}.`);
    } else if (MEDICAL_RAW_IDS.has(rawId)) {
      if (ARMOR_RUSH_RE.test(voText) && !MEDICAL_RE.test(voText)) {
        sceneId = pickUnused(ARMOR_POOL);
        validationNotes.push(`Blocked medical scene ${rawId} for armor-rush narration -> ${sceneId}.`);
      } else if (rawId !== 'FIELD_HOSPITAL_TENT' && rawId !== 'SIM_MEDIC_EVAC') {
        sceneId = used.has('FIELD_HOSPITAL_TENT') ? pickUnused(defaultPool) : 'FIELD_HOSPITAL_TENT';
        validationNotes.push(`Mapped legacy medical cue ${rawId} -> ${sceneId}.`);
      }
    }

    let composedSpec: SceneSpec | undefined = raw.sceneSpec ? sanitizeSceneSpecForEra(raw.sceneSpec, era) : undefined;
    if (!sceneId) {
      const semanticHint = voText ? inferSemanticCatalogSceneId(voText, rawId || undefined, era) : null;
      if (isSceneId(rawId) && !raw.sceneSpec) {
        const guarded = applyEraGuardrails(rawId, era, voText);
        if (guarded.remappedFrom && guarded.reason) {
          sceneId = used.has(guarded.sceneId) ? pickUnused([guarded.sceneId, ...defaultPool]) : guarded.sceneId;
          validationNotes.push(`Beat ${i + 1}: ${guarded.reason} (${guarded.remappedFrom} -> ${sceneId}).`);
        } else if (!used.has(guarded.sceneId) && isSceneAllowedInEra(guarded.sceneId, era)) {
          sceneId = guarded.sceneId;
        } else {
          sceneId = pickUnused(defaultPool);
        }
      } else if (
        semanticHint &&
        !used.has(semanticHint) &&
        !(landlocked && NAVAL_BLOCKED_RAW_IDS.has(semanticHint)) &&
        isSceneAllowedInEra(semanticHint, era) &&
        !raw.sceneSpec &&
        (!rawId || !isSceneId(rawId))
      ) {
        sceneId = semanticHint;
        if (rawId && !isSceneId(rawId)) {
          validationNotes.push(`Semantic mapped "${rawId}" -> ${sceneId}.`);
        }
      } else if (raw.sceneSpec || (rawId && !isSceneId(rawId) && voText)) {
        const composed = resolveOrComposeBeatScene({
          sceneId: rawId || undefined,
          narration: voText,
          sceneSpec: composedSpec,
          cameraMode: raw.cameraMode,
          beatIndex: i,
          era,
        });
        sceneId = composed.def.id;
        composedSpec = composed.def.sceneSpec;
        if (composed.guardrailNote) validationNotes.push(composed.guardrailNote);
      } else {
        sceneId = pickUnused(defaultPool);
        if (rawId && !isSceneId(rawId)) {
          validationNotes.push(`Replaced unknown scene "${rawId}" -> ${sceneId}.`);
        }
      }
    }

    // Final era guardrail sweep so no path ever emits an anachronistic sceneId
    if (era !== 'MODERN') {
      const finalGuard = applyEraGuardrails(sceneId, era, voText);
      if (finalGuard.remappedFrom && finalGuard.sceneId !== sceneId) {
        sceneId = isEligible(finalGuard.sceneId) ? finalGuard.sceneId : pickUnused([finalGuard.sceneId, ...defaultPool]);
        validationNotes.push(`Beat ${i + 1}: ${finalGuard.reason ?? 'Era guardrail remap'} (${finalGuard.remappedFrom} -> ${sceneId}).`);
      }
    }

    used.add(sceneId);

    if (i === 0) {
      voText = enforceBeatOneHook(voText, opts.brief, sceneId, opts.scenarioId, era);
    } else if (!voText) {
      voText = synthesizeDocumentaryLine(sceneId, i + 1, opts.brief, era);
    }

    const hookLabel =
      i === 0
        ? (raw.hookLabel?.trim().slice(0, 28) || getSceneById(sceneId, composedSpec).label).toUpperCase()
        : undefined;

    const est =
      typeof raw.durationSec === 'number' && Number.isFinite(raw.durationSec) && raw.durationSec >= 3.2 && raw.durationSec <= 9.0
        ? raw.durationSec
        : estimateVoDuration(voText, i);

    rawDurations.push(est);
    shots.push({
      beatNumber: i + 1,
      sceneId,
      era: era !== 'MODERN' ? era : undefined,
      cameraMode: raw.cameraMode,
      sceneSpec: composedSpec,
      voText,
      hookLabel,
      durationSec: est,
    });
  }

  const normalizedDurations = normalizeRuntimeToTarget(
    rawDurations,
    rawDurations.map((_, i) => (i === 0 ? 3.2 : 3.8)),
  );
  for (let i = 0; i < shots.length; i++) {
    shots[i].durationSec = normalizedDurations[i];
  }

  const totalDurationSec = Number(shots.reduce((a, s) => a + (s.durationSec ?? 0), 0).toFixed(2));
  return { shots, totalDurationSec, validationNotes };
}

function buildEraPromptRules(era: HistoricalEra): string {
  if (era === 'WWI') {
    return (
      `HISTORICAL ERA LOCK: WWI (1914–1918). STRICT TECH GUARDRAILS:\n` +
      `- ALLOWED HARDWARE ONLY: Mark V rhomboid tanks, biplanes (DOGFIGHT_FLARES), trench field howitzers & mortars (HOWITZER_FIRING_BATTERY, MORTAR_BARRAGE_GRID), dreadnoughts & U-boats (FLEET_SORTIE_LINE, TORPEDO_FLOOD_FIRE, SUB_PERISCOPE_RISE), bolt-action infantry in Brodie/Stahlhelm/Adrian helmets (TROOP_MARCH_MOBILIZATION, INFANTRY_BATTALION_MARCH, BORDER_PATROL_CLASH), field telegraph war room (RED_PHONE_HOTLINE, EMERGENCY_CABINET_HUDDLE), and period newspapers (NEWSPAPER_FLASH, NEWSPAPER_WAR).\n` +
      `- STRICTLY FORBIDDEN (never select sceneIds or write VO mentioning): missiles, rockets, SAM turrets, radar dishes, stealth/jet fighters, WWII monoplanes or WWII tanks (Sherman/Tiger/T-34), bunker busters, nuclear silos/ICBMs, drones/UAVs, helicopters, cyber grids, satellites/ASAT, GPS, NVG/thermal optics, or TV anchors.`
    );
  }
  if (era === 'WWII') {
    return (
      `HISTORICAL ERA LOCK: WWII (1939–1945). STRICT TECH GUARDRAILS:\n` +
      `- ALLOWED HARDWARE ONLY: Sherman/Tiger/T-34 armor (TANK_COLUMN_ROLLOUT, ARMORED_COLUMN_ADVANCE), prop fighters & heavy bomber wings (DOGFIGHT_FLARES, FIGHTER_WING_FLYPAST, PARATROOPER_PARADE_LOAD), Flak 88 AA guns with black airburst puffs (SAM_DISH_LOCK), V-2 launch pad (SILO_HATCH_UNSEAL), Enigma/codebreaker war room & rotary phones (EMERGENCY_CABINET_HUDDLE, GENERAL_MAP_PIN_STRIKE, RED_PHONE_HOTLINE), battleships & submarines (NAVAL_CARRIER_STRIKE_GROUP, TORPEDO_FLOOD_FIRE, SUBMARINE_TORPEDO_AMBUSH), and broadsheet extras (NEWSPAPER_FLASH, NEWSPAPER_WAR).\n` +
      `- STRICTLY FORBIDDEN (never select sceneIds or write VO mentioning): modern SAM turrets (S-400/Patriot/MANPADS), precision bunker-busters, FPV/loitering drones, cyber grids/hacking, stealth jets/fighters, satellites/ASAT, helicopters, GPS/NVG/thermal optics, or modern ICBMs.`
    );
  }
  return `HISTORICAL ERA LOCK: MODERN (Contemporary 21st-century military hardware).`;
}

function buildDirectorPrompt(
  brief: string,
  maxShots: number,
  scenarioId?: ScenarioId,
  era: HistoricalEra = 'MODERN',
): string {
  const catalog = SCENE_CATALOG.filter((d) => isSceneAllowedInEra(d.id, era))
    .map((d) => `${d.id} [${d.group}]: ${d.aiHint}`)
    .join('\n');
  const theaterHint = scenarioId
    ? `Active theater: "${scenarioId}" (${isLandlockedScenario(scenarioId, brief) ? 'LANDLOCKED — NEVER use naval/ship/sea/cable/port scenes' : 'maritime/coastal allowed'}).`
    : 'Check theater geography carefully before selecting maritime or mountain scenes.';

  return (
    `You are a viral YouTube Shorts war-documentary director (OverSimplified x Zack D. pace).\n` +
    `${theaterHint}\n` +
    `${buildEraPromptRules(era)}\n` +
    `Create an ${maxShots}-beat film totaling 44–47 seconds from the era-allowed catalog below (or craft a custom sceneSpec beat when needed).\n` +
    `${SCENE_GENERATOR_CINEMA_GUIDE}\n` +
    `Strict rules:\n` +
    `1) Return JSON object ONLY: {"beats":[{"beat":1,"sceneId":"...","cameraMode":"PAN_CLASH|MISSILE_TRACK|JET_CLOSEUP|TANK_TURRET_GIMBAL|TRENCH_POV|BIRDS_EYE_OVERWATCH|LOCKED_WIDE","voText":"...","hookLabel":"...","durationSec":4.5,"sceneSpec":{"environment":"...","light":"...","cinematography":"sicario_dusk|crimson_tide|top_gun_86|patlabor_eva","actors":[...],"fx":[...]}}, ...]}.\n` +
    `   ("sceneSpec" is optional and should only be included when designing a custom 2.5D beat not covered by the catalog.)\n` +
    `2) Beat 1 "voText" MUST be 8 to 12 words stating an immediate concrete physical stake (NO "What if", NO "Imagine").\n` +
    `3) Beats 2–${maxShots} "voText" must each be 12–17 crisp documentary words matching the exact sceneId and active historical era (${era}).\n` +
    `4) Do NOT pick SHIP_SINKING or any NAVAL/maritime scene on landlocked theaters (ladakh, city_skyline, inland ridges).\n` +
    `5) Do NOT pick FIELD_HOSPITAL_TENT or MEDIC_EVAC unless voText explicitly depicts medics, triage, or wounded evacuation.\n` +
    `6) Do not repeat sceneIds across beats, and vary cameraMode & lighting tension across beats (escalating from setup to impact climax).\n` +
    `7) Keep focal subjects framed cleanly between yNorm 0.28 and 0.63 so y=0.15 and y=0.67 Shorts caption safe zones remain unobstructed.\n\n` +
    `TOPIC BRIEF: ${brief}\n\n` +
    `ERA-ALLOWED CATALOG (${SCENE_CATALOG.filter((d) => isSceneAllowedInEra(d.id, era)).length} scenes):\n${catalog}`
  );
}

function extractBeatsJson(rawText: string): DirectorBeatInput[] {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const parsed: unknown = JSON.parse(cleaned);
  if (Array.isArray(parsed)) {
    return parsed.map((item, idx) =>
      typeof item === 'string'
        ? { beat: idx + 1, sceneId: item }
        : (item as DirectorBeatInput),
    );
  }
  if (parsed && typeof parsed === 'object') {
    const obj = parsed as { beats?: unknown; shots?: unknown };
    const list = Array.isArray(obj.beats) ? obj.beats : Array.isArray(obj.shots) ? obj.shots : [];
    return list as DirectorBeatInput[];
  }
  return [];
}

async function requestServerScript(
  brief: string,
  maxShots: number,
  scenarioId?: ScenarioId,
  era: HistoricalEra = 'MODERN',
): Promise<{ beats: DirectorBeatInput[]; source: 'groq' | 'gemini' }> {
  const res = await fetch('/api/director/script', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt: buildDirectorPrompt(brief, maxShots, scenarioId, era),
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    text?: string;
    source?: 'groq' | 'gemini';
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `Script API HTTP ${res.status}`);
  }
  const beats = extractBeatsJson(data.text ?? '{}');
  if (!beats.length) throw new Error('Director script returned empty beats.');
  return {
    beats,
    source: data.source === 'groq' ? 'groq' : 'gemini',
  };
}

function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.replace(/\s+/g, '');
  if (typeof atob === 'function') {
    const bin = atob(clean);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  const bufCtor = (globalThis as unknown as { Buffer?: { from(s: string, enc: string): Uint8Array } }).Buffer;
  if (bufCtor) return new Uint8Array(bufCtor.from(clean, 'base64'));
  throw new Error('Base64 decoder unavailable');
}

function createAudioBufferCompat(channels: number, length: number, sampleRate: number): AudioBuffer {
  const frames = Math.max(1, length);
  if (typeof OfflineAudioContext !== 'undefined') {
    const offline = new OfflineAudioContext(channels, frames, sampleRate);
    return offline.createBuffer(channels, frames, sampleRate);
  }
  if (typeof AudioContext !== 'undefined') {
    const ctx = new AudioContext({ sampleRate });
    try {
      return ctx.createBuffer(channels, frames, sampleRate);
    } finally {
      void ctx.close().catch(() => {});
    }
  }
  throw new Error('Web Audio API is unavailable to decode AudioBuffer');
}

/**
 * Decodes Gemini TTS audio payloads: handles both containerized formats (RIFF/WAV, MP3, OGG)
 * via Web Audio `decodeAudioData` and raw signed 16-bit LE PCM (`audio/L16;codec=pcm;rate=24000`).
 */
export async function decodeGeminiAudioBase64(
  base64: string,
  mimeType = 'audio/L16;codec=pcm;rate=24000',
): Promise<AudioBuffer> {
  const bytes = base64ToUint8Array(base64);
  if (!bytes.byteLength) {
    throw new Error('Empty audio payload');
  }

  const isRiff =
    bytes.byteLength >= 4 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46;
  const isContainerMime = /audio\/(wav|x-wav|mpeg|mp3|ogg|webm|mp4|aac|flac)/i.test(mimeType);

  if ((isRiff || isContainerMime) && typeof OfflineAudioContext !== 'undefined') {
    const decoderCtx = new OfflineAudioContext(1, 1, 48000);
    const copy = bytes.slice().buffer;
    return await decoderCtx.decodeAudioData(copy);
  }

  const rateMatch = /rate=(\d+)/i.exec(mimeType);
  const chanMatch = /channels=(\d+)/i.exec(mimeType);
  const sampleRate = rateMatch ? Math.max(8000, Number(rateMatch[1])) : 24000;
  const channels = chanMatch ? Math.max(1, Math.min(2, Number(chanMatch[1]))) : 1;
  const totalSamples = Math.floor(bytes.byteLength / 2);
  const frames = Math.max(1, Math.floor(totalSamples / channels));
  const buffer = createAudioBufferCompat(channels, frames, sampleRate);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  if (channels === 1) {
    const ch0 = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) {
      ch0[i] = view.getInt16(i * 2, true) / 32768;
    }
  } else {
    const ch0 = buffer.getChannelData(0);
    const ch1 = buffer.getChannelData(1);
    for (let i = 0; i < frames; i++) {
      ch0[i] = view.getInt16(i * 4, true) / 32768;
      ch1[i] = view.getInt16(i * 4 + 2, true) / 32768;
    }
  }
  return buffer;
}

/**
 * Generates voiceover for a single documentary beat via server-side Gemini TTS.
 */
export async function synthesizeOrusVoiceover(
  text: string,
  voiceName = 'Charon',
): Promise<AudioBuffer> {
  const res = await fetch('/api/director/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text,
      voiceName,
      style: 'Urgent, authoritative, clear short-form military documentary narrator',
    }),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    data?: string;
    mimeType?: string;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(payload.error || `TTS HTTP ${res.status}`);
  }
  if (!payload.data) {
    throw new Error('TTS response contained no audio data.');
  }
  return await decodeGeminiAudioBase64(payload.data, payload.mimeType || 'audio/wav');
}

export function planShotsLocally(
  brief: string,
  maxShots = 8,
  scenarioId?: ScenarioId,
  era: HistoricalEra = 'MODERN',
): ShotCue[] {
  const raw = buildLocalBeats(brief, maxShots, scenarioId, era);
  return validateDirectorBeats(raw, { brief, scenarioId, era, maxShots }).shots;
}

export async function planShots(
  brief: string,
  opts: PlanOptions = {},
): Promise<DirectorPlan> {
  const maxShots = opts.maxShots ?? 8;
  const era = opts.era ?? 'MODERN';
  opts.onProgress?.('Drafting 8-beat script…', 0.14);

  const { beats: rawBeats, source } = await requestServerScript(brief, maxShots, opts.scenarioId, era);
  const validated = validateDirectorBeats(rawBeats, {
    brief,
    scenarioId: opts.scenarioId,
    era,
    maxShots,
  });

  return {
    shots: validated.shots,
    source,
    ttsSource: 'none',
    totalDurationSec: validated.totalDurationSec,
    scenarioId: opts.scenarioId,
    validationNotes: validated.validationNotes,
    note: validated.validationNotes.join(' · ') || undefined,
  };
}

/**
 * Generates an 8-beat script via server-side AI AND synthesizes per-beat documentary voiceover
 * via server-side Gemini TTS, auto-sizing each beat's duration to its decoded AudioBuffer.
 */
export async function generateScriptAndVoiceover(
  brief: string,
  opts: PlanOptions = {},
): Promise<DirectorPlan> {
  const plan = await planShots(brief, { ...opts, generateVoiceover: false });

  let synthSuccess = 0;
  const ttsFailures: string[] = [];
  const minVoFloors: number[] = [];

  for (let i = 0; i < plan.shots.length; i++) {
    const shot = plan.shots[i];
    const line = shot.voText ?? getSceneById(shot.sceneId).subtitle;
    opts.onProgress?.(
      `Synthesizing documentary VO (${i + 1}/${plan.shots.length})…`,
      0.25 + ((i + 1) / plan.shots.length) * 0.72,
    );
    try {
      const buf = await synthesizeOrusVoiceover(line, opts.voiceName);
      shot.voBuffer = buf;
      const tailPad = i === 0 ? 0.25 : 0.35;
      const minDur = Number((buf.duration + 0.15).toFixed(2));
      shot.durationSec = Number(Math.max(i === 0 ? 2.2 : 2.5, buf.duration + tailPad).toFixed(2));
      minVoFloors.push(minDur);
      synthSuccess++;
    } catch (err) {
      minVoFloors.push(3.5);
      ttsFailures.push(`Beat ${i + 1}: ${err instanceof Error ? err.message : 'TTS error'}`);
    }
  }

  if (synthSuccess > 0) {
    const curTotal = plan.shots.reduce((a, s) => a + (s.durationSec ?? 5), 0);
    // If total drifts slightly above/below 44-47s, trim/extend tail padding only (never cutting speech!)
    if (curTotal < TARGET_MIN_SEC || curTotal > TARGET_MAX_SEC) {
      const adjusted = normalizeRuntimeToTarget(
        plan.shots.map((s) => s.durationSec ?? 5),
        minVoFloors,
      );
      for (let i = 0; i < plan.shots.length; i++) {
        plan.shots[i].durationSec = adjusted[i];
      }
    }
  }

  const totalDurationSec = Number(
    plan.shots.reduce((a, s) => a + (s.durationSec ?? 5), 0).toFixed(2),
  );
  const ttsSource = synthSuccess > 0 ? 'orus' : 'none';
  const noteParts: string[] = [];
  if (plan.note) noteParts.push(plan.note);
  if (synthSuccess > 0) noteParts.push(`VO ${synthSuccess}/${plan.shots.length} beats`);
  if (ttsFailures.length) noteParts.push(ttsFailures[0]);

  opts.onProgress?.(
    synthSuccess > 0 ? 'Script + VO ready.' : 'Script ready (VO error — see status).',
    1,
  );

  return {
    ...plan,
    ttsSource,
    totalDurationSec,
    note: noteParts.join(' · ') || undefined,
    ttsError: synthSuccess === 0 && ttsFailures.length ? ttsFailures[0] : undefined,
  };
}

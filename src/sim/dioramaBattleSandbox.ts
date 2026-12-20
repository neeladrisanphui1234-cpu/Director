import type { TerrainHeightKind, Vec3 } from './dioramaCollisionAndPhysics';
import { sampleGroundHeight } from './dioramaCollisionAndPhysics';
import type { DioramaStyleLayerId } from './dioramaEraPacks';
import type {
  CampaignUnitState,
  CommanderDoctrine,
  TacticalObjectiveNode,
} from './dioramaAiCommanderSim';
import type {
  CameraCutMode,
  StageCameraCut,
  StagePropPlacement,
  StageSpec,
  StageUnitPlacement,
} from './dioramaStageSpec';
import type {
  StageRunnerHandle,
  StageRunnerImpactEvent,
} from './dioramaStageRunner';
import { resolveSurfaceForTerrain } from './dioramaDestructionAndFX';
import {
  type FramedShot,
  type ObstacleBounds,
  computeDualSubjectShot,
  computeMajorHitZoomOutShot,
  enforceCameraClearance,
  ensureDualSubjectPortraitFraming,
} from './dioramaCameraDirector';
import { evalMajorHitImpactWarp } from './dioramaPhysicsSim';
import { CATALOG_ASSETS } from './dioramaCatalogAll';
import {
  resolveCombatClass,
  resolveWeaponHardpoints,
} from './dioramaWeaponHardpoints';

/**
 * Compute & Iron — Battle Sandbox & Multi-Shot Camera Cut Director
 *
 * Pure deterministic f(t) layer bridging `StageLabPanel.tsx` with:
 *  - `dioramaStageSpec.ts` (StageSpec JSON contract + colliders)
 *  - `dioramaStageRunner.ts` (swept tracers, blast bloom, craters, destructibles, telemetry)
 *  - `dioramaAiCommanderSim.ts` (doctrine-driven AI orders)
 *  - `dioramaCameraDirector.ts` (dual-subject framing)
 *  - `dioramaPhysicsHardening.ts` (ground clamping, solid depenetration, swept projectiles)
 */

export type SandboxItemTeam = 'blue' | 'red' | 'prop';

export type CameraShotPreset =
  | 'auto'
  | 'wide'
  | 'low_hero'
  | 'chase'
  | 'impact'
  | 'overhead'
  | 'free';

export interface SandboxPlacementItem {
  id: string;
  catalogId: string;
  team: SandboxItemTeam;
  x: number;
  z: number;
  yawRad?: number;
}

export interface SandboxConfig {
  id: string;
  title: string;
  terrain: TerrainHeightKind;
  styleLayer: DioramaStyleLayerId;
  blueDoctrine: CommanderDoctrine;
  redDoctrine: CommanderDoctrine;
  blueCountry?: string;
  redCountry?: string;
  durationSec: number;
  seed: number;
  items: SandboxPlacementItem[];
}

export interface CameraShotBeat {
  id: 'wide' | 'low_hero' | 'chase' | 'impact' | 'aftermath';
  label: string;
  startSec: number;
  endSec: number;
  mode: CameraCutMode;
  fov: number;
}

export interface SandboxCameraFrame {
  shot: FramedShot;
  shotId: CameraShotBeat['id'] | 'overhead' | 'free';
  shotLabel: string;
  hitStopActive: boolean;
  flashAlpha: number;
  simTimeSec: number;
}

export const TERRAIN_OPTIONS: ReadonlyArray<{ id: TerrainHeightKind; label: string }> = [
  { id: 'runway_tarmac', label: 'Tarmac Base' },
  { id: 'muddy_plains', label: 'Muddy Plains' },
  { id: 'desert_dunes', label: 'Desert Dunes' },
  { id: 'snow_ridges', label: 'Snow Ridges' },
  { id: 'ocean', label: 'Coastal Sea' },
  { id: 'orbital_earth', label: 'Orbital Deck' },
];

export const DOCTRINE_OPTIONS: ReadonlyArray<{ id: CommanderDoctrine; label: string }> = [
  { id: 'blitz_aggressive', label: 'Blitz Aggressive' },
  { id: 'attrition_artillery', label: 'Attrition Artillery' },
];

export const CAMERA_PRESET_OPTIONS: ReadonlyArray<{ id: CameraShotPreset; label: string }> = [
  { id: 'auto', label: 'Auto Cuts' },
  { id: 'wide', label: 'Wide' },
  { id: 'low_hero', label: 'Low Hero' },
  { id: 'chase', label: 'Chase' },
  { id: 'impact', label: 'Impact' },
  { id: 'overhead', label: 'Overhead' },
  { id: 'free', label: 'Free Orbit' },
];

/** Two instant one-click starter battles using polished catalog assets. */
export const STARTER_BATTLES: readonly SandboxConfig[] = [
  {
    id: 'tank_vs_bunker',
    title: 'Tank Column vs Bunker Line',
    terrain: 'muddy_plains',
    styleLayer: 'ww2_newsreel_olive',
    blueDoctrine: 'blitz_aggressive',
    redDoctrine: 'attrition_artillery',
    durationSec: 7.0,
    seed: 1944,
    items: [
      { id: 'blue_sherman_1', catalogId: 'v44:ww2_sherman_silhouette', team: 'blue', x: -8.6, z: 0.0, yawRad: 0 },
      { id: 'blue_halftrack_1', catalogId: 'v44:ww2_halftrack_scout', team: 'blue', x: -10.8, z: 4.4, yawRad: 0 },
      { id: 'blue_arv_1', catalogId: 'v48:armored_recovery_vehicle', team: 'blue', x: -10.4, z: -4.4, yawRad: 0 },
      { id: 'red_flak_1', catalogId: 'v44:ww2_flak_88_emplacement', team: 'red', x: 9.2, z: -3.8, yawRad: Math.PI },
      { id: 'red_tobruk_1', catalogId: 'v44:ww2_tobruk_mg_pit', team: 'red', x: 8.8, z: 3.8, yawRad: Math.PI },
      { id: 'prop_casemate', catalogId: 'v44:ww2_regelbau_612_casemate', team: 'prop', x: 5.4, z: 0.0, yawRad: Math.PI },
      { id: 'prop_teeth_1', catalogId: 'v44:ww2_dragons_teeth_row', team: 'prop', x: 0.4, z: -4.4, yawRad: Math.PI / 2 },
      { id: 'prop_hedgehog_1', catalogId: 'v43:anti_tank_hedgehog', team: 'prop', x: 0.4, z: 4.4, yawRad: 0.25 },
      { id: 'prop_crater_1', catalogId: 'v47:mud_crater_berm', team: 'prop', x: -3.4, z: -4.2, yawRad: 0 },
    ],
  },
  {
    id: 'ai_datacenter_raid',
    title: 'AI Data-Center Chokepoint Raid',
    terrain: 'runway_tarmac',
    styleLayer: 'ai_swarm_amber',
    blueDoctrine: 'blitz_aggressive',
    redDoctrine: 'attrition_artillery',
    durationSec: 7.0,
    seed: 2029,
    items: [
      { id: 'blue_tel_1', catalogId: 'v48:s400_erector_tel', team: 'blue', x: -8.2, z: -0.4, yawRad: 0 },
      { id: 'blue_walker_1', catalogId: 'v45:heavy_biped_walker', team: 'blue', x: -6.2, z: 3.0, yawRad: 0 },
      { id: 'blue_ugv_1', catalogId: 'v45:ugv_swarm_carrier', team: 'blue', x: -6.4, z: -3.4, yawRad: 0 },
      { id: 'red_pantsir_1', catalogId: 'v48:pantsir_spaag_truck', team: 'red', x: 7.6, z: 2.6, yawRad: Math.PI },
      { id: 'red_laser_1', catalogId: 'v45:laser_ciws_dome', team: 'red', x: 7.4, z: -2.6, yawRad: Math.PI },
      { id: 'prop_hvdc', catalogId: 'v52:hvdc_converter_hall', team: 'prop', x: 4.0, z: 0.0, yawRad: Math.PI },
      { id: 'prop_chiller', catalogId: 'v52:liquid_cooling_chiller_bank', team: 'prop', x: 4.8, z: -4.2, yawRad: 0 },
      { id: 'prop_megapack', catalogId: 'v52:battery_megapack_array', team: 'prop', x: 1.4, z: 3.8, yawRad: 0 },
      { id: 'prop_gate', catalogId: 'v52:perimeter_blast_wall_gate', team: 'prop', x: 0.2, z: 0.0, yawRad: Math.PI / 2 },
    ],
  },
  {
    id: 'porta_potty_vs_ac130',
    title: 'Porta-Potty vs. AC-130U Gunship',
    terrain: 'desert_dunes',
    styleLayer: 'modern_tactical',
    blueDoctrine: 'blitz_aggressive',
    redDoctrine: 'attrition_artillery',
    durationSec: 7.0,
    seed: 4207,
    items: [
      { id: 'blue_potty_1', catalogId: 'v55:blue_porta_potty', team: 'blue', x: -3.8, z: 0.0, yawRad: 0 },
      { id: 'red_ac130_1', catalogId: 'v55:ac130u_spooky', team: 'red', x: 4.2, z: 0.0, yawRad: Math.PI },
      { id: 'prop_sandbag_l', catalogId: 'v44:ww2_tobruk_mg_pit', team: 'prop', x: -6.8, z: 3.4, yawRad: 0.25 },
      { id: 'prop_crater_r', catalogId: 'v47:mud_crater_berm', team: 'prop', x: 1.4, z: -4.4, yawRad: 0 },
    ],
  },
];

export function cloneSandboxConfig(cfg: SandboxConfig): SandboxConfig {
  return {
    ...cfg,
    items: cfg.items.map((it) => ({ ...it })),
  };
}

export function getImpactTiming(durationSec: number): {
  launchSec: number;
  impactSec: number;
  hitStopSec: number;
} {
  const d = Math.max(4, Math.min(12, durationSec));
  if (d >= 6.0) {
    return { launchSec: 3.4, impactSec: 4.8, hitStopSec: 0.14 };
  }
  const scale = d / 6.0;
  return {
    launchSec: Number((3.4 * scale).toFixed(2)),
    impactSec: Number((4.8 * scale).toFixed(2)),
    hitStopSec: 0.14,
  };
}

/** Deterministic multi-shot beat-synced camera cut list. */
export function buildCameraShotList(durationSec: number): CameraShotBeat[] {
  const d = Math.max(4, Math.min(12, durationSec));
  if (d >= 6.0) {
    return [
      { id: 'wide', label: 'Wide Establishing', startSec: 0.0, endSec: 1.8, mode: 'overview_zoom', fov: 46 },
      { id: 'low_hero', label: 'Low-Angle Hero Push-In', startSec: 1.8, endSec: 3.4, mode: 'ground_third_person', fov: 38 },
      { id: 'chase', label: 'Firing / Projectile Follow', startSec: 3.4, endSec: 4.8, mode: 'missile_follow', fov: 40 },
      { id: 'impact', label: 'Impact Hit-Stop + Shake', startSec: 4.8, endSec: 6.0, mode: 'chase', fov: 35 },
      { id: 'aftermath', label: 'Aftermath Pullback', startSec: 6.0, endSec: d, mode: 'overview_zoom', fov: 48 },
    ];
  }
  const s = d / 6.0;
  return [
    { id: 'wide', label: 'Wide Establishing', startSec: 0.0, endSec: Number((1.8 * s).toFixed(2)), mode: 'overview_zoom', fov: 46 },
    { id: 'low_hero', label: 'Low-Angle Hero Push-In', startSec: Number((1.8 * s).toFixed(2)), endSec: Number((3.4 * s).toFixed(2)), mode: 'ground_third_person', fov: 38 },
    { id: 'chase', label: 'Firing / Projectile Follow', startSec: Number((3.4 * s).toFixed(2)), endSec: Number((4.8 * s).toFixed(2)), mode: 'missile_follow', fov: 40 },
    { id: 'impact', label: 'Impact Hit-Stop + Shake', startSec: Number((4.8 * s).toFixed(2)), endSec: d, mode: 'chase', fov: 35 },
  ];
}

// Terrain-to-impact-surface mapping delegated to `resolveSurfaceForTerrain` in dioramaDestructionAndFX.ts

function propAssetKind(catalogId: string): StagePropPlacement['assetId'] {
  if (catalogId.includes('boulder') || catalogId.includes('mesa') || catalogId.includes('cliff')) return 'boulder';
  if (catalogId.includes('sandbag') || catalogId.includes('hedgehog') || catalogId.includes('teeth') || catalogId.includes('wire') || catalogId.includes('barrier')) {
    return 'sandbag_wall';
  }
  if (catalogId.includes('fuel') || catalogId.includes('tanker') || catalogId.includes('lng')) return 'fuel_tank';
  if (catalogId.includes('hall') || catalogId.includes('hangar') || catalogId.includes('warehouse') || catalogId.includes('apartment')) {
    return 'building';
  }
  return 'bunker';
}

function inferRole(catalogId: string): StageUnitPlacement['role'] {
  if (catalogId.includes('biplane') || catalogId.includes('fighter') || catalogId.includes('dropship') || catalogId.includes('uav')) return 'air';
  if (catalogId.includes('s400') || catalogId.includes('patriot') || catalogId.includes('pantsir') || catalogId.includes('flak') || catalogId.includes('ciws') || catalogId.includes('aa_gun')) {
    return 'sam';
  }
  if (catalogId.includes('drone') || catalogId.includes('ugv')) return 'drone';
  if (catalogId.includes('tank') || catalogId.includes('walker') || catalogId.includes('halftrack') || catalogId.includes('recovery')) return 'armor';
  return 'assault';
}

function inferCampaignKind(role: StageUnitPlacement['role']): CampaignUnitState['kind'] {
  switch (role) {
    case 'air': return 'fighter_jet';
    case 'sam': return 'sam';
    case 'drone': return 'drone_swarm';
    case 'armor': return 'tank';
    default: return 'ifv';
  }
}

export interface CompiledSandboxPlan {
  spec: StageSpec;
  shots: CameraShotBeat[];
  campaignUnits: CampaignUnitState[];
  objectives: TacticalObjectiveNode[];
  impacts: StageRunnerImpactEvent[];
  primaryAttacker: SandboxPlacementItem | null;
  primaryTarget: SandboxPlacementItem | null;
  destructibleProp: SandboxPlacementItem | null;
  launchSec: number;
  impactSec: number;
  hitStopSec: number;
}

export function compileSandboxPlan(config: SandboxConfig): CompiledSandboxPlan {
  const durationSec = Math.max(4, Math.min(12, config.durationSec));
  const shots = buildCameraShotList(durationSec);
  const { launchSec, impactSec, hitStopSec } = getImpactTiming(durationSec);

  const blueItems = config.items.filter((i) => i.team === 'blue');
  const redItems = config.items.filter((i) => i.team === 'red');
  const propItems = config.items.filter((i) => i.team === 'prop');

  const primaryAttacker = blueItems[0] ?? null;
  const destructibleProp = propItems[0] ?? null;
  const primaryTarget = destructibleProp ?? redItems[0] ?? null;

  const props: StagePropPlacement[] = propItems.map((p, idx) => {
    const isBunkerTarget = idx === 0;
    const y = sampleGroundHeight(config.terrain, p.x, p.z);
    return {
      id: p.id,
      assetId: propAssetKind(p.catalogId),
      pos: { x: p.x, y, z: p.z },
      yawRad: p.yawRad ?? 0,
      scale: 1,
      solid: true,
      size: isBunkerTarget ? { x: 2.3, y: 2.2, z: 2.4 } : { x: 1.8, y: 1.5, z: 1.8 },
    };
  });

  const unitItems = [...blueItems, ...redItems];
  const units: StageUnitPlacement[] = unitItems.map((u) => {
    const role = inferRole(u.catalogId);
    const y = sampleGroundHeight(config.terrain, u.x, u.z);
    return {
      id: u.id,
      faction: u.team === 'blue' ? 'blue' : 'red',
      role,
      assetId: u.catalogId,
      pos: { x: u.x, y, z: u.z },
      hp: role === 'armor' ? 140 : 95,
      speed: role === 'sam' ? 0.8 : role === 'armor' ? 2.4 : 2.0,
      range: role === 'sam' ? 18 : 14,
      dps: role === 'armor' ? 32 : 22,
    };
  });

  const cameraCuts: StageCameraCut[] = shots.map((s) => ({
    startSec: s.startSec,
    endSec: s.endSec,
    mode: s.mode,
    focusId: s.id === 'low_hero' ? primaryAttacker?.id : primaryTarget?.id,
    fov: s.fov,
  }));

  const spec: StageSpec = {
    version: '1.0',
    title: config.title,
    durationSec,
    seed: config.seed,
    terrain: config.terrain,
    styleLayer: config.styleLayer,
    props,
    units,
    cameraCuts,
  };

  const campaignUnits: CampaignUnitState[] = units.map((u) => ({
    id: u.id,
    side: u.faction === 'blue' ? 'alpha' : 'beta',
    kind: inferCampaignKind(u.role),
    pos: { ...u.pos },
    hp: u.hp,
    maxHp: u.hp,
    ammo: 8,
    fuel: 100,
    morale: 92,
    suppressed: false,
  }));

  const objectives: TacticalObjectiveNode[] = [
    {
      id: 'obj_chokepoint',
      label: primaryTarget ? 'Primary Target' : 'Center Chokepoint',
      pos: primaryTarget ? { x: primaryTarget.x, y: 0, z: primaryTarget.z } : { x: 0, y: 0, z: 0 },
      owner: 'beta',
      supplyValue: 4,
    },
  ];

  const primaryClass = primaryAttacker ? resolveCombatClass(primaryAttacker.catalogId) : 'tank';
  const primaryHardpoints = primaryAttacker ? resolveWeaponHardpoints(primaryAttacker.catalogId) : null;
  const isSamTel = primaryClass === 'sam_tel';

  const impactPos: Vec3 = primaryTarget
    ? { x: primaryTarget.x, y: sampleGroundHeight(config.terrain, primaryTarget.x, primaryTarget.z) + 0.9, z: primaryTarget.z }
    : { x: 2.5, y: 0.9, z: 0 };

  const originPos: Vec3 = primaryAttacker
    ? {
        x: primaryAttacker.x + (primaryHardpoints?.muzzleLocal.x ?? 1.8),
        y: sampleGroundHeight(config.terrain, primaryAttacker.x, primaryAttacker.z) + (primaryHardpoints?.muzzleLocal.y ?? 1.65),
        z: primaryAttacker.z + (primaryHardpoints?.muzzleLocal.z ?? 0),
      }
    : { x: -7.0, y: 1.75, z: 0 };

  const backblastPos: Vec3 | undefined =
    primaryAttacker && isSamTel
      ? {
          x: primaryAttacker.x + (primaryHardpoints?.backblastLocals[0]?.x ?? -2.15),
          y: sampleGroundHeight(config.terrain, primaryAttacker.x, primaryAttacker.z) + (primaryHardpoints?.backblastLocals[0]?.y ?? 0.95),
          z: primaryAttacker.z + (primaryHardpoints?.backblastLocals[0]?.z ?? 0),
        }
      : undefined;

  const impacts: StageRunnerImpactEvent[] = [
    {
      id: 'sandbox_primary_strike',
      launchOrigin: originPos,
      backblastOrigin: backblastPos,
      launchUpwardArc: isSamTel,
      launchSec,
      impactSec,
      pos: impactPos,
      surface: resolveSurfaceForTerrain(config.terrain),
      craterRadius: 2.2,
    },
  ];

  return {
    spec,
    shots,
    campaignUnits,
    objectives,
    impacts,
    primaryAttacker,
    primaryTarget,
    destructibleProp,
    launchSec,
    impactSec,
    hitStopSec,
  };
}

/** Deterministic f(t) time warp producing a crisp 0.14s hit-stop slow-mo (0.22x) on impact. */
export function evalHitStopSimTime(
  localT: number,
  impactSec: number,
  hitStopSec = 0.14,
): { simTimeSec: number; hitStopActive: boolean; flashAlpha: number } {
  const warp = evalMajorHitImpactWarp(localT, impactSec, hitStopSec, 0.22, 0.44);
  return {
    simTimeSec: warp.effectiveTime,
    hitStopActive: warp.hitStopActive,
    flashAlpha: warp.flashAlpha,
  };
}

/**
 * Evaluate the ballistic tracer arc position purely by f(t) so the
 * `Firing / Projectile Follow` camera cut tracks the shell/missile crisply.
 */
export function evalProjectileArcPos(
  plan: CompiledSandboxPlan,
  simTimeSec: number,
): Vec3 {
  const imp = plan.impacts[0];
  const origin = imp?.launchOrigin ?? { x: -7, y: 1.75, z: 0 };
  const target = imp?.pos ?? { x: 3.5, y: 0.9, z: 0 };
  const span = Math.max(0.2, plan.impactSec - plan.launchSec);
  const u = Math.max(0, Math.min(1, (simTimeSec - plan.launchSec) / span));
  const gravity = imp?.launchUpwardArc ? 11.8 : 4.2;
  const vx = (target.x - origin.x) / span;
  const vy = (target.y - origin.y + 0.5 * gravity * span * span) / span;
  const vz = (target.z - origin.z) / span;
  const elapsed = u * span;
  return {
    x: origin.x + vx * elapsed,
    y: origin.y + vy * elapsed - 0.5 * gravity * elapsed * elapsed,
    z: origin.z + vz * elapsed,
  };
}

/**
 * Compute deterministic multi-shot cinematic camera framing for the active beat
 * or user-selected manual shot override, enforcing real Box3 obstacle clearance
 * (`boundingRadius * 1.45` and `y >= 0.65`) on every non-free shot.
 */
export function evaluateSandboxCamera(params: {
  plan: CompiledSandboxPlan;
  preset: CameraShotPreset;
  localT: number;
  aspect: number;
  heroPos: Vec3;
  targetPos: Vec3;
  monumentalLowAngle: boolean;
  obstacles?: readonly ObstacleBounds[];
}): SandboxCameraFrame {
  const { plan, preset, localT, aspect, heroPos, targetPos, monumentalLowAngle, obstacles = [] } = params;
  const warp = evalHitStopSimTime(localT, plan.impactSec, plan.hitStopSec);
  const simT = warp.simTimeSec;

  const activeBeat =
    plan.shots.find((s) => localT >= s.startSec && localT < s.endSec) ??
    plan.shots[plan.shots.length - 1];

  const effectiveId: SandboxCameraFrame['shotId'] =
    preset === 'auto' ? activeBeat.id : preset;

  const beatSpan = Math.max(0.25, activeBeat.endSec - activeBeat.startSec);
  const u = Math.max(0, Math.min(1, (localT - activeBeat.startSec) / beatSpan));

  if (effectiveId === 'free') {
    return {
      shot: { pos: { x: 0, y: 8, z: 16 }, target: { x: 0, y: 1.2, z: 0 }, fov: 44 },
      shotId: 'free',
      shotLabel: 'Free Orbit',
      hitStopActive: warp.hitStopActive,
      flashAlpha: warp.flashAlpha,
      simTimeSec: simT,
    };
  }

  const finalize = (pos: Vec3, target: Vec3, fov: number, shotId: SandboxCameraFrame['shotId'], shotLabel: string): SandboxCameraFrame => ({
    shot: {
      pos: enforceCameraClearance(pos, target, obstacles, 0.65, 1.45),
      target,
      fov,
    },
    shotId,
    shotLabel,
    hitStopActive: warp.hitStopActive,
    flashAlpha: warp.flashAlpha,
    simTimeSec: simT,
  });

  if (effectiveId === 'wide') {
    const base = computeDualSubjectShot({
      subjects: [
        { x: heroPos.x - 1.5, y: heroPos.y, z: heroPos.z - 2 },
        { x: targetPos.x + 2.0, y: targetPos.y + 1.8, z: targetPos.z + 2 },
      ],
      aspect,
      fovDeg: 46,
      azimuthRad: 0.42 - u * 0.22,
      elevationRad: 0.44,
      padding: 1.24,
      obstacles,
      minGroundY: 0.65,
      clearanceFactor: 1.45,
    });
    return finalize(base.pos, base.target, base.fov, 'wide', 'Wide Establishing');
  }

  if (effectiveId === 'low_hero') {
    const push = monumentalLowAngle ? 0.85 : 1.0;
    const pos: Vec3 = {
      x: heroPos.x - (6.4 - u * 1.4) * push,
      y: Math.max(0.95, heroPos.y + (monumentalLowAngle ? 1.25 : 1.85) - u * 0.25),
      z: heroPos.z + (4.9 - u * 0.8),
    };
    const tgt: Vec3 = {
      x: heroPos.x + 2.4 + u * 2.0,
      y: heroPos.y + 1.25,
      z: heroPos.z * 0.65,
    };
    return finalize(pos, tgt, 38, 'low_hero', 'Low-Angle Hero Push-In');
  }

  if (effectiveId === 'chase') {
    const proj = evalProjectileArcPos(plan, simT);
    const preferredPos: Vec3 = {
      x: proj.x - 4.4,
      y: Math.max(1.55, proj.y + 1.65),
      z: proj.z + 4.9,
    };
    const framed = ensureDualSubjectPortraitFraming({
      attacker: heroPos,
      munition: proj,
      target: targetPos,
      aspect,
      fovDeg: 40,
      margin: 0.86,
      obstacles,
      minGroundY: 0.65,
      clearanceFactor: 1.45,
      preferredPos,
    });
    return {
      shot: framed,
      shotId: 'chase',
      shotLabel: 'Firing / Projectile Follow',
      hitStopActive: warp.hitStopActive,
      flashAlpha: warp.flashAlpha,
      simTimeSec: simT,
    };
  }

  if (effectiveId === 'impact') {
    // Major-hit snap zoom-out cut pulling cleanly outside boundingRadius * 3.0
    const targetObs = obstacles.find(
      (o) => Math.hypot(o.center.x - targetPos.x, o.center.z - targetPos.z) < 4.5,
    );
    const blastRadius = Math.max(3.2, (targetObs?.radius ?? 2.4) * 1.15);
    const shot = computeMajorHitZoomOutShot({
      impactCenter: { x: targetPos.x, y: targetPos.y + 0.9, z: targetPos.z },
      boundingRadius: blastRadius,
      t: localT,
      impactSec: plan.impactSec,
      azimuthRad: -0.52,
      elevationRad: monumentalLowAngle ? 0.24 : 0.36,
      fovDeg: 44,
      shakeAmp: 0.48,
      obstacles,
      minGroundY: 0.65,
    });
    return {
      shot,
      shotId: 'impact',
      shotLabel: 'Impact Slow-Mo Zoom-Out',
      hitStopActive: warp.hitStopActive,
      flashAlpha: warp.flashAlpha,
      simTimeSec: simT,
    };
  }

  if (effectiveId === 'overhead') {
    return finalize(
      { x: 0, y: 21.5, z: 3.6 },
      { x: 0, y: 0.4, z: 0 },
      48,
      'overhead',
      'Overhead Tactical',
    );
  }

  // Aftermath pullback rising wide over craters, smoke, and surviving forces
  const rise = Math.max(0, Math.min(1, u));
  const base = computeDualSubjectShot({
    subjects: [
      { x: heroPos.x - 1.5, y: heroPos.y, z: heroPos.z - 2.5 },
      { x: targetPos.x + 2.5, y: targetPos.y + 2.2, z: targetPos.z + 2.5 },
    ],
    aspect,
    fovDeg: 48,
    azimuthRad: 0.25 + rise * 0.42,
    elevationRad: 0.42 + rise * 0.28,
    padding: 1.28 + rise * 0.22,
    obstacles,
    minGroundY: 0.65,
    clearanceFactor: 1.45,
  });
  return finalize(base.pos, base.target, base.fov, 'aftermath', 'Aftermath Pullback');
}

/** Build the exact StageSpec JSON + camera cut list + audio telemetry payload for ProductionTab. */
export function buildStageExportJson(
  config: SandboxConfig,
  plan: CompiledSandboxPlan,
  runner: StageRunnerHandle | null,
): string {
  const audioTelemetry = runner ? runner.exportAudioTelemetry(10) : null;
  const payload = {
    stageSpec: plan.spec,
    cameraShotList: plan.shots,
    doctrines: {
      blue: config.blueDoctrine,
      red: config.redDoctrine,
    },
    battleSummary: runner
      ? {
          winner: runner.battle.winner,
          alphaAlive: runner.battle.alphaAlive,
          betaAlive: runner.battle.betaAlive,
          orderCount: runner.battle.orders.length,
        }
      : null,
    audioTelemetry,
  };
  return JSON.stringify(payload, null, 2);
}

/** Quick helper to resolve display label for a catalog asset ID. */
export function getCatalogLabel(catalogId: string): string {
  return CATALOG_ASSETS.find((a) => a.id === catalogId)?.label ?? catalogId;
}

/**
 * Deterministic 6-pass pairwise separation so sandbox vehicles, emplacements,
 * and bunkers never clip or congest into each other while preserving an open center lane.
 */
export function resolveSandboxSpacing(
  items: readonly SandboxPlacementItem[],
  minClearance = 1.65,
  passes = 6,
): SandboxPlacementItem[] {
  const out = items.map((it) => ({ ...it }));
  const radiusOf = (it: SandboxPlacementItem): number => {
    const id = it.catalogId.toLowerCase();
    if (id.includes('casemate') || id.includes('hall') || id.includes('hangar')) return 2.6;
    if (id.includes('s400') || id.includes('transporter') || id.includes('tank') || id.includes('sherman')) return 2.15;
    if (id.includes('halftrack') || id.includes('pantsir') || id.includes('recovery') || id.includes('flak')) return 1.85;
    if (id.includes('teeth') || id.includes('gate') || id.includes('chiller') || id.includes('megapack')) return 1.75;
    return 1.25;
  };
  for (let p = 0; p < passes; p++) {
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i];
        const b = out[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        const minDist = radiusOf(a) + radiusOf(b) + minClearance * 0.35;
        if (dist < minDist) {
          const nx = dist > 0.001 ? dx / dist : 1;
          const nz = dist > 0.001 ? dz / dist : 0;
          const push = (minDist - dist) * 0.5;
          a.x = Math.max(-12.5, Math.min(12.5, a.x - nx * push));
          a.z = Math.max(-6.8, Math.min(6.8, a.z - nz * push));
          b.x = Math.max(-12.5, Math.min(12.5, b.x + nx * push));
          b.z = Math.max(-6.8, Math.min(6.8, b.z + nz * push));
        }
      }
    }
  }
  return out;
}


const SHORTHAND_PROP_MAP: Record<string, string> = {
  sandbag_wall: 'v44:ww2_tobruk_mg_pit',
  boulder: 'v47:mud_crater_berm',
  fuel_tank: 'v47:fuel_bladder_berm',
  bunker: 'v44:ww2_regelbau_612_casemate',
  building: 'v52:hvdc_converter_hall',
};

function resolveCatalogIdSafe(rawId: string): string | null {
  if (!rawId) return null;
  if (CATALOG_ASSETS.some((a) => a.id === rawId)) return rawId;
  const mapped = SHORTHAND_PROP_MAP[rawId];
  if (mapped && CATALOG_ASSETS.some((a) => a.id === mapped)) return mapped;
  const suffix = rawId.includes(':') ? rawId.split(':', 2)[1] : rawId;
  const bySuffix = CATALOG_ASSETS.find((a) => a.id.endsWith(`:${suffix}`) || a.rawKind === suffix);
  return bySuffix ? bySuffix.id : null;
}

/**
 * "Paste & Forget" importer: accepts either a `StageSpec` v1.0 JSON script
 * (`units` + `props`) or an exported `SandboxConfig` JSON (`items`) and returns
 * a live simulation config ready to run immediately in Battle Sandbox.
 */
export function parseStageScriptToSandbox(rawJson: string): {
  config?: SandboxConfig;
  warnings?: string[];
  error?: string;
} {
  let data: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(rawJson.trim());
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { error: 'JSON must be a StageSpec or SandboxConfig object.' };
    }
    data = parsed as Record<string, unknown>;
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Invalid JSON syntax.' };
  }

  const warnings: string[] = [];
  const validTerrains: TerrainHeightKind[] = [
    'ocean',
    'desert_dunes',
    'snow_ridges',
    'runway_tarmac',
    'muddy_plains',
    'orbital_earth',
  ];
  const validStyles: DioramaStyleLayerId[] = [
    'modern_tactical',
    'blood_dragon_neon',
    'ww1_sepia_mud',
    'ww2_newsreel_olive',
    'scifi_orbital_cyan',
    'ai_swarm_amber',
  ];

  const terrain =
    typeof data.terrain === 'string' && validTerrains.includes(data.terrain as TerrainHeightKind)
      ? (data.terrain as TerrainHeightKind)
      : 'desert_dunes';
  const styleLayer =
    typeof data.styleLayer === 'string' && validStyles.includes(data.styleLayer as DioramaStyleLayerId)
      ? (data.styleLayer as DioramaStyleLayerId)
      : 'modern_tactical';
  const durationSec =
    typeof data.durationSec === 'number' && Number.isFinite(data.durationSec)
      ? Math.max(4, Math.min(60, data.durationSec))
      : 7.0;
  const seed = typeof data.seed === 'number' && Number.isFinite(data.seed) ? data.seed : 2026;
  const title = typeof data.title === 'string' && data.title.trim() ? data.title.trim() : 'Pasted Script Battle';
  const id = typeof data.id === 'string' && data.id.trim() ? data.id.trim() : `script_${seed}`;

  const items: SandboxPlacementItem[] = [];

  if (Array.isArray(data.items)) {
    for (const raw of data.items) {
      if (!raw || typeof raw !== 'object') continue;
      const it = raw as Record<string, unknown>;
      const cid = resolveCatalogIdSafe(String(it.catalogId ?? it.assetId ?? ''));
      if (!cid) {
        warnings.push(`Skipped unknown asset: ${String(it.catalogId ?? it.assetId)}`);
        continue;
      }
      const team: SandboxItemTeam =
        it.team === 'blue' || it.team === 'red' || it.team === 'prop' ? it.team : 'blue';
      items.push({
        id: String(it.id ?? `item_${items.length + 1}`),
        catalogId: cid,
        team,
        x: typeof it.x === 'number' ? it.x : 0,
        z: typeof it.z === 'number' ? it.z : 0,
        yawRad: typeof it.yawRad === 'number' ? it.yawRad : 0,
      });
    }
  } else {
    if (Array.isArray(data.units)) {
      for (const raw of data.units) {
        if (!raw || typeof raw !== 'object') continue;
        const u = raw as Record<string, unknown>;
        const cid = resolveCatalogIdSafe(String(u.assetId ?? u.catalogId ?? ''));
        if (!cid) {
          warnings.push(`Skipped unknown unit: ${String(u.assetId ?? u.catalogId)}`);
          continue;
        }
        const pos = (u.pos && typeof u.pos === 'object' ? u.pos : {}) as Record<string, unknown>;
        const team: SandboxItemTeam = u.faction === 'red' ? 'red' : 'blue';
        items.push({
          id: String(u.id ?? `unit_${items.length + 1}`),
          catalogId: cid,
          team,
          x: typeof pos.x === 'number' ? pos.x : team === 'blue' ? -4.0 : 4.0,
          z: typeof pos.z === 'number' ? pos.z : 0,
          yawRad: team === 'red' ? Math.PI : 0,
        });
      }
    }
    if (Array.isArray(data.props)) {
      for (const raw of data.props) {
        if (!raw || typeof raw !== 'object') continue;
        const p = raw as Record<string, unknown>;
        const cid = resolveCatalogIdSafe(String(p.assetId ?? p.catalogId ?? ''));
        if (!cid) {
          warnings.push(`Skipped unknown prop: ${String(p.assetId ?? p.catalogId)}`);
          continue;
        }
        const pos = (p.pos && typeof p.pos === 'object' ? p.pos : {}) as Record<string, unknown>;
        items.push({
          id: String(p.id ?? `prop_${items.length + 1}`),
          catalogId: cid,
          team: 'prop',
          x: typeof pos.x === 'number' ? pos.x : 0,
          z: typeof pos.z === 'number' ? pos.z : 0,
          yawRad: typeof p.yawRad === 'number' ? p.yawRad : 0,
        });
      }
    }
  }

  if (items.length === 0) {
    return { error: warnings.length ? warnings.join(' | ') : 'No valid units or props found in JSON.' };
  }

  return {
    config: {
      id,
      title,
      terrain,
      styleLayer,
      blueDoctrine: 'blitz_aggressive',
      redDoctrine: 'attrition_artillery',
      durationSec,
      seed,
      items,
    },
    warnings: warnings.length ? warnings : undefined,
  };
}

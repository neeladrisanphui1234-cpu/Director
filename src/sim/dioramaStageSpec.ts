/**
 * dioramaStageSpec.ts
 * Unified "Base-Builder" JSON layout contract + deterministic AI-vs-AI
 * tactical simulation planner.
 *
 * Instead of writing one monolithic preset per YouTube Short:
 *   1) Lay out terrain, style layer, props, units, and factions in JSON (`StageSpec`).
 *   2) Run `planAiVsAiSimulation()` once to get a deterministic timeline of moves,
 *      shots, rail-detach missiles, blasts, and knockback falls.
 *   3) Film the same simulation with timed camera cuts (overview zoom, chase,
 *      missile-follow, FPV, or bunker cutaway).
 */

import type { AABBCollider, TerrainHeightKind, Vec3 } from './dioramaCollisionAndPhysics';
import { detHash01 } from './dioramaCollisionAndPhysics';
import type { DioramaStyleLayerId, EraAssetId } from './dioramaEraPacks';

export type CameraCutMode =
  | 'overview_zoom'
  | 'chase'
  | 'missile_follow'
  | 'fpv_dive'
  | 'ground_third_person'
  | 'interior_cutaway';

export interface StagePropPlacement {
  id: string;
  assetId: EraAssetId | 'bunker' | 'sandbag_wall' | 'building' | 'boulder' | 'fuel_tank';
  pos: Vec3;
  yawRad?: number;
  scale?: number;
  solid?: boolean;
  size?: Vec3; // collider dimensions
}

export interface StageUnitPlacement {
  id: string;
  faction: 'blue' | 'red';
  role: 'assault' | 'armor' | 'air' | 'sam' | 'drone' | 'support';
  assetId: string;
  pos: Vec3;
  hp: number;
  speed: number;
  range: number;
  dps: number;
  /** Optional swappable modular gear slots. */
  loadout?: {
    camo?: string;
    helmet?: 'standard' | 'nvg' | 'pilot' | 'scifi_visor' | 'ww1_brodie';
    weapon?: 'rifle' | 'autocannon' | 'railgun' | 'atgm' | 'missile_pod';
  };
}

export interface StageCameraCut {
  startSec: number;
  endSec: number;
  mode: CameraCutMode;
  focusId?: string;
  fov?: number;
  offset?: Vec3;
}

export interface StageSpec {
  version: '1.0';
  title: string;
  durationSec: number;
  seed: number;
  terrain: TerrainHeightKind;
  styleLayer: DioramaStyleLayerId;
  props: StagePropPlacement[];
  units: StageUnitPlacement[];
  cameraCuts: StageCameraCut[];
}

export interface SimEventEntry {
  timeSec: number;
  type: 'move' | 'fire' | 'missile_launch' | 'blast' | 'hit' | 'eliminated';
  actorId: string;
  targetId?: string;
  pos: Vec3;
  power?: number;
}

export interface AiVsAiSimResult {
  winner: 'blue' | 'red' | 'stalemate';
  blueSurvivors: string[];
  redSurvivors: string[];
  events: SimEventEntry[];
  colliders: AABBCollider[];
}

/** Build solid AABB colliders directly from placed Stage props. */
export function buildStageColliders(props: readonly StagePropPlacement[]): AABBCollider[] {
  const out: AABBCollider[] = [];
  for (const p of props) {
    if (p.solid === false) continue;
    const s = p.size ?? { x: 2.2, y: 2.0, z: 2.2 };
    const sc = p.scale ?? 1.0;
    const hx = (s.x * sc) / 2;
    const hz = (s.z * sc) / 2;
    out.push({
      id: p.id,
      kind: p.assetId === 'boulder' ? 'boulder' : p.assetId === 'sandbag_wall' ? 'cover' : 'building',
      minX: p.pos.x - hx,
      maxX: p.pos.x + hx,
      minY: p.pos.y,
      maxY: p.pos.y + s.y * sc,
      minZ: p.pos.z - hz,
      maxZ: p.pos.z + hz,
      blocksProjectiles: true,
      blocksMovement: true,
    });
  }
  return out;
}

/**
 * Deterministic AI-vs-AI battle planner:
 * Steps every 0.25s with zero Math.random(), producing reproducible engagements,
 * missile launches, blasts, and eliminations ready for 60fps camera playback & SFX export.
 */
export function planAiVsAiSimulation(spec: StageSpec): AiVsAiSimResult {
  const colliders = buildStageColliders(spec.props);
  const events: SimEventEntry[] = [];

  const simUnits = spec.units.map((u, idx) => ({
    ...u,
    curPos: { ...u.pos },
    curHp: u.hp,
    cooldown: 0.4 + detHash01(spec.seed + idx * 9.7) * 0.9,
    alive: true,
  }));

  const dt = 0.25;
  const steps = Math.max(1, Math.floor(spec.durationSec / dt));

  for (let s = 0; s <= steps; s++) {
    const t = Number((s * dt).toFixed(2));
    for (const u of simUnits) {
      if (!u.alive) continue;
      const enemies = simUnits.filter((e) => e.alive && e.faction !== u.faction);
      if (enemies.length === 0) continue;

      // Nearest living enemy
      enemies.sort((a, b) => {
        const da = Math.hypot(a.curPos.x - u.curPos.x, a.curPos.z - u.curPos.z);
        const db = Math.hypot(b.curPos.x - u.curPos.x, b.curPos.z - u.curPos.z);
        return da - db;
      });
      const target = enemies[0];
      const dx = target.curPos.x - u.curPos.x;
      const dz = target.curPos.z - u.curPos.z;
      const dist = Math.hypot(dx, dz);

      if (dist > u.range * 0.88 && u.speed > 0) {
        const stepLen = Math.min(u.speed * dt, dist - u.range * 0.72);
        if (stepLen > 0.05) {
          u.curPos.x += (dx / dist) * stepLen;
          u.curPos.z += (dz / dist) * stepLen;
        }
      }

      u.cooldown -= dt;
      if (dist <= u.range && u.cooldown <= 0) {
        const isMissile = u.role === 'air' || u.role === 'sam' || u.role === 'drone';
        const dmg = u.dps * (isMissile ? 1.55 : 0.95);
        u.cooldown = isMissile ? 2.4 : 1.05;

        events.push({
          timeSec: t,
          type: isMissile ? 'missile_launch' : 'fire',
          actorId: u.id,
          targetId: target.id,
          pos: { ...u.curPos },
          power: isMissile ? 1.0 : 0.55,
        });

        const impactT = Number((t + (isMissile ? 0.9 : 0.15)).toFixed(2));
        if (impactT <= spec.durationSec) {
          target.curHp -= dmg;
          events.push({
            timeSec: impactT,
            type: isMissile ? 'blast' : 'hit',
            actorId: u.id,
            targetId: target.id,
            pos: { ...target.curPos },
            power: isMissile ? 1.25 : 0.65,
          });
          if (target.curHp <= 0 && target.alive) {
            target.alive = false;
            events.push({
              timeSec: impactT,
              type: 'eliminated',
              actorId: target.id,
              pos: { ...target.curPos },
              power: 1.5,
            });
          }
        }
      }
    }
  }

  events.sort((a, b) => a.timeSec - b.timeSec);
  const blueSurvivors = simUnits.filter((u) => u.alive && u.faction === 'blue').map((u) => u.id);
  const redSurvivors = simUnits.filter((u) => u.alive && u.faction === 'red').map((u) => u.id);

  let winner: 'blue' | 'red' | 'stalemate' = 'stalemate';
  if (blueSurvivors.length > redSurvivors.length) winner = 'blue';
  else if (redSurvivors.length > blueSurvivors.length) winner = 'red';

  return { winner, blueSurvivors, redSurvivors, events, colliders };
}

/**
 * dioramaAiCommanderSim.ts
 * Multi-domain AI-vs-AI Tactical Campaign & Battle Simulation Brain
 * with Layered Engagement Standoff & Self-Preservation AI (zero face-hugging):
 *  - Artillery / MLRS / SAM: longest standoff, reverses inside minStandoff
 *  - Tank / MBT: mid standoff, halts on firing line, backs off when heavily damaged
 *  - IFV / APC / Recon: shorter flanking standoff, stays clear of walls/blasts
 *  - Infantry: closest range, stops behind cover edges without clipping walls
 *  - Aircraft: holds safe flyby/orbit altitude above obstacles and terrain
 *
 * 100% deterministic f(t) — zero Math.random().
 */

import {
  detHash01,
  type AABBCollider,
  type TerrainHeightKind,
  type Vec3,
} from './dioramaCollisionAndPhysics';
import {
  clampToGroundY,
  resolveSolidCollisionIter,
} from './dioramaPhysicsHardening';

export type CommanderDoctrine =
  | 'blitz_aggressive'
  | 'attrition_artillery'
  | 'stealth_flank'
  | 'swarm_drone'
  | 'air_dominance';

export interface StandoffProfile {
  preferredRange: number;
  minStandoff: number;
  retreatThreshold: number; // HP ratio (0..1)
  moveSpeed: number;
  cruiseAltitude: number;
  collisionRadius: number;
}

/** Explicit class-specific engagement standoff & self-preservation distances (meters). */
export const UNIT_STANDOFF_PROFILES: Record<CampaignUnitState['kind'], StandoffProfile> = {
  artillery: { preferredRange: 22.0, minStandoff: 12.0, retreatThreshold: 0.45, moveSpeed: 1.4, cruiseAltitude: 0, collisionRadius: 1.45 },
  sam: { preferredRange: 19.5, minStandoff: 10.5, retreatThreshold: 0.42, moveSpeed: 1.3, cruiseAltitude: 0, collisionRadius: 1.55 },
  tank: { preferredRange: 11.5, minStandoff: 6.2, retreatThreshold: 0.3, moveSpeed: 2.8, cruiseAltitude: 0, collisionRadius: 1.4 },
  ifv: { preferredRange: 8.6, minStandoff: 4.8, retreatThreshold: 0.35, moveSpeed: 4.1, cruiseAltitude: 0, collisionRadius: 1.2 },
  infantry_squad: { preferredRange: 5.5, minStandoff: 3.1, retreatThreshold: 0.25, moveSpeed: 2.0, cruiseAltitude: 0, collisionRadius: 0.65 },
  drone_swarm: { preferredRange: 13.0, minStandoff: 6.0, retreatThreshold: 0.2, moveSpeed: 5.6, cruiseAltitude: 4.6, collisionRadius: 0.85 },
  fighter_jet: { preferredRange: 16.0, minStandoff: 8.5, retreatThreshold: 0.3, moveSpeed: 9.2, cruiseAltitude: 5.8, collisionRadius: 1.3 },
  cargo_drop: { preferredRange: 14.0, minStandoff: 7.0, retreatThreshold: 0.4, moveSpeed: 7.2, cruiseAltitude: 5.4, collisionRadius: 1.4 },
};

export function getStandoffProfile(kind: CampaignUnitState['kind']): StandoffProfile {
  return UNIT_STANDOFF_PROFILES[kind];
}

export interface TacticalObjectiveNode {
  id: string;
  label: string;
  pos: Vec3;
  owner: 'alpha' | 'beta' | 'neutral';
  supplyValue: number;
}

export interface CampaignUnitState {
  id: string;
  side: 'alpha' | 'beta';
  kind: 'infantry_squad' | 'tank' | 'ifv' | 'artillery' | 'fighter_jet' | 'cargo_drop' | 'drone_swarm' | 'sam';
  pos: Vec3;
  hp: number;
  maxHp: number;
  ammo: number;
  fuel: number;
  morale: number; // 0..100
  suppressed: boolean;
  /** Non-null until transport drops the squad onto the battlefield (zero magic spawns). */
  stowedInsideId?: string;
}

export interface CommanderOrder {
  tickSec: number;
  side: 'alpha' | 'beta';
  actorId: string;
  verb: 'advance' | 'flank' | 'hold_cover' | 'deploy_drop' | 'engage' | 'retreat_resupply' | 'capture';
  targetPos: Vec3;
  targetId?: string;
  rationale: string;
}

export interface AiBattleSimOutput {
  alphaDoctrine: CommanderDoctrine;
  betaDoctrine: CommanderDoctrine;
  winner: 'alpha' | 'beta' | 'stalemate';
  orders: CommanderOrder[];
  finalObjectives: TacticalObjectiveNode[];
  alphaAlive: number;
  betaAlive: number;
}

/**
 * Push a ground unit away from nearby living units so actors never stack inside each other.
 */
function separateFromPeers(
  unit: CampaignUnitState,
  peers: readonly CampaignUnitState[],
  minSep: number,
): Vec3 {
  let x = unit.pos.x;
  let z = unit.pos.z;
  for (let i = 0; i < peers.length; i++) {
    const p = peers[i];
    if (p.id === unit.id || p.hp <= 0 || p.stowedInsideId) continue;
    const dx = x - p.pos.x;
    const dz = z - p.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > 1e-4 && d < minSep) {
      const push = (minSep - d) * 0.52;
      x += (dx / d) * push;
      z += (dz / d) * push;
    }
  }
  return { x, y: unit.pos.y, z };
}

/**
 * Step a full deterministic AI-vs-AI multi-domain battle simulation.
 * Enforces explicit standoff bands, self-preservation retreats, solid collider
 * depenetration (`resolveSolidCollisionIter`), and safe aircraft altitudes.
 */
export function runAiCommanderBattle(params: {
  seed: number;
  durationSec: number;
  alphaDoctrine: CommanderDoctrine;
  betaDoctrine: CommanderDoctrine;
  units: readonly CampaignUnitState[];
  objectives: readonly TacticalObjectiveNode[];
  colliders?: readonly AABBCollider[];
  terrain?: TerrainHeightKind;
}): AiBattleSimOutput {
  const stepSec = 1.0;
  const ticks = Math.max(1, Math.floor(params.durationSec / stepSec));
  const units = params.units.map((u) => ({ ...u, pos: { ...u.pos } }));
  const objectives = params.objectives.map((o) => ({ ...o, pos: { ...o.pos } }));
  const colliders = params.colliders ?? [];
  const terrain = params.terrain ?? 'runway_tarmac';
  const orders: CommanderOrder[] = [];

  for (let tk = 0; tk < ticks; tk++) {
    const t = tk * stepSec;
    for (const u of units) {
      if (u.hp <= 0) continue;
      const profile = getStandoffProfile(u.kind);
      const isAir = profile.cruiseAltitude > 0;
      const doctrine = u.side === 'alpha' ? params.alphaDoctrine : params.betaDoctrine;
      const enemies = units.filter((e) => e.hp > 0 && e.side !== u.side && !e.stowedInsideId);

      // 1) Real transport drop deployment (never spawn out of nowhere)
      if (u.stowedInsideId) {
        const carrier = units.find((c) => c.id === u.stowedInsideId && c.hp > 0);
        if (carrier && t >= 3.0 + detHash01(params.seed + tk) * 4.0) {
          u.pos = clampToGroundY({ x: carrier.pos.x, y: 0, z: carrier.pos.z }, terrain, 0);
          u.stowedInsideId = undefined;
          orders.push({
            tickSec: t,
            side: u.side,
            actorId: u.id,
            verb: 'deploy_drop',
            targetPos: { ...u.pos },
            targetId: carrier.id,
            rationale: `${u.id} deployed from ${carrier.id}`,
          });
        }
        continue;
      }

      // 2) Low ammo/fuel or critical HP self-preservation -> reverse/pull back
      const hpRatio = u.hp / Math.max(1, u.maxHp);
      if (u.ammo <= 1 || u.fuel <= 12) {
        const homeNode = objectives.find((o) => o.owner === u.side) ?? objectives[0];
        if (homeNode) {
          u.ammo = Math.min(12, u.ammo + 3);
          u.fuel = Math.min(100, u.fuel + 25);
          u.morale = Math.min(100, u.morale + 10);
          orders.push({
            tickSec: t,
            side: u.side,
            actorId: u.id,
            verb: 'retreat_resupply',
            targetPos: { ...homeNode.pos },
            targetId: homeNode.id,
            rationale: `Resupply at ${homeNode.label}`,
          });
          continue;
        }
      }

      // 3) Suppression recovery / cover hold
      if (u.suppressed && u.morale < 45) {
        u.morale += 14;
        u.suppressed = u.morale < 55;
        orders.push({
          tickSec: t,
          side: u.side,
          actorId: u.id,
          verb: 'hold_cover',
          targetPos: { ...u.pos },
          rationale: 'Suppressed — holding cover edge to recover morale',
        });
        continue;
      }

      // 4) Standoff-enforced engagement & self-preservation maneuvering
      if (enemies.length > 0 && (doctrine === 'blitz_aggressive' || doctrine === 'air_dominance' || tk % 2 === 0)) {
        enemies.sort((a, b) => {
          const da = Math.hypot(a.pos.x - u.pos.x, a.pos.z - u.pos.z);
          const db = Math.hypot(b.pos.x - u.pos.x, b.pos.z - u.pos.z);
          return da - db;
        });
        const target = enemies[0];
        const dx = target.pos.x - u.pos.x;
        const dz = target.pos.z - u.pos.z;
        const dist = Math.max(0.1, Math.hypot(dx, dz));
        const ux = dx / dist;
        const uz = dz / dist;

        // Enforce self-preservation retreat / reverse if enemy breaches minStandoff OR unit is damaged
        if (dist < profile.minStandoff || hpRatio <= profile.retreatThreshold) {
          const revStep = profile.moveSpeed * 0.72;
          let nextPos: Vec3 = {
            x: u.pos.x - ux * revStep,
            y: isAir ? profile.cruiseAltitude : u.pos.y,
            z: u.pos.z - uz * revStep,
          };
          if (!isAir) {
            nextPos = resolveSolidCollisionIter(nextPos, profile.collisionRadius, colliders, 4);
            nextPos = clampToGroundY(nextPos, terrain, 0);
            u.pos = separateFromPeers({ ...u, pos: nextPos }, units, 2.2);
          } else {
            u.pos = { x: nextPos.x, y: profile.cruiseAltitude, z: nextPos.z };
          }
          u.fuel = Math.max(0, u.fuel - 2);
          orders.push({
            tickSec: t,
            side: u.side,
            actorId: u.id,
            verb: 'retreat_resupply',
            targetPos: { ...u.pos },
            targetId: target.id,
            rationale:
              dist < profile.minStandoff
                ? `Reversing to preserve ${profile.minStandoff.toFixed(1)}m standoff`
                : `Pulling back (${Math.round(hpRatio * 100)}% HP)`,
          });
          continue;
        }

        // Fire from preferred standoff range — halt cleanly without ramming!
        if (dist <= profile.preferredRange) {
          const dmg =
            u.kind === 'tank' ? 28 : u.kind === 'fighter_jet' ? 34 : u.kind === 'artillery' || u.kind === 'sam' ? 26 : 16;
          target.hp -= dmg;
          target.morale = Math.max(0, target.morale - 18);
          target.suppressed = target.morale < 50;
          u.ammo = Math.max(0, u.ammo - 1);
          u.fuel = Math.max(0, u.fuel - (isAir ? 6 : 1));
          orders.push({
            tickSec: t,
            side: u.side,
            actorId: u.id,
            verb: 'engage',
            targetPos: { ...target.pos },
            targetId: target.id,
            rationale: `${doctrine} firing from ${dist.toFixed(1)}m standoff`,
          });
          continue;
        }

        // Advance only to preferred standoff band (never face-hug), resolving solid cover collisions
        const desiredGap = profile.preferredRange * 0.88;
        const maxStep = Math.min(profile.moveSpeed, Math.max(0, dist - desiredGap));
        const flankSign =
          u.kind === 'ifv' || doctrine === 'stealth_flank'
            ? (detHash01(params.seed + u.pos.z) > 0.5 ? 1 : -1)
            : 0;
        let nextPos: Vec3 = {
          x: u.pos.x + ux * maxStep - uz * flankSign * 0.9,
          y: isAir ? profile.cruiseAltitude : u.pos.y,
          z: u.pos.z + uz * maxStep + ux * flankSign * 0.9,
        };
        if (!isAir) {
          nextPos = resolveSolidCollisionIter(nextPos, profile.collisionRadius, colliders, 4);
          nextPos = clampToGroundY(nextPos, terrain, 0);
          u.pos = separateFromPeers({ ...u, pos: nextPos }, units, 2.2);
        } else {
          u.pos = { x: nextPos.x, y: profile.cruiseAltitude, z: nextPos.z };
        }
        u.fuel = Math.max(0, u.fuel - 3);
        orders.push({
          tickSec: t,
          side: u.side,
          actorId: u.id,
          verb: flankSign !== 0 ? 'flank' : 'advance',
          targetPos: { ...u.pos },
          targetId: target.id,
          rationale: `${doctrine} closing to ${profile.preferredRange.toFixed(1)}m standoff`,
        });
        continue;
      }

      // 5) Capture nearest contested objective node (respecting solid cover)
      const obj = objectives.find((o) => o.owner !== u.side);
      if (obj) {
        const dx = obj.pos.x - u.pos.x;
        const dz = obj.pos.z - u.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < Math.max(4.0, profile.minStandoff)) {
          obj.owner = u.side;
          orders.push({
            tickSec: t,
            side: u.side,
            actorId: u.id,
            verb: 'capture',
            targetPos: { ...obj.pos },
            targetId: obj.id,
            rationale: `Captured ${obj.label}`,
          });
        } else {
          let nextPos: Vec3 = {
            x: u.pos.x + (dx / dist) * Math.min(profile.moveSpeed, dist - profile.minStandoff),
            y: isAir ? profile.cruiseAltitude : u.pos.y,
            z: u.pos.z + (dz / dist) * Math.min(profile.moveSpeed, dist - profile.minStandoff),
          };
          if (!isAir) {
            nextPos = resolveSolidCollisionIter(nextPos, profile.collisionRadius, colliders, 4);
            nextPos = clampToGroundY(nextPos, terrain, 0);
            u.pos = separateFromPeers({ ...u, pos: nextPos }, units, 2.2);
          } else {
            u.pos = { x: nextPos.x, y: profile.cruiseAltitude, z: nextPos.z };
          }
          orders.push({
            tickSec: t,
            side: u.side,
            actorId: u.id,
            verb: 'advance',
            targetPos: { ...u.pos },
            targetId: obj.id,
            rationale: `Push toward ${obj.label}`,
          });
        }
      }
    }
  }

  const alphaAlive = units.filter((u) => u.side === 'alpha' && u.hp > 0).length;
  const betaAlive = units.filter((u) => u.side === 'beta' && u.hp > 0).length;
  const alphaScore = alphaAlive * 2 + objectives.filter((o) => o.owner === 'alpha').length * 3;
  const betaScore = betaAlive * 2 + objectives.filter((o) => o.owner === 'beta').length * 3;
  const winner = alphaScore > betaScore ? 'alpha' : betaScore > alphaScore ? 'beta' : 'stalemate';

  return {
    alphaDoctrine: params.alphaDoctrine,
    betaDoctrine: params.betaDoctrine,
    winner,
    orders,
    finalObjectives: objectives,
    alphaAlive,
    betaAlive,
  };
}

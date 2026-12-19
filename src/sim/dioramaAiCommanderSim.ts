/**
 * dioramaAiCommanderSim.ts
 * Multi-domain AI-vs-AI Tactical Campaign & Battle Simulation Brain
 * (built for scenarios like "Grok vs Gemini" leading opposing Axis/Allied
 * or modern/sci-fi forces across supply lines, transport drops, flanking,
 * suppression, capture points, and air support — 100% deterministic f(t)).
 */

import { detHash01, type Vec3 } from './dioramaCollisionAndPhysics';

export type CommanderDoctrine =
  | 'blitz_aggressive'
  | 'attrition_artillery'
  | 'stealth_flank'
  | 'swarm_drone'
  | 'air_dominance';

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
 * Step a full deterministic AI-vs-AI multi-domain battle simulation.
 * Unlike simple scripted demos, every unit tracks HP, ammo, fuel, morale,
 * suppression, supply-node ownership, and real transport deployment orders.
 */
export function runAiCommanderBattle(params: {
  seed: number;
  durationSec: number;
  alphaDoctrine: CommanderDoctrine;
  betaDoctrine: CommanderDoctrine;
  units: readonly CampaignUnitState[];
  objectives: readonly TacticalObjectiveNode[];
}): AiBattleSimOutput {
  const stepSec = 1.0;
  const ticks = Math.max(1, Math.floor(params.durationSec / stepSec));
  const units = params.units.map((u) => ({ ...u, pos: { ...u.pos } }));
  const objectives = params.objectives.map((o) => ({ ...o, pos: { ...o.pos } }));
  const orders: CommanderOrder[] = [];

  for (let tk = 0; tk < ticks; tk++) {
    const t = tk * stepSec;
    for (const u of units) {
      if (u.hp <= 0) continue;
      const doctrine = u.side === 'alpha' ? params.alphaDoctrine : params.betaDoctrine;
      const enemies = units.filter((e) => e.hp > 0 && e.side !== u.side && !e.stowedInsideId);

      // 1) Real transport drop deployment (never spawn out of nowhere)
      if (u.stowedInsideId) {
        const carrier = units.find((c) => c.id === u.stowedInsideId && c.hp > 0);
        if (carrier && t >= 3.0 + detHash01(params.seed + tk) * 4.0) {
          u.pos = { x: carrier.pos.x, y: 0, z: carrier.pos.z };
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

      // 2) Low ammo/fuel -> pull back to nearest friendly supply node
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
          rationale: 'Suppressed — holding cover to recover morale',
        });
        continue;
      }

      // 4) Pick doctrine-weighted engagement or objective push
      if (enemies.length > 0 && (doctrine === 'blitz_aggressive' || doctrine === 'air_dominance' || tk % 2 === 0)) {
        enemies.sort((a, b) => {
          const da = Math.hypot(a.pos.x - u.pos.x, a.pos.z - u.pos.z);
          const db = Math.hypot(b.pos.x - u.pos.x, b.pos.z - u.pos.z);
          return da - db;
        });
        const target = enemies[0];
        const dist = Math.hypot(target.pos.x - u.pos.x, target.pos.z - u.pos.z);
        const effRange = u.kind === 'artillery' || u.kind === 'fighter_jet' || u.kind === 'sam' ? 36 : 18;

        if (dist <= effRange) {
          const dmg =
            (u.kind === 'tank' ? 28 : u.kind === 'fighter_jet' ? 34 : u.kind === 'artillery' ? 24 : 16) *
            (u.side === 'alpha' ? 1.0 : 1.0);
          target.hp -= dmg;
          target.morale = Math.max(0, target.morale - 18);
          target.suppressed = target.morale < 50;
          u.ammo = Math.max(0, u.ammo - 1);
          u.fuel = Math.max(0, u.fuel - (u.kind === 'fighter_jet' ? 8 : 2));
          orders.push({
            tickSec: t,
            side: u.side,
            actorId: u.id,
            verb: 'engage',
            targetPos: { ...target.pos },
            targetId: target.id,
            rationale: `${doctrine} engage on ${target.kind}`,
          });
          continue;
        }

        const flankSign = doctrine === 'stealth_flank' ? (detHash01(params.seed + u.pos.z) > 0.5 ? 1 : -1) : 0;
        const speed = u.kind === 'fighter_jet' ? 10 : u.kind === 'tank' || u.kind === 'ifv' ? 4.5 : 2.6;
        const dx = target.pos.x - u.pos.x;
        const dz = target.pos.z - u.pos.z + flankSign * 4.5;
        const len = Math.max(0.1, Math.hypot(dx, dz));
        u.pos.x += (dx / len) * speed;
        u.pos.z += (dz / len) * speed;
        u.fuel = Math.max(0, u.fuel - 3);
        orders.push({
          tickSec: t,
          side: u.side,
          actorId: u.id,
          verb: flankSign !== 0 ? 'flank' : 'advance',
          targetPos: { ...u.pos },
          targetId: target.id,
          rationale: `${doctrine} maneuver`,
        });
        continue;
      }

      // 5) Capture nearest contested objective node
      const obj = objectives.find((o) => o.owner !== u.side);
      if (obj) {
        const dx = obj.pos.x - u.pos.x;
        const dz = obj.pos.z - u.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 4.0) {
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
          u.pos.x += (dx / dist) * 3.0;
          u.pos.z += (dz / dist) * 3.0;
          orders.push({
            tickSec: t,
            side: u.side,
            actorId: u.id,
            verb: 'advance',
            targetPos: { ...obj.pos },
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

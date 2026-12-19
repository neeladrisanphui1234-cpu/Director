import { SoundEngine } from '../audio/SoundEngine';
import { BattleEngine } from './BattleEngine';
import { getJetBellyPylonWorldPos, KARGIL_DURATION_SEC, KARGIL_LGB_IMPACT_T, KARGIL_LGB_RELEASE_T } from './KargilLevel';
import { LONGEWALA_DURATION_SEC, LONGEWALA_ORDNANCE_IMPACT_T, LONGEWALA_ORDNANCE_RELEASE_T } from './LongewalaLevel';

function verifyCampaign(
  id: 'SIM_KARGIL_1999' | 'SIM_LONGEWALA_1971',
  durationSec: number,
  releaseT: number,
  impactT: number,
  flagTime: number,
) {
  const sound = new SoundEngine({ startMuted: true });
  const engine = new BattleEngine(sound);
  engine.startContinuousLevel(id);

  const totalFrames = Math.round(durationSec * 60);
  const dt = 1 / 60;
  let nanCount = 0;
  let ewJamMax = 0;
  let hitStopSeen = false;
  let lgbReleasedFrame = -1;
  let lgbImpactFrame = -1;
  let lgbDistAtImpact = Infinity;
  let releaseDeltaPx = Infinity;
  let flagEarlyCount = 0;
  let flagLateMaxHoist = 0;
  let minJetSep = Infinity;
  let strideMovingChecks = 0;
  let strideAdvancedChecks = 0;
  const prevStride = new Map<number, { x: number; phase: number }>();

  for (let f = 0; f <= totalFrames; f++) {
    const t = engine.kargilTime;
    if (!Number.isFinite(engine.camera.x) || !Number.isFinite(engine.camera.y) || !Number.isFinite(engine.camera.zoom)) {
      nanCount++;
    }
    ewJamMax = Math.max(ewJamMax, engine.ewJamTimer);
    if (engine.camera.hitStopFrames > 0) hitStopSeen = true;

    const flag = engine.props.find((p) => p.kind === 'flag_pole');
    if (t < flagTime - 0.05 && flag) {
      flagEarlyCount++;
    }
    if (t >= flagTime + 1.0 && flag) {
      flagLateMaxHoist = Math.max(flagLateMaxHoist, flag.stateValue ?? 0);
    }

    const activeJets = engine.units.filter((u) => u.kind === 'fighter_jet' && u.alive && u.x > -50 && u.x < 8700);
    for (let i = 0; i < activeJets.length; i++) {
      for (let j = i + 1; j < activeJets.length; j++) {
        const d = Math.hypot(activeJets[i].x - activeJets[j].x, activeJets[i].y - activeJets[j].y);
        minJetSep = Math.min(minJetSep, d);
      }
    }

    for (const u of engine.units) {
      if (!Number.isFinite(u.x) || !Number.isFinite(u.y) || !Number.isFinite(u.walkPhase)) nanCount++;
      if (u.kind === 'rifleman' && u.alive && u.moveSpeed > 15) {
        const prev = prevStride.get(u.id);
        if (prev && Math.abs(u.x - prev.x) > 0.2) {
          strideMovingChecks++;
          if (Math.abs(u.walkPhase - prev.phase) > 0.01) {
            strideAdvancedChecks++;
          }
        }
        prevStride.set(u.id, { x: u.x, phase: u.walkPhase });
      }
    }

    const lead = engine.units.find((u) => u.kargilRole === 'mirage_lead');
    const bomb = engine.projectiles.find((p) => p.kind === 'lgb_bomb');
    if (lgbReleasedFrame === -1 && bomb && lead) {
      lgbReleasedFrame = f;
      const pylon = getJetBellyPylonWorldPos(lead);
      releaseDeltaPx = Math.hypot(bomb.x - pylon.x, bomb.y - pylon.y);
    }
    if (bomb && t >= impactT - 0.02 && t <= impactT + 0.02) {
      const tx = bomb.targetX ?? 0;
      const ty = bomb.targetY ?? 0;
      lgbDistAtImpact = Math.min(lgbDistAtImpact, Math.hypot(bomb.x - tx, bomb.y - ty));
    }
    if (lgbImpactFrame === -1 && engine.craters.some((c) => c.radius >= 90)) {
      lgbImpactFrame = f;
    }

    engine.update(dt);
  }

  return {
    id,
    totalFrames,
    endTime: Number(engine.kargilTime.toFixed(2)),
    endTitle: `${engine.kargilEndTitleLine1} / ${engine.kargilEndTitleLine2}`,
    nanCount,
    ewJamMax,
    hitStopSeen,
    lgbReleasedFrame,
    expectedReleaseFrame: Math.round(releaseT * 60),
    releaseDeltaPx: Number(releaseDeltaPx.toFixed(3)),
    lgbImpactFrame,
    expectedImpactFrame: Math.round(impactT * 60),
    lgbDistAtImpact: Number(lgbDistAtImpact.toFixed(3)),
    flagEarlyCount,
    flagLateMaxHoist: Number(flagLateMaxHoist.toFixed(3)),
    minJetSep: Number(minJetSep.toFixed(1)),
    strideRatio: `${strideAdvancedChecks}/${strideMovingChecks}`,
  };
}

const r1 = verifyCampaign('SIM_KARGIL_1999', KARGIL_DURATION_SEC, KARGIL_LGB_RELEASE_T, KARGIL_LGB_IMPACT_T, 40.0);
const r2 = verifyCampaign('SIM_LONGEWALA_1971', LONGEWALA_DURATION_SEC, LONGEWALA_ORDNANCE_RELEASE_T, LONGEWALA_ORDNANCE_IMPACT_T, 37.2);
console.log(JSON.stringify({ kargil: r1, longewala: r2 }, null, 2));

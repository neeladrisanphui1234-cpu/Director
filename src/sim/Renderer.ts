import { BattleEngine, CAMERA_PIVOT_Y, CANVAS_H, CANVAS_W, WORLD_W } from './BattleEngine';
import { drawCountryRoundel, resolveCountryHardware } from './countryHardware';
import { drawMastFlag, drawMountedFlag, drawTurretFlag } from './factionFlags';
import { getKargilDynamicPalette } from './KargilLevel';
import { getLongewalaDynamicPalette } from './LongewalaLevel';
import {
  getDestroyerRigImages,
  getFighterAirframeImage,
  getIfvRigImages,
  getMlrsLauncherImages,
  getSamLauncherImages,
  getSamMissileImage,
  getTankRigImages,
  preloadAllRigs,
  type FighterRigFamily,
  type TankRigFamily,
} from './rigLoader';
import type {
  CalloutBubble,
  DestructibleBuilding,
  FactionTheme,
  Projectile,
  RoadCar,
  ScenarioConfig,
  StylePreset,
  TerrainProp,
  Unit,
} from './types';

const INK = '#090d16';

const EASTERN_TANK_ISOS = new Set(['RU', 'IN', 'KP', 'UA']);
const WESTERN_TANK_ISOS = new Set(['US', 'JP', 'KR', 'DE', 'FR', 'GB', 'UK', 'CA', 'IL', 'TW']);
const PLA_TANK_ISOS = new Set(['CN', 'PK']);

const WESTERN_JET_ISOS = new Set(['US', 'JP', 'KR', 'DE', 'FR', 'GB', 'UK', 'CA', 'IL', 'TW']);
const EASTERN_JET_ISOS = new Set(['RU', 'IN', 'KP', 'UA', 'CN', 'PK']);

function normalizeThemeIso(pal: FactionTheme): string {
  return (pal.id || '').trim().toUpperCase().replace(/^COUNTRY:/, '');
}

function resolveLiveTankFamily(pal: FactionTheme): TankRigFamily {
  const iso = normalizeThemeIso(pal);
  if (EASTERN_TANK_ISOS.has(iso)) return 't90';
  if (WESTERN_TANK_ISOS.has(iso)) return 'abrams';
  if (PLA_TANK_ISOS.has(iso)) return 'type99a';

  const hw = resolveCountryHardware(pal);
  if (hw.key === 'RUSSIA' || hw.key === 'INDIA' || hw.key === 'NORTH_KOREA' || hw.key === 'UKRAINE' || hw.key === 'IRAN') {
    return 't90';
  }
  if (hw.key === 'CHINA' || hw.key === 'PAKISTAN' || hw.tank === 'ztz_wedge' || hw.tank === 'alkhalid_wedge') {
    return 'type99a';
  }
  if (
    hw.key === 'USA' ||
    hw.key === 'NATO' ||
    hw.key === 'JAPAN' ||
    hw.key === 'SOUTH_KOREA' ||
    hw.key === 'TAIWAN' ||
    hw.key === 'ISRAEL' ||
    hw.tank === 'abrams_angular' ||
    pal.id === 'cyan_gold' ||
    pal.id === 'nato'
  ) {
    return 'abrams';
  }
  return 't90';
}

function resolveLiveFighterFamily(pal: FactionTheme): FighterRigFamily {
  const iso = normalizeThemeIso(pal);
  if (WESTERN_JET_ISOS.has(iso)) return 'f35';
  if (EASTERN_JET_ISOS.has(iso)) return 'su30';

  const hw = resolveCountryHardware(pal);
  if (
    hw.key === 'RUSSIA' ||
    hw.key === 'INDIA' ||
    hw.key === 'NORTH_KOREA' ||
    hw.key === 'UKRAINE' ||
    hw.key === 'CHINA' ||
    hw.key === 'PAKISTAN' ||
    hw.key === 'IRAN' ||
    hw.fighter === 'twin_flanker' ||
    hw.fighter === 'canard_stealth' ||
    pal.id === 'crimson'
  ) {
    return 'su30';
  }
  return 'f35';
}

const LIVE_TANK_SPECS: Record<
  TankRigFamily,
  {
    hullW: number;
    hullRatio: number;
    ringXFrac: number;
    ringYFrac: number;
    turretW: number;
    turretRatio: number;
    turretPivotXFrac: number;
    turretPivotYFrac: number;
    mantletXFrac: number;
    mantletYFrac: number;
    barrelW: number;
    barrelRatio: number;
    barrelPivotXFrac: number;
    barrelPivotYFrac: number;
    barrelBoreEndFrac: number;
  }
> = {
  t90: {
    hullW: 118,
    hullRatio: 275 / 900,
    ringXFrac: 0.49,
    ringYFrac: 0.145,
    turretW: 78,
    turretRatio: 458 / 900,
    turretPivotXFrac: 0.51,
    turretPivotYFrac: 0.945,
    mantletXFrac: 0.82,
    mantletYFrac: 0.66,
    barrelW: 70,
    barrelRatio: 131 / 900,
    barrelPivotXFrac: 0.06,
    barrelPivotYFrac: 0.508,
    barrelBoreEndFrac: 0.9922,
  },
  abrams: {
    hullW: 120,
    hullRatio: 285 / 900,
    ringXFrac: 0.465,
    ringYFrac: 0.145,
    turretW: 88,
    turretRatio: 421 / 900,
    turretPivotXFrac: 0.582,
    turretPivotYFrac: 0.965,
    mantletXFrac: 0.915,
    mantletYFrac: 0.625,
    barrelW: 76,
    barrelRatio: 141 / 900,
    barrelPivotXFrac: 0.095,
    barrelPivotYFrac: 0.5,
    barrelBoreEndFrac: 0.9922,
  },
  type99a: {
    hullW: 118,
    hullRatio: 274 / 900,
    ringXFrac: 0.48,
    ringYFrac: 0.145,
    turretW: 86,
    turretRatio: 549 / 900,
    turretPivotXFrac: 0.582,
    turretPivotYFrac: 0.968,
    mantletXFrac: 0.885,
    mantletYFrac: 0.715,
    barrelW: 72,
    barrelRatio: 131 / 899,
    barrelPivotXFrac: 0.065,
    barrelPivotYFrac: 0.5,
    barrelBoreEndFrac: 0.9922,
  },
};

const LIVE_IFV_SPEC = {
  hullW: 112,
  hullRatio: 301 / 900,
  ringXFrac: 0.495,
  ringYFrac: 0.19,
  turretW: 59,
  turretRatio: 495 / 900,
  turretPivotXFrac: 0.47,
  turretPivotYFrac: 0.955,
  mantletXFrac: 0.805,
  mantletYFrac: 0.625,
  barrelW: 57,
  barrelRatio: 138 / 900,
  barrelPivotXFrac: 0.11,
  barrelPivotYFrac: 0.46,
  barrelBoreEndFrac: 0.985,
} as const;

export class BattleRenderer {
  private fxBaseCanvas: HTMLCanvasElement | null = null;
  private fxTintCanvas: HTMLCanvasElement | null = null;
  private decalCanvas: HTMLCanvasElement | null = null;
  private syncedDecalGen = -1;
  private nvgNoisePattern: CanvasPattern | null = null;
  private nvgNoiseCanvas: HTMLCanvasElement | null = null;
  private halftonePattern: CanvasPattern | null = null;

  constructor() {
    preloadAllRigs();
  }

  private getEffectiveScenario(engine: BattleEngine): ScenarioConfig {
    let s = engine.scenario;
    if (engine.forgeState.active && engine.forgeState.mapId === 'DESERT_CORRIDOR') {
      s = {
        ...s,
        hasOceanChannel: false,
        palette: {
          ...s.palette,
          skyTop: '#1c120b',
          skyMid: '#4c2c16',
          skyBottom: '#93582c',
          horizonGlow: 'rgba(251, 146, 60, 0.36)',
          farRidge: '#3f2616',
          midRidge: '#5c3821',
          nearTerrain: '#7d4d2c',
          groundTop: '#c28e5a',
          groundMid: '#8a5c34',
          groundDeep: '#4a3019',
          subterranean: '#1e1209',
          ambientParticleColor: '#fed7aa',
          accentLight: '#fb923c',
          fogColor: 'rgba(180, 110, 55, 0.25)',
        },
      };
    }

    if (engine.stylePreset === 'BLOOD_DRAGON_NEON') {
      return {
        ...s,
        palette: {
          ...s.palette,
          skyTop: '#0b0320',
          skyMid: '#1a063b',
          skyBottom: '#4c0b5e',
          horizonGlow: 'rgba(255, 42, 133, 0.42)',
          farRidge: '#130533',
          midRidge: '#1f084d',
          nearTerrain: '#310a6b',
          groundTop: '#00f5ff',
          groundMid: '#160736',
          groundDeep: '#0c0322',
          subterranean: '#060114',
          ambientParticleColor: '#00f5ff',
          accentLight: '#ff2a85',
          fogColor: 'rgba(255, 42, 133, 0.18)',
        },
      };
    }

    if (engine.stylePreset === 'WAR_DOC_MUTED') {
      return {
        ...s,
        palette: {
          ...s.palette,
          skyTop: '#14181f',
          skyMid: '#232931',
          skyBottom: '#3c434d',
          horizonGlow: 'rgba(245, 158, 11, 0.28)',
          farRidge: '#1b2129',
          midRidge: '#282f38',
          nearTerrain: '#373e47',
          groundTop: '#565d66',
          groundMid: '#2b313a',
          groundDeep: '#181c22',
          subterranean: '#0c0f13',
          ambientParticleColor: '#f59e0b',
          accentLight: '#f59e0b',
          fogColor: 'rgba(148, 163, 184, 0.26)',
        },
      };
    }

    if (engine.stylePreset === 'FLIR_RECON') {
      return {
        ...s,
        palette: {
          ...s.palette,
          skyTop: '#06090f',
          skyMid: '#0d141e',
          skyBottom: '#162130',
          horizonGlow: 'rgba(255, 176, 32, 0.2)',
          farRidge: '#0b111a',
          midRidge: '#121b28',
          nearTerrain: '#1b2636',
          groundTop: '#2b394c',
          groundMid: '#121a24',
          groundDeep: '#090d14',
          subterranean: '#05070a',
          ambientParticleColor: '#ffb020',
          accentLight: '#ffb020',
          fogColor: 'rgba(22, 33, 48, 0.34)',
        },
      };
    }

    if (engine.kargilMode) {
      const pal =
        engine.continuousCampaignId === 'SIM_LONGEWALA_1971'
          ? getLongewalaDynamicPalette(engine.kargilTime, s.palette)
          : getKargilDynamicPalette(engine.kargilTime, s.palette);
      return {
        ...s,
        palette: pal,
      };
    }

    return s;
  }

  private getStyleInk(preset: StylePreset): string {
    if (preset === 'WAR_DOC_MUTED') return '#1e293b';
    if (preset === 'BLOOD_DRAGON_NEON') return '#070214';
    if (preset === 'FLIR_RECON') return '#334155';
    return '#090d16';
  }

  private getEffectiveFactionTheme(pal: FactionTheme, faction: 'blue' | 'red', preset: StylePreset): FactionTheme {
    if (preset === 'BLOOD_DRAGON_NEON') {
      if (faction === 'blue') {
        return {
          ...pal,
          primary: '#00f5ff',
          highlight: '#7df9ff',
          armor: '#162447',
          armorHighlight: '#00f5ff',
          armorShadow: '#090d24',
          visor: '#00f5ff',
          tracer: '#00f5ff',
        };
      }
      return {
        ...pal,
        primary: '#ff2a85',
        highlight: '#ff77b7',
        armor: '#2e0b3f',
        armorHighlight: '#ff2a85',
        armorShadow: '#140321',
        visor: '#ffea00',
        tracer: '#ff2a85',
      };
    }
    if (preset === 'WAR_DOC_MUTED') {
      if (faction === 'blue') {
        return {
          ...pal,
          primary: '#64748b',
          highlight: '#cbd5e1',
          armor: '#475569',
          armorHighlight: '#94a3b8',
          armorShadow: '#1e293b',
          visor: '#f59e0b',
          tracer: '#f59e0b',
        };
      }
      return {
        ...pal,
        primary: '#785a4c',
        highlight: '#d6b49c',
        armor: '#574239',
        armorHighlight: '#9c7b6b',
        armorShadow: '#291e1a',
        visor: '#fb923c',
        tracer: '#fb923c',
      };
    }
    if (preset === 'FLIR_RECON') {
      return {
        ...pal,
        primary: faction === 'blue' ? '#ffb020' : '#ff6b00',
        highlight: '#ffffff',
        armor: '#d97706',
        armorHighlight: '#fef3c7',
        armorShadow: '#451a03',
        visor: '#ffffff',
        tracer: '#fffbeb',
      };
    }
    return pal;
  }

  public render(ctx: CanvasRenderingContext2D, engine: BattleEngine, glitchEnabled = true): void {
    const s = this.getEffectiveScenario(engine);
    const cam = engine.camera;
    const cw = ctx.canvas.width || CANVAS_W;
    const ch = ctx.canvas.height || CANVAS_H;
    const isWide = cw > ch;
    const pivotY = isWide && engine.kargilMode ? ch * 0.42 : ch * (CAMERA_PIVOT_Y / CANVAS_H);
    const renderZoom = isWide && engine.kargilMode ? cam.zoom * (ch / 1920) * 1.4 : cam.zoom;

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Dedicated 4-Act Cutaway (Acts 1-3 hard-cut away from the battlefield)
    if (
      engine.sequence.active &&
      (engine.sequence.phase === 'ACT1_BUNKER' ||
        engine.sequence.phase === 'ACT2_ASCENT' ||
        engine.sequence.phase === 'ACT3_REENTRY')
    ) {
      this.renderNukeCutawayActs(ctx, engine);
      this.drawCutawayPostFX(
        ctx,
        engine.sequence.timer,
        engine.sequence.phase === 'ACT1_BUNKER' ? '#fbbf24' : '#fb923c',
        engine.sequence.phase === 'ACT1_BUNKER' ? 0.95 : 0.6
      );
      if (cam.rgbSplitFrames > 0 || cam.aberration > 0.02) {
        this.applyChromaticAberration(
          ctx,
          cam.aberration,
          cam.rgbSplitFrames > 0 ? cam.rgbSplitPx : undefined
        );
      }
      this.drawLowerSafeZoneWash(ctx, 1520);
      ctx.restore();
      return;
    }

    // 6 Hero Cutaways (5.0s each)
    if (engine.heroCutscene.active && engine.heroCutscene.kind !== 'IDLE') {
      this.renderHeroCutaway(ctx, engine);
      const emberHex =
        engine.heroCutscene.kind === 'SATELLITE_ORBIT_LOCK'
          ? '#38bdf8'
          : engine.heroCutscene.kind === 'TANK_INTERIOR_CREW'
            ? '#ff6a00'
            : engine.heroCutscene.kind === 'MEDIC_CPR_EVAC'
              ? '#ef4444'
              : engine.heroCutscene.kind === 'SHIP_SINKING'
                ? '#fb923c'
                : '#fbbf24';
      this.drawCutawayPostFX(ctx, engine.heroCutscene.timer, emberHex, 0.72);
      if (cam.rgbSplitFrames > 0 || cam.aberration > 0.02) {
        this.applyChromaticAberration(
          ctx,
          cam.aberration,
          cam.rgbSplitFrames > 0 ? cam.rgbSplitPx : undefined
        );
      }
      if (engine.mapZoomTransition.active) {
        const p = engine.mapZoomTransition.progress;
        const mapAlpha = p < 0.45 ? 1 : Math.max(0, 1 - (p - 0.45) / 0.55);
        if (mapAlpha > 0.01) {
          this.renderTacticalCaptureMap(ctx, engine, mapAlpha);
        }
      }
      this.drawLowerSafeZoneWash(ctx, 1520);
      ctx.restore();
      return;
    }

    // Vector & Satellite Territorial Capture Map Overview
    if (engine.cameraMode === 'TACTICAL_MAP' && !engine.mapZoomTransition.active) {
      this.renderTacticalCaptureMap(ctx, engine, 1.0);
      this.applyStylePresetPostPass(ctx, engine, true);
      this.applyOpticsPostPass(ctx, engine, true);
      if (cam.rgbSplitFrames > 0 || cam.aberration > 0.02) {
        this.applyChromaticAberration(
          ctx,
          cam.aberration,
          cam.rgbSplitFrames > 0 ? cam.rgbSplitPx : undefined
        );
      }
      this.drawLowerSafeZoneWash(ctx, 1480, 0.55);
      ctx.restore();
      return;
    }

    // Birds-Eye UAV Top-Down 90° Tactical Overwatch Mode
    if (engine.cameraMode === 'BIRDS_EYE_OVERWATCH') {
      this.renderBirdsEyeOverwatch(ctx, engine);
      this.applyStylePresetPostPass(ctx, engine, true);
      this.applyOpticsPostPass(ctx, engine, true);
      if (cam.rgbSplitFrames > 0 || cam.aberration > 0.02) {
        this.applyChromaticAberration(
          ctx,
          cam.aberration,
          cam.rgbSplitFrames > 0 ? cam.rgbSplitPx : undefined
        );
      }
      if (engine.sequence.active && engine.sequence.phase === 'ACT4_OBLITERATION') {
        this.drawCutawayPostFX(ctx, engine.sequence.timer, '#fb923c', 0.9);
      }
      this.drawEwJammingOverlay(ctx, engine);
      this.drawSustainedSequenceOverlays(ctx, engine, glitchEnabled);
      this.drawLowerSafeZoneWash(ctx, 1340);
      ctx.restore();
      return;
    }

    // Screen-space sky & horizon-aligned parallax layers
    const horizonScreenY = pivotY + (s.groundBaseY - cam.y) * renderZoom + cam.shakeY;
    this.drawSky(ctx, s, engine.scenarioElapsed, horizonScreenY, engine.stylePreset, engine);
    this.drawParallaxLayers(ctx, s, cam.x, horizonScreenY, renderZoom, engine.scenarioElapsed, engine.stylePreset, engine);

    // World-space camera transform
    ctx.save();
    ctx.translate(cw * 0.5 + cam.shakeX, pivotY + cam.shakeY);
    ctx.rotate(cam.shakeAngle);
    ctx.scale(renderZoom, renderZoom);
    ctx.translate(-cam.x, -cam.y);

    // Ground / Ocean Channel + Persistent Battlefield Scars Decal Buffer
    this.drawGround(ctx, engine);
    this.syncAndDrawDecalLayer(ctx, engine);
    this.drawCraters(ctx, engine);

    // 10-frame directional dark shadows cast away from explosion blasts
    this.drawDynamicBlastShadows(ctx, engine);

    // Destructible Vector Buildings (behind road & units)
    for (const b of engine.buildings) {
      this.drawBuilding(ctx, b, s);
    }

    // Tactical Props
    for (const prop of engine.props) {
      this.drawProp(ctx, prop, s, engine.scenarioElapsed);
    }

    // Road Silhouette Cars (City Skyline)
    for (const car of engine.cars) {
      this.drawRoadCar(ctx, car);
    }

    // Separate surface vs airborne units
    const groundUnits = engine.units.filter(
      (u) => u.kind !== 'drone' && u.kind !== 'chopper' && u.kind !== 'fighter_jet'
    );
    const airUnits = engine.units.filter(
      (u) => u.kind === 'drone' || u.kind === 'chopper' || u.kind === 'fighter_jet'
    );

    const isCloseUp = engine.isCloseUpCamera();
    const heroUnitIds = new Set<number>();
    if (isCloseUp) {
      if (engine.cameraMode === 'TANK_TURRET_GIMBAL' && cam.macroSourceUnitId !== null) {
        heroUnitIds.add(cam.macroSourceUnitId);
      } else if (engine.cameraMode === 'SHELL_FOLLOW_CAM') {
        if (cam.macroSourceUnitId !== null) heroUnitIds.add(cam.macroSourceUnitId);
        if (engine.xrayPenetration.active) {
          const hitTank = groundUnits.find(
            (u) =>
              (u.kind === 'tank_light' || u.kind === 'tank_heavy') &&
              Math.abs(u.x - engine.xrayPenetration.targetX) < 35
          );
          if (hitTank) heroUnitIds.add(hitTank.id);
        } else if (cam.macroSourceUnitId !== null) {
          const src = engine.units.find((u) => u.id === cam.macroSourceUnitId);
          if (src?.targetId !== null && src?.targetId !== undefined) {
            heroUnitIds.add(src.targetId);
          }
        }
      } else if (engine.cameraMode === 'SOLDIER_RUN_RELOAD' && cam.soldierFocusUnitId !== null) {
        heroUnitIds.add(cam.soldierFocusUnitId);
      } else if (engine.cameraMode === 'JET_CLOSEUP') {
        if (cam.jetFocusUnitId !== null) heroUnitIds.add(cam.jetFocusUnitId);
        for (const u of airUnits) {
          if (u.kind === 'fighter_jet') heroUnitIds.add(u.id);
        }
      }
    }

    const bgGroundUnits = isCloseUp ? groundUnits.filter((u) => !heroUnitIds.has(u.id)) : groundUnits;
    const bgAirUnits = isCloseUp ? airUnits.filter((u) => !heroUnitIds.has(u.id)) : airUnits;
    const heroGroundUnits = isCloseUp ? groundUnits.filter((u) => heroUnitIds.has(u.id)) : [];
    const heroAirUnits = isCloseUp ? airUnits.filter((u) => heroUnitIds.has(u.id)) : [];

    for (const u of bgGroundUnits) {
      if (u.kind !== 'warship') {
        this.drawUnitShadow(ctx, u, engine.getGroundY(u.x));
      }
    }
    for (const u of bgAirUnits) {
      this.drawUnitShadow(ctx, u, engine.getGroundY(u.x));
    }

    for (const u of bgGroundUnits) {
      this.drawUnit(ctx, u, engine);
    }
    for (const u of bgAirUnits) {
      this.drawUnit(ctx, u, engine);
    }

    if (isCloseUp) {
      // 45% background dim in SOLDIER_RUN_RELOAD (40% in other close-ups) so tracked units & sparks pop cleanly
      ctx.restore();
      ctx.fillStyle =
        engine.cameraMode === 'SOLDIER_RUN_RELOAD'
          ? 'rgba(5, 8, 14, 0.45)'
          : 'rgba(5, 8, 14, 0.40)';
      ctx.fillRect(0, 0, cw, ch);

      ctx.save();
      ctx.translate(cw * 0.5 + cam.shakeX, pivotY + cam.shakeY);
      ctx.rotate(cam.shakeAngle);
      ctx.scale(renderZoom, renderZoom);
      ctx.translate(-cam.x, -cam.y);

      for (const u of heroGroundUnits) {
        if (u.kind !== 'warship') {
          this.drawUnitShadow(ctx, u, engine.getGroundY(u.x));
        }
      }
      for (const u of heroAirUnits) {
        this.drawUnitShadow(ctx, u, engine.getGroundY(u.x));
      }
      for (const u of heroGroundUnits) {
        this.drawUnit(ctx, u, engine);
      }
      for (const u of heroAirUnits) {
        this.drawUnit(ctx, u, engine);
      }
    }

    this.drawCasings(ctx, engine);
    this.drawDroppedMags(ctx, engine);
    this.drawDecoyFlares(ctx, engine);

    for (const p of engine.projectiles) {
      this.drawProjectile(ctx, p, engine);
    }

    // Kargil Mode: Mirage Chin-Pod Target Designator Laser onto Pt 5060 Bunker
    if (engine.kargilMode && engine.kargilLaser.active) {
      const lz = engine.kargilLaser;
      const pulseAlpha = 0.62 + 0.35 * Math.sin(lz.pulse);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(34, 211, 238, ${pulseAlpha * 0.35})`;
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      ctx.moveTo(lz.fromX, lz.fromY);
      ctx.lineTo(lz.toX, lz.toY);
      ctx.stroke();

      ctx.strokeStyle = `rgba(110, 231, 183, ${pulseAlpha})`;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([14, 8]);
      ctx.lineDashOffset = -lz.pulse * 6;
      ctx.beginPath();
      ctx.moveTo(lz.fromX, lz.fromY);
      ctx.lineTo(lz.toX, lz.toY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.translate(lz.toX, lz.toY);
      const lockR = 16 + Math.sin(lz.pulse * 1.4) * 3;
      ctx.strokeStyle = `rgba(16, 185, 129, ${pulseAlpha})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -lockR);
      ctx.lineTo(lockR, 0);
      ctx.lineTo(0, lockR);
      ctx.lineTo(-lockR, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#a7f3d0';
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    this.drawShockwaves(ctx, engine);
    this.drawParticles(ctx, engine);

    // 2D Dynamic Muzzle & Explosion Ground Bloom Lighting (additive)
    this.drawDynamicGroundBlooms(ctx, engine);

    // Comic tactical radio callout bubbles
    for (const bubble of engine.callouts) {
      this.drawCalloutBubble(ctx, bubble, engine);
    }

    this.drawWeather(ctx, engine);

    ctx.restore();

    const suppressForegroundTracers =
      engine.suppressStrayTracers ||
      (engine.isCloseUpCamera() && engine.cameraMode !== 'SOLDIER_RUN_RELOAD');

    // Layer 4 (1.3x speed): Foreground drifting dust, ember sparks & subtle optical vignette
    this.drawForegroundParallaxLayer(
      ctx,
      s,
      cam.x,
      renderZoom,
      engine.scenarioElapsed,
      engine.opticsMode,
      engine.stylePreset,
      suppressForegroundTracers,
    );

    // Style Pack Look & Post-Pass (BORDERLANDS_INK | WAR_DOC_MUTED | BLOOD_DRAGON_NEON | FLIR_RECON)
    this.applyStylePresetPostPass(ctx, engine, false);

    // Optics / Vision Mode (TAC_COLOR | FLIR_WHOT | NVG_GREEN)
    this.applyOpticsPostPass(ctx, engine, false);

    // Lower safe-zone dark vignette
    const isZoomedClose = this.isZoomedCloseUp(engine);
    this.drawLowerSafeZoneWash(
      ctx,
      isZoomedClose || engine.cameraMode === 'TRENCH_POV'
        ? ch * 0.85
        : engine.kargilMode
          ? ch * 0.64
          : ch * 0.60,
      isZoomedClose ? 0.42 : engine.kargilMode ? 0.72 : 1.0
    );

    // Subtle Arma 3 gimbal brackets for close-up cameras (faded & pushed outward for clean breathing room)
    this.drawArma3CameraBrackets(ctx, engine);

    // 0.8s 2D X-Ray Armor Penetration Cutaway on SHELL_FOLLOW_CAM direct shell hit
    if (engine.xrayPenetration.active) {
      this.drawXRayCutaway(ctx, engine);
    }

    // Chromatic aberration RGB channel split (±6px for 12 frames on major impacts, or continuous decay)
    if (cam.rgbSplitFrames > 0 || cam.aberration > 0.02) {
      this.applyChromaticAberration(
        ctx,
        cam.aberration,
        cam.rgbSplitFrames > 0 ? cam.rgbSplitPx : undefined
      );
    }

    // Post-FX scanlines, vignette pulse, and flying embers during Act 4 Nuke Obliteration
    if (engine.sequence.active && engine.sequence.phase === 'ACT4_OBLITERATION') {
      this.drawCutawayPostFX(ctx, engine.sequence.timer, '#fb923c', 0.9);
    }

    // Diegetic EW Jamming & Signal Corruption (scanline tears, dead pixels, [LINK DEGRADED // -14 dB])
    this.drawEwJammingOverlay(ctx, engine);

    // Sustained Warhead Sequence screen-space HUD effects
    this.drawSustainedSequenceOverlays(ctx, engine, glitchEnabled);

    // Map-to-Battlefield zoom-in transition overlay
    if (engine.mapZoomTransition.active) {
      const p = engine.mapZoomTransition.progress;
      const mapAlpha = p < 0.45 ? 1 : Math.max(0, 1 - (p - 0.45) / 0.55);
      if (mapAlpha > 0.01) {
        this.renderTacticalCaptureMap(ctx, engine, mapAlpha);
      }
    }

    // Brief scenario transition flash
    if (engine.transitionFlash > 0.01) {
      ctx.fillStyle = `rgba(6, 8, 14, ${engine.transitionFlash * 0.85})`;
      ctx.fillRect(0, 0, cw, ch);
    }

    // Kargil Continuous Level Overlay: Borderless #f5c542 Caption at y=0.67H + Final Dawn End Card
    if (engine.kargilMode) {
      if (engine.kargilCaption) {
        ctx.save();
        const fontSize = Math.round(isWide ? ch * 0.036 : ch * 0.024);
        ctx.font = `900 ${fontSize}px "Barlow Condensed", "Impact", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 3;
        ctx.strokeStyle = 'rgba(4, 7, 14, 0.96)';
        ctx.lineWidth = Math.max(4, fontSize * 0.16);
        ctx.strokeText(engine.kargilCaption, cw * 0.5, ch * 0.67);
        ctx.fillStyle = '#f5c542';
        ctx.fillText(engine.kargilCaption, cw * 0.5, ch * 0.67);
        ctx.restore();
      }

      if (engine.kargilEndCardAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = engine.kargilEndCardAlpha;
        const line1 = engine.kargilEndTitleLine1 || '26 JUL 1999';
        const line2 = engine.kargilEndTitleLine2 || 'PEAKS RECLAIMED';
        const line1Size = Math.round(isWide ? ch * 0.032 : ch * 0.021);
        const line2Size = Math.round(isWide ? ch * 0.048 : ch * 0.031);
        const line1Y = ch * (isWide ? 0.19 : 0.21);
        const line2Y = line1Y + line2Size * 1.24;
        const maxTitleW = cw * 0.86;

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
        ctx.shadowBlur = 14;

        ctx.font = `800 ${line1Size}px "JetBrains Mono", "Barlow Condensed", monospace`;
        ctx.strokeStyle = 'rgba(4, 7, 14, 0.94)';
        ctx.lineWidth = Math.max(4, line1Size * 0.16);
        ctx.strokeText(line1, cw * 0.5, line1Y, maxTitleW);
        ctx.fillStyle = '#f5c542';
        ctx.fillText(line1, cw * 0.5, line1Y, maxTitleW);

        ctx.font = `900 ${line2Size}px "JetBrains Mono", "Barlow Condensed", monospace`;
        ctx.strokeStyle = 'rgba(4, 7, 14, 0.94)';
        ctx.lineWidth = Math.max(5, line2Size * 0.16);
        ctx.strokeText(line2, cw * 0.5, line2Y, maxTitleW);
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(line2, cw * 0.5, line2Y, maxTitleW);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  private drawSky(
    ctx: CanvasRenderingContext2D,
    s: ScenarioConfig,
    time: number,
    horizonY: number,
    stylePreset: StylePreset = 'BORDERLANDS_INK',
    engine?: BattleEngine,
  ): void {
    const cw = ctx.canvas.width || CANVAS_W;
    const ch = ctx.canvas.height || CANVAS_H;

    if (stylePreset === 'BLOOD_DRAGON_NEON') {
      const neonSky = ctx.createLinearGradient(0, 0, 0, Math.max(850, horizonY + 180));
      neonSky.addColorStop(0, '#0b0320');
      neonSky.addColorStop(0.58, '#1a063b');
      neonSky.addColorStop(1, '#4c0b5e');
      ctx.fillStyle = neonSky;
      ctx.fillRect(0, 0, cw, ch);

      // Synthwave sun orb + glowing cyan/magenta receding horizon grid
      const sunY = Math.max(210, horizonY - 120);
      const sunGrad = ctx.createLinearGradient(0, sunY - 150, 0, sunY + 130);
      sunGrad.addColorStop(0, '#ffea00');
      sunGrad.addColorStop(0.45, '#ff2a85');
      sunGrad.addColorStop(1, '#7c3aed');
      ctx.save();
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(cw * 0.5, sunY, 150, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1b063d';
      for (let sy = sunY + 18; sy < sunY + 145; sy += 22) {
        ctx.fillRect(cw * 0.5 - 160, sy, 320, 7);
      }
      ctx.strokeStyle = 'rgba(0, 245, 255, 0.36)';
      ctx.lineWidth = 1.6;
      const gTop = Math.max(480, horizonY - 10);
      for (let row = 0; row < 10; row++) {
        const y = gTop + Math.pow(row / 9, 1.55) * (ch - gTop);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(cw, y);
        ctx.stroke();
      }
      for (let col = -8; col <= 8; col++) {
        ctx.beginPath();
        ctx.moveTo(cw * 0.5 + col * 24, gTop);
        ctx.lineTo(cw * 0.5 + col * 195, ch);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    const grad = ctx.createLinearGradient(0, 0, 0, Math.max(ch * 0.55, horizonY + 180));
    grad.addColorStop(0, s.palette.skyTop);
    grad.addColorStop(0.55, s.palette.skyMid);
    grad.addColorStop(1, s.palette.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cw, ch);

    if (engine?.kargilMode) {
      // Twinkling alpine starfield across Beats 3-4 night climb
      if (engine.kargilSkyNightAlpha > 0.02) {
        ctx.save();
        for (let i = 0; i < 64; i++) {
          const sx = ((i * 197 + 41) % Math.max(1080, cw)) - (engine.camera.x * 0.03) % 120;
          const wrappedX = ((sx % cw) + cw) % cw;
          const sy = ((i * 113 + 23) % Math.max(320, Math.floor(ch * 0.52)));
          const twinkle = 0.45 + 0.55 * Math.sin(time * (1.8 + (i % 5) * 0.4) + i * 1.3);
          ctx.globalAlpha = engine.kargilSkyNightAlpha * twinkle * (i % 4 === 0 ? 0.92 : 0.58);
          ctx.fillStyle = i % 5 === 0 ? '#bae6fd' : '#f8fafc';
          ctx.beginPath();
          ctx.arc(wrappedX, sy, i % 6 === 0 ? 2.1 : 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Dawn Golden Sun Halo rising behind Pt 5060 summit in Beat 6
      if (engine.kargilDawnAlpha > 0.01) {
        ctx.save();
        const sunX = cw * 0.68;
        const sunY = Math.max(ch * 0.25, horizonY - 110);
        const dGrad = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, Math.max(cw, ch) * 0.48);
        dGrad.addColorStop(0, `rgba(254, 240, 138, ${0.62 * engine.kargilDawnAlpha})`);
        dGrad.addColorStop(0.35, `rgba(249, 115, 22, ${0.32 * engine.kargilDawnAlpha})`);
        dGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = dGrad;
        ctx.fillRect(0, 0, cw, ch);
        ctx.restore();
      }
      return;
    }

    if (s.id === 'city_skyline') {
      // Tactical moon + amber smog horizon glow
      const glow = ctx.createRadialGradient(cw * 0.72, horizonY - 120, 20, cw * 0.72, horizonY - 120, 420);
      glow.addColorStop(0, 'rgba(245, 158, 11, 0.28)');
      glow.addColorStop(0.5, 'rgba(56, 189, 248, 0.12)');
      glow.addColorStop(1, 'rgba(13, 20, 32, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, cw, Math.max(900, horizonY + 120));

      // Sweeping anti-air searchlights from behind skyline
      ctx.save();
      for (let i = 0; i < 2; i++) {
        const ox = 280 + i * 520;
        const sweep = Math.sin(time * (0.5 + i * 0.2) + i * 1.8) * 0.32;
        ctx.save();
        ctx.translate(ox, horizonY);
        ctx.rotate(sweep);
        const beam = ctx.createLinearGradient(0, 0, 0, -760);
        beam.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
        beam.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(-95, -760);
        ctx.lineTo(95, -760);
        ctx.lineTo(10, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    } else if (s.id === 'hormuz') {
      const sunGrad = ctx.createRadialGradient(cw * 0.5, horizonY - 40, 25, cw * 0.5, horizonY - 40, 380);
      sunGrad.addColorStop(0, 'rgba(251, 146, 60, 0.55)');
      sunGrad.addColorStop(0.45, 'rgba(249, 115, 22, 0.22)');
      sunGrad.addColorStop(1, 'rgba(15, 31, 51, 0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, cw, Math.max(900, horizonY + 100));
    } else if (s.id === 'antarctica') {
      // Polar aurora shimmer ribbons
      ctx.save();
      const auroraGrad = ctx.createLinearGradient(0, 140, cw, 440);
      auroraGrad.addColorStop(0, 'rgba(34, 211, 238, 0.12)');
      auroraGrad.addColorStop(0.5, 'rgba(52, 211, 153, 0.18)');
      auroraGrad.addColorStop(1, 'rgba(56, 189, 248, 0.08)');
      ctx.fillStyle = auroraGrad;
      ctx.beginPath();
      ctx.moveTo(0, 260);
      for (let x = 0; x <= cw; x += 90) {
        ctx.lineTo(x, 230 + Math.sin(x * 0.008 + time * 0.9) * 35);
      }
      ctx.lineTo(cw, 390);
      for (let x = cw; x >= 0; x -= 90) {
        ctx.lineTo(x, 350 + Math.cos(x * 0.01 - time * 0.7) * 30);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (s.id === 'ladakh') {
      const moonGrad = ctx.createRadialGradient(260, Math.max(220, horizonY - 520), 12, 260, Math.max(220, horizonY - 520), 260);
      moonGrad.addColorStop(0, 'rgba(254, 240, 138, 0.52)');
      moonGrad.addColorStop(0.35, 'rgba(245, 158, 11, 0.2)');
      moonGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = moonGrad;
      ctx.fillRect(0, 0, cw, Math.max(800, horizonY));
    } else if (s.id === 'taiwan') {
      const coastalGlow = ctx.createRadialGradient(220, horizonY - 120, 20, 220, horizonY - 120, 420);
      coastalGlow.addColorStop(0, 'rgba(34, 211, 238, 0.3)');
      coastalGlow.addColorStop(1, 'rgba(17, 38, 54, 0)');
      ctx.fillStyle = coastalGlow;
      ctx.fillRect(0, 0, cw, Math.max(900, horizonY));
    }
  }

  private drawParallaxLayers(
    ctx: CanvasRenderingContext2D,
    s: ScenarioConfig,
    camX: number,
    horizonY: number,
    zoom: number,
    time: number,
    stylePreset: StylePreset = 'BORDERLANDS_INK',
    engine?: BattleEngine,
  ): void {
    const cw = ctx.canvas.width || CANVAS_W;
    const ch = ctx.canvas.height || CANVAS_H;
    const theaterMid = (engine?.worldWidth ?? WORLD_W) * 0.5;
    // 4-Layer 2.5D Parallax: (a) 0.2x far sky/horizon, (b) 0.6x midground ridges/SAMs/smoke plumes
    const offsetFar = -(camX - theaterMid) * 0.2;
    const offsetMid = -(camX - theaterMid) * 0.6;
    const base = horizonY + 45;
    const ridgeScale = Math.max(0.58, Math.min(1.15, zoom));
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isWarDoc = stylePreset === 'WAR_DOC_MUTED';
    const isInk = stylePreset === 'BORDERLANDS_INK';
    const isFlir = stylePreset === 'FLIR_RECON';

    const isDesertCampaign = engine?.continuousCampaignId === 'SIM_LONGEWALA_1971';
    const farStep =
      s.id === 'city_skyline'
        ? 95
        : isDesertCampaign
          ? 210
          : s.id === 'ladakh' || s.id === 'antarctica'
            ? 200
            : s.id === 'hormuz'
              ? 240
              : 130;
    const farMinX = Math.floor((-offsetFar - 500) / farStep) * farStep;
    const farMaxX = Math.ceil((-offsetFar + cw + 500) / farStep) * farStep;

    // Layer 1 (0.2x): Far Ridge / Skyline Silhouette & Horizon Glow Haze
    ctx.save();
    ctx.translate(offsetFar, 0);
    ctx.fillStyle = s.palette.farRidge;
    ctx.beginPath();
    ctx.moveTo(farMinX - 200, base + Math.max(320, ch));

    const farPts: Array<[number, number]> = [];
    const alpinePeaks: Array<{
      x: number;
      y: number;
      leftX: number;
      leftY: number;
      rightX: number;
      rightY: number;
      height: number;
    }> = [];
    if (isNeon) {
      for (let x = farMinX; x <= farMaxX; x += 140) {
        const peakH = (135 + Math.abs(Math.sin(x * 0.019)) * 210) * ridgeScale;
        ctx.lineTo(x, base - peakH);
        farPts.push([x, base - peakH]);
        ctx.lineTo(x + 70, base - peakH * 0.42);
        farPts.push([x + 70, base - peakH * 0.42]);
      }
    } else if (s.id === 'city_skyline') {
      for (let x = farMinX; x <= farMaxX; x += 95) {
        const seed = Math.abs(Math.sin(x * 0.13) * 100);
        const h = (120 + (seed % 180)) * ridgeScale;
        ctx.lineTo(x, base - h);
        ctx.lineTo(x + 74, base - h);
        ctx.lineTo(x + 74, base - 40 * ridgeScale);
      }
    } else if (isDesertCampaign) {
      // Sweeping Thar desert mesas & rolling wind-carved sand ridges
      for (let x = farMinX; x <= farMaxX; x += 210) {
        const wave = Math.sin(x * 0.008) * 34 + Math.cos(x * 0.021) * 18;
        const crestH = (92 + wave) * ridgeScale;
        const shoulderH = (58 + Math.sin(x * 0.015 + 1.2) * 22) * ridgeScale;
        ctx.lineTo(x + 35, base - shoulderH);
        ctx.lineTo(x + 115, base - crestH);
        ctx.lineTo(x + 165, base - crestH * 0.88);
      }
    } else if (s.id === 'ladakh' || s.id === 'antarctica') {
      // Irregular jagged alpine peaks with shoulders and sub-crags
      for (let x = farMinX; x <= farMaxX; x += 200) {
        const n1 = Math.sin(x * 0.013 + 0.4);
        const n2 = Math.cos(x * 0.031 - 0.7);
        const n3 = Math.sin(x * 0.067 + 1.9);
        const peakX = x + 68 + n2 * 34;
        const peakH = (210 + Math.abs(n1) * 175 + Math.max(0, n3) * 65) * ridgeScale;
        const peakY = base - peakH;
        const leftShoulderX = x + 12 + n3 * 14;
        const leftShoulderY = base - peakH * (0.58 + 0.14 * n1);
        const rightShoulderX = peakX + 52 + n1 * 18;
        const rightShoulderY = base - peakH * (0.64 - 0.12 * n2);
        const saddleX = x + 178 + n3 * 18;
        const saddleY = base - (75 + Math.abs(n2) * 55) * ridgeScale;

        ctx.lineTo(leftShoulderX, leftShoulderY);
        ctx.lineTo(peakX, peakY);
        ctx.lineTo(rightShoulderX, rightShoulderY);
        ctx.lineTo(saddleX, saddleY);

        alpinePeaks.push({
          x: peakX,
          y: peakY,
          leftX: leftShoulderX,
          leftY: leftShoulderY,
          rightX: rightShoulderX,
          rightY: rightShoulderY,
          height: peakH,
        });
      }
    } else if (s.id === 'hormuz') {
      for (let x = farMinX; x <= farMaxX; x += 240) {
        const mh = (110 + Math.abs(Math.sin(x * 0.03)) * 115) * ridgeScale;
        ctx.lineTo(x, base - mh);
        ctx.lineTo(x + 150, base - mh);
        ctx.lineTo(x + 190, base - 45);
      }
    } else {
      for (let x = farMinX; x <= farMaxX; x += 130) {
        ctx.lineTo(x, base - (130 + Math.sin(x * 0.01) * 70) * ridgeScale);
      }
    }
    ctx.lineTo(farMaxX + 200, base + Math.max(320, ch));
    ctx.closePath();
    ctx.fill();

    // Snow caps & sunlit alpine facets on tall jagged peaks
    if (alpinePeaks.length > 0 && !isNeon && !isFlir) {
      const nightAlpha = engine?.kargilSkyNightAlpha ?? 0;
      const dawnAlpha = engine?.kargilDawnAlpha ?? 0;
      const snowMain =
        dawnAlpha > 0.2
          ? '#fde68a'
          : nightAlpha > 0.45
            ? 'rgba(148, 163, 184, 0.46)'
            : 'rgba(226, 232, 240, 0.86)';
      const snowShade =
        dawnAlpha > 0.2
          ? 'rgba(180, 145, 165, 0.58)'
          : nightAlpha > 0.45
            ? 'rgba(71, 85, 105, 0.42)'
            : 'rgba(148, 163, 184, 0.62)';

      for (const pk of alpinePeaks) {
        if (pk.height < 210 * ridgeScale) continue;
        const capFrac = 0.34;
        const lx = pk.x + (pk.leftX - pk.x) * capFrac;
        const ly = pk.y + (pk.leftY - pk.y) * capFrac;
        const rx = pk.x + (pk.rightX - pk.x) * (capFrac * 1.15);
        const ry = pk.y + (pk.rightY - pk.y) * (capFrac * 1.15);
        const ridgeMidX = pk.x + (rx - lx) * 0.08;
        const ridgeMidY = Math.max(ly, ry) - 10 * ridgeScale;

        // Bright snow-covered upper summit flank
        ctx.fillStyle = snowMain;
        ctx.beginPath();
        ctx.moveTo(pk.x, pk.y);
        ctx.lineTo(lx, ly);
        ctx.lineTo(pk.x - (pk.x - lx) * 0.25, ly + 10 * ridgeScale);
        ctx.lineTo(ridgeMidX, ridgeMidY);
        ctx.closePath();
        ctx.fill();

        // Shaded leeward snow apron
        ctx.fillStyle = snowShade;
        ctx.beginPath();
        ctx.moveTo(pk.x, pk.y);
        ctx.lineTo(ridgeMidX, ridgeMidY);
        ctx.lineTo(rx, ry);
        ctx.closePath();
        ctx.fill();
      }
    }

    if (isNeon) {
      ctx.strokeStyle = '#ff2a85';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 42, 133, 0.34)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < farPts.length; i += 2) {
        const [px, py] = farPts[i];
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, base + 20);
        ctx.moveTo(px, py);
        ctx.lineTo(px + 95, base + 20);
        ctx.stroke();
      }
    } else if (isInk && !isDesertCampaign) {
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.restore();

    // Soft vertical horizon atmospheric mist gradient (never a hard horizontal band)
    if (s.palette.fogColor && s.palette.fogColor !== 'rgba(0, 0, 0, 0)') {
      const fogGrad = ctx.createLinearGradient(0, horizonY - 260, 0, horizonY + 80);
      fogGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      fogGrad.addColorStop(0.65, s.palette.fogColor);
      fogGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = fogGrad;
      ctx.fillRect(0, horizonY - 260, cw, 340);
    }

    // Layer 2 (0.6x): Midground Ridges, Distant SAM / Radar Silhouettes & Rising Smoke Plumes
    const midStep = s.id === 'city_skyline' ? 120 : isDesertCampaign ? 150 : isNeon ? 110 : 95;
    const midMinX = Math.floor((-offsetMid - 500) / midStep) * midStep;
    const midMaxX = Math.ceil((-offsetMid + cw + 500) / midStep) * midStep;

    ctx.save();
    ctx.translate(offsetMid, 0);
    ctx.fillStyle = s.palette.midRidge;
    ctx.beginPath();
    ctx.moveTo(midMinX - 200, base + Math.max(320, ch));
    const midPts: Array<[number, number]> = [];
    if (isNeon) {
      for (let x = midMinX; x <= midMaxX; x += 110) {
        const y = base - (90 + Math.abs(Math.cos(x * 0.016)) * 125) * ridgeScale;
        ctx.lineTo(x, y);
        midPts.push([x, y]);
      }
    } else if (s.id === 'city_skyline') {
      for (let x = midMinX; x <= midMaxX; x += 120) {
        const h = (80 + Math.abs(Math.cos(x * 0.21)) * 135) * ridgeScale;
        ctx.lineTo(x, base - h);
        ctx.lineTo(x + 92, base - h);
        ctx.lineTo(x + 92, base - 25);
      }
    } else if (isDesertCampaign) {
      for (let x = midMinX; x <= midMaxX; x += 150) {
        const duneY = base - (55 + Math.sin(x * 0.012 + 0.5) * 32 + Math.cos(x * 0.025) * 14) * ridgeScale;
        ctx.lineTo(x, duneY);
      }
    } else if (s.id === 'ladakh' || s.id === 'antarctica') {
      for (let x = midMinX; x <= midMaxX; x += 95) {
        const ridgeJag =
          92 +
          Math.abs(Math.sin(x * 0.019 + 0.8)) * 84 +
          Math.cos(x * 0.047) * 28;
        ctx.lineTo(x, base - ridgeJag * ridgeScale);
      }
    } else {
      for (let x = midMinX; x <= midMaxX; x += 95) {
        const y = base - (75 + Math.sin(x * 0.014 + 1.1) * 45 + Math.cos(x * 0.03) * 20) * ridgeScale;
        ctx.lineTo(x, y);
      }
    }
    ctx.lineTo(midMaxX + 200, base + Math.max(320, ch));
    ctx.closePath();
    ctx.fill();

    if (isNeon) {
      ctx.strokeStyle = '#00f5ff';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(0, 245, 255, 0.28)';
      ctx.lineWidth = 1.1;
      for (let i = 0; i < midPts.length; i += 2) {
        const [px, py] = midPts[i];
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - 36, base + 30);
        ctx.stroke();
      }
    } else if (isInk) {
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3.2;
      ctx.stroke();
    } else if (isWarDoc) {
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.55)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    // Distant midground SAM battery silhouettes & rising battlefield smoke plumes
    const plumeCount = isWarDoc ? 8 : 5;
    for (const sx of [-2400, -1620, -780, -180, 560, 1280, 1980, 2680, 3420]) {
      if (sx < midMinX || sx > midMaxX) continue;
      const sy = base - 72 * ridgeScale;
      for (let k = 0; k < plumeCount; k++) {
        const sp = (time * 0.18 + k * (1 / plumeCount) + Math.abs(sx) * 0.001) % 1;
        const px = sx + 32 + sp * (isWarDoc ? 88 : 45) + Math.sin(time * 0.8 + k) * 12;
        const py = sy - 10 - sp * (isWarDoc ? 210 : 145) * ridgeScale;
        const rad = (14 + sp * (isWarDoc ? 38 : 28)) * ridgeScale;
        ctx.fillStyle = isNeon
          ? `rgba(255, 42, 133, ${(1 - sp) * 0.2})`
          : isWarDoc
            ? `rgba(28, 34, 42, ${(1 - sp) * 0.48})`
            : `rgba(12, 16, 24, ${(1 - sp) * 0.34})`;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      if (s.id !== 'hormuz' || sx < -300 || sx > 1100) {
        ctx.fillStyle = isNeon ? '#1a063b' : s.palette.nearTerrain;
        ctx.fillRect(sx - 18, sy - 14 * ridgeScale, 36, 18 * ridgeScale);
        ctx.beginPath();
        ctx.moveTo(sx - 6, sy - 14 * ridgeScale);
        ctx.lineTo(sx + 20, sy - 38 * ridgeScale);
        ctx.lineTo(sx + 26, sy - 30 * ridgeScale);
        ctx.lineTo(sx + 2, sy - 12 * ridgeScale);
        ctx.closePath();
        ctx.fill();
        if (isNeon) {
          ctx.strokeStyle = '#00f5ff';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      }
    }

    // Subtle city window pinpoints in midground
    if (s.id === 'city_skyline') {
      ctx.fillStyle = isNeon ? 'rgba(0, 245, 255, 0.35)' : isWarDoc ? 'rgba(245, 158, 11, 0.32)' : 'rgba(251, 191, 36, 0.22)';
      for (let x = midMinX; x <= midMaxX; x += 120) {
        const h = (80 + Math.abs(Math.cos(x * 0.21)) * 135) * ridgeScale;
        for (let wy = base - h + 18; wy < base - 45; wy += 24) {
          if (Math.sin(x + wy + Math.floor(time * 0.2)) > 0.15) {
            ctx.fillRect(x + 14, wy, 10, 6);
            ctx.fillRect(x + 38, wy, 10, 6);
          }
        }
      }
    }
    ctx.restore();
  }

  /** Layer 4 (1.3x speed): Foreground drifting dust, ember sparks, tracer streaks & subtle optical vignette */
  private drawForegroundParallaxLayer(
    ctx: CanvasRenderingContext2D,
    s: ScenarioConfig,
    camX: number,
    zoom: number,
    time: number,
    opticsMode: BattleEngine['opticsMode'],
    stylePreset: StylePreset = 'BORDERLANDS_INK',
    suppressTracers = false,
  ): void {
    const cw = ctx.canvas.width || CANVAS_W;
    const ch = ctx.canvas.height || CANVAS_H;
    const fgOffset = -(camX - WORLD_W * 0.5) * 1.3;
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isWarDoc = stylePreset === 'WAR_DOC_MUTED';
    ctx.save();

    // Foreground drifting dust/ash motes & wind streaks (1.3x parallax)
    const moteCount = isWarDoc ? 28 : 18;
    for (let i = 0; i < moteCount; i++) {
      const rawX = fgOffset + i * 195 + time * (42 + (i % 4) * 18);
      const px = ((rawX % (cw + 160)) + (cw + 160)) % (cw + 160) - 80;
      const py = ch * 0.28 + ((i * 137 + Math.sin(time * 1.2 + i) * 32) % (ch * 0.55));
      const size = (2.4 + (i % 3) * (isWarDoc ? 2.2 : 1.6)) * Math.max(0.85, Math.min(1.3, zoom));
      ctx.fillStyle = isNeon
        ? i % 2 === 0 ? 'rgba(0, 245, 255, 0.36)' : 'rgba(255, 42, 133, 0.36)'
        : isWarDoc
          ? i % 4 === 0 ? 'rgba(245, 158, 11, 0.34)' : 'rgba(203, 213, 225, 0.24)'
          : i % 3 === 0 ? 'rgba(251, 146, 60, 0.34)' : 'rgba(226, 232, 240, 0.14)';
      ctx.beginPath();
      ctx.arc(px, py, size, 0, Math.PI * 2);
      ctx.fill();
    }

    if (!suppressTracers && stylePreset === 'BLOOD_DRAGON_NEON') {
      for (let i = 0; i < 2; i++) {
        const cycle = (time * 0.55 + i * 0.45) % 1;
        if (cycle < 0.22) {
          const k = cycle / 0.22;
          const dir = i % 2 === 0 ? 1 : -1;
          const x0 = dir > 0 ? -120 + k * (cw + 240) : cw + 120 - k * (cw + 240);
          const y0 = ch * 0.35 + i * 220 - k * 80;
          ctx.strokeStyle = i % 2 === 0 ? 'rgba(0, 245, 255, 0.36)' : 'rgba(255, 42, 133, 0.36)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x0 - dir * 58, y0 + 18);
          ctx.stroke();
        }
      }
    }

    // Subtle 2.5D edge optical vignette
    const edgeAlpha = opticsMode === 'TAC_COLOR' ? 0.24 : 0.32;
    const maxDim = Math.max(cw, ch);
    const vig = ctx.createRadialGradient(cw * 0.5, ch * 0.42, maxDim * 0.2, cw * 0.5, ch * 0.42, maxDim * 0.65);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(0.72, `rgba(4, 7, 14, ${edgeAlpha * 0.35})`);
    vig.addColorStop(1, `rgba(2, 4, 9, ${edgeAlpha})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, cw, ch);

    ctx.fillStyle = s.palette.fogColor;
    ctx.globalAlpha = 0.22;
    ctx.fillRect(0, 0, cw, 120);
    ctx.restore();
  }

  private drawGround(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    const s = this.getEffectiveScenario(engine);
    const preset = engine.stylePreset;
    const isNeon = preset === 'BLOOD_DRAGON_NEON';
    const isWarDoc = preset === 'WAR_DOC_MUTED';
    const isFlir = preset === 'FLIR_RECON';
    const step = 20;
    const worldW = engine.worldWidth;

    // Ground deep fill spanning far left/right and bottom
    const groundGrad = ctx.createLinearGradient(0, s.groundBaseY - 20, 0, s.groundBaseY + 1200);
    groundGrad.addColorStop(0, s.palette.groundMid);
    groundGrad.addColorStop(0.18, s.palette.groundDeep);
    groundGrad.addColorStop(0.5, s.palette.subterranean);
    groundGrad.addColorStop(1, isNeon ? '#04010a' : '#04060b');

    ctx.fillStyle = groundGrad;
    ctx.beginPath();
    ctx.moveTo(-1400, 3200);
    ctx.lineTo(-1400, engine.getGroundY(0));
    for (let x = 0; x <= worldW; x += step) {
      ctx.lineTo(x, engine.getGroundY(x));
    }
    ctx.lineTo(worldW + 1400, engine.getGroundY(worldW));
    ctx.lineTo(worldW + 1400, 3200);
    ctx.closePath();
    ctx.fill();

    // Top crust ribbon
    ctx.fillStyle = isNeon ? 'rgba(0, 245, 255, 0.24)' : s.palette.groundTop;
    ctx.beginPath();
    ctx.moveTo(-1400, engine.getGroundY(0));
    for (let x = 0; x <= worldW; x += step) {
      ctx.lineTo(x, engine.getGroundY(x));
    }
    ctx.lineTo(worldW + 1400, engine.getGroundY(worldW));
    for (let x = worldW; x >= 0; x -= step) {
      ctx.lineTo(x, engine.getGroundY(x) + (isNeon ? 14 : 22));
    }
    ctx.lineTo(-1400, engine.getGroundY(0) + (isNeon ? 14 : 22));
    ctx.closePath();
    ctx.fill();

    // Continuous Theater Surface Markings: Kargil NH-1A + Gwalior Runway OR Longewala Desert Track + Jalipa PSP Strip
    if (engine.kargilMode && engine.continuousCampaignId === 'SIM_LONGEWALA_1971') {
      // 1. Desert compacted track across Thar sector (0..1850)
      ctx.fillStyle = '#785a3a';
      ctx.beginPath();
      for (let x = -200; x <= 1850; x += 20) {
        const y = engine.getGroundY(Math.max(0, x)) - 1;
        if (x === -200) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let x = 1850; x >= -200; x -= 20) {
        const y = engine.getGroundY(Math.max(0, x)) + 14;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();

      // 2. Jalipa Forward Strip Steel-Plank PSP Runway Apron (3940..5320)
      const rwY = engine.getGroundY(4600);
      ctx.fillStyle = '#27303f';
      ctx.fillRect(3940, rwY - 1, 1380, 16);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.72)';
      for (let rx = 4010; rx < 5270; rx += 68) {
        ctx.fillRect(rx, rwY + 5, 32, 3);
      }
      for (const lx of [3980, 4280, 4580, 4880, 5220]) {
        ctx.fillStyle = 'rgba(251, 146, 60, 0.9)';
        ctx.beginPath();
        ctx.arc(lx, rwY - 3, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (engine.kargilMode) {
      // 1. NH-1A Highway asphalt ribbon hugging sloped valley terrain
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      for (let x = -200; x <= 1860; x += 20) {
        const y = engine.getGroundY(Math.max(0, x)) - 1;
        if (x === -200) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let x = 1860; x >= -200; x -= 20) {
        const y = engine.getGroundY(Math.max(0, x)) + 16;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();

      // Dashed highway center line
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
      ctx.lineWidth = 3;
      ctx.setLineDash([28, 22]);
      ctx.beginPath();
      for (let x = 20; x <= 1820; x += 25) {
        const y = engine.getGroundY(x) + 7;
        if (x === 20) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // 2. Gwalior Forward Base Concrete Runway Apron
      const rwY = engine.getGroundY(4600);
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(3940, rwY - 1, 1400, 18);
      ctx.fillStyle = '#e2e8f0';
      for (let rx = 4020; rx < 5280; rx += 64) {
        ctx.fillRect(rx, rwY + 6, 34, 3.5);
      }
      // Runway amber threshold beacons
      for (const lx of [3980, 4240, 4560, 4880, 5240]) {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.85)';
        ctx.beginPath();
        ctx.arc(lx, rwY - 3, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (isNeon) {
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 245, 255, 0.34)';
      ctx.lineWidth = 1.6;
      for (let d = 1; d <= 9; d++) {
        const depth = Math.pow(d / 9, 1.55) * 420;
        ctx.beginPath();
        for (let x = -800; x <= worldW + 800; x += 60) {
          const cx = Math.max(0, Math.min(worldW, x));
          const gy = engine.getGroundY(cx) + depth;
          if (x === -800) ctx.moveTo(x, gy);
          else ctx.lineTo(x, gy);
        }
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 42, 133, 0.38)';
      for (let x = -800; x <= worldW + 800; x += 110) {
        const cx = Math.max(0, Math.min(worldW, x));
        const gy = engine.getGroundY(cx);
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.lineTo(x + (x - worldW * 0.5) * 0.42, gy + 420);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Ocean channel surface & animated waves in Hormuz / Taiwan Strait
    if (s.hasOceanChannel && !engine.kargilMode) {
      const startX = s.id === 'hormuz' ? 820 : -1400;
      const endX = s.id === 'hormuz' ? 2780 : 1140;
      const waterY = s.groundBaseY + 12;

      const waterGrad = ctx.createLinearGradient(0, waterY, 0, waterY + 220);
      waterGrad.addColorStop(0, isNeon ? '#1a063b' : isWarDoc ? '#24303c' : '#0c4a6e');
      waterGrad.addColorStop(0.4, isNeon ? '#0f0326' : isWarDoc ? '#172029' : '#082f49');
      waterGrad.addColorStop(1, '#041422');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(startX, waterY, endX - startX, 340);

      const t = engine.scenarioElapsed;
      ctx.strokeStyle = isNeon ? '#00f5ff' : isWarDoc ? '#94a3b8' : '#7dd3fc';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let wx = startX; wx <= endX; wx += 22) {
        const wy = waterY + Math.sin(wx * 0.035 + t * 3.2) * 3.5;
        if (wx === startX) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();

      ctx.strokeStyle = isNeon ? 'rgba(255, 42, 133, 0.35)' : 'rgba(125, 211, 252, 0.25)';
      ctx.lineWidth = 2;
      for (let row = 1; row <= 3; row++) {
        ctx.beginPath();
        for (let wx = startX + 20; wx <= endX - 20; wx += 90) {
          const drift = ((wx + t * 26 * (row % 2 === 0 ? 1 : -1)) % (endX - startX));
          const xPos = startX + (drift < 0 ? drift + (endX - startX) : drift);
          const yPos = waterY + row * 22 + Math.sin(xPos * 0.04 + t * 2) * 2;
          ctx.moveTo(xPos - 16, yPos);
          ctx.lineTo(xPos + 16, yPos);
        }
        ctx.stroke();
      }
    }

    // Multi-Zone Terrain Markers (Standard scenarios only)
    if (!engine.kargilMode) {
      if (s.id !== 'taiwan') {
        const airbaseY = engine.getGroundY(460);
        ctx.fillStyle = isNeon ? '#1a063b' : '#1e293b';
        ctx.fillRect(100, airbaseY + 1, 740, 14);
        ctx.fillStyle = isNeon ? '#00f5ff' : isWarDoc ? 'rgba(245, 158, 11, 0.65)' : 'rgba(248, 250, 252, 0.55)';
        for (let rx = 140; rx < 810; rx += 75) {
          ctx.fillRect(rx, airbaseY + 5, 38, 3);
        }
      }
      const radarPadY = engine.getGroundY(3150);
      ctx.fillStyle = isNeon ? '#24094f' : isFlir ? '#334155' : '#273244';
      ctx.fillRect(2840, radarPadY - 2, 580, 12);

      if (s.id === 'city_skyline') {
        ctx.fillStyle = isNeon ? '#13052b' : '#1e293b';
        ctx.fillRect(-1200, s.groundBaseY + 2, worldW + 2400, 26);
        ctx.fillStyle = isNeon ? 'rgba(255, 42, 133, 0.85)' : 'rgba(250, 204, 21, 0.72)';
        for (let x = 40; x < worldW - 40; x += 90) {
          const gy = engine.getGroundY(x);
          ctx.fillRect(x, gy + 12, 46, 4.5);
        }
      }
    }

    // Subterranean rock strata contours
    if (!isNeon) {
      ctx.strokeStyle = isFlir ? 'rgba(255, 176, 32, 0.08)' : 'rgba(255, 255, 255, 0.04)';
      ctx.lineWidth = 3;
      for (let band = 0; band < 3; band++) {
        ctx.beginPath();
        const depth = 72 + band * 95;
        for (let x = 0; x <= worldW; x += 60) {
          const y = engine.getGroundY(x) + depth + Math.sin(x * 0.015 + band * 2) * 14;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }

    // Bold dark-ink or glowing neon surface outline
    ctx.strokeStyle = isNeon ? '#00f5ff' : this.getStyleInk(preset);
    ctx.lineWidth = isWarDoc ? 3.0 : isNeon ? 3.8 : 5.0;
    ctx.beginPath();
    for (let x = -1400; x <= worldW + 1400; x += step) {
      const cx = Math.max(0, Math.min(worldW, x));
      const y = engine.getGroundY(cx);
      if (x === -1400) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  private drawBuilding(ctx: CanvasRenderingContext2D, b: DestructibleBuilding, s: ScenarioConfig): void {
    const collapse = b.collapseProgress;
    if (collapse >= 0.98) {
      // Rubble heap at ground base
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-b.width * 0.6, 2);
      ctx.lineTo(-b.width * 0.3, -18);
      ctx.lineTo(b.width * 0.1, -24);
      ctx.lineTo(b.width * 0.55, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.translate(b.x, b.y + collapse * 32);
    if (b.collapsing) {
      ctx.rotate(b.tilt * collapse);
    }
    const curH = b.height * (1 - collapse * 0.78);

    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;

    if (b.style === 'radar_outpost') {
      // Antarctica polar outpost
      ctx.fillStyle = '#334155';
      ctx.fillRect(-b.width * 0.5, -curH * 0.55, b.width, curH * 0.55);
      ctx.strokeRect(-b.width * 0.5, -curH * 0.55, b.width, curH * 0.55);

      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(0, -curH * 0.55, b.width * 0.34, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (b.style === 'coastal_bunker') {
      ctx.fillStyle = '#3f4a3c';
      ctx.beginPath();
      ctx.moveTo(-b.width * 0.55, 2);
      ctx.lineTo(-b.width * 0.42, -curH);
      ctx.lineTo(b.width * 0.42, -curH);
      ctx.lineTo(b.width * 0.55, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#090d16';
      ctx.fillRect(-b.width * 0.28, -curH * 0.6, b.width * 0.56, 12);
      ctx.restore();
      return;
    }

    // City Skyline dark-tactical vector buildings (#0d1420 + lit tactical windows)
    ctx.fillStyle = s.id === 'city_skyline' ? '#0d1420' : '#1e293b';
    ctx.beginPath();
    ctx.rect(-b.width * 0.5, -curH, b.width, curH);
    ctx.fill();
    ctx.stroke();

    // Vertical cel highlight edge
    ctx.fillStyle = 'rgba(56, 189, 248, 0.1)';
    ctx.fillRect(-b.width * 0.5 + 3, -curH + 3, 12, curH - 6);

    if (b.style === 'dome_hall') {
      // Heritage / Civic dome silhouette (Kolkata/Delhi architectural nod)
      ctx.fillStyle = '#162032';
      ctx.beginPath();
      ctx.arc(0, -curH, b.width * 0.36, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -curH - b.width * 0.36);
      ctx.lineTo(0, -curH - b.width * 0.52);
      ctx.stroke();
    } else if (b.style === 'tower') {
      // Rooftop comms spire
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-16, -curH - 18, 32, 18);
      ctx.strokeRect(-16, -curH - 18, 32, 18);
      ctx.beginPath();
      ctx.moveTo(0, -curH - 18);
      ctx.lineTo(0, -curH - 46);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -curH - 46, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Window grid
    const cols = 4;
    const colW = (b.width - 24) / cols;
    const rows = Math.max(2, Math.floor(curH / 28));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = -b.width * 0.5 + 14 + c * colW;
        const wy = -curH + 16 + r * 26;
        if (wy > -18) continue;
        const lit = Math.sin(b.windowSeed + r * 3.1 + c * 7.3) > -0.15;
        ctx.fillStyle = lit
          ? b.collapsing
            ? 'rgba(251, 146, 60, 0.5)'
            : 'rgba(253, 224, 71, 0.35)'
          : 'rgba(15, 23, 42, 0.8)';
        ctx.fillRect(wx, wy, colW - 6, 12);
      }
    }

    // Structural fracture cracks when damaged or collapsing
    if (b.hp < b.maxHp * 0.7 || b.collapsing) {
      ctx.strokeStyle = b.collapsing ? '#fb923c' : INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-b.width * 0.25, -curH * 0.8);
      ctx.lineTo(4, -curH * 0.55);
      ctx.lineTo(-10, -curH * 0.3);
      ctx.lineTo(b.width * 0.22, -curH * 0.1);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawRoadCar(ctx: CanvasRenderingContext2D, car: RoadCar): void {
    if (!car.alive) return;
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    ctx.scale(car.dir, 1);

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;

    // Car body silhouette
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.moveTo(-car.width * 0.5, 0);
    ctx.lineTo(-car.width * 0.48, -7);
    ctx.lineTo(-car.width * 0.25, -8);
    ctx.lineTo(-car.width * 0.12, -14);
    ctx.lineTo(car.width * 0.18, -14);
    ctx.lineTo(car.width * 0.34, -7);
    ctx.lineTo(car.width * 0.5, -5);
    ctx.lineTo(car.width * 0.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Headlight & tail light
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(car.width * 0.42, -5, 4, 2.5);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-car.width * 0.48, -5, 3, 2.5);

    // Wheels
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.arc(-car.width * 0.26, 1, 3.8, 0, Math.PI * 2);
    ctx.arc(car.width * 0.26, 1, 3.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawCraters(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    for (const c of engine.craters) {
      ctx.save();
      ctx.fillStyle = `rgba(9, 13, 22, ${c.alpha * 0.85})`;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 4, c.radius, c.radius * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();

      // Massive smoldering black-and-orange crater after nuclear obliteration
      if (engine.sequence.scorchedGround && c.radius >= 300) {
        const scorchGrad = ctx.createRadialGradient(c.x, c.y + 4, 20, c.x, c.y + 4, c.radius * 1.45);
        scorchGrad.addColorStop(0, 'rgba(251, 146, 60, 0.92)');
        scorchGrad.addColorStop(0.32, 'rgba(220, 38, 38, 0.72)');
        scorchGrad.addColorStop(0.65, 'rgba(9, 13, 22, 0.95)');
        scorchGrad.addColorStop(1, 'rgba(9, 13, 22, 0)');
        ctx.fillStyle = scorchGrad;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y + 4, c.radius * 1.45, c.radius * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();

        // Glowing molten ground fissures
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 4;
        for (const dir of [-1, -0.5, 0.4, 1]) {
          ctx.beginPath();
          ctx.moveTo(c.x + dir * 25, c.y + 2);
          ctx.lineTo(c.x + dir * 135, c.y + 18);
          ctx.lineTo(c.x + dir * 250, c.y + 8);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  private drawProp(ctx: CanvasRenderingContext2D, p: TerrainProp, s: ScenarioConfig, timeSec = 0): void {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.flip ? -p.scale : p.scale, p.scale);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;

    if (p.kind === 'sandbag' || p.kind === 'trench') {
      const bagColor = s.id === 'ladakh' || s.id === 'antarctica' ? '#94a3b8' : '#a18867';
      const bagHighlight = s.id === 'ladakh' || s.id === 'antarctica' ? '#cbd5e1' : '#c7af8b';
      const bags = [
        [-22, -7, 22, 11],
        [0, -7, 22, 11],
        [20, -7, 20, 11],
        [-12, -16, 22, 11],
        [10, -16, 22, 11],
      ];
      for (const [bx, by, bw, bh] of bags) {
        ctx.fillStyle = bagColor;
        ctx.beginPath();
        ctx.roundRect(bx - bw * 0.5, by - bh * 0.5, bw, bh, 5);
        ctx.fill();
        ctx.fillStyle = bagHighlight;
        ctx.beginPath();
        ctx.roundRect(bx - bw * 0.35, by - bh * 0.38, bw * 0.65, bh * 0.32, 3);
        ctx.fill();
        ctx.stroke();
      }
      if (p.kind === 'trench') {
        ctx.fillStyle = '#5c4033';
        ctx.fillRect(-30, -26, 8, 28);
        ctx.strokeRect(-30, -26, 8, 28);
        ctx.fillRect(24, -26, 8, 28);
        ctx.strokeRect(24, -26, 8, 28);
      }
    } else if (p.kind === 'rock' || p.kind === 'ice_ridge') {
      const isIce = p.kind === 'ice_ridge';
      ctx.fillStyle = isIce ? '#7dd3fc' : s.id === 'ladakh' ? '#64748b' : '#475569';
      ctx.beginPath();
      ctx.moveTo(-36, 2);
      ctx.lineTo(-22, -32);
      ctx.lineTo(-2, -44);
      ctx.lineTo(24, -26);
      ctx.lineTo(38, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isIce ? '#f0f9ff' : '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(-20, -29);
      ctx.lineTo(-2, -40);
      ctx.lineTo(9, -18);
      ctx.lineTo(-12, -12);
      ctx.closePath();
      ctx.fill();
    } else if (p.kind === 'blast_wall' || p.kind === 'dragons_teeth') {
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(-24, 2);
      ctx.lineTo(-16, -34);
      ctx.lineTo(14, -34);
      ctx.lineTo(24, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#64748b';
      ctx.fillRect(-13, -31, 14, 18);
    } else if (p.kind === 'radar_dome') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(-24, -22, 48, 24);
      ctx.strokeRect(-24, -22, 48, 24);
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(0, -24, 22, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'burning_wreck') {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(-42, 2);
      ctx.lineTo(-30, -20);
      ctx.lineTo(18, -24);
      ctx.lineTo(42, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(249, 115, 22, 0.72)';
      ctx.beginPath();
      ctx.arc(-4, -14, 10, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'hangar') {
      const doorOpen = Math.max(0, Math.min(1, p.stateValue ?? 0));
      // Warm tactical interior glow inside open blast hangar bay
      const glow = ctx.createRadialGradient(0, -34, 8, 24, -34, 98);
      glow.addColorStop(0, `rgba(251, 191, 36, ${0.28 + doorOpen * 0.42})`);
      glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(-75, -72, 165, 74);

      // Blast-resistant arched hangar shell
      ctx.fillStyle = '#273244';
      ctx.beginPath();
      ctx.moveTo(-88, 2);
      ctx.lineTo(-82, -52);
      ctx.quadraticCurveTo(0, -96, 82, -52);
      ctx.lineTo(88, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Reinforced concrete interior bay recess
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-62, -54, 124, 54);
      ctx.strokeRect(-62, -54, 124, 54);

      // Sliding armored blast doors
      const slide = doorOpen * 54;
      ctx.fillStyle = '#475569';
      ctx.fillRect(-62, -54, Math.max(8, 62 - slide), 54);
      ctx.strokeRect(-62, -54, Math.max(8, 62 - slide), 54);
      ctx.fillRect(slide, -54, Math.max(8, 62 - slide), 54);
      ctx.strokeRect(slide, -54, Math.max(8, 62 - slide), 54);

      // Amber warning roof beacon
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, -76, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'radar_dish') {
      const sweep = Math.sin(p.stateValue ?? 0);
      // Steel lattice tower pedestal
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(-18, 2);
      ctx.lineTo(-10, -44);
      ctx.lineTo(10, -44);
      ctx.lineTo(18, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Lattice bracing
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-14, -14);
      ctx.lineTo(12, -28);
      ctx.moveTo(14, -14);
      ctx.lineTo(-12, -28);
      ctx.stroke();

      // Sweeping parabolic dish
      ctx.save();
      ctx.translate(0, -56);
      ctx.scale(Math.max(0.28, Math.abs(sweep) * 0.72 + 0.28), 1);
      ctx.lineWidth = 3;
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 18, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(4, -2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (p.kind === 'flag_pole') {
      const hoist = Math.max(0.08, Math.min(1, p.stateValue ?? 1));
      const mastH = 112;
      // Stone cairn plinth at summit
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(-18, 2);
      ctx.lineTo(-12, -12);
      ctx.lineTo(12, -12);
      ctx.lineTo(18, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Brushed steel flagstaff
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-2.5, -mastH, 5, mastH - 10);
      ctx.strokeRect(-2.5, -mastH, 5, mastH - 10);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, -mastH - 2, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Waving Indian Tricolor Flag sliding up mast smoothly via hoist [0..1]
      const flagTopY = -28 - (mastH - 42) * hoist;
      const flagW = 46;
      const flagH = 27;
      const stripeH = flagH / 3;
      const wavePhase = (p.id * 0.7) + timeSec * 5.2 + hoist * 2.5;
      const wOff1 = Math.sin(wavePhase) * 2.6;
      const wOff2 = Math.cos(wavePhase * 1.3) * 3.6;

      const drawBand = (y0: number, color: string) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(2.5, y0);
        ctx.quadraticCurveTo(2.5 + flagW * 0.45, y0 + wOff1, 2.5 + flagW, y0 + wOff2);
        ctx.lineTo(2.5 + flagW, y0 + stripeH + wOff2);
        ctx.quadraticCurveTo(2.5 + flagW * 0.45, y0 + stripeH + wOff1, 2.5, y0 + stripeH);
        ctx.closePath();
        ctx.fill();
      };
      drawBand(flagTopY, '#FF9933');
      drawBand(flagTopY + stripeH, '#FFFFFF');
      drawBand(flagTopY + stripeH * 2, '#138808');

      // Ashoka Chakra center wheel
      ctx.strokeStyle = '#1e3a8a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(2.5 + flagW * 0.5, flagTopY + stripeH * 1.5 + wOff1 * 0.65, 3.6, 0, Math.PI * 2);
      ctx.stroke();

      // Comic outer outline around flag silhouette
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(2.5, flagTopY);
      ctx.quadraticCurveTo(2.5 + flagW * 0.45, flagTopY + wOff1, 2.5 + flagW, flagTopY + wOff2);
      ctx.lineTo(2.5 + flagW, flagTopY + flagH + wOff2);
      ctx.quadraticCurveTo(2.5 + flagW * 0.45, flagTopY + flagH + wOff1, 2.5, flagTopY + flagH);
      ctx.closePath();
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawUnitShadow(ctx: CanvasRenderingContext2D, u: Unit, groundY: number): void {
    if (!u.alive && u.deathTimer > 1.2) return;
    const alt = Math.max(0, groundY - u.y);
    const alpha = Math.max(0.16, 0.64 - alt * 0.00065);
    const baseRadius =
      (u.kind === 'tank_heavy' || u.kind === 'nuclear_silo'
        ? 58
        : u.kind === 'tank_light' || u.kind === 'chopper' || u.kind === 'sam_dome' || u.kind === 'coastal_battery'
          ? 48
          : u.kind === 'bunker' || u.kind === 'aa_turret'
            ? 42
            : u.kind === 'drone'
              ? 18
              : 16) * 1.28;

    // Angled 2.5D multi-stop radial ground contact shadow along directional light vector
    const sunShiftX = 14 + alt * 0.14;
    const sunShiftY = 6 + Math.min(8, alt * 0.02);
    const rx = baseRadius * Math.max(0.45, 1 - alt * 0.00075);
    const ry = Math.max(4.5, rx * 0.18);

    ctx.save();
    ctx.translate(u.x + sunShiftX * 0.52, groundY + sunShiftY);
    ctx.rotate(-0.06);
    ctx.scale(1, ry / rx);
    const grad = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
    grad.addColorStop(0, `rgba(4, 7, 13, ${alpha.toFixed(3)})`);
    grad.addColorStop(0.55, `rgba(6, 10, 18, ${(alpha * 0.54).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(6, 10, 18, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawUnit(ctx: CanvasRenderingContext2D, u: Unit, engine: BattleEngine): void {
    if (!u.alive && (u.kind === 'fighter_jet' || u.kind === 'drone' || u.kind === 'chopper')) {
      return;
    }
    const preset = engine.stylePreset;
    const pal = this.getEffectiveFactionTheme(engine.factionThemes[u.faction], u.faction, preset);
    const alpha = u.alive ? 1 : Math.max(0, 1 - Math.max(0, u.deathTimer - 1.0) / 1.2);
    if (alpha <= 0.02) return;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(u.x, u.y);
    ctx.scale(1.25, 1.25);

    if (!u.alive) {
      ctx.rotate(u.ragdollAngle);
    }

    ctx.strokeStyle = this.getStyleInk(preset);
    ctx.lineWidth = preset === 'WAR_DOC_MUTED' ? 2.1 : preset === 'BORDERLANDS_INK' ? 3.5 : 2.8;

    if (u.kind === 'rifleman' || u.kind === 'paratrooper') {
      this.drawRifleman(ctx, u, pal, preset);
    } else if (u.kind === 'rocket') {
      this.drawRocketTrooper(ctx, u, pal, preset);
    } else if (u.kind === 'mortar') {
      this.drawMortarTeam(ctx, u, pal);
    } else if (u.kind === 'tank_light' || u.kind === 'tank_heavy') {
      this.drawTank(ctx, u, pal, engine.scenarioElapsed, preset);
    } else if (u.kind === 'bunker') {
      this.drawBunker(ctx, u, pal, engine.scenarioElapsed);
    } else if (u.kind === 'aa_turret') {
      this.drawAATurret(ctx, u, pal);
    } else if (u.kind === 'sam_dome') {
      this.drawSamDome(ctx, u, pal, preset);
    } else if (u.kind === 'nuclear_silo') {
      this.drawNuclearSilo(ctx, u, pal, engine.scenarioElapsed);
    } else if (u.kind === 'warship') {
      this.drawWarship(ctx, u, pal, engine.scenarioElapsed, !this.getEffectiveScenario(engine).hasOceanChannel, preset);
    } else if (u.kind === 'coastal_battery') {
      this.drawCoastalBattery(ctx, u, pal, preset);
    } else if (u.kind === 'drone') {
      this.drawDrone(ctx, u, pal, engine);
    } else if (u.kind === 'chopper') {
      this.drawChopper(ctx, u, pal);
    } else if (u.kind === 'fighter_jet') {
      this.drawFighterJet(ctx, u, pal, preset);
    }

    ctx.restore();
  }

  private drawRifleman(ctx: CanvasRenderingContext2D, u: Unit, pal: FactionTheme, preset: StylePreset = 'BORDERLANDS_INK'): void {
    const ink = this.getStyleInk(preset);
    const isNeon = preset === 'BLOOD_DRAGON_NEON';
    const isWarDoc = preset === 'WAR_DOC_MUTED';
    if (u.parachuteOpen) {
      ctx.save();
      const sway = Math.sin(u.hoverPhase) * 0.1;
      ctx.rotate(sway);
      ctx.strokeStyle = isNeon ? '#00f5ff' : 'rgba(226, 232, 240, 0.8)';
      ctx.lineWidth = 1.6;
      for (const lx of [-28, -12, 0, 12, 28]) {
        ctx.beginPath();
        ctx.moveTo(0, -34);
        ctx.lineTo(lx, -84);
        ctx.stroke();
      }
      ctx.strokeStyle = ink;
      ctx.lineWidth = isWarDoc ? 2.4 : 3.5;
      ctx.fillStyle = pal.highlight;
      ctx.beginPath();
      ctx.arc(0, -82, 34, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.arc(0, -82, 34, Math.PI * 1.28, Math.PI * 1.72);
      ctx.lineTo(0, -82);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    const crouch = u.crouchBlend;
    const crouchDrop = crouch * 12;
    const isMoving = u.alive && (u.panicRunning || (crouch < 0.3 && !u.parachuteOpen && Math.abs(u.vx) + u.moveSpeed > 5));
    // Smooth spring-shaped stride & breathing idle
    const rawSine = Math.sin(u.walkPhase);
    const springStride = rawSine * (0.82 + 0.18 * Math.abs(rawSine));
    const stride = isMoving ? springStride * 9.5 : 0;
    const bob = isMoving ? Math.abs(Math.cos(u.walkPhase)) * 2.5 : Math.sin(u.hoverPhase * 1.4) * 0.8;
    const breath = Math.sin(u.hoverPhase * 2.1) * 0.7;
    const torsoTilt = isMoving ? (u.panicRunning ? 0.16 : 0.09) + Math.sin(u.walkPhase * 2) * 0.025 : crouch * 0.14 + breath * 0.015;
    const headBob = isMoving ? Math.sin(u.walkPhase * 2 + 0.4) * 1.1 : breath * 0.9;
    const hipY = -23 + crouchDrop - bob;

    ctx.save();
    ctx.scale(u.facing, 1);

    const drawLeg = (hipX: number, footX: number, fill: string, kneeBend: number) => {
      const kneeX = (hipX + footX) * 0.5 + kneeBend;
      const kneeY = hipY * 0.52 + crouch * 3;
      ctx.strokeStyle = ink;
      ctx.lineWidth = isWarDoc ? 7.5 : 9.5;
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(footX, -3);
      ctx.stroke();

      ctx.strokeStyle = fill;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(footX, -3);
      ctx.stroke();

      ctx.fillStyle = pal.armorShadow;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.roundRect(kneeX - 3, kneeY - 3, 6.5, 6, 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(footX - 3.5, -5, 10, 5.5, 2);
      ctx.fill();
      ctx.stroke();
    };

    drawLeg(-3, -6 - stride * 0.85 - crouch * 4, pal.armorShadow, 2 + crouch * 5);
    drawLeg(3, 6 + stride * 0.85 + crouch * 4, pal.armor, 3 + crouch * 6);

    // Pelvis-pivoted torso tilt + breathing
    ctx.save();
    ctx.translate(0, hipY);
    ctx.rotate(torsoTilt);
    ctx.translate(0, -hipY + breath * 0.5);

    // Articulated 2-segment rear/trigger arm behind torso
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 5.8;
    ctx.beginPath();
    ctx.moveTo(-4, hipY - 19);
    ctx.lineTo(-9, hipY - 11);
    ctx.lineTo(1, hipY - 15);
    ctx.stroke();
    ctx.strokeStyle = pal.armorShadow;
    ctx.lineWidth = 3.0;
    ctx.stroke();

    // Tactical backpack + comms antenna
    ctx.strokeStyle = ink;
    ctx.lineWidth = isWarDoc ? 2.1 : 3;
    ctx.fillStyle = pal.armorShadow;
    ctx.beginPath();
    ctx.roundRect(-14, hipY - 22, 8.5, 18, 3);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = isNeon ? pal.primary : '#64748b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-11, hipY - 22);
    ctx.lineTo(-13, hipY - 33);
    ctx.stroke();

    // Tapered athletic torso & JPC plate carrier (or cyber armor core)
    ctx.strokeStyle = isNeon ? pal.primary : ink;
    ctx.lineWidth = isWarDoc ? 2.1 : 3;
    ctx.fillStyle = u.hitFlash > 0.2 ? '#ffffff' : pal.primary;
    ctx.beginPath();
    ctx.moveTo(-6.5, hipY + 1);
    ctx.lineTo(-9, hipY - 21);
    ctx.quadraticCurveTo(0, hipY - 25, 8.5, hipY - 21);
    ctx.lineTo(6.5, hipY + 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Shoulder trim & MOLLE chest rig pouches
    ctx.fillStyle = pal.highlight;
    ctx.fillRect(-6, hipY - 21.5, 11, 5);
    ctx.fillStyle = pal.armor;
    ctx.fillRect(-3.5, hipY - 13, 9.5, 9);
    ctx.strokeRect(-3.5, hipY - 13, 9.5, 9);

    // Jawline + FAST helmet with subtle head bob
    const headY = hipY - 30 + headBob;
    ctx.fillStyle = isNeon ? '#1e293b' : '#d9a47e';
    ctx.beginPath();
    ctx.moveTo(-4, headY - 3);
    ctx.lineTo(5.5, headY - 3);
    ctx.lineTo(6.5, headY + 2);
    ctx.lineTo(3, headY + 5);
    ctx.lineTo(-4, headY + 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = u.hitFlash > 0.2 ? '#ffffff' : pal.armor;
    ctx.beginPath();
    ctx.moveTo(-7.5, headY - 0.5);
    ctx.bezierCurveTo(-8.5, headY - 8.5, -2.5, headY - 10, 4, headY - 9);
    ctx.bezierCurveTo(7.5, headY - 8, 8.5, headY - 4, 8, headY - 2);
    ctx.lineTo(3, headY - 1.5);
    ctx.lineTo(-4, headY + 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-4.5, headY - 3.5, 4.5, 5);
    ctx.fillStyle = pal.armorHighlight;
    ctx.fillRect(-4.5, headY - 7.5, 7.5, 2.2);
    ctx.fillStyle = pal.visor;
    ctx.fillRect(isNeon ? 1 : 2.5, headY - 4.4, isNeon ? 7.5 : 5.5, 3.2);
    ctx.strokeRect(isNeon ? 1 : 2.5, headY - 4.4, isNeon ? 7.5 : 5.5, 3.2);

    ctx.restore();
    ctx.restore();

    // Aimed Carbine OR Plasma Pulse Rifle under BLOOD_DRAGON_NEON (anchored to tilted torso shoulder)
    const shoulderY = hipY - 18.5 + breath * 0.5;
    const shoulderX = Math.sin(torsoTilt) * 18.5 * u.facing;
    ctx.save();
    ctx.translate(shoulderX, shoulderY);
    const reloadPhase = u.reloadProgress;
    const reloadTilt = reloadPhase > 0 ? Math.sin(reloadPhase * Math.PI) * 0.48 * u.facing : 0;
    ctx.rotate(u.aimAngle + reloadTilt);
    if (u.facing === -1) {
      ctx.scale(1, -1);
    }

    const recoilKick = -u.recoil * 0.42;
    ctx.translate(recoilKick, 0);

    ctx.strokeStyle = isNeon ? pal.primary : ink;
    ctx.lineWidth = isWarDoc ? 2.0 : 2.6;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-10, -2.5);
    ctx.lineTo(-2, -2.5);
    ctx.lineTo(-2, 2.5);
    ctx.lineTo(-10, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isNeon ? '#162447' : '#1e293b';
    ctx.beginPath();
    ctx.roundRect(-2, isNeon ? -3.8 : -3, isNeon ? 32 : 29, isNeon ? 6.6 : 5.2, 1.5);
    ctx.fill();
    ctx.stroke();

    if (isNeon) {
      // Glowing plasma rail strip along carbine barrel
      ctx.fillStyle = pal.tracer;
      ctx.fillRect(6, -1.6, 22, 2.4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(28, -2.2, 6, 3.6);
    } else {
      // Suppressor & EOTech optic
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(26, -2.2, 6.5, 3.6);
      ctx.strokeRect(26, -2.2, 6.5, 3.6);
      ctx.fillStyle = '#475569';
      ctx.fillRect(6, -5.8, 7.5, 2.8);
      ctx.strokeRect(6, -5.8, 7.5, 2.8);
    }

    const magDrop =
      reloadPhase > 0.15 && reloadPhase < 0.75
        ? Math.sin(((reloadPhase - 0.15) / 0.6) * Math.PI) * 6.5
        : 0;
    ctx.fillStyle = isNeon ? pal.primary : '#334155';
    ctx.fillRect(11, 2 + magDrop, 4.2, 7.5);
    ctx.strokeRect(11, 2 + magDrop, 4.2, 7.5);

    const supportHandX = reloadPhase > 0.2 && reloadPhase < 0.8 ? 12.5 : 19;
    const supportHandY = reloadPhase > 0.2 && reloadPhase < 0.8 ? 4 + magDrop * 0.7 : 1;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(-1, 1.5);
    ctx.lineTo(5, 6);
    ctx.lineTo(supportHandX, supportHandY);
    ctx.stroke();
    ctx.strokeStyle = pal.primary;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-1, 1.5);
    ctx.lineTo(5, 6);
    ctx.lineTo(supportHandX, supportHandY);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(supportHandX, supportHandY, 2.2, 0, Math.PI * 2);
    ctx.fill();

    if (u.muzzleFlashTimer > 0) {
      this.drawMuzzleCone(ctx, isNeon ? 35 : 33, -0.4, isNeon ? 30 : 26, isNeon ? pal.tracer : isWarDoc ? '#f59e0b' : '#fde047');
    }

    ctx.restore();
  }

  private drawRocketTrooper(ctx: CanvasRenderingContext2D, u: Unit, pal: FactionTheme, preset: StylePreset = 'BORDERLANDS_INK'): void {
    this.drawRifleman(ctx, { ...u, kind: 'rifleman', muzzleFlashTimer: 0 }, pal, preset);
    const isNeon = preset === 'BLOOD_DRAGON_NEON';

    const crouchDrop = u.crouchBlend * 12;
    ctx.save();
    ctx.translate(0, -43 + crouchDrop);
    ctx.rotate(u.aimAngle);
    if (u.facing === -1) ctx.scale(1, -1);

    const kick = -u.recoil * 0.6;
    ctx.translate(kick, 0);
    ctx.fillStyle = isNeon ? '#1a063b' : '#3f6212';
    ctx.strokeStyle = isNeon ? pal.primary : this.getStyleInk(preset);
    ctx.beginPath();
    ctx.roundRect(-18, -5, 44, 9, 3);
    ctx.fill();
    ctx.stroke();

    if (isNeon) {
      ctx.fillStyle = pal.tracer;
      ctx.fillRect(-10, -2, 30, 3);
    }

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-21, -6, 6, 11);
    ctx.strokeRect(-21, -6, 6, 11);

    ctx.fillStyle = pal.primary;
    ctx.beginPath();
    ctx.moveTo(26, -4);
    ctx.lineTo(35, 0);
    ctx.lineTo(26, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawMortarTeam(ctx: CanvasRenderingContext2D, u: Unit, pal: FactionTheme): void {
    ctx.save();
    ctx.scale(u.facing, 1);

    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.ellipse(-6, -2, 13, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(7, -25);
    ctx.lineTo(15, -2);
    ctx.moveTo(7, -25);
    ctx.lineTo(-2, -2);
    ctx.stroke();

    ctx.save();
    ctx.translate(-6, -4);
    ctx.rotate(-0.98);
    ctx.translate(-u.recoil * 0.75, 0);
    ctx.fillStyle = pal.armor;
    ctx.beginPath();
    ctx.roundRect(0, -6, 42, 12, 4);
    ctx.fill();
    ctx.fillStyle = pal.armorHighlight;
    ctx.fillRect(4, -3.5, 32, 3);
    ctx.stroke();
    if (u.muzzleFlashTimer > 0) {
      this.drawMuzzleCone(ctx, 43, 0, 26, '#fcd34d');
    }
    ctx.restore();

    ctx.fillStyle = pal.armorShadow;
    ctx.beginPath();
    ctx.roundRect(-30, -14, 15, 13, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.primary;
    ctx.beginPath();
    ctx.roundRect(-27, -33, 13, 20, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#eab690';
    ctx.beginPath();
    ctx.arc(-20, -39, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.armor;
    ctx.beginPath();
    ctx.arc(-20, -41, 6.5, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  private drawTank(ctx: CanvasRenderingContext2D, u: Unit, pal: FactionTheme, time = 0, preset: StylePreset = 'BORDERLANDS_INK'): void {
    const isHeavy = u.kind === 'tank_heavy';
    const isNeon = preset === 'BLOOD_DRAGON_NEON';
    const isWarDoc = preset === 'WAR_DOC_MUTED';
    const isFlir = preset === 'FLIR_RECON';
    const sc = isHeavy ? 1.15 : 1.0;

    // Heavy recoil suspension rock + hover/rolling pitch
    const suspensionPitch =
      -u.facing * Math.min(0.095, u.recoil * 0.0042) +
      Math.sin(u.walkPhase * 1.35) * (u.moveSpeed > 0 ? 0.012 : 0);

    if (!isNeon && !isFlir) {
      if (!isHeavy) {
        const ifvRig = getIfvRigImages();
        if (ifvRig) {
          const hullW = LIVE_IFV_SPEC.hullW;
          const hullH = hullW * LIVE_IFV_SPEC.hullRatio;
          const hullX = -hullW * 0.5;
          const hullY = -hullH + 1;
          const ringX = hullX + LIVE_IFV_SPEC.ringXFrac * hullW;
          const ringY = hullY + LIVE_IFV_SPEC.ringYFrac * hullH;
          const turretW = LIVE_IFV_SPEC.turretW;
          const turretH = turretW * LIVE_IFV_SPEC.turretRatio;
          const turretX = ringX - LIVE_IFV_SPEC.turretPivotXFrac * turretW;
          const turretY = ringY - LIVE_IFV_SPEC.turretPivotYFrac * turretH;
          const mantletX = turretX + LIVE_IFV_SPEC.mantletXFrac * turretW;
          const mantletY = turretY + LIVE_IFV_SPEC.mantletYFrac * turretH;
          const barrelW = LIVE_IFV_SPEC.barrelW;
          const barrelH = barrelW * LIVE_IFV_SPEC.barrelRatio;
          let rawLocal = u.facing === 1 ? u.turretAngle : Math.PI - u.turretAngle;
          while (rawLocal > Math.PI) rawLocal -= Math.PI * 2;
          while (rawLocal < -Math.PI) rawLocal += Math.PI * 2;
          const localGun = Math.max(-0.55, Math.min(0.22, rawLocal));
          const recoilSlide = Math.min(0, -u.recoil * 0.65);

          ctx.save();
          ctx.translate(0, -10);
          ctx.rotate(suspensionPitch * 0.7);
          ctx.translate(0, 10);
          ctx.scale(u.facing, 1);

          ctx.drawImage(ifvRig.hull, hullX, hullY, hullW, hullH);
          ctx.drawImage(ifvRig.turret, turretX, turretY, turretW, turretH);

          ctx.save();
          ctx.translate(mantletX, mantletY);
          ctx.rotate(localGun);
          ctx.drawImage(
            ifvRig.barrel,
            -LIVE_IFV_SPEC.barrelPivotXFrac * barrelW + recoilSlide,
            -LIVE_IFV_SPEC.barrelPivotYFrac * barrelH,
            barrelW,
            barrelH,
          );
          if (u.muzzleFlashTimer > 0) {
            const tipX = (LIVE_IFV_SPEC.barrelBoreEndFrac - LIVE_IFV_SPEC.barrelPivotXFrac) * barrelW + recoilSlide;
            this.drawMuzzleCone(ctx, tipX, 0, 32, isWarDoc ? '#f59e0b' : '#fb923c');
          }
          ctx.restore();

          if (u.hitFlash > 0.2) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.55;
            ctx.drawImage(ifvRig.hull, hullX, hullY, hullW, hullH);
            ctx.drawImage(ifvRig.turret, turretX, turretY, turretW, turretH);
            ctx.restore();
          }

          drawCountryRoundel(ctx, resolveCountryHardware(pal), -hullW * 0.1, hullY + hullH * 0.36, 4.0);
          ctx.restore();

          if (u.reloadProgress > 0.05) {
            ctx.fillStyle = '#090d16';
            ctx.fillRect(-12, turretY - 8, 24, 3.5);
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(-11, turretY - 7, 22 * (1 - u.reloadProgress), 1.8);
          }
          if (u.alive) {
            drawTurretFlag(ctx, pal, -u.facing * 12, turretY + 4, 0.48, time, u.facing === -1, u.faction);
          }
          return;
        }
      }

      const rigFamily = resolveLiveTankFamily(pal);
      const tankRig = getTankRigImages(rigFamily);
      if (tankRig) {
        const spec = LIVE_TANK_SPECS[rigFamily];
        const rigScale = isHeavy ? 1.06 : 0.96;
        const hullW = spec.hullW;
        const hullH = hullW * spec.hullRatio;
        const hullX = -hullW * 0.5;
        const hullY = -hullH + 1;
        const ringX = hullX + spec.ringXFrac * hullW;
        const ringY = hullY + spec.ringYFrac * hullH;
        const turretW = spec.turretW;
        const turretH = turretW * spec.turretRatio;
        const turretX = ringX - spec.turretPivotXFrac * turretW;
        const turretY = ringY - spec.turretPivotYFrac * turretH;
        const mantletX = turretX + spec.mantletXFrac * turretW;
        const mantletY = turretY + spec.mantletYFrac * turretH;
        const barrelW = spec.barrelW;
        const barrelH = barrelW * spec.barrelRatio;
        let rawLocal = u.facing === 1 ? u.turretAngle : Math.PI - u.turretAngle;
        while (rawLocal > Math.PI) rawLocal -= Math.PI * 2;
        while (rawLocal < -Math.PI) rawLocal += Math.PI * 2;
        const localGun = Math.max(-0.52, Math.min(0.22, rawLocal));
        const recoilSlide = Math.min(0, -u.recoil * 0.8);

        ctx.save();
        ctx.scale(rigScale, rigScale);
        ctx.translate(0, -12);
        ctx.rotate(suspensionPitch);
        ctx.translate(0, 12);
        ctx.scale(u.facing, 1);

        ctx.drawImage(tankRig.hull, hullX, hullY, hullW, hullH);
        ctx.drawImage(tankRig.turret, turretX, turretY, turretW, turretH);

        ctx.save();
        ctx.translate(mantletX, mantletY);
        ctx.rotate(localGun);
        ctx.drawImage(
          tankRig.barrel,
          -spec.barrelPivotXFrac * barrelW + recoilSlide,
          -spec.barrelPivotYFrac * barrelH,
          barrelW,
          barrelH,
        );
        if (u.muzzleFlashTimer > 0) {
          const tipX = (spec.barrelBoreEndFrac - spec.barrelPivotXFrac) * barrelW + recoilSlide;
          this.drawMuzzleCone(ctx, tipX, 0, 48, isWarDoc ? '#f59e0b' : '#fb923c');
        }
        ctx.restore();

        if (u.hitFlash > 0.2) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.55;
          ctx.drawImage(tankRig.hull, hullX, hullY, hullW, hullH);
          ctx.drawImage(tankRig.turret, turretX, turretY, turretW, turretH);
          ctx.restore();
        }

        drawCountryRoundel(ctx, resolveCountryHardware(pal), turretX + turretW * 0.34, turretY + turretH * 0.54, 4.2);
        ctx.restore();

        if (u.reloadProgress > 0.05) {
          ctx.fillStyle = '#090d16';
          ctx.fillRect(-14, (turretY - 8) * rigScale, 26, 4);
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(-13, (turretY - 7) * rigScale, 24 * (1 - u.reloadProgress), 2);
        }
        if (u.alive) {
          drawTurretFlag(ctx, pal, -u.facing * 18, (turretY + 4) * rigScale, 0.52, time, u.facing === -1, u.faction);
        }
        return;
      }
    }

    ctx.save();
    ctx.scale(sc, sc);
    if (isNeon) {
      // Hover cyber-tank floats cleanly above ground with repulsor thrusters!
      ctx.translate(0, -8 + Math.sin(time * 5 + u.id) * 2.5);
    }

    ctx.save();
    ctx.scale(u.facing, 1);

    if (isNeon) {
      // Hover-Repulsor Thruster Pods + Glowing Neon Plasma Underglow
      ctx.fillStyle = 'rgba(0, 245, 255, 0.28)';
      ctx.beginPath();
      ctx.ellipse(-28, 3, 22, 6.5, 0, 0, Math.PI * 2);
      ctx.ellipse(26, 3, 22, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = pal.primary;
      ctx.lineWidth = 2.2;
      ctx.fillStyle = '#0b0320';
      for (const px of [-30, 26]) {
        ctx.beginPath();
        ctx.moveTo(px - 22, -10);
        ctx.lineTo(px + 20, -10);
        ctx.lineTo(px + 15, 0);
        ctx.lineTo(px - 17, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = pal.tracer;
        ctx.fillRect(px - 12, -3, 24, 3);
        ctx.fillStyle = '#0b0320';
      }
    } else {
      // Treads & roadwheels anchored firmly on terrain
      ctx.fillStyle = isFlir ? '#451a03' : '#141b29';
      ctx.beginPath();
      ctx.roundRect(-50, -21, 100, 21, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isFlir ? '#fbbf24' : '#475569';
      const treadShift = (u.walkPhase * 4) % 12;
      for (let tx = -40 + treadShift; tx < 42; tx += 12) {
        ctx.fillRect(tx, -21, 5, 3);
        ctx.fillRect(tx, -3, 5, 3);
      }

      const wheelCount = isHeavy ? 6 : 5;
      for (let i = 0; i < wheelCount; i++) {
        const wx = -37 + i * (74 / (wheelCount - 1));
        ctx.fillStyle = isFlir ? '#f59e0b' : '#475569';
        ctx.beginPath();
        ctx.arc(wx, -10.5, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = pal.armorHighlight;
        ctx.beginPath();
        ctx.arc(wx, -10.5, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Suspended hull + turret pivot with recoil suspension rock
    ctx.save();
    ctx.translate(0, -14);
    ctx.rotate(suspensionPitch);
    ctx.translate(0, 14);

    ctx.save();
    ctx.scale(u.facing, 1);
    if (u.hitFlash > 0.2) {
      ctx.fillStyle = '#ffffff';
    } else {
      const hullGrad = ctx.createLinearGradient(0, -37, 0, -17);
      hullGrad.addColorStop(0, pal.armorHighlight);
      hullGrad.addColorStop(0.28, pal.armor);
      hullGrad.addColorStop(1, pal.armorShadow);
      ctx.fillStyle = hullGrad;
    }
    ctx.strokeStyle = isNeon ? pal.primary : this.getStyleInk(preset);
    ctx.beginPath();
    if (isNeon) {
      ctx.moveTo(-52, -16);
      ctx.lineTo(-40, -35);
      ctx.lineTo(38, -35);
      ctx.lineTo(54, -22);
      ctx.lineTo(42, -13);
    } else {
      ctx.moveTo(-48, -19);
      ctx.lineTo(-40, -36);
      ctx.lineTo(38, -36);
      ctx.lineTo(50, -22);
      ctx.lineTo(44, -17);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 3D-shaded top glacis bevel + neon trim / armor blocks
    ctx.fillStyle = pal.armorHighlight;
    ctx.fillRect(-35, -34, 66, isNeon ? 3.2 : 4.5);
    ctx.fillStyle = isNeon ? pal.tracer : 'rgba(9, 13, 22, 0.35)';
    ctx.fillRect(-44, -20, 86, isNeon ? 2.5 : 3);
    ctx.fillStyle = pal.primary;
    ctx.fillRect(-12, -26, 24, 5.5);
    ctx.strokeRect(-12, -26, 24, 5.5);

    if (isHeavy && !isNeon) {
      ctx.fillStyle = pal.armorShadow;
      for (let rx = -34; rx <= 22; rx += 14) {
        ctx.fillRect(rx, -24, 11, 7);
        ctx.strokeRect(rx, -24, 11, 7);
      }
    }
    ctx.restore();

    const turretY = -37;
    ctx.save();
    ctx.translate(0, turretY);

    const barrelLen = isHeavy ? 58 : 48;
    const recoilOffset = -u.recoil;
    ctx.save();
    ctx.rotate(u.turretAngle);
    ctx.translate(recoilOffset, 0);

    if (isNeon) {
      // Twin Railgun Barrel with glowing plasma accelerator coils!
      ctx.strokeStyle = pal.primary;
      ctx.lineWidth = 2.2;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(10, -7, barrelLen + 4, 4.2);
      ctx.strokeRect(10, -7, barrelLen + 4, 4.2);
      ctx.fillRect(10, 2.2, barrelLen + 4, 4.2);
      ctx.strokeRect(10, 2.2, barrelLen + 4, 4.2);
      // Glowing plasma rail core + coils
      ctx.fillStyle = pal.tracer;
      ctx.fillRect(12, -2.2, barrelLen, 3.8);
      for (let cx = 20; cx < barrelLen + 6; cx += 11) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx, -8, 3, 15);
      }
      if (u.muzzleFlashTimer > 0) {
        this.drawMuzzleCone(ctx, 22 + barrelLen, 0, 56, pal.tracer);
      }
    } else {
      // 3D-shaded conventional gun barrel (hot orange/white core in FLIR_RECON)
      if (u.hitFlash > 0.2) {
        ctx.fillStyle = '#ffffff';
      } else {
        const barrelGrad = ctx.createLinearGradient(0, -4.5, 0, 4.5);
        barrelGrad.addColorStop(0, isFlir ? '#ffffff' : pal.armorHighlight);
        barrelGrad.addColorStop(0.45, isFlir ? '#ffb020' : pal.armor);
        barrelGrad.addColorStop(1, isFlir ? '#d97706' : '#0f172a');
        ctx.fillStyle = barrelGrad;
      }
      ctx.beginPath();
      ctx.roundRect(10, -4.5, barrelLen, 9, 2);
      ctx.fill();
      ctx.fillStyle = pal.armorHighlight;
      ctx.fillRect(14, -3.2, barrelLen - 10, 2.2);
      ctx.stroke();

      ctx.fillStyle = pal.armor;
      ctx.beginPath();
      ctx.roundRect(24, -6.5, 14, 13, 2);
      ctx.fill();
      ctx.fillStyle = pal.armorHighlight;
      ctx.fillRect(25, -5.2, 12, 2.6);
      ctx.stroke();

      ctx.fillStyle = pal.armor;
      ctx.beginPath();
      ctx.roundRect(10 + barrelLen - 4, -7, 13, 14, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#090d16';
      ctx.fillRect(10 + barrelLen, -5, 3, 10);

      const heat = u.barrelHeat ?? 0;
      if (heat > 0.05) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.65, heat * 0.65);
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 1.4;
        for (let w = 0; w < 3; w++) {
          const rise = ((time * 28 + w * 9) % 18) + 6;
          const bxStart = 18 + w * 14;
          ctx.beginPath();
          ctx.moveTo(bxStart, -rise);
          ctx.quadraticCurveTo(
            bxStart + 7,
            -rise - Math.sin(time * 16 + w * 2.1) * 4.5,
            bxStart + 14,
            -rise - 2
          );
          ctx.stroke();
        }
        ctx.restore();
      }

      if (u.muzzleFlashTimer > 0) {
        this.drawMuzzleCone(ctx, 22 + barrelLen, 0, 52, isWarDoc ? '#f59e0b' : '#fb923c');
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = isWarDoc ? '#fbbf24' : '#fde047';
        ctx.beginPath();
        ctx.moveTo(12 + barrelLen, -6);
        ctx.lineTo(4 + barrelLen, -24);
        ctx.lineTo(18 + barrelLen, -18);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(12 + barrelLen, 6);
        ctx.lineTo(4 + barrelLen, 24);
        ctx.lineTo(18 + barrelLen, 18);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();

    const hw = resolveCountryHardware(pal);
    ctx.scale(u.facing, 1);
    if (u.hitFlash > 0.2) {
      ctx.fillStyle = '#ffffff';
    } else {
      const turretGrad = ctx.createLinearGradient(-22, -18, 24, 4);
      turretGrad.addColorStop(0, pal.armorHighlight);
      turretGrad.addColorStop(0.35, pal.armor);
      turretGrad.addColorStop(1, pal.armorShadow);
      ctx.fillStyle = turretGrad;
    }
    ctx.strokeStyle = isNeon ? pal.primary : this.getStyleInk(preset);
    ctx.beginPath();
    if (hw.tank === 'abrams_angular') {
      // M1A2 Abrams long rear bustle + sharp composite cheek
      ctx.moveTo(-36, 2);
      ctx.lineTo(-34, -15);
      ctx.lineTo(14, -17);
      ctx.lineTo(31, -6);
      ctx.lineTo(25, 2);
    } else if (hw.tank === 't14_armata') {
      // T-14 Armata unmanned low-profile angular turret
      ctx.moveTo(-30, 2);
      ctx.lineTo(-24, -15);
      ctx.lineTo(12, -16);
      ctx.lineTo(33, -7);
      ctx.lineTo(24, 2);
    } else if (hw.tank === 'alkhalid_wedge' || hw.tank === 'ztz_wedge') {
      // ZTZ-99A / Al-Khalid arrowhead wedge ERA turret
      ctx.moveTo(-29, 2);
      ctx.lineTo(-24, -16);
      ctx.lineTo(10, -17);
      ctx.lineTo(34, -6);
      ctx.lineTo(22, 2);
    } else {
      // T-90M / Arjun cast-rounded dome with Kontakt-5 / Relikt ERA blocks
      ctx.moveTo(-28, 2);
      ctx.lineTo(-22, -17);
      ctx.lineTo(15, -17);
      ctx.lineTo(30, -4);
      ctx.lineTo(25, 2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.armorHighlight;
    ctx.beginPath();
    ctx.moveTo(-19, -15);
    ctx.lineTo(13, -15);
    ctx.lineTo(22, -7);
    ctx.lineTo(-16, -7);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(9, 13, 22, 0.34)';
    ctx.beginPath();
    ctx.moveTo(14, -15);
    ctx.lineTo(29, -4);
    ctx.lineTo(25, 1.5);
    ctx.lineTo(8, 1.5);
    ctx.closePath();
    ctx.fill();

    // T-14 Afghanit APS canisters / T-90M Shtora IR dazzlers
    if (hw.tank === 't14_armata') {
      ctx.fillStyle = '#1f2937';
      for (const ax of [-18, -8, 2, 12]) {
        ctx.fillRect(ax, -5, 6, 4);
      }
    } else if (hw.tank === 'arjun_t90' || hw.tank === 't90m_relikt') {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(19, -11, 4, 4);
    }

    if (u.reloadProgress > 0.05) {
      ctx.fillStyle = '#090d16';
      ctx.fillRect(-16, -24, 24, 4);
      ctx.fillStyle = isNeon ? pal.tracer : '#fbbf24';
      ctx.fillRect(-15, -23, 22 * (1 - u.reloadProgress), 2);
    }

    ctx.fillStyle = pal.primary;
    ctx.beginPath();
    ctx.roundRect(-12, -23, 16, 6, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.visor;
    ctx.fillRect(-2, -21.5, 4, 2.5);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(2, -26, 12, 3);
    drawCountryRoundel(ctx, hw, -8, -8, 4.5);

    ctx.restore();
    ctx.restore();
    ctx.restore();

    if (u.alive) {
      drawTurretFlag(ctx, pal, -u.facing * 18, -50, 0.52, time, u.facing === -1, u.faction);
    }
  }

  private drawBunker(ctx: CanvasRenderingContext2D, u: Unit, pal: FactionTheme, time = 0): void {
    ctx.save();
    ctx.scale(u.facing, 1);

    ctx.fillStyle = u.hitFlash > 0.2 ? '#ffffff' : '#475569';
    ctx.beginPath();
    ctx.moveTo(-42, 2);
    ctx.lineTo(-35, -35);
    ctx.lineTo(27, -35);
    ctx.lineTo(42, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-31, -32, 54, 7);

    ctx.fillStyle = '#090d16';
    ctx.fillRect(6, -24, 24, 9);

    ctx.fillStyle = pal.primary;
    ctx.fillRect(-26, -15, 22, 6);
    ctx.strokeRect(-26, -15, 22, 6);
    ctx.restore();

    ctx.save();
    ctx.translate(u.facing * 14, -20);
    ctx.rotate(u.aimAngle);
    ctx.translate(-u.recoil, 0);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(0, -3.5, 34, 7, 2);
    ctx.fill();
    ctx.stroke();
    if (u.muzzleFlashTimer > 0) {
      this.drawMuzzleCone(ctx, 35, 0, 22, '#fb7185');
    }
    ctx.restore();

    if (u.alive) {
      drawMountedFlag(ctx, pal, -u.facing * 20, -35, 26, time, {
        mount: 'pole',
        staffHeight: 42,
        flip: u.facing === -1,
        wind: 1.05,
        side: u.faction,
      });
    }
  }

  private drawAATurret(ctx: CanvasRenderingContext2D, u: Unit, pal: FactionTheme): void {
    ctx.fillStyle = u.hitFlash > 0.2 ? '#ffffff' : '#334155';
    ctx.beginPath();
    ctx.moveTo(-30, 2);
    ctx.lineTo(-20, -24);
    ctx.lineTo(20, -24);
    ctx.lineTo(30, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.primary;
    ctx.fillRect(-14, -14, 28, 6);
    ctx.strokeRect(-14, -14, 28, 6);

    ctx.save();
    ctx.translate(0, -28);
    ctx.rotate(u.aimAngle);
    ctx.translate(-u.recoil, 0);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(6, -8, 42, 5);
    ctx.strokeRect(6, -8, 42, 5);
    ctx.fillRect(6, 2, 42, 5);
    ctx.strokeRect(6, 2, 42, 5);

    if (u.muzzleFlashTimer > 0) {
      this.drawMuzzleCone(ctx, 49, -5.5, 20, '#38bdf8');
      this.drawMuzzleCone(ctx, 49, 4.5, 20, '#38bdf8');
    }

    ctx.fillStyle = u.hitFlash > 0.2 ? '#ffffff' : pal.armor;
    ctx.beginPath();
    ctx.roundRect(-14, -13, 24, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /** Layered Radar SAM Dome with country-accurate interceptor launcher (Akash / Patriot / S-400 / HQ-9) */
  private drawSamDome(ctx: CanvasRenderingContext2D, u: Unit, pal: FactionTheme, preset: StylePreset = 'BORDERLANDS_INK'): void {
    const hw = resolveCountryHardware(pal);
    const samRig = preset !== 'BLOOD_DRAGON_NEON' && preset !== 'FLIR_RECON' ? getSamLauncherImages() : null;
    if (samRig) {
      const chassisW = 114;
      const chassisH = chassisW * (349 / 960);
      const chassisX = -chassisW * 0.5;
      const chassisY = -chassisH + 1;
      const ringX = chassisX + 0.275 * chassisW;
      const ringY = chassisY + 0.43 * chassisH;
      const podW = 70;
      const podH = podW * (359 / 959);

      ctx.save();
      ctx.scale(u.facing, 1);
      ctx.drawImage(samRig.chassis, chassisX, chassisY, chassisW, chassisH);

      ctx.save();
      ctx.translate(ringX, ringY);
      ctx.rotate(-0.56);
      ctx.drawImage(samRig.pod, -0.34 * podW, -0.88 * podH, podW, podH);
      ctx.restore();

      if (u.hitFlash > 0.2) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.55;
        ctx.drawImage(samRig.chassis, chassisX, chassisY, chassisW, chassisH);
        ctx.restore();
      }
      drawCountryRoundel(ctx, hw, chassisX + chassisW * 0.62, chassisY + chassisH * 0.52, 4.0);
      ctx.restore();
      return;
    }

    // Concrete base bunker
    ctx.fillStyle = u.hitFlash > 0.2 ? '#ffffff' : '#1e293b';
    ctx.beginPath();
    ctx.moveTo(-42, 2);
    ctx.lineTo(-34, -18);
    ctx.lineTo(34, -18);
    ctx.lineTo(42, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Layered Geodesic Radar Dome
    ctx.fillStyle = u.hitFlash > 0.2 ? '#ffffff' : '#334155';
    ctx.beginPath();
    ctx.arc(-10, -18, 22, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Geodesic rib arcs & glowing rim
    ctx.strokeStyle = pal.primary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-10, -18, 15, Math.PI, 0);
    ctx.stroke();

    // Country-specific SAM Launcher Pod on right shoulder
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.save();
    ctx.translate(16, -24);
    const isVerticalTel = hw.sam === 's400_quad_tel' || hw.sam === 'hq9_quad_canister';
    const elevation = isVerticalTel
      ? -Math.PI * 0.48
      : u.facing === 1
        ? -0.68
        : -Math.PI + 0.68;
    ctx.rotate(elevation);
    if (hw.sam === 'akash_tri_rail') {
      // Akash triple-rail exposed missiles
      ctx.fillStyle = '#475569';
      ctx.fillRect(-4, -8, 22, 16);
      ctx.strokeRect(-4, -8, 22, 16);
      ctx.fillStyle = '#f8fafc';
      for (const my of [-7, 0, 7]) {
        ctx.fillRect(0, my - 2, 32, 4);
        ctx.fillStyle = '#ff9933';
        ctx.fillRect(26, my - 2, 6, 4);
        ctx.fillStyle = '#f8fafc';
      }
    } else {
      ctx.fillStyle = pal.armor;
      ctx.beginPath();
      ctx.roundRect(-6, -12, isVerticalTel ? 42 : 34, isVerticalTel ? 24 : 22, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pal.armorHighlight;
      ctx.fillRect(0, -8, isVerticalTel ? 32 : 24, 5);
      ctx.fillRect(0, 1, isVerticalTel ? 32 : 24, 5);
    }
    ctx.restore();
    drawCountryRoundel(ctx, hw, -10, -26, 4.5);
  }

  /** Underground Nuclear Silo with animated sliding blast hatches & rising warhead */
  private drawNuclearSilo(
    ctx: CanvasRenderingContext2D,
    u: Unit,
    pal: FactionTheme,
    time: number
  ): void {
    const hatchOffset = u.hatchOpen * 26;

    // Concrete Apron
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(-54, 2);
    ctx.lineTo(-46, -16);
    ctx.lineTo(46, -16);
    ctx.lineTo(54, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Open Pit Cavity
    ctx.fillStyle = '#05070c';
    ctx.fillRect(-26, -16, 52, 14);

    // Rising ICBM Nosecone inside hatch when hatchOpen > 0.15
    if (u.hatchOpen > 0.12) {
      ctx.save();
      const rise = u.hatchOpen * 22;
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(-9, -12);
      ctx.lineTo(-9, -18 - rise);
      ctx.lineTo(0, -30 - rise);
      ctx.lineTo(9, -18 - rise);
      ctx.lineTo(9, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(-5, -22 - rise);
      ctx.lineTo(0, -30 - rise);
      ctx.lineTo(5, -22 - rise);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Left & Right Sliding Blast Doors
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.roundRect(-28 - hatchOffset, -22, 28, 8, 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(0 + hatchOffset, -22, 28, 8, 2);
    ctx.fill();
    ctx.stroke();

    // Hazard Stripes & Blinking Silo Beacon
    const blink = Math.sin(time * 9 + u.id) > 0;
    ctx.fillStyle = u.hatchOpen > 0.1 ? (blink ? '#ef4444' : '#fbbf24') : pal.primary;
    ctx.beginPath();
    ctx.arc(-40, -19, 4, 0, Math.PI * 2);
    ctx.arc(40, -19, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  /** Side-view country-authentic warship (Vikrant ski-jump / Ford CVN / Type 055 DDG / Borei SSBN) */
  private drawWarship(
    ctx: CanvasRenderingContext2D,
    u: Unit,
    pal: FactionTheme,
    time = 0,
    drawLocalWaterBasin = false,
    preset: StylePreset = 'BORDERLANDS_INK',
  ): void {
    const hw = resolveCountryHardware(pal);
    const isNeon = preset === 'BLOOD_DRAGON_NEON';
    const isFlir = preset === 'FLIR_RECON';
    const destroyerRig = !u.isSubmarine && !isNeon && !isFlir ? getDestroyerRigImages() : null;
    if (destroyerRig) {
      const hullW = 176;
      const hullH = hullW * (155 / 1000);
      const hullX = -hullW * 0.48;
      const hullY = -hullH + 3;
      const bridgeW = hullW * 0.495;
      const bridgeH = bridgeW * (545 / 1000);
      const bridgeX = hullX + 0.165 * hullW;
      const bridgeY = hullY + 0.25 * hullH - bridgeH;
      const turretW = hullW * 0.275;
      const turretH = turretW * (333 / 1000);
      const turretX = hullX + 0.645 * hullW;
      const turretY = hullY + 0.42 * hullH - turretH;

      ctx.save();
      ctx.scale(u.facing, 1);

      if (drawLocalWaterBasin) {
        ctx.fillStyle = 'rgba(12, 74, 110, 0.72)';
        ctx.beginPath();
        ctx.ellipse(0, 4, 112, 12, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(186, 230, 253, 0.45)';
      ctx.fillRect(-82, -2, 164, 5);

      ctx.drawImage(destroyerRig.hull, hullX, hullY, hullW, hullH);
      ctx.drawImage(destroyerRig.bridge, bridgeX, bridgeY, bridgeW, bridgeH);
      ctx.drawImage(destroyerRig.turret, turretX, turretY, turretW, turretH);

      if (u.hitFlash > 0.2) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.55;
        ctx.drawImage(destroyerRig.hull, hullX, hullY, hullW, hullH);
        ctx.drawImage(destroyerRig.bridge, bridgeX, bridgeY, bridgeW, bridgeH);
        ctx.restore();
      }

      drawCountryRoundel(ctx, hw, hullX + 0.12 * hullW, hullY + 0.65 * hullH, 4.5);
      ctx.restore();

      if (u.alive) {
        const mastLocalX = bridgeX + 0.652 * bridgeW;
        const mastLocalY = bridgeY + 0.08 * bridgeH;
        drawMastFlag(ctx, pal, u.facing * mastLocalX, mastLocalY, 0.5, time, u.facing === -1, u.faction);
      }
      return;
    }

    ctx.save();
    ctx.scale(u.facing, 1);

    if (drawLocalWaterBasin) {
      ctx.fillStyle = 'rgba(12, 74, 110, 0.72)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 110, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Waterline foam strip
    ctx.fillStyle = 'rgba(186, 230, 253, 0.45)';
    ctx.fillRect(-74, -2, 148, 5);

    if (u.isSubmarine) {
      const isBorei = hw.sub === 'borei_humpback';
      // Sleek submarine hull + conning tower + Borei SLBM humpback when Russia/China
      ctx.fillStyle = u.hitFlash > 0.2 ? '#ffffff' : '#1e293b';
      ctx.beginPath();
      ctx.moveTo(-76, 1);
      if (isBorei) {
        ctx.quadraticCurveTo(-70, -14, -46, -16);
        ctx.lineTo(-10, -18);
        ctx.lineTo(48, -13);
      } else {
        ctx.quadraticCurveTo(-72, -13, -44, -13);
        ctx.lineTo(48, -13);
      }
      ctx.quadraticCurveTo(78, -10, 78, 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Conning sail + glowing periscope & hatch
      ctx.fillStyle = pal.armor;
      ctx.beginPath();
      ctx.roundRect(-14, -34, 30, 22, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pal.primary;
      ctx.fillRect(-8, -28, 18, 4);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(2, -46, 3, 12);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(2, -46, 7, 3);
      ctx.restore();

      if (u.alive) {
        drawMastFlag(ctx, pal, -u.facing * 4, -34, 0.48, time, u.facing === -1, u.faction);
      }
      return;
    }

    const isSkiCarrier = hw.ship === 'vikrant_ski_carrier';
    const isFlatCarrier = hw.ship === 'ford_flat_carrier';

    // Hull (Ski-jump INS Vikrant bow, Ford flat deck, or Type 055 / Frigate)
    ctx.fillStyle = u.hitFlash > 0.2 ? '#ffffff' : pal.armor;
    ctx.beginPath();
    ctx.moveTo(-68, 0);
    ctx.lineTo(-64, -18);
    if (isSkiCarrier) {
      ctx.lineTo(40, -18);
      ctx.quadraticCurveTo(64, -22, 76, -30);
    } else if (isFlatCarrier) {
      ctx.lineTo(74, -20);
    } else {
      ctx.lineTo(50, -18);
      ctx.lineTo(74, -22);
    }
    ctx.lineTo(62, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Superstructure & radar mast
    const islandX = isSkiCarrier || isFlatCarrier ? -42 : -36;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(islandX, -18);
    ctx.lineTo(islandX + 8, -36);
    ctx.lineTo(islandX + 44, -36);
    ctx.lineTo(islandX + 52, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.primary;
    ctx.fillRect(islandX + 16, -32, 22, 5);
    ctx.fillStyle = '#475569';
    ctx.fillRect(islandX + 22, -52, 6, 16);
    ctx.strokeRect(islandX + 22, -52, 6, 16);

    if (!isSkiCarrier && !isFlatCarrier) {
      // Forward deck turret
      ctx.fillStyle = pal.armorHighlight;
      ctx.beginPath();
      ctx.roundRect(30, -26, 16, 8, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(46, -24, 16, 3.5);
      ctx.strokeRect(46, -24, 16, 3.5);
    }

    drawCountryRoundel(ctx, hw, -4, -9, 5);
    ctx.restore();

    if (u.alive) {
      drawMastFlag(ctx, pal, -u.facing * 7, -52, 0.5, time, u.facing === -1, u.faction);
    }
  }

  /** Coastal Anti-Ship / SAM TELAR Battery OR Multi-Tube MLRS Rocket Launcher */
  private drawCoastalBattery(ctx: CanvasRenderingContext2D, u: Unit, pal: FactionTheme, preset: StylePreset = 'BORDERLANDS_INK'): void {
    const isNeon = preset === 'BLOOD_DRAGON_NEON';
    const isFlir = preset === 'FLIR_RECON';
    if (!isNeon && !isFlir) {
      if (u.isMlrs) {
        const mlrsRig = getMlrsLauncherImages();
        if (mlrsRig) {
          const chW = 122;
          const chH = chW * (374 / 900);
          const chX = -chW * 0.5;
          const chY = -chH + 1;
          const ringX = chX + 0.292 * chW;
          const ringY = chY + 0.445 * chH;
          const podW = 76;
          const podH = podW * (365 / 900);

          ctx.save();
          ctx.scale(u.facing, 1);
          ctx.drawImage(mlrsRig.chassis, chX, chY, chW, chH);
          ctx.save();
          ctx.translate(ringX, ringY);
          ctx.rotate(-0.6);
          ctx.drawImage(mlrsRig.pod, -0.34 * podW, -0.9 * podH, podW, podH);
          ctx.restore();
          if (u.hitFlash > 0.2) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.55;
            ctx.drawImage(mlrsRig.chassis, chX, chY, chW, chH);
            ctx.restore();
          }
          ctx.restore();
          return;
        }
      } else {
        const samRig = getSamLauncherImages();
        if (samRig) {
          const chW = 114;
          const chH = chW * (349 / 960);
          const chX = -chW * 0.5;
          const chY = -chH + 1;
          const ringX = chX + 0.275 * chW;
          const ringY = chY + 0.43 * chH;
          const podW = 70;
          const podH = podW * (359 / 959);

          ctx.save();
          ctx.scale(u.facing, 1);
          ctx.drawImage(samRig.chassis, chX, chY, chW, chH);
          ctx.save();
          ctx.translate(ringX, ringY);
          ctx.rotate(-0.54);
          ctx.drawImage(samRig.pod, -0.34 * podW, -0.88 * podH, podW, podH);
          ctx.restore();
          if (u.hitFlash > 0.2) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.55;
            ctx.drawImage(samRig.chassis, chX, chY, chW, chH);
            ctx.restore();
          }
          ctx.restore();
          return;
        }
      }
    }

    ctx.save();
    ctx.scale(u.facing, 1);

    // Wheels
    for (const wx of [-28, -10, 10, 28]) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(wx, -7, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Chassis & armored cab
    ctx.fillStyle = u.hitFlash > 0.2 ? '#ffffff' : pal.armor;
    ctx.beginPath();
    ctx.roundRect(-38, -24, 76, 16, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.visor;
    ctx.fillRect(24, -22, 10, 6);

    // Elevated Missile Canisters / Multi-Tube MLRS Pod
    ctx.save();
    ctx.translate(-12, -24);
    ctx.rotate(u.isMlrs ? -0.62 : -0.55);
    if (u.isMlrs) {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(-20, -22, 50, 21, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pal.primary;
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 4; col++) {
          ctx.fillRect(-14 + col * 10, -18 + row * 6, 7, 3.5);
        }
      }
    } else {
      ctx.fillStyle = '#3f6212';
      ctx.beginPath();
      ctx.roundRect(-18, -14, 46, 13, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pal.primary;
      ctx.fillRect(-10, -10, 18, 5);
    }
    ctx.restore();

    ctx.restore();
  }

  private drawDrone(
    ctx: CanvasRenderingContext2D,
    u: Unit,
    pal: FactionTheme,
    engine: BattleEngine
  ): void {
    if (u.diveLocked && u.targetId !== null) {
      const tgt = engine.units.find((t) => t.id === u.targetId && t.alive);
      if (tgt) {
        ctx.save();
        ctx.globalAlpha = 0.6;
        ctx.strokeStyle = pal.highlight;
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(tgt.x - u.x, tgt.y - 16 - u.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.save();
    const tilt = u.diveLocked ? u.aimAngle : u.facing * 0.22;
    ctx.rotate(tilt);

    ctx.fillStyle = '#3f6212';
    ctx.beginPath();
    ctx.roundRect(-9, 3, 18, 8, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = u.hitFlash > 0.2 ? '#ffffff' : '#1e293b';
    ctx.beginPath();
    ctx.roundRect(-18, -5, 36, 9, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.primary;
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();

    const blurW = 14 + Math.sin(u.rotorPhase) * 4;
    ctx.fillStyle = 'rgba(226, 232, 240, 0.65)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    for (const rx of [-16, 16]) {
      ctx.beginPath();
      ctx.ellipse(rx, -8, blurW, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawChopper(ctx: CanvasRenderingContext2D, u: Unit, pal: FactionTheme): void {
    ctx.save();
    const nosePitch = Math.max(-0.22, Math.min(0.22, u.vx * 0.002 + 0.08 * u.facing));
    ctx.rotate(nosePitch);
    ctx.scale(u.facing, 1);

    ctx.fillStyle = pal.armor;
    ctx.beginPath();
    ctx.moveTo(-18, -4);
    ctx.lineTo(-68, -10);
    ctx.lineTo(-74, -24);
    ctx.lineTo(-64, -24);
    ctx.lineTo(-56, -12);
    ctx.lineTo(-18, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(203, 213, 225, 0.7)';
    ctx.beginPath();
    ctx.ellipse(-69, -18, 4, 13, u.rotorPhase * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-14, 14);
    ctx.lineTo(-18, 22);
    ctx.moveTo(16, 14);
    ctx.lineTo(20, 22);
    ctx.moveTo(-26, 22);
    ctx.lineTo(30, 22);
    ctx.stroke();

    ctx.fillStyle = u.hitFlash > 0.2 ? '#ffffff' : pal.armor;
    ctx.beginPath();
    ctx.moveTo(-26, 12);
    ctx.lineTo(-22, -14);
    ctx.lineTo(18, -14);
    ctx.lineTo(42, 4);
    ctx.lineTo(34, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.visor;
    ctx.beginPath();
    ctx.moveTo(8, -12);
    ctx.lineTo(20, -12);
    ctx.lineTo(36, 2);
    ctx.lineTo(12, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.primary;
    ctx.beginPath();
    ctx.roundRect(-12, 2, 22, 10, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(28, 11, 16, 4);
    ctx.strokeRect(28, 11, 16, 4);
    if (u.muzzleFlashTimer > 0) {
      this.drawMuzzleCone(ctx, 45, 13, 20, pal.tracer);
    }

    const bladeSpan = 62 + Math.sin(u.rotorPhase) * 14;
    ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, -22, bladeSpan, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-3, -22, 6, 9);
    ctx.strokeRect(-3, -22, 6, 9);

    ctx.restore();
  }

  private drawFighterJet(ctx: CanvasRenderingContext2D, u: Unit, pal: FactionTheme, preset: StylePreset = 'BORDERLANDS_INK'): void {
    const hw = resolveCountryHardware(pal);
    const isNeon = preset === 'BLOOD_DRAGON_NEON';
    const isFlir = preset === 'FLIR_RECON';
    const ink = this.getStyleInk(preset);
    ctx.save();
    const climbTilt =
      u.customTilt !== undefined
        ? u.customTilt
        : Math.max(-0.28, Math.min(0.28, u.vy * 0.0022));
    ctx.rotate(climbTilt);
    ctx.scale(u.facing, 1);

    const bankSquash = Math.max(0.56, Math.cos(u.bankAngle ?? 0));
    const pulse = u.afterburnerPulse ?? 0;
    const flicker = 0.85 + 0.25 * Math.sin(pulse);

    if (!isNeon && !isFlir) {
      const fighterFamily = resolveLiveFighterFamily(pal);
      const airframeImg = getFighterAirframeImage(fighterFamily);
      if (airframeImg) {
        const airW = fighterFamily === 'su30' ? 124 : 116;
        const airH = airW * (fighterFamily === 'su30' ? 240 / 900 : 221 / 900);
        // Wingtip vapor trails
        for (const tipY of [-12, 12]) {
          const trailLen = 72 + Math.sin(pulse * 0.6 + tipY) * 12;
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.36)';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(-36, tipY);
          ctx.lineTo(-36 - trailLen, tipY + Math.sin(pulse * 0.4) * 2.2);
          ctx.stroke();
        }
        // Afterburner plumes
        const exhaustX = fighterFamily === 'su30' ? -50 : -45;
        const nozzles = fighterFamily === 'su30' ? [6.2, 8.6] : [5.2];
        for (const nozzleY of nozzles) {
          const plumeLen = 40 * flicker;
          ctx.fillStyle = 'rgba(251, 146, 60, 0.88)';
          ctx.beginPath();
          ctx.moveTo(exhaustX, nozzleY - 3.2);
          ctx.lineTo(exhaustX - plumeLen, nozzleY);
          ctx.lineTo(exhaustX, nozzleY + 3.2);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = 'rgba(56, 189, 248, 0.9)';
          ctx.beginPath();
          ctx.moveTo(exhaustX, nozzleY - 1.8);
          ctx.lineTo(exhaustX - plumeLen * 0.62, nozzleY);
          ctx.lineTo(exhaustX, nozzleY + 1.8);
          ctx.closePath();
          ctx.fill();
        }

        ctx.drawImage(airframeImg, -airW * 0.5, -airH * 0.5, airW, airH);
        if (u.hitFlash > 0.2) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.55;
          ctx.drawImage(airframeImg, -airW * 0.5, -airH * 0.5, airW, airH);
          ctx.restore();
        }
        drawCountryRoundel(ctx, hw, -10, 0, 4.0);
        if (u.carriedOrdnance === 'lgb_paveway') {
          this.drawAttachedPavewayLgb(ctx, ink);
        }
        if (u.muzzleFlashTimer > 0) {
          this.drawMuzzleCone(ctx, 28, 6, 20, '#fef08a');
        }
        ctx.restore();
        return;
      }
    }

    // 1. Wingtip Vapor Trails (Neon plasma ribbons in BLOOD_DRAGON_NEON)
    ctx.save();
    ctx.scale(1, bankSquash);
    for (const tipY of [-32, 32]) {
      const trailLen = (isNeon ? 105 : 84) + Math.sin(pulse * 0.6 + tipY) * 14;
      const vGrad = ctx.createLinearGradient(-44, tipY, -44 - trailLen, tipY);
      vGrad.addColorStop(0, isNeon ? pal.tracer : 'rgba(226, 232, 240, 0.45)');
      vGrad.addColorStop(0.55, isNeon ? 'rgba(0, 245, 255, 0.25)' : 'rgba(226, 232, 240, 0.16)');
      vGrad.addColorStop(1, 'rgba(226, 232, 240, 0)');
      ctx.strokeStyle = vGrad;
      ctx.lineWidth = isNeon ? 2.8 : 2.2;
      ctx.beginPath();
      ctx.moveTo(-42, tipY);
      ctx.lineTo(-42 - trailLen, tipY + Math.sin(pulse * 0.4) * 2.5);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Dual Afterburner Plumes
    for (const nozzleY of [-4.2, 4.2]) {
      const plumeLen = (isNeon || isFlir ? 54 : 44) * flicker;
      ctx.fillStyle = isNeon ? pal.primary : isFlir ? '#ffb020' : 'rgba(251, 146, 60, 0.88)';
      ctx.beginPath();
      ctx.moveTo(-44, nozzleY - 3.6);
      ctx.lineTo(-44 - plumeLen, nozzleY);
      ctx.lineTo(-44, nozzleY + 3.6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = isNeon ? '#ffffff' : isFlir ? '#ffffff' : 'rgba(56, 189, 248, 0.92)';
      ctx.beginPath();
      ctx.moveTo(-44, nozzleY - 2.1);
      ctx.lineTo(-44 - plumeLen * 0.68, nozzleY);
      ctx.lineTo(-44, nozzleY + 2.1);
      ctx.closePath();
      ctx.fill();

      for (let d = 0; d < 3; d++) {
        const dx = -50 - d * (10.5 * flicker);
        const dw = 4.5 - d * 0.9;
        const dh = 2.2 - d * 0.4;
        ctx.fillStyle = d === 0 ? '#ffffff' : isNeon ? pal.tracer : '#fef08a';
        ctx.beginPath();
        ctx.moveTo(dx + dw, nozzleY);
        ctx.lineTo(dx, nozzleY - dh);
        ctx.lineTo(dx - dw, nozzleY);
        ctx.lineTo(dx, nozzleY + dh);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 3. Country-Accurate Swept Wings + Optional Fore-Canards (Tejas/Rafale, J-20, Su-35/Su-57, F-35)
    ctx.save();
    ctx.scale(1, bankSquash);
    ctx.fillStyle = pal.armorShadow;
    ctx.strokeStyle = isNeon ? pal.primary : ink;
    ctx.lineWidth = 2.6;
    const isCanard = hw.fighter === 'delta_canard' || hw.fighter === 'canard_stealth';
    ctx.beginPath();
    if (isNeon) {
      ctx.moveTo(-36, -5);
      ctx.lineTo(-46, -38);
      ctx.lineTo(-14, -34);
      ctx.lineTo(22, -6);
    } else if (isCanard) {
      // Wide compound delta wing
      ctx.moveTo(-36, -4);
      ctx.lineTo(-40, -35);
      ctx.lineTo(-18, -32);
      ctx.lineTo(14, -5);
    } else {
      ctx.moveTo(-22, -4);
      ctx.lineTo(-44, -33);
      ctx.lineTo(-28, -33);
      ctx.lineTo(14, -5);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.armor;
    ctx.beginPath();
    if (isNeon) {
      ctx.moveTo(-34, 5);
      ctx.lineTo(-44, 38);
      ctx.lineTo(-10, 34);
      ctx.lineTo(22, 6);
    } else if (isCanard) {
      ctx.moveTo(-34, 4);
      ctx.lineTo(-38, 35);
      ctx.lineTo(-16, 32);
      ctx.lineTo(14, 5);
    } else {
      ctx.moveTo(-20, 4);
      ctx.lineTo(-42, 32);
      ctx.lineTo(-26, 32);
      ctx.lineTo(14, 5);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Forward close-coupled canards for Tejas/Rafale (India/NATO) and J-20 (China)
    if (isCanard && !isNeon) {
      ctx.fillStyle = pal.armorHighlight;
      for (const cy of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(14, cy * 5);
        ctx.lineTo(8, cy * 16);
        ctx.lineTo(19, cy * 14);
        ctx.lineTo(24, cy * 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    if (isNeon) {
      ctx.strokeStyle = pal.tracer;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-44, 38);
      ctx.lineTo(20, 7);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#334155';
      ctx.fillRect(-10, 10, 4, 5);
      ctx.fillRect(2, 8, 4, 4);
      ctx.fillStyle = '#f8fafc';
      ctx.lineWidth = 1.8;
      ctx.fillRect(-16, 13.5, 28, 3.6);
      ctx.strokeRect(-16, 13.5, 28, 3.6);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-15, 11.5, 5, 7.5);
      ctx.fillStyle = pal.tracer;
      ctx.fillRect(7, 13.5, 5, 3.6);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-35, 30.5, 16, 2.8);
      ctx.strokeRect(-35, 30.5, 16, 2.8);
    }
    ctx.restore();

    // 4. Country Fuselage
    ctx.strokeStyle = isNeon ? pal.primary : ink;
    ctx.lineWidth = 2.8;
    ctx.fillStyle = u.hitFlash > 0.2 ? '#ffffff' : pal.armor;
    ctx.beginPath();
    ctx.moveTo(-45, -6);
    ctx.lineTo(-34, -9.5);
    ctx.lineTo(6, -9);
    ctx.lineTo(24, -6.5);
    ctx.lineTo(56, 1.5);
    ctx.lineTo(24, 7);
    ctx.lineTo(-10, 8);
    ctx.lineTo(-36, 7.5);
    ctx.lineTo(-45, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-47, -6.5, 5, 4.5);
    ctx.fillRect(-47, 2, 5, 4.5);

    ctx.fillStyle = pal.armorHighlight;
    ctx.fillRect(-26, -7, 46, 2.8);
    ctx.fillStyle = pal.primary;
    ctx.fillRect(-26, 0, 24, 3.8);
    ctx.strokeRect(-26, 0, 24, 3.8);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-28, 7.5, 16, 3.5);
    ctx.strokeRect(-28, 7.5, 16, 3.5);
    ctx.fillStyle = isNeon ? pal.tracer : '#f59e0b';
    ctx.fillRect(-26, 8.2, 3, 2);
    ctx.fillRect(-21, 8.2, 3, 2);
    ctx.fillRect(-16, 8.2, 3, 2);

    // 5. Twin Canted Tail Stabilizer Fins
    ctx.fillStyle = pal.armorShadow;
    ctx.beginPath();
    ctx.moveTo(-38, -8);
    ctx.lineTo(-50, -27);
    ctx.lineTo(-36, -27);
    ctx.lineTo(-22, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // National roundel on fuselage & tail fin
    drawCountryRoundel(ctx, hw, -14, -1, 4.2);

    // 6. Stealth Cockpit Canopy (Cyber Neon Visor in Blood Dragon)
    const canopyGrad = ctx.createLinearGradient(8, -16, 32, -4);
    if (isNeon) {
      canopyGrad.addColorStop(0, pal.armorShadow);
      canopyGrad.addColorStop(0.5, pal.tracer);
      canopyGrad.addColorStop(1, '#ffffff');
    } else {
      canopyGrad.addColorStop(0, '#92400e');
      canopyGrad.addColorStop(0.45, '#f59e0b');
      canopyGrad.addColorStop(0.8, '#fde047');
      canopyGrad.addColorStop(1, '#b45309');
    }
    ctx.fillStyle = canopyGrad;
    ctx.beginPath();
    ctx.moveTo(6, -7.5);
    ctx.quadraticCurveTo(20, -19.5, 36, -4.5);
    ctx.lineTo(10, -4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(13, -11.5);
    ctx.lineTo(24, -10.5);
    ctx.stroke();

    if (u.carriedOrdnance === 'lgb_paveway') {
      this.drawAttachedPavewayLgb(ctx, ink);
    }

    if (u.muzzleFlashTimer > 0) {
      this.drawMuzzleCone(ctx, 34, 7, 22, isNeon ? pal.tracer : '#fef08a');
    }

    ctx.restore();
  }

  private drawAttachedPavewayLgb(ctx: CanvasRenderingContext2D, ink: string): void {
    ctx.save();
    // Pylon strut anchoring centerline LGB to fuselage belly
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.fillRect(-5, 7, 14, 9);
    ctx.strokeRect(-5, 7, 14, 9);

    ctx.translate(2, 17.5);
    // Olive-drab Paveway II bomb body
    ctx.fillStyle = '#4d5d3b';
    ctx.beginPath();
    ctx.roundRect(-14, -3.5, 24, 7, 2);
    ctx.fill();
    ctx.stroke();
    // Rear cruciform stabilizing fins
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.moveTo(-14, -3.5);
    ctx.lineTo(-19, -6.5);
    ctx.lineTo(-11, -3.5);
    ctx.moveTo(-14, 3.5);
    ctx.lineTo(-19, 6.5);
    ctx.lineTo(-11, 3.5);
    ctx.stroke();
    // Yellow warhead band + laser seeker nose + cyan seeker dome
    ctx.fillStyle = '#facc15';
    ctx.fillRect(3, -3.2, 3, 6.4);
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(10, -2.8);
    ctx.lineTo(16, 0);
    ctx.lineTo(10, 2.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(15, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawMuzzleCone(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    len: number,
    color: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -len * 0.22);
    ctx.lineTo(len * 0.45, -len * 0.42);
    ctx.lineTo(len * 0.35, -len * 0.14);
    ctx.lineTo(len, 0);
    ctx.lineTo(len * 0.35, len * 0.14);
    ctx.lineTo(len * 0.45, len * 0.42);
    ctx.lineTo(0, len * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -len * 0.12);
    ctx.lineTo(len * 0.55, 0);
    ctx.lineTo(0, len * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawCalloutBubble(
    ctx: CanvasRenderingContext2D,
    b: CalloutBubble,
    engine: BattleEngine
  ): void {
    const t = b.life / b.maxLife;
    const alpha = t < 0.15 ? t / 0.15 : t > 0.75 ? Math.max(0, 1 - (t - 0.75) / 0.25) : 1;
    if (alpha <= 0.02) return;

    const theme = engine.factionThemes[b.faction];
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(b.x, b.y);
    ctx.font = 'bold 15px "Barlow Condensed", sans-serif';
    const textW = ctx.measureText(b.text).width;
    const boxW = textW + 20;
    const boxH = 26;

    ctx.fillStyle = theme.armorShadow;
    ctx.strokeStyle = theme.highlight;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-boxW * 0.5, -boxH, boxW, boxH, 6);
    ctx.fill();
    ctx.stroke();

    // Pointer triangle
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(0, 8);
    ctx.lineTo(6, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.text, 0, -boxH * 0.5 + 1);
    ctx.restore();
  }

  private drawCasings(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    for (const c of engine.casings) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.angle);
      ctx.fillRect(-c.size * 0.6, -1.6, c.size * 1.2, 3.2);
      ctx.strokeRect(-c.size * 0.6, -1.6, c.size * 1.2, 3.2);
      ctx.restore();
    }
  }

  private drawDroppedMags(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    for (const m of engine.droppedMags) {
      const alpha = Math.max(0, 1 - Math.max(0, m.life - 0.9) / 0.6);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(m.x, m.y);
      ctx.rotate(m.angle);
      ctx.fillStyle = m.color || '#334155';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-3, -7, 6, 14, 1.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-1.5, -5, 3, 2);
      ctx.restore();
    }
  }

  private drawDecoyFlares(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    for (const f of engine.decoyFlares) {
      const t = f.life / f.maxLife;
      const alpha = Math.max(0, 1 - t);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(f.x, f.y);
      const r = 16 * (1 - t * 0.35);
      const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, r);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.4, '#fef08a');
      grad.addColorStop(0.75, '#f97316');
      grad.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private isProjectileSuppressed(p: Projectile, engine: BattleEngine): boolean {
    if (p.kind !== 'bullet' && p.kind !== 'tracer_red' && p.kind !== 'tracer_cyan') {
      return false;
    }
    return (
      engine.suppressStrayTracers ||
      (engine.isCloseUpCamera() && engine.cameraMode !== 'SOLDIER_RUN_RELOAD')
    );
  }

  private drawProjectile(
    ctx: CanvasRenderingContext2D,
    p: Projectile,
    engine: BattleEngine
  ): void {
    if (this.isProjectileSuppressed(p, engine)) return;
    const angle = Math.atan2(p.vy, p.vx);
    const preset = engine.stylePreset;
    const isNeon = preset === 'BLOOD_DRAGON_NEON';
    const isFlir = preset === 'FLIR_RECON';
    const theme = this.getEffectiveFactionTheme(engine.factionThemes[p.faction], p.faction, preset);

    if (p.kind === 'bullet' || p.kind === 'tracer_red' || p.kind === 'tracer_cyan') {
      const color = isNeon
        ? theme.tracer
        : isFlir
          ? '#ffffff'
          : p.kind === 'tracer_cyan' || p.kind === 'tracer_red'
            ? theme.tracer
            : '#fef08a';
      const len = isNeon ? 42 : p.kind === 'bullet' ? 22 : 34;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(angle);

      if (isNeon) {
        // Glowing cyan/magenta laser bolt with additive halo & white plasma core
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.48;
        ctx.lineWidth = 8.5;
        ctx.beginPath();
        ctx.moveTo(-len, 0);
        ctx.lineTo(4, 0);
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.strokeStyle = color;
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(-len, 0);
        ctx.lineTo(4, 0);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-len * 0.72, 0);
        ctx.lineTo(5, 0);
        ctx.stroke();
      } else {
        // Tapered thermal tracer wake + crisp ink rim & white-hot nose
        const wakeGrad = ctx.createLinearGradient(-len, 0, 0, 0);
        wakeGrad.addColorStop(0, 'rgba(255, 180, 60, 0)');
        wakeGrad.addColorStop(0.55, color);
        wakeGrad.addColorStop(1, '#ffffff');

        ctx.strokeStyle = this.getStyleInk(preset);
        ctx.lineWidth = p.kind === 'bullet' ? 4.8 : 6.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-len * 0.85, 0);
        ctx.lineTo(1, 0);
        ctx.stroke();

        ctx.strokeStyle = wakeGrad;
        ctx.lineWidth = p.kind === 'bullet' ? 2.4 : 3.4;
        ctx.beginPath();
        ctx.moveTo(-len, 0);
        ctx.lineTo(1, 0);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(1, 0, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    // Angled ground shadow underneath missiles, artillery & tank shells
    const gy = engine.getGroundY(p.x);
    const alt = gy - p.y;
    if (alt >= 0 && alt < 520) {
      const shAlpha = Math.max(0.1, 0.38 * (1 - alt / 520));
      ctx.save();
      ctx.fillStyle = `rgba(9, 13, 22, ${shAlpha})`;
      ctx.beginPath();
      ctx.ellipse(p.x + 12 + alt * 0.08, gy + 5, p.isNuclear ? 28 : 16, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);
    ctx.strokeStyle = isNeon ? theme.primary : this.getStyleInk(preset);
    ctx.lineWidth = 2.8;

    if (p.kind === 'ballistic_nuke') {
      const plumeLen = 64 + Math.sin(engine.scenarioElapsed * 42 + p.id) * 8;
      const plumeGrad = ctx.createLinearGradient(-18, 0, -18 - plumeLen, 0);
      plumeGrad.addColorStop(0, '#ffffff');
      plumeGrad.addColorStop(0.28, isNeon ? theme.tracer : '#fb923c');
      plumeGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = plumeGrad;
      ctx.beginPath();
      ctx.moveTo(-18, -8);
      ctx.lineTo(-18 - plumeLen, 0);
      ctx.lineTo(-18, 8);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = isNeon ? '#1a063b' : '#f8fafc';
      ctx.beginPath();
      ctx.roundRect(-20, -6, 36, 12, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isNeon ? '#ff2a85' : '#ef4444';
      ctx.beginPath();
      ctx.moveTo(16, -6);
      ctx.lineTo(30, 0);
      ctx.lineTo(16, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'rocket' || p.kind === 'sam_interceptor' || p.kind === 'aa_missile') {
      const plumeLen = 30 + Math.sin(engine.scenarioElapsed * 55 + p.id) * 6;
      const flameCol = isNeon ? theme.tracer : p.kind === 'sam_interceptor' ? theme.tracer : '#fb923c';
      const plumeGrad = ctx.createLinearGradient(-12, 0, -12 - plumeLen, 0);
      plumeGrad.addColorStop(0, '#fff7ed');
      plumeGrad.addColorStop(0.35, flameCol);
      plumeGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');

      const samMissileImg = !isNeon && !isFlir && (p.kind === 'sam_interceptor' || p.kind === 'aa_missile')
        ? getSamMissileImage()
        : null;
      if (samMissileImg) {
        ctx.fillStyle = plumeGrad;
        ctx.beginPath();
        ctx.moveTo(-14, -3.5);
        ctx.lineTo(-14 - plumeLen, 0);
        ctx.lineTo(-14, 3.5);
        ctx.closePath();
        ctx.fill();

        const mW = 38;
        const mH = mW * (176 / 960);
        ctx.drawImage(samMissileImg, -mW * 0.5, -mH * 0.5, mW, mH);
      } else {
        ctx.fillStyle = plumeGrad;
        ctx.beginPath();
        ctx.moveTo(-8, -3.8);
        ctx.lineTo(-8 - plumeLen, 0);
        ctx.lineTo(-8, 3.8);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = isNeon ? '#0f172a' : p.kind === 'sam_interceptor' ? theme.highlight : '#f8fafc';
        ctx.beginPath();
        ctx.roundRect(-8, -3.5, 22, 7, 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (p.kind === 'flak_burst') {
      ctx.fillStyle = isNeon ? theme.tracer : '#f97316';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'shell') {
      if (isNeon) {
        // Plasma Railgun Spear + Energy Ring Trail
        ctx.strokeStyle = theme.tracer;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-36, 0);
        ctx.lineTo(18, 0);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(22, 0);
        ctx.stroke();
        ctx.strokeStyle = theme.primary;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(-10, 0, 3, 7.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // Supersonic APFSDS Mach vapor cone & gradient hot tracer wake
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.34)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-2, -13);
        ctx.lineTo(21, 0);
        ctx.lineTo(-2, 13);
        ctx.stroke();

        const tailGrad = ctx.createLinearGradient(-44, 0, -4, 0);
        tailGrad.addColorStop(0, 'rgba(251, 146, 60, 0)');
        tailGrad.addColorStop(1, isFlir ? '#ffb020' : '#fb923c');
        ctx.strokeStyle = tailGrad;
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(-44, 0);
        ctx.lineTo(-6, 0);
        ctx.stroke();

        ctx.strokeStyle = this.getStyleInk(preset);
        ctx.lineWidth = 2.6;
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.moveTo(-12, -5);
        ctx.lineTo(-3, -2);
        ctx.lineTo(-3, 2);
        ctx.lineTo(-12, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.moveTo(-8, -2.5);
        ctx.lineTo(12, -2.2);
        ctx.lineTo(20, 0);
        ctx.lineTo(12, 2.2);
        ctx.lineTo(-8, 2.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-4, -0.9, 16, 1.8);
      }
    } else if (p.kind === 'lgb_bomb') {
      // Laser-guided Paveway II bomb nose-pitched strictly along atan2(vy, vx)
      ctx.fillStyle = '#4d5d3b';
      ctx.beginPath();
      ctx.roundRect(-16, -4.5, 26, 9, 2.5);
      ctx.fill();
      ctx.stroke();

      // Cruciform tail fins + forward control canards
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.moveTo(-15, -4.5);
      ctx.lineTo(-22, -9.5);
      ctx.lineTo(-10, -4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-15, 4.5);
      ctx.lineTo(-22, 9.5);
      ctx.lineTo(-10, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Yellow explosive collar band
      ctx.fillStyle = '#facc15';
      ctx.fillRect(3, -4, 3.8, 8);

      // Paveway nose cone + emerald/cyan laser seeker glint
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(10, -3.5);
      ctx.lineTo(20, 0);
      ctx.lineTo(10, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.arc(18.5, 0, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = isNeon ? theme.tracer : p.kind === 'mortar' ? '#f59e0b' : '#fef08a';
      ctx.beginPath();
      ctx.ellipse(0, 0, 9.5, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawShockwaves(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    for (const s of engine.shockwaves) {
      const t = s.life / s.maxLife;
      const alpha = Math.max(0, 1 - t);
      ctx.save();
      // Subtle outer refraction pressure wave
      ctx.globalAlpha = alpha * 0.32;
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = Math.max(1.2, s.lineWidth * 1.9 * (1 - t * 0.65));
      ctx.beginPath();
      if (s.elliptical) {
        ctx.ellipse(s.x, s.y, s.radius * 1.07, s.radius * 1.07 * 0.34, 0, 0, Math.PI * 2);
      } else {
        ctx.arc(s.x, s.y, s.radius * 1.07, 0, Math.PI * 2);
      }
      ctx.stroke();

      // Crisp inner blast front
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.lineWidth * (1 - t * 0.65);
      ctx.beginPath();
      if (s.elliptical) {
        ctx.ellipse(s.x, s.y, s.radius, s.radius * 0.34, 0, 0, Math.PI * 2);
      } else {
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    for (const p of engine.particles) {
      this.drawSingleParticle(ctx, p);
    }
  }

  private drawSingleParticle(
    ctx: CanvasRenderingContext2D,
    p: BattleEngine['particles'][number]
  ): void {
    const t = p.life / p.maxLife;

    if (p.kind === 'muzzle_cone') {
      const alpha = Math.max(0, 1 - t * t);
      const sz = p.size + (p.endSize - p.size) * t;
      if (alpha <= 0.02) return;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);

      // Main forward propellant flash spear
      const coneLen = sz * 2.15;
      const coneHalfW = sz * 0.52;
      const coneGrad = ctx.createLinearGradient(0, 0, coneLen, 0);
      coneGrad.addColorStop(0, '#ffffff');
      coneGrad.addColorStop(0.35, p.color);
      coneGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(0, -coneHalfW * 0.45);
      ctx.lineTo(coneLen, 0);
      ctx.lineTo(0, coneHalfW * 0.45);
      ctx.closePath();
      ctx.fill();

      // Side muzzle brake baffle vents (top/bottom directional lobes)
      const baffleLen = sz * 0.95;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(sz * 0.12, 0);
        ctx.lineTo(sz * 0.42, side * baffleLen);
        ctx.lineTo(-sz * 0.08, side * baffleLen * 0.72);
        ctx.closePath();
        ctx.fill();
      }

      // Bright bore core
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sz * 0.2, 0, sz * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (p.kind === 'fire_core') {
      const holdAlpha = t < 0.72 ? 1 : Math.max(0, 1 - (t - 0.72) / 0.28);
      const sz = p.size + (p.endSize - p.size) * t;
      if (holdAlpha <= 0.02) return;

      ctx.save();
      ctx.globalAlpha = holdAlpha;
      ctx.translate(p.x, p.y);
      const grad = ctx.createRadialGradient(0, 0, sz * 0.12, 0, 0, sz * 1.35);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.38, '#fff7ed');
      grad.addColorStop(0.7, '#ff7b00');
      grad.addColorStop(1, 'rgba(255, 90, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, sz * 1.35, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, sz * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    const alpha =
      p.kind === 'smoke'
        ? Math.max(0, 0.3 * (1 - t))
        : p.kind === 'water_splash'
          ? Math.max(0, 0.65 * (1 - t))
          : p.kind === 'fire'
            ? t < 0.45
              ? 1
              : Math.max(0, 1 - (t - 0.45) / 0.55)
            : Math.max(0, 1 - t);
    const sz = p.size + (p.endSize - p.size) * t;
    if (alpha <= 0.02 || sz <= 0.4) return;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);

    if (p.kind === 'spark') {
      // Sharp velocity-aligned orange/gold spark streak instead of soft circles
      const ang = Math.atan2(p.vy, p.vx);
      const streakLen = Math.max(6, Math.min(26, Math.hypot(p.vx, p.vy) * 0.055));
      ctx.rotate(ang);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.5, sz * 0.65);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-streakLen, 0);
      ctx.lineTo(0, 0);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, sz * 0.25);
      ctx.beginPath();
      ctx.moveTo(-streakLen * 0.45, 0);
      ctx.lineTo(0, 0);
      ctx.stroke();
      ctx.restore();
      return;
    }

    ctx.rotate(p.rotation);

    if (p.kind === 'debris') {
      ctx.fillStyle = p.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      const variant = Math.abs(Math.round(p.size * 10 + p.endSize)) % 3;
      ctx.beginPath();
      if (variant === 0) {
        ctx.moveTo(-sz * 0.72, -sz * 0.18);
        ctx.lineTo(sz * 0.28, -sz * 0.42);
        ctx.lineTo(sz * 0.78, sz * 0.1);
        ctx.lineTo(-sz * 0.22, sz * 0.36);
      } else if (variant === 1) {
        ctx.moveTo(-sz * 0.64, sz * 0.28);
        ctx.lineTo(0, -sz * 0.54);
        ctx.lineTo(sz * 0.7, -sz * 0.12);
        ctx.lineTo(sz * 0.2, sz * 0.45);
      } else {
        ctx.moveTo(-sz * 0.68, 0);
        ctx.lineTo(-sz * 0.14, -sz * 0.38);
        ctx.lineTo(sz * 0.75, sz * 0.06);
        ctx.lineTo(-sz * 0.1, sz * 0.3);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, sz, 0, Math.PI * 2);
      ctx.fill();
      if (p.outline) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawWeather(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    const w = engine.scenario.weather;
    const color = engine.scenario.palette.ambientParticleColor;
    ctx.save();
    for (const p of engine.weather) {
      ctx.globalAlpha = p.alpha;
      if (w === 'rain' || w === 'dust' || w === 'sea_spray') {
        ctx.strokeStyle = color;
        ctx.lineWidth = p.size;
        const mag = Math.hypot(p.vx, p.vy) || 1;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - (p.vx / mag) * p.length, p.y - (p.vy / mag) * p.length);
        ctx.stroke();
      } else {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private renderHeroCutaway(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    const hero = engine.heroCutscene;
    const cam = engine.camera;

    ctx.save();
    ctx.translate(CANVAS_W * 0.5 + cam.shakeX, CANVAS_H * 0.45 + cam.shakeY);
    ctx.rotate(cam.shakeAngle);
    ctx.translate(-CANVAS_W * 0.5, -CANVAS_H * 0.45);

    if (hero.kind === 'CHOPPER_MAYDAY') {
      this.drawChopperMaydayCutaway(ctx, engine);
    } else if (hero.kind === 'SHIP_SINKING') {
      this.drawShipSinkingCutaway(ctx, engine);
    } else if (hero.kind === 'SATELLITE_ORBIT_LOCK') {
      this.drawSatelliteOrbitLockCutaway(ctx, engine);
    } else if (hero.kind === 'TANK_INTERIOR_CREW') {
      this.drawTankInteriorCrewCutaway(ctx, engine);
    } else if (hero.kind === 'MEDIC_CPR_EVAC') {
      this.drawMedicCprEvacCutaway(ctx, engine);
    } else if (hero.kind === 'SOLDIER_ADVANCE_RELOAD') {
      this.drawSoldierAdvanceReloadCutaway(ctx, engine);
    }

    ctx.restore();
  }

  /** Helper: Crisp comic radio/crew callout bubble for cutaways */
  private drawCutawayCallout(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string,
    borderColor: string,
    jitter = 0
  ): void {
    ctx.save();
    const jx = jitter ? (Math.random() - 0.5) * jitter : 0;
    const jy = jitter ? (Math.random() - 0.5) * jitter * 0.6 : 0;
    ctx.font = 'bold 25px "Barlow Condensed", sans-serif';
    const w = ctx.measureText(text).width + 36;
    const h = 48;

    ctx.fillStyle = '#090d16';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(x - w * 0.5 + jx, y - h * 0.5 + jy, w, h, 10);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x - 10 + jx, y + h * 0.5 - 1 + jy);
    ctx.lineTo(x + jx, y + h * 0.5 + 14 + jy);
    ctx.lineTo(x + 12 + jx, y + h * 0.5 - 1 + jy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + jx, y + 1 + jy);
    ctx.restore();
  }

  /** Hero Cutaway 1 (5.0s): CHOPPER_MAYDAY — 3D-shaded attack helicopter cockpit interior */
  private drawChopperMaydayCutaway(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    const hero = engine.heroCutscene;
    const s = engine.scenario;
    const t = hero.timer;
    const progress = Math.min(1, t / hero.duration);
    const cautionPulse = 0.5 + 0.5 * Math.sin(t * 14);

    // 1. Violently Tilting & Spinning Night Horizon + AA Tracers Outside Armored Windshield
    const rollAngle =
      Math.sin(t * 5.2) * 0.42 +
      (progress > 0.35 ? (progress - 0.35) * 2.25 : progress * 0.35);
    const horizonOffsetY = 550 + progress * 240;

    ctx.save();
    ctx.fillStyle = '#070b12';
    ctx.fillRect(-40, -40, CANVAS_W + 80, CANVAS_H + 80);

    ctx.beginPath();
    ctx.rect(55, 160, CANVAS_W - 110, 740);
    ctx.clip();

    ctx.save();
    ctx.translate(CANVAS_W * 0.5, 520);
    ctx.rotate(rollAngle);

    const skyGrad = ctx.createLinearGradient(0, -900, 0, 220);
    skyGrad.addColorStop(0, '#040812');
    skyGrad.addColorStop(0.55, s.palette.skyMid);
    skyGrad.addColorStop(1, s.palette.horizonGlow);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(-1200, -1100, 2400, 1400);

    const groundTop = horizonOffsetY - 520;
    ctx.fillStyle = s.palette.midRidge;
    ctx.beginPath();
    ctx.moveTo(-1200, groundTop + 80);
    for (let gx = -1200; gx <= 1200; gx += 140) {
      const peak = Math.sin(gx * 0.008 + 1.4) * 58 + Math.cos(gx * 0.02) * 26;
      ctx.lineTo(gx, groundTop - peak);
    }
    ctx.lineTo(1200, 1200);
    ctx.lineTo(-1200, 1200);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = s.palette.groundTop;
    ctx.fillRect(-1200, groundTop + 30, 2400, 1200);

    // Incoming AA tracer streaks whipping past outside canopy
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      const tx = -420 + ((i * 210 + t * 340) % 920);
      const ty = groundTop - ((t * 580 + i * 170) % 520);
      ctx.beginPath();
      ctx.moveTo(tx, ty + 65);
      ctx.lineTo(tx + 28, ty);
      ctx.stroke();
    }

    // Overhead spinning rotor blade shadow sweeping rhythmically across glass
    const rotorSwing = Math.sin(t * 28) * 1.4;
    ctx.fillStyle = 'rgba(4, 7, 13, 0.32)';
    ctx.fillRect(-1100, -420 + rotorSwing * 140, 2200, 44);

    // Trailing black engine smoke whipping past canopy glass
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
    for (let i = 0; i < 7; i++) {
      const sx = -420 + ((i * 190 + t * 650) % 980);
      const sy = -280 + i * 58;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 95, 22, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();

    // 2. 3D-Shaded Armored Canopy Roof, Pillars & Rim-Lit Bulkheads
    const roofGrad = ctx.createLinearGradient(0, 0, 0, 210);
    roofGrad.addColorStop(0, '#05080f');
    roofGrad.addColorStop(0.75, '#131d2f');
    roofGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = roofGrad;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.fillRect(0, 0, CANVAS_W, 205);
    ctx.strokeRect(0, 0, CANVAS_W, 205);

    ctx.fillStyle = '#0e1624';
    ctx.fillRect(0, 205, 78, 820);
    ctx.strokeRect(0, 205, 78, 820);
    ctx.fillRect(CANVAS_W - 78, 205, 78, 820);
    ctx.strokeRect(CANVAS_W - 78, 205, 78, 820);

    // Armored Windshield Spiderweb Shrapnel Cracks (appearing after impact t >= 1.2s)
    if (t >= 1.2) {
      ctx.save();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.lineWidth = 2.2;
      const cx = 735;
      const cy = 365;
      for (const [dx, dy] of [
        [-95, -62],
        [-125, 18],
        [-58, 96],
        [45, 88],
        [92, -24],
        [34, -95],
      ]) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + dx * 0.5, cy + dy * 0.45 + 6);
        ctx.lineTo(cx + dx, cy + dy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Angled 3D center windshield armor strut + overhead grab bar
    const strutGrad = ctx.createLinearGradient(490, 0, 550, 0);
    strutGrad.addColorStop(0, '#0f172a');
    strutGrad.addColorStop(0.4, '#334155');
    strutGrad.addColorStop(1, '#090d16');
    ctx.fillStyle = strutGrad;
    ctx.beginPath();
    ctx.moveTo(498, 195);
    ctx.lineTo(548, 195);
    ctx.lineTo(535, 845);
    ctx.lineTo(485, 845);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Side-door vertical grab handle & monkey-harness tether anchor
    ctx.fillStyle = '#334155';
    ctx.fillRect(CANVAS_W - 118, 220, 18, 560);
    ctx.strokeRect(CANVAS_W - 118, 220, 18, 560);

    // 3. Console-Localized Pulsing Red MASTER CAUTION Overhead Annunciator
    const cautionOn = cautionPulse > 0.38;
    ctx.fillStyle = '#141c2b';
    ctx.beginPath();
    ctx.roundRect(245, 152, 590, 74, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = cautionOn ? '#ff2a2a' : '#450a0a';
    ctx.beginPath();
    ctx.roundRect(268, 164, 544, 50, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = cautionOn ? '#ffffff' : '#fca5a5';
    ctx.font = 'bold 29px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('▲ MASTER CAUTION // ROTOR FAIL ▲', CANVAS_W * 0.5, 190);

    // 4. Articulated Pilot (Left) & M134 Minigun Door Gunner (Right)
    const crewTrim = engine.factionThemes[hero.faction].highlight;
    const crewArmor = engine.factionThemes[hero.faction].armor;
    const stickTilt = Math.sin(t * 9) * 26;
    const stickGripX = 540 + stickTilt;
    const stickGripY = 1045;

    // --- PILOT (Contoured survival vest, HGU flight helmet, articulated arm fighting cyclic stick) ---
    ctx.save();
    const pilotX = 285;
    const pilotY = 720;
    const pilotShake = Math.sin(t * 7.5) * 0.06;
    ctx.translate(pilotX, pilotY);
    ctx.rotate(pilotShake);

    const suitGrad = ctx.createLinearGradient(-70, -60, 75, 220);
    suitGrad.addColorStop(0, crewTrim);
    suitGrad.addColorStop(0.28, crewArmor);
    suitGrad.addColorStop(1, '#05080f');
    ctx.fillStyle = suitGrad;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-78, 210);
    ctx.lineTo(-68, -22);
    ctx.quadraticCurveTo(0, -76, 68, -22);
    ctx.lineTo(78, 210);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Survival flight vest + 4-point harness straps + chest buckle
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-52, 4, 104, 145, 12);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-32, -32);
    ctx.lineTo(-14, 130);
    ctx.moveTo(32, -32);
    ctx.lineTo(14, 130);
    ctx.stroke();

    this.drawCombatHelmetHead(ctx, 4, -72, 1.38, 1, '#1e293b', cautionOn ? '#ff6b4a' : crewTrim, 'fast');

    // Pilot's left hand reaching up to overhead collective/breaker panel
    this.drawArticulatedArm(ctx, -56, 8, -96, -86, -42, -185, 24, 19, 15, suitGrad, crewTrim);
    ctx.restore();

    // --- SIDE-DOOR GUNNER (Right, tactical harness + pintle-mounted M134 rotary minigun) ---
    ctx.save();
    const gunnerX = 825;
    const gunnerY = 705;
    const gunnerSway = -Math.sin(t * 6.8) * 0.07;
    ctx.translate(gunnerX, gunnerY);
    ctx.rotate(gunnerSway);

    // Safety monkey-harness tether clipped to bulkhead
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-45, 70);
    ctx.quadraticCurveTo(-110, 120, -145, 65);
    ctx.stroke();

    const gunSuit = ctx.createLinearGradient(-65, -40, 65, 220);
    gunSuit.addColorStop(0, crewTrim);
    gunSuit.addColorStop(0.28, '#1e293b');
    gunSuit.addColorStop(1, '#05080f');
    ctx.fillStyle = gunSuit;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-68, 225);
    ctx.lineTo(-56, -24);
    ctx.quadraticCurveTo(0, -70, 56, -24);
    ctx.lineTo(68, 225);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    this.drawCombatHelmetHead(ctx, -6, -68, 1.28, 1, '#1e293b', crewTrim, 'fast');

    // Gunner left arm gripping cabin grab bar; right arm holding M134 spade grips
    this.drawArticulatedArm(ctx, 45, -2, 108, -75, 138, -148, 22, 18, 14, gunSuit, crewTrim);
    this.drawArticulatedArm(ctx, -38, 8, -10, 82, 42, 32, 22, 18, 14, gunSuit, crewTrim);

    // Pintle-Mounted M134 Rotary Minigun + Ammo Chute on Side Door
    ctx.save();
    ctx.translate(58, 22);
    ctx.rotate(-0.18);
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(-24, -18, 72, 36, 6);
    ctx.fill();
    ctx.stroke();
    // 6-barrel cluster
    ctx.fillStyle = '#334155';
    ctx.fillRect(46, -13, 98, 26);
    ctx.strokeRect(46, -13, 98, 26);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    for (const by of [-6, 0, 6]) {
      ctx.beginPath();
      ctx.moveTo(46, by);
      ctx.lineTo(144, by);
      ctx.stroke();
    }
    // Flexible ammo feed chute + brass belt links
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(4, 18);
    ctx.quadraticCurveTo(-12, 85, -38, 145);
    ctx.stroke();
    ctx.restore();
    ctx.restore();

    // 5. Angled 3D-Shaded Cockpit Instrument Dash + Sweeping Green Radar + Cyclic Stick
    const dashGrad = ctx.createLinearGradient(0, 825, 0, 1400);
    dashGrad.addColorStop(0, '#273549');
    dashGrad.addColorStop(0.15, '#131c2b');
    dashGrad.addColorStop(1, '#070b12');
    ctx.fillStyle = dashGrad;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 865);
    ctx.lineTo(190, 825);
    ctx.lineTo(CANVAS_W - 190, 825);
    ctx.lineTo(CANVAS_W, 865);
    ctx.lineTo(CANVAS_W, CANVAS_H);
    ctx.lineTo(0, CANVAS_H);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bevel rim highlight along top glare shield
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(12, 864);
    ctx.lineTo(192, 828);
    ctx.lineTo(CANVAS_W - 192, 828);
    ctx.lineTo(CANVAS_W - 12, 864);
    ctx.stroke();

    const drawGauge = (gx: number, gy: number, r: number, drawInner: () => void) => {
      ctx.save();
      ctx.translate(gx, gy);
      ctx.fillStyle = '#050911';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.clip();
      drawInner();
      ctx.restore();
    };

    // Left: Glowing Green Sweeping Radar Scope
    drawGauge(275, 995, 94, () => {
      ctx.fillStyle = '#031209';
      ctx.fillRect(-100, -100, 200, 200);
      ctx.strokeStyle = 'rgba(34, 197, 94, 0.35)';
      ctx.lineWidth = 1.5;
      for (const rr of [30, 60, 88]) {
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
      const sweep = t * 4.5;
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(sweep) * 90, Math.sin(sweep) * 90);
      ctx.stroke();
      ctx.fillStyle = '#ff2a2a';
      ctx.beginPath();
      ctx.arc(38, -28, 5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Center: MFD Warning Panel + Pulsing Red MASTER CAUTION Lamp
    ctx.fillStyle = '#070b12';
    ctx.strokeStyle = cautionOn ? '#ff2a2a' : '#7f1d1d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(415, 895, 250, 195, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = cautionOn ? '#ff2a2a' : '#7f1d1d';
    ctx.fillRect(442, 910, 196, 26);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('MASTER CAUTION', 540, 924);

    ctx.fillStyle = cautionOn ? '#ff2a2a' : '#f87171';
    ctx.font = 'bold 21px "JetBrains Mono", monospace';
    ctx.fillText('TAIL ROTOR: LOST', 540, 965);
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(`RPM: ${Math.max(12, Math.round(98 - progress * 82))}%`, 540, 1008);
    ctx.fillStyle = '#f87171';
    ctx.fillText(`ALT: ${Math.max(0, Math.round(360 * (1 - progress)))} M`, 540, 1052);

    // Right: Spinning Artificial Horizon Attitude Indicator
    drawGauge(805, 995, 94, () => {
      ctx.rotate(-rollAngle);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(-120, -120, 240, 120);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-120, 0, 240, 120);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-110, 0);
      ctx.lineTo(110, 0);
      ctx.stroke();
    });

    // Foreground Cyclic Control Stick + Pilot's Right Articulated Arm Physically Gripping It!
    ctx.save();
    ctx.translate(540, 1340);
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(0, 60);
    ctx.lineTo(stickTilt, -185);
    ctx.stroke();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(0, 60);
    ctx.lineTo(stickTilt, -185);
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(stickTilt - 24, -228, 48, 62, 12);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Pilot's right arm reaching over glare shield down to cyclic stick grip
    this.drawArticulatedArm(
      ctx,
      pilotX + 52,
      pilotY + 12,
      pilotX + 135,
      910,
      stickGripX,
      stickGripY + 95,
      25,
      20,
      16,
      crewArmor,
      crewTrim
    );

    // 6. Cockpit Electrical Sparks
    for (const sp of hero.sparks) {
      const a = Math.max(0, 1 - sp.life / sp.maxLife);
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // 7. Crisp Comic Radio Bubbles (timed cleanly across 5.0s)
    if (t >= 0.25) {
      this.drawCutawayCallout(ctx, 290, 465, 'MAYDAY! MAYDAY!', '#fbbf24');
    }
    if (t >= 1.65) {
      this.drawCutawayCallout(ctx, 760, 415, 'LOST TAIL ROTOR!', '#ff2a2a');
    }
    if (t >= 3.35) {
      this.drawCutawayCallout(ctx, 540, 635, 'BRACE! BR—[STATIC]', '#ef4444', 9);
    }

    // Subtle localized red edge vignette (<= 0.14 alpha, zero strobing)
    const vig = ctx.createRadialGradient(CANVAS_W * 0.5, 580, 280, CANVAS_W * 0.5, 580, 960);
    vig.addColorStop(0, 'rgba(255, 42, 42, 0)');
    vig.addColorStop(1, `rgba(255, 42, 42, ${0.06 + cautionPulse * 0.08})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.fillStyle = 'rgba(9, 13, 22, 0.8)';
    ctx.strokeStyle = '#ff2a2a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(38, 225, 320, 36, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fca5a5';
    ctx.font = 'bold 17px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('CAM // HELO COCKPIT · MAYDAY', 54, 243);
  }

  /** Hero Cutaway 2 (5.0s): SHIP_SINKING — Stealth warship bridge/hull cross-section with interior machinery & articulated crew listing 35° */
  private drawShipSinkingCutaway(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    const hero = engine.heroCutscene;
    const t = hero.timer;
    const progress = Math.min(1, t / hero.duration);
    const klaxonPulse = 0.5 + 0.5 * Math.sin(t * 12);
    const crewTrim = engine.factionThemes[hero.faction].highlight;

    const listRad = 0.61 * Math.pow(progress, 0.85);
    const listDeg = Math.round((listRad * 180) / Math.PI);
    const sinkDrop = progress * 185;
    const waterlineY = 1045;

    // 1. Stormy Naval Night Sky + Searchlight Shafts
    const sky = ctx.createLinearGradient(0, 0, 0, waterlineY + 140);
    sky.addColorStop(0, '#04070e');
    sky.addColorStop(0.65, '#0b1628');
    sky.addColorStop(1, '#162c46');
    ctx.fillStyle = sky;
    ctx.fillRect(-40, -40, CANVAS_W + 80, CANVAS_H + 80);

    // Subtle rain streaks
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 24; i++) {
      const rx = ((i * 113 + t * 210) % (CANVAS_W + 160)) - 80;
      const ry = ((i * 197 + t * 920) % 1050) - 40;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 14, ry + 42);
      ctx.stroke();
    }

    // 2. 3D-Shaded Stealth Destroyer Hull & Bridge Cross-Section Tilting 35°
    ctx.save();
    ctx.translate(540, waterlineY - 45 + sinkDrop);
    ctx.rotate(listRad);

    // Armored Hull Body
    const hullGrad = ctx.createLinearGradient(0, -80, 0, 195);
    hullGrad.addColorStop(0, '#3b4a62');
    hullGrad.addColorStop(0.38, '#1e293b');
    hullGrad.addColorStop(1, '#080e18');
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.5;
    ctx.fillStyle = hullGrad;
    ctx.beginPath();
    ctx.moveTo(-475, -62);
    ctx.lineTo(435, -62);
    ctx.lineTo(525, -24);
    ctx.lineTo(395, 195);
    ctx.lineTo(-425, 195);
    ctx.lineTo(-475, 100);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Waterline red anti-fouling stripe along hull bottom
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.moveTo(-448, 138);
    ctx.lineTo(426, 138);
    ctx.lineTo(395, 192);
    ctx.lineTo(-425, 192);
    ctx.closePath();
    ctx.fill();

    // Foredeck VLS Missile Cells + Phalanx CIWS Dome on bow
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(190, -76, 130, 14);
    ctx.strokeRect(190, -76, 130, 14);
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(108, -112, 42, 50, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(148, -96, 36, 7);

    // Deck Safety Lifeline Stanchions
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-465, -88);
    ctx.lineTo(395, -88);
    for (let sx = -465; sx <= 395; sx += 52) {
      ctx.moveTo(sx, -62);
      ctx.lineTo(sx, -90);
    }
    ctx.stroke();

    // Stealth Bridge Superstructure + SPY Radar Panel + Mast Lattice
    const bridgeGrad = ctx.createLinearGradient(-260, -295, 70, -62);
    bridgeGrad.addColorStop(0, '#475569');
    bridgeGrad.addColorStop(0.55, '#253348');
    bridgeGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = bridgeGrad;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-265, -62);
    ctx.lineTo(-225, -285);
    ctx.lineTo(-10, -285);
    ctx.lineTo(72, -62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // SPY Phased-Array Radar Octagon on superstructure wall
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(-86, -182, 64, 54, 8);
    ctx.fill();
    ctx.stroke();

    // Lattice Radar Mast + Spinning Search Radar Bar + Satcom Radome
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-165, -285);
    ctx.lineTo(-142, -410);
    ctx.lineTo(-104, -410);
    ctx.lineTo(-82, -285);
    ctx.moveTo(-152, -345);
    ctx.lineTo(-94, -345);
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(-123, -432, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bridge Interior Window + Silhouetted Bridge Officer + Red Klaxon Beacon
    ctx.fillStyle = '#070b12';
    ctx.fillRect(-204, -258, 164, 64);
    ctx.strokeRect(-204, -258, 164, 64);
    // Bridge officer leaning forward at helm
    ctx.fillStyle = '#03050a';
    ctx.strokeStyle = '#ff6b4a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-162, -230, 32, 36, 6);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-144, -240, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = klaxonPulse > 0.35 ? '#ff2a2a' : '#7f1d1d';
    ctx.beginPath();
    ctx.arc(-58, -242, 11, 0, Math.PI * 2);
    ctx.fill();

    // Cutaway Hull Compartments + Interior Machinery + Circular Portholes
    const compartments = [
      { x: -385, y: -36, w: 245, h: 196, floodStart: 0.25, label: 'ENG BAY', kind: 'eng' as const },
      { x: -130, y: -36, w: 255, h: 196, floodStart: 0.08, label: 'DECK 2', kind: 'deck' as const },
      { x: 135, y: -36, w: 250, h: 196, floodStart: 0.0, label: 'MAGAZINE', kind: 'mag' as const },
    ];

    for (const comp of compartments) {
      ctx.save();
      ctx.fillStyle = '#0a0f18';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 3.5;
      ctx.fillRect(comp.x, comp.y, comp.w, comp.h);
      ctx.strokeRect(comp.x, comp.y, comp.w, comp.h);
      ctx.beginPath();
      ctx.rect(comp.x + 2, comp.y + 2, comp.w - 4, comp.h - 4);
      ctx.clip();

      ctx.fillStyle = `rgba(255, 42, 42, ${0.08 + klaxonPulse * 0.16})`;
      ctx.fillRect(comp.x, comp.y, comp.w, comp.h);

      // Compartment Machinery / Pipes / Vertical Missile Cells
      if (comp.kind === 'eng') {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(comp.x + 24, comp.y + 92, 118, 88);
        ctx.strokeRect(comp.x + 24, comp.y + 92, 118, 88);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(comp.x + 12, comp.y + 42);
        ctx.lineTo(comp.x + 225, comp.y + 42);
        ctx.stroke();
      } else if (comp.kind === 'deck') {
        // Console racks + angled escape ladder
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(comp.x + 26, comp.y + 95, 72, 85);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(comp.x + 178, comp.y + 12);
        ctx.lineTo(comp.x + 158, comp.y + 188);
        ctx.moveTo(comp.x + 204, comp.y + 12);
        ctx.lineTo(comp.x + 184, comp.y + 188);
        ctx.stroke();
      } else {
        // Stacked vertical SAM/Tomahawk canister tubes
        for (let m = 0; m < 4; m++) {
          ctx.fillStyle = m === 1 ? '#334155' : '#1e293b';
          ctx.fillRect(comp.x + 32 + m * 46, comp.y + 38, 30, 144);
          ctx.strokeStyle = '#475569';
          ctx.strokeRect(comp.x + 32 + m * 46, comp.y + 38, 30, 144);
        }
      }

      // Emergency Klaxon Lamp
      ctx.fillStyle = klaxonPulse > 0.35 ? '#ff2a2a' : '#7f1d1d';
      ctx.beginPath();
      ctx.arc(comp.x + comp.w * 0.5, comp.y + 14, 8, 0, Math.PI * 2);
      ctx.fill();

      // Circular Portholes showing surging dark ocean water outside
      for (const pxOffset of [56, comp.w - 56]) {
        const px = comp.x + pxOffset;
        const py = comp.y + 74;
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, 22, 0, Math.PI * 2);
        ctx.fillStyle = '#082644';
        ctx.fill();
        ctx.clip();
        const portSeaY = py + 20 - progress * 48 + Math.sin(t * 8 + px) * 5;
        ctx.fillStyle = '#0ea5e9';
        ctx.globalAlpha = 0.45;
        ctx.fillRect(px - 26, portSeaY, 52, 60);
        ctx.restore();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(px, py, 22, 0, Math.PI * 2);
        ctx.stroke();
      }

      const floodRatio = Math.max(0, Math.min(0.95, (progress - comp.floodStart) * 1.2));
      if (floodRatio > 0.01) {
        const waterH = comp.h * floodRatio;
        const wy = comp.y + comp.h - waterH;
        ctx.fillStyle = 'rgba(10, 40, 72, 0.9)';
        ctx.beginPath();
        ctx.moveTo(comp.x, comp.y + comp.h);
        ctx.lineTo(comp.x, wy);
        for (let wx = comp.x; wx <= comp.x + comp.w; wx += 28) {
          ctx.lineTo(wx, wy + Math.sin(wx * 0.09 + t * 12) * 6);
        }
        ctx.lineTo(comp.x + comp.w, comp.y + comp.h);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let wx = comp.x; wx <= comp.x + comp.w; wx += 28) {
          const yPos = wy + Math.sin(wx * 0.09 + t * 12) * 6;
          if (wx === comp.x) ctx.moveTo(wx, yPos);
          else ctx.lineTo(wx, yPos);
        }
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(203, 213, 225, 0.75)';
      ctx.font = 'bold 15px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(comp.label, comp.x + 10, comp.y + 22);
      ctx.restore();
    }

    // Missile Breach Hole + Torn Steel Armor Petals + Blast Fireball
    const breachX = 115;
    const breachY = 34;
    ctx.fillStyle = '#04060b';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(breachX - 48, breachY - 36);
    ctx.lineTo(breachX + 12, breachY - 56);
    ctx.lineTo(breachX + 58, breachY - 12);
    ctx.lineTo(breachX + 42, breachY + 52);
    ctx.lineTo(breachX - 32, breachY + 42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const blastFade = Math.max(0.3, 1 - t / 1.8);
    const fireR = 64 + blastFade * 76 + Math.sin(t * 28) * 9;
    const fireGrad = ctx.createRadialGradient(breachX, breachY, 8, breachX, breachY, fireR);
    fireGrad.addColorStop(0, '#ffffff');
    fireGrad.addColorStop(0.32, '#fde047');
    fireGrad.addColorStop(0.68, '#f97316');
    fireGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = fireGrad;
    ctx.beginPath();
    ctx.arc(breachX, breachY, fireR, 0, Math.PI * 2);
    ctx.fill();

    // Articulated Naval Deck Crew in Lifejackets & Helmets Scrambling Up the Tilted Main Deck!
    const crewSpots = [
      { baseX: -145, speed: 32 },
      { baseX: -245, speed: 40 },
      { baseX: -335, speed: 30 },
      { baseX: -415, speed: 22 },
    ];
    for (let i = 0; i < crewSpots.length; i++) {
      const c = crewSpots[i];
      const runX = Math.max(-455, c.baseX - t * c.speed);
      const bob = Math.abs(Math.sin(t * 13 + i * 1.7)) * 4;
      const stride = Math.sin(t * 15 + i * 1.4) * 14;

      ctx.save();
      ctx.translate(runX, -62 - bob);
      // Leaning uphill against the 35-degree deck tilt
      ctx.rotate(-0.28);

      // Articulated legs + combat boots
      this.drawTaperedSegment(ctx, -4, -22, -6 - stride * 0.5, -11, 5, 4, '#090d16', '#38bdf8', 2.4);
      this.drawTaperedSegment(ctx, -6 - stride * 0.5, -11, -8 - stride, 0, 4, 3.2, '#090d16', '#38bdf8', 2.4);
      this.drawTaperedSegment(ctx, 4, -22, 6 + stride * 0.5, -11, 5, 4, '#090d16', crewTrim, 2.4);
      this.drawTaperedSegment(ctx, 6 + stride * 0.5, -11, 8 + stride, 0, 4, 3.2, '#090d16', crewTrim, 2.4);

      // Contoured Torso + High-Vis Orange/Yellow Naval Lifejacket Vest
      ctx.fillStyle = '#090d16';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-8, -21);
      ctx.lineTo(-10, -48);
      ctx.quadraticCurveTo(0, -54, 10, -48);
      ctx.lineTo(8, -21);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-7.5, -47, 15, 19);
      ctx.strokeRect(-7.5, -47, 15, 19);

      // Contoured helmet head
      this.drawCombatHelmetHead(ctx, 0, -56, 0.36, -1, '#334155', '#fbbf24', 'fast');

      // Articulated arm grabbing railing or pumping while sprinting
      this.drawArticulatedArm(
        ctx,
        -6,
        -42,
        -16 - stride * 0.3,
        -32,
        -22 - stride * 0.4,
        -24,
        4.2,
        3.5,
        2.8,
        '#0f172a',
        '#fbbf24'
      );
      ctx.restore();
    }

    ctx.restore();

    // 3. Foreground Animated Dark Ocean Swells & Whitewater Spray overlapping sinking hull
    ctx.save();
    ctx.fillStyle = 'rgba(7, 23, 44, 0.88)';
    ctx.beginPath();
    ctx.moveTo(-40, CANVAS_H + 40);
    ctx.lineTo(-40, waterlineY);
    for (let wx = -40; wx <= CANVAS_W + 40; wx += 42) {
      const wy = waterlineY + Math.sin(wx * 0.018 + t * 5.2) * 16 + Math.cos(wx * 0.035 - t * 3.8) * 8;
      ctx.lineTo(wx, wy);
    }
    ctx.lineTo(CANVAS_W + 40, CANVAS_H + 40);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    for (let wx = -40; wx <= CANVAS_W + 40; wx += 42) {
      const wy = waterlineY + Math.sin(wx * 0.018 + t * 5.2) * 16 + Math.cos(wx * 0.035 - t * 3.8) * 8;
      if (wx === -40) ctx.moveTo(wx, wy);
      else ctx.lineTo(wx, wy);
    }
    ctx.stroke();
    ctx.restore();

    // 4. Sparks
    for (const sp of hero.sparks) {
      const a = Math.max(0, 1 - sp.life / sp.maxLife);
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // 5. Crisp Comic Crew Callouts across 5.0s
    if (t >= 0.35) {
      this.drawCutawayCallout(ctx, 645, 575, 'HULL BREACH DECK 2!', '#ff2a2a');
    }
    if (t >= 2.25) {
      this.drawCutawayCallout(ctx, 295, 675, 'ABANDON SHIP!', '#fbbf24');
    }

    const vig = ctx.createRadialGradient(CANVAS_W * 0.5, 760, 280, CANVAS_W * 0.5, 760, 960);
    vig.addColorStop(0, 'rgba(255, 42, 42, 0)');
    vig.addColorStop(1, `rgba(255, 42, 42, ${0.06 + klaxonPulse * 0.08})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.fillStyle = 'rgba(9, 13, 22, 0.8)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(38, 225, 360, 36, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 17px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`NAVAL CAM // BREACH · LIST ${listDeg}°`, 54, 243);
  }

  /** Hero Cutaway 3 (5.0s): SATELLITE_ORBIT_LOCK — 3D-shaded orbital spy/kinetic satellite locking target city below */
  private drawSatelliteOrbitLockCutaway(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    const hero = engine.heroCutscene;
    const t = hero.timer;
    const progress = Math.min(1, t / hero.duration);
    const locked = t >= 3.35;

    // 1. Deep Orbital Space Backdrop + Starfield
    const spaceGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    spaceGrad.addColorStop(0, '#010308');
    spaceGrad.addColorStop(0.55, '#040b18');
    spaceGrad.addColorStop(1, '#091830');
    ctx.fillStyle = spaceGrad;
    ctx.fillRect(-40, -40, CANVAS_W + 80, CANVAS_H + 80);

    ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
    for (let i = 0; i < 64; i++) {
      const sx = ((i * 217 + 41) % (CANVAS_W - 40)) + 20;
      const sy = ((i * 193 + 29) % 860) + 30;
      ctx.fillRect(sx, sy, (i % 3) + 1.4, (i % 3) + 1.4);
    }

    // 2. Curved Glowing Night Earth Horizon + Target City Grid Below
    const earthCenterY = 2380;
    const earthR = 1480;
    const earthGlow = ctx.createRadialGradient(540, earthCenterY, earthR - 140, 540, earthCenterY, earthR + 95);
    earthGlow.addColorStop(0, '#050b16');
    earthGlow.addColorStop(0.84, '#0c1f3d');
    earthGlow.addColorStop(0.92, '#22d3ee');
    earthGlow.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = earthGlow;
    ctx.beginPath();
    ctx.arc(540, earthCenterY, earthR + 95, Math.PI * 1.15, Math.PI * 1.85);
    ctx.fill();

    // City light clusters & coastline grid on dark planet surface
    const targetCityX = 560;
    const targetCityY = 1045;
    ctx.save();
    ctx.fillStyle = 'rgba(251, 191, 36, 0.55)';
    for (let i = 0; i < 42; i++) {
      const ang = (i * 0.37) % (Math.PI * 2);
      const dist = ((i * 29) % 130) + 8;
      const lx = targetCityX + Math.cos(ang) * dist * 1.4;
      const ly = targetCityY + Math.sin(ang) * dist * 0.55;
      ctx.fillRect(lx, ly, 3.5, 3.5);
    }
    ctx.restore();

    // 3. Sweeping Red Laser Scan Grid -> Converging Lock Reticle
    const sweepOffset = Math.sin(t * 2.4) * (locked ? 0 : 210 * (1 - Math.min(1, t / 3.35)));
    const lockX = targetCityX + sweepOffset;
    const lockY = targetCityY;

    // Red orbital laser scan cone from satellite optics down to ground
    const satX = 480 + progress * 110;
    const satY = 470 - Math.sin(progress * Math.PI) * 35;

    ctx.save();
    const beamGrad = ctx.createLinearGradient(satX, satY + 62, lockX, lockY);
    beamGrad.addColorStop(0, 'rgba(255, 42, 42, 0.85)');
    beamGrad.addColorStop(1, locked ? 'rgba(255, 42, 42, 0.42)' : 'rgba(255, 42, 42, 0.14)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(satX - 10, satY + 64);
    ctx.lineTo(satX + 10, satY + 64);
    ctx.lineTo(lockX + (locked ? 24 : 95), lockY);
    ctx.lineTo(lockX - (locked ? 24 : 95), lockY);
    ctx.closePath();
    ctx.fill();

    // Ground laser targeting grid
    ctx.strokeStyle = locked ? '#ff2a2a' : 'rgba(255, 42, 42, 0.72)';
    ctx.lineWidth = locked ? 3.5 : 2;
    const gridR = locked ? 68 : 130;
    ctx.beginPath();
    ctx.ellipse(lockX, lockY, gridR, gridR * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(lockX, lockY, gridR * 0.55, gridR * 0.25, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(lockX - gridR * 1.25, lockY);
    ctx.lineTo(lockX + gridR * 1.25, lockY);
    ctx.moveTo(lockX, lockY - gridR * 0.65);
    ctx.lineTo(lockX, lockY + gridR * 0.65);
    ctx.stroke();
    ctx.restore();

    // 4. 3D-Shaded Orbital Spy / Kinetic Satellite with Rim-Lit Solar Wings
    ctx.save();
    ctx.translate(satX, satY);
    ctx.rotate(-0.18 + progress * 0.08);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;

    // Solar Wing Arrays (Left & Right) with orbital sun rim highlight
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.fillStyle = '#334155';
      ctx.fillRect(58, -8, 34, 16);
      ctx.strokeRect(58, -8, 34, 16);

      const panelGrad = ctx.createLinearGradient(92, -62, 340, 62);
      panelGrad.addColorStop(0, '#0c4a6e');
      panelGrad.addColorStop(0.5, '#072a47');
      panelGrad.addColorStop(1, '#020c1a');
      ctx.fillStyle = panelGrad;
      ctx.fillRect(92, -62, 246, 124);
      ctx.strokeRect(92, -62, 246, 124);

      // Orbital sun rim highlight along upper wing edge
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(94, -60, 242, 5);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 2;
      for (let gx = 132; gx < 330; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, -60);
        ctx.lineTo(gx, 60);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(92, 0);
      ctx.lineTo(338, 0);
      ctx.stroke();
      ctx.restore();
    }

    // Gold Multi-Layer Thermal Foil Bus (3D shaded)
    const busGrad = ctx.createLinearGradient(-56, -54, 56, 54);
    busGrad.addColorStop(0, '#fde047');
    busGrad.addColorStop(0.45, '#d97706');
    busGrad.addColorStop(1, '#451a03');
    ctx.fillStyle = busGrad;
    ctx.beginPath();
    ctx.roundRect(-56, -52, 112, 104, 10);
    ctx.fill();
    ctx.stroke();

    // Titanium Sensor Housing & Gimbal Lens
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.roundRect(-34, 34, 68, 34, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff2a2a';
    ctx.beginPath();
    ctx.arc(0, 64, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 5. Crisp Telemetry & Callouts
    if (t >= 0.3 && !locked) {
      this.drawCutawayCallout(ctx, 290, 670, 'SCANNING SECTOR...', '#38bdf8');
    }
    if (locked) {
      this.drawCutawayCallout(ctx, 540, 880, 'TARGET ACQUIRED // FIRE', '#ff2a2a');
    }

    ctx.fillStyle = 'rgba(9, 13, 22, 0.85)';
    ctx.strokeStyle = locked ? '#ff2a2a' : '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(38, 128, 395, 36, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = locked ? '#fca5a5' : '#e0f2fe';
    ctx.font = 'bold 17px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      locked ? 'SAT-RECON // TARGET LOCKED' : 'SAT-RECON // ORBITAL SWEEP 420KM',
      54,
      146
    );
  }

  /** Tapered anatomical limb/bone segment with ink outline and cel highlight */
  private drawTaperedSegment(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    r1: number,
    r2: number,
    fill: string | CanvasGradient,
    rimColor?: string,
    outlineWidth = 4.5
  ): void {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const ang = Math.atan2(dy, dx);

    ctx.save();
    ctx.beginPath();
    ctx.arc(x1, y1, r1, ang + Math.PI * 0.5, ang - Math.PI * 0.5, false);
    ctx.lineTo(x2 + nx * r2, y2 + ny * r2);
    ctx.arc(x2, y2, r2, ang - Math.PI * 0.5, ang + Math.PI * 0.5, false);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = outlineWidth;
    ctx.stroke();

    if (rimColor) {
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = Math.max(1.8, outlineWidth * 0.42);
      ctx.beginPath();
      ctx.moveTo(x1 + nx * (r1 * 0.72), y1 + ny * (r1 * 0.72));
      ctx.lineTo(x2 + nx * (r2 * 0.72), y2 + ny * (r2 * 0.72));
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Two-bone articulated tactical arm with elbow fold and gloved hand */
  private drawArticulatedArm(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    ex: number,
    ey: number,
    hx: number,
    hy: number,
    upperR: number,
    elbowR: number,
    wristR: number,
    sleeveFill: string | CanvasGradient,
    rimColor?: string,
    gloveFill = '#0b1019'
  ): void {
    this.drawTaperedSegment(ctx, sx, sy, ex, ey, upperR, elbowR, sleeveFill, rimColor, 4.5);
    this.drawTaperedSegment(ctx, ex, ey, hx, hy, elbowR * 0.96, wristR, sleeveFill, rimColor, 4.5);

    // Tactical hard-knuckle glove
    const ang = Math.atan2(hy - ey, hx - ex);
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(ang);
    ctx.fillStyle = gloveFill;
    ctx.strokeStyle = rimColor || INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(-wristR * 0.45, -wristR * 1.15, wristR * 2.2, wristR * 2.3, wristR * 0.75);
    ctx.fill();
    ctx.stroke();
    // Knuckle armor ridge
    ctx.fillStyle = '#334155';
    ctx.fillRect(wristR * 0.25, -wristR * 0.85, wristR * 0.45, wristR * 1.7);
    ctx.restore();
  }

  /** Contoured combat helmet + jawline + NVG shroud + comms headset + tactical goggles */
  private drawCombatHelmetHead(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    facing: 1 | -1,
    armorColor: string,
    rimColor: string,
    style: 'fast' | 'cvc' | 'medic'
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing * scale, scale);

    // Neck + tactical collar / balaclava
    ctx.fillStyle = '#090d16';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-18, -6, 36, 34, 8);
    ctx.fill();
    ctx.stroke();

    // Chin & jawline profile (not a round ball)
    ctx.fillStyle = style === 'medic' ? '#06090f' : '#1b2434';
    ctx.beginPath();
    ctx.moveTo(-22, -26);
    ctx.lineTo(24, -26);
    ctx.lineTo(30, -8);
    ctx.lineTo(22, 10);
    ctx.lineTo(2, 14);
    ctx.lineTo(-20, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Helmet shell contour
    const shellGrad = ctx.createLinearGradient(-32, -62, 34, -10);
    shellGrad.addColorStop(0, rimColor);
    shellGrad.addColorStop(0.28, armorColor);
    shellGrad.addColorStop(1, '#070a12');
    ctx.fillStyle = shellGrad;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-34, -12);
    ctx.bezierCurveTo(-38, -48, -16, -64, 8, -62);
    ctx.bezierCurveTo(28, -60, 36, -42, 36, -26);
    ctx.lineTo(14, -24);
    ctx.lineTo(-4, -12);
    ctx.lineTo(-22, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Rim-light crest along top curve
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-28, -32);
    ctx.bezierCurveTo(-18, -56, 8, -59, 28, -44);
    ctx.stroke();

    // Tactical goggles / ballistic visor
    ctx.fillStyle = style === 'cvc' ? '#22d3ee' : style === 'medic' ? '#ff6a4d' : '#38bdf8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(10, -29, 24, 15, 4);
    ctx.fill();
    ctx.stroke();
    // Visor glare streak
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(14, -26, 12, 3);

    // NVG shroud / mount on brow
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(25, -45, 11, 14);
    ctx.strokeRect(25, -45, 11, 14);

    if (style === 'cvc') {
      // Bulky armored tanker comms ear cup + boom mic
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(-22, -26, 22, 26, 8);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-4, -10);
      ctx.quadraticCurveTo(12, 4, 29, 2);
      ctx.stroke();
    } else {
      // Peltor ear-pro + side ARC rail
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.roundRect(-16, -24, 17, 21, 5);
      ctx.fill();
      ctx.stroke();
      if (style === 'medic') {
        // High-vis medic cross patch on helmet side
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-13, -44, 12, 4);
        ctx.fillRect(-9, -48, 4, 12);
      }
    }

    // Chinstrap
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.lineTo(12, 10);
    ctx.stroke();

    ctx.restore();
  }

  /** Hero Cutaway 4 (5.0s): TANK_INTERIOR_CREW — Tight fighting compartment: articulated loader + 120mm hydraulic breech + AP breach */
  private drawTankInteriorCrewCutaway(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    const hero = engine.heroCutscene;
    const t = hero.timer;
    const trim = engine.factionThemes[hero.faction].highlight;
    const armor = engine.factionThemes[hero.faction].armor;
    const breaching = t >= 3.05;
    const fired = t >= 1.85;
    const breechKick = fired && t < 2.75 ? Math.sin(((t - 1.85) / 0.9) * Math.PI) * 195 : 0;
    const loadProgress = Math.min(1, Math.max(0, t / 1.18));
    const doorOpen = Math.min(1, Math.max(0, t < 1.55 ? t / 0.25 : 1 - Math.min(1, (t - 1.55) / 0.25)));

    // 1. Deep Fighting Compartment Backdrop + Overhead Turret Armor Ribs
    const wallGrad = ctx.createRadialGradient(540, 740, 140, 540, 820, 920);
    wallGrad.addColorStop(0, breaching ? '#45140c' : '#1e293b');
    wallGrad.addColorStop(0.55, '#0f1726');
    wallGrad.addColorStop(1, '#04060b');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(-40, -40, CANVAS_W + 80, CANVAS_H + 80);

    // Steel ceiling turret ring + angled armor bulkheads (framed tightly from y=180..1580)
    ctx.fillStyle = '#151e2c';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-20, 170);
    ctx.lineTo(250, 290);
    ctx.lineTo(830, 290);
    ctx.lineTo(CANVAS_W + 20, 170);
    ctx.lineTo(CANVAS_W + 20, -20);
    ctx.lineTo(-20, -20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Side structural ribs & armored bolts
    for (const rx of [95, 985]) {
      ctx.fillStyle = '#101826';
      ctx.fillRect(rx - 28, 220, 56, 1280);
      ctx.strokeRect(rx - 28, 220, 56, 1280);
      ctx.fillStyle = '#475569';
      for (let ry = 270; ry < 1450; ry += 120) {
        ctx.beginPath();
        ctx.arc(rx, ry, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Turret Ring Deck + Spent Brass Catch Basket at y=1360..1620
    const deckGrad = ctx.createLinearGradient(0, 1340, 0, 1620);
    deckGrad.addColorStop(0, '#1e293b');
    deckGrad.addColorStop(0.35, '#0f172a');
    deckGrad.addColorStop(1, '#05070c');
    ctx.fillStyle = deckGrad;
    ctx.fillRect(-40, 1340, CANVAS_W + 80, 580);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-40, 1340);
    ctx.lineTo(CANVAS_W + 40, 1340);
    ctx.stroke();

    // Overhead warning dome beacon + commander periscope sight blocks
    const beaconRed = breaching && Math.sin(t * 18) > 0;
    ctx.fillStyle = beaconRed ? '#ff2a2a' : '#f59e0b';
    ctx.beginPath();
    ctx.arc(540, 308, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = beaconRed ? 'rgba(255,42,42,0.22)' : 'rgba(245,158,11,0.14)';
    ctx.beginPath();
    ctx.arc(540, 315, 115, 0, Math.PI * 2);
    ctx.fill();

    // Ready-Rack Blast Door on right wall (showing stacked 120mm shell bases)
    ctx.save();
    ctx.translate(875, 480);
    ctx.fillStyle = '#070b12';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.fillRect(0, 0, 165, 340);
    ctx.strokeRect(0, 0, 165, 340);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 2; col++) {
        ctx.fillStyle = row === 1 && col === 0 && loadProgress > 0.05 ? '#0f172a' : '#b45309';
        ctx.beginPath();
        ctx.arc(46 + col * 68, 65 + row * 95, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
    }
    // Sliding blast shield panel
    ctx.fillStyle = '#273449';
    ctx.fillRect(0, -doorOpen * 310, 165, 340);
    ctx.strokeRect(0, -doorOpen * 310, 165, 340);
    ctx.restore();

    // Left Gunner Thermal Ballistic Screen + Sight Hood
    ctx.fillStyle = '#081a14';
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(72, 470, 210, 125, 8);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(140, 532);
    ctx.lineTo(214, 532);
    ctx.moveTo(177, 498);
    ctx.lineTo(177, 566);
    ctx.stroke();
    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('LRF 1,420M // SABOT', 88, 496);

    // 2. Center 120mm Cannon Breech Assembly + Chrome Hydraulic Recoil Cylinders
    const breechCenterX = 530;
    const breechCenterY = 835 + breechKick;

    // Stationary Cradle Rails + Chrome Hydraulic Pistons
    for (const side of [-1, 1]) {
      const cx = breechCenterX + side * 168;
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(cx - 26, 420, 52, 620, 10);
      ctx.fill();
      ctx.stroke();
      // Gleaming hydraulic piston rod extending during recoil
      const rodGrad = ctx.createLinearGradient(cx - 12, 0, cx + 12, 0);
      rodGrad.addColorStop(0, '#64748b');
      rodGrad.addColorStop(0.5, '#e2e8f0');
      rodGrad.addColorStop(1, '#475569');
      ctx.fillStyle = rodGrad;
      ctx.fillRect(cx - 12, 680, 24, 340 + breechKick);
      ctx.strokeRect(cx - 12, 680, 24, 340 + breechKick);
    }

    // Ejection Guard Rails leading to spent-case basket
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(breechCenterX - 96, 1000);
    ctx.lineTo(breechCenterX - 115, 1345);
    ctx.moveTo(breechCenterX + 96, 1000);
    ctx.lineTo(breechCenterX + 115, 1345);
    ctx.stroke();

    // Main Sliding-Wedge 120mm Breech Block
    ctx.save();
    ctx.translate(breechCenterX, breechCenterY);
    const breechGrad = ctx.createLinearGradient(-155, -180, 155, 190);
    breechGrad.addColorStop(0, '#64748b');
    breechGrad.addColorStop(0.35, '#334155');
    breechGrad.addColorStop(0.75, '#1e293b');
    breechGrad.addColorStop(1, '#090d16');
    ctx.fillStyle = breechGrad;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(-150, -185, 300, 390, 20);
    ctx.fill();
    ctx.stroke();

    // Beveled chamber throat & rifled opening
    ctx.fillStyle = '#05080f';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -12, 76, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Sliding steel breech wedge (drops down when open <1.25s, slams shut >=1.25s)
    const wedgeClosed = t >= 1.25;
    const wedgeSlideY = wedgeClosed ? 0 : 128;
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.roundRect(-78, -86 + wedgeSlideY, 156, 150, 8);
    ctx.fill();
    ctx.stroke();

    // Firing pin & green/amber interlock indicator on breech shoulder
    ctx.fillStyle = wedgeClosed && !fired ? '#22c55e' : fired ? '#ef4444' : '#f59e0b';
    ctx.beginPath();
    ctx.arc(-104, -126, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    // Ejected Hot Brass Stub Base dropping after firing (t >= 2.05s)
    if (t >= 2.05) {
      const dropT = Math.min(1, (t - 2.05) / 0.65);
      const stubY = 980 + dropT * dropT * 340;
      const stubRot = dropT * 1.1;
      ctx.save();
      ctx.translate(breechCenterX - 14 + dropT * 24, stubY);
      ctx.rotate(stubRot);
      const brassGrad = ctx.createLinearGradient(-46, 0, 46, 0);
      brassGrad.addColorStop(0, '#92400e');
      brassGrad.addColorStop(0.45, '#fbbf24');
      brassGrad.addColorStop(1, '#78350f');
      ctx.fillStyle = brassGrad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-48, -28, 96, 56, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 3. 120mm Finned APFSDS Round being loaded (0.0s..1.25s)
    let roundX = breechCenterX;
    let roundY = breechCenterY + 25;
    let roundAng = 0;
    if (t < 1.25) {
      const ease = 1 - Math.pow(1 - loadProgress, 2.2);
      roundX = 875 + (breechCenterX - 875) * ease;
      roundY = 740 + (breechCenterY - 740) * ease + Math.sin(ease * Math.PI) * 55;
      roundAng = (1 - ease) * 0.68;

      ctx.save();
      ctx.translate(roundX, roundY);
      ctx.rotate(roundAng);

      // Combustible cartridge body + brass base stub + tapered tungsten APFSDS tip
      const caseGrad = ctx.createLinearGradient(-44, 0, 44, 0);
      caseGrad.addColorStop(0, '#1e293b');
      caseGrad.addColorStop(0.45, '#475569');
      caseGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = caseGrad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.roundRect(-44, -60, 88, 210, 8);
      ctx.fill();
      ctx.stroke();

      // Yellow live-round tactical band
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-42, -32, 84, 18);

      // Brass rimmed base
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.roundRect(-48, 128, 96, 46, 5);
      ctx.fill();
      ctx.stroke();

      // Sabot nose cone + dark tungsten dart tip
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(-30, -60);
      ctx.lineTo(-10, -148);
      ctx.lineTo(10, -148);
      ctx.lineTo(30, -60);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(-6, -148);
      ctx.lineTo(0, -196);
      ctx.lineTo(6, -148);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 4. Articulated Gunner (Left) & Loader (Right)
    // --- GUNNER (Left, gripping dual firing yoke & leaning into thermal sight) ---
    ctx.save();
    const gX = 185;
    const gY = 935;
    const gunRecoil = fired && t < 2.5 ? -Math.sin(((t - 1.85) / 0.65) * Math.PI) * 18 : 0;

    // Torso & Nomex flight suit + harness
    const suitGrad = ctx.createLinearGradient(gX - 80, gY - 120, gX + 85, gY + 320);
    suitGrad.addColorStop(0, trim);
    suitGrad.addColorStop(0.28, armor);
    suitGrad.addColorStop(1, '#090d16');
    ctx.fillStyle = suitGrad;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(gX - 88, gY + 405);
    ctx.lineTo(gX - 78, gY - 40);
    ctx.quadraticCurveTo(gX + 5, gY - 110, gX + 84, gY - 42);
    ctx.lineTo(gX + 94, gY + 405);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Harness webbing straps
    ctx.strokeStyle = '#0b1019';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(gX - 42, gY - 68);
    ctx.lineTo(gX - 24, gY + 210);
    ctx.moveTo(gX + 46, gY - 66);
    ctx.lineTo(gX + 34, gY + 210);
    ctx.stroke();

    this.drawCombatHelmetHead(ctx, gX + 20 + gunRecoil * 0.3, gY - 105, 1.55, 1, armor, trim, 'cvc');
    // Gunner's articulated arms gripping Cadillac firing yoke
    this.drawArticulatedArm(
      ctx,
      gX + 58,
      gY - 18,
      gX + 125,
      gY + 95,
      gX + 165,
      gY + 38,
      28,
      24,
      18,
      suitGrad,
      trim
    );
    // Firing yoke handles
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(gX + 140, gY + 62);
    ctx.lineTo(gX + 185, gY + 24);
    ctx.stroke();
    ctx.restore();

    // --- LOADER (Right, broad shoulders, CVC tanker helmet, hands shoving 120mm round then bracing) ---
    ctx.save();
    const lLean = breaching ? 0.14 : t < 1.25 ? -0.22 + loadProgress * 0.16 : 0.08;
    const lX = 870;
    const lY = 905;
    ctx.translate(lX, lY);
    ctx.rotate(lLean);

    const loaderGrad = ctx.createLinearGradient(-90, -110, 95, 360);
    loaderGrad.addColorStop(0, trim);
    loaderGrad.addColorStop(0.28, armor);
    loaderGrad.addColorStop(1, '#090d16');

    ctx.fillStyle = loaderGrad;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(-92, 435);
    ctx.lineTo(-82, -48);
    ctx.quadraticCurveTo(0, -115, 84, -44);
    ctx.lineTo(98, 435);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tactical chest rig + extraction drag handle
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-62, -20, 124, 155, 14);
    ctx.fill();
    ctx.stroke();

    this.drawCombatHelmetHead(ctx, -18, -112, 1.55, -1, armor, trim, 'cvc');

    // Loader's articulated arm dynamically tracks the 120mm round base, then pulls clear or shields face!
    let handTargetX = -155;
    let handTargetY = -30;
    let elbowX = -95;
    let elbowY = 92;
    if (t < 1.25) {
      // Transform round base world coords roughly into loader local frame
      const baseWorldX = roundX + Math.sin(-roundAng) * 140;
      const baseWorldY = roundY + Math.cos(roundAng) * 140;
      handTargetX = baseWorldX - lX;
      handTargetY = baseWorldY - lY;
      elbowX = handTargetX * 0.48 - 18;
      elbowY = handTargetY + 115;
    } else if (breaching) {
      handTargetX = -65;
      handTargetY = -125;
      elbowX = -115;
      elbowY = 15;
    }
    this.drawArticulatedArm(
      ctx,
      -64,
      -12,
      elbowX,
      elbowY,
      handTargetX,
      handTargetY,
      29,
      24,
      19,
      loaderGrad,
      trim
    );
    ctx.restore();

    // 5. Armor-Piercing Molten Plasma Jet Breach + Vented Smoke (3.05s..5.0s)
    if (breaching) {
      const bProgress = Math.min(1, (t - 3.05) / 1.95);
      const jetGrad = ctx.createLinearGradient(1020, 520, 480, 740);
      jetGrad.addColorStop(0, '#ffffff');
      jetGrad.addColorStop(0.28, '#fde047');
      jetGrad.addColorStop(0.7, '#ff6a00');
      jetGrad.addColorStop(1, 'rgba(255, 106, 0, 0)');
      ctx.strokeStyle = jetGrad;
      ctx.lineWidth = 34 * (1 - bProgress * 0.55);
      ctx.beginPath();
      ctx.moveTo(1020, 520);
      ctx.lineTo(480, 740);
      ctx.stroke();

      ctx.fillStyle = 'rgba(30, 41, 59, 0.36)';
      for (let i = 0; i < 6; i++) {
        const sx = 670 - i * 72;
        const sy = 560 - ((t * 165 + i * 62) % 280);
        ctx.beginPath();
        ctx.arc(sx, sy, 44 + i * 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Sparks
    for (const sp of hero.sparks) {
      const a = Math.max(0, 1 - sp.life / sp.maxLife);
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    if (t >= 0.25 && t < 1.85) {
      this.drawCutawayCallout(ctx, 735, 385, 'UP! READY!', '#fbbf24');
    } else if (fired && !breaching) {
      this.drawCutawayCallout(ctx, 290, 385, 'ON THE WAY!', '#38bdf8');
    } else if (breaching) {
      this.drawCutawayCallout(ctx, 515, 385, 'PENETRATION! BAIL OUT!', '#ff2a2a', 8);
    }

    ctx.fillStyle = 'rgba(9, 13, 22, 0.85)';
    ctx.strokeStyle = breaching ? '#ff2a2a' : '#f97316';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(38, 225, 370, 36, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = breaching ? '#fca5a5' : '#fed7aa';
    ctx.font = 'bold 17px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('TURRET INT // 120MM CREW BAY', 54, 243);
  }

  /** Hero Cutaway 5 (5.0s): MEDIC_CPR_EVAC — Tight low-angle crimson-flare silhouette CPR & Blackhawk medevac (zero gore) */
  private drawMedicCprEvacCutaway(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    const hero = engine.heroCutscene;
    const t = hero.timer;
    const flareFlicker = 0.84 + 0.16 * Math.sin(t * 25);
    const wavingFlare = t >= 3.35;
    const flareX = wavingFlare ? 765 + Math.sin((t - 3.35) * 7.5) * 65 : 855;
    const flareY = wavingFlare ? 755 + Math.cos((t - 3.35) * 7.5) * 32 : 1248;

    // 1. Dramatic Night Sky + Crimson Flare Lighting Wash
    const bg = ctx.createRadialGradient(flareX, flareY, 24, flareX, flareY, 980);
    bg.addColorStop(0, 'rgba(255, 64, 46, 0.92)');
    bg.addColorStop(0.28, 'rgba(136, 19, 25, 0.74)');
    bg.addColorStop(0.65, '#13080e');
    bg.addColorStop(1, '#04060b');
    ctx.fillStyle = bg;
    ctx.fillRect(-40, -40, CANVAS_W + 80, CANVAS_H + 80);

    // Distant horizon ruins silhouettes
    ctx.fillStyle = '#0a070d';
    ctx.beginPath();
    ctx.moveTo(-40, 1360);
    ctx.lineTo(-40, 1080);
    ctx.lineTo(120, 1040);
    ctx.lineTo(190, 1140);
    ctx.lineTo(310, 1120);
    ctx.lineTo(810, 1135);
    ctx.lineTo(940, 1010);
    ctx.lineTo(1120, 1060);
    ctx.lineTo(1120, 1360);
    ctx.closePath();
    ctx.fill();

    // Inbound UH-60 Medevac Helicopter Silhouette + Sweeping Searchlight (t >= 2.75s)
    if (t >= 2.75) {
      const approach = Math.min(1, (t - 2.75) / 1.35);
      const heliX = 280 - (1 - approach) * 190;
      const heliY = 365 + Math.sin(t * 4.5) * 8;

      // Sweeping searchlight beam onto medic & casualty
      ctx.save();
      ctx.globalAlpha = 0.24 * approach;
      const beamGrad = ctx.createLinearGradient(heliX + 60, heliY + 35, 520, 1360);
      beamGrad.addColorStop(0, '#e0f2fe');
      beamGrad.addColorStop(1, 'rgba(224, 242, 254, 0.04)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(heliX + 55, heliY + 32);
      ctx.lineTo(255, 1375);
      ctx.lineTo(790, 1375);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // UH-60 Silhouette
      ctx.save();
      ctx.translate(heliX, heliY);
      ctx.rotate(0.08 * (1 - approach) + 0.04);
      ctx.fillStyle = '#070a11';
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-165, -8);
      ctx.lineTo(-40, -16);
      ctx.lineTo(18, -32);
      ctx.lineTo(82, -26);
      ctx.lineTo(118, 4);
      ctx.lineTo(98, 28);
      ctx.lineTo(-24, 28);
      ctx.lineTo(-155, 4);
      ctx.lineTo(-175, -34);
      ctx.lineTo(-155, -34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Spinning main rotor blur disc
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.lineWidth = 4;
      const bladeW = 195 + Math.sin(t * 42) * 35;
      ctx.beginPath();
      ctx.moveTo(32 - bladeW, -42);
      ctx.lineTo(32 + bladeW, -42);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Drifting Smoke Plumes Lit by Crimson Flare
    ctx.fillStyle = 'rgba(22, 16, 22, 0.34)';
    for (let i = 0; i < 7; i++) {
      const sx = ((i * 210 + t * 95) % (CANVAS_W + 240)) - 120;
      const sy = 790 + (i % 3) * 115;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 165, 42, 0.08, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Trench Deck & Sandbag Revetments (y = 1360)
    ctx.fillStyle = '#06080d';
    ctx.fillRect(-40, 1360, CANVAS_W + 80, 580);
    ctx.strokeStyle = `rgba(255, 68, 56, ${0.8 * flareFlicker})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-40, 1360);
    ctx.lineTo(CANVAS_W + 40, 1360);
    ctx.stroke();

    for (const bx of [85, 200, 885, 990]) {
      ctx.fillStyle = '#080b12';
      ctx.beginPath();
      ctx.ellipse(bx, 1352, 74, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 4. Downed Soldier on Aluminum Tactical Litter (Zero Gore — rim-lit full anatomical silhouette)
    const rimCrimson = `rgba(255, 92, 74, ${0.9 * flareFlicker})`;
    ctx.save();
    ctx.translate(455, 1310);

    // Folding aluminum litter poles + canvas sling + legs/handles
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-275, 16);
    ctx.lineTo(275, 16);
    ctx.moveTo(-240, 16);
    ctx.lineTo(-240, 50);
    ctx.moveTo(240, 16);
    ctx.lineTo(240, 50);
    ctx.stroke();

    // Supine casualty silhouette (helmet -> plate carrier -> thigh -> bent knee -> combat boot)
    ctx.fillStyle = '#05070c';
    ctx.strokeStyle = rimCrimson;
    ctx.lineWidth = 3.5;

    // Combat boots & legs resting on litter
    this.drawTaperedSegment(ctx, 35, -16, 135, -34, 24, 20, '#05070c', rimCrimson, 3.5);
    this.drawTaperedSegment(ctx, 135, -34, 228, -10, 19, 14, '#05070c', rimCrimson, 3.5);
    // Boot silhouette
    ctx.beginPath();
    ctx.roundRect(216, -42, 26, 44, 6);
    ctx.fill();
    ctx.stroke();

    // Armored torso on litter (subtle chest compression dip during CPR)
    const cprBeat = !wavingFlare ? Math.pow(Math.abs(Math.sin(t * Math.PI * 1.85)), 4) * 18 : 0;
    ctx.beginPath();
    ctx.moveTo(-132, 6);
    ctx.lineTo(-125, -44 + cprBeat * 0.25);
    ctx.lineTo(42, -38 + cprBeat * 0.15);
    ctx.lineTo(48, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Supine soldier helmet resting back at left of litter
    ctx.save();
    ctx.translate(-172, -28);
    ctx.rotate(-1.35);
    this.drawCombatHelmetHead(ctx, 0, 0, 1.05, 1, '#0b1019', rimCrimson, 'fast');
    ctx.restore();
    ctx.restore();

    // 5. Articulated Field Medic Kneeling (Heroic Scale, y = 940..1360)
    const medicX = 540;
    const medicY = 1145;
    const leanForward = wavingFlare ? 0.08 : -0.26;

    ctx.save();
    ctx.translate(medicX, medicY);

    // Medic kneeling legs (kneeling knee planted on trench deck + trailing boot)
    this.drawTaperedSegment(ctx, 20, 40, -12, 185, 34, 24, '#05070c', rimCrimson, 4);
    this.drawTaperedSegment(ctx, -12, 185, 125, 205, 24, 18, '#05070c', rimCrimson, 4);
    this.drawTaperedSegment(ctx, 48, 36, 135, 115, 32, 22, '#05070c', rimCrimson, 4);
    this.drawTaperedSegment(ctx, 135, 115, 148, 208, 22, 17, '#05070c', rimCrimson, 4);

    // Medic torso + bulky trauma aid backpack silhouette
    ctx.save();
    ctx.rotate(leanForward);
    const torsoDip = wavingFlare ? 0 : cprBeat * 0.75;

    // Trauma backpack on back (right side)
    ctx.fillStyle = '#070a11';
    ctx.strokeStyle = rimCrimson;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(22, -140 + torsoDip, 82, 155, 16);
    ctx.fill();
    ctx.stroke();

    // Contoured torso / tactical vest
    ctx.fillStyle = '#05070c';
    ctx.beginPath();
    ctx.moveTo(-54, 48 + torsoDip);
    ctx.lineTo(-48, -148 + torsoDip);
    ctx.quadraticCurveTo(4, -182 + torsoDip, 56, -142 + torsoDip);
    ctx.lineTo(58, 48 + torsoDip);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Medic contoured helmet (looking down at casualty during CPR, looking up at helo during evac)
    const headPitch = wavingFlare ? -0.35 : 0.36;
    ctx.save();
    ctx.translate(-8, -196 + torsoDip);
    ctx.rotate(headPitch);
    this.drawCombatHelmetHead(ctx, 0, 0, 1.38, -1, '#090d16', rimCrimson, 'medic');
    ctx.restore();
    ctx.restore();

    // Medic Articulated Arms (CPR chest compressions -> raising crimson flare to signal Blackhawk)
    if (!wavingFlare) {
      // Both locked arms driving straight down into casualty's sternum
      const chestX = -112;
      const chestY = 128 + cprBeat;
      this.drawArticulatedArm(
        ctx,
        -48,
        -95 + cprBeat * 0.5,
        -88,
        15 + cprBeat * 0.7,
        chestX,
        chestY,
        24,
        19,
        15,
        '#05070c',
        rimCrimson
      );
      this.drawArticulatedArm(
        ctx,
        16,
        -86 + cprBeat * 0.5,
        -45,
        22 + cprBeat * 0.7,
        chestX + 12,
        chestY - 4,
        25,
        20,
        16,
        '#05070c',
        rimCrimson
      );
    } else {
      // Left arm braces on litter; Right arm lifts crimson flare high toward sky!
      this.drawArticulatedArm(ctx, -35, -108, -75, 16, -98, 128, 24, 19, 15, '#05070c', rimCrimson);
      const localFlareX = flareX - medicX;
      const localFlareY = flareY - medicY;
      this.drawArticulatedArm(
        ctx,
        36,
        -118,
        localFlareX * 0.52 + 40,
        localFlareY * 0.42 - 10,
        localFlareX,
        localFlareY,
        25,
        20,
        16,
        '#05070c',
        rimCrimson
      );
    }
    ctx.restore();

    // M18 Signal Flare Tube + Glowing Core
    ctx.save();
    ctx.translate(flareX, flareY);
    ctx.rotate(wavingFlare ? -0.35 : 0.25);
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.fillRect(-9, -6, 18, 46);
    ctx.strokeRect(-9, -6, 18, 46);
    ctx.restore();

    const flGlow = ctx.createRadialGradient(flareX, flareY - 8, 5, flareX, flareY - 8, 105 * flareFlicker);
    flGlow.addColorStop(0, '#ffffff');
    flGlow.addColorStop(0.28, '#ff4d4d');
    flGlow.addColorStop(1, 'rgba(255, 42, 42, 0)');
    ctx.fillStyle = flGlow;
    ctx.beginPath();
    ctx.arc(flareX, flareY - 8, 105 * flareFlicker, 0, Math.PI * 2);
    ctx.fill();

    // Sparks
    for (const sp of hero.sparks) {
      const a = Math.max(0, 1 - sp.life / sp.maxLife);
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    if (t >= 0.3 && t < 3.1) {
      this.drawCutawayCallout(ctx, 350, 775, 'MEDEVAC INBOUND!', '#ff2a2a');
    } else if (t >= 3.1) {
      this.drawCutawayCallout(ctx, 710, 560, 'HOLD ON! EVAC ON STATION!', '#fbbf24');
    }

    ctx.fillStyle = 'rgba(9, 13, 22, 0.85)';
    ctx.strokeStyle = '#ff2a2a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(38, 225, 360, 36, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fca5a5';
    ctx.font = 'bold 17px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('DUSTOFF // FIELD CPR & FLARE', 54, 243);
  }

  /** Hero Cutaway 6 (5.0s): SOLDIER_ADVANCE_RELOAD — Full-frame tactical operator: advance -> knee drop -> mag swap -> bolt rack -> 3-round burst */
  private drawSoldierAdvanceReloadCutaway(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    const hero = engine.heroCutscene;
    const t = hero.timer;
    const trim = engine.factionThemes[hero.faction].highlight;
    const armor = engine.factionThemes[hero.faction].armor;

    // 1. Moody 45% Dimmed Ruined Urban Trench Backdrop + Rim Haze
    const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    bg.addColorStop(0, '#060a12');
    bg.addColorStop(0.62, '#101826');
    bg.addColorStop(1, '#070b12');
    ctx.fillStyle = bg;
    ctx.fillRect(-40, -40, CANVAS_W + 80, CANVAS_H + 80);

    // Distant shattered rebar ruins silhouette
    ctx.fillStyle = '#090e18';
    ctx.beginPath();
    ctx.moveTo(-40, 1400);
    ctx.lineTo(-40, 760);
    ctx.lineTo(140, 720);
    ctx.lineTo(220, 890);
    ctx.lineTo(440, 910);
    ctx.lineTo(520, 790);
    ctx.lineTo(740, 820);
    ctx.lineTo(940, 680);
    ctx.lineTo(1120, 740);
    ctx.lineTo(1120, 1400);
    ctx.closePath();
    ctx.fill();

    // Subtle light smoke ribbons
    ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
    for (let i = 0; i < 5; i++) {
      const sx = ((i * 250 + t * 150) % (CANVAS_W + 260)) - 130;
      const sy = 760 + (i % 3) * 145;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 210, 38, 0.06, 0, Math.PI * 2);
      ctx.fill();
    }

    // Concrete deck & heavy Jersey barrier cover on right (y = 1120..1400)
    const deckGrad = ctx.createLinearGradient(0, 1380, 0, CANVAS_H);
    deckGrad.addColorStop(0, '#162030');
    deckGrad.addColorStop(0.35, '#0b1019');
    deckGrad.addColorStop(1, '#05070c');
    ctx.fillStyle = deckGrad;
    ctx.fillRect(-40, 1380, CANVAS_W + 80, 560);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-40, 1380);
    ctx.lineTo(CANVAS_W + 40, 1380);
    ctx.stroke();

    // Shattered Jersey Barrier Cover on right
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(735, 1380);
    ctx.lineTo(755, 1140);
    ctx.lineTo(805, 1085);
    ctx.lineTo(895, 1095);
    ctx.lineTo(935, 1175);
    ctx.lineTo(960, 1380);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Exposed rebar rods
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(815, 1090);
    ctx.lineTo(845, 1045);
    ctx.moveTo(875, 1098);
    ctx.lineTo(905, 1062);
    ctx.stroke();

    // 2. Heroic Full-Scale Tactical Operator Choreography (y = 700..1380)
    const advancing = t < 1.38;
    const kneeling = t >= 1.38;
    const kneelT = kneeling ? Math.min(1, (t - 1.38) / 0.36) : 0;
    const soldierX = advancing ? 255 + (t / 1.38) * 235 : 490;
    const groundY = 1380;
    const stride = advancing ? Math.sin(t * 10.5) * 86 : 0;
    const hipY = groundY - 275 + kneelT * 108;
    const muzzleActive =
      (t >= 4.15 && t <= 4.24) || (t >= 4.33 && t <= 4.42) || (t >= 4.51 && t <= 4.62);

    ctx.save();
    // --- Articulated Legs (Thigh -> Knee Pad -> Shin -> Combat Boot) ---
    const drawOperatorLeg = (
      hipOffsetX: number,
      kneeX: number,
      kneeY: number,
      footX: number,
      footY: number,
      legFill: string
    ) => {
      this.drawTaperedSegment(ctx, soldierX + hipOffsetX, hipY, kneeX, kneeY, 34, 24, legFill, trim, 5);
      this.drawTaperedSegment(ctx, kneeX, kneeY, footX, footY - 18, 24, 17, legFill, trim, 5);

      // Molded tactical knee pad
      ctx.fillStyle = '#0b1019';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(kneeX - 18, kneeY - 18, 36, 34, 9);
      ctx.fill();
      ctx.stroke();

      // Heavy combat boot
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.roundRect(footX - 20, footY - 30, 56, 30, 8);
      ctx.fill();
      ctx.stroke();
    };

    if (advancing) {
      drawOperatorLeg(
        -18,
        soldierX - 24 - stride * 0.45,
        (hipY + groundY) * 0.5 - 12,
        soldierX - 42 - stride,
        groundY,
        '#111a28'
      );
      drawOperatorLeg(
        20,
        soldierX + 44 + stride * 0.55,
        (hipY + groundY) * 0.5 - 16,
        soldierX + 36 + stride,
        groundY,
        armor
      );
    } else {
      // Tactical combat knee drop: back knee on ground, front foot planted forward
      const backKneeY = (hipY + groundY) * 0.5 + kneelT * ((groundY - 18) - (hipY + groundY) * 0.5);
      drawOperatorLeg(-22, soldierX - 42 - kneelT * 28, backKneeY, soldierX - 145 * kneelT - 35, groundY, '#111a28');
      drawOperatorLeg(24, soldierX + 108 * kneelT + 38, hipY + 38, soldierX + 108 * kneelT + 44, groundY, armor);
    }

    // --- 3D-Shaded Torso + JPC Plate Carrier + Pouches + Back Radio ---
    const torsoLean = advancing ? 0.14 : 0.1;
    const torsoBaseX = soldierX;
    const torsoBaseY = hipY + 18;
    ctx.save();
    ctx.translate(torsoBaseX, torsoBaseY);
    ctx.rotate(torsoLean);

    // Tactical radio & antenna on back shoulder
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.fillRect(-76, -245, 34, 96);
    ctx.strokeRect(-76, -245, 34, 96);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-64, -245);
    ctx.lineTo(-76, -345);
    ctx.stroke();

    // Contoured torso & ballistic plate carrier
    const vestGrad = ctx.createLinearGradient(-70, -275, 78, 0);
    vestGrad.addColorStop(0, trim);
    vestGrad.addColorStop(0.28, armor);
    vestGrad.addColorStop(1, '#090d16');
    ctx.fillStyle = vestGrad;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(-62, 0);
    ctx.lineTo(-68, -238);
    ctx.quadraticCurveTo(4, -285, 68, -234);
    ctx.lineTo(58, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Plate carrier chest rig + triple MOLLE mag pouches
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-48, -210, 108, 178, 14);
    ctx.fill();
    ctx.stroke();
    for (let p = 0; p < 3; p++) {
      ctx.fillStyle = p === 1 && t >= 2.65 && t < 3.45 ? '#1e293b' : '#334155';
      ctx.fillRect(-34 + p * 30, -96, 24, 52);
      ctx.strokeRect(-34 + p * 30, -96, 24, 52);
    }

    // Contoured FAST Helmet + Peltor Headset + NVG Shroud + Tinted Visor
    this.drawCombatHelmetHead(ctx, 12, -298, 1.48, 1, armor, trim, 'fast');

    // --- Detailed M4/HK416 Carbine + Two-Arm Articulated Reload Rig ---
    const rifleTilt =
      t >= 1.9 && t < 4.02 ? -0.36 * Math.sin(Math.min(1, (t - 1.9) / 0.35) * Math.PI * 0.5) : 0;
    const rifleKick = muzzleActive ? -14 : 0;
    const riflePivotX = 28 + rifleKick;
    const riflePivotY = -205;

    ctx.save();
    ctx.translate(riflePivotX, riflePivotY);
    ctx.rotate(rifleTilt);

    // Adjustable stock resting against shoulder
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-88, -14);
    ctx.lineTo(-10, -14);
    ctx.lineTo(-10, 14);
    ctx.lineTo(-88, 30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Upper/lower receiver + pistol grip
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(-12, -18, 140, 36, 5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(14, 18);
    ctx.lineTo(-4, 62);
    ctx.lineTo(20, 66);
    ctx.lineTo(36, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sliding steel bolt carrier (pulls back at 3.55s..4.05s)
    const boltPull = t >= 3.55 && t < 4.05 ? Math.sin(((t - 3.55) / 0.5) * Math.PI) * 32 : 0;
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(46 - boltPull, -9, 34, 11);

    // EOTech holographic sight on Picatinny rail
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.roundRect(36, -44, 52, 26, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(58, -35, 6, 6);

    // Ventilated M-LOK handguard + suppressor
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(126, -15, 132, 26, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(256, -12, 76, 20, 4);
    ctx.fill();
    ctx.stroke();

    // Curved STANAG/PMAG Magazine (ejects 2.05..2.75s, fresh mag seated 2.75..3.45s)
    let magX = 82;
    let magY = 18;
    let magRot = 0.16;
    if (t >= 2.05 && t < 2.75) {
      const dtMag = (t - 2.05) / 0.7;
      magY = 18 + dtMag * dtMag * 280;
      magRot = 0.16 + dtMag * 0.75;
    } else if (t >= 2.75 && t < 3.45) {
      const insertT = (t - 2.75) / 0.7;
      magY = 148 - insertT * 130;
      magX = 82 - (1 - insertT) * 44;
    }
    ctx.save();
    ctx.translate(magX, magY);
    ctx.rotate(magRot);
    ctx.fillStyle = t >= 2.75 ? '#475569' : '#1e293b';
    ctx.beginPath();
    ctx.roundRect(-14, 0, 28, 72, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (muzzleActive) {
      this.drawMuzzleCone(ctx, 336, -2, 115, '#fde047');
    }
    ctx.restore();

    // Compute world-in-torso positions for rifle grip, mag, bolt handle, and handguard
    const cosR = Math.cos(rifleTilt);
    const sinR = Math.sin(rifleTilt);
    const toTorso = (lx: number, ly: number): [number, number] => [
      riflePivotX + lx * cosR - ly * sinR,
      riflePivotY + lx * sinR + ly * cosR,
    ];

    // Right Firing Arm (always locked firmly on pistol grip)
    const [gripX, gripY] = toTorso(16, 42);
    this.drawArticulatedArm(
      ctx,
      -18,
      -212,
      gripX - 38,
      gripY + 46,
      gripX,
      gripY,
      26,
      21,
      16,
      vestGrad,
      trim
    );

    // Left Support Arm (C-clamp handguard -> drops empty mag -> grabs pouch mag -> seats mag -> racks bolt -> C-clamp!)
    let leftTargetX: number;
    let leftTargetY: number;
    if (t < 1.95 || t >= 4.08) {
      [leftTargetX, leftTargetY] = toTorso(178, 2);
    } else if (t < 2.65) {
      // Reaching to pouch after releasing mag
      const p = (t - 1.95) / 0.7;
      const [mX, mY] = toTorso(86, 54);
      leftTargetX = mX + (-10 - mX) * p;
      leftTargetY = mY + (-76 - mY) * p;
    } else if (t < 3.45) {
      // Driving fresh mag upward into magwell
      const p = (t - 2.65) / 0.8;
      const [mX, mY] = toTorso(86, 56);
      leftTargetX = -10 + (mX - -10) * p;
      leftTargetY = -76 + (mY - -76) * p;
    } else {
      // Racking bolt handle
      const pull = Math.sin(((t - 3.45) / 0.63) * Math.PI) * 30;
      [leftTargetX, leftTargetY] = toTorso(52 - pull, -12);
    }

    const leftElbowX = leftTargetX * 0.45 + 12;
    const leftElbowY = Math.max(leftTargetY + 78, -95);
    this.drawArticulatedArm(
      ctx,
      44,
      -205,
      leftElbowX,
      leftElbowY,
      leftTargetX,
      leftTargetY,
      25,
      20,
      16,
      vestGrad,
      trim
    );

    ctx.restore();
    ctx.restore();

    // Ejected glowing brass shell casings during burst (t >= 4.16s)
    if (t >= 4.16) {
      for (let i = 0; i < 3; i++) {
        const fireT = 4.16 + i * 0.18;
        if (t >= fireT) {
          const dtB = t - fireT;
          const bx = soldierX + 85 - dtB * 110;
          const by = hipY - 210 - dtB * 220 + dtB * dtB * 620;
          if (by < groundY) {
            ctx.save();
            ctx.translate(bx, by);
            ctx.rotate(dtB * 14);
            ctx.fillStyle = '#fbbf24';
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2;
            ctx.fillRect(-8, -4, 16, 7);
            ctx.strokeRect(-8, -4, 16, 7);
            ctx.restore();
          }
        }
      }
    }

    // Sparks from bolt rack / muzzle
    for (const sp of hero.sparks) {
      const a = Math.max(0, 1 - sp.life / sp.maxLife);
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    const phaseLabel =
      t < 1.38
        ? 'ADVANCING THROUGH SMOKE'
        : t < 2.05
          ? 'TAKING COVER'
          : t < 2.75
            ? 'EJECTING EMPTY MAG'
            : t < 3.45
              ? 'SEATING FRESH MAG'
              : t < 4.12
                ? 'RACKING BOLT'
                : 'ENGAGING TARGET';

    if (t >= 2.05 && t < 3.55) {
      this.drawCutawayCallout(ctx, 480, 495, 'RELOADING!', '#fbbf24');
    } else if (t >= 4.12) {
      this.drawCutawayCallout(ctx, 560, 495, 'SUPPRESSING!', trim);
    }

    ctx.fillStyle = 'rgba(9, 13, 22, 0.85)';
    ctx.strokeStyle = trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(38, 225, 415, 36, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 17px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`INFANTRY // ${phaseLabel}`, 54, 243);
  }

  private renderNukeCutawayActs(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    const seq = engine.sequence;
    const cam = engine.camera;

    ctx.save();
    ctx.translate(CANVAS_W * 0.5 + cam.shakeX, CANVAS_H * 0.45 + cam.shakeY);
    ctx.rotate(cam.shakeAngle);
    ctx.translate(-CANVAS_W * 0.5, -CANVAS_H * 0.45);

    if (seq.phase === 'ACT1_BUNKER') {
      this.drawAct1BunkerCutaway(ctx, engine);
    } else if (seq.phase === 'ACT2_ASCENT') {
      this.drawAct2SiloAscent(ctx, engine);
    } else if (seq.phase === 'ACT3_REENTRY') {
      this.drawAct3StageSepAndReentry(ctx, engine);
    }

    ctx.restore();
  }

  /** Act 1 (0.0s - 2.2s): Underground Launch Bunker Cutaway (#070a10 + strobing #ff2a2a beacons + 3 Launch Keys + LAUNCH slam) */
  private drawAct1BunkerCutaway(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    const seq = engine.sequence;
    const t = seq.phaseTimer;
    const strobe = 0.5 + 0.5 * Math.sin(t * 17);

    // Claustrophobic dark #070a10 chamber
    ctx.fillStyle = '#070a10';
    ctx.fillRect(-30, -30, CANVAS_W + 60, CANVAS_H + 60);

    // Concrete ceiling beams, steel blast door & ribbed bunker walls
    ctx.fillStyle = '#0d131f';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    for (let x = 70; x < CANVAS_W; x += 220) {
      ctx.fillRect(x, 0, 44, 940);
      ctx.strokeRect(x, 0, 44, 940);
    }
    ctx.fillStyle = '#111927';
    ctx.fillRect(0, 0, CANVAS_W, 145);
    ctx.strokeRect(0, 0, CANVAS_W, 145);

    // Back Armored Blast Door
    ctx.fillStyle = '#151f30';
    ctx.beginPath();
    ctx.roundRect(350, 210, 380, 560, 12);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 4;
    ctx.strokeRect(374, 234, 332, 512);

    // Strobing #ff2a2a emergency alarm beacons on ceiling
    for (const bx of [220, 860]) {
      // Red cone wash
      const cone = ctx.createRadialGradient(bx, 155, 10, bx, 460, 460);
      cone.addColorStop(0, `rgba(255, 42, 42, ${0.42 + strobe * 0.45})`);
      cone.addColorStop(1, 'rgba(255, 42, 42, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(bx - 16, 155);
      ctx.lineTo(bx - 260, 820);
      ctx.lineTo(bx + 260, 820);
      ctx.lineTo(bx + 16, 155);
      ctx.closePath();
      ctx.fill();

      // Beacon housing & lamp
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.fillRect(bx - 24, 130, 48, 22);
      ctx.strokeRect(bx - 24, 130, 48, 22);

      ctx.fillStyle = strobe > 0.35 ? '#ff2a2a' : '#7f1d1d';
      ctx.beginPath();
      ctx.arc(bx, 162, 18, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Center Tactical Monitor with Live Scrolling Hex Auth Code (AUTH: 9X-442-OMEGA)
    ctx.fillStyle = '#090d16';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(210, 260, 660, 195, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = strobe > 0.4 ? '#ff2a2a' : '#f87171';
    ctx.font = 'bold 26px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('STRATEGIC COMMAND // DEFCON 1', CANVAS_W * 0.5, 305);

    const lockedHex = seq.keysTurned >= 2;
    const hexChars = '0123456789ABCDEF';
    const randHex = (offset: number) =>
      hexChars[Math.floor(seq.hexScrollSeed + offset * 7) % 16] +
      hexChars[Math.floor(seq.hexScrollSeed * 1.3 + offset * 11) % 16];
    const authText = lockedHex
      ? 'AUTH: 9X-442-OMEGA [LOCKED]'
      : `AUTH: 9X-${randHex(1)}${hexChars[Math.floor(seq.hexScrollSeed) % 16]}-OMEGA_${randHex(2)}`;

    ctx.fillStyle = lockedHex ? '#4ade80' : '#fbbf24';
    ctx.font = 'bold 34px "JetBrains Mono", monospace';
    ctx.fillText(authText, CANVAS_W * 0.5, 365);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '19px "JetBrains Mono", monospace';
    ctx.fillText(`TARGET VECTOR: X=${Math.round(seq.targetX)} // WARHEAD ARMED`, CANVAS_W * 0.5, 418);

    // Articulated Launch Officers at Consoles physically turning keys / slamming LAUNCH
    const drawOfficer = (
      ox: number,
      oy: number,
      facing: 1 | -1,
      rim: string,
      reachHandX: number,
      reachHandY: number,
      otherHandX: number,
      otherHandY: number
    ) => {
      const jacketGrad = ctx.createLinearGradient(ox - 65, oy - 60, ox + 65, oy + 140);
      jacketGrad.addColorStop(0, '#1e293b');
      jacketGrad.addColorStop(0.55, '#0b111c');
      jacketGrad.addColorStop(1, '#04060b');

      ctx.save();
      // Contoured torso & officer shoulders
      ctx.fillStyle = jacketGrad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(ox - 68, oy + 145);
      ctx.lineTo(ox - 58, oy - 22);
      ctx.quadraticCurveTo(ox, oy - 64, ox + 58, oy - 22);
      ctx.lineTo(ox + 68, oy + 145);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Epaulette rim highlight & tie/collar detail
      ctx.strokeStyle = rim;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ox - 54, oy - 22);
      ctx.lineTo(ox - 24, oy - 44);
      ctx.moveTo(ox + 54, oy - 22);
      ctx.lineTo(ox + 24, oy - 44);
      ctx.stroke();

      // Jawline, comms headset & peaked strategic command cap
      ctx.save();
      ctx.translate(ox, oy - 72);
      ctx.scale(facing * 1.15, 1.15);
      ctx.fillStyle = '#090d16';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.fillRect(-14, 10, 28, 26);
      ctx.fillStyle = '#1b2434';
      ctx.beginPath();
      ctx.moveTo(-20, -14);
      ctx.lineTo(22, -14);
      ctx.lineTo(26, 4);
      ctx.lineTo(16, 18);
      ctx.lineTo(-18, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Peaked command cap + visor brim
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(-28, -14);
      ctx.lineTo(-32, -44);
      ctx.lineTo(30, -48);
      ctx.lineTo(26, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#04060b';
      ctx.beginPath();
      ctx.moveTo(10, -16);
      ctx.lineTo(42, -8);
      ctx.lineTo(26, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Rim highlight & headset boom mic
      ctx.strokeStyle = rim;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-26, -42);
      ctx.lineTo(28, -46);
      ctx.stroke();
      ctx.fillStyle = '#334155';
      ctx.fillRect(-12, -14, 14, 20);
      ctx.restore();

      // Two articulated arms reaching down onto console keys / handset
      this.drawArticulatedArm(
        ctx,
        ox + facing * 42,
        oy + 4,
        (ox + facing * 42 + reachHandX) * 0.5,
        oy + 82,
        reachHandX,
        reachHandY,
        22,
        18,
        14,
        jacketGrad,
        rim
      );
      this.drawArticulatedArm(
        ctx,
        ox - facing * 40,
        oy + 6,
        (ox - facing * 40 + otherHandX) * 0.5,
        oy + 76,
        otherHandX,
        otherHandY,
        21,
        17,
        14,
        jacketGrad,
        rim
      );
      ctx.restore();
    };

    const slamTargetY = seq.launchSlammed ? 1095 : 885;
    drawOfficer(205, 705, 1, '#ff2a2a', 290, 945, seq.launchSlammed ? 470 : 250, slamTargetY);
    drawOfficer(875, 705, -1, '#38bdf8', 790, 945, 835, 650);

    // Comic officer radio callout bubbles
    const drawBunkerCallout = (bx: number, by: number, msg: string, border: string) => {
      ctx.save();
      ctx.font = 'bold 21px "Barlow Condensed", sans-serif';
      const w = ctx.measureText(msg).width + 30;
      ctx.fillStyle = '#090d16';
      ctx.strokeStyle = border;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(bx - w * 0.5, by - 40, w, 40, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(msg, bx, by - 19);
      ctx.restore();
    };

    if (t >= 0.08) {
      drawBunkerCallout(265, 575, 'LAUNCH ORDER CONFIRMED!', '#ff2a2a');
    }
    if (t >= 0.55) {
      drawBunkerCallout(815, 575, t >= 1.35 ? 'KEYS ARMED!' : 'ENTER CODE!', '#38bdf8');
    }

    // Foreground Heavy Launch Control Desk (y = 780..1360)
    ctx.fillStyle = '#121926';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.fillRect(0, 780, CANVAS_W, 740);
    ctx.strokeRect(0, 780, CANVAS_W, 740);

    // Hazard stripe bevel
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(70, 825, CANVAS_W - 140, 440);
    ctx.strokeRect(70, 825, CANVAS_W - 140, 440);

    // 3 Sequential Launch Key Slots (KEY 1 -> KEY 2 -> KEY 3)
    const keyXs = [290, 540, 790];
    keyXs.forEach((kx, idx) => {
      const turned = seq.keysTurned > idx;
      const ky = 960;

      ctx.fillStyle = '#090d16';
      ctx.strokeStyle = turned ? '#22c55e' : '#475569';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(kx - 95, ky - 82, 190, 164, 14);
      ctx.fill();
      ctx.stroke();

      // Status LED
      ctx.fillStyle = turned ? '#22c55e' : '#ef4444';
      ctx.beginPath();
      ctx.arc(kx, ky - 50, 10, 0, Math.PI * 2);
      ctx.fill();

      // Key cylinder + turned handle
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(kx, ky + 4, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.translate(kx, ky + 4);
      ctx.rotate(turned ? Math.PI * 0.42 : 0);
      ctx.fillStyle = turned ? '#4ade80' : '#fbbf24';
      ctx.fillRect(-7, -26, 14, 52);
      ctx.strokeRect(-7, -26, 14, 52);
      ctx.restore();

      ctx.fillStyle = turned ? '#4ade80' : '#cbd5e1';
      ctx.font = 'bold 24px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`KEY ${idx + 1}`, kx, ky + 62);
    });

    // Big Red LAUNCH Trigger Button (slams down at t >= 1.72s)
    const bx = CANVAS_W * 0.5;
    const by = 1150;
    const pressOffset = seq.launchSlammed ? 14 : 0;

    // Yellow/Black Hazard Collar
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(bx - 210, by - 58, 420, 116, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.roundRect(bx - 194, by - 46, 388, 92, 12);
    ctx.fill();

    // Red Slam Dome
    ctx.fillStyle = seq.launchSlammed ? '#ff2a2a' : '#dc2626';
    ctx.beginPath();
    ctx.roundRect(bx - 180, by - 42 + pressOffset, 360, 82 - pressOffset * 0.4, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(seq.launchSlammed ? 'IGNITION CONFIRMED' : 'LAUNCH', bx, by + pressOffset * 0.6);

    // Mechanical sparks
    for (const sp of seq.bunkerSparks) {
      const a = Math.max(0, 1 - sp.life / sp.maxLife);
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Subtle localized red edge vignette (zero strobing)
    const vig = ctx.createRadialGradient(CANVAS_W * 0.5, CANVAS_H * 0.45, 280, CANVAS_W * 0.5, CANVAS_H * 0.45, 960);
    vig.addColorStop(0, 'rgba(255, 42, 42, 0)');
    vig.addColorStop(1, `rgba(255, 42, 42, ${0.06 + strobe * 0.08})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  /** Act 2 (2.2s - 4.4s): Silo Ignition & Continuous Atmospheric Ascent through Clouds into Space */
  private drawAct2SiloAscent(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    const seq = engine.sequence;
    const t = seq.phaseTimer; // 0..2.2
    const alt = seq.missileY; // 0..1

    // Smooth atmospheric sky gradient from ground -> stratosphere -> deep space
    const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    if (alt < 0.45) {
      sky.addColorStop(0, '#091529');
      sky.addColorStop(0.6, '#1e3a5f');
      sky.addColorStop(1, '#3b5169');
    } else {
      sky.addColorStop(0, '#02040a');
      sky.addColorStop(0.65, '#071124');
      sky.addColorStop(1, '#1e3a5f');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(-30, -30, CANVAS_W + 60, CANVAS_H + 60);

    // Stars appearing in upper atmosphere
    if (alt > 0.35) {
      const starAlpha = Math.min(1, (alt - 0.35) * 1.6);
      ctx.fillStyle = `rgba(248, 250, 252, ${starAlpha * 0.85})`;
      for (let i = 0; i < 42; i++) {
        const sx = ((i * 197 + 43) % (CANVAS_W - 40)) + 20;
        const sy = ((i * 283 + 67) % 1050) + 40;
        ctx.fillRect(sx, sy, (i % 3) + 1.5, (i % 3) + 1.5);
      }
    }

    // Subtle glowing curved Earth horizon behind ascending rocket in upper atmosphere
    if (alt > 0.42) {
      const curveOffset = (alt - 0.42) * 860;
      const horizonY = 1280 + curveOffset * 0.55;
      ctx.save();
      const glow = ctx.createRadialGradient(CANVAS_W * 0.5, horizonY + 1450, 1400, CANVAS_W * 0.5, horizonY + 1450, 1620);
      glow.addColorStop(0, '#0a192f');
      glow.addColorStop(0.88, '#1d4ed8');
      glow.addColorStop(0.95, '#38bdf8');
      glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(CANVAS_W * 0.5, horizonY + 1450, 1620, Math.PI * 1.15, Math.PI * 1.85);
      ctx.fill();
      ctx.restore();
    }

    // Sweeping Cloud Layers scrolling downward past camera
    if (alt > 0.12 && alt < 0.85) {
      const cloudFade = alt < 0.25 ? (alt - 0.12) / 0.13 : alt > 0.65 ? (0.85 - alt) / 0.2 : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, cloudFade * 0.65);
      ctx.fillStyle = '#cbd5e1';
      for (let i = 0; i < 9; i++) {
        const cx = ((i * 290 + 120) % (CANVAS_W + 200)) - 100;
        const cy = ((i * 240 + t * 920) % 1500) - 100;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 240, 54, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Deep Reinforced Underground Concrete Silo Cutaway + Flame Trench + Gantry Arms
    const groundOffsetY = alt * 1800;
    if (groundOffsetY < 1150) {
      ctx.save();
      ctx.translate(0, groundOffsetY);

      // Surface desert/tundra pad + distant lightning protection towers
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      for (const tx of [140, 940]) {
        ctx.beginPath();
        ctx.moveTo(tx - 16, 1020);
        ctx.lineTo(tx - 4, 790);
        ctx.lineTo(tx + 4, 790);
        ctx.lineTo(tx + 16, 1020);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Concrete Surface Apron + Underground Reinforced Shaft Cutaway
      const earthGrad = ctx.createLinearGradient(0, 1020, 0, 1900);
      earthGrad.addColorStop(0, '#182130');
      earthGrad.addColorStop(0.2, '#0f1622');
      earthGrad.addColorStop(1, '#05080f');
      ctx.fillStyle = earthGrad;
      ctx.fillRect(-30, 1020, CANVAS_W + 60, 1000);

      // Silo Concrete Collar + Hazard Chevron Lip
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.fillRect(CANVAS_W * 0.5 - 230, 1006, 460, 32);
      ctx.strokeRect(CANVAS_W * 0.5 - 230, 1006, 460, 32);
      ctx.fillStyle = '#f59e0b';
      for (let hx = CANVAS_W * 0.5 - 210; hx < CANVAS_W * 0.5 + 210; hx += 44) {
        ctx.fillRect(hx, 1012, 20, 18);
      }

      // Deep Silo Bore + Flame Trench Deflector Ducts
      ctx.fillStyle = '#04070d';
      ctx.beginPath();
      ctx.moveTo(CANVAS_W * 0.5 - 125, 1020);
      ctx.lineTo(CANVAS_W * 0.5 + 125, 1020);
      ctx.lineTo(CANVAS_W * 0.5 + 125, 1420);
      ctx.lineTo(CANVAS_W * 0.5 + 280, 1460);
      ctx.lineTo(CANVAS_W * 0.5 + 280, 1060);
      ctx.lineTo(CANVAS_W * 0.5 + 340, 1020);
      ctx.lineTo(CANVAS_W * 0.5 - 340, 1020);
      ctx.lineTo(CANVAS_W * 0.5 - 280, 1060);
      ctx.lineTo(CANVAS_W * 0.5 - 280, 1460);
      ctx.lineTo(CANVAS_W * 0.5 - 125, 1420);
      ctx.closePath();
      ctx.fill();

      // Inner Silo Steel Launch Ring & Umbilical Clamp Arms swinging clear
      const doorOpen = Math.min(1, t / 0.42);
      const clampSwing = Math.min(1, t / 0.35) * 0.85;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(CANVAS_W * 0.5 + side * 112, 1030);
        ctx.rotate(side * clampSwing);
        ctx.fillStyle = '#475569';
        ctx.fillRect(side > 0 ? -75 : 0, -14, 75, 18);
        ctx.strokeRect(side > 0 ? -75 : 0, -14, 75, 18);
        ctx.restore();
      }

      // Twin Beveled Armored Concrete Blast Hatch Doors sliding on rails
      const hatchGrad = ctx.createLinearGradient(0, 976, 0, 1016);
      hatchGrad.addColorStop(0, '#64748b');
      hatchGrad.addColorStop(1, '#334155');
      ctx.fillStyle = hatchGrad;
      for (const side of [-1, 1]) {
        const hx =
          side === -1
            ? CANVAS_W * 0.5 - 148 - doorOpen * 165
            : CANVAS_W * 0.5 + doorOpen * 165;
        ctx.beginPath();
        ctx.roundRect(hx, 976, 148, 36, 6);
        ctx.fill();
        ctx.stroke();
      }

      // Soft Volumetric Ignition Exhaust Plume & Flame-Trench Billows (Zero cartoon black circles!)
      const fireIntensity = Math.max(0.2, 1 - alt * 1.4);
      const trenchGlow = ctx.createRadialGradient(
        CANVAS_W * 0.5,
        1040,
        24,
        CANVAS_W * 0.5,
        1040,
        360 * fireIntensity + 120
      );
      trenchGlow.addColorStop(0, '#ffffff');
      trenchGlow.addColorStop(0.25, '#fde047');
      trenchGlow.addColorStop(0.55, '#fb923c');
      trenchGlow.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = trenchGlow;
      ctx.beginPath();
      ctx.arc(CANVAS_W * 0.5, 1040, 360 * fireIntensity + 120, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < 12; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const spread = (65 + i * 42) * Math.min(1.8, t * 2.4 + 0.35);
        const sz = 55 + (i % 4) * 24;
        const smokeAlpha = Math.max(0.08, 0.32 - i * 0.015);
        ctx.fillStyle = i < 4 ? `rgba(251, 146, 60, ${smokeAlpha * 1.4})` : `rgba(148, 163, 184, ${smokeAlpha})`;
        ctx.beginPath();
        ctx.arc(CANVAS_W * 0.5 + side * spread, 1002 - (i % 3) * 32, sz, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Ascending Multi-Stage ICBM centered in camera tracking frame
    const missileScreenY = alt < 0.01 ? 990 : 990 - Math.min(390, alt * 540);
    this.drawCinematicICBM(ctx, CANVAS_W * 0.5, missileScreenY, 0, true, false, t);

    // Subtle Altimeter Readout
    const altKm = Math.round(alt * 118);
    ctx.save();
    ctx.fillStyle = 'rgba(9, 13, 22, 0.78)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(38, 150, 230, 42, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 20px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`ALT: ${String(altKm).padStart(3, '0')} KM`, 56, 172);
    ctx.restore();
  }

  /** Act 3 (4.4s - 5.8s): Stage Separation in Space + White-Hot Plasma Reentry Dive */
  private drawAct3StageSepAndReentry(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    const seq = engine.sequence;
    const t = seq.phaseTimer; // 0..1.4
    const diving = t >= 0.45;
    const diveProgress = diving ? Math.min(1, (t - 0.45) / 0.95) : 0;

    // Deep space fading into twilight atmospheric reentry sky as warhead plunges
    const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    if (!diving) {
      sky.addColorStop(0, '#010308');
      sky.addColorStop(0.65, '#050b18');
      sky.addColorStop(1, '#0f2544');
    } else {
      sky.addColorStop(0, '#040812');
      sky.addColorStop(0.55, '#17253d');
      sky.addColorStop(1, '#4a251c');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(-30, -30, CANVAS_W + 60, CANVAS_H + 60);

    // Starfield
    ctx.fillStyle = `rgba(248, 250, 252, ${1 - diveProgress * 0.75})`;
    for (let i = 0; i < 48; i++) {
      const sx = ((i * 211 + 31) % (CANVAS_W - 40)) + 20;
      const sy = ((i * 271 + 59) % 1100) + 30;
      ctx.fillRect(sx, sy, (i % 3) + 1.5, (i % 3) + 1.5);
    }

    // Target Horizon / Skyline rushing closer at bottom during Reentry Dive
    const horizonBase = diving ? 1560 - diveProgress * 440 : 1220;
    ctx.save();
    const glow = ctx.createRadialGradient(CANVAS_W * 0.5, horizonBase + 1350, 1250, CANVAS_W * 0.5, horizonBase + 1350, 1500);
    glow.addColorStop(0, '#0c1524');
    glow.addColorStop(0.88, diving ? '#ea580c' : '#1d4ed8');
    glow.addColorStop(0.95, diving ? '#fb923c' : '#38bdf8');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(CANVAS_W * 0.5, horizonBase + 1350, 1500, Math.PI * 1.12, Math.PI * 1.88);
    ctx.fill();

    // Target city / terrain silhouette emerging below
    if (diveProgress > 0.25) {
      ctx.globalAlpha = Math.min(1, (diveProgress - 0.25) * 1.5);
      ctx.fillStyle = '#070b14';
      for (let x = 40; x < CANVAS_W - 40; x += 68) {
        const bh = 45 + ((x * 17) % 110) * diveProgress;
        ctx.fillRect(x, horizonBase + 40 - bh, 52, bh + 400);
      }
    }
    ctx.restore();

    const cx = CANVAS_W * 0.5 - 30 + diveProgress * 110;
    const cy = diving ? 420 + diveProgress * 620 : 530;

    // Separated tumbling lower booster
    if (seq.stageSeparated && !diving) {
      ctx.save();
      ctx.translate(cx + seq.boosterOffsetX - 30, cy + 120 + seq.boosterOffsetY);
      ctx.rotate(seq.boosterAngle);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.roundRect(-24, -75, 48, 150, 4);
      ctx.fill();
      ctx.stroke();
      // Fins
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(-24, 45);
      ctx.lineTo(-42, 75);
      ctx.lineTo(-24, 75);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(24, 45);
      ctx.lineTo(42, 75);
      ctx.lineTo(24, 75);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Separation sparks & STAGE SEP tag
      ctx.save();
      ctx.fillStyle = '#fde047';
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.arc(cx + (Math.random() - 0.5) * 70, cy + 65 + (Math.random() - 0.5) * 40, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(9, 13, 22, 0.88)';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(cx + 68, cy + 18, 155, 38, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 21px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('STAGE SEP', cx + 145, cy + 38);
      ctx.restore();
    }

    // Reentry Warhead Cone + White-Hot Plasma Streak
    this.drawCinematicICBM(ctx, cx, cy, seq.warheadPitch, false, diving, t);
  }

  private drawCinematicICBM(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    pitch: number,
    withBooster: boolean,
    reentryPlasma: boolean,
    time: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(pitch);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;

    if (reentryPlasma) {
      // Blazing white-hot plasma bow shock & ionization wake behind warhead nosecone
      const flicker = Math.sin(time * 48) * 14;
      const wakeGrad = ctx.createLinearGradient(0, -52, 0, 260);
      wakeGrad.addColorStop(0, '#ffffff');
      wakeGrad.addColorStop(0.28, '#fde047');
      wakeGrad.addColorStop(0.6, '#fb923c');
      wakeGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = wakeGrad;
      ctx.beginPath();
      ctx.moveTo(0, -68);
      ctx.quadraticCurveTo(-72 - flicker * 0.4, 25, -44, 280 + flicker);
      ctx.lineTo(44, 280 + flicker);
      ctx.quadraticCurveTo(72 + flicker * 0.4, 25, 0, -68);
      ctx.closePath();
      ctx.fill();
    }

    if (withBooster) {
      // Twin-Bell Exhaust Flame + Supersonic Mach Diamonds
      const flameLen = 235 + Math.sin(time * 55) * 36;
      const plumeGrad = ctx.createLinearGradient(0, 114, 0, 114 + flameLen);
      plumeGrad.addColorStop(0, '#ffffff');
      plumeGrad.addColorStop(0.28, '#fde047');
      plumeGrad.addColorStop(0.68, '#fb923c');
      plumeGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = plumeGrad;
      ctx.beginPath();
      ctx.moveTo(-30, 114);
      ctx.lineTo(0, 114 + flameLen);
      ctx.lineTo(30, 114);
      ctx.closePath();
      ctx.fill();

      // Mach shock diamonds inside plume
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      for (let m = 0; m < 3; m++) {
        const my = 138 + m * 42;
        const mw = 11 - m * 2.5;
        ctx.beginPath();
        ctx.moveTo(0, my - 12);
        ctx.lineTo(mw, my);
        ctx.lineTo(0, my + 12);
        ctx.lineTo(-mw, my);
        ctx.closePath();
        ctx.fill();
      }

      // Twin Gimballed Engine Nozzles
      ctx.fillStyle = '#0f172a';
      for (const nx of [-14, 14]) {
        ctx.beginPath();
        ctx.moveTo(nx - 8, 104);
        ctx.lineTo(nx + 8, 104);
        ctx.lineTo(nx + 13, 120);
        ctx.lineTo(nx - 13, 120);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // 3D-Shaded Lower Heavy Booster Cylinder + Interstage Truss Band
      const boostGrad = ctx.createLinearGradient(-30, 0, 30, 0);
      boostGrad.addColorStop(0, '#1e293b');
      boostGrad.addColorStop(0.35, '#94a3b8');
      boostGrad.addColorStop(0.7, '#475569');
      boostGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = boostGrad;
      ctx.beginPath();
      ctx.roundRect(-28, -22, 56, 132, 4);
      ctx.fill();
      ctx.stroke();

      // Tactical USAF/Strategic stripe & separation bolt collar
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-28, -22, 56, 12);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-26, 18, 52, 8);

      // Heavy Delta Stabilizer Fins
      ctx.fillStyle = '#1e293b';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 28, 66);
        ctx.lineTo(side * 54, 112);
        ctx.lineTo(side * 28, 108);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // Upper Reentry Bus Stage + Tapered Metallic Shroud + Ablative Crimson Nosecone
    const busGrad = ctx.createLinearGradient(-22, 0, 22, 0);
    busGrad.addColorStop(0, '#64748b');
    busGrad.addColorStop(0.35, '#f8fafc');
    busGrad.addColorStop(0.75, '#cbd5e1');
    busGrad.addColorStop(1, '#334155');
    ctx.fillStyle = busGrad;
    ctx.beginPath();
    ctx.moveTo(-24, -20);
    ctx.lineTo(-16, -74);
    ctx.lineTo(16, -74);
    ctx.lineTo(24, -20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-16, -74);
    ctx.lineTo(0, -122);
    ctx.lineTo(16, -74);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  private drawSustainedSequenceOverlays(
    ctx: CanvasRenderingContext2D,
    engine: BattleEngine,
    glitchEnabled: boolean
  ): void {
    const seq = engine.sequence;
    if (!seq.active) return;

    // ACT 4 (5.8s - 8.0s): Supersonic Shockwave Wall, White-out Flash, Spiderweb Glass Cracks & Fatal Glitch Popup
    if (seq.phase === 'ACT4_OBLITERATION') {
      // 1. Edge-to-edge Supersonic Shockwave Wall sweeping across 1080x1920 frame
      const impactScreenX = CANVAS_W * 0.5 + (seq.impactX - engine.camera.x) * engine.camera.zoom;
      const impactScreenY = CAMERA_PIVOT_Y + (seq.impactY - engine.camera.y) * engine.camera.zoom;
      const wallAlpha = Math.max(0, 1 - seq.phaseTimer / 1.45);
      if (wallAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = wallAlpha;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 22;
        ctx.beginPath();
        ctx.arc(impactScreenX, impactScreenY, seq.shockwallRadius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 42;
        ctx.globalAlpha = wallAlpha * 0.45;
        ctx.beginPath();
        ctx.arc(impactScreenX, impactScreenY, Math.max(10, seq.shockwallRadius - 26), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 2. Smooth Non-Strobing Thermal Fade Wash
      if (seq.whiteFlashAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = seq.whiteFlashAlpha;
        ctx.fillStyle = '#ffedd5';
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.restore();
      }
    }

    // 3. Full-Screen Spiderweb Glass Cracks + [FATAL: TELEMETRY LOST // 0 SURVIVORS]
    if (glitchEnabled && seq.glitchTimer > 0) {
      const fade = Math.min(1, seq.glitchTimer / 0.4);
      ctx.save();
      ctx.globalAlpha = fade;

      // Full-frame spiderweb fractures radiating across entire 1080x1920 phone screen
      const gx = 680;
      const gy = 540;
      const branches = [
        [0, 0, -680, -540],
        [0, 0, -680, -120],
        [0, 0, -680, 480],
        [0, 0, -520, 1380],
        [0, 0, -120, 1380],
        [0, 0, 340, 1380],
        [0, 0, 400, 360],
        [0, 0, 400, -320],
        [0, 0, 80, -540],
        [-240, -180, -480, -540],
        [-310, 90, -680, 760],
        [180, -120, 400, -540],
        [210, 190, 400, 980],
      ];

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 4;
      for (const [x1, y1, x2, y2] of branches) {
        ctx.beginPath();
        ctx.moveTo(gx + x1, gy + y1);
        ctx.lineTo(gx + (x1 + x2) * 0.42 + 22, gy + (y1 + y2) * 0.42 - 16);
        ctx.lineTo(gx + x2, gy + y2);
        ctx.stroke();
      }
      // Spiderweb concentric fracture rings
      for (const r of [95, 215, 365]) {
        ctx.beginPath();
        ctx.arc(gx, gy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      for (const [x1, y1, x2, y2] of branches) {
        ctx.beginPath();
        ctx.moveTo(gx + x1 + 2, gy + y1 + 2);
        ctx.lineTo(gx + (x1 + x2) * 0.42 + 24, gy + (y1 + y2) * 0.42 - 14);
        ctx.lineTo(gx + x2 + 2, gy + y2 + 2);
        ctx.stroke();
      }

      // Glitch scanline bars
      const flicker = Math.sin(seq.glitchTimer * 58);
      if (flicker > -0.35) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.2)';
        ctx.fillRect(0, 320 + flicker * 140, CANVAS_W, 20);
        ctx.fillStyle = 'rgba(34, 211, 238, 0.16)';
        ctx.fillRect(0, 620 - flicker * 110, CANVAS_W, 14);
      }

      // [FATAL: TELEMETRY LOST // 0 SURVIVORS] Error Popup
      const jitterX = (Math.random() - 0.5) * 10;
      const boxW = 730;
      const boxH = 100;
      const bx = CANVAS_W * 0.5 - boxW * 0.5 + jitterX;
      const by = 430;

      ctx.fillStyle = 'rgba(34, 211, 238, 0.38)';
      ctx.fillRect(bx - 6, by + 3, boxW, boxH);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.38)';
      ctx.fillRect(bx + 6, by - 3, boxW, boxH);

      ctx.fillStyle = '#070a10';
      ctx.strokeStyle = '#ff2a2a';
      ctx.lineWidth = 4;
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeRect(bx, by, boxW, boxH);

      ctx.fillStyle = '#ff2a2a';
      ctx.font = 'bold 28px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('[FATAL: TELEMETRY LOST // 0 SURVIVORS]', CANVAS_W * 0.5 + jitterX, by + 38);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '17px "JetBrains Mono", monospace';
      ctx.fillText('TOTAL OBLITERATION CONFIRMED · SENSOR OFFLINE', CANVAS_W * 0.5 + jitterX, by + 72);

      ctx.restore();
    }
  }

  private applyChromaticAberration(
    ctx: CanvasRenderingContext2D,
    amount: number,
    exactShiftPx?: number
  ): void {
    const hasSplit = typeof exactShiftPx === 'number' && exactShiftPx > 0;
    if (typeof document === 'undefined' || (!hasSplit && amount <= 0.02)) return;
    const cw = ctx.canvas.width || CANVAS_W;
    const ch = ctx.canvas.height || CANVAS_H;
    const w = cw >> 1;
    const h = ch >> 1;

    if (!this.fxBaseCanvas || this.fxBaseCanvas.width !== w || this.fxBaseCanvas.height !== h) {
      this.fxBaseCanvas = document.createElement('canvas');
      this.fxBaseCanvas.width = w;
      this.fxBaseCanvas.height = h;
    }
    if (!this.fxTintCanvas || this.fxTintCanvas.width !== w || this.fxTintCanvas.height !== h) {
      this.fxTintCanvas = document.createElement('canvas');
      this.fxTintCanvas.width = w;
      this.fxTintCanvas.height = h;
    }

    const baseCtx = this.fxBaseCanvas.getContext('2d');
    const tintCtx = this.fxTintCanvas.getContext('2d');
    if (!baseCtx || !tintCtx) return;

    baseCtx.clearRect(0, 0, w, h);
    baseCtx.drawImage(ctx.canvas, 0, 0, w, h);

    const shiftX = hasSplit ? exactShiftPx : amount * 16;
    const shiftY = hasSplit ? 1.5 : amount * 4;
    const alpha = hasSplit ? Math.max(0.46, Math.min(0.62, amount * 0.55)) : Math.min(0.58, amount * 0.55);

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = alpha;

    // Red channel split shifted left
    tintCtx.globalCompositeOperation = 'source-over';
    tintCtx.clearRect(0, 0, w, h);
    tintCtx.drawImage(this.fxBaseCanvas, 0, 0);
    tintCtx.globalCompositeOperation = 'multiply';
    tintCtx.fillStyle = '#ff2a2a';
    tintCtx.fillRect(0, 0, w, h);
    ctx.drawImage(this.fxTintCanvas, -shiftX, -shiftY, cw, ch);

    // Cyan channel split shifted right
    tintCtx.globalCompositeOperation = 'source-over';
    tintCtx.clearRect(0, 0, w, h);
    tintCtx.drawImage(this.fxBaseCanvas, 0, 0);
    tintCtx.globalCompositeOperation = 'multiply';
    tintCtx.fillStyle = '#00e5ff';
    tintCtx.fillRect(0, 0, w, h);
    ctx.drawImage(this.fxTintCanvas, shiftX, shiftY, cw, ch);

    tintCtx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }

  /** Subtle animated scanlines, vignette pulse, and flying spark/ash embers over all sustained cutscenes */
  private drawCutawayPostFX(
    ctx: CanvasRenderingContext2D,
    time: number,
    emberColor: string,
    alarmStrength: number
  ): void {
    ctx.save();

    // 1. Subtle animated CRT/tactical scanlines
    const scroll = (time * 36) % 10;
    ctx.fillStyle = 'rgba(4, 7, 13, 0.14)';
    for (let y = -10 + scroll; y < CANVAS_H; y += 10) {
      ctx.fillRect(0, y, CANVAS_W, 3);
    }

    // 2. Pulsing atmospheric dark edge vignette
    const pulse = 0.5 + 0.5 * Math.sin(time * 9.5);
    const vig = ctx.createRadialGradient(
      CANVAS_W * 0.5,
      CANVAS_H * 0.46,
      260,
      CANVAS_W * 0.5,
      CANVAS_H * 0.46,
      1040
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, `rgba(4, 6, 12, ${0.34 + pulse * 0.16 * alarmStrength})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // 3. Flying spark & ash embers drifting across the sustained frame
    for (let i = 0; i < 28; i++) {
      const isAsh = i % 3 === 0;
      const speedY = isAsh ? 110 + (i % 5) * 28 : 240 + (i % 4) * 55;
      const speedX = (i % 2 === 0 ? 1 : -1) * (35 + (i % 6) * 14);
      const rawX = (i * 173 + time * speedX + Math.sin(time * 2.2 + i) * 32) % (CANVAS_W + 80);
      const x = rawX < -40 ? rawX + CANVAS_W + 80 : rawX;
      const rawY = CANVAS_H - ((i * 211 + time * speedY) % (CANVAS_H + 120));
      const y = rawY < -60 ? rawY + CANVAS_H + 120 : rawY;
      const flicker = 0.45 + 0.55 * Math.abs(Math.sin(time * 11 + i * 1.9));

      ctx.globalAlpha = isAsh ? 0.35 * flicker : 0.8 * flicker;
      ctx.fillStyle = isAsh ? '#94a3b8' : i % 2 === 0 ? emberColor : '#fde047';
      ctx.beginPath();
      if (isAsh) {
        ctx.arc(x, y, 2.6 + (i % 3), 0, Math.PI * 2);
      } else {
        ctx.ellipse(x, y, 2.2, 6.2, (speedX > 0 ? 0.35 : -0.35), 0, Math.PI * 2);
      }
      ctx.fill();
    }

    ctx.restore();
  }

  private isZoomedCloseUp(engine: BattleEngine): boolean {
    return (
      engine.isCloseUpCamera() ||
      engine.cameraMode === 'TRENCH_POV' ||
      engine.camera.zoom >= 1.25 ||
      engine.heroCutscene.active ||
      (engine.sequence.active && engine.sequence.phase !== 'IDLE')
    );
  }

  private drawLowerSafeZoneWash(
    ctx: CanvasRenderingContext2D,
    startY: number,
    intensity = 1.0
  ): void {
    const cw = ctx.canvas.width || CANVAS_W;
    const ch = ctx.canvas.height || CANVAS_H;
    const grad = ctx.createLinearGradient(0, startY, 0, ch);
    grad.addColorStop(0, 'rgba(6, 8, 14, 0)');
    grad.addColorStop(0.35, `rgba(6, 8, 14, ${0.45 * intensity})`);
    grad.addColorStop(1, `rgba(5, 7, 12, ${0.92 * intensity})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, startY, cw, ch - startY);
  }

  /** Subtle Arma 3 gimbal HUD brackets for close-up camera modes (faded & pushed outward for 15%+ breathing room) */
  private drawArma3CameraBrackets(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    const mode = engine.cameraMode;
    if (
      mode !== 'TANK_TURRET_GIMBAL' &&
      mode !== 'SHELL_FOLLOW_CAM' &&
      mode !== 'JET_CLOSEUP' &&
      mode !== 'SOLDIER_RUN_RELOAD' &&
      mode !== 'TRENCH_POV'
    ) {
      return;
    }

    ctx.save();
    const isSlowMo = mode === 'SHELL_FOLLOW_CAM' && engine.camera.timeScale < 0.9;
    const accent = isSlowMo
      ? '#fbbf24'
      : mode === 'TANK_TURRET_GIMBAL'
        ? '#f97316'
        : mode === 'JET_CLOSEUP'
          ? '#38bdf8'
          : '#22d3ee';
    const label =
      mode === 'TANK_TURRET_GIMBAL'
        ? 'TURRET GIMBAL // 3.1x'
        : mode === 'SHELL_FOLLOW_CAM'
          ? isSlowMo
            ? '0.45x APFSDS TRACK'
            : 'SHELL CAM // ARMED'
          : mode === 'JET_CLOSEUP'
            ? 'CAP CAM // FLARES'
            : mode === 'TRENCH_POV'
              ? 'TRENCH POV'
              : 'SQUAD OPTIC';

    // Push brackets outward so focal subject has clean >15% breathing room & fade peripheral chrome
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = 2;
    const padX = 28;
    const topY = 92;
    const botY = 1796;
    const arm = 26;

    const corners: [number, number, number, number][] = [
      [padX, topY, 1, 1],
      [CANVAS_W - padX, topY, -1, 1],
      [padX, botY, 1, -1],
      [CANVAS_W - padX, botY, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + dy * arm);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + dx * arm, cy);
      ctx.stroke();
    }

    ctx.globalAlpha = 0.36;
    ctx.fillStyle = 'rgba(9, 13, 22, 0.55)';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(padX + 10, topY + 10, 238, 26, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.font = 'bold 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, padX + 20, topY + 23);
    ctx.restore();
  }

  /** Vector & Satellite Territorial Capture Map Overview with shifting frontlines, advance arrows & pin zoom-in */
  private renderTacticalCaptureMap(
    ctx: CanvasRenderingContext2D,
    engine: BattleEngine,
    alpha: number
  ): void {
    const s = engine.scenario;
    const mc = s.mapConfig;
    const time = engine.scenarioElapsed;
    const palBlue = engine.factionThemes.blue;
    const palRed = engine.factionThemes.red;

    const mapScale = (CANVAS_W - 72) / WORLD_W;
    const mapLeft = (CANVAS_W - WORLD_W * mapScale) * 0.5;
    const mapRight = mapLeft + WORLD_W * mapScale;
    const mapTop = 210;
    const mapBottom = 1660;
    const mapW = mapRight - mapLeft;
    const mapH = mapBottom - mapTop;

    ctx.save();
    ctx.globalAlpha = alpha;

    // 1. Satellite Dark Base
    ctx.fillStyle = '#050911';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Apply uniform 1:1 zoom transform when diving from a map target pin
    if (engine.mapZoomTransition.active) {
      const t = Math.max(0, Math.min(1, engine.mapZoomTransition.progress));
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const zoomScale = 1 + ease * 3.4;
      const pinScreenX = mapLeft + engine.mapZoomTransition.pinX * mapScale;
      const pinScreenY = CAMERA_PIVOT_Y + engine.mapZoomTransition.pinYOffset * 1.15;
      const focusX = pinScreenX + (CANVAS_W * 0.5 - pinScreenX) * (1 - ease);
      const focusY = pinScreenY + (CAMERA_PIVOT_Y - pinScreenY) * (1 - ease);
      ctx.translate(CANVAS_W * 0.5, CAMERA_PIVOT_Y);
      ctx.scale(zoomScale, zoomScale);
      ctx.translate(-focusX, -focusY);
    }

    // Clip to tactical map viewport
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(mapLeft, mapTop, mapW, mapH, 12);
    ctx.clip();

    // 2. Scenario-specific Satellite Terrain & Bathymetry
    ctx.fillStyle = mc.landColor;
    ctx.fillRect(mapLeft, mapTop, mapW, mapH);

    if (s.id === 'hormuz') {
      // Strait of Hormuz water channel & northern/southern coastlines
      ctx.fillStyle = mc.waterColor;
      ctx.beginPath();
      ctx.moveTo(mapLeft, mapTop + mapH * 0.22);
      ctx.bezierCurveTo(
        mapLeft + mapW * 0.32,
        mapTop + mapH * 0.16,
        mapLeft + mapW * 0.65,
        mapTop + mapH * 0.34,
        mapRight,
        mapTop + mapH * 0.26
      );
      ctx.lineTo(mapRight, mapTop + mapH * 0.78);
      ctx.bezierCurveTo(
        mapLeft + mapW * 0.62,
        mapTop + mapH * 0.84,
        mapLeft + mapW * 0.35,
        mapTop + mapH * 0.68,
        mapLeft,
        mapTop + mapH * 0.74
      );
      ctx.closePath();
      ctx.fill();

      // Islands & elevation shelves
      ctx.fillStyle = mc.landElevColor;
      ctx.beginPath();
      ctx.ellipse(mapLeft + mapW * 0.62, mapTop + mapH * 0.32, 85, 28, -0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(mapLeft + mapW * 0.42, mapTop + mapH * 0.68, 60, 22, 0.15, 0, Math.PI * 2);
      ctx.fill();
    } else if (s.id === 'taiwan') {
      // West strait water + East island mountain spine
      ctx.fillStyle = mc.waterColor;
      ctx.beginPath();
      ctx.moveTo(mapLeft, mapTop);
      ctx.lineTo(mapLeft + mapW * 0.46, mapTop);
      ctx.bezierCurveTo(
        mapLeft + mapW * 0.41,
        mapTop + mapH * 0.35,
        mapLeft + mapW * 0.49,
        mapTop + mapH * 0.68,
        mapLeft + mapW * 0.43,
        mapBottom
      );
      ctx.lineTo(mapLeft, mapBottom);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = mc.landElevColor;
      ctx.beginPath();
      ctx.ellipse(mapLeft + mapW * 0.74, mapTop + mapH * 0.5, 110, mapH * 0.42, 0.08, 0, Math.PI * 2);
      ctx.fill();
    } else if (s.id === 'city_skyline') {
      // River + urban sector blocks & ring road
      ctx.fillStyle = mc.waterColor;
      ctx.beginPath();
      ctx.moveTo(mapLeft + mapW * 0.64, mapTop);
      ctx.bezierCurveTo(
        mapLeft + mapW * 0.58,
        mapTop + mapH * 0.35,
        mapLeft + mapW * 0.72,
        mapTop + mapH * 0.65,
        mapLeft + mapW * 0.66,
        mapBottom
      );
      ctx.lineTo(mapLeft + mapW * 0.73, mapBottom);
      ctx.bezierCurveTo(
        mapLeft + mapW * 0.79,
        mapTop + mapH * 0.65,
        mapLeft + mapW * 0.65,
        mapTop + mapH * 0.35,
        mapLeft + mapW * 0.71,
        mapTop
      );
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = mc.landElevColor;
      for (let bx = 0; bx < 6; bx++) {
        for (let by = 0; by < 7; by++) {
          if ((bx + by) % 2 === 0) {
            ctx.fillRect(
              mapLeft + 48 + bx * 155,
              mapTop + 60 + by * 195,
              112,
              135
            );
          }
        }
      }
      ctx.strokeStyle = mc.roadColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(mapLeft, CAMERA_PIVOT_Y);
      ctx.lineTo(mapRight, CAMERA_PIVOT_Y);
      ctx.stroke();
    } else if (s.id === 'antarctica') {
      // Ice shelf & glacial fracture lines
      ctx.fillStyle = mc.waterColor;
      ctx.fillRect(mapLeft, mapTop, mapW, mapH * 0.16);
      ctx.fillRect(mapLeft, mapBottom - mapH * 0.14, mapW, mapH * 0.14);
      ctx.fillStyle = mc.landElevColor;
      ctx.beginPath();
      ctx.ellipse(mapLeft + mapW * 0.5, CAMERA_PIVOT_Y, mapW * 0.36, mapH * 0.28, -0.1, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Ladakh high-altitude valley & ridge contours
      ctx.fillStyle = mc.landElevColor;
      ctx.beginPath();
      ctx.moveTo(mapLeft, mapTop);
      ctx.lineTo(mapLeft + mapW * 0.42, mapTop);
      ctx.lineTo(mapLeft + mapW * 0.28, mapBottom);
      ctx.lineTo(mapLeft, mapBottom);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(mapRight, mapTop);
      ctx.lineTo(mapLeft + mapW * 0.62, mapTop);
      ctx.lineTo(mapLeft + mapW * 0.74, mapBottom);
      ctx.lineTo(mapRight, mapBottom);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Topographic Vector Contours & MGRS Satellite Grid
    ctx.strokeStyle = mc.contourColor;
    ctx.lineWidth = 1.2;
    for (let r = 1; r <= 5; r++) {
      ctx.beginPath();
      ctx.ellipse(
        mapLeft + mapW * 0.5,
        CAMERA_PIVOT_Y,
        r * 92,
        r * 138,
        0.18,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.10)';
    ctx.lineWidth = 1;
    const gridStep = 100;
    for (let gx = mapLeft + gridStep; gx < mapRight; gx += gridStep) {
      ctx.beginPath();
      ctx.moveTo(gx, mapTop);
      ctx.lineTo(gx, mapBottom);
      ctx.stroke();
    }
    for (let gy = mapTop + gridStep; gy < mapBottom; gy += gridStep) {
      ctx.beginPath();
      ctx.moveTo(mapLeft, gy);
      ctx.lineTo(mapRight, gy);
      ctx.stroke();
    }

    // 4. Shifting Frontline & Faction Capture Zones
    const frontlineNorm = engine.getFrontlineNorm();
    const frontX = mapLeft + frontlineNorm * mapW;
    const frontCurvePoints: Array<{ x: number; y: number }> = [];
    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      const fy = mapTop + (i / steps) * mapH;
      const wave = Math.sin(i * 0.65 + time * 0.7) * 26 + Math.cos(i * 1.1 - time * 0.45) * 14;
      frontCurvePoints.push({
        x: Math.max(mapLeft + 48, Math.min(mapRight - 48, frontX + wave)),
        y: fy,
      });
    }

    // Blue Capture Zone (West)
    ctx.save();
    ctx.fillStyle = palBlue.primary;
    ctx.globalAlpha = 0.16;
    ctx.beginPath();
    ctx.moveTo(mapLeft, mapTop);
    for (const pt of frontCurvePoints) ctx.lineTo(pt.x, pt.y);
    ctx.lineTo(mapLeft, mapBottom);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Red Capture Zone (East)
    ctx.save();
    ctx.fillStyle = palRed.primary;
    ctx.globalAlpha = 0.16;
    ctx.beginPath();
    ctx.moveTo(mapRight, mapTop);
    for (const pt of frontCurvePoints) ctx.lineTo(pt.x, pt.y);
    ctx.lineTo(mapRight, mapBottom);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Shifting Frontline Glow + Crisp Contested Boundary
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    frontCurvePoints.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([12, 8]);
    ctx.lineDashOffset = -(time * 24) % 20;
    ctx.beginPath();
    frontCurvePoints.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 5. Animated Dashed Advance Arrows (Zero Line Stretching: uniform 1:1 space)
    const drawAdvanceArrow = (
      x0: number,
      y0: number,
      cx: number,
      cy: number,
      x1: number,
      y1: number,
      color: string
    ) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 3.5;
      ctx.setLineDash([14, 10]);
      ctx.lineDashOffset = -(time * 54) % 24;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1);
      ctx.stroke();
      ctx.setLineDash([]);

      // Exact tangent arrowhead at t = 1
      const ang = Math.atan2(y1 - cy, x1 - cx);
      ctx.translate(x1, y1);
      ctx.rotate(ang);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-9, -7);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-9, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    // Blue Advance Vectors
    drawAdvanceArrow(
      mapLeft + 65,
      CAMERA_PIVOT_Y - 260,
      mapLeft + mapW * 0.24,
      CAMERA_PIVOT_Y - 190,
      frontX - 38,
      CAMERA_PIVOT_Y - 110,
      palBlue.highlight
    );
    drawAdvanceArrow(
      mapLeft + 75,
      CAMERA_PIVOT_Y + 230,
      mapLeft + mapW * 0.26,
      CAMERA_PIVOT_Y + 140,
      frontX - 36,
      CAMERA_PIVOT_Y + 60,
      palBlue.highlight
    );

    // Red Counter-Advance Vectors
    drawAdvanceArrow(
      mapRight - 65,
      CAMERA_PIVOT_Y - 180,
      mapRight - mapW * 0.24,
      CAMERA_PIVOT_Y - 130,
      frontX + 38,
      CAMERA_PIVOT_Y - 40,
      palRed.highlight
    );
    drawAdvanceArrow(
      mapRight - 75,
      CAMERA_PIVOT_Y + 250,
      mapRight - mapW * 0.25,
      CAMERA_PIVOT_Y + 185,
      frontX + 36,
      CAMERA_PIVOT_Y + 125,
      palRed.highlight
    );

    // 6. Live Unit Tactical Blips
    for (const u of engine.units) {
      if (!u.alive) continue;
      const ux = mapLeft + u.x * mapScale;
      const lane =
        u.kind === 'fighter_jet'
          ? ((u.id % 3) - 1) * 210 - 110
          : u.kind === 'tank_heavy' || u.kind === 'tank_light'
            ? ((u.id % 5) - 2) * 78
            : (((u.id * 73) % 440) - 220);
      const uy = CAMERA_PIVOT_Y + lane;
      const pal = engine.factionThemes[u.faction];

      ctx.save();
      ctx.translate(ux, uy);
      ctx.fillStyle = pal.highlight;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      if (u.kind === 'fighter_jet') {
        ctx.rotate(u.facing === 1 ? 0 : Math.PI);
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(-7, -7);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-7, 7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (u.kind === 'tank_heavy' || u.kind === 'tank_light' || u.kind === 'warship') {
        ctx.fillRect(-7, -5, 14, 10);
        ctx.strokeRect(-7, -5, 14, 10);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 7. Interactive Target Pins
    for (const pin of mc.targetPins) {
      const px = mapLeft + pin.worldX * mapScale;
      const py = CAMERA_PIVOT_Y + pin.mapYOffset * 1.15;
      const pulse = 0.5 + 0.5 * Math.sin(time * 4.5 + pin.worldX * 0.01);
      const isActivePin =
        engine.mapZoomTransition.active && engine.mapZoomTransition.pinId === pin.id;

      ctx.save();
      ctx.translate(px, py);

      // Pulsing outer target ring
      ctx.strokeStyle = isActivePin ? '#fbbf24' : 'rgba(56, 189, 248, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 18 + pulse * 9, 0, Math.PI * 2);
      ctx.stroke();

      // Pin diamond core
      ctx.fillStyle = isActivePin ? '#fbbf24' : '#38bdf8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(11, 0);
      ctx.lineTo(0, 11);
      ctx.lineTo(-11, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Callsign Tag (>= 28px mobile-readable)
      ctx.font = 'bold 28px "JetBrains Mono", monospace';
      const labelW = ctx.measureText(pin.label).width;
      const pillW = Math.min(mapW - 24, Math.max(260, labelW + 30));
      const pillH = 44;
      const minTagCx = mapLeft + 10 + pillW * 0.5 - px;
      const maxTagCx = mapRight - 10 - pillW * 0.5 - px;
      const tagCx = Math.max(minTagCx, Math.min(maxTagCx, 0));
      const tagY = -58;

      ctx.fillStyle = 'rgba(6, 10, 18, 0.90)';
      ctx.strokeStyle = isActivePin ? '#fbbf24' : 'rgba(56, 189, 248, 0.75)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(tagCx - pillW * 0.5, tagY - pillH * 0.5, pillW, pillH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pin.label, tagCx, tagY + 1, pillW - 24);
      ctx.restore();
    }

    ctx.restore(); // end map clip

    // 8. Crisp Map Viewport Border & Sector Control Header (>= 28px mobile-readable)
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(mapLeft, mapTop, mapW, mapH, 12);
    ctx.stroke();

    const bluePct = Math.round(frontlineNorm * 100);
    const redPct = 100 - bluePct;

    ctx.fillStyle = 'rgba(6, 10, 18, 0.90)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(mapLeft + 14, mapTop + 14, mapW - 28, 124, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(mc.theaterLabel, mapLeft + 28, mapTop + 46, 540);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 28px "Barlow Condensed", sans-serif';
    ctx.fillText(`${mc.gridOrigin} // ${mc.coordsLabel}`, mapLeft + 28, mapTop + 94, 540);

    // Territory control bar
    const barW = 210;
    const barH = 18;
    const barX = mapRight - barW - 108;
    const barY = mapTop + 67;
    ctx.fillStyle = palRed.primary;
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = palBlue.primary;
    ctx.fillRect(barX, barY, barW * (bluePct / 100), barH);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(barX, barY, barW, barH);

    ctx.font = 'bold 28px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    ctx.fillStyle = palBlue.highlight;
    ctx.fillText(`${bluePct}%`, barX - 12, barY + barH * 0.5);
    ctx.textAlign = 'left';
    ctx.fillStyle = palRed.highlight;
    ctx.fillText(`${redPct}%`, barX + barW + 12, barY + barH * 0.5);

    ctx.restore();
  }

  /** True 90° Overhead UAV Drone Overwatch Mode (BIRDS_EYE_OVERWATCH) */
  private renderBirdsEyeOverwatch(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    const s = engine.scenario;
    const cam = engine.camera;
    const time = engine.scenarioElapsed;

    // Lateral lane projection so 1D frontline x spreads cleanly into a rich 2D top-down battlefield
    const laneOffsetForUnit = (u: Unit): number => {
      if (u.kind === 'warship') return ((u.id % 3) - 1) * 165;
      if (u.kind === 'tank_heavy' || u.kind === 'tank_light') return ((u.id % 5) - 2) * 85;
      if (u.kind === 'nuclear_silo' || u.kind === 'sam_dome' || u.kind === 'coastal_battery') {
        return ((u.id % 2 === 0 ? -1 : 1) * 155);
      }
      return (((u.id * 73) % 420) - 210);
    };

    const getTopY = (id: number, offset: number): number => {
      void id;
      return CAMERA_PIVOT_Y + offset;
    };

    // 1. Dark Tactical Overhead Terrain Base
    ctx.fillStyle = s.id === 'hormuz' ? '#071422' : s.id === 'antarctica' ? '#0d1b2a' : '#090e17';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.save();
    ctx.translate(CANVAS_W * 0.5 + cam.shakeX, CAMERA_PIVOT_Y + cam.shakeY);
    ctx.rotate(cam.shakeAngle);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -CAMERA_PIVOT_Y);

    // Biome-specific top-down geography across [0..WORLD_W] (3600px)
    if (s.id === 'hormuz') {
      ctx.fillStyle = '#182230';
      ctx.fillRect(-500, -500, 1320, 2600);
      ctx.fillRect(2780, -500, 1320, 2600);
      ctx.fillStyle = '#092035';
      ctx.fillRect(820, -500, 1960, 2600);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.lineWidth = 3;
      for (let wy = -300; wy < 1900; wy += 95) {
        ctx.beginPath();
        for (let wx = 840; wx <= 2760; wx += 70) {
          const waveY = wy + Math.sin(wx * 0.015 + time * 2.1 + wy) * 8;
          if (wx === 840) ctx.moveTo(wx, waveY);
          else ctx.lineTo(wx, waveY);
        }
        ctx.stroke();
      }
    } else if (s.id === 'taiwan') {
      ctx.fillStyle = '#092035';
      ctx.fillRect(-500, -500, 1620, 2600);
      ctx.fillStyle = '#292524';
      ctx.fillRect(1120, -500, 90, 2600);
      ctx.fillStyle = '#141e27';
      ctx.fillRect(1210, -500, 2900, 2600);
    } else if (s.id === 'city_skyline') {
      ctx.fillStyle = '#0c1320';
      ctx.fillRect(-500, -500, WORLD_W + 1000, 2600);
      ctx.fillStyle = '#161e2e';
      ctx.fillRect(-500, CAMERA_PIVOT_Y - 58, WORLD_W + 1000, 116);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.25)';
      ctx.lineWidth = 3;
      ctx.setLineDash([28, 24]);
      ctx.beginPath();
      ctx.moveTo(-200, CAMERA_PIVOT_Y);
      ctx.lineTo(WORLD_W + 200, CAMERA_PIVOT_Y);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (s.id === 'antarctica') {
      ctx.fillStyle = '#16283d';
      ctx.fillRect(-500, -500, WORLD_W + 1000, 2600);
      ctx.fillStyle = '#1e354d';
      ctx.fillRect(-200, CAMERA_PIVOT_Y - 260, WORLD_W + 400, 520);
    } else {
      ctx.fillStyle = '#18181b';
      ctx.fillRect(-500, -500, WORLD_W + 1000, 2600);
      ctx.fillStyle = '#27201a';
      ctx.fillRect(-200, CAMERA_PIVOT_Y - 120, WORLD_W + 400, 240);
    }

    // Subtle tactical grid overlay
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1.5;
    for (let gx = 0; gx <= WORLD_W; gx += 120) {
      ctx.beginPath();
      ctx.moveTo(gx, -400);
      ctx.lineTo(gx, 1800);
      ctx.stroke();
    }
    for (let gy = -360; gy <= 1680; gy += 120) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(WORLD_W, gy);
      ctx.stroke();
    }

    // Overhead Destructible Buildings (rooftops)
    for (const b of engine.buildings) {
      const by = CAMERA_PIVOT_Y + (b.id % 2 === 0 ? -245 : 245);
      ctx.save();
      ctx.translate(b.x, by);
      ctx.fillStyle = b.collapsing ? '#1e293b' : '#131d2d';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.fillRect(-b.width * 0.5, -b.width * 0.35, b.width, b.width * 0.7);
      ctx.strokeRect(-b.width * 0.5, -b.width * 0.35, b.width, b.width * 0.7);
      if (!b.collapsing) {
        ctx.fillStyle = '#090d16';
        ctx.fillRect(-b.width * 0.3, -b.width * 0.2, b.width * 0.6, b.width * 0.4);
      }
      ctx.restore();
    }

    // Overhead Shell Craters
    for (const c of engine.craters) {
      const cy = CAMERA_PIVOT_Y + (((c.x * 17) % 240) - 120);
      ctx.save();
      ctx.globalAlpha = c.alpha * 0.85;
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.arc(c.x, cy, c.radius * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    // Road Cars overhead
    for (const car of engine.cars) {
      if (!car.alive) continue;
      const cy = CAMERA_PIVOT_Y + (car.id % 2 === 0 ? -22 : 22);
      ctx.save();
      ctx.translate(car.x, cy);
      ctx.fillStyle = car.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.fillRect(-15, -7, 30, 14);
      ctx.strokeRect(-15, -7, 30, 14);
      ctx.restore();
    }

    // Map unit positions to top-down (x, y)
    const unitTopY = new Map<number, number>();
    for (const u of engine.units) {
      unitTopY.set(u.id, getTopY(u.id, laneOffsetForUnit(u)));
    }

    // Ground Units (90° overhead view)
    for (const u of engine.units) {
      if (!u.alive || u.kind === 'drone' || u.kind === 'chopper' || u.kind === 'fighter_jet') continue;
      const uy = unitTopY.get(u.id) ?? CAMERA_PIVOT_Y;
      const pal = engine.factionThemes[u.faction];
      const tgt = u.targetId ? engine.units.find((e) => e.id === u.targetId) : undefined;
      const tgtY = tgt ? (unitTopY.get(tgt.id) ?? CAMERA_PIVOT_Y) : uy;
      const topAim = tgt ? Math.atan2(tgtY - uy, tgt.x - u.x) : u.facing === 1 ? 0 : Math.PI;

      ctx.save();
      ctx.translate(u.x, uy);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;

      if (u.kind === 'tank_heavy' || u.kind === 'tank_light') {
        const sc = u.kind === 'tank_heavy' ? 1.25 : 1.05;
        ctx.scale(sc, sc);
        // Hull & Treads
        ctx.save();
        ctx.rotate(u.facing === 1 ? 0 : Math.PI);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-34, -22, 68, 44);
        ctx.strokeRect(-34, -22, 68, 44);
        ctx.fillStyle = pal.armor;
        ctx.fillRect(-30, -16, 60, 32);
        ctx.strokeRect(-30, -16, 60, 32);
        ctx.restore();

        // Rotating Turret & Muzzle Blast Cone
        ctx.save();
        ctx.rotate(topAim);
        const rec = -u.recoil * 0.7;
        ctx.fillStyle = pal.armorShadow;
        ctx.fillRect(4 + rec, -4, 42, 8);
        ctx.strokeRect(4 + rec, -4, 42, 8);
        if (u.muzzleFlashTimer > 0) {
          this.drawMuzzleCone(ctx, 48 + rec, 0, 52, '#fb923c');
        }
        ctx.fillStyle = pal.primary;
        ctx.beginPath();
        ctx.roundRect(-14, -12, 28, 24, 6);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (u.kind === 'warship') {
        ctx.save();
        ctx.rotate(u.facing === 1 ? 0 : Math.PI);
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.moveTo(-78, -16);
        ctx.lineTo(54, -16);
        ctx.lineTo(84, 0);
        ctx.lineTo(54, 16);
        ctx.lineTo(-78, 16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = pal.primary;
        ctx.fillRect(-20, -9, 36, 18);
        ctx.strokeRect(-20, -9, 36, 18);
        ctx.restore();
      } else if (u.kind === 'sam_dome' || u.kind === 'coastal_battery' || u.kind === 'nuclear_silo' || u.kind === 'bunker' || u.kind === 'aa_turret') {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = pal.primary;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.rotate(topAim);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, -3.5, 28, 7);
        ctx.strokeRect(0, -3.5, 28, 7);
        if (u.muzzleFlashTimer > 0) {
          this.drawMuzzleCone(ctx, 29, 0, 26, pal.tracer);
        }
      } else {
        // Overhead Rifleman / Rocket / Mortar squad soldier
        ctx.rotate(topAim);
        ctx.fillStyle = pal.armor;
        ctx.beginPath();
        ctx.roundRect(-8, -12, 16, 24, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(4, -2, 22, 4);
        ctx.fillStyle = pal.primary;
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (u.muzzleFlashTimer > 0) {
          this.drawMuzzleCone(ctx, 26, 0, 20, '#fde047');
        }
      }
      ctx.restore();
    }

    // Projectiles & Tracers in top-down space
    for (const p of engine.projectiles) {
      if (!p.alive || this.isProjectileSuppressed(p, engine)) continue;
      const py = CAMERA_PIVOT_Y + (((p.id * 53) % 240) - 120);
      const theme = engine.factionThemes[p.faction];
      const ang = Math.atan2(p.vy * 0.25, p.vx);
      ctx.save();
      ctx.translate(p.x, py);
      ctx.rotate(ang);
      ctx.strokeStyle = p.kind === 'bullet' ? '#fef08a' : theme.tracer;
      ctx.lineWidth = p.kind === 'shell' || p.kind === 'sam_interceptor' ? 5 : 3;
      ctx.beginPath();
      ctx.moveTo(-26, 0);
      ctx.lineTo(0, 0);
      ctx.stroke();
      ctx.restore();
    }

    // Flush decal buffer without side-view draw & add overhead dynamic muzzle/blast lighting blooms
    this.syncAndDrawDecalLayer(ctx, engine, false);
    if (engine.dynamicLights.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const light of engine.dynamicLights) {
        const t = light.life / light.maxLife;
        const alpha = Math.max(0, 1 - t);
        if (alpha <= 0.02) continue;
        const ly = CAMERA_PIVOT_Y + (((Math.round(light.x) * 17) % 180) - 90);
        const r = light.radius * 0.95;
        const grad = ctx.createRadialGradient(light.x, ly, 4, light.x, ly, r);
        grad.addColorStop(0, light.color);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.globalAlpha = alpha * (light.isBlast ? 0.6 : 0.35);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(light.x, ly, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Overhead Explosions & Shockwaves
    for (const sw of engine.shockwaves) {
      const sy = CAMERA_PIVOT_Y + (((Math.round(sw.x) * 19) % 220) - 110);
      const t = sw.life / sw.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.lineWidth;
      ctx.beginPath();
      ctx.arc(sw.x, sy, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const pt of engine.particles) {
      if (pt.kind !== 'fire_core' && pt.kind !== 'fire' && pt.kind !== 'smoke') continue;
      const py = CAMERA_PIVOT_Y + (((Math.round(pt.x) * 13) % 220) - 110);
      this.drawSingleParticle(ctx, { ...pt, y: py });
    }

    // Airborne Units (Drones, Choppers, Fighter Jets) casting shadows below
    for (const u of engine.units) {
      if (!u.alive || (u.kind !== 'drone' && u.kind !== 'chopper' && u.kind !== 'fighter_jet')) continue;
      const uy = unitTopY.get(u.id) ?? CAMERA_PIVOT_Y;
      const pal = engine.factionThemes[u.faction];

      // Ground drop shadow
      ctx.fillStyle = 'rgba(5, 8, 14, 0.48)';
      ctx.beginPath();
      ctx.ellipse(u.x + 36, uy + 52, u.kind === 'fighter_jet' ? 38 : 26, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(u.x, uy);
      ctx.rotate(u.facing === 1 ? 0 : Math.PI);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;

      if (u.kind === 'fighter_jet') {
        const flicker = 0.85 + 0.25 * Math.sin(u.afterburnerPulse ?? 0);
        // Wingtip vapor trails
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.32)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-34, -38);
        ctx.lineTo(-82, -38);
        ctx.moveTo(-34, 38);
        ctx.lineTo(-82, 38);
        ctx.stroke();

        // Dual afterburners with shock diamonds
        for (const ny of [-4.5, 4.5]) {
          ctx.fillStyle = '#fb923c';
          ctx.beginPath();
          ctx.moveTo(-40, ny - 3);
          ctx.lineTo(-40 - 26 * flicker, ny);
          ctx.lineTo(-40, ny + 3);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(-47, ny, 2, 0, Math.PI * 2);
          ctx.arc(-55, ny, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Sharp delta-wing planform
        ctx.fillStyle = pal.armor;
        ctx.beginPath();
        ctx.moveTo(50, 0);
        ctx.lineTo(14, -10);
        ctx.lineTo(-16, -38);
        ctx.lineTo(-34, -38);
        ctx.lineTo(-26, -9);
        ctx.lineTo(-42, -5);
        ctx.lineTo(-42, 5);
        ctx.lineTo(-26, 9);
        ctx.lineTo(-34, 38);
        ctx.lineTo(-16, 38);
        ctx.lineTo(14, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Gold-tinted canopy + glint
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.ellipse(18, 0, 12, 4.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(14, -1.5);
        ctx.lineTo(24, -1.5);
        ctx.stroke();
      } else if (u.kind === 'chopper') {
        ctx.fillStyle = pal.armor;
        ctx.beginPath();
        ctx.roundRect(-24, -9, 52, 18, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(226, 232, 240, 0.35)';
        ctx.beginPath();
        ctx.arc(0, 0, 44, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();

    // Subtle UAV Drone Telemetry Corner Brackets (ALT 1,400M // IR-LOCK)
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = 3;
    const arm = 44;
    const bPad = 48;
    const topY = 128;
    const botY = 1240;
    const brackets: [number, number, number, number][] = [
      [bPad, topY, 1, 1],
      [CANVAS_W - bPad, topY, -1, 1],
      [bPad, botY, 1, -1],
      [CANVAS_W - bPad, botY, -1, -1],
    ];
    for (const [bx, by, dx, dy] of brackets) {
      ctx.beginPath();
      ctx.moveTo(bx, by + dy * arm);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx + dx * arm, by);
      ctx.stroke();
    }

    // Center IR Target Crosshair
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(CANVAS_W * 0.5 - 26, CAMERA_PIVOT_Y);
    ctx.lineTo(CANVAS_W * 0.5 - 8, CAMERA_PIVOT_Y);
    ctx.moveTo(CANVAS_W * 0.5 + 8, CAMERA_PIVOT_Y);
    ctx.lineTo(CANVAS_W * 0.5 + 26, CAMERA_PIVOT_Y);
    ctx.moveTo(CANVAS_W * 0.5, CAMERA_PIVOT_Y - 26);
    ctx.lineTo(CANVAS_W * 0.5, CAMERA_PIVOT_Y - 8);
    ctx.moveTo(CANVAS_W * 0.5, CAMERA_PIVOT_Y + 8);
    ctx.lineTo(CANVAS_W * 0.5, CAMERA_PIVOT_Y + 26);
    ctx.stroke();

    // Corner UAV Badge
    ctx.fillStyle = 'rgba(9, 13, 22, 0.78)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bPad + 14, topY + 14, 330, 34, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 17px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('ALT 1,400M // IR-LOCK', bPad + 28, topY + 31);
    ctx.restore();
  }

  /** FX Layer 5: Persistent Battlefield Scars Offscreen Decal Buffer (scales cleanly up to 9200px theater) */
  private syncAndDrawDecalLayer(
    ctx: CanvasRenderingContext2D,
    engine: BattleEngine,
    drawToCtx = true
  ): void {
    if (typeof document === 'undefined') return;
    const decalTopY = engine.scenario.groundBaseY - 220;
    const decalH = 560;
    const targetW = Math.max(WORLD_W, engine.worldWidth);

    if (!this.decalCanvas || this.decalCanvas.width !== targetW || this.decalCanvas.height !== decalH) {
      this.decalCanvas = document.createElement('canvas');
      this.decalCanvas.width = targetW;
      this.decalCanvas.height = decalH;
    }

    const dCtx = this.decalCanvas.getContext('2d');
    if (!dCtx) return;

    if (this.syncedDecalGen !== engine.decalGeneration) {
      dCtx.clearRect(0, 0, targetW, decalH);
      this.syncedDecalGen = engine.decalGeneration;
    }

    if (engine.pendingDecals.length > 0) {
      for (const d of engine.pendingDecals) {
        const lx = Math.max(0, Math.min(targetW, d.x));
        const ly = Math.max(10, Math.min(decalH - 10, d.y - decalTopY));

        if (d.kind === 'tread') {
          dCtx.fillStyle = 'rgba(7, 10, 16, 0.42)';
          dCtx.fillRect(lx - d.radius * 0.45, ly + 1, d.radius * 0.9, 4.5);
          dCtx.fillStyle = 'rgba(15, 23, 42, 0.35)';
          dCtx.fillRect(lx - d.radius * 0.35, ly + 6, d.radius * 0.7, 3);
        } else if (d.kind === 'scorch' || d.kind === 'crater') {
          const r = d.radius;
          const grad = dCtx.createRadialGradient(lx, ly + 4, r * 0.12, lx, ly + 4, r);
          grad.addColorStop(0, 'rgba(5, 7, 12, 0.85)');
          grad.addColorStop(0.55, 'rgba(15, 20, 30, 0.55)');
          grad.addColorStop(1, 'rgba(15, 20, 30, 0)');
          dCtx.fillStyle = grad;
          dCtx.beginPath();
          dCtx.ellipse(lx, ly + 4, r, Math.max(10, r * 0.3), 0, 0, Math.PI * 2);
          dCtx.fill();

          if (d.kind === 'crater') {
            dCtx.strokeStyle = 'rgba(30, 41, 59, 0.72)';
            dCtx.lineWidth = 2.5;
            dCtx.beginPath();
            dCtx.ellipse(lx, ly + 4, r * 0.72, Math.max(6, r * 0.2), 0, 0, Math.PI * 2);
            dCtx.stroke();
          }
        } else if (d.kind === 'wreck') {
          dCtx.save();
          dCtx.translate(lx, ly + 2);
          dCtx.fillStyle = 'rgba(9, 13, 22, 0.72)';
          dCtx.beginPath();
          dCtx.ellipse(0, 2, d.radius * 1.15, 11, 0, 0, Math.PI * 2);
          dCtx.fill();

          // Burnt-out twisted hull chassis scar
          dCtx.fillStyle = '#141a24';
          dCtx.strokeStyle = '#05070c';
          dCtx.lineWidth = 2.5;
          dCtx.beginPath();
          dCtx.moveTo(-d.radius * 0.7, 0);
          dCtx.lineTo(-d.radius * 0.52, -14);
          dCtx.lineTo(d.radius * 0.38, -11);
          dCtx.lineTo(d.radius * 0.68, 0);
          dCtx.closePath();
          dCtx.fill();
          dCtx.stroke();
          dCtx.restore();
        }
      }
      engine.pendingDecals = [];
    }

    if (drawToCtx) {
      ctx.drawImage(this.decalCanvas, 0, decalTopY);
    }
  }

  /** FX Layer 4a: Cast 10-frame directional dark shadow silhouettes away from explosion blasts */
  private drawDynamicBlastShadows(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    const blasts = engine.dynamicLights.filter((l) => l.isBlast);
    if (blasts.length === 0) return;

    ctx.save();
    for (const light of blasts) {
      const fade = Math.max(0, 1 - light.life / light.maxLife);
      if (fade <= 0.04) continue;
      ctx.fillStyle = `rgba(4, 7, 13, ${0.52 * fade})`;

      for (const u of engine.units) {
        if (!u.alive || u.kind === 'drone' || u.kind === 'chopper' || u.kind === 'fighter_jet') continue;
        const dx = u.x - light.x;
        const dist = Math.abs(dx);
        if (dist < 18 || dist > light.radius * 1.6) continue;
        const dir = dx >= 0 ? 1 : -1;
        const shadowLen = (1 - dist / (light.radius * 1.6)) * 68 + 18;
        const gy = engine.getGroundY(u.x);
        ctx.beginPath();
        ctx.moveTo(u.x - 10, gy + 2);
        ctx.lineTo(u.x + dir * shadowLen, gy + 8);
        ctx.lineTo(u.x + dir * (shadowLen * 0.72), gy - 2);
        ctx.closePath();
        ctx.fill();
      }

      for (const prop of engine.props) {
        const dx = prop.x - light.x;
        const dist = Math.abs(dx);
        if (dist < 16 || dist > light.radius * 1.5) continue;
        const dir = dx >= 0 ? 1 : -1;
        const shadowLen = (1 - dist / (light.radius * 1.5)) * 55 + 14;
        ctx.beginPath();
        ctx.moveTo(prop.x, prop.y + 2);
        ctx.lineTo(prop.x + dir * shadowLen, prop.y + 7);
        ctx.lineTo(prop.x + dir * (shadowLen * 0.68), prop.y - 3);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /** FX Layer 4b: Fast lighter-composited ground & air blooms on every muzzle flash & explosion */
  private drawDynamicGroundBlooms(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    if (engine.dynamicLights.length === 0) return;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const light of engine.dynamicLights) {
      const t = light.life / light.maxLife;
      const alpha = Math.max(0, 1 - t);
      if (alpha <= 0.02) continue;

      const r = light.radius * (light.isBlast ? 0.85 + t * 0.3 : 1);
      const grad = ctx.createRadialGradient(light.x, light.y, 4, light.x, light.y, r);
      grad.addColorStop(0, light.color);
      grad.addColorStop(0.42, light.isBlast ? 'rgba(255, 138, 35, 0.45)' : 'rgba(253, 224, 71, 0.35)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.globalAlpha = alpha * (light.isBlast ? 0.65 : 0.48);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(light.x, light.y, r, 0, Math.PI * 2);
      ctx.fill();

      // Elliptical ground bounce highlight beneath flash/blast
      const gy = engine.getGroundY(light.x);
      if (Math.abs(gy - light.y) < 180) {
        ctx.save();
        ctx.translate(light.x, gy + 4);
        ctx.scale(1.4, 0.34);
        const gGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, r * 0.9);
        gGrad.addColorStop(0, light.color);
        gGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.globalAlpha = alpha * (light.isBlast ? 0.55 : 0.32);
        ctx.fillStyle = gGrad;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  /** Style Pack Post-Pass: BORDERLANDS_INK | WAR_DOC_MUTED | BLOOD_DRAGON_NEON | FLIR_RECON */
  private applyStylePresetPostPass(
    ctx: CanvasRenderingContext2D,
    engine: BattleEngine,
    isBirdsEye: boolean,
  ): void {
    const preset = engine.stylePreset;

    if (preset === 'BORDERLANDS_INK') {
      const cw = ctx.canvas.width || CANVAS_W;
      const ch = ctx.canvas.height || CANVAS_H;
      // Comic halftone dot vignette accents in upper sky & corners (cached 16x16 pattern)
      if (!this.halftonePattern && typeof document !== 'undefined') {
        const hc = document.createElement('canvas');
        hc.width = 16;
        hc.height = 16;
        const hctx = hc.getContext('2d');
        if (hctx) {
          hctx.fillStyle = 'rgba(9, 13, 22, 0.24)';
          hctx.beginPath();
          hctx.arc(4, 4, 2.1, 0, Math.PI * 2);
          hctx.arc(12, 12, 2.1, 0, Math.PI * 2);
          hctx.fill();
          this.halftonePattern = ctx.createPattern(hc, 'repeat');
        }
      }
      if (this.halftonePattern) {
        ctx.save();
        ctx.globalAlpha = 0.34;
        ctx.fillStyle = this.halftonePattern;
        ctx.fillRect(0, 0, cw, 220);
        ctx.fillRect(0, ch - 200, cw, 200);
        ctx.restore();
      }
      return;
    }

    const cw = ctx.canvas.width || CANVAS_W;
    const ch = ctx.canvas.height || CANVAS_H;
    const isWide = cw > ch;
    const pivotY = isWide ? ch * 0.42 : CAMERA_PIVOT_Y;
    const renderZoom = engine.camera.zoom * (isWide ? (ch / 1920) * 1.4 : 1);

    if (preset === 'WAR_DOC_MUTED') {
      ctx.save();
      ctx.globalCompositeOperation = 'saturation';
      ctx.globalAlpha = 0.42;
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, cw, ch);

      // Warm tungsten/amber documentary highlight wash + soft film vignette
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(0, 0, cw, ch);

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      const docVig = ctx.createRadialGradient(
        cw * 0.5,
        ch * 0.48,
        Math.min(cw, ch) * 0.34,
        cw * 0.5,
        ch * 0.48,
        Math.max(cw, ch) * 0.58,
      );
      docVig.addColorStop(0, 'rgba(15, 23, 42, 0)');
      docVig.addColorStop(1, 'rgba(15, 23, 42, 0.44)');
      ctx.fillStyle = docVig;
      ctx.fillRect(0, 0, cw, ch);
      ctx.restore();
      return;
    }

    if (preset === 'BLOOD_DRAGON_NEON') {
      const cam = engine.camera;
      // Neon rim halos around active combat units
      ctx.save();
      ctx.translate(cw * 0.5 + cam.shakeX, pivotY + cam.shakeY);
      ctx.rotate(cam.shakeAngle);
      ctx.scale(renderZoom, renderZoom);
      ctx.translate(-cam.x, isBirdsEye ? -pivotY : -cam.y);
      ctx.globalCompositeOperation = 'lighter';
      for (const u of engine.units) {
        if (!u.alive) continue;
        const uy = isBirdsEye ? pivotY : u.y - 22;
        const rimColor = u.faction === 'blue' ? 'rgba(0, 245, 255, 0.24)' : 'rgba(255, 42, 133, 0.26)';
        ctx.fillStyle = rimColor;
        ctx.beginPath();
        ctx.ellipse(u.x, uy, 40 * u.scale, 24 * u.scale, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Subtle CRT scanlines + cyan/magenta rim vignette
      ctx.save();
      ctx.fillStyle = 'rgba(11, 3, 32, 0.24)';
      for (let sy = 0; sy < ch; sy += 5) {
        ctx.fillRect(0, sy, cw, 1.5);
      }
      const neonVig = ctx.createRadialGradient(
        cw * 0.5,
        ch * 0.46,
        Math.min(cw, ch) * 0.35,
        cw * 0.5,
        ch * 0.46,
        Math.max(cw, ch) * 0.58,
      );
      neonVig.addColorStop(0, 'rgba(11, 3, 32, 0)');
      neonVig.addColorStop(1, 'rgba(255, 42, 133, 0.18)');
      ctx.fillStyle = neonVig;
      ctx.fillRect(0, 0, cw, ch);
      ctx.restore();
      return;
    }

    if (preset === 'FLIR_RECON' && engine.opticsMode === 'TAC_COLOR') {
      const cam = engine.camera;
      // Amber + White-Hot thermal heat bloom around active engines/muzzles/units
      ctx.save();
      ctx.translate(cw * 0.5 + cam.shakeX, pivotY + cam.shakeY);
      ctx.rotate(cam.shakeAngle);
      ctx.scale(renderZoom, renderZoom);
      ctx.translate(-cam.x, isBirdsEye ? -pivotY : -cam.y);
      for (const u of engine.units) {
        if (!u.alive) continue;
        const uy = isBirdsEye ? pivotY : u.y - 18;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255, 176, 32, 0.34)';
        ctx.beginPath();
        ctx.ellipse(u.x, uy, 30 * u.scale, 18 * u.scale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
        ctx.beginPath();
        ctx.ellipse(u.x, uy, 14 * u.scale, 7 * u.scale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // Clean Recon Reticle HUD crosshairs & corner brackets
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 176, 32, 0.58)';
      ctx.lineWidth = 1.6;
      const rcx = cw * 0.5;
      const rcy = pivotY;
      ctx.beginPath();
      ctx.arc(rcx, rcy, 88, 0, Math.PI * 2);
      ctx.moveTo(rcx - 130, rcy);
      ctx.lineTo(rcx - 42, rcy);
      ctx.moveTo(rcx + 42, rcy);
      ctx.lineTo(rcx + 130, rcy);
      ctx.moveTo(rcx, rcy - 130);
      ctx.lineTo(rcx, rcy - 42);
      ctx.moveTo(rcx, rcy + 42);
      ctx.lineTo(rcx, rcy + 130);
      ctx.stroke();
      ctx.restore();
    }
  }

  /** FX Layer 1: Optics / Vision Mode (TAC_COLOR | FLIR_WHOT | NVG_GREEN) using fast Canvas2D compositing */
  private applyOpticsPostPass(
    ctx: CanvasRenderingContext2D,
    engine: BattleEngine,
    isBirdsEye: boolean
  ): void {
    const mode = engine.opticsMode;
    if (mode === 'TAC_COLOR') return;

    const cam = engine.camera;
    const cw = ctx.canvas.width || CANVAS_W;
    const ch = ctx.canvas.height || CANVAS_H;
    const isWide = cw > ch;
    const pivotY = isWide ? ch * 0.42 : CAMERA_PIVOT_Y;
    const renderZoom = cam.zoom * (isWide ? (ch / 1920) * 1.4 : 1);

    if (mode === 'FLIR_WHOT') {
      // 1. Cold #0a0e14 desaturated terrain/sky base (zero getImageData!)
      ctx.save();
      ctx.globalCompositeOperation = 'saturation';
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, cw, ch);

      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = '#243042';
      ctx.fillRect(0, 0, cw, ch);

      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(10, 14, 20, 0.32)';
      ctx.fillRect(0, 0, cw, ch);
      ctx.restore();

      // 2. White-Hot Thermal Overlays (#ffffff / #ffaa33) for hot engines, barrels, plumes, troops
      ctx.save();
      ctx.translate(cw * 0.5 + cam.shakeX, pivotY + cam.shakeY);
      ctx.rotate(cam.shakeAngle);
      ctx.scale(renderZoom, renderZoom);
      ctx.translate(-cam.x, isBirdsEye ? -pivotY : -cam.y);

      const getUnitY = (u: Unit): number => {
        if (!isBirdsEye) return u.y;
        if (u.kind === 'warship') return CAMERA_PIVOT_Y + ((u.id % 3) - 1) * 165;
        if (u.kind === 'tank_heavy' || u.kind === 'tank_light') return CAMERA_PIVOT_Y + ((u.id % 5) - 2) * 85;
        if (u.kind === 'nuclear_silo' || u.kind === 'sam_dome' || u.kind === 'coastal_battery') {
          return CAMERA_PIVOT_Y + (u.id % 2 === 0 ? -1 : 1) * 155;
        }
        return CAMERA_PIVOT_Y + (((u.id * 73) % 420) - 210);
      };

      const drawHotSpot = (hx: number, hy: number, rx: number, ry: number, rot = 0) => {
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(rot);
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255, 170, 51, 0.55)';
        ctx.beginPath();
        ctx.ellipse(0, 0, rx * 1.45, ry * 1.45, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      for (const u of engine.units) {
        if (!u.alive) continue;
        const uy = getUnitY(u);
        if (u.kind === 'tank_heavy' || u.kind === 'tank_light') {
          // Blazing rear engine deck + hot gun barrel
          drawHotSpot(u.x - u.facing * 32, isBirdsEye ? uy : uy - 30, 18, 10);
          const bAngle = isBirdsEye ? (u.facing === 1 ? 0 : Math.PI) : u.turretAngle;
          drawHotSpot(
            u.x + Math.cos(bAngle) * 38,
            (isBirdsEye ? uy : uy - 44) + Math.sin(bAngle) * 38,
            24,
            4.5,
            bAngle
          );
        } else if (u.kind === 'fighter_jet') {
          drawHotSpot(u.x - u.facing * 52, uy, 32, 9);
          drawHotSpot(u.x, uy, 16, 7);
        } else if (u.kind === 'chopper') {
          drawHotSpot(u.x - u.facing * 8, isBirdsEye ? uy : uy - 8, 22, 11);
        } else if (u.kind === 'warship') {
          drawHotSpot(u.x, isBirdsEye ? uy : uy - 16, 26, 9);
        } else if (u.kind === 'rifleman' || u.kind === 'paratrooper' || u.kind === 'rocket' || u.kind === 'mortar') {
          drawHotSpot(u.x, isBirdsEye ? uy : uy - 24, 9, isBirdsEye ? 9 : 18);
        } else {
          drawHotSpot(u.x, isBirdsEye ? uy : uy - 22, 16, 12);
        }
      }

      for (const f of engine.decoyFlares) {
        drawHotSpot(f.x, f.y, 12, 12);
      }

      for (const p of engine.projectiles) {
        if (!p.alive || this.isProjectileSuppressed(p, engine)) continue;
        const py = isBirdsEye ? CAMERA_PIVOT_Y + (((p.id * 53) % 240) - 120) : p.y;
        drawHotSpot(p.x, py, p.kind === 'bullet' ? 6 : 12, p.kind === 'bullet' ? 3 : 6);
      }

      for (const pt of engine.particles) {
        if (pt.kind !== 'fire' && pt.kind !== 'fire_core') continue;
        const py = isBirdsEye ? CAMERA_PIVOT_Y + (((Math.round(pt.x) * 13) % 220) - 110) : pt.y;
        const t = pt.life / pt.maxLife;
        const r = Math.max(4, (pt.size + (pt.endSize - pt.size) * t) * 0.9);
        drawHotSpot(pt.x, py, r, r);
      }

      ctx.restore();

      // Subtle FLIR reticle polarity header (faded during close-ups for 15%+ breathing room)
      ctx.save();
      ctx.globalAlpha = this.isZoomedCloseUp(engine) ? 0.28 : 1;
      ctx.fillStyle = 'rgba(10, 14, 20, 0.72)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.fillRect(cw - 224, 142, 184, 30);
      ctx.strokeRect(cw - 224, 142, 184, 30);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('FLIR // WHOT', cw - 132, 157);
      ctx.restore();
      return;
    }

    if (mode === 'NVG_GREEN') {
      // 1. Phosphor green #071a0c / #39ff14 night-vision grade
      ctx.save();
      ctx.globalCompositeOperation = 'saturation';
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, cw, ch);

      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = '#071a0c';
      ctx.fillRect(0, 0, cw, ch);

      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = '#39ff14';
      ctx.fillRect(0, 0, cw, ch);

      // 2. Cached 128x128 procedural NVG grain pattern shifted per frame (zero pixel loops)
      if (!this.nvgNoisePattern && typeof document !== 'undefined') {
        this.nvgNoiseCanvas = document.createElement('canvas');
        this.nvgNoiseCanvas.width = 128;
        this.nvgNoiseCanvas.height = 128;
        const nCtx = this.nvgNoiseCanvas.getContext('2d');
        if (nCtx) {
          for (let i = 0; i < 620; i++) {
            const gx = (i * 53) % 128;
            const gy = (i * 97) % 128;
            nCtx.fillStyle = i % 2 === 0 ? 'rgba(57, 255, 20, 0.24)' : 'rgba(4, 16, 8, 0.35)';
            nCtx.fillRect(gx, gy, 2, 2);
          }
          this.nvgNoisePattern = ctx.createPattern(this.nvgNoiseCanvas, 'repeat');
        }
      }
      if (this.nvgNoisePattern) {
        const shiftX = (engine.scenarioElapsed * 170) % 128;
        const shiftY = (engine.scenarioElapsed * 230) % 128;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = 0.52;
        ctx.translate(shiftX, shiftY);
        ctx.fillStyle = this.nvgNoisePattern;
        ctx.fillRect(-128, -128, cw + 256, ch + 256);
        ctx.restore();
      }

      // 3. Subtle CRT phosphor scanlines
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(4, 12, 6, 0.2)';
      for (let sy = 0; sy < ch; sy += 6) {
        ctx.fillRect(0, sy, cw, 2);
      }

      // 4. Circular NVG tube goggle vignette (widened during close-ups for 15%+ breathing room)
      const zoomedClose = this.isZoomedCloseUp(engine);
      const vig = ctx.createRadialGradient(
        cw * 0.5,
        ch * 0.44,
        Math.min(cw, ch) * (zoomedClose ? 0.45 : 0.33),
        cw * 0.5,
        ch * 0.44,
        Math.max(cw, ch) * (zoomedClose ? 0.62 : 0.52)
      );
      vig.addColorStop(0, 'rgba(7, 26, 12, 0)');
      vig.addColorStop(0.75, `rgba(5, 16, 8, ${zoomedClose ? 0.26 : 0.48})`);
      vig.addColorStop(1, `rgba(2, 6, 4, ${zoomedClose ? 0.65 : 0.96})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, cw, ch);

      // NVG telemetry badge
      ctx.globalAlpha = zoomedClose ? 0.28 : 1;
      ctx.fillStyle = 'rgba(4, 14, 7, 0.8)';
      ctx.strokeStyle = 'rgba(57, 255, 20, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.fillRect(cw - 224, 142, 184, 30);
      ctx.strokeRect(cw - 224, 142, 184, 30);
      ctx.fillStyle = '#39ff14';
      ctx.font = 'bold 15px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('NVG // GEN-3', cw - 132, 157);
      ctx.restore();
    }
  }

  /** FX Layer 3: 0.8s 2D X-Ray Armor Penetration Cutaway over SHELL_FOLLOW_CAM target */
  private drawXRayCutaway(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    const xr = engine.xrayPenetration;
    if (!xr.active) return;

    const p = Math.min(1, xr.timer / xr.duration);
    const fade = p > 0.85 ? Math.max(0, 1 - (p - 0.85) / 0.15) : 1;

    const boxW = 580;
    const boxH = 290;
    const bx = CANVAS_W * 0.5 - boxW * 0.5;
    const by = 228;

    ctx.save();
    ctx.globalAlpha = fade;

    // X-Ray Frame Panel
    ctx.fillStyle = 'rgba(7, 11, 20, 0.94)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 10);
    ctx.fill();
    ctx.stroke();

    // Header Bar
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.fillRect(bx + 4, by + 4, boxW - 8, 34);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('X-RAY // APFSDS PENETRATION', bx + 16, by + 21);

    ctx.fillStyle = p > 0.55 ? '#ff6a00' : '#fbbf24';
    ctx.textAlign = 'right';
    ctx.fillText(
      p < 0.25 ? 'ARMOR IMPACT' : p < 0.58 ? 'SPALL // AMMO CAROUSEL' : 'COOK-OFF DETONATION',
      bx + boxW - 16,
      by + 21
    );

    const cx = bx + boxW * 0.5;
    const cy = by + 178;

    // Turret Ring & Popping Turret Silhouette (pops off at p >= 0.55)
    const turretLift = p > 0.55 ? Math.pow((p - 0.55) / 0.45, 1.3) * 86 : 0;
    const turretTilt = p > 0.55 ? ((p - 0.55) / 0.45) * 0.52 : 0;
    ctx.save();
    ctx.translate(cx + 15, cy - 36 - turretLift);
    ctx.rotate(turretTilt);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.72)';
    ctx.fillStyle = 'rgba(30, 41, 59, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-78, 12);
    ctx.lineTo(-56, -24);
    ctx.lineTo(44, -24);
    ctx.lineTo(82, 4);
    ctx.lineTo(72, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(72, -14, 78, 9);
    ctx.strokeRect(72, -14, 78, 9);
    ctx.restore();

    // Tank Hull X-Ray Silhouette
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 165, cy + 48);
    ctx.lineTo(cx - 140, cy - 22);
    ctx.lineTo(cx + 118, cy - 22);
    ctx.lineTo(cx + 168, cy + 16);
    ctx.lineTo(cx + 146, cy + 48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sloped Composite Armor Plate (Left Glacis)
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 152, cy + 32);
    ctx.lineTo(cx - 118, cy - 24);
    ctx.lineTo(cx - 98, cy - 20);
    ctx.lineTo(cx - 132, cy + 36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ammo Rack Carousel inside Hull
    const rackX = cx + 22;
    const rackY = cy + 14;
    const ammoHit = p >= 0.36;
    ctx.fillStyle = ammoHit ? '#ff6a00' : 'rgba(251, 191, 36, 0.22)';
    ctx.strokeStyle = ammoHit ? '#ffffff' : '#fbbf24';
    ctx.lineWidth = 2.5;
    ctx.fillRect(rackX - 36, rackY - 14, 72, 28);
    ctx.strokeRect(rackX - 36, rackY - 14, 72, 28);
    ctx.fillStyle = ammoHit ? '#ffffff' : '#fbbf24';
    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('AMMO RACK', rackX, rackY + 26);

    // Tungsten APFSDS Dart punching through sloped plate
    const dartX = cx - 235 + Math.min(1, p / 0.48) * 285;
    const dartY = cy + 6;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(dartX - 46, dartY);
    ctx.lineTo(dartX + 18, dartY);
    ctx.stroke();
    ctx.fillStyle = '#ff6a00';
    ctx.beginPath();
    ctx.moveTo(dartX + 18, dartY - 5);
    ctx.lineTo(dartX + 34, dartY);
    ctx.lineTo(dartX + 18, dartY + 5);
    ctx.closePath();
    ctx.fill();

    // Bright #ff6a00 Armor Penetration Breach Glow + Spall Cone
    if (p >= 0.16) {
      ctx.fillStyle = '#ff6a00';
      ctx.beginPath();
      ctx.arc(cx - 118, cy + 6, 9 + Math.sin(p * 30) * 2, 0, Math.PI * 2);
      ctx.fill();

      for (const sp of xr.spall) {
        const sx = cx - 94 + sp.x;
        const sy = cy + 6 + sp.y;
        ctx.fillStyle = '#ff6a00';
        ctx.beginPath();
        ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
      }
    }

    // Ammo Cook-off Fireball bursting through turret ring
    if (p >= 0.5) {
      const fbT = (p - 0.5) / 0.5;
      const r = 24 + fbT * 68;
      const grad = ctx.createRadialGradient(rackX, rackY - 12, 4, rackX, rackY - 12, r);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, '#ff9e1b');
      grad.addColorStop(0.8, '#ff6a00');
      grad.addColorStop(1, 'rgba(255, 106, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(rackX, rackY - 12, r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  /** FX Layer 6: Diegetic EW Jamming & Signal Corruption during SAM saturation / EMP / Nuke Act 4 */
  private drawEwJammingOverlay(ctx: CanvasRenderingContext2D, engine: BattleEngine): void {
    if (engine.ewJamTimer <= 0) return;

    const zoomedClose = this.isZoomedCloseUp(engine);
    const strength = Math.min(1, engine.ewJamTimer / 0.65) * (zoomedClose ? 0.35 : 1);
    const t = engine.scenarioElapsed * 28;
    ctx.save();

    // 1. Horizontal scanline tear slices using fast canvas self-copy
    const sliceCount = zoomedClose ? 2 : 4;
    for (let i = 0; i < sliceCount; i++) {
      const sy = Math.floor(((Math.sin(t * 1.7 + i * 2.4) * 0.5 + 0.5) * (CANVAS_H - 180)) + 80);
      const sh = 10 + (i % 3) * 8;
      const shiftX = Math.sin(t * 3.1 + i * 5) * (16 * strength);
      ctx.drawImage(ctx.canvas, 0, sy, CANVAS_W, sh, shiftX, sy, CANVAS_W, sh);
    }

    // 2. Dead pixel blocks (reduced on close-ups to avoid obscuring focal subject)
    const pixelCount = zoomedClose ? 3 : 10;
    for (let i = 0; i < pixelCount; i++) {
      const px = Math.floor(((Math.sin(t * 2.3 + i * 4.1) * 0.5 + 0.5) * (CANVAS_W - 60)) + 20);
      const py = Math.floor(((Math.cos(t * 1.9 + i * 3.3) * 0.5 + 0.5) * (CANVAS_H - 360)) + 160);
      ctx.fillStyle =
        i % 3 === 0 ? 'rgba(56, 189, 248, 0.72)' : i % 3 === 1 ? 'rgba(255, 42, 42, 0.7)' : '#05070c';
      ctx.fillRect(px, py, 14 + (i % 4) * 10, 6 + (i % 2) * 5);
    }

    // 3. Flickering [LINK DEGRADED // -14 dB] HUD Warning
    if (Math.sin(t * 2.2) > -0.35) {
      ctx.globalAlpha = zoomedClose ? 0.28 : 1;
      const bx = CANVAS_W - 318;
      const by = 186;
      ctx.fillStyle = 'rgba(9, 13, 22, 0.85)';
      ctx.strokeStyle = '#ff2a2a';
      ctx.lineWidth = 2;
      ctx.fillRect(bx, by, 278, 32);
      ctx.strokeRect(bx, by, 278, 32);
      ctx.fillStyle = '#fca5a5';
      ctx.font = 'bold 15px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('[LINK DEGRADED // -14 dB]', bx + 139, by + 16);
    }

    ctx.restore();
  }
}

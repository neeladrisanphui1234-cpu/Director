import { invokeExternalLayer } from './adapter';
import {
  computeCameraModeBlend,
  computeTransitionCut,
  drawCutChromaticAberration,
  drawMultiStageImpactBurst,
  drawVelocityTrail,
  resetCanvasState,
} from './effects';
import { clampVisualY, resolveSafeLayout, stageToPx } from './layout';
import {
  drawAtmosphericBackdrop,
  drawDirectionalRim,
  drawGroundedContactShadow,
  drawVignetteAndGrain,
  resolvePalette,
} from './lighting';
import {
  computeDampedSpringShake,
  computeIntercept,
  computeMomentumDebris,
  createSeededRng,
  evaluateProjectileOnIntercept,
  isEntityIntactAtTime,
  sampleTargetMotion,
  type ProjectileEvaluation,
} from './physics';
import type {
  AccentTone,
  EngineDepthLayer,
  EntitySpec,
  InterceptEvent,
  LayerSpec,
  RenderFrameDiagnostics,
  ResolvedLayout,
  RimLightTone,
  ScenePaletteSpec,
  SceneSpec,
  ViewportSpec,
} from './types';

function toneColor(tone: AccentTone | undefined, palette: ScenePaletteSpec): string {
  if (tone === 'cyan') return palette.accentFriendly;
  if (tone === 'crimson') return palette.accentHostile;
  if (tone === 'amber') return palette.accentTelemetry;
  return '#CBD5E1';
}

function factionAccent(faction: EntitySpec['faction'], palette: ScenePaletteSpec): string {
  if (faction === 'friendly') return palette.accentFriendly;
  if (faction === 'hostile') return palette.accentHostile;
  return palette.accentTelemetry;
}

function depthParallaxScale(depth: EngineDepthLayer, override?: number): number {
  if (typeof override === 'number') return override;
  if (depth === 'far') return 0.25;
  if (depth === 'mid') return 0.62;
  return 1.0;
}

/**
 * Deterministic terrain silhouette path generator (strictly bounded inside visualStage y <= 0.60).
 */
function buildTerrainProfilePoints(
  profile: Extract<LayerSpec, { kind: 'terrain' }>['profile'],
  depth: EngineDepthLayer,
  layout: ResolvedLayout,
  seed: number,
  reliefNorm = 0.14,
): Array<{ x: number; y: number }> {
  const { width, height, groundBaselineY } = layout.visualStage;
  const rng = createSeededRng(seed ^ (depth === 'far' ? 101 : depth === 'mid' ? 202 : 303));
  const steps = 28;
  const pts: Array<{ x: number; y: number }> = [];
  const depthScale = depth === 'far' ? 1.15 : depth === 'mid' ? 0.85 : 0.45;
  const amp = height * reliefNorm * depthScale;

  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = u * width;
    let y = groundBaselineY;

    if (profile === 'mountain_bowl') {
      // Dramatic amphitheater mountain bowl (10,000 -> 18,000 ft flank peaks with central valley bowl)
      const bowl = Math.pow(Math.abs(u - 0.5) * 2, 1.65); // high flanks, flat lower center bowl
      const ridgeJagged =
        Math.sin(u * Math.PI * 5.2 + (depth === 'far' ? 0.4 : 1.7)) * 0.18 +
        Math.sin(u * Math.PI * 13.0 + rng() * 0.55) * 0.08 +
        (rng() - 0.5) * 0.06;
      const baseOffset = depth === 'far' ? -height * 0.14 : depth === 'mid' ? -height * 0.05 : height * 0.02;
      y = groundBaselineY + baseOffset - bowl * amp * 1.45 - Math.max(0, ridgeJagged) * amp;
      // Keep central bowl valley cleanly anchored near groundBaselineY for grounded targets
      if (depth === 'fg' && u > 0.24 && u < 0.76) {
        y = groundBaselineY + (rng() - 0.5) * 3.5 * layout.unitScale;
      }
    } else if (profile === 'flat_steppe') {
      if (depth === 'fg') {
        // Strictly flat ground baseline for ground-locked EW trucks, bunkers & radar dishes
        y = groundBaselineY;
      } else {
        const roll = Math.sin(u * Math.PI * 3.5 + (depth === 'far' ? 0.2 : 1.4)) * 0.35 + (rng() - 0.5) * 0.2;
        const baseY = depth === 'far' ? groundBaselineY - height * 0.07 : groundBaselineY - height * 0.025;
        y = baseY - roll * amp * 0.45;
      }
    } else if (profile === 'urban_ridge') {
      if (depth === 'fg') {
        y = groundBaselineY;
      } else {
        const blockH = (0.2 + rng() * 0.8) * amp * (depth === 'far' ? 0.9 : 0.65);
        y = groundBaselineY - blockH;
      }
    } else {
      // orbital_curvature: smooth planetary Earth limb
      const curve = Math.pow((u - 0.5) * 2, 2) * height * 0.14;
      const limbBase = height * (depth === 'far' ? 0.78 : depth === 'mid' ? 0.84 : 0.91);
      y = limbBase + curve;
    }

    pts.push({ x, y: clampVisualY(y, layout, 2) });
  }
  return pts;
}

function drawTerrainLayer(
  ctx: CanvasRenderingContext2D,
  layer: Extract<LayerSpec, { kind: 'terrain' }>,
  layout: ResolvedLayout,
  palette: ScenePaletteSpec,
  seed: number,
  keyAngleDeg: number,
): void {
  const { width, maxY } = layout.visualStage;
  const pts = buildTerrainProfilePoints(
    layer.profile,
    layer.depth,
    layout,
    seed,
    layer.reliefNorm,
  );
  if (pts.length < 2) return;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, maxY);
  for (let i = 0; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.lineTo(width, maxY);
  ctx.closePath();

  const fillTop =
    layer.depth === 'far'
      ? palette.terrainFar
      : layer.depth === 'mid'
        ? palette.terrainMid
        : palette.terrainFg;

  const grad = ctx.createLinearGradient(0, Math.min(...pts.map((p) => p.y)), 0, maxY);
  if (layer.profile === 'orbital_curvature') {
    grad.addColorStop(0, '#133154');
    grad.addColorStop(0.18, '#0B1B30');
    grad.addColorStop(1, '#040912');
  } else {
    grad.addColorStop(0, fillTop);
    grad.addColorStop(1, '#04070D');
  }
  ctx.fillStyle = grad;
  ctx.fill();

  // Crisp 1-1.5px directional ridge rim highlight
  const rimTone: RimLightTone = layer.profile === 'orbital_curvature' ? 'cool' : 'steel';
  drawDirectionalRim(
    ctx,
    () => {
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
    },
    rimTone,
    keyAngleDeg,
    layer.profile === 'orbital_curvature' ? 2.1 * layout.unitScale : 1.35 * layout.unitScale,
  );

  // Ground baseline surveyor tick track on foreground steppe/bowl floor
  if (layer.depth === 'fg' && layer.profile !== 'orbital_curvature') {
    const gy = layout.visualStage.groundBaselineY;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
    ctx.lineWidth = Math.max(1, 1.2 * layout.unitScale);
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }

  // Elevation contour grid & altitude marker callouts (e.g., 10,000 -> 18,000 FT)
  if (layer.showContours && layer.depth !== 'fg') {
    ctx.strokeStyle = 'rgba(44, 232, 245, 0.08)';
    ctx.lineWidth = 1;
    for (let row = 1; row <= 3; row++) {
      const offset = row * 24 * layout.unitScale;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, clampVisualY(pts[0].y + offset, layout));
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, clampVisualY(pts[i].y + offset, layout));
      }
      ctx.stroke();
    }
  }

  if (layer.elevationMarkers && layer.elevationMarkers.length > 0) {
    ctx.font = `600 ${Math.round(18 * layout.unitScale)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textBaseline = 'middle';
    for (const marker of layer.elevationMarkers) {
      const mp = stageToPx(marker.normX, marker.normY, layout);
      ctx.strokeStyle = 'rgba(245, 197, 66, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(mp.x - 16 * layout.unitScale, mp.y);
      ctx.lineTo(mp.x + 8 * layout.unitScale, mp.y);
      ctx.stroke();

      ctx.fillStyle = palette.accentTelemetry;
      ctx.textAlign = 'left';
      ctx.fillText(marker.label, mp.x + 12 * layout.unitScale, mp.y);
    }
  }

  ctx.restore();
}

function drawTacticalDiagramLayer(
  ctx: CanvasRenderingContext2D,
  layer: Extract<LayerSpec, { kind: 'tactical_diagram' }>,
  scene: SceneSpec,
  layout: ResolvedLayout,
  palette: ScenePaletteSpec,
  tSec: number,
  interceptEvals: Map<string, ProjectileEvaluation>,
): void {
  const { width, height, groundBaselineY } = layout.visualStage;
  const uScale = layout.unitScale;
  const isEwBlackoutActive =
    typeof layer.ewBlackoutAtSec === 'number' && tSec >= layer.ewBlackoutAtSec;

  ctx.save();

  // Subtle tactical coordinate grid
  if (layer.showGrid) {
    const step = (layer.gridSpacingPx ?? 90) * uScale;
    ctx.strokeStyle = isEwBlackoutActive
      ? 'rgba(226, 62, 62, 0.08)'
      : 'rgba(44, 232, 245, 0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = step; x < width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = step; y < height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
  }

  // Orbital trajectory arcs & range rings for active entities
  if (layer.showRangeRings) {
    for (const entity of scene.entities) {
      if (entity.motion.kind === 'orbital_arc') {
        const c = stageToPx(entity.motion.cx, entity.motion.cy, layout);
        const rx = entity.motion.rx * width;
        const ry = entity.motion.ry * height;
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(entity.motion.tiltRad ?? 0);
        ctx.strokeStyle = 'rgba(44, 232, 245, 0.24)';
        ctx.lineWidth = 1.2 * uScale;
        ctx.setLineDash([7 * uScale, 7 * uScale]);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // Predicted intercept convergence arc + reticle lock diamond
  if (layer.showTrajectoryPreview) {
    for (const ic of scene.intercepts) {
      const ev = interceptEvals.get(ic.id);
      if (!ev) continue;
      const { launchPx, controlPx, targetPxAtImpact } = ev.solution;

      // Dashed predicted corridor prior to impact
      if (tSec < ic.tImpact + 0.35) {
        const fade = tSec < ic.tImpact ? 1 : Math.max(0, 1 - (tSec - ic.tImpact) / 0.35);
        ctx.save();
        ctx.globalAlpha = 0.42 * fade;
        ctx.strokeStyle = ic.empBlackout ? palette.accentTelemetry : palette.accentHostile;
        ctx.lineWidth = 1.3 * uScale;
        ctx.setLineDash([6 * uScale, 6 * uScale]);
        ctx.beginPath();
        ctx.moveTo(launchPx.x, launchPx.y);
        ctx.quadraticCurveTo(controlPx.x, controlPx.y, targetPxAtImpact.x, targetPxAtImpact.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Crisp target convergence reticle at predicted impact coordinates
        const r = 13 * uScale;
        ctx.strokeStyle = palette.accentTelemetry;
        ctx.lineWidth = 1.4 * uScale;
        ctx.beginPath();
        ctx.moveTo(targetPxAtImpact.x, targetPxAtImpact.y - r);
        ctx.lineTo(targetPxAtImpact.x + r, targetPxAtImpact.y);
        ctx.lineTo(targetPxAtImpact.x, targetPxAtImpact.y + r);
        ctx.lineTo(targetPxAtImpact.x - r, targetPxAtImpact.y);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // Ground EW Blackout signal static interference band when triggered
  if (isEwBlackoutActive && typeof layer.ewBlackoutAtSec === 'number') {
    const dt = tSec - layer.ewBlackoutAtSec;
    const bandAlpha = Math.min(0.28, 0.08 + 0.2 * Math.exp(-dt * 1.4));
    const rng = createSeededRng(scene.seed ^ Math.floor(tSec * 24));
    ctx.fillStyle = `rgba(226, 62, 62, ${bandAlpha.toFixed(3)})`;
    for (let i = 0; i < 6; i++) {
      const sy = rng() * groundBaselineY;
      const sh = (2 + rng() * 5) * uScale;
      ctx.fillRect(0, sy, width, sh);
    }
  }

  // Left-aligned subtle tactical sector title
  if (layer.sectorTitle) {
    ctx.font = `700 ${Math.round(17 * uScale)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillStyle = isEwBlackoutActive ? palette.accentHostile : 'rgba(148, 163, 184, 0.72)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(layer.sectorTitle, 36 * uScale, 28 * uScale);
  }

  ctx.restore();
}

/**
 * Draws crisp 2.5D beveled vector silhouettes for every supported EntityArchetype.
 * Zero blurry glow spam; subtle directional rim highlight only.
 */
function drawEntitySilhouette(
  ctx: CanvasRenderingContext2D,
  entity: EntitySpec,
  x: number,
  y: number,
  headingRad: number,
  palette: ScenePaletteSpec,
  layout: ResolvedLayout,
  tSec: number,
  keyAngleDeg: number,
  isEwBlackout: boolean,
): void {
  const s = (entity.scale ?? 1) * layout.unitScale;
  const accent = factionAccent(entity.faction, palette);
  const rimTone: RimLightTone =
    entity.rimTone ?? (entity.faction === 'friendly' ? 'cool' : entity.faction === 'hostile' ? 'warm' : 'steel');

  // Optional ground radar sweep cone behind/above radar dishes & EW trucks
  if (entity.radarSweep?.enabled) {
    const killedBySelf =
      typeof entity.radarSweep.disabledAfterSec === 'number' &&
      tSec >= entity.radarSweep.disabledAfterSec;
    const sweepActive = !killedBySelf && !isEwBlackout;
    if (sweepActive) {
      const rpm = entity.radarSweep.rpm ?? 14;
      const angle = ((tSec * rpm * Math.PI * 2) / 60) % (Math.PI * 2);
      const radius = (entity.radarSweep.rangeNorm ?? 0.34) * layout.visualStage.width;
      const halfCone = entity.radarSweep.beamHalfAngleRad ?? 0.24;
      // Sweep tilted upward into tactical airspace (-PI to 0)
      const sweepDir = -Math.PI * 0.5 + Math.sin(angle) * (Math.PI * 0.36);

      ctx.save();
      const coneGrad = ctx.createRadialGradient(x, y - 34 * s, 6 * s, x, y - 34 * s, radius);
      coneGrad.addColorStop(0, `${accent}55`);
      coneGrad.addColorStop(0.6, `${accent}1A`);
      coneGrad.addColorStop(1, `${accent}00`);
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(x, y - 34 * s);
      ctx.arc(x, y - 34 * s, radius, sweepDir - halfCone, sweepDir + halfCone);
      ctx.closePath();
      ctx.fill();

      // Leading edge beam crisp stroke
      ctx.strokeStyle = `${accent}AA`;
      ctx.lineWidth = 1.4 * layout.unitScale;
      ctx.beginPath();
      ctx.moveTo(x, y - 34 * s);
      ctx.lineTo(
        x + Math.cos(sweepDir) * radius,
        y - 34 * s + Math.sin(sweepDir) * radius,
      );
      ctx.stroke();
      ctx.restore();
    } else if (isEwBlackout) {
      // Static signal-loss X marker above disabled radar asset
      ctx.save();
      ctx.strokeStyle = palette.accentHostile;
      ctx.lineWidth = 2.2 * layout.unitScale;
      const mx = x;
      const my = y - 54 * s;
      ctx.beginPath();
      ctx.moveTo(mx - 10 * s, my - 10 * s);
      ctx.lineTo(mx + 10 * s, my + 10 * s);
      ctx.moveTo(mx + 10 * s, my - 10 * s);
      ctx.lineTo(mx - 10 * s, my + 10 * s);
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.save();
  ctx.translate(x, y);

  switch (entity.archetype) {
    case 'satellite': {
      ctx.rotate(headingRad * 0.35 - 0.18);
      // Solar wing panels (left/right beveled dark slate + cyan photovoltaic ribs)
      ctx.fillStyle = '#182A42';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.2 * s;
      ctx.fillRect(-58 * s, -9 * s, 38 * s, 18 * s);
      ctx.fillRect(20 * s, -9 * s, 38 * s, 18 * s);
      ctx.strokeRect(-58 * s, -9 * s, 38 * s, 18 * s);
      ctx.strokeRect(20 * s, -9 * s, 38 * s, 18 * s);

      // Core bus chassis
      const bodyGrad = ctx.createLinearGradient(0, -14 * s, 0, 14 * s);
      bodyGrad.addColorStop(0, '#5B6B7F');
      bodyGrad.addColorStop(1, '#1F2937');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.rect(-18 * s, -13 * s, 36 * s, 26 * s);
      ctx.fill();

      drawDirectionalRim(
        ctx,
        () => {
          ctx.moveTo(-18 * s, -13 * s);
          ctx.lineTo(18 * s, -13 * s);
          ctx.lineTo(18 * s, 13 * s);
        },
        rimTone,
        keyAngleDeg,
        1.5 * s,
      );

      // Telemetry optical sensor dish
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, 15 * s, 4.2 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'asat_kv':
    case 'sam_missile':
    case 'lgb_bomb': {
      ctx.rotate(headingRad);
      const len = entity.archetype === 'lgb_bomb' ? 34 * s : 42 * s;
      const halfW = entity.archetype === 'lgb_bomb' ? 7.5 * s : 5.5 * s;

      // Dark titanium body cone
      const hullGrad = ctx.createLinearGradient(0, -halfW, 0, halfW);
      hullGrad.addColorStop(0, '#CBD5E1');
      hullGrad.addColorStop(0.55, '#475569');
      hullGrad.addColorStop(1, '#1E293B');
      ctx.fillStyle = hullGrad;
      ctx.beginPath();
      ctx.moveTo(len * 0.6, 0);
      ctx.lineTo(len * 0.15, -halfW);
      ctx.lineTo(-len * 0.45, -halfW);
      ctx.lineTo(-len * 0.55, -halfW * 1.9);
      ctx.lineTo(-len * 0.35, -halfW);
      ctx.lineTo(-len * 0.45, halfW);
      ctx.lineTo(-len * 0.55, halfW * 1.9);
      ctx.lineTo(-len * 0.35, halfW);
      ctx.lineTo(len * 0.15, halfW);
      ctx.closePath();
      ctx.fill();

      // Seeker nose accent band
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(len * 0.6, 0);
      ctx.lineTo(len * 0.34, -halfW * 0.62);
      ctx.lineTo(len * 0.34, halfW * 0.62);
      ctx.closePath();
      ctx.fill();

      drawDirectionalRim(
        ctx,
        () => {
          ctx.moveTo(-len * 0.45, -halfW);
          ctx.lineTo(len * 0.15, -halfW);
          ctx.lineTo(len * 0.6, 0);
        },
        rimTone,
        keyAngleDeg,
        1.4 * s,
      );
      break;
    }

    case 'fighter_jet':
    case 'ew_jammer_drone': {
      ctx.rotate(headingRad);
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(32 * s, 0);
      ctx.lineTo(6 * s, -6 * s);
      ctx.lineTo(-18 * s, -26 * s);
      ctx.lineTo(-26 * s, -26 * s);
      ctx.lineTo(-16 * s, -5 * s);
      ctx.lineTo(-30 * s, -4 * s);
      ctx.lineTo(-30 * s, 4 * s);
      ctx.lineTo(-16 * s, 5 * s);
      ctx.lineTo(-26 * s, 26 * s);
      ctx.lineTo(-18 * s, 26 * s);
      ctx.lineTo(6 * s, 6 * s);
      ctx.closePath();
      ctx.fill();

      // Canopy strip
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.ellipse(11 * s, 0, 8 * s, 2.8 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      drawDirectionalRim(
        ctx,
        () => {
          ctx.moveTo(32 * s, 0);
          ctx.lineTo(6 * s, -6 * s);
          ctx.lineTo(-18 * s, -26 * s);
        },
        rimTone,
        keyAngleDeg,
        1.3 * s,
      );
      break;
    }

    case 'ew_radar_truck': {
      // Strictly grounded chassis (y = 0 is bottom of tires on groundBaselineY)
      // Tires anchored right at y = 0
      const wheelX = [-32 * s, -12 * s, 14 * s, 32 * s];
      ctx.fillStyle = '#0F172A';
      for (const wx of wheelX) {
        ctx.beginPath();
        ctx.arc(wx, -7 * s, 7 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 1.2 * s;
        ctx.stroke();
      }
      // Armored cab & EW equipment shelter
      const bodyGrad = ctx.createLinearGradient(0, -34 * s, 0, -12 * s);
      bodyGrad.addColorStop(0, '#475569');
      bodyGrad.addColorStop(1, '#1E293B');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(-42 * s, -12 * s);
      ctx.lineTo(-42 * s, -32 * s);
      ctx.lineTo(14 * s, -32 * s);
      ctx.lineTo(18 * s, -26 * s);
      ctx.lineTo(38 * s, -26 * s);
      ctx.lineTo(44 * s, -16 * s);
      ctx.lineTo(44 * s, -12 * s);
      ctx.closePath();
      ctx.fill();

      // Rotating phased-array mast atop shelter
      const dishTilt = isEwBlackout ? 0.45 : Math.sin(tSec * 2.2) * 0.25;
      ctx.save();
      ctx.translate(-14 * s, -38 * s);
      ctx.rotate(dishTilt);
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = isEwBlackout ? palette.accentHostile : accent;
      ctx.lineWidth = 1.6 * s;
      ctx.fillRect(-16 * s, -12 * s, 32 * s, 10 * s);
      ctx.strokeRect(-16 * s, -12 * s, 32 * s, 10 * s);
      ctx.restore();

      drawDirectionalRim(
        ctx,
        () => {
          ctx.moveTo(-42 * s, -32 * s);
          ctx.lineTo(14 * s, -32 * s);
          ctx.lineTo(38 * s, -26 * s);
        },
        rimTone,
        keyAngleDeg,
        1.5 * s,
      );
      break;
    }

    case 'command_bunker': {
      // Ground-anchored sloped reinforced concrete casemate (y = 0 bottom)
      const bunkerGrad = ctx.createLinearGradient(0, -40 * s, 0, 0);
      bunkerGrad.addColorStop(0, '#475569');
      bunkerGrad.addColorStop(0.55, '#273244');
      bunkerGrad.addColorStop(1, '#111827');
      ctx.fillStyle = bunkerGrad;
      ctx.beginPath();
      ctx.moveTo(-58 * s, 0);
      ctx.lineTo(-42 * s, -34 * s);
      ctx.lineTo(38 * s, -34 * s);
      ctx.lineTo(58 * s, 0);
      ctx.closePath();
      ctx.fill();

      // Armored aperture slit
      ctx.fillStyle = isEwBlackout ? palette.accentHostile : accent;
      ctx.fillRect(-26 * s, -21 * s, 52 * s, 4.5 * s);

      // Roof comms mast
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath();
      ctx.moveTo(16 * s, -34 * s);
      ctx.lineTo(16 * s, -54 * s);
      ctx.stroke();

      drawDirectionalRim(
        ctx,
        () => {
          ctx.moveTo(-58 * s, 0);
          ctx.lineTo(-42 * s, -34 * s);
          ctx.lineTo(38 * s, -34 * s);
        },
        rimTone,
        keyAngleDeg,
        1.5 * s,
      );
      break;
    }

    case 'radar_dish': {
      // Grounded concrete plinth + lattice tower + dish reflector
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-22 * s, -10 * s, 44 * s, 10 * s);

      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.moveTo(-12 * s, -10 * s);
      ctx.lineTo(-5 * s, -44 * s);
      ctx.lineTo(5 * s, -44 * s);
      ctx.lineTo(12 * s, -10 * s);
      ctx.moveTo(-9 * s, -26 * s);
      ctx.lineTo(9 * s, -26 * s);
      ctx.stroke();

      const osc = isEwBlackout ? 0.65 : -0.45 + Math.sin(tSec * 1.4) * 0.35;
      ctx.save();
      ctx.translate(0, -48 * s);
      ctx.rotate(osc);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 3.2 * s;
      ctx.beginPath();
      ctx.arc(0, 0, 20 * s, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();

      ctx.strokeStyle = isEwBlackout ? palette.accentHostile : accent;
      ctx.lineWidth = 1.4 * s;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(18 * s, 0);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'sam_battery': {
      // Grounded armored TELAR launcher with elevated missile canisters
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-38 * s, -10 * s, 76 * s, 10 * s);
      ctx.fillStyle = '#273244';
      ctx.fillRect(-34 * s, -24 * s, 68 * s, 14 * s);

      // Angled launch tubes
      ctx.save();
      ctx.translate(-8 * s, -24 * s);
      ctx.rotate(-0.62);
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, -14 * s, 44 * s, 12 * s);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.3 * s;
      ctx.strokeRect(0, -14 * s, 44 * s, 12 * s);
      ctx.restore();

      drawDirectionalRim(
        ctx,
        () => {
          ctx.moveTo(-34 * s, -24 * s);
          ctx.lineTo(34 * s, -24 * s);
        },
        rimTone,
        keyAngleDeg,
        1.4 * s,
      );
      break;
    }
  }

  ctx.restore();

  // Compact technical ID tag above/beside asset when provided
  if (entity.label) {
    ctx.save();
    ctx.font = `600 ${Math.round(14 * layout.unitScale)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const labelY = clampVisualY(y - (entity.grounded ? 62 : 34) * s, layout, 6);
    ctx.fillStyle = isEwBlackout ? palette.accentHostile : 'rgba(226, 232, 240, 0.86)';
    ctx.fillText(entity.label, x, labelY);
    ctx.restore();
  }
}

function drawTopRightHud(
  ctx: CanvasRenderingContext2D,
  scene: SceneSpec,
  layout: ResolvedLayout,
  palette: ScenePaletteSpec,
  tSec: number,
): void {
  const { hud } = scene;
  const { hudBox, unitScale } = layout;
  const rightX = hudBox.maxX;
  const topY = hudBox.topY;

  ctx.save();

  // Sharp chamfered telemetry plate (zero bubbly pill shapes)
  const plateW = Math.min(hudBox.width, Math.round(520 * unitScale));
  const plateX = rightX - plateW;
  const hasBanner =
    hud.alertBanner &&
    (hud.alertBanner.activeFromSec === undefined || tSec >= hud.alertBanner.activeFromSec) &&
    (hud.alertBanner.activeToSec === undefined || tSec <= hud.alertBanner.activeToSec);
  const chipCount = hud.telemetryChips?.length ?? 0;
  const plateH = Math.round((76 + (chipCount > 0 ? 30 : 0) + (hasBanner ? 32 : 0)) * unitScale);

  const chamfer = 10 * unitScale;
  ctx.beginPath();
  ctx.moveTo(plateX + chamfer, topY);
  ctx.lineTo(rightX, topY);
  ctx.lineTo(rightX, topY + plateH - chamfer);
  ctx.lineTo(rightX - chamfer, topY + plateH);
  ctx.lineTo(plateX, topY + plateH);
  ctx.lineTo(plateX, topY + chamfer);
  ctx.closePath();
  ctx.fillStyle = 'rgba(7, 12, 20, 0.84)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
  ctx.lineWidth = Math.max(1, 1.2 * unitScale);
  ctx.stroke();

  // Accent right vertical hairline rule
  ctx.fillStyle = palette.accentFriendly;
  ctx.fillRect(rightX - 3 * unitScale, topY + 8 * unitScale, 3 * unitScale, plateH - 16 * unitScale);

  const padRight = rightX - 16 * unitScale;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';

  // Primary TIME // LOCATION header
  ctx.font = `700 ${Math.round(21 * unitScale)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillStyle = '#F8FAFC';
  ctx.fillText(`${hud.timeLabel} // ${hud.locationLabel}`, padRight, topY + 14 * unitScale);

  // Subtle divider rule
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.beginPath();
  ctx.moveTo(plateX + 14 * unitScale, topY + 46 * unitScale);
  ctx.lineTo(padRight, topY + 46 * unitScale);
  ctx.stroke();

  // Optional crisp telemetry readouts
  if (hud.telemetryChips && hud.telemetryChips.length > 0) {
    ctx.font = `600 ${Math.round(16 * unitScale)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    let cursorX = padRight;
    const chipY = topY + 54 * unitScale;
    for (let i = hud.telemetryChips.length - 1; i >= 0; i--) {
      const chip = hud.telemetryChips[i];
      const txt = `${chip.label}:${chip.value}`;
      ctx.fillStyle = toneColor(chip.tone, palette);
      ctx.fillText(txt, cursorX, chipY);
      cursorX -= ctx.measureText(txt).width + 20 * unitScale;
    }
  }

  // Optional live alert strip (e.g., DIRECT HIT // SIGNAL BLACKOUT)
  if (hasBanner && hud.alertBanner) {
    const alertColor = toneColor(hud.alertBanner.tone ?? 'crimson', palette);
    const alertY = topY + (chipCount > 0 ? 84 : 54) * unitScale;
    ctx.fillStyle = alertColor;
    ctx.font = `800 ${Math.round(17 * unitScale)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillText(`▲ ${hud.alertBanner.text}`, padRight, alertY);
  }

  ctx.restore();
}

function drawCaptionBand(
  ctx: CanvasRenderingContext2D,
  scene: SceneSpec,
  layout: ResolvedLayout,
  palette: ScenePaletteSpec,
): void {
  const { width, height } = layout.viewport;
  const { captionZone, visualStage, unitScale } = layout;

  ctx.save();

  // Clean editorial dark lower stage strictly below y = 0.60 * height (never overlapping visuals)
  const bandTop = visualStage.maxY;
  const bandGrad = ctx.createLinearGradient(0, bandTop, 0, height);
  bandGrad.addColorStop(0, '#05080F');
  bandGrad.addColorStop(0.18, '#070B13');
  bandGrad.addColorStop(1, '#04060A');
  ctx.fillStyle = bandGrad;
  ctx.fillRect(0, bandTop, width, height - bandTop);

  // Horizon divider hairline separating visual stage (<= 0.60) and caption band (>= 0.64)
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = Math.max(1, 1.2 * unitScale);
  ctx.beginPath();
  ctx.moveTo(captionZone.x, bandTop + 1);
  ctx.lineTo(width - captionZone.x, bandTop + 1);
  ctx.stroke();

  if (!scene.caption?.text) {
    ctx.restore();
    return;
  }

  const maxTextW = captionZone.width;
  const fontSize = Math.round(46 * unitScale);
  ctx.font = `800 ${fontSize}px Inter, system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  // Simple deterministic word wrap inside captionZone.width
  const words = scene.caption.text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let curLine = '';
  for (const word of words) {
    const test = curLine ? `${curLine} ${word}` : word;
    if (ctx.measureText(test).width > maxTextW && curLine) {
      lines.push(curLine);
      curLine = word;
    } else {
      curLine = test;
    }
  }
  if (curLine) lines.push(curLine);

  const lineHeight = Math.round(fontSize * 1.22);
  let y = captionZone.yStart;
  const highlightToken = scene.caption.highlightToken?.trim();
  const highlightColor = toneColor(scene.caption.highlightTone ?? 'amber', palette);

  for (const line of lines) {
    if (y + lineHeight > captionZone.yEnd) break;
    if (highlightToken && line.includes(highlightToken)) {
      const idx = line.indexOf(highlightToken);
      const before = line.slice(0, idx);
      const after = line.slice(idx + highlightToken.length);
      let cursorX = captionZone.x;
      if (before) {
        ctx.fillStyle = '#F1F5F9';
        ctx.fillText(before, cursorX, y);
        cursorX += ctx.measureText(before).width;
      }
      ctx.fillStyle = highlightColor;
      ctx.fillText(highlightToken, cursorX, y);
      cursorX += ctx.measureText(highlightToken).width;
      if (after) {
        ctx.fillStyle = '#F1F5F9';
        ctx.fillText(after, cursorX, y);
      }
    } else {
      ctx.fillStyle = '#F1F5F9';
      ctx.fillText(line, captionZone.x, y);
    }
    y += lineHeight;
  }

  if (scene.caption.subtext && y + 28 * unitScale <= captionZone.yEnd) {
    ctx.font = `500 ${Math.round(24 * unitScale)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(scene.caption.subtext, captionZone.x, y + 14 * unitScale);
  }

  ctx.restore();
}

/**
 * Deterministic headless-safe frame renderer for src/engine2d/.
 * Depends strictly on `(scene, tSec, viewport)` — zero Date.now(), zero Math.random(), zero RAF.
 */
export function renderFrame(
  ctx: CanvasRenderingContext2D,
  scene: SceneSpec,
  tSec: number,
  viewport: ViewportSpec,
): RenderFrameDiagnostics {
  const layout = resolveSafeLayout(viewport, scene.caption);
  const palette = resolvePalette(scene.palette);
  const keyAngleDeg = scene.lighting?.keyAngleDeg ?? -128;

  // 1. Clean full-canvas state reset before drawing anything
  resetCanvasState(ctx, layout.viewport.width, layout.viewport.height, true);

  // 2. Solve all InterceptEvents deterministically at tSec
  const entityMap = new Map<string, EntitySpec>();
  for (const ent of scene.entities) {
    entityMap.set(ent.id, ent);
  }

  const interceptEvals = new Map<string, ProjectileEvaluation>();
  const projectileInterceptMap = new Map<string, InterceptEvent>();
  let totalShakeX = 0;
  let totalShakeY = 0;
  let totalShakeRot = 0;
  let ewBlackoutTriggered = false;

  for (const ic of scene.intercepts) {
    projectileInterceptMap.set(ic.projectileEntityId, ic);
    const target = entityMap.get(ic.targetEntityId);
    if (!target) continue;

    const targetMotion = target.grounded
      ? {
          kind: 'stationary' as const,
          x:
            target.motion.kind === 'stationary'
              ? target.motion.x
              : target.motion.kind === 'linear'
                ? target.motion.x0
                : 0.5,
          y: layout.visualStage.groundBaselineY / layout.visualStage.height,
        }
      : target.motion;

    const evalResult = evaluateProjectileOnIntercept(ic, targetMotion, tSec, layout);
    interceptEvals.set(ic.id, evalResult);

    if (evalResult.phase === 'impact') {
      const sh = computeDampedSpringShake(
        tSec,
        ic.tImpact,
        ic.shakeStrength ?? 1,
        scene.camera.shakeOnImpact,
      );
      totalShakeX += sh.x;
      totalShakeY += sh.y;
      totalShakeRot += sh.rotRad;
      if (ic.empBlackout) ewBlackoutTriggered = true;
    }
  }

  // Also check explicit tactical_diagram blackout triggers
  for (const layer of scene.layers) {
    if (
      layer.kind === 'tactical_diagram' &&
      typeof layer.ewBlackoutAtSec === 'number' &&
      tSec >= layer.ewBlackoutAtSec
    ) {
      ewBlackoutTriggered = true;
    }
  }

  // 3. Deterministic camera transform (eased mode switch + breath + cut zoom + damped-spring impact shake)
  const camBlend = computeCameraModeBlend(scene.camera, tSec);
  const cut = computeTransitionCut(scene.camera, tSec);
  const breathAmp = (scene.camera.breathAmp ?? 5) * camBlend.breathAmpScale * layout.unitScale;
  const breathHz = scene.camera.breathHz ?? 0.24;
  const breathX = Math.sin(tSec * Math.PI * 2 * breathHz) * breathAmp;
  const breathY = Math.cos(tSec * Math.PI * 2 * breathHz * 0.77) * breathAmp * 0.65;
  const zoom = camBlend.zoom * cut.zoomMultiplier;
  const camOffsetX = camBlend.panX * layout.visualStage.width + breathX + totalShakeX;
  const camOffsetY = camBlend.panY * layout.visualStage.height + breathY + totalShakeY;

  // 4. Visual stage strictly clipped to y <= 0.60 * height
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, layout.visualStage.width, layout.visualStage.maxY);
  ctx.clip();

  const stageCx = layout.visualStage.width * 0.5;
  const stageCy = layout.visualStage.height * 0.5;

  const applyLayerCamera = (depth: EngineDepthLayer, parallaxOverride?: number) => {
    const pFactor = depthParallaxScale(depth, parallaxOverride);
    ctx.translate(stageCx + camOffsetX * pFactor, stageCy + camOffsetY * pFactor);
    ctx.rotate(totalShakeRot * pFactor);
    const layerZoom = 1 + (zoom - 1) * (0.4 + 0.6 * pFactor);
    ctx.scale(layerZoom, layerZoom);
    ctx.translate(-stageCx, -stageCy);
  };

  const groundedDiags: RenderFrameDiagnostics['groundedEntities'] = [];
  const drawnEntities = new Set<string>();

  // 5. Render ordered scene layers (3-layer depth parallax)
  for (const layer of scene.layers) {
    ctx.save();
    applyLayerCamera(layer.depth, layer.parallaxFactor);

    if (layer.kind === 'atmosphere') {
      drawAtmosphericBackdrop(ctx, layout, palette, layer.preset, scene.lighting, tSec, scene.seed, {
        showStars: layer.showStars,
        showOrbitalGrid: layer.showOrbitalGrid,
        horizonBandRatio: layer.horizonBandRatio,
      });
    } else if (layer.kind === 'terrain') {
      drawTerrainLayer(ctx, layer, layout, palette, scene.seed, keyAngleDeg);
    } else if (layer.kind === 'tactical_diagram') {
      drawTacticalDiagramLayer(ctx, layer, scene, layout, palette, tSec, interceptEvals);
    } else if (layer.kind === 'external') {
      invokeExternalLayer(ctx, scene, layer, tSec, layout);
    } else if (layer.kind === 'entities') {
      const targetIds = layer.entityIds ? new Set(layer.entityIds) : null;
      for (const ent of scene.entities) {
        if (targetIds && !targetIds.has(ent.id)) continue;
        if (!targetIds && (ent.depth ?? 'fg') !== layer.depth) continue;
        if (drawnEntities.has(ent.id)) continue;
        drawnEntities.add(ent.id);

        if (typeof ent.visibleFromSec === 'number' && tSec < ent.visibleFromSec) continue;

        // If entity is an intercept projectile, drive it with exact intercept convergence solver
        const linkedIc = projectileInterceptMap.get(ent.id);
        if (linkedIc) {
          const ev = interceptEvals.get(linkedIc.id);
          if (!ev || ev.phase === 'pre_launch') continue;

          // Tapered velocity trail during flight
          if (ev.phase === 'in_flight') {
            drawVelocityTrail(ctx, ev.trailPointsPx, {
              headColor: '#F5C542',
              tailColor: ent.faction === 'friendly' ? palette.accentFriendly : palette.accentHostile,
              maxWidthPx: 6.5 * layout.unitScale,
            });
          }

          // Hide intact projectile silhouette on exact collision frame (t >= tImpact)
          if (isEntityIntactAtTime(ent.id, scene.intercepts, tSec)) {
            drawEntitySilhouette(
              ctx,
              ent,
              ev.positionPx.x,
              ev.positionPx.y,
              ev.headingRad,
              palette,
              layout,
              tSec,
              keyAngleDeg,
              ewBlackoutTriggered,
            );
          }
          continue;
        }

        // Standard target or ground-anchored asset
        const intact = isEntityIntactAtTime(ent.id, scene.intercepts, tSec);
        if (!intact) continue;

        const sample = sampleTargetMotion(ent.motion, tSec, layout);
        const drawX = sample.x;
        const drawY = ent.grounded
          ? layout.visualStage.groundBaselineY + (ent.groundOffsetPx ?? 0) * layout.unitScale
          : sample.y;

        if (ent.grounded) {
          groundedDiags.push({
            id: ent.id,
            yPx: drawY,
            groundYPx: layout.visualStage.groundBaselineY,
          });
          drawGroundedContactShadow(
            ctx,
            drawX,
            layout.visualStage.groundBaselineY,
            (ent.scale ?? 1) * 98 * layout.unitScale,
            0.66,
          );
        }

        drawEntitySilhouette(
          ctx,
          ent,
          drawX,
          drawY,
          ent.grounded ? 0 : sample.headingRad,
          palette,
          layout,
          tSec,
          keyAngleDeg,
          ewBlackoutTriggered,
        );
      }
    }

    ctx.restore();
  }

  // 6. Render multi-stage collision/EW bursts + momentum-tangent debris inside fg parallax
  ctx.save();
  applyLayerCamera('fg', 1.0);
  for (const ic of scene.intercepts) {
    const ev = interceptEvals.get(ic.id);
    if (!ev || ev.phase !== 'impact') continue;
    const dtAfter = tSec - ic.tImpact;
    const debris = ic.empBlackout
      ? []
      : computeMomentumDebris(
          scene.seed ^ 0x55aa,
          ev.solution.targetPxAtImpact,
          ev.solution.targetVelPxAtImpact,
          dtAfter,
          ic.debrisCount ?? 24,
          layout.unitScale,
        );
    drawMultiStageImpactBurst(
      ctx,
      ev.solution.targetPxAtImpact.x,
      ev.solution.targetPxAtImpact.y,
      dtAfter,
      {
        maxRadiusPx: (ic.shockwaveRadiusPx ?? 145) * layout.unitScale,
        flashColor: ic.flashColor,
        empBlackout: ic.empBlackout,
        unitScale: layout.unitScale,
      },
      debris,
    );
  }
  ctx.restore();

  // Release visualStage clip
  ctx.restore();

  // 7. Render caption band strictly below y = 0.64 and top-right HUD (x <= 1040)
  drawCaptionBand(ctx, scene, layout, palette);
  drawTopRightHud(ctx, scene, layout, palette, tSec);

  // 8. Vignette + cached film grain + 0.3s cut-only chromatic aberration
  drawVignetteAndGrain(ctx, layout.viewport.width, layout.viewport.height, scene.lighting, tSec);
  drawCutChromaticAberration(ctx, layout.viewport.width, layout.viewport.height, cut, scene.seed, tSec);

  // 9. Guarantee clean state upon exit
  resetCanvasState(ctx, layout.viewport.width, layout.viewport.height, false);

  const interceptDiags: RenderFrameDiagnostics['activeIntercepts'] = [];
  for (const ic of scene.intercepts) {
    const ev = interceptEvals.get(ic.id);
    if (!ev) continue;
    interceptDiags.push({
      id: ic.id,
      phase: ev.phase,
      projectileDistanceToTargetPx: ev.distanceToTargetPx,
      impactPointPx: ev.solution.targetPxAtImpact,
    });
  }

  return {
    sceneId: scene.id,
    tSec,
    layout,
    activeIntercepts: interceptDiags,
    groundedEntities: groundedDiags,
    cutEnvelope: cut.envelope,
    activeCameraMode: camBlend.activeMode,
    modeTransitionBlend: camBlend.blendProgress,
    shakeOffsetPx: {
      x: totalShakeX,
      y: totalShakeY,
      rotRad: totalShakeRot,
    },
  };
}

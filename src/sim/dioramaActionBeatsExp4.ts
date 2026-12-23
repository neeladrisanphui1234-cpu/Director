import * as THREE from 'three';
import type {
  ActionBeatBuildContext,
  ActionBeatRuntime,
  ActionTimelineEvent,
} from './dioramaActionBeats';
import {
  createBunkerCorridorFrame,
  createCutawayFloorDeck,
  createLaunchConsoleBay,
  createRadarWallScreen,
  createWarRoomTable,
} from './dioramaInteriorAssets';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smooth01(v: number): number {
  const c = clamp01(v);
  return c * c * (3 - 2 * c);
}

function addOverheadLightBar(
  width: number,
  colorHex: number,
): { group: THREE.Group; stripMat: THREE.MeshBasicMaterial; light: THREE.PointLight } {
  const group = new THREE.Group();
  const housing = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.16, 0.56),
    new THREE.MeshStandardMaterial({ color: 0x1b242f, roughness: 0.55, metalness: 0.45 }),
  );
  group.add(housing);

  const stripMat = new THREE.MeshBasicMaterial({ color: colorHex });
  const strip = new THREE.Mesh(new THREE.BoxGeometry(width - 0.3, 0.06, 0.34), stripMat);
  strip.position.y = -0.1;
  group.add(strip);

  const light = new THREE.PointLight(colorHex, 1.8, 15, 1.5);
  light.position.y = -0.45;
  group.add(light);

  return { group, stripMat, light };
}

// ============================================================================
// 1. HQ_WAR_ROOM_BRIEFING
// Slow cinematic push-in across war_room_table as red attack arcs trace onto
// the target corridor and overhead lights dim to alert amber.
// ============================================================================

export function buildHqWarRoomBriefingBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = Math.max(4.0, ctx.duration);
  const tArcStart = D * 0.14;
  const tAlertShift = D * 0.48;
  const tTargetLock = D * 0.72;

  const deck = createCutawayFloorDeck(13.5, 9.5, 0x141e28, 0x1f3a52);
  ctx.addObject(deck);

  const table = createWarRoomTable();
  table.group.position.set(0, 0, 0.25);
  ctx.addObject(table.group);

  // Rear cutaway backdrop pillars so the room reads like a subterranean HQ
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(13.5, 5.2, 0.45),
    new THREE.MeshToonMaterial({ color: 0x1a2530 }),
  );
  backWall.position.set(0, 2.6, -4.55);
  ctx.addObject(backWall);

  const pillarMat = new THREE.MeshToonMaterial({ color: 0x263442 });
  for (const px of [-5.2, -1.7, 1.7, 5.2]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.48, 5.2, 0.56), pillarMat);
    pillar.position.set(px, 2.6, -4.2);
    ctx.addObject(pillar);
  }

  // Subtle background tactical wall accent bar
  const wallScreen = new THREE.Mesh(
    new THREE.BoxGeometry(8.6, 2.2, 0.12),
    new THREE.MeshBasicMaterial({ color: 0x071b29 }),
  );
  wallScreen.position.set(0, 3.05, -4.26);
  ctx.addObject(wallScreen);

  const wallBandMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const wallBand = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.14, 0.16), wallBandMat);
  wallBand.position.set(0, 4.02, -4.24);
  ctx.addObject(wallBand);

  const overhead = addOverheadLightBar(6.2, 0xe2e8f0);
  overhead.group.position.set(0, 4.95, 0.25);
  ctx.addObject(overhead.group);

  const events: ActionTimelineEvent[] = [
    { t: 0.05, type: 'lock', label: 'beat_cut: HQ war room holo briefing start' },
    { t: tArcStart, type: 'launch', label: 'Red strike arcs plotting toward corridor' },
    { t: tAlertShift, type: 'fire_start', label: 'Overhead lights dimming to alert amber' },
    { t: tTargetLock, type: 'impact', label: 'Strike vectors locked on target corridor' },
  ];

  const _cool = new THREE.Color(0xdbeafe);
  const _amber = new THREE.Color(0xf5b041);
  const _cyan = new THREE.Color(0x38bdf8);

  return {
    events,
    cameraConfig: {
      baseAzimuth: -0.92,
      azimuthSweep: 0.34,
      elevation: 0.58,
      impactT: tTargetLock,
      shakeStrength: 0.06,
      paddingScale: 0.96,
    },
    update: (t, focusPoints) => {
      const alertLevel = smooth01((t - tAlertShift) / (D * 0.32));
      table.update(t, { arcStartT: tArcStart, alertLevel });

      // Dim overhead ceiling light strip to alert amber
      const strobe = 0.85 + 0.15 * Math.sin(t * 7.5);
      overhead.stripMat.color.copy(_cool).lerp(_amber, alertLevel);
      overhead.light.color.copy(_cool).lerp(_amber, alertLevel);
      overhead.light.intensity = (2.1 - alertLevel * 0.45) * strobe;
      wallBandMat.color.copy(_cyan).lerp(_amber, alertLevel);

      // Slow cinematic push-in focus shifting onto target corridor on +X end of table
      const pushU = smooth01(t / D);
      const focusX = 0.0 + pushU * 1.45;
      focusPoints.length = 0;
      focusPoints.push(
        new THREE.Vector3(focusX, 1.45, 0.2),
        new THREE.Vector3(2.15, 1.25, -0.35),
        new THREE.Vector3(-2.3 + pushU * 1.8, 1.15, 0.85),
      );
    },
  };
}

// ============================================================================
// 2. RADAR_WALL_ALERT_LOCK
// Angled pan across radar_wall_screen sweeping onto incoming bogey blips,
// switching from cyan patrol mode to pulsing red intercept lock.
// ============================================================================

export function buildRadarWallAlertLockBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = Math.max(4.0, ctx.duration);
  const tLock = D * 0.44;
  const tInterceptCue = D * 0.72;

  const deck = createCutawayFloorDeck(13.0, 10.5, 0x121b25, 0x1d3b52);
  ctx.addObject(deck);

  const wall = createRadarWallScreen();
  wall.group.position.set(0, 0, 0);
  ctx.addObject(wall.group);

  // Foreground fire-control bay angled beside screen for parallax depth
  const bay = createLaunchConsoleBay();
  bay.group.position.set(2.4, 0, 3.25);
  bay.group.rotation.y = Math.PI * 0.82;
  ctx.addObject(bay.group);

  const overhead = addOverheadLightBar(5.4, 0x38bdf8);
  overhead.group.position.set(-1.0, 4.95, 0);
  overhead.group.rotation.y = Math.PI / 2;
  ctx.addObject(overhead.group);

  const events: ActionTimelineEvent[] = [
    { t: 0.05, type: 'lock', label: 'beat_cut: Radar command wall patrol scan' },
    { t: tLock, type: 'fire_start', label: 'Incoming bogeys trigger red intercept lock' },
    { t: tInterceptCue, type: 'burst', label: 'cannon_fire: Intercept alert lock strobe' },
  ];

  const _cyan = new THREE.Color(0x38bdf8);
  const _red = new THREE.Color(0xef4444);

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.22,
      azimuthSweep: 0.56,
      elevation: 0.24,
      impactT: tLock,
      shakeStrength: 0.08,
      paddingScale: 0.96,
    },
    update: (t, focusPoints) => {
      const alertLevel = smooth01((t - tLock) / 0.72);
      wall.update(t, { lockT: tLock, alertLevel });
      bay.update(t, {
        armProgress: clamp01((t - tLock * 0.6) / (D * 0.5)),
        fireStrobe: alertLevel > 0.65 ? 1 : 0,
      });

      const strobe = 0.5 + 0.5 * Math.sin(t * 14.0);
      overhead.stripMat.color.copy(_cyan).lerp(_red, alertLevel * (0.65 + 0.35 * strobe));
      overhead.light.color.copy(_cyan).lerp(_red, alertLevel);
      overhead.light.intensity = 1.6 + alertLevel * (1.2 + strobe * 1.1);

      const panU = smooth01(t / D);
      focusPoints.length = 0;
      focusPoints.push(
        new THREE.Vector3(-3.3, 2.55, -1.8 + panU * 3.1),
        new THREE.Vector3(-3.5, 2.35, 0),
        new THREE.Vector3(0.4, 1.4, 1.4),
      );
    },
  };
}

// ============================================================================
// 3. BUNKER_LAUNCH_COUNTDOWN
// Low-angle dolly past bunker_corridor_frame + launch_console_bay as LEDs arm
// sequentially (T-03 -> T-00), blast door seals, and amber launch strobe fires.
// ============================================================================

export function buildBunkerLaunchCountdownBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = Math.max(4.2, ctx.duration);
  const tArmStart = D * 0.08;
  const tSealStart = D * 0.3;
  const tSealDone = D * 0.66;
  const tLaunchZero = D * 0.74;

  const corridor = createBunkerCorridorFrame();
  corridor.group.position.set(0, 0, 0);
  ctx.addObject(corridor.group);

  const consoleBay = createLaunchConsoleBay();
  consoleBay.group.position.set(-1.35, 0, -0.65);
  consoleBay.group.rotation.y = Math.PI * 0.38;
  ctx.addObject(consoleBay.group);

  const events: ActionTimelineEvent[] = [
    { t: 0.05, type: 'lock', label: 'beat_cut: Bunker launch countdown T-03' },
    { t: tSealStart, type: 'fire_start', label: 'Armored blast door sealing sequence' },
    { t: tSealDone, type: 'impact', label: 'Blast door locked & T-01 ignition ready' },
    { t: tLaunchZero, type: 'launch', label: 'cannon_fire: T-00 launch strobe ignition' },
  ];

  return {
    events,
    cameraConfig: {
      baseAzimuth: -1.18,
      azimuthSweep: 0.42,
      elevation: 0.16,
      impactT: tLaunchZero,
      shakeStrength: 0.16,
      paddingScale: 0.94,
    },
    update: (t, focusPoints) => {
      const armProgress = clamp01((t - tArmStart) / Math.max(0.2, tLaunchZero - tArmStart));
      const sealProgress = clamp01((t - tSealStart) / Math.max(0.2, tSealDone - tSealStart));
      const fireStrobe = t >= tLaunchZero ? 1.0 : smooth01((t - tSealDone) / 0.3) * 0.5;

      corridor.update(t, {
        sealProgress,
        strobeIntensity: t >= tLaunchZero ? 1.0 : 0.25 + armProgress * 0.55,
        alertColor: t >= tLaunchZero ? 0xef4444 : 0xf5b041,
      });

      consoleBay.update(t, {
        armProgress,
        fireStrobe,
      });

      // Low-angle dolly gliding from console bay toward sealing blast door
      const dollyU = smooth01(t / D);
      const focusX = -1.6 + dollyU * 5.2;
      focusPoints.length = 0;
      focusPoints.push(
        new THREE.Vector3(focusX, 1.45, -0.3),
        new THREE.Vector3(-1.35, 1.6, -0.65),
        new THREE.Vector3(4.6, 1.7, 0),
      );
    },
  };
}

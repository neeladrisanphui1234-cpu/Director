// Auto-extracted from src/sim/sceneArchetypes.ts (PASS3 split: airOrbital)
// Contains 21 scene drawers verbatim. Zero circular imports.

export type Pass3SceneDrawer = (s: any) => void;

export function createAirOrbitalDrawers(h: Record<string, any>): Record<string, Pass3SceneDrawer> {
  const {
  CX,
  CY,
  INK,
  LIGHTS,
  SCENE_H,
  SCENE_W,
  angledShadow25D,
  backdrop,
  brackets,
  civilian,
  clamp01,
  clouds,
  contactShadow,
  dampedImpactOffset,
  drawCelShadedShape,
  drawContactShadow,
  drawForegroundSilhouette,
  drawGroundedShadow,
  drawLayeredHorizon,
  drawMlrsRig,
  drawMlrsRocket,
  drawMountedFlag,
  drawRimStroke,
  dust,
  ease,
  explosionLightSpill25D,
  fs,
  getMlrsLaunchGeometry,
  getMlrsLauncherImages,
  glowAt,
  ground,
  heli,
  jet,
  lerp,
  missile,
  mountains,
  parallaxMidground25D,
  poly,
  ring,
  roadBand,
  rrect,
  satellite,
  shadeHex,
  skyline,
  soldier,
  sparks,
  spawnMaterialDebris,
  styleInk,
  styleLwScale,
  styleTheme,
  tank,
  truck,
  warBase,
  withAlpha,
  sea,
  ship
  } = h;

  return {
  PARATROOPER_PARADE_LOAD(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.64);
    clouds(s, 360, 4, 0.16);
    mountains(s, 1160, shadeHex(LIGHTS[s.p.light].ground, -0.22), 180, 4.1);
    // Reinforced airbase concrete tarmac apron
    ground(s, 1160, 0.02);
    const apron = c.createLinearGradient(0, 1175, 0, SCENE_H);
    apron.addColorStop(0, '#3a4250');
    apron.addColorStop(1, '#232833');
    c.fillStyle = apron;
    c.fillRect(0, 1175, SCENE_W, SCENE_H - 1175);
    // Yellow taxiway guideline & concrete expansion joints
    c.strokeStyle = 'rgba(242,196,74,0.65)';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(0, 1295);
    c.lineTo(SCENE_W, 1295);
    c.stroke();

    // Heavy strategic military airlifter (C-17 / Il-76 class) parked on tarmac, facing LEFT with open rear ramp on RIGHT
    const ax = 365;
    const ay = 1090;
    // Huge grounded underside aircraft shadow
    contactShadow(c, ax - 15, 1265, 360, 42, 0.55);

    c.save();
    c.translate(ax, ay);
    // Far-side swept wing & outer turbofan pod (depth layer)
    poly(c, [[-110, -76], [-290, -145], [-215, -145], [-10, -78]], shadeHex(b.armor, -0.32), 3.5);
    rrect(c, -210, -118, 66, 26, 9, '#2e3644', 3);

    // Towering T-tail vertical stabilizer & horizontal tailplane
    poly(c, [[95, -56], [190, -246], [268, -246], [220, -48]], shadeHex(b.armor, -0.08), 4.5);
    // National faction chevron stripe on tail fin
    poly(c, [[156, -182], [238, -182], [228, -152], [142, -152]], b.primary, 2.5);
    // T-tail horizontal stabilizer cap
    poly(c, [[165, -252], [312, -252], [298, -234], [174, -234]], b.armorHighlight, 4);

    // Main pressurized cylindrical transport fuselage
    const fuseG = c.createLinearGradient(0, -108, 0, 82);
    fuseG.addColorStop(0, b.armorHighlight);
    fuseG.addColorStop(0.55, b.armor);
    fuseG.addColorStop(1, shadeHex(b.armor, -0.34));
    c.beginPath();
    c.moveTo(-345, 22);
    c.quadraticCurveTo(-340, -56, -245, -84);
    c.lineTo(140, -84);
    c.lineTo(255, -48);
    c.lineTo(255, 22);
    c.lineTo(165, 76);
    c.lineTo(-275, 76);
    c.quadraticCurveTo(-340, 72, -345, 22);
    c.closePath();
    c.fillStyle = fuseG;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 4.5;
    c.stroke();

    // Specular dorsal fuselage rim highlight
    c.strokeStyle = 'rgba(225,240,255,0.52)';
    c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(-240, -78);
    c.lineTo(138, -78);
    c.stroke();

    // Panel seam lines & fuselage windows
    c.strokeStyle = 'rgba(0,0,0,0.32)';
    c.lineWidth = 2;
    for (const sx of [-195, -90, 20, 120]) {
      c.beginPath();
      c.moveTo(sx, -82);
      c.lineTo(sx, 74);
      c.stroke();
    }
    // Cockpit multi-pane windscreen
    poly(c, [[-314, -26], [-264, -56], [-238, -46], [-256, -16]], '#9ad0ff', 3);
    // Landing gear bogies & wheel sponsons
    rrect(c, -90, 48, 165, 36, 12, shadeHex(b.armor, -0.22), 3.5);
    for (const wx of [-265, -50, -10, 32]) {
      c.fillStyle = '#181c24';
      c.beginPath();
      c.arc(wx, 152, wx === -265 ? 18 : 22, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 3;
      c.stroke();
      c.strokeStyle = '#6c7688';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(wx, 74);
      c.lineTo(wx, 144);
      c.stroke();
    }

    // Near-side high-mounted swept wing & twin turbofan engines
    poly(c, [[-98, -72], [58, -72], [-185, 10], [-258, 6]], b.armorHighlight, 4);
    for (const [ex, ey] of [[-128, -22], [-212, 4]] as const) {
      rrect(c, ex - 44, ey - 16, 88, 34, 11, '#3b4556', 3.5);
      // Engine intake ring & faint warm turbine glint
      c.fillStyle = '#161b24';
      c.beginPath();
      c.ellipse(ex - 40, ey + 1, 7, 14, 0, 0, Math.PI * 2);
      c.fill();
      glowAt(c, ex + 48, ey + 2, 26, '#ffae42', 0.22);
    }

    // Open rear cargo hold illuminated with warm amber cabin light
    poly(c, [[156, -34], [262, -26], [262, 54], [156, 74]], '#1a1510', 3.5);
    glowAt(c, 212, 18, 110, '#ffb84d', 0.45);
    // Open hydraulic loading ramp lowered down to the concrete tarmac
    poly(c, [[165, 72], [254, 54], [380, 178], [292, 178]], '#525c6c', 4);
    // Ramp non-slip tread ribs
    c.strokeStyle = 'rgba(0,0,0,0.45)';
    c.lineWidth = 3;
    for (let r = 1; r <= 5; r++) {
      const f = r / 6;
      c.beginPath();
      c.moveTo(165 + f * 127, 72 + f * 106);
      c.lineTo(254 + f * 126, 54 + f * 124);
      c.stroke();
    }
    // Top hydraulic ramp actuator strut
    c.strokeStyle = '#d4dae4';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(254, -22);
    c.lineTo(318, 118);
    c.stroke();
    c.restore();

    // Synchronized 50-soldier paratrooper column (5 staggered ranks x 10) marching left & boarding rear cargo ramp (ZERO gunfire)
    const rampBottomX = ax + 345; // 710
    const rampTopX = ax + 215; // 580
    const marchFreq = s.era === 'WWI' ? 4.4 : s.era === 'WWII' ? 6.0 : 7.2;
    for (let rank = 0; rank < 5; rank++) {
      const syncCadencePhase = t * marchFreq + rank * 0.15;
      const depthTintAlpha = (4 - rank) * 0.11;
      const baseScale = 0.72 + rank * 0.075;
      const laneY = 1230 + rank * 22;
      for (let i = 0; i < 10; i++) {
        const progress = (u * 0.36 + i / 10 + rank * 0.025) % 1;
        const sx = 1015 - progress * 475;
        let sy = laneY;
        let sc = baseScale;
        if (sx < rampBottomX) {
          const climb = clamp01((rampBottomX - sx) / (rampBottomX - rampTopX));
          sy = laneY - climb * 116;
          sc = baseScale * (1 - climb * 0.22);
        }
        if (sx > rampTopX - 24) {
          soldier(s, b, sx, sy, sc, 0, rank === 2 && i === 4 ? 'flag' : 'port_arms', true, {
            noFire: true,
            syncCadencePhase,
            depthTintAlpha,
          });
        }
      }
    }

    drawMountedFlag(c, b, 935, 1285, 66, t, { mount: 'pole', staffHeight: 285, side: 'blue' });
  },
  FIGHTER_WING_FLYPAST(s) {
    const { c, t, b } = s;
    const darkSky: any =
      s.p.light === 'day' || s.p.light === 'dawn'
        ? { ...s, p: { ...s.p, light: 'dusk' } }
        : s;
    drawLayeredHorizon(c, 1340, SCENE_W, SCENE_H, t, {
      skyTop: '#060B14',
      skyMid: '#121E32',
      horizonGlow: '#2C3D54',
      groundTop: '#141D28',
      groundBottom: '#070B12',
      ridgeFar: '#162232',
      ridgeMid: '#0F1824',
      accentColor: '#F5C542',
      accentAlpha: 0.14,
      ridgeAmplitude: 120,
      seed: 9.1,
    });
    // Deep dusk/night cloud deck below & rich amber horizon rim glow
    clouds(darkSky, 1180, 6, 0.16);
    glowAt(c, 860, 1280, 520, '#F5C542', 0.18);
    glowAt(c, 840, 340, 360, '#2CE8F5', 0.12);

    // 5-ship friendly tactical wedge — ALL 5 fighters belong to faction `b` (never enemy `r` leading!)
    const offsets = [0, -1, 1, -2, 2];
    for (let i = 0; i < offsets.length; i++) {
      const o = offsets[i];
      const bob = Math.sin(t * 1.6 + i * 1.1) * 7;
      const x = 620 - Math.abs(o) * 145 + Math.cos(t * 1.1 + i) * 5;
      const y = 845 + o * 126 + bob;

      // Twin wingtip condensation trails & afterburner exhaust vapor ribbons
      const trailG = c.createLinearGradient(x - 65, y, x - 560, y);
      trailG.addColorStop(0, 'rgba(208, 224, 240, 0.58)');
      trailG.addColorStop(1, 'rgba(208, 224, 240, 0)');
      c.strokeStyle = trailG;
      c.lineWidth = 4.5;
      c.beginPath();
      c.moveTo(x - 74, y - 24);
      c.lineTo(x - 540, y - 24);
      c.moveTo(x - 74, y + 26);
      c.lineTo(x - 540, y + 26);
      c.stroke();

      // Twin afterburner exhaust bloom popping cleanly against dark dusk atmosphere
      glowAt(c, x - 92, y + 4, 68, '#F5C542', 0.68);
      glowAt(c, x - 86, y + 4, 34, '#2CE8F5', 0.85);

      const scaleF = 0.96 - Math.abs(o) * 0.04;
      jet(darkSky, b, x, y, scaleF, false, 0.95);
      // Crisp 1.5px directional cyan rim highlight along fuselage spine
      drawRimStroke(
        c,
        [[x - 58 * scaleF, y - 10 * scaleF], [x + 12 * scaleF, y - 14 * scaleF], [x + 68 * scaleF, y - 3 * scaleF]],
        'rgba(44, 232, 245, 0.62)',
        1.5,
      );
    }
  },
  HELO_ASSAULT_WAVE(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.7);
    clouds(s, 360, 4, 0.16);
    mountains(s, 1140, '#3a4554', 320, 2.2, true);
    mountains(s, 1290, '#4c5868', 240, 5.1);
    ground(s, 1290, 0.05);
    // Low-level rotor-wash dust haze sweeping across valley floor
    for (let i = 0; i < 6; i++) {
      dust(c, 120 + i * 180 + ((t * 45) % 90), 1298, 0.85, 4);
    }
    for (let i = 0; i < 3; i++) {
      const x = ((u * 500 + i * 380) % 1440) - 170;
      const y = 735 + i * 165 + Math.sin(t * 3.1 + i) * 9;
      heli(s, b, x, y, 0.95 + i * 0.22);
    }
  },
  AIRSPACE_INTERCEPT_ESCORT(s) {
    const { c, t, b, r } = s;
    backdrop(s, 0.72);
    clouds(s, 1160, 6, 0.22);
    // High-altitude contrail ribbons streaming from all 3 aircraft
    const drawTrail = (x: number, y: number, w: number) => {
      const g = c.createLinearGradient(x - 60, y, x - 560, y);
      g.addColorStop(0, 'rgba(232,244,255,0.52)');
      g.addColorStop(1, 'rgba(232,244,255,0)');
      c.strokeStyle = g;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x - 75, y + 6);
      c.lineTo(x - 560, y + 6);
      c.stroke();
    };
    const ry = 895 + Math.sin(t * 1.2) * 12;
    const bx1 = 405 + Math.sin(t * 0.9) * 18;
    const bx2 = 465 + Math.sin(t * 0.9 + 0.6) * 18;
    drawTrail(570, ry, 7);
    drawTrail(bx1, 715, 4);
    drawTrail(bx2, 1110, 4);

    jet(s, r, 570, ry, 1.85, false, 0.55);
    jet(s, b, bx1, 715, 0.95, false, 0.92);
    jet(s, b, bx2, 1110, 0.95, false, 0.92);
    ring(c, 570, ry, 155 + Math.sin(t * 5) * 8, '#ffd24a', 0.35, 2.5);
  },
  MISSILE_PARADE_ERECT(s) {
    const { c, t, u, b } = s;
    const e = ease(clamp01(u / 0.52));
    const launchP = clamp01((u - 0.54) / 0.46);
    const launchAge = (u - 0.54) * s.duration;
    const launchX = dampedImpactOffset(launchAge, 5.5, 'x');
    const launchY = dampedImpactOffset(launchAge, 4.5, 'y');

    c.save();
    c.translate(launchX, launchY);
    backdrop(s, 0.62);
    clouds(s, 340, 4, 0.16);
    skyline(s, 1135, 0.36, '#232c40');
    for (const sx of [260, 820]) {
      const beam = c.createLinearGradient(sx, 1140, sx, 460);
      beam.addColorStop(0, 'rgba(220,238,255,0.22)');
      beam.addColorStop(1, 'rgba(220,238,255,0)');
      c.fillStyle = beam;
      poly(c, [[sx - 24, 1140], [sx - 120, 460], [sx + 120, 460], [sx + 24, 1140]], 'rgba(0,0,0,0)', 0);
      c.fill();
    }
    ground(s, 1135, 0.04);
    roadBand(s, 1165, 130);

    // Lead MLRS/TEL remains erected while rear launcher fires salvo/rocket skyward at u >= 0.54
    const useMlrsRig =
      s.era === 'MODERN' &&
      s.stylePreset !== 'BLOOD_DRAGON_NEON' &&
      s.stylePreset !== 'FLIR_RECON' &&
      Boolean(getMlrsLauncherImages());
    if (useMlrsRig) {
      const podAng = -(0.12 + e * 0.74);
      drawMlrsRig(s, b, 330, 1205, 1.16, podAng, false, e > 0.85, true);
      drawMlrsRig(s, b, 770, 1205, 1.16, podAng, false, launchP > 0, true);
      if (launchP > 0) {
        const mlrsGeom = getMlrsLaunchGeometry(770, 1205, 1.16, podAng, false, s.stylePreset, s.era);
        const exX = mlrsGeom.exhaustX;
        const exY = mlrsGeom.exhaustY;
        const rx = mlrsGeom.muzzleX + Math.cos(podAng) * Math.pow(launchP, 1.15) * 980;
        const ry = mlrsGeom.muzzleY + Math.sin(podAng) * Math.pow(launchP, 1.15) * 980;
        explosionLightSpill25D(c, exX, exY, 220, 1235, '#ff8b2c', 0.92 * (1 - launchP * 0.35));
        for (let sk = 0; sk < 10; sk++) {
          const sf = (launchP * 1.6 + sk * 0.1) % 1;
          c.fillStyle = `rgba(235,242,250,${0.56 * (1 - sf)})`;
          c.beginPath();
          c.arc(exX - Math.cos(podAng) * sf * 95 + Math.sin(sk * 2.1) * 32, exY + 25 - sf * 35, 22 + sf * 48, 0, Math.PI * 2);
          c.fill();
        }
        c.strokeStyle = 'rgba(244,248,255,0.58)';
        c.lineWidth = 7;
        c.beginPath();
        c.moveTo(mlrsGeom.muzzleX, mlrsGeom.muzzleY);
        c.lineTo(rx, ry);
        c.stroke();
        drawMlrsRocket(s, b, rx, ry, podAng, 1.18, 0);
      }
    } else {
      truck(s, b, 330, 1205, 1.24, false, 'missile', 0.15 + e * 1.18);
      if (launchP === 0) {
        truck(s, b, 770, 1205, 1.24, false, 'missile', 0.15 + e * 1.18);
      } else {
        truck(s, b, 770, 1205, 1.24, false, 'fuel', 0);
        const lx = 688;
        const ly = lerp(1080, 140, Math.pow(launchP, 1.18));
        explosionLightSpill25D(c, lx, 1160, 260, 1225, '#ff8b2c', 0.92 * (1 - launchP * 0.35));
        for (let sk = 0; sk < 10; sk++) {
          const sf = (launchP * 1.6 + sk * 0.1) % 1;
          c.fillStyle = `rgba(235,242,250,${0.56 * (1 - sf)})`;
          c.beginPath();
          c.arc(lx + Math.sin(sk * 2.1) * (42 + sf * 130), 1168 - sf * 75, 28 + sf * 56, 0, Math.PI * 2);
          c.fill();
        }
        drawMlrsRocket(s, b, lx, ly, -Math.PI / 2, 1.5, 0);
      }
    }
    drawMountedFlag(c, b, 92, 1140, 62, t, { mount: 'pole', staffHeight: 255, side: 'blue' });
    drawMountedFlag(c, b, 988, 1140, 62, t, { mount: 'pole', staffHeight: 255, flip: true, side: 'blue' });
    c.restore();
  },
  RADAR_BORDER_WALL(s) {
    const { c, t, b, r } = s;
    drawLayeredHorizon(c, 1245, SCENE_W, SCENE_H, t, {
      skyTop: '#060B14',
      skyMid: '#0F1B2C',
      horizonGlow: '#22364C',
      groundTop: '#16202C',
      groundBottom: '#080D14',
      ridgeFar: '#162232',
      ridgeMid: '#0E1722',
      accentColor: '#2CE8F5',
      accentAlpha: 0.09,
      ridgeAmplitude: 240,
      seed: 4.6,
    });
    clouds(s, 360, 4, 0.14);
    // Subtle drifting background radar grid
    const gridShift = (t * 22) % 64;
    c.strokeStyle = 'rgba(44, 232, 245, 0.06)';
    c.lineWidth = 1.5;
    for (let gx = -64 + gridShift; gx < SCENE_W + 64; gx += 64) {
      c.beginPath();
      c.moveTo(gx, 0);
      c.lineTo(gx, 1245);
      c.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const x = 170 + i * 246;
      const y = 980 + (i % 2) * 38;
      const isBlue = i < 2;
      const sweepHex = isBlue ? '#2CE8F5' : '#E23E3E';
      const dishAngle = Math.sin(t * 2.2 + i) * 0.72;
      // Grounded contact shadow beneath radar pylon tower base
      drawGroundedShadow(c, x, y + 242, 92, 0.6);
      // Reinforced dark-military steel radar pylon tower
      rrect(c, x - 24, y, 48, 240, 5, '#16202B', 3.5);
      drawRimStroke(c, [[x - 22, y + 1], [x + 22, y + 1]], 'rgba(208, 224, 240, 0.52)', 1.5);
      c.strokeStyle = 'rgba(195, 212, 230, 0.34)';
      c.lineWidth = 2;
      c.strokeRect(x - 22, y + 2, 44, 236);
      c.fillStyle = withAlpha(sweepHex, 0.22);
      c.fillRect(x - 16, y + 6, 8, 228);

      // Directional rotating radar sweep cone & dish assembly
      c.save();
      c.translate(x, y - 10);
      c.rotate(dishAngle);
      const coneG = c.createRadialGradient(0, -30, 10, 0, -30, 290);
      coneG.addColorStop(0, withAlpha(sweepHex, 0.36));
      coneG.addColorStop(1, withAlpha(sweepHex, 0));
      c.fillStyle = coneG;
      c.beginPath();
      c.moveTo(0, -30);
      c.arc(0, -30, 290, -Math.PI * 0.62, -Math.PI * 0.38);
      c.closePath();
      c.fill();

      c.beginPath();
      c.ellipse(0, -30, 16, 62, 0, 0, Math.PI * 2);
      fs(c, '#26323F', 3.5);
      c.strokeStyle = sweepHex;
      c.lineWidth = 2.5;
      c.stroke();
      // Feed horn spike + amber lock tip
      c.strokeStyle = INK;
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(0, -30);
      c.lineTo(28, -30);
      c.stroke();
      c.fillStyle = '#F5C542';
      c.beginPath();
      c.arc(28, -30, 4.5, 0, Math.PI * 2);
      c.fill();
      c.restore();

      // Pulsing radar acquisition rings & glow
      glowAt(c, x, y - 40, 58, sweepHex, 0.25);
      ring(c, x, y - 40, 48 + ((t * 85 + i * 42) % 170), sweepHex, 0.58, 3);
    }
    drawGroundedShadow(c, 92, 1258, 48, 0.5);
    drawGroundedShadow(c, 988, 1258, 48, 0.5);
    drawMountedFlag(c, b, 92, 1255, 52, t, { mount: 'pole', staffHeight: 205, side: 'blue' });
    drawMountedFlag(c, r, 988, 1255, 52, t, { mount: 'pole', staffHeight: 205, flip: true, side: 'red' });
  },
  JET_HANGAR_SCRAMBLE(s) {
    const { c, t, u, b } = s;
    c.save();
    backdrop(s, 0.62);
    clouds(s, 360, 4, 0.16);
    parallaxMidground25D(s, 1240, { samSilhouettes: true, smokePlumes: 2, shiftDir: -1 });
    ground(s, 1240, 0.03);
    const apron = c.createLinearGradient(0, 1240, 0, SCENE_H);
    apron.addColorStop(0, '#323946');
    apron.addColorStop(1, '#1b2029');
    c.fillStyle = apron;
    c.fillRect(0, 1240, SCENE_W, SCENE_H - 1240);

    // Hardened arched concrete aircraft shelter (HAS) with angled 2.5D shadow
    angledShadow25D(c, CX, 1254, 495, 30, 32, 0.54);
    poly(c, [[52, 1245], [52, 760], [180, 610], [900, 610], [1028, 760], [1028, 1245]], '#4a5363', 5);
    c.fillStyle = 'rgba(255,255,255,0.14)';
    c.fillRect(180, 614, 720, 12);
    rrect(c, 146, 756, 788, 488, 6, '#131822', 5);
    for (const lx of [320, CX, 760]) {
      rrect(c, lx - 44, 770, 88, 14, 3, '#fff0c2', 2);
      glowAt(c, lx, 830, 220, '#ffcf7a', 0.24);
    }

    // Spinning crimson scramble klaxon beacon above shelter door
    const pulse = 0.5 + 0.5 * Math.sin(t * 10);
    rrect(c, CX - 22, 668, 44, 34, 8, pulse > 0.5 ? '#ff3c3c' : '#6c1e1e', 3);
    glowAt(c, CX, 685, 200, '#ff3030', 0.34 + 0.46 * pulse);

    // Afterburning Blue fighter scrambling rapidly with radial tarmac exhaust spill
    const jx = 290 + ease(u) * 510;
    if (u > 0.32) {
      explosionLightSpill25D(c, jx - 175, 1185, 210, 1265, '#ff9830', 0.72);
      sparks(c, jx - 165, 1205, t, 14, '#ffbe55', 110);
    }
    angledShadow25D(c, jx, 1248, 192, 24, 28, 0.56);
    jet(s, b, jx, 1180, 1.65, false, u > 0.35 ? 1.15 : 0.25);

    angledShadow25D(c, 192, 1292, 22, 6, 12, 0.45);
    angledShadow25D(c, 888, 1292, 22, 6, 12, 0.45);
    soldier(s, b, 192, 1272, 0.78, 0, 'rifle', false, { stance: 'low_ready', noFire: true });
    soldier(s, b, 888, 1272, 0.78, 2, 'rifle', true, { stance: 'low_ready', noFire: true });
    c.restore();
  },
  AIRPORT_EVAC_CROWD(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.62);
    clouds(s, 350, 4, 0.16);
    ground(s, 1185, 0.02);
    // Modern international airport glass-and-steel terminal with cantilevered roof shadow
    contactShadow(c, CX, 1192, 470, 22, 0.45);
    rrect(c, 74, 756, 932, 428, 8, '#c8d2de', 4.5);
    // Cantilevered steel roof overhang
    poly(c, [[46, 758], [1034, 758], [1006, 730], [74, 730]], '#5a6578', 4);
    // Warm-lit glass terminal curtain wall bays
    for (let i = 0; i < 7; i++) {
      const wx = 114 + i * 124;
      rrect(c, wx, 804, 102, 166, 5, '#2b4766', 3.5);
      c.fillStyle = 'rgba(255,222,154,0.32)';
      c.fillRect(wx + 6, 810, 90, 154);
      // Glass diagonal specular reflection
      c.fillStyle = 'rgba(255,255,255,0.16)';
      poly(c, [[wx + 8, 810], [wx + 42, 810], [wx + 12, 960], [wx + 8, 960]], 'rgba(0,0,0,0)', 0);
      c.fill();
    }
    // Crisp LED departure board showing CANCELLED with blinking red status alert
    rrect(c, 244, 1008, 592, 76, 8, '#0b1220', 4);
    const blink = Math.sin(t * 7) > 0;
    c.fillStyle = blink ? '#ff3d3d' : '#702020';
    c.beginPath();
    c.arc(278, 1046, 8, 0, Math.PI * 2);
    c.fill();
    c.save();
    c.beginPath();
    c.rect(294, 1012, 534, 68);
    c.clip();
    c.fillStyle = '#ffd24a';
    c.font = '700 28px "JetBrains Mono", monospace';
    c.textAlign = 'center';
    c.fillText('DEPARTURES  ·  CANCELLED', CX + 14, 1055);
    c.restore();

    drawMountedFlag(c, b, 945, 745, 68, t, { mount: 'mast', staffHeight: 195, side: 'blue' });
    // Grounded surging evacuee crowd at terminal curb
    for (let i = 0; i < 10; i++) {
      civilian(
        s,
        142 + i * 86 + Math.sin(t * 2.2 + i) * 7,
        1202 + (i % 3) * 28,
        0.9 + (i % 3) * 0.08,
        i,
        i % 3 === 0 ? 'suit' : i % 3 === 1 ? 'pack' : 'coat',
        false,
        i,
      );
    }
    // Evacuation aircraft climbing rapidly overhead
    jet(s, b, 260 + u * 540, 545 - u * 60, 0.85, false, 0.45);
  },
  FPV_DRONE_COCKPIT(s) {
    const { c, t, u, b, r } = s;
    const diveScale = 0.28 + Math.pow(u, 1.55) * 3.1;
    const roll = Math.sin(t * 2.1) * 0.1 + (u > 0.65 ? Math.sin(t * 11) * 0.04 : 0);
    const pitchDrop = (u - 0.5) * 260;

    c.save();
    // Tilted FPV camera world space
    c.translate(CX, CY - 40);
    c.rotate(roll);
    c.translate(-CX, -(CY - 40));

    backdrop(s, 0.52);
    mountains(s, 960 - pitchDrop * 0.35, shadeHex(LIGHTS[s.p.light].ground, -0.25), 185, 4.1, false);
    ground(s, 960 - pitchDrop * 0.35, -0.06);

    // Perspective highway rushing outward as drone dives
    const vanishY = 890 - pitchDrop * 0.4;
    poly(
      c,
      [
        [CX - 36, vanishY],
        [CX + 36, vanishY],
        [CX + 560, SCENE_H + 120],
        [CX - 560, SCENE_H + 120],
      ],
      '#242a34',
      4,
    );
    // Dashed center stripe racing past
    c.strokeStyle = 'rgba(235,220,165,0.72)';
    c.lineWidth = 6;
    c.setLineDash([36, 36]);
    c.lineDashOffset = t * 240;
    c.beginPath();
    c.moveTo(CX, vanishY + 20);
    c.lineTo(CX, SCENE_H + 80);
    c.stroke();
    c.setLineDash([]);

    // Target enemy `r` tank growing rapidly in crosshair center
    const tankY = vanishY + 95 + u * 165;
    tank(s, r, CX + Math.sin(t * 1.4) * (1 - u) * 42, tankY, diveScale, false, -0.1, true);
    c.restore();

    // Quadcopter propeller arm tips & spinning prop blur circles at 4 corners
    const propCorners = [
      [115, 290],
      [SCENE_W - 115, 290],
      [115, 1320],
      [SCENE_W - 115, 1320],
    ];
    for (const [px, py] of propCorners) {
      const ang = Math.atan2(py - CY, px - CX);
      c.strokeStyle = INK;
      c.lineWidth = 24;
      c.beginPath();
      c.moveTo(px + Math.cos(ang) * 160, py + Math.sin(ang) * 160);
      c.lineTo(px, py);
      c.stroke();
      c.strokeStyle = '#252d3a';
      c.lineWidth = 14;
      c.stroke();
      // Spinning translucent prop arc
      c.strokeStyle = withAlpha(b.highlight, 0.28);
      c.lineWidth = 8;
      c.beginPath();
      c.arc(px, py, 96, t * 28, t * 28 + Math.PI * 1.35);
      c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.22)';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(px, py, 94, 0, Math.PI * 2);
      c.stroke();
    }

    // Crisp military FPV OSD reticle + telemetry HUD
    const lockCol = u > 0.65 ? '#ff4646' : '#facc15';
    brackets(c, CX, 910, 128 - u * 44, lockCol, 4);
    c.strokeStyle = withAlpha(lockCol, 0.85);
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(CX - 54, 910);
    c.lineTo(CX - 18, 910);
    c.moveTo(CX + 18, 910);
    c.lineTo(CX + 54, 910);
    c.moveTo(CX, 856);
    c.lineTo(CX, 892);
    c.moveTo(CX, 928);
    c.lineTo(CX, 964);
    c.stroke();

    // Horizon pitch ladder lines
    c.strokeStyle = 'rgba(130,255,175,0.55)';
    c.lineWidth = 2;
    for (const dy of [-130, -65, 65, 130]) {
      c.beginPath();
      c.moveTo(CX - 220, 910 + dy);
      c.lineTo(CX - 165, 910 + dy);
      c.moveTo(CX + 165, 910 + dy);
      c.lineTo(CX + 220, 910 + dy);
      c.stroke();
    }

    // OSD text readouts
    c.fillStyle = '#d1fae5';
    c.font = '700 22px "JetBrains Mono", monospace';
    c.fillText(`FPV // ${b.name.slice(0, 8).toUpperCase()}`, 88, 340);
    c.fillText(`ALT ${Math.max(2, Math.round((1 - u) * 185))}M`, 88, 374);
    c.fillText(`SPD ${Math.round(92 + u * 86)} KM/H`, SCENE_W - 280, 340);
    c.fillStyle = u > 0.72 ? '#ff5959' : '#6ee7b7';
    c.fillText(`RSSI ${Math.max(12, Math.round((1 - u * 0.75) * 98))}%`, SCENE_W - 280, 374);
    c.fillStyle = '#fde047';
    c.textAlign = 'center';
    c.fillText(u > 0.65 ? 'ARMED // TERMINAL DIVE' : 'ARMED // LOCKING', CX, 1265);
    c.textAlign = 'left';

    // Impact blast + optional glitch static strictly gated behind s.glitch === true
    if (u > 0.88) {
      const gK = clamp01((u - 0.88) / 0.12);
      glowAt(c, CX, 910, 420 * gK, '#ff8c2b', 0.85 * gK);
      sparks(c, CX, 910, t * 2, 22, '#ffd166', 240);
      if (s.glitch) {
        for (let i = 0; i < 65; i++) {
          const sy = 250 + ((i * 197 + Math.floor(t * 240) * 53) % 1160);
          const sx = ((i * 313 + Math.floor(t * 180) * 97) % 900);
          const sw = 40 + ((i * 47) % 190);
          c.fillStyle = i % 3 === 0 ? `rgba(255,255,255,${0.45 * gK})` : `rgba(12,18,28,${0.6 * gK})`;
          c.fillRect(sx, sy, sw, 4 + (i % 7));
        }
        c.fillStyle = `rgba(255,255,255,${0.28 * gK})`;
        c.fillRect(0, 820 + Math.sin(t * 90) * 180, SCENE_W, 44);
      }
      c.fillStyle = '#ff4646';
      c.font = '800 54px "JetBrains Mono", monospace';
      c.textAlign = 'center';
      c.fillText('SIGNAL LOST', CX, 930);
      c.textAlign = 'left';
    }
  },
  USV_DRONE_BOAT_RUN(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.56);
    clouds(s, 360, 4, 0.14);
    glowAt(c, 780, 470, 210, '#8ec5ff', 0.26); // moonlight
    sea(s, 1020, '#0c233f', '#040b18', 12);

    // Distant enemy `r` frigate silhouette on horizon
    const shipX = 760 - u * 55;
    const shipY = 1035;
    ship(s, r, shipX, shipY, 0.58 + u * 0.24, true);

    // Unmanned explosive surface drone boat (USV) skimming foreground waves toward target
    const boatX = lerp(195, shipX - 65, ease(u));
    const boatY = lerp(1290, 1085, ease(u)) + Math.sin(t * 16) * 5;
    const sc = lerp(1.18, 0.72, u);

    // Bright foaming white V-wake & spray tail behind USV
    const wakePts = [
      [boatX - 24 * sc, boatY - 8 * sc],
      [boatX - 270 * sc, boatY + 95 * sc],
      [boatX - 180 * sc, boatY + 125 * sc],
      [boatX - 16 * sc, boatY + 12 * sc],
    ];
    c.fillStyle = 'rgba(218,242,255,0.42)';
    c.beginPath();
    wakePts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fill();
    for (let i = 0; i < 10; i++) {
      const sp = (t * 2.4 + i * 0.19) % 1;
      c.fillStyle = withAlpha('#e6f6ff', (1 - sp) * 0.65);
      c.beginPath();
      c.arc(boatX - 28 * sc - sp * 140 * sc, boatY + (i % 2 ? 12 : -8) * sp * 28 - Math.sin(sp * Math.PI) * 26 * sc, 5 * (1 - sp * 0.4), 0, Math.PI * 2);
      c.fill();
    }

    // USV hull (Borderlands inked)
    c.save();
    c.translate(boatX, boatY);
    c.scale(sc, sc);
    c.rotate(-0.08 + Math.sin(t * 12) * 0.03);
    contactShadow(c, 0, 18, 120, 16, 0.48);
    poly(c, [[-118, 14], [95, 16], [136, -8], [72, -26], [-108, -22]], '#1f2937', 4.5);
    // Faction `b` stripe + explosive nose cone
    poly(c, [[-82, -16], [58, -18], [46, -4], [-86, -4]], b.primary, 2.5);
    poly(c, [[72, -25], [134, -8], [94, 4]], '#dc2626', 3);
    // Optical EO gimbal mast + satcom dome + rim highlight
    rrect(c, -22, -46, 36, 22, 4, '#334155', 3);
    c.beginPath();
    c.arc(-32, -46, 11, 0, Math.PI * 2);
    fs(c, '#cbd5e1', 2.5);
    c.strokeStyle = 'rgba(220,240,255,0.75)';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(-104, -22);
    c.lineTo(126, -9);
    c.stroke();
    c.restore();

    // Impact fireball at u > 0.84
    if (u > 0.84) {
      const k = (u - 0.84) / 0.16;
      glowAt(c, shipX - 35, shipY - 25, 220 * k, '#ff9f1c', 0.9);
      sparks(c, shipX - 35, shipY - 25, t, 24, '#ffd166', 180 * k);
      ring(c, shipX - 35, shipY - 25, 50 + k * 210, '#ff6b35', 0.85 * (1 - k * 0.4), 5);
    }
  },
  SAT_COMMS_DISH_JAM(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.64);
    clouds(s, 330, 5, 0.18);
    mountains(s, 1120, '#2a3346', 235, 5.2, false);
    ground(s, 1120, -0.05);

    // Distant orbital `b` relay satellite high in dusk sky
    const satX = 760;
    const satY = 395;
    satellite(s, b, satX, satY, 0.65, 0.35 + Math.sin(t * 0.7) * 0.08);

    // Tactical ground satellite comms dish on armored mast (`b`)
    const dishX = 335;
    const dishY = 1140;
    contactShadow(c, dishX, 1165, 130, 20, 0.48);
    drawMountedFlag(c, b, 150, 1158, 54, t, { mount: 'pole', staffHeight: 290, side: 'blue' });

    // Concrete/steel dish pedestal + equipment shelter
    rrect(c, dishX - 95, dishY - 62, 190, 82, 6, '#334155', 4);
    rrect(c, dishX - 80, dishY - 48, 72, 46, 3, b.primary, 2.5);
    // Dish arm & parabolic reflector aimed up toward satellite
    c.save();
    c.translate(dishX + 12, dishY - 68);
    c.rotate(-0.68 + Math.sin(t * 6) * (u > 0.4 ? 0.03 : 0.005));
    c.beginPath();
    c.arc(0, -52, 118, Math.PI * 0.18, Math.PI * 0.82);
    c.quadraticCurveTo(0, -10, -96, -10);
    c.closePath();
    fs(c, '#cbd5e1', 4.5);
    // Rim highlight on dish bowl
    c.strokeStyle = 'rgba(255,255,255,0.75)';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, -52, 114, Math.PI * 0.24, Math.PI * 0.76);
    c.stroke();
    // Feedhorn tripod
    c.strokeStyle = INK;
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(-58, -16);
    c.lineTo(0, -120);
    c.lineTo(58, -16);
    c.stroke();
    c.beginPath();
    c.arc(0, -120, 12, 0, Math.PI * 2);
    fs(c, b.highlight, 3);
    c.restore();

    // Uplink beam breaking up under enemy `r` EW interference
    const linkStrength = Math.max(0, 1 - u * 1.15);
    if (linkStrength > 0.05) {
      c.strokeStyle = withAlpha('#38bdf8', linkStrength * 0.75);
      c.lineWidth = 5;
      c.setLineDash([18, 16]);
      c.lineDashOffset = -t * 140;
      c.beginPath();
      c.moveTo(dishX + 62, dishY - 140);
      c.lineTo(satX, satY);
      c.stroke();
      c.setLineDash([]);
    }

    // Crimson `r` EW jamming interference arcs sweeping in from horizon
    const jamAlpha = clamp01((u - 0.18) / 0.4);
    for (let i = 0; i < 6; i++) {
      const rad = 110 + ((t * 210 + i * 95) % 620);
      c.strokeStyle = withAlpha(r.highlight, jamAlpha * (1 - rad / 740) * 0.82);
      c.lineWidth = 5;
      c.beginPath();
      c.arc(920, 1080, rad, Math.PI * 0.95, Math.PI * 1.52);
      c.stroke();
    }

    // Crisp HUD Signal Strength Bars dropping from 5 green bars -> NO CARRIER
    const bars = u < 0.25 ? 5 : u < 0.45 ? 3 : u < 0.68 ? 1 : 0;
    rrect(c, 695, 625, 290, 185, 10, 'rgba(8,14,24,0.88)', 3.5);
    c.fillStyle = bars === 0 ? '#ef4444' : '#e2e8f0';
    c.font = '700 20px "JetBrains Mono", monospace';
    c.fillText(bars === 0 ? 'LINK LOST // EW JAM' : 'SATCOM UPLINK', 718, 662);
    for (let i = 0; i < 5; i++) {
      const active = i < bars && (bars > 1 || Math.sin(t * 22) > 0);
      const bh = 22 + i * 16;
      rrect(
        c,
        724 + i * 48,
        772 - bh,
        34,
        bh,
        4,
        active ? (bars <= 2 ? '#ef4444' : '#22c55e') : '#1e293b',
        2.5,
      );
    }
  },
  UNDERGROUND_MISSILE_TUNNEL(s) {
    const { c, t, u, b } = s;
    // Deep subterranean ribbed blast concrete cavern
    const bg = c.createRadialGradient(CX, 790, 60, CX, 790, 760);
    bg.addColorStop(0, '#1f2937');
    bg.addColorStop(1, '#070a10');
    c.fillStyle = bg;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Tunnel vaulted arch ribs receding into mountain cavern
    for (let i = 0; i < 6; i++) {
      const inset = i * 44;
      c.strokeStyle = i % 2 === 0 ? '#334155' : '#1e293b';
      c.lineWidth = 18 - i * 1.6;
      c.beginPath();
      c.arc(CX, 980, 465 - inset, Math.PI, 0);
      c.stroke();
      // Amber tunnel ceiling work lamps
      glowAt(c, CX, 535 + inset * 0.72, 95 - i * 10, '#f59e0b', 0.34 - i * 0.04);
    }

    // Tunnel concrete floor & recessed steel rails
    ground(s, 1185, -0.2);
    c.strokeStyle = '#64748b';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(420, 1185);
    c.lineTo(250, 1540);
    c.moveTo(660, 1185);
    c.lineTo(830, 1540);
    c.stroke();

    // Rolling mobile TEL missile launchers (`b`) emerging as blast doors slide wide
    const doorOpen = ease(clamp01(u / 0.55));
    const rollout = ease(clamp01((u - 0.18) / 0.78));
    truck(s, b, lerp(CX - 90, CX - 135, rollout), lerp(1165, 1235, rollout), lerp(0.84, 1.15, rollout), false, 'missile', 0.25 + rollout * 0.35, false);
    truck(s, b, lerp(CX + 125, CX + 175, rollout), lerp(1160, 1225, rollout), lerp(0.82, 1.12, rollout), true, 'missile', 0.22 + rollout * 0.35, false);

    // Twin heavy armored concrete & steel blast doors sliding left/right from center
    const slide = doorOpen * 410;
    for (const dir of [-1, 1]) {
      const dx = dir < 0 ? 75 - slide : CX + slide;
      rrect(c, dx, 505, 465, 685, 6, '#2b3444', 5);
      // Hazard yellow/black chevron strip along blast door edge
      const edgeX = dir < 0 ? dx + 435 : dx;
      c.fillStyle = '#eab308';
      c.fillRect(edgeX, 515, 24, 665);
      c.fillStyle = INK;
      for (let sy = 530; sy < 1160; sy += 48) {
        c.fillRect(edgeX, sy, 24, 22);
      }
    }
  },
  FOREIGN_ARMS_AIRLIFT(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.66);
    clouds(s, 330, 4, 0.16);
    ground(s, 1185, -0.14);
    roadBand(s, 1190, 320);

    // Overhead airfield floodlight towers casting bright diagonal cones
    for (const fx of [185, 895]) {
      glowAt(c, fx, 460, 140, '#fff7cc', 0.45);
      const cone = c.createLinearGradient(fx, 460, CX, 1260);
      cone.addColorStop(0, 'rgba(255,244,195,0.26)');
      cone.addColorStop(1, 'rgba(255,244,195,0)');
      c.fillStyle = cone;
      c.beginPath();
      c.moveTo(fx - 22, 460);
      c.lineTo(fx + 22, 460);
      c.lineTo(fx + 265, 1260);
      c.lineTo(fx - 225, 1260);
      c.closePath();
      c.fill();
      rrect(c, fx - 12, 460, 24, 735, 3, '#1e293b', 3);
    }

    // Giant rear military cargo aircraft fuselage & lowered ramp on left side
    contactShadow(c, 360, 1225, 340, 28, 0.55);
    // Tail boom & high swept T-tail
    poly(c, [[0, 465], [340, 465], [470, 620], [520, 960], [0, 960]], '#334155', 5);
    poly(c, [[60, 465], [175, 290], [295, 290], [215, 465]], '#475569', 4.5);
    // Dark illuminated cargo bay mouth
    rrect(c, 160, 695, 310, 265, 8, '#0b1019', 4);
    glowAt(c, 315, 825, 175, '#f59e0b', 0.24);
    // Lowered steel hydraulic cargo ramp sloping down to apron
    poly(c, [[305, 960], [470, 960], [745, 1215], [585, 1215]], '#475569', 5);
    // Conveyor rollers along ramp
    for (let i = 0; i < 6; i++) {
      const k = i / 5;
      rrect(c, lerp(360, 645, k), lerp(970, 1190, k), 32, 10, 3, '#94a3b8', 2);
    }

    // Marked weapon & missile crates (`b` stencils) sliding down ramp onto tarmac
    for (let i = 0; i < 3; i++) {
      const cu = (u + i * 0.34) % 1;
      const cx = lerp(330, 820, cu);
      const cy = cu < 0.62 ? lerp(915, 1175, cu / 0.62) : 1175;
      c.save();
      c.translate(cx, cy);
      if (cu < 0.62) c.rotate(0.68);
      contactShadow(c, 0, 28, 52, 10, 0.35);
      rrect(c, -48, -42, 96, 56, 4, '#4d5b3e', 3.5);
      c.fillStyle = b.primary;
      c.fillRect(-38, -28, 28, 18);
      c.strokeStyle = '#cbd5e1';
      c.lineWidth = 2;
      c.strokeRect(-42, -36, 84, 44);
      c.restore();
    }

    // Ground crew loadmasters directing crates (`b`) — scaled against giant cargo ramp, zero gunfire
    soldier(s, b, 535, 1245, 0.78, 0.5, 'none', true);
    soldier(s, b, 905, 1245, 0.78, 2.2, 'rifle', true, { stance: 'low_ready', noFire: true });
  },
  CUTSCENE_WAR_ROOM_SATIRE(s) {
    const { c, t, u, stylePreset } = s;
    const b = styleTheme(s, s.b);
    const r = styleTheme(s, s.r);
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isFlir = stylePreset === 'FLIR_RECON';
    if (u < 0.3) {
      // Cut 1: High-angle overhead war-room tactical map table
      warBase(s);
      rrect(c, 105, 480, 870, 820, 26, isNeon ? '#1a0938' : isFlir ? '#111824' : '#261b14', 8);
      rrect(c, 145, 520, 790, 740, 14, isNeon ? '#080218' : isFlir ? '#04080e' : '#0c2630', 5);
      // Grid lines & crooked wooden force markers
      c.strokeStyle = isNeon ? 'rgba(0,245,255,0.32)' : isFlir ? 'rgba(255,176,32,0.26)' : 'rgba(56,189,248,0.22)';
      c.lineWidth = 2;
      for (let x = 220; x < 900; x += 95) {
        c.beginPath();
        c.moveTo(x, 535);
        c.lineTo(x, 1245);
        c.stroke();
      }
      for (let y = 590; y < 1210; y += 95) {
        c.beginPath();
        c.moveTo(160, y);
        c.lineTo(920, y);
        c.stroke();
      }
      // Crooked scattered red & blue map tokens
      for (let i = 0; i < 6; i++) {
        const th = i % 2 === 0 ? b : r;
        c.save();
        c.translate(280 + (i % 3) * 230, 710 + Math.floor(i / 3) * 240);
        c.rotate((i - 2.5) * 0.28 + Math.sin(t * 2 + i) * 0.05);
        rrect(c, -28, -18, 56, 36, 4, th.primary, 4);
        c.restore();
      }
      // Spilled mug rings & scattered manila folders
      c.strokeStyle = isNeon ? 'rgba(255,42,133,0.65)' : 'rgba(120,68,30,0.65)';
      c.lineWidth = 6;
      c.beginPath();
      c.arc(760, 645, 42, 0.2, Math.PI * 1.85);
      c.stroke();
      for (let i = 0; i < 3; i++) {
        c.save();
        c.translate(275 + i * 65, 1110 - i * 18);
        c.rotate(-0.22 + i * 0.16);
        rrect(c, -70, -48, 140, 96, 4, isNeon ? '#261447' : isFlir ? '#f59e0b' : '#e7d5a8', 3.5);
        c.fillStyle = isNeon ? '#ff2a85' : isFlir ? '#fef08a' : '#ef4444';
        c.fillRect(-52, -32, 48, 12);
        c.restore();
      }
    } else if (u < 0.72) {
      // Cut 2: Rapid whip-pan between two over-medaled commanders tossing folders while red hotline bounces
      const cu = clamp01((u - 0.3) / 0.42);
      const whip = Math.sin(cu * Math.PI * 3.0) * 195;
      warBase(s);

      c.save();
      c.translate(whip, 0);
      for (const [cx, flip, th, wavePhase] of [
        [285, false, b, 0],
        [795, true, r, 1.5],
      ] as const) {
        c.save();
        c.translate(cx, 885);
        c.scale(flip ? -1 : 1, 1);
        poly(c, [[-95, 180], [-78, -20], [78, -20], [95, 180]], isFlir ? '#f59e0b' : '#232e3f', 5.5);
        for (let m = 0; m < 6; m++) {
          c.fillStyle = isNeon ? (m % 2 === 0 ? '#00f5ff' : '#ff2a85') : m % 2 === 0 ? '#facc15' : '#ef4444';
          c.fillRect(-52 + (m % 3) * 24, 34 + Math.floor(m / 3) * 18, 16, 12);
        }
        const armAng = -0.6 + Math.sin(t * 14 + wavePhase) * 0.45;
        c.save();
        c.translate(54, 18);
        c.rotate(armAng);
        rrect(c, 0, -14, 115, 28, 10, isFlir ? '#f59e0b' : '#2c394d', 4.5);
        c.restore();
        c.beginPath();
        c.arc(0, -68, 48, 0, Math.PI * 2);
        fs(c, isFlir ? '#fef08a' : '#e2b590', 4.5);
        poly(c, [[-62, -96], [76, -96], [52, -138], [-54, -138]], th.primary, 4.5);
        c.restore();
      }

      // Flying manila folders arcing mid-air between them
      for (let i = 0; i < 5; i++) {
        const fp = (t * 1.15 + i * 0.2) % 1;
        const fx = lerp(330, 750, i % 2 === 0 ? fp : 1 - fp);
        const fy = 780 - Math.sin(fp * Math.PI) * (170 + (i % 3) * 55);
        c.save();
        c.translate(fx, fy);
        c.rotate(t * 6 + i);
        rrect(c, -36, -24, 72, 48, 3, isNeon ? '#1e0a42' : isFlir ? '#fef08a' : '#f3e5ab', 3.5);
        c.fillStyle = isNeon ? '#00f5ff' : '#dc2626';
        c.fillRect(-26, -14, 28, 8);
        c.restore();
      }
      c.restore();

      // Foreground conference desk & violently bouncing red rotary hotline phone
      rrect(c, 80, 1030, 920, 265, 16, isNeon ? '#14062b' : isFlir ? '#0b1017' : '#2b1c12', 6);
      const bounce = Math.abs(Math.sin(t * 28)) * 22;
      const tilt = Math.sin(t * 56) * 0.14;
      c.save();
      c.translate(CX, 1020 - bounce);
      c.rotate(tilt);
      rrect(c, -78, -28, 156, 62, 10, isNeon ? '#ff2a85' : isFlir ? '#ffb020' : '#dc2626', 5);
      poly(c, [[-98, -32], [-58, -68], [58, -68], [98, -32], [68, -22], [-68, -22]], isNeon ? '#00f5ff' : isFlir ? '#fef08a' : '#ef4444', 5);
      for (const side of [-1, 1]) {
        c.strokeStyle = isNeon ? '#00f5ff' : '#fde047';
        c.lineWidth = 5;
        c.beginPath();
        c.arc(side * 104, -52, 26, side > 0 ? -0.9 : Math.PI - 0.9, side > 0 ? 0.9 : Math.PI + 0.9);
        c.stroke();
      }
      c.restore();
    } else {
      // Cut 3: Stepped cel-shaded comic freeze-frame with halftone dots, speed-lines & starburst (zero text)
      c.fillStyle = isNeon ? '#0b0320' : isFlir ? '#04070b' : '#181824';
      c.fillRect(0, 0, SCENE_W, SCENE_H);
      poly(c, [[0, 320], [SCENE_W, 320], [SCENE_W, 1020], [0, 860]], b.shadow, 0);
      poly(c, [[0, 860], [SCENE_W, 1020], [SCENE_W, 1480], [0, 1480]], shadeHex(r.primary, -0.35), 0);

      // Stepped halftone comic dot field
      c.fillStyle = isNeon ? 'rgba(0,245,255,0.16)' : isFlir ? 'rgba(255,176,32,0.12)' : 'rgba(255,255,255,0.12)';
      for (let gx = 80; gx < SCENE_W; gx += 46) {
        for (let gy = 360; gy < 1440; gy += 46) {
          c.beginPath();
          c.arc(gx, gy, 5, 0, Math.PI * 2);
          c.fill();
        }
      }

      // Radial speed-lines converging on chaotic hotline freeze-frame
      c.strokeStyle = styleInk();
      c.lineWidth = 5 * styleLwScale();
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        c.beginPath();
        c.moveTo(CX + Math.cos(a) * 235, 860 + Math.sin(a) * 235);
        c.lineTo(CX + Math.cos(a) * 620, 860 + Math.sin(a) * 620);
        c.stroke();
      }

      // Comic jagged graphic starburst flash centered over frozen phone
      const pts: number[][] = [];
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const rad = i % 2 === 0 ? 275 : 175;
        pts.push([CX + Math.cos(a) * rad, 860 + Math.sin(a) * rad]);
      }
      poly(c, pts, isNeon ? '#00f5ff' : isFlir ? '#ffb020' : '#facc15', 8);

      // Frozen ringing phone silhouette at epicenter of starburst
      rrect(c, CX - 92, 835, 184, 72, 12, isNeon ? '#ff2a85' : isFlir ? '#fef08a' : '#dc2626', 6);
      poly(c, [[CX - 116, 825], [CX - 68, 780], [CX + 68, 780], [CX + 116, 825], [CX + 82, 838], [CX - 82, 838]], isNeon ? '#1e0a42' : '#ef4444', 6);

      c.strokeStyle = styleInk();
      c.lineWidth = 18 * styleLwScale();
      c.strokeRect(42, 330, SCENE_W - 84, 1130);
    }
  },
  BOMBER_CARPET_RUN(s) {
    const { c, t, u, b, era } = s;
    backdrop(s, 0.58);
    clouds(s, 440, 5, 0.22);
    mountains(s, 1085, '#303949', 180, 6.2, true);
    ground(s, 1085, -0.02);

    // Target industrial depot silhouette along horizon
    for (const [bx, bw, bh] of [[240, 95, 75], [380, 120, 95], [560, 110, 82], [720, 140, 105]] as const) {
      rrect(c, bx, 1095 - bh, bw, bh, 4, '#242c38', 3.5);
    }

    // 3-ship heavy bomber wedge formation sweeping cleanly across upper center (y = 485..655)
    const leadX = lerp(220, 810, u);
    const planes: Array<[number, number, number]> = [
      [leadX, 535, 1.08],
      [leadX - 185, 470, 0.82],
      [leadX - 185, 605, 0.82],
    ];
    for (let pi = 0; pi < planes.length; pi++) {
      const [px, py, pk] = planes[pi];
      if (era === 'MODERN') {
        jet(s, b, px, py, pk, false, 1.1);
      } else {
        // WWII / heavy multi-engine prop bomber silhouette
        c.save();
        c.translate(px, py);
        c.scale(pk, pk);
        poly(c, [[-82, -8], [-22, -16], [56, -12], [86, 0], [56, 12], [-78, 12]], b.armor, 3.5);
        poly(c, [[-18, -8], [-46, -68], [-20, -68], [22, -8]], b.armorHighlight, 3.2);
        poly(c, [[-18, 8], [-46, 68], [-20, 68], [22, 8]], shadeHex(b.armor, -0.15), 3.2);
        // Spinning radial prop blurs on wings
        for (const ey of [-34, 34]) {
          c.fillStyle = 'rgba(226,232,240,0.48)';
          c.fillRect(-10, ey - 14, 5, 28);
        }
        c.restore();
      }
    }

    // Sequential falling bomb sticks walking fiery explosions across the depot corridor
    for (let bi = 0; bi < 6; bi++) {
      const cyc = (t * 0.48 + bi * 0.16) % 1;
      const bx = 240 + bi * 112;
      if (cyc < 0.56) {
        const fp = cyc / 0.56;
        const by = lerp(555, 1085, fp * fp);
        c.save();
        c.translate(bx, by);
        c.rotate(0.85);
        rrect(c, -12, -5, 24, 10, 4, '#1e293b', 2.4);
        c.restore();
      } else {
        const ip = (cyc - 0.56) / 0.44;
        glowAt(c, bx, 1080, 155 * (1 - ip * 0.35), '#ff6b1a', 0.92 * (1 - ip));
        glowAt(c, bx, 1080, 66, '#fde047', 0.95 * (1 - ip));
        ring(c, bx, 1085, 24 + ip * 115, '#fb923c', 1 - ip, 4);
      }
    }
  },
  DRONE_SWARM_STRIKE(s) {
    const { c, t, b, r } = s;
    backdrop(s, 0.55);
    clouds(s, 330, 4, 0.16);
    mountains(s, 1085, '#3b4252', 230, 4.7, true);
    ground(s, 1085, 0.04);

    // Enemy armor & mobile radar targets on ground below
    tank(s, r, 330, 1135, 0.78, true, -0.05, true);
    tank(s, r, 745, 1142, 0.82, true, -0.05, true);

    // Swarm of 12 delta-wing FPV/loitering drones diving steeply from upper sky
    const targetXs = [330, 745];
    for (let di = 0; di < 12; di++) {
      const cyc = (t * 0.55 + di * 0.11) % 1;
      const tx = targetXs[di % 2] + ((di % 3) - 1) * 28;
      const ty = 1118;
      const sx = 120 + ((di * 137) % 840);
      const sy = 420 + ((di * 59) % 150);

      if (cyc < 0.72) {
        const fp = cyc / 0.72;
        const dx = lerp(sx, tx, fp);
        const dy = lerp(sy, ty, fp * fp);
        const ang = Math.atan2(ty - sy, tx - sx);

        // Faint dashed swarm telemetry path
        c.strokeStyle = 'rgba(239, 68, 68, 0.25)';
        c.lineWidth = 1.6;
        c.setLineDash([6, 8]);
        c.beginPath();
        c.moveTo(dx, dy);
        c.lineTo(tx, ty);
        c.stroke();
        c.setLineDash([]);

        // Delta loitering munition silhouette
        c.save();
        c.translate(dx, dy);
        c.rotate(ang);
        poly(c, [[-18, -14], [20, 0], [-18, 14], [-10, 0]], b.armorHighlight, 2.8);
        c.fillStyle = '#ef4444';
        c.beginPath();
        c.arc(6, 0, 3.2, 0, Math.PI * 2);
        c.fill();
        c.restore();
      } else {
        const ip = (cyc - 0.72) / 0.28;
        glowAt(c, tx, ty - 10, 115 * (1 - ip * 0.4), '#fb923c', 0.9 * (1 - ip));
        ring(c, tx, ty - 8, 16 + ip * 86, '#fde047', 1 - ip, 3.8);
        sparks(c, tx, ty - 12, t + di, 8, '#fef08a', 85);
      }
    }
  },
  CRUISE_MISSILE_LOW_ALT(s) {
    const { c, t, b } = s;
    backdrop(s, 0.56);
    clouds(s, 360, 5, 0.2);

    // High-speed terrain canyon parallax scrolling beneath the missile (right -> left motion illusion)
    c.save();
    const scroll1 = (t * 210) % 1080;
    const scroll2 = (t * 420) % 1080;
    for (let rep = -1; rep <= 1; rep++) {
      mountains(s, 1020, '#333d4f', 240, 2.2 + rep * 0.01, true);
      c.fillStyle = '#1f2633';
      poly(
        c,
        [
          [rep * 1080 - scroll1, 1190],
          [rep * 1080 + 260 - scroll1, 1030],
          [rep * 1080 + 580 - scroll1, 1125],
          [rep * 1080 + 880 - scroll1, 995],
          [rep * 1080 + 1080 - scroll1, 1190],
          [rep * 1080 + 1080 - scroll1, SCENE_H],
          [rep * 1080 - scroll1, SCENE_H],
        ],
        '#252c38',
        3.5,
      );
    }
    // Blurring ground speed streaks
    c.strokeStyle = 'rgba(226, 232, 240, 0.25)';
    c.lineWidth = 3;
    for (let si = 0; si < 8; si++) {
      const sx = ((1080 - ((scroll2 * 1.4 + si * 210) % 1280)) + 1280) % 1280 - 100;
      const sy = 1090 + (si % 4) * 32;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx + 115, sy);
      c.stroke();
    }
    c.restore();

    // Hero low-altitude cruise missile hugging terrain contours at Mach speed
    const my = 805 + Math.sin(t * 2.4) * 34;
    const pitch = Math.cos(t * 2.4) * 0.055;
    // Supersonic air shock-cone & wake lines
    c.strokeStyle = 'rgba(241, 245, 249, 0.42)';
    c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(410, my - 88);
    c.lineTo(695, my);
    c.lineTo(410, my + 88);
    c.stroke();

    missile(c, 535, my, pitch, 2.25, b.primary, t, true, b);
  },
  SATELLITE_RECON_ORBIT(s) {
    const { c, t, u, b, r } = s;
    // Deep space black-indigo backdrop (no horizon clouds)
    const spaceG = c.createLinearGradient(0, 0, 0, SCENE_H);
    spaceG.addColorStop(0, '#02040a');
    spaceG.addColorStop(0.55, '#070f21');
    spaceG.addColorStop(1, '#091b38');
    c.fillStyle = spaceG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Crisp starfield
    for (let i = 0; i < 42; i++) {
      const sx = (i * 197 + 43) % SCENE_W;
      const sy = 340 + ((i * 113 + 29) % 580);
      const tw = 0.35 + 0.55 * Math.sin(t * 2.5 + i);
      c.fillStyle = `rgba(226, 242, 255, ${tw})`;
      c.fillRect(sx, sy, 2.5, 2.5);
    }

    // Glowing curved Earth limb filling lower mid-frame (y = 950..SCENE_H)
    glowAt(c, CX, 1840, 1020, '#38bdf8', 0.42);
    c.beginPath();
    c.arc(CX, 1840, 895, Math.PI, 0);
    const earthG = c.createLinearGradient(0, 945, 0, 1480);
    earthG.addColorStop(0, '#0f365c');
    earthG.addColorStop(0.35, '#09223c');
    earthG.addColorStop(1, '#040d1a');
    fs(c, '#0b2540', 4);
    c.fillStyle = earthG;
    c.fill();
    c.strokeStyle = 'rgba(125, 211, 252, 0.72)';
    c.lineWidth = 6;
    c.stroke();

    // Dark continental landmass silhouette + red ground target reticle on Earth surface
    poly(c, [[310, 1055], [470, 995], [685, 1020], [790, 1110], [640, 1210], [385, 1185]], '#16352f', 2.5);
    const tgtX = 565;
    const tgtY = 1090;

    // Gliding Faction B recon satellite in upper-center orbit
    const satX = lerp(290, 745, u);
    const satY = 580 + Math.sin(u * Math.PI) * -32;

    // Conical cyan SAR/optical scan beam projecting onto target
    const scanG = c.createLinearGradient(satX, satY + 25, tgtX, tgtY);
    scanG.addColorStop(0, 'rgba(56, 189, 248, 0.44)');
    scanG.addColorStop(1, 'rgba(56, 189, 248, 0.08)');
    c.fillStyle = scanG;
    c.beginPath();
    c.moveTo(satX - 18, satY + 28);
    c.lineTo(satX + 18, satY + 28);
    c.lineTo(tgtX + 95 - u * 45, tgtY + 25);
    c.lineTo(tgtX - 95 + u * 45, tgtY + 25);
    c.closePath();
    c.fill();

    satellite(s, b, satX, satY, 1.55, -0.14);

    // Target lock brackets & pulsing red coordinate crosshair
    const brR = lerp(74, 34, clamp01(u * 1.4));
    brackets(c, tgtX, tgtY, brR, r.primary, 4);
    ring(c, tgtX, tgtY, 18 + ((t * 42) % 36), '#ef4444', 0.65, 2.5);
  },
  RADAR_JAMMING_BLACKOUT(s) {
    const { c, t, u } = s;
    warBase(s);
    // Dark-military steel-rimmed air-defense radar screen inside center command wall (y = 420..1110)
    rrect(c, 130, 420, 820, 690, 12, '#0D131A', 5);
    c.strokeStyle = 'rgba(195, 212, 230, 0.42)';
    c.lineWidth = 2.5;
    c.strokeRect(134, 424, 812, 682);

    const rcx = CX;
    const rcy = 765;
    const rad = 285;
    const cyan = '#2CE8F5';
    const crimson = '#E23E3E';
    const amber = '#F5C542';

    // Range bezel dial background
    const dialG = c.createRadialGradient(rcx, rcy, 12, rcx, rcy, rad);
    dialG.addColorStop(0, '#16222E');
    dialG.addColorStop(1, '#0B1118');
    c.fillStyle = dialG;
    c.beginPath();
    c.arc(rcx, rcy, rad, 0, Math.PI * 2);
    c.fill();

    // Azimuth crosshairs & degree ticks
    c.strokeStyle = 'rgba(195, 212, 230, 0.16)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(rcx - rad, rcy);
    c.lineTo(rcx + rad, rcy);
    c.moveTo(rcx, rcy - rad);
    c.lineTo(rcx, rcy + rad);
    c.stroke();

    for (let deg = 0; deg < 360; deg += 15) {
      const a = (deg * Math.PI) / 180;
      const innerR = deg % 45 === 0 ? rad - 14 : rad - 7;
      c.strokeStyle = deg % 90 === 0 ? 'rgba(245, 197, 66, 0.45)' : 'rgba(195, 212, 230, 0.25)';
      c.beginPath();
      c.moveTo(rcx + Math.cos(a) * innerR, rcy + Math.sin(a) * innerR);
      c.lineTo(rcx + Math.cos(a) * rad, rcy + Math.sin(a) * rad);
      c.stroke();
    }

    // Concentric crisp cyan/crimson radar rings
    for (let ri = 1; ri <= 4; ri++) {
      c.strokeStyle = u > 0.62 ? 'rgba(226, 62, 62, 0.42)' : 'rgba(44, 232, 245, 0.36)';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(rcx, rcy, (rad / 4) * ri, 0, Math.PI * 2);
      c.stroke();
    }

    // Sweeping radar wedge before & during EW jamming
    const sweepA = t * 2.6;
    const wedge = c.createRadialGradient(rcx, rcy, 12, rcx, rcy, rad);
    wedge.addColorStop(0, withAlpha(u > 0.62 ? amber : cyan, 0.42));
    wedge.addColorStop(1, 'rgba(44, 232, 245, 0)');
    c.fillStyle = wedge;
    c.beginPath();
    c.moveTo(rcx, rcy);
    c.arc(rcx, rcy, rad, sweepA - 0.55, sweepA);
    c.closePath();
    c.fill();
    c.strokeStyle = u > 0.62 ? amber : cyan;
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(rcx, rcy);
    c.lineTo(rcx + Math.cos(sweepA) * rad, rcy + Math.sin(sweepA) * rad);
    c.stroke();

    // Jagged crimson EW jamming noise arcs & blackout static blocks growing with u
    const jamStrength = clamp01((u - 0.12) * 1.15);
    if (jamStrength > 0) {
      for (let wi = 0; wi < 4; wi++) {
        const rp = (t * 1.8 + wi * 0.25) % 1;
        c.strokeStyle = withAlpha(wi % 2 === 0 ? crimson : amber, (1 - rp) * jamStrength * 0.85);
        c.lineWidth = 3.5;
        c.beginPath();
        for (let a = 0; a <= 40; a++) {
          const ang = (a / 40) * Math.PI * 2;
          const jag = Math.sin(ang * 14 + t * 22 + wi) * 18 * jamStrength;
          const rr = rp * rad + jag;
          const px = rcx + Math.cos(ang) * rr;
          const py = rcy + Math.sin(ang) * rr;
          if (a === 0) c.moveTo(px, py);
          else c.lineTo(px, py);
        }
        c.closePath();
        c.stroke();
      }
      // Static interference blackout blocks shattering the radar picture
      const blockCount = Math.floor(jamStrength * 18);
      for (let bi = 0; bi < blockCount; bi++) {
        const bx = 165 + ((bi * 173 + Math.floor(t * 18) * 53) % 720);
        const by = 460 + ((bi * 97 + Math.floor(t * 12) * 31) % 580);
        c.fillStyle = bi % 3 === 0 ? 'rgba(226, 62, 62, 0.55)' : 'rgba(13, 19, 26, 0.92)';
        c.fillRect(bx, by, 44 + (bi % 3) * 28, 16);
      }
    }

    // Status corner pip badge inside bezel
    c.fillStyle = u > 0.62 ? crimson : cyan;
    c.font = '700 20px "JetBrains Mono", monospace';
    c.textAlign = 'left';
    c.fillText(u > 0.62 ? 'EW JAMMING // SIGNAL LOST' : 'RADAR LOCK // ACTIVE SWEEP', 162, 462);
  },
  AIRPORT_EVACUATION_CHAOS(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.56);
    clouds(s, 330, 4, 0.18);
    ground(s, 1105, -0.04);

    // Distant terminal building & blinking amber evacuation beacon
    rrect(c, 55, 845, 620, 260, 6, '#273244', 4);
    for (let wx = 85; wx < 640; wx += 95) {
      rrect(c, wx, 885, 72, 110, 4, '#13263d', 2.8);
      c.fillStyle = 'rgba(255, 224, 150, 0.3)';
      c.fillRect(wx + 6, 891, 60, 98);
    }
    // Air traffic control tower on left
    rrect(c, 92, 575, 48, 270, 4, '#364152', 3.5);
    poly(c, [[66, 575], [166, 575], [150, 535], [82, 535]], '#1e293b', 3.5);
    if (Math.sin(t * 7) > 0) glowAt(c, 116, 530, 32, '#ef4444', 0.88);

    // Wide-body heavy evacuation transport plane on tarmac with lowered rear ramp (right side)
    const planeX = 765;
    const planeY = 1042;
    contactShadow(c, planeX - 35, 1122, 230, 18, 0.45);
    poly(
      c,
      [[planeX - 240, planeY - 26], [planeX - 180, planeY - 82], [planeX + 190, planeY - 72], [planeX + 265, planeY - 12], [planeX + 230, planeY + 26], [planeX - 210, planeY + 26]],
      '#64748b',
      4,
    );
    // Tail fin + lowered boarding ramp
    poly(c, [[planeX + 165, planeY - 72], [planeX + 225, planeY - 210], [planeX + 265, planeY - 210], [planeX + 240, planeY - 40]], b.armorHighlight, 4);
    poly(c, [[planeX - 210, planeY + 24], [planeX - 305, 1118], [planeX - 285, 1126], [planeX - 185, planeY + 26]], '#475569', 3.5);

    // Grounded tarmac crowd surging toward the lowered transport ramp
    for (let i = 0; i < 12; i++) {
      const surge = ((u * 0.4 + i * 0.08) % 1) * 85;
      civilian(
        s,
        130 + i * 36 + surge,
        1130 + (i % 3) * 28,
        0.92,
        i * 0.85,
        i % 3 === 0 ? 'suit' : i % 3 === 1 ? 'pack' : 'coat',
        false,
        i,
      );
    }
  },
  SIM_CHOPPER_MAYDAY(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.58);
    clouds(s, 330, 5, 0.2);
    mountains(s, 1035, '#2b3342', 265, 3.8, true);
    ground(s, 1040, 0.04);
    roadBand(s, 1165, 155);

    // Enemy RPG team crouched on cel-shaded rocky ridge firing upward
    const rpgX = 195;
    const rpgY = 1135;
    drawContactShadow(c, rpgX - 5, rpgY + 46, 120, 14, 0.52);
    drawCelShadedShape(
      c,
      [[160, 1110], [275, 1142], [320, 1195], [45, 1190]],
      '#353942',
      { lineWidth: 3.5 },
    );
    drawContactShadow(c, rpgX, rpgY + 6, 26, 6, 0.45);
    soldier(s, r, rpgX, rpgY, 0.96, 0.4, 'none', false);
    c.save();
    c.translate(rpgX + 6, rpgY - 52);
    c.rotate(-0.68);
    rrect(c, -26, -5, 76, 10, 3, '#334155', 2.5);
    poly(c, [[50, -8], [68, 0], [50, 8]], '#4d5d42', 2);
    c.restore();

    // Strict 3-phase timing:
    // Setup & RPG launch (0..0.44) -> Direct fuselage hit at u=0.44 -> Spinning smoky descent (0.44..0.86) -> Ground crash & burning wreck BEFORE beat cut (0.86..1.0)
    const hitU = 0.44;
    const crashU = 0.86;
    let hx: number;
    let hy: number;
    let hRot = -0.05;
    let hScale = 1.15;

    if (u < hitU) {
      const p1 = u / hitU;
      hx = lerp(245, 585, p1);
      hy = lerp(580, 655, p1) + Math.sin(t * 3.4) * 5;
      hRot = -0.05 + Math.sin(t * 2.2) * 0.02;
    } else {
      const pFall = clamp01((u - hitU) / (crashU - hitU));
      const easeFall = pFall * pFall * (1.25 - 0.25 * pFall);
      hx = lerp(585, 845, pFall);
      hy = lerp(655, 1072, easeFall);
      hRot = lerp(-0.05, 0.95, clamp01(pFall * 1.15)) + Math.sin((u - hitU) * 32) * 0.2 * (1 - pFall * 0.35);
      hScale = lerp(1.15, 0.86, pFall);
    }

    // RPG launch flash & upward rocket streak (u = 0.16..0.44)
    if (u >= 0.16 && u < hitU) {
      const rp = (u - 0.16) / (hitU - 0.16);
      if (rp < 0.25) {
        glowAt(c, rpgX - 24, rpgY - 62, 62 * (1 - rp * 3), '#fbbf24', 0.82);
        dust(c, rpgX - 38, rpgY - 58, 0.9 * (1 - rp * 3), 4);
      }
      const rx = lerp(rpgX + 42, hx - 12, rp);
      const ry = lerp(rpgY - 72, hy + 6, rp) - Math.sin(rp * Math.PI) * 35;
      c.strokeStyle = 'rgba(226, 232, 240, 0.62)';
      c.lineWidth = 4.5;
      c.beginPath();
      c.moveTo(rpgX + 42, rpgY - 72);
      c.lineTo(rx, ry);
      c.stroke();
      missile(c, rx, ry, Math.atan2(hy - (rpgY - 72), hx - (rpgX + 42)), 0.72, '#f97316', t, true, r);
    }

    // Thick black smoke trail & burning embers behind spinning helicopter (u >= 0.44)
    if (u >= hitU) {
      const trailSteps = 14;
      for (let i = 0; i < trailSteps; i++) {
        const backFrac = i / trailSteps;
        const pastU = Math.max(hitU, Math.min(crashU, u) - backFrac * 0.24);
        const pf = clamp01((pastU - hitU) / (crashU - hitU));
        const px = lerp(585, 845, pf) + Math.sin(t * 2 + i) * 14 * backFrac;
        const py = lerp(655, 1072, pf * pf * (1.25 - 0.25 * pf)) - backFrac * 55;
        const smokeAlpha = Math.max(0.08, 0.72 - backFrac * 0.56);
        c.fillStyle = i < 3 ? `rgba(234, 88, 12, ${smokeAlpha * 0.85})` : `rgba(20, 22, 28, ${smokeAlpha})`;
        c.beginPath();
        c.arc(px, py, 16 + backFrac * 48, 0, Math.PI * 2);
        c.fill();
      }
    }

    // Render flying/spinning helicopter until crashU (no blackout strobe unless s.glitch === true)
    if (u < crashU) {
      c.save();
      c.translate(hx, hy);
      c.rotate(hRot);
      const rotorRate = u < hitU ? 1 : 0.22;
      heli({ ...s, t: t * rotorRate }, b, 0, 0, hScale, false);
      if (u >= hitU) {
        glowAt(c, -22, 4, 48 * hScale, '#f97316', 0.8);
      }
      c.restore();
    }

    // Direct fuselage RPG hit blast + deterministic steel_sparks (u = 0.44..0.60)
    if (u >= hitU && u < hitU + 0.16) {
      const ip = (u - hitU) / 0.16;
      glowAt(c, hx - 10, hy + 4, 175 * (1 - ip * 0.3), '#fff7ed', 0.95 * (1 - ip));
      glowAt(c, hx - 10, hy + 4, 130, '#fb923c', 0.88 * (1 - ip));
      ring(c, hx - 10, hy + 4, 24 + ip * 150, '#fde047', 1 - ip, 5);
      spawnMaterialDebris(c, hx - 10, hy + 4, Math.min(0.99, ip * 1.1), s.debrisStyle ?? 'steel_sparks');
    }

    // Ground crash + burning valley wreck settling cleanly before beat cut (u = 0.86..1.0)
    if (u >= crashU) {
      const cp = clamp01((u - crashU) / (1 - crashU));
      const cx = 845;
      const cy = 1072;
      drawContactShadow(c, cx, cy + 16, 105, 16, 0.56);
      // Twisted smoking wreck silhouette on valley floor
      drawCelShadedShape(
        c,
        [[cx - 72, cy + 6], [cx - 24, cy - 26], [cx + 58, cy - 12], [cx + 82, cy + 14], [cx - 64, cy + 18]],
        '#1f2937',
        { lineWidth: 3.5 },
      );
      glowAt(c, cx, cy - 18, 200 * (0.65 + cp * 0.35), '#f97316', 0.88);
      glowAt(c, cx, cy - 18, 95, '#fef08a', 0.72 * (1 - cp * 0.4));
      if (cp < 0.72) {
        ring(c, cx, cy, 34 + cp * 185, '#fdba74', 1 - cp / 0.72, 5.5);
      }
      spawnMaterialDebris(c, cx, cy - 14, Math.min(0.99, cp * 1.15), 'steel_sparks');
      spawnMaterialDebris(c, cx, cy + 12, Math.min(0.99, cp), 'sand_clods');
      for (let sm = 0; sm < 7; sm++) {
        c.fillStyle = `rgba(18, 20, 26, ${0.74 - sm * 0.08})`;
        c.beginPath();
        c.arc(cx + Math.sin(t + sm) * 16, cy - 35 - sm * 42 * (0.35 + cp * 0.65), 34 + sm * 17, 0, Math.PI * 2);
        c.fill();
      }
    }

    drawForegroundSilhouette(c, SCENE_W, SCENE_H, t, 'sandbag');
  },
  };
}

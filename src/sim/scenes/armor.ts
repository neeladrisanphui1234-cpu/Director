// Auto-extracted from src/sim/sceneArchetypes.ts (PASS3 split: armor)
// Contains 16 scene drawers verbatim. Zero circular imports.

export type Pass3SceneDrawer = (s: any) => void;

export function createArmorDrawers(h: Record<string, any>): Record<string, Pass3SceneDrawer> {
  const {
  CX,
  INK,
  LIGHTS,
  SCENE_H,
  SCENE_W,
  backdrop,
  civilian,
  clamp01,
  clouds,
  contactShadow,
  dampedBarrelRecoil,
  drawCelShadedShape,
  drawContactShadow,
  drawCountryRoundel,
  drawForegroundSilhouette,
  drawGroundedShadow,
  drawImpactBloom,
  drawLayeredHorizon,
  drawMastFlag,
  drawMountedFlag,
  drawRimStroke,
  drawTurretFlag,
  dust,
  ease,
  fs,
  getIfvMuzzleWorldPos,
  getTankMuzzleWorldPos,
  glowAt,
  ground,
  ifv,
  jet,
  lerp,
  lockedSoldierScale,
  marchBase,
  missile,
  mountains,
  muzzleFlash,
  poly,
  renderArtilleryOrBarrageScene,
  resolveCountryHardware,
  ring,
  roadBand,
  rrect,
  sea,
  shadeHex,
  skyline,
  soldier,
  sparks,
  spawnMaterialDebris,
  tank,
  truck
  } = h;

  return {
  MECH_IFV_CONVOY(s) {
    const { c, t, u, b } = s;
    c.save();
    marchBase(s, 1000);
    // Distant ridge escort silhouettes
    for (let i = 0; i < 2; i++) {
      ifv(s, b, 240 + i * 380 + ((u * 120) % 240), 1038, 0.36);
    }
    for (let i = 0; i < 3; i++) {
      const k = 0.88 + i * 0.34;
      const x = ((u * 420 + 140 + i * 330) % 1340) - 130;
      const y = 1140 + i * 110;
      dust(c, x - 125 * k, y + 36 * k, k * 1.15, 7);
      ifv(s, b, x, y, k);
    }
    drawMountedFlag(c, b, 92, 1085, 56, t, { mount: 'pole', staffHeight: 230, side: 'blue' });
    c.restore();
  },
  ARTILLERY_BATTERY_MARCH(s) {
    renderArtilleryOrBarrageScene(s, false);
  },
  HOWITZER_FIRING_BATTERY(s) {
    renderArtilleryOrBarrageScene(s, false);
  },
  MORTAR_BARRAGE_GRID(s) {
    renderArtilleryOrBarrageScene(s, true);
  },
  RAIL_ARMOR_DEPLOYMENT(s) {
    const { c, t, u, b } = s;
    c.save();
    backdrop(s, 0.62);
    clouds(s, 340, 4, 0.16);
    mountains(s, 1050, '#505c6c', 220, 7.1, true);
    ground(s, 1050, 0.03);

    // Crushed gravel railway ballast bed
    poly(c, [[0, 1215], [SCENE_W, 1215], [SCENE_W, 1290], [0, 1290]], '#484542', 3);
    // Wooden/concrete rail sleepers scrolling left relative to rightward train camera
    const tieOff = (t * 180) % 54;
    for (let x = -54 - tieOff; x < SCENE_W + 54; x += 54) {
      rrect(c, x, 1222, 26, 28, 3, '#2d2620', 2);
    }
    // Glinting twin steel rails
    c.fillStyle = '#202630';
    c.fillRect(0, 1214, SCENE_W, 14);
    c.fillStyle = '#adb7c6';
    c.fillRect(0, 1214, SCENE_W, 4);

    // Rolling armored flatbed railcars carrying Blue main battle tanks
    for (let i = 0; i < 3; i++) {
      const x = ((u * 320 + 130 + i * 430) % 1560) - 220;
      contactShadow(c, x, 1234, 192, 16, 0.48);
      // Coupling bar between cars
      rrect(c, x + 178, 1172, 66, 14, 3, '#1e232c', 2.5);
      // Heavy steel flatbed deck with yellow hazard trim
      rrect(c, x - 186, 1152, 372, 48, 6, '#39424f', 4);
      c.fillStyle = 'rgba(255,255,255,0.2)';
      c.fillRect(x - 178, 1156, 356, 6);
      c.fillStyle = '#eab838';
      c.fillRect(x - 174, 1184, 36, 8);
      c.fillRect(x + 138, 1184, 36, 8);
      // Bogie frames & spoked spinning steel rail wheels
      for (const bx of [-102, 102]) {
        rrect(c, x + bx - 44, 1196, 88, 22, 4, '#242a34', 3);
        for (const wx of [-24, 24]) {
          const cx = x + bx + wx;
          c.beginPath();
          c.arc(cx, 1215, 16, 0, Math.PI * 2);
          fs(c, '#1d222c', 3);
          c.strokeStyle = '#9aa6b8';
          c.lineWidth = 2;
          const a = t * 10;
          c.beginPath();
          c.moveTo(cx - Math.cos(a) * 10, 1215 - Math.sin(a) * 10);
          c.lineTo(cx + Math.cos(a) * 10, 1215 + Math.sin(a) * 10);
          c.stroke();
        }
      }
      tank(s, b, x, 1146, 1.12, false, 0.04, true);
    }
    c.restore();
  },
  LOGISTICS_FUEL_CONVOY(s) {
    const { c, t, u, b } = s;
    c.save();
    marchBase(s, 1000);
    for (let i = 0; i < 3; i++) {
      const k = 0.85 + i * 0.28;
      const x = ((u * 400 + 110 + i * 360) % 1340) - 130;
      const y = 1150 + i * 102;
      dust(c, x - 135 * k, y + 36 * k, k * 1.05, 6);
      truck(s, b, x, y, k, false, i === 1 ? 'troops' : 'fuel');
    }
    drawMountedFlag(c, b, 92, 1085, 56, t, { mount: 'pole', staffHeight: 230, side: 'blue' });
    c.restore();
  },
  BRIDGE_PONTOON_CROSSING(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.58);
    clouds(s, 340, 4, 0.16);
    mountains(s, 1055, shadeHex(LIGHTS[s.p.light].ground, -0.25), 240, 2.9, true);
    // Water channel drawn first so dirt never buries river or pontoons
    sea(s, 1125, '#266987', '#061d2e', 6);
    // Left and right riverbanks with stone riprap edges
    const bankCol = shadeHex(LIGHTS[s.p.light].ground, 0.08);
    poly(c, [[0, 1055], [148, 1075], [122, SCENE_H], [0, SCENE_H]], bankCol, 4);
    poly(c, [[932, 1075], [SCENE_W, 1055], [SCENE_W, SCENE_H], [958, SCENE_H]], bankCol, 4);
    // Floating steel pontoon bridge sections with water wakes & deck treads
    const len = 240 + ease(clamp01(u * 1.4)) * 660;
    for (let x = 100; x < 100 + len; x += 100) {
      // Water foam beneath each pontoon float
      c.fillStyle = 'rgba(215,242,255,0.42)';
      c.fillRect(x - 4, 1150, 104, 7);
      rrect(c, x, 1114, 96, 38, 6, '#586647', 3.5);
      // Deck tread plate rim highlight
      c.fillStyle = 'rgba(255,255,255,0.22)';
      c.fillRect(x + 6, 1118, 84, 6);
    }
    const tankX = Math.min(100 + len - 60, 180 + u * 540);
    const dip = Math.sin(t * 6) * 2;
    tank(s, b, tankX, 1096 + dip, 0.62, false, 0, true);
    tank(s, r, 985, 1058, 0.42, true, 0, true);
    drawMastFlag(c, b, 68, 1058, 0.85, t, false, 'blue');
  },
  POW_BRIDGE_EXCHANGE(s) {
    const { c, t, b, r } = s;
    backdrop(s, 0.54);
    clouds(s, 330, 5, 0.22);
    mountains(s, 960, '#445064', 240, 6.4, true);

    // Misty dawn river gorge beneath bridge
    sea(s, 1120, '#2a4158', '#101d2b', 6);
    // Drifting dawn river fog ribbon
    for (let i = 0; i < 5; i++) {
      const fx = ((i * 250 + t * 28) % (SCENE_W + 240)) - 120;
      c.fillStyle = 'rgba(235,244,255,0.18)';
      c.beginPath();
      c.ellipse(fx, 1125 + (i % 2) * 35, 220, 38, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Riveted steel truss bridge span across river gorge
    rrect(c, 0, 1005, SCENE_W, 56, 2, '#3b4454', 4.5);
    c.strokeStyle = INK;
    c.lineWidth = 9;
    c.beginPath();
    for (let x = 35; x < SCENE_W; x += 145) {
      c.moveTo(x, 1005);
      c.lineTo(x + 72, 875);
      c.lineTo(x + 145, 1005);
    }
    c.stroke();
    c.strokeStyle = '#64748b';
    c.lineWidth = 4;
    c.stroke();

    // Bridge road deck + center demarcation line
    c.fillStyle = '#475569';
    c.fillRect(0, 1005, SCENE_W, 24);
    c.fillStyle = '#f8fafc';
    c.fillRect(CX - 5, 985, 10, 48);

    // Left bank `b` guard post & flag vs Right bank `r` guard post & flag
    drawMountedFlag(c, b, 92, 1008, 52, t, { mount: 'pole', staffHeight: 265, side: 'blue' });
    drawMountedFlag(c, r, 988, 1008, 52, t, { mount: 'pole', staffHeight: 265, flip: true, side: 'red' });
    soldier(s, b, 145, 1010, 0.94, 0, 'rifle', false, { stance: 'low_ready', noFire: true });
    soldier(s, r, 935, 1010, 0.94, 1.5, 'rifle', true, { stance: 'low_ready', noFire: true });

    // Two opposing lines of unarmed captives walking calmly past each other across center
    for (let i = 0; i < 4; i++) {
      // Returning `b` prisoners walking right -> left
      const bx = 795 - ((t * 58 + i * 118) % 620);
      civilian(s, bx, 1012, 0.88, i * 1.1, 'coat', true, i + 1);
      // Returning `r` prisoners walking left -> right
      const rx = 285 + ((t * 58 + i * 118) % 620);
      civilian(s, rx, 1024, 0.88, i * 1.3 + 2, 'pack', false, i + 4);
    }
  },

  // ── 117–122 Borderlands 2.5D Directorial Cutscenes (zero baked-in text) ──
  ARMORED_COLUMN_ADVANCE(s) {
    const { c, t, u, b } = s;
    c.save();
    const eraSpeed = s.era === 'WWI' ? 0.45 : s.era === 'WWII' ? 0.74 : 1.0;
    const marchFreq = s.era === 'WWI' ? 4.4 : s.era === 'WWII' ? 6.0 : 7.2;
    marchBase(s, 980);
    // Distant ridge silhouette patrol aircraft & scout armor
    jet(s, b, ((u * 920 * eraSpeed + 80) % 1400) - 180, 440, 0.78, false, s.era === 'MODERN' ? 1.0 : 0.7);
    tank(s, b, 240 + ((u * 140 * eraSpeed) % 180), 1020, 0.44, false, -0.04, false);

    // Synchronized 50-soldier flanking battalion (5 staggered depth rows x 10, port-arms, zero gunfire)
    for (let row = 0; row < 5; row++) {
      const rowScale = 0.48 + row * 0.06;
      const rowY = 1045 + row * 48;
      const depthTintAlpha = (4 - row) * 0.11;
      const syncCadencePhase = t * marchFreq + row * 0.15;
      const scroll = (t * 58 * eraSpeed) % 108;
      for (let col = 0; col < 10; col++) {
        const sx = 54 + col * 106 + ((row % 2) * 48) + scroll - 60;
        if (sx < -40 || sx > SCENE_W + 40) continue;
        drawGroundedShadow(c, sx, rowY + 3, 28 * rowScale, 0.36);
        soldier(s, b, sx, rowY, rowScale, 0, row === 2 && col === 5 ? 'flag' : 'port_arms', false, {
          noFire: true,
          syncCadencePhase,
          depthTintAlpha,
        });
      }
    }

    // Separate trailing dust pass behind entire vanguard column (prevents foreground dust washing over rear vehicles)
    for (let i = 0; i < 3; i++) {
      const k = 0.86 + i * 0.34;
      const x = ((u * 390 * eraSpeed + 110 + i * 335) % 1360) - 140;
      const y = 1175 + i * 108;
      dust(c, x - 135 * k, y + 36 * k, k * 1.15, 7);
    }
    // Main forward armored vanguard column with grounded contact shadows & directional rim highlights
    for (let i = 0; i < 3; i++) {
      const k = 0.86 + i * 0.34;
      const x = ((u * 390 * eraSpeed + 110 + i * 335) % 1360) - 140;
      const y = 1175 + i * 108;
      drawGroundedShadow(c, x, y + 48 * k, 240 * k, 0.56);
      if (i === 1 && s.era !== 'WWI') {
        ifv(s, b, x, y, k);
      } else {
        tank(s, b, x, y, k, false, -0.06 + Math.sin(t * 2.2 + i) * 0.02, i === 2);
      }
      drawRimStroke(
        c,
        [[x - 74 * k, y - 38 * k], [x + 36 * k, y - 40 * k], [x + 76 * k, y - 22 * k]],
        'rgba(44, 232, 245, 0.42)',
        1.6,
      );
    }
    drawGroundedShadow(c, 92, 1088, 48, 0.48);
    drawMountedFlag(c, b, 92, 1085, 56, t, { mount: 'pole', staffHeight: 230, side: 'blue' });
    c.restore();
  },
  TANK_DUEL_DESERT(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.56);
    clouds(s, 335, 4, 0.14);
    glowAt(c, CX, 780, 560, '#f59e0b', 0.28);

    // Layered ochre desert mesas and cel-shaded rolling sand dunes (clear of safe zones)
    mountains(s, 955, '#8c6239', 160, 4.1, false);
    drawCelShadedShape(
      c,
      [[0, 990], [220, 935], [510, 985], [790, 925], [1080, 975], [1080, SCENE_H], [0, SCENE_H]],
      '#b5834c',
      { lineWidth: 3.5, shadowShiftY: 1120 },
    );
    ground(s, 1085, 0.04);

    // Desert ridge crest highlights
    c.strokeStyle = 'rgba(255,236,179,0.45)';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(0, 992);
    c.quadraticCurveTo(220, 935, 510, 985);
    c.quadraticCurveTo(790, 925, 1080, 975);
    c.stroke();

    // Strict 3-phase combat cadence:
    // Setup (0.00-0.25): turret elevation lock + engine dust
    // Fire  (0.25-0.60): Blue fires APFSDS tracer L->R, Red returns fire slightly staggered
    // Impact & Smoke (0.60-1.00): steel_sparks + sand_clods eruption + lingering dark hull smoke BEFORE cut
    const blueAge = (u - 0.25) * s.duration;
    const redAge = (u - 0.34) * s.duration;
    const blueRec = dampedBarrelRecoil(blueAge, 15, 0.35);
    const redRec = dampedBarrelRecoil(redAge, 14, 0.35);
    const blueTurretElev = u < 0.25 ? lerp(0.03, -0.05, ease(u / 0.25)) : -0.05;
    const redTurretElev = u < 0.25 ? lerp(0.02, -0.04, ease(u / 0.25)) : -0.04;

    const blueTankX = 278 + u * 26;
    const redTankX = 804 - u * 20;

    // Grounded contact shadows & track dust
    drawContactShadow(c, blueTankX, 1148, 128, 22, 0.52);
    drawContactShadow(c, redTankX, 1138, 124, 21, 0.5);
    dust(c, blueTankX - 18, 1154, 0.8, 5);
    dust(c, redTankX + 18, 1144, 0.72, 5);

    // Tighter turret crop facing off across desert basin (barrel-only recoil, hull stays planted)
    tank(s, b, blueTankX, 1114, 1.04, false, blueTurretElev, true, blueRec);
    tank(s, r, redTankX, 1104, 1.0, true, redTurretElev, true, redRec);

    const blueMuzzle = getTankMuzzleWorldPos(s, b, blueTankX, 1114, 1.04, false, blueTurretElev, blueRec);
    const redMuzzle = getTankMuzzleWorldPos(s, r, redTankX, 1104, 1.0, true, redTurretElev, redRec);

    // Phase 1 (Setup): laser rangefinder glints from actual barrel tip
    if (u < 0.25) {
      const lockPulse = 0.35 + 0.45 * Math.sin(u * Math.PI * 6);
      c.strokeStyle = `rgba(250, 204, 21, ${lockPulse * 0.45})`;
      c.lineWidth = 2;
      c.setLineDash([8, 8]);
      c.beginPath();
      c.moveTo(blueMuzzle.x, blueMuzzle.y);
      c.lineTo(redTankX - 52, 1068);
      c.stroke();
      c.setLineDash([]);
    }

    // Phase 2 (0.25-0.60): Blue cannon muzzle blast + APFSDS tracer flight from actual PNG barrel tip
    const muzzleX = blueMuzzle.x;
    const muzzleY = blueMuzzle.y;
    const hitX = redTankX - 24;
    const hitY = 1068;

    if (u >= 0.25 && u < 0.37) {
      const fp = (u - 0.25) / 0.12;
      glowAt(c, muzzleX, muzzleY, 96 * (1 - fp * 0.35), '#fde047', 0.94 * (1 - fp));
      ring(c, muzzleX, muzzleY, 20 + fp * 86, '#fed7aa', 1 - fp, 5);
      if (fp < 0.55) {
        muzzleFlash(c, muzzleX, muzzleY, blueMuzzle.angle, 0.92, t, '#ffba52');
      }
    }
    if (u >= 0.26 && u <= 0.6) {
      const sp = clamp01((u - 0.26) / 0.34);
      const sx = lerp(muzzleX + 8, hitX, sp);
      const sy = lerp(muzzleY, hitY, sp);
      c.strokeStyle = '#fef08a';
      c.lineWidth = 6.5;
      c.beginPath();
      c.moveTo(sx - 68, sy - 2);
      c.lineTo(sx, sy);
      c.stroke();
      glowAt(c, sx, sy, 30, '#fb923c', 0.86);
    }

    // Counter-fire tracer from Red actual PNG barrel tip
    if (u >= 0.34 && u < 0.44) {
      const rfp = (u - 0.34) / 0.1;
      glowAt(c, redMuzzle.x, redMuzzle.y, 78, '#fde047', 0.85 * (1 - rfp));
      ring(c, redMuzzle.x, redMuzzle.y, 16 + rfp * 66, '#fed7aa', 1 - rfp, 4);
      if (rfp < 0.55) {
        muzzleFlash(c, redMuzzle.x, redMuzzle.y, redMuzzle.angle, 0.82, t + 0.3, '#ff9c38');
      }
    }
    if (u >= 0.35 && u <= 0.66) {
      const rp = clamp01((u - 0.35) / 0.31);
      const rx = lerp(redMuzzle.x, blueTankX + 64, rp);
      const ry = lerp(redMuzzle.y, 1082, rp);
      c.strokeStyle = '#fca5a5';
      c.lineWidth = 4.5;
      c.beginPath();
      c.moveTo(rx + 48, ry - 2);
      c.lineTo(rx, ry);
      c.stroke();
    }

    // Phase 3 (0.60-1.00): Armor hit completed BEFORE cut + sparks + sand clods + smoke plume
    if (u >= 0.6) {
      const ip = clamp01((u - 0.6) / 0.4);
      glowAt(c, hitX, hitY, 130 * (1 - ip * 0.45), '#f97316', 0.94 * (1 - ip * 0.72));
      ring(c, hitX, hitY, 20 + ip * 112, '#fdba74', 1 - ip, 4.5);
      spawnMaterialDebris(c, hitX, hitY, ip, s.debrisStyle ?? 'steel_sparks');
      spawnMaterialDebris(c, hitX, 1132, clamp01(ip * 1.15), 'sand_clods');
      // Persistent rising dark smoke plume from stricken hull
      for (let i = 0; i < 6; i++) {
        const smP = clamp01(ip - i * 0.08);
        if (smP > 0) {
          c.fillStyle = `rgba(24, 24, 27, ${0.65 * (1 - smP * 0.5)})`;
          c.beginPath();
          c.ellipse(hitX + i * 11, hitY - 22 - smP * (135 + i * 24), 22 + smP * 38, 16 + smP * 24, 0, 0, Math.PI * 2);
          c.fill();
        }
      }
    }

    drawForegroundSilhouette(c, SCENE_W, SCENE_H, t, 'sandbag');
  },
  BRIDGE_CROSSING_ASSAULT(s) {
    const { c, t, u, b, r, era } = s;
    backdrop(s, 0.54);
    clouds(s, 330, 4, 0.16);
    mountains(s, 995, '#3a4658', 225, 3.2, true);

    // Wide churning river channel below bridge span (y = 1075..SCENE_H)
    sea(s, 1088, '#1b6482', '#061a28', 6);
    const bankCol = shadeHex(LIGHTS[s.p.light].ground, 0.04);
    drawCelShadedShape(c, [[0, 995], [145, 1045], [115, SCENE_H], [0, SCENE_H]], bankCol, { lineWidth: 4 });
    drawCelShadedShape(c, [[935, 1045], [SCENE_W, 995], [SCENE_W, SCENE_H], [965, SCENE_H]], bankCol, { lineWidth: 4 });

    // Reinforced concrete river piers with cel lighting & churning water wake
    for (const px of [265, 540, 815]) {
      drawCelShadedShape(
        c,
        [[px - 28, 1054], [px + 28, 1054], [px + 32, 1280], [px - 32, 1280]],
        '#515a68',
        { lineWidth: 3.5, shadowShiftY: 1120 },
      );
      c.fillStyle = 'rgba(224,242,254,0.45)';
      c.fillRect(px - 38, 1138, 76, 9);
    }

    // Steel truss superstructure spanning across the river (y = 835..1058)
    c.strokeStyle = INK;
    c.lineWidth = 15;
    c.beginPath();
    c.moveTo(42, 1042);
    c.lineTo(175, 848);
    c.lineTo(905, 848);
    c.lineTo(1038, 1042);
    for (let x = 175; x < 905; x += 121.6) {
      c.moveTo(x, 848);
      c.lineTo(x + 60.8, 1042);
      c.lineTo(x + 121.6, 848);
      c.moveTo(x, 848);
      c.lineTo(x, 1042);
    }
    c.stroke();
    c.strokeStyle = '#64748b';
    c.lineWidth = 7.5;
    c.stroke();

    // Heavy cel-shaded bridge roadway deck + guardrails
    drawCelShadedShape(
      c,
      [[8, 1036], [SCENE_W - 8, 1036], [SCENE_W - 8, 1074], [8, 1074]],
      '#363d47',
      { lineWidth: 4, shadowShiftY: 1056 },
    );
    c.strokeStyle = '#94a3b8';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(18, 1020);
    c.lineTo(SCENE_W - 18, 1020);
    c.stroke();

    // Strict 3-phase bridge assault cadence:
    // Setup (0.00-0.25): lead column rolls onto span
    // Fire  (0.25-0.60): incoming shells streak down + lead tank fires counter-salvo
    // Impact (0.60-1.00): towering water_plume splashes settle beside the piers BEFORE cut
    const leadX = lerp(260, 825, ease(u));
    const midX = leadX - 245;
    const rearX = leadX - 480;

    drawContactShadow(c, leadX, 1036, 92, 12, 0.5);
    drawContactShadow(c, midX, 1036, 98, 12, 0.48);
    const midRec = dampedBarrelRecoil((u - 0.25) * s.duration, 15, 0.35);
    const midGun = era === 'MODERN' ? -0.05 : -0.04;
    if (era === 'MODERN') {
      ifv(s, b, leadX, 1002, 0.74, false);
      tank(s, b, midX, 1002, 0.70, false, midGun, true, midRec);
      if (rearX > -120) {
        drawContactShadow(c, rearX, 1036, 86, 11, 0.44);
        ifv(s, b, rearX, 1002, 0.72, false);
      }
    } else {
      tank(s, b, leadX, 1002, 0.74, false, -0.04, true);
      tank(s, b, midX, 1002, 0.70, false, midGun, false, midRec);
      if (rearX > -80) {
        soldier(s, b, rearX, 1032, lockedSoldierScale('tank', 0.70), 1.2, 'rifle', false, {
          stance: 'low_ready',
          noFire: true,
        });
      }
    }

    // Phase 2: lead armor muzzle flash from actual barrel tip + incoming artillery arcs
    if (u >= 0.25 && u < 0.4) {
      const fp = (u - 0.25) / 0.15;
      const midMuzzle = getTankMuzzleWorldPos(s, b, midX, 1002, 0.70, false, midGun, midRec);
      glowAt(c, midMuzzle.x, midMuzzle.y, 72, '#fde047', 0.92 * (1 - fp));
      ring(c, midMuzzle.x, midMuzzle.y, 16 + fp * 64, '#fed7aa', 1 - fp, 4);
      if (fp < 0.55) {
        muzzleFlash(c, midMuzzle.x, midMuzzle.y, midMuzzle.angle, 0.68, t, '#ffba52');
      }
    }
    if (u >= 0.35 && u < 0.6) {
      const sp = (u - 0.35) / 0.25;
      for (const gx of [360, 620]) {
        const sx = lerp(gx + 140, gx, sp);
        const sy = lerp(690, 1146, sp);
        c.strokeStyle = 'rgba(253, 224, 71, 0.75)';
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(sx + 26, sy - 75);
        c.lineTo(sx, sy);
        c.stroke();
      }
    }

    // Phase 3 (0.60-1.00): synchronized water_plume geysers peaking and settling before beat cut
    if (u >= 0.6) {
      const wp = clamp01((u - 0.6) / 0.4);
      const splashes = [
        { gx: 360, gy: 1146, offset: 0 },
        { gx: 620, gy: 1164, offset: 0.08 },
      ];
      for (const sp of splashes) {
        const localP = clamp01((wp - sp.offset) / (1 - sp.offset));
        if (localP > 0 && localP < 1) {
          spawnMaterialDebris(c, sp.gx, sp.gy, localP, s.debrisStyle ?? 'water_plume');
        }
      }
    }

    // Far bank defense & fast-moving foreground steel girder silhouette passing the lens
    tank(s, r, 1015, 994, 0.44, true, -0.04, true);
    drawForegroundSilhouette(c, SCENE_W, SCENE_H, t, 'girder');
  },
  TRENCH_MORTAR_BARRAGE(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.52);
    clouds(s, 315, 5, 0.18);
    mountains(s, 795, shadeHex(LIGHTS[s.p.light].ground, -0.24), 210, 2.7, false);
    ground(s, 795, 0.05);

    // No-man's-land shell craters across the center field (y = 830..1080)
    for (const [cx, cy, rx] of [[440, 910, 38], [625, 865, 44], [780, 945, 50], [905, 880, 36]] as const) {
      c.fillStyle = 'rgba(20,16,12,0.48)';
      c.beginPath();
      c.ellipse(cx, cy, rx, rx * 0.34, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Cel-shaded opposing ridge trench on right (y = 820..910)
    drawCelShadedShape(
      c,
      [[520, 865], [1080, 825], [1080, 885], [520, 910]],
      '#3b332b',
      { lineWidth: 3 },
    );

    // Cel-shaded foreground mortar pit on lower left (y = 1040..1255)
    drawCelShadedShape(
      c,
      [[0, 1070], [490, 1045], [560, 1235], [0, 1255]],
      '#4a3d2e',
      { lineWidth: 4, shadowShiftY: 1140 },
    );
    for (let sx = 35; sx <= 460; sx += 58) {
      rrect(c, sx, 1042 + ((sx * 7) % 14), 54, 24, 9, '#8c785c', 3);
      rrect(c, sx + 14, 1062, 52, 22, 8, '#76654d', 3);
    }

    // Strict 3-phase mortar fire sequence so every fired shell lands BEFORE beat end:
    // Setup (0.00-0.25): crew drops shell into tube + aim settle
    // Fire  (0.25-0.60): mortar recoil flash + high-arcing round crosses valley
    // Impact (0.60-1.00): explosive blast + sand_clods debris + rising smoke cloud
    const mortarSites = [
      { mx: 168, my: 1124, tx: 660, ty: 868, delay: 0 },
      { mx: 332, my: 1142, tx: 845, ty: 892, delay: 0.06 },
    ];
    for (let i = 0; i < mortarSites.length; i++) {
      const ms = mortarSites[i];
      const fireU = clamp01((u - (0.25 + ms.delay)) / 0.35);
      const recoil = fireU > 0 && fireU < 0.38 ? Math.sin((fireU / 0.38) * Math.PI) * 9 : 0;

      drawContactShadow(c, ms.mx + 22, ms.my + 26, 46, 12, 0.5);
      drawContactShadow(c, ms.mx - 36, ms.my + 32, 26, 9, 0.46);

      // Bipod & heavy cel-shaded mortar tube
      c.strokeStyle = INK;
      c.lineWidth = 6.5;
      c.beginPath();
      c.moveTo(ms.mx, ms.my + 20);
      c.lineTo(ms.mx + 38, ms.my - 28);
      c.moveTo(ms.mx + 56, ms.my + 22);
      c.lineTo(ms.mx + 38, ms.my - 28);
      c.stroke();
      c.save();
      c.translate(ms.mx + 4 - recoil * 0.5, ms.my + 18 + recoil);
      c.rotate(-0.88);
      rrect(c, -8, -10, 88, 18, 4, '#27303d', 3.5);
      c.fillStyle = 'rgba(255,255,255,0.22)';
      c.fillRect(-4, -8, 80, 4);
      c.restore();

      soldier(s, b, ms.mx - 36, ms.my + 26, 0.94, i * 1.4 + (u < 0.25 ? u * 2.2 : 0), 'none', false);

      const muzzleX = ms.mx + 58;
      const muzzleY = ms.my - 46;

      // Phase 2 muzzle blast & rising parabolic mortar trajectory
      if (fireU > 0 && fireU < 0.28) {
        const mf = fireU / 0.28;
        glowAt(c, muzzleX, muzzleY, 72, '#fde047', 0.94 * (1 - mf));
        ring(c, muzzleX, muzzleY, 16 + mf * 72, '#e2e8f0', 1 - mf, 4);
      }

      if (u >= 0.25 + ms.delay && u <= 0.6 + ms.delay * 0.5) {
        const fp = clamp01((u - (0.25 + ms.delay)) / (0.35 - ms.delay * 0.5));
        const sx = lerp(muzzleX, ms.tx, fp);
        const arcH = Math.sin(fp * Math.PI) * 390;
        const sy = lerp(muzzleY, ms.ty, fp) - arcH;
        const prevFp = Math.max(0, fp - 0.08);
        c.strokeStyle = 'rgba(253, 224, 71, 0.68)';
        c.lineWidth = 4.5;
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(lerp(muzzleX, ms.tx, prevFp), lerp(muzzleY, ms.ty, prevFp) - Math.sin(prevFp * Math.PI) * 390);
        c.stroke();
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(sx, sy, 6.5, 0, Math.PI * 2);
        c.fill();
      }

      // Phase 3 (0.60-1.00): Direct trench impact blast + sand_clods + smoke plume before cut
      if (u >= 0.6 + ms.delay * 0.5) {
        const ip = clamp01((u - (0.6 + ms.delay * 0.5)) / (0.4 - ms.delay * 0.5));
        glowAt(c, ms.tx, ms.ty - 14, 130 * (1 - ip * 0.38), '#f97316', 0.95 * (1 - ip * 0.65));
        ring(c, ms.tx, ms.ty, 22 + ip * 105, '#fdba74', 1 - ip, 4.5);
        spawnMaterialDebris(c, ms.tx, ms.ty, ip, s.debrisStyle ?? 'sand_clods');
        sparks(c, ms.tx, ms.ty - 20, t + i, 12, '#fde047', 110);
      }
    }

    drawForegroundSilhouette(c, SCENE_W, SCENE_H, t, 'sandbag');
  },
  URBAN_BREACH_CONVOY(s) {
    const { c, t, u, b, era } = s;
    if (s.stylePreset === 'BLOOD_DRAGON_NEON' || s.stylePreset === 'FLIR_RECON') {
      backdrop(s, 0.54);
      clouds(s, 330, 4, 0.2);
      skyline(s, 1085, 0.16, '#242d3c');
      ground(s, 1085, -0.05);
    } else {
      drawLayeredHorizon(c, 1085, SCENE_W, SCENE_H, t, {
        skyTop: '#060B14',
        skyMid: '#121E30',
        horizonGlow: '#26384E',
        groundTop: '#161E29',
        groundBottom: '#090D14',
        ridgeFar: '#141D2A',
        ridgeMid: '#0F1620',
        accentColor: '#F5C542',
        accentAlpha: 0.09,
        ridgeAmplitude: 140,
        seed: 5.1,
      });
      clouds(s, 330, 4, 0.14);
      skyline(s, 1085, 0.14, '#182230');
    }
    roadBand(s, 1110, 320);

    // Multi-building cel-shaded concrete city street corridor on left & right flanks with 1.5px roof rims
    const buildings: Array<[number, number, number, string]> = [
      [0, 185, 420, '#1B2330'],
      [155, 125, 560, '#161E29'],
      [SCENE_W - 185, 185, 410, '#1B2330'],
      [SCENE_W - 280, 125, 575, '#141B26'],
    ];
    for (const [bx, bw, topY, col] of buildings) {
      drawCelShadedShape(
        c,
        [[bx, topY], [bx + bw, topY], [bx + bw, 1110], [bx, 1110]],
        col,
        { lineWidth: 3.8 },
      );
      drawRimStroke(c, [[bx + 2, topY + 2], [bx + bw - 2, topY + 2]], 'rgba(208, 224, 240, 0.44)', 1.8);
      for (let wy = topY + 48; wy < 990; wy += 88) {
        rrect(c, bx + 20, wy, Math.max(36, bw - 40), 46, 2, '#090E16', 2.4);
      }
    }

    // Strict 3-phase timing: Setup 0.0-0.25 -> Fire & Advance 0.25-0.60 -> Barricade Breach & Smoke Wall 0.60-1.0
    const isFire = u >= 0.25 && u < 0.6;
    const isImpact = u >= 0.6;
    const impactP = isImpact ? (u - 0.6) / 0.4 : 0;

    // Concrete road barricades & steel hedgehogs down street flank (breached at u=0.60)
    const barLocations: Array<[number, number]> = isImpact ? [[885, 1168]] : [[710, 1138], [885, 1168]];
    for (const [barX, barY] of barLocations) {
      drawGroundedShadow(c, barX, barY + 28, 96, 0.56);
      drawCelShadedShape(
        c,
        [[barX - 24, barY - 12], [barX + 24, barY - 12], [barX + 38, barY + 26], [barX - 38, barY + 26]],
        '#384252',
        { lineWidth: 3.2 },
      );
      drawRimStroke(c, [[barX - 22, barY - 11], [barX + 22, barY - 11]], 'rgba(208, 224, 240, 0.5)', 1.5);
      c.fillStyle = '#F5C542';
      c.fillRect(barX - 22, barY - 4, 44, 6);
    }

    // Rolling tactical smoke wall building behind advancing breach unit
    const smokeDensity = isImpact ? 14 : 9;
    for (let i = 0; i < smokeDensity; i++) {
      const dr = (t * 0.34 + i * 0.09) % 1;
      const sx = (isImpact ? 490 : 620) + Math.sin(t * 1.3 + i * 1.1) * 54 + dr * 115;
      const sy = 1148 - dr * 155;
      c.fillStyle = `rgba(210, 222, 236, ${(isImpact ? 0.5 : 0.34) * (1 - dr)})`;
      c.beginPath();
      c.arc(sx, sy, 40 + dr * 68, 0, Math.PI * 2);
      c.fill();
    }

    // Two staggered IFVs advancing down the street corridor + grounded contact shadows + rim light
    const leadX = lerp(330, 565, u);
    const trailX = leadX - 265;
    const ifvFireRec = isFire && era === 'MODERN' ? dampedBarrelRecoil(((u - 0.25) * s.duration) % 0.45, 9, 0.28) : 0;
    drawGroundedShadow(c, leadX, 1144, 228, 0.58);
    drawGroundedShadow(c, trailX, 1136, 192, 0.5);
    if (era === 'MODERN') {
      ifv(s, b, leadX, 1118, 0.94, false, false, -0.02, ifvFireRec);
      ifv(s, b, trailX, 1112, 0.80, false, false);
    } else {
      tank(s, b, leadX, 1118, 0.90, false, -0.05, true);
      tank(s, b, trailX, 1112, 0.76, false, -0.04, false);
    }
    drawRimStroke(c, [[leadX - 64, 1082], [leadX + 46, 1082]], 'rgba(44, 232, 245, 0.52)', 1.8);

    // 4 articulated advancing soldiers in staggered breach stack (scaled to IFV/tank, fire ONLY in Phase 2)
    const squadK = lockedSoldierScale(era === 'MODERN' ? 'ifv' : 'tank', era === 'MODERN' ? 0.94 : 0.90);
    for (let i = 0; i < 4; i++) {
      const sx = leadX - 130 + i * 66;
      const sy = 1178 + (i % 2) * 18;
      drawGroundedShadow(c, sx, sy + 4, 42, 0.52);
      soldier(s, b, sx, sy, squadK, i * 0.72, 'rifle', false, {
        stance: isFire ? 'fire' : 'low_ready',
        moving: true,
      });
    }

    // Phase 2 muzzle flashes + tracer rounds from lead IFV barrel tip & infantry (0.25..0.60)
    if (isFire) {
      const fp = (u - 0.25) / 0.35;
      const ifvMuzzle =
        era === 'MODERN'
          ? getIfvMuzzleWorldPos(s, b, leadX, 1118, 0.94, false, -0.02, ifvFireRec)
          : { x: leadX + 86, y: 1068, angle: 0 };
      muzzleFlash(c, ifvMuzzle.x, ifvMuzzle.y, ifvMuzzle.angle, 0.85, t, '#F5C542');
      drawImpactBloom(c, ifvMuzzle.x, ifvMuzzle.y, 68, '#F5C542', (fp * 2.5) % 1);
      const tx = lerp(ifvMuzzle.x + 10, 710, fp);
      const ty = lerp(ifvMuzzle.y, 1126, fp);
      c.strokeStyle = '#F5C542';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(tx - 44, ty - 6);
      c.lineTo(tx, ty);
      c.stroke();
    }

    // Phase 3 barricade breach blast + concrete_chunks & steel_sparks (0.60..1.0)
    if (isImpact) {
      const bx = 710;
      const by = 1134;
      drawImpactBloom(c, bx, by, 185, '#E23E3E', impactP);
      spawnMaterialDebris(c, bx, by, Math.min(0.99, impactP * 1.1), s.debrisStyle ?? 'concrete_chunks');
      spawnMaterialDebris(c, bx, by - 14, Math.min(0.99, impactP * 1.15), 'steel_sparks');
    }

    // Shattered concrete barrier passing the lens for instant 2.5D foreground depth
    drawForegroundSilhouette(c, SCENE_W, SCENE_H, t, 'concrete_barrier');
  },
  ANTI_TANK_AMBUSH(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.52);
    clouds(s, 320, 4, 0.16);
    mountains(s, 920, '#3a4252', 235, 5.4, true);

    // Winding valley road far below (y = 1090..1245)
    ground(s, 1020, 0.03);
    roadBand(s, 1125, 195);

    // Enemy armor column rolling along the valley road below
    const enemyX = lerp(890, 585, clamp01(u * 0.72));
    tank(s, r, enemyX, 1142, 0.74, true, -0.05, true);
    tank(s, r, enemyX + 225, 1148, 0.64, true, -0.04, false);

    // High rocky ambush ridge on left foreground overlooking road (y = 755..1060)
    poly(
      c,
      [[0, 740], [285, 795], [395, 965], [275, 1140], [0, 1180]],
      '#3f3a36',
      4.5,
    );
    poly(
      c,
      [[0, 740], [285, 795], [235, 835], [0, 795]],
      '#615950',
      3,
    );

    // Ambush team on ridge ledge with shoulder-fired ATGM / RPG tube
    const gunnerX = 185;
    const gunnerY = 788;
    soldier(s, b, gunnerX - 58, gunnerY + 8, 0.92, 0.2, 'rifle', false, { stance: 'low_ready', noFire: true });
    soldier(s, b, gunnerX, gunnerY, 0.98, 0.6, 'none', false);

    // Shoulder-aimed ATGM launch tube angled diagonally down at enemy tank
    const aimAng = Math.atan2(1130 - (gunnerY - 46), enemyX - gunnerX);
    c.save();
    c.translate(gunnerX + 6, gunnerY - 46);
    c.rotate(aimAng);
    rrect(c, -22, -7, 74, 14, 3, '#2d4739', 2.8);
    rrect(c, 12, -13, 18, 8, 2, '#111827', 2);
    c.restore();

    // Repeating guided ATGM launch -> diagonal streak -> devastating turret impact
    const cyc = (t * 0.42) % 1;
    const lx = gunnerX + 46;
    const ly = gunnerY - 32;
    if (cyc < 0.16) {
      // Backblast puff behind launcher
      const bp = cyc / 0.16;
      glowAt(c, gunnerX - 24, gunnerY - 62, 56 * (1 - bp * 0.4), '#fbbf24', 0.8);
      dust(c, gunnerX - 38, gunnerY - 60, 0.85 * (1 - bp), 4);
    }
    if (cyc >= 0.05 && cyc < 0.62) {
      const mp = (cyc - 0.05) / 0.57;
      const mx = lerp(lx, enemyX - 8, mp);
      const my = lerp(ly, 1126, mp) - Math.sin(mp * Math.PI) * 38;
      // Crisp trailing smoke ribbon & bright rocket glow
      c.strokeStyle = 'rgba(226, 232, 240, 0.55)';
      c.lineWidth = 4;
      c.setLineDash([12, 8]);
      c.beginPath();
      c.moveTo(lx, ly);
      c.lineTo(mx, my);
      c.stroke();
      c.setLineDash([]);
      missile(c, mx, my, aimAng, 0.72, b.primary, t, true, b);
    } else if (cyc >= 0.62) {
      const ip = (cyc - 0.62) / 0.38;
      glowAt(c, enemyX, 1118, 165 * (1 - ip * 0.35), '#ff6b1a', 0.95 * (1 - ip));
      glowAt(c, enemyX, 1118, 72, '#fef08a', 0.9 * (1 - ip));
      ring(c, enemyX, 1118, 28 + ip * 125, '#fde047', 1 - ip, 5);
      sparks(c, enemyX, 1112, t, 16, '#fb923c', 120);
    }
  },
  RAILWAY_SUPPLY_STRIKE(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.56);
    clouds(s, 330, 4, 0.16);
    mountains(s, 1020, '#3e4756', 225, 4.4, true);
    ground(s, 1020, 0.02);

    // Crushed gravel rail bed & steel rails (y = 1135..1175)
    poly(c, [[0, 1135], [SCENE_W, 1135], [SCENE_W, 1195], [0, 1195]], '#403b38', 3);
    c.fillStyle = '#1e242e';
    c.fillRect(0, 1132, SCENE_W, 12);
    c.fillStyle = '#cbd5e1';
    c.fillRect(0, 1132, SCENE_W, 4);

    // Enemy supply train (armored locomotive + 3 freight flatcars carrying crates/tankers)
    const trainOff = lerp(60, 180, clamp01(u * 0.6));
    for (let ci = 0; ci < 3; ci++) {
      const cx = 135 + ci * 275 + trainOff;
      rrect(c, cx, 1094, 246, 26, 4, '#363d48', 3.5);
      for (const wx of [cx + 38, cx + 82, cx + 164, cx + 208]) {
        c.beginPath();
        c.arc(wx, 1126, 13, 0, Math.PI * 2);
        fs(c, '#171b22', 2.6);
      }
      if (ci === 2) {
        // Locomotive engine cab
        rrect(c, cx + 12, 1022, 224, 72, 6, r.armor, 4);
        c.fillStyle = r.primary;
        c.fillRect(cx + 12, 1054, 224, 8);
      } else {
        // Munitions & fuel crates on flatbed
        rrect(c, cx + 22, 1044, 92, 50, 4, '#5a6352', 3);
        rrect(c, cx + 126, 1044, 96, 50, 4, '#6b5344', 3);
      }
    }

    // Strike jet overhead + precision munition slamming into middle supply car!
    jet(s, b, lerp(140, 880, u), 500 - u * 45, 0.94, false, 1.1);
    const hitX = 535 + trainOff;
    const hitY = 1072;
    const cyc = clamp01(u * 1.15);
    if (cyc < 0.52) {
      const fp = cyc / 0.52;
      const mx = lerp(290, hitX, fp);
      const my = lerp(520, hitY, fp);
      missile(c, mx, my, Math.atan2(hitY - 520, hitX - 290), 0.85, b.primary, t, true, b);
    } else {
      const ip = (cyc - 0.52) / 0.48;
      glowAt(c, hitX, hitY - 24, 210 * (1 - ip * 0.25), '#ff6b1a', 0.95);
      glowAt(c, hitX, hitY - 24, 92, '#fef08a', 0.92);
      ring(c, hitX, hitY - 12, 28 + ip * 155, '#fb923c', 1 - ip, 5);
      sparks(c, hitX, hitY - 28, t, 20, '#fde047', 160);
    }
  },
  TANK_FENDER_CAM(s) {
    const { c, t, u, b, r, era } = s;
    const hwB = resolveCountryHardware(b);
    const hwR = resolveCountryHardware(r);
    // Battlefield 1 style low fender-mounted cam looking forward over tracks & main gun barrel
    backdrop(s, 0.52);
    clouds(s, 310, 5, 0.16);
    glowAt(c, 690, 740, 480, '#f59e0b', 0.28);

    // Distant desert/mountain ridge & ground plain approaching under chassis
    mountains(s, 865, '#6b5342', 185, 3.6, true);
    drawCelShadedShape(
      c,
      [[0, 865], [SCENE_W, 855], [SCENE_W, SCENE_H], [0, SCENE_H]],
      '#8f6d49',
      { lineWidth: 3 },
    );
    ground(s, 910, 0.06);

    // Churning perspective dust ruts scrolling rapidly past lower-right tracks
    const rutScroll = (t * 280) % 120;
    c.strokeStyle = 'rgba(54, 38, 24, 0.42)';
    c.lineWidth = 5;
    for (let rx = 280 - rutScroll; rx < SCENE_W + 120; rx += 120) {
      c.beginPath();
      c.moveTo(rx, 1020);
      c.lineTo(rx - 140, SCENE_H);
      c.stroke();
    }

    // Strict 3-phase timing: Setup 0.0-0.25 -> Fire 0.25-0.60 -> Impact & Smoke 0.60-1.0
    const isFire = u >= 0.25 && u < 0.6;
    const isImpact = u >= 0.6;
    const fireP = isFire ? (u - 0.25) / 0.35 : 0;
    const impactP = isImpact ? (u - 0.6) / 0.4 : 0;

    // Distant enemy tank (e.g. PAK Al-Khalid composite wedge) rolling across ridge into gunners' crosshair
    const targetX = lerp(745, 792, u);
    const targetY = 935;
    drawContactShadow(c, targetX, targetY + 26, 72, 10, 0.48);
    tank(s, r, targetX, targetY, 0.66, true, -0.04, true);
    if (era === 'MODERN') {
      c.save();
      c.font = '800 15px "JetBrains Mono", monospace';
      c.textAlign = 'center';
      c.fillStyle = 'rgba(254, 202, 202, 0.72)';
      c.fillText(hwR.labels.tank.toUpperCase(), targetX, targetY + 46);
      c.restore();
    }

    // Gun barrel recoil kick & fender vibration at u=0.25
    const recoilDist = u >= 0.25 && u < 0.44 ? -48 * Math.sin(((u - 0.25) / 0.19) * Math.PI * 0.5) * (1 - (u - 0.25) / 0.19) : 0;
    const fenderPitch = u >= 0.25 && u < 0.44 ? -0.018 * (1 - (u - 0.25) / 0.19) : 0;

    // Own Tank (IND T-90 / country hardware) Foreground Bolted Fender + Spinning Track Links + Main Barrel
    c.save();
    c.translate(0, Math.sin(t * 22) * 1.4);
    c.rotate(fenderPitch);

    // Spinning heavy track links along lower-left diagonal running away from camera
    drawCelShadedShape(
      c,
      [[0, 1090], [320, 1015], [510, 1055], [475, 1340], [0, 1460]],
      '#1a202a',
      { lineWidth: 5 },
    );
    const linkScroll = (t * 340) % 44;
    c.strokeStyle = '#64748b';
    c.lineWidth = 6;
    for (let li = 0; li < 11; li++) {
      const dist = li * 44 + linkScroll;
      const lx0 = 18 + dist * 0.92;
      const ly0 = 1135 - dist * 0.18;
      if (lx0 > 460) continue;
      c.beginPath();
      c.moveTo(lx0, ly0);
      c.lineTo(lx0 - 38, ly0 + 58);
      c.stroke();
    }
    // Massive front roadwheel/drive sprocket visible beneath mudguard
    c.beginPath();
    c.arc(275, 1148, 74, 0, Math.PI * 2);
    fs(c, '#2d3748', 4.5);
    c.strokeStyle = '#64748b';
    c.lineWidth = 3.5;
    const spAng = t * 13;
    for (let k = 0; k < 6; k++) {
      const a = spAng + (k * Math.PI) / 3;
      c.beginPath();
      c.moveTo(275, 1148);
      c.lineTo(275 + Math.cos(a) * 62, 1148 + Math.sin(a) * 62);
      c.stroke();
    }

    // Cel-shaded armored side fender + ERA reactive armor tiles in Force A skin
    drawCelShadedShape(
      c,
      [[-20, 965], [375, 920], [505, 985], [465, 1068], [-20, 1115]],
      b.armor,
      { lineWidth: 4.5, strokeColor: INK },
    );
    // ERA armor blocks bolted along fender skirt
    for (let tx = 48; tx <= 328; tx += 74) {
      drawCelShadedShape(
        c,
        [[tx, 976 - tx * 0.08], [tx + 62, 970 - tx * 0.08], [tx + 56, 1032 - tx * 0.08], [tx - 6, 1038 - tx * 0.08]],
        b.armorHighlight,
        { lineWidth: 3 },
      );
    }
    // Country turret / hull plate edge on upper-left + T-90 Shtora IR emitter box or emblem
    drawCelShadedShape(
      c,
      [[-20, 740], [285, 755], [360, 885], [220, 948], [-20, 965]],
      b.armorHighlight,
      { lineWidth: 4.5 },
    );
    if (era === 'MODERN' && (hwB.tank === 'arjun_t90' || hwB.tank === 't90m_relikt')) {
      rrect(c, 265, 795, 36, 26, 4, '#1e293b', 3);
      glowAt(c, 283, 808, 28, '#ef4444', 0.72);
    }
    c.fillStyle = b.primary;
    c.fillRect(60, 830, 115, 16);
    drawCountryRoundel(c, hwB, 118, 868, 13);

    // Heavy perspective 125mm/120mm main barrel jutting forward toward center-right aimpoint
    const barrelStartX = 248 + recoilDist * 0.85;
    const barrelStartY = 835 - recoilDist * 0.12;
    const barrelTipX = 635 + recoilDist;
    const barrelTipY = 790 - recoilDist * 0.14;
    drawCelShadedShape(
      c,
      [
        [barrelStartX, barrelStartY - 26],
        [barrelTipX, barrelTipY - 12],
        [barrelTipX + 16, barrelTipY + 12],
        [barrelStartX + 10, barrelStartY + 28],
      ],
      shadeHex(b.armor, -0.32),
      { lineWidth: 4 },
    );
    // Bore evacuator collar midway along perspective barrel
    const boreX = lerp(barrelStartX, barrelTipX, 0.44);
    const boreY = lerp(barrelStartY, barrelTipY, 0.44);
    drawCelShadedShape(
      c,
      [[boreX - 24, boreY - 26], [boreX + 34, boreY - 22], [boreX + 36, boreY + 22], [boreX - 20, boreY + 26]],
      shadeHex(b.armor, -0.18),
      { lineWidth: 3.5 },
    );
    // Muzzle rim highlight
    c.fillStyle = INK;
    c.beginPath();
    c.ellipse(barrelTipX + 8, barrelTipY, 10, 13, 0.1, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // Mounted whipping faction pennant on turret corner
    drawTurretFlag(c, b, 185, 748, 0.95, t, false, 'blue');

    // Phase 2 (0.25..0.60): Muzzle flash + shockwave + glowing APFSDS shell streaking to distant target
    if (u >= 0.25 && u < 0.35) {
      const mp = (u - 0.25) / 0.1;
      glowAt(c, barrelTipX + 22, barrelTipY, 150 * (1 - mp * 0.3), '#fde047', 0.96 * (1 - mp));
      glowAt(c, barrelTipX + 22, barrelTipY, 68, '#ffffff', 0.9 * (1 - mp));
      ring(c, barrelTipX + 22, barrelTipY, 26 + mp * 120, '#fed7aa', 1 - mp, 5);
    }
    if (isFire) {
      const sx = lerp(barrelTipX + 18, targetX - 18, fireP);
      const sy = lerp(barrelTipY, targetY - 18, fireP);
      c.strokeStyle = '#fef08a';
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(sx - 54, sy + 14);
      c.lineTo(sx, sy);
      c.stroke();
      glowAt(c, sx, sy, 34, '#fb923c', 0.88);
    }

    // Phase 3 (0.60..1.0): Distant enemy hull impact blast + steel sparks + sand clods + rising smoke before beat cut
    if (isImpact) {
      const hitX = targetX - 16;
      const hitY = targetY - 16;
      if (impactP < 0.65) {
        const bp = impactP / 0.65;
        glowAt(c, hitX, hitY, 138 * (1 - bp * 0.35), '#f97316', 0.95 * (1 - bp * 0.45));
        ring(c, hitX, hitY, 24 + bp * 135, '#fde047', 1 - bp, 4.5);
      }
      spawnMaterialDebris(c, hitX, hitY, Math.min(0.99, impactP * 1.15), s.debrisStyle ?? 'steel_sparks');
      spawnMaterialDebris(c, hitX, hitY + 28, Math.min(0.99, impactP), 'sand_clods');
      for (let sm = 0; sm < 6; sm++) {
        c.fillStyle = `rgba(16, 18, 24, ${(0.78 - sm * 0.09) * Math.min(1, impactP * 2.4)})`;
        c.beginPath();
        c.arc(hitX + Math.sin(t * 2 + sm) * 16, hitY - 14 - impactP * (45 + sm * 34), 22 + sm * 11, 0, Math.PI * 2);
        c.fill();
      }
    }

    // Fast-moving foreground whip antenna & fender corner silhouette for Battlefield 1 POV depth
    drawForegroundSilhouette(c, SCENE_W, SCENE_H, t, 'antenna');
  },
  };
}

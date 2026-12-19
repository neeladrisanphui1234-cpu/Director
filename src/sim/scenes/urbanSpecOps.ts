// Auto-extracted from src/sim/sceneArchetypes.ts (PASS3 split: urbanSpecOps)
// Contains 42 scene drawers verbatim. Zero circular imports.

import type { FactionTheme } from '../types';

export type Pass3SceneDrawer = (s: any) => void;

export function createUrbanSpecOpsDrawers(h: Record<string, any>): Record<string, Pass3SceneDrawer> {
  const {
  CX,
  CY,
  INK,
  LIGHTS,
  SCENE_H,
  SCENE_W,
  angledShadow25D,
  articulatedPerson25D,
  backdrop,
  borderBase,
  brackets,
  civilian,
  clamp01,
  clouds,
  contactShadow,
  drawArticulatedLimb25D,
  drawCelShadedShape,
  drawContactShadow,
  drawForegroundSilhouette,
  drawGroundedShadow,
  drawImpactBloom,
  drawLayeredHorizon,
  drawMountedFlag,
  drawRimStroke,
  drawTacticalBallisticMap2D,
  drawWavingFlag,
  dust,
  ease,
  easeOutBack,
  explosionLightSpill25D,
  fillPathWithFlag,
  fs,
  glowAt,
  ground,
  heli,
  ifv,
  lerp,
  lockedSoldierScale,
  missile,
  mountains,
  muzzleFlash,
  officer,
  parallaxMidground25D,
  poly,
  resolveAttackerDefender,
  ring,
  roadBand,
  rrect,
  satellite,
  sea,
  shadeHex,
  skyline,
  soldier,
  sparks,
  spawnMaterialDebris,
  springWave,
  styleInk,
  styleLwScale,
  styleTheme,
  tank,
  truck,
  warBase,
  withAlpha,
  dampedImpactOffset,
  drawInterceptShatter25D
  } = h;

  return {
  MOUNTAIN_TROOP_COLUMN(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.62);
    clouds(s, 360, 5, 0.16);
    // Layered alpine peaks with snow caps & atmospheric mist
    mountains(s, 1060, '#4f6078', 520, 1.9, true);
    mountains(s, 1250, '#6a7c94', 560, 3.1, true);
    // Cast ridge shadow under switchback snow trail
    poly(c, [[0, 1525], [400, 1175], [980, 825], [1080, 865], [535, 1285], [140, 1650]], 'rgba(15,24,40,0.34)', 0);
    // Snow-packed switchback ridge trail with cel-shaded edge rim
    const trailG = c.createLinearGradient(0, 800, 1080, 1600);
    trailG.addColorStop(0, '#eef4fb');
    trailG.addColorStop(0.55, '#d5e0ee');
    trailG.addColorStop(1, '#aebcd0');
    c.beginPath();
    c.moveTo(0, 1500);
    c.lineTo(400, 1150);
    c.lineTo(980, 800);
    c.lineTo(1080, 840);
    c.lineTo(520, 1260);
    c.lineTo(120, 1620);
    c.closePath();
    c.fillStyle = trailG;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 3.5;
    c.stroke();
    // Bright sunlit snow rim along upper trail edge
    c.strokeStyle = 'rgba(255,255,255,0.75)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, 1502);
    c.lineTo(400, 1152);
    c.lineTo(980, 802);
    c.stroke();
    // Synchronized ascending alpine battalion column with grounded contact shadows (zero gunfire)
    const marchFreq = s.era === 'WWI' ? 4.4 : s.era === 'WWII' ? 6.0 : 7.2;
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 6; i++) {
        const q = (i / 6 + u * 0.14) % 1;
        const sx = 132 + q * 770 + (row - 1) * 26;
        const sy = 1558 - q * 700 + (row - 1) * 18;
        const sk = (0.48 + (1 - q) * 0.44) * (0.9 + row * 0.06);
        soldier(s, b, sx, sy, sk, 0, row === 1 && i === 3 ? 'flag' : 'port_arms', false, {
          noFire: true,
          syncCadencePhase: t * marchFreq + row * 0.15,
          depthTintAlpha: (2 - row) * 0.18 + q * 0.25,
        });
      }
    }
    // Wind-blown alpine snow flurries
    for (let i = 0; i < 28; i++) {
      const sx = ((t * (140 + (i % 4) * 35) + i * 97) % (SCENE_W + 40)) - 20;
      const sy = ((t * (55 + (i % 3) * 18) + i * 163) % 1400) + 220;
      c.fillStyle = `rgba(240,248,255,${0.25 + (i % 4) * 0.12})`;
      c.beginPath();
      c.arc(sx, sy, 1.8 + (i % 3) * 1.1, 0, Math.PI * 2);
      c.fill();
    }
  },
  BORDER_GATE_STANDOFF(s) {
    const { c, t, u, b, r } = s;
    borderBase(s);
    // Concrete checkpoint guardhouse & amber strobe (scaled >= 2.6x guard height)
    rrect(c, 422, 1004, 88, 236, 6, '#3b4352', 4);
    rrect(c, 434, 1028, 64, 58, 4, '#8db9dc', 3);
    const strobe = 0.5 + 0.5 * Math.sin(t * 8);
    c.fillStyle = strobe > 0.5 ? '#ffb830' : '#704a10';
    c.beginPath();
    c.arc(466, 995, 9, 0, Math.PI * 2);
    c.fill();
    glowAt(c, 466, 995, 95, '#ffbe40', 0.28 + strobe * 0.28);

    // Counterweighted red/white steel boom barrier
    const lift = Math.sin(u * 3) * 0.08;
    rrect(c, 488, 1090, 26, 155, 4, '#d8dde6', 3.5);
    c.save();
    c.translate(501, 1106);
    c.rotate(-0.02 + lift);
    for (let i = 0; i < 6; i++) {
      rrect(c, i * 48 - 4, -10, 48, 20, 2, i % 2 ? '#edf1f7' : '#d63a30', 2.5);
    }
    c.restore();

    // Distant heavy armor backing both checkpoint lines + Global Scale Lock standoff squads (low-ready, zero gunfire)
    tank(s, b, 175, 1172, 0.72, false, 0, false);
    tank(s, r, 905, 1172, 0.72, true, 0, false);
    const guardK = Math.min(0.76, lockedSoldierScale('door', 236));
    for (let i = 0; i < 3; i++) {
      soldier(s, b, 345 - i * 68, 1252, guardK, i, 'rifle', false, { stance: 'low_ready', noFire: true });
    }
    for (let i = 0; i < 3; i++) {
      soldier(s, r, 735 + i * 68, 1252, guardK, i, 'rifle', true, { stance: 'low_ready', noFire: true });
    }
  },
  FLAG_RAISE_OUTPOST(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.62);
    clouds(s, 340, 4, 0.16);
    glowAt(c, 740, 740, 380, '#ffd48c', 0.26);
    mountains(s, 1185, '#525c6b', 310, 2.2, true);
    ground(s, 1185, 0.05);

    // Fortified hillside concrete & sandbag outpost bunker
    contactShadow(c, 300, 1252, 190, 24, 0.46);
    rrect(c, 130, 1065, 340, 185, 8, '#665b4c', 4.5);
    rrect(c, 165, 1110, 150, 30, 4, '#151922', 3);
    poly(c, [[108, 1068], [300, 965], [492, 1068]], '#463e32', 4.5);
    // Stacked sandbags along base
    for (let i = 0; i < 7; i++) {
      rrect(c, 128 + i * 48, 1226, 52, 24, 9, '#9f8f72', 2.5);
    }

    // Tall brushed steel flagpole & halyard pulley rope
    const h = 95 + ease(clamp01(u * 1.32)) * 315;
    c.strokeStyle = INK;
    c.lineWidth = 14;
    c.beginPath();
    c.moveTo(700, 1255);
    c.lineTo(700, 775);
    c.stroke();
    c.strokeStyle = '#dbe2ec';
    c.lineWidth = 6.5;
    c.stroke();
    // Brass finial orb at pole top
    c.beginPath();
    c.arc(700, 770, 11, 0, Math.PI * 2);
    fs(c, '#f0c452', 3);
    // Halyard rope running from soldier's hands to pulley
    const pullY = 1152 - Math.sin(t * 7) * 14 * (1 - clamp01(u * 1.1));
    c.strokeStyle = '#d4ccb8';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(692, 780);
    c.lineTo(656, pullY);
    c.lineTo(692, 1245);
    c.stroke();

    drawWavingFlag(c, b, 706, 1250 - h - 20, 206, 128, t, { wind: 1.25, side: 'blue' });
    soldier(s, b, 592, 1262, 1.48, 0, 'none');
    // Articulated hoisting arm gripping the halyard rope
    c.strokeStyle = INK;
    c.lineWidth = 13;
    c.beginPath();
    c.moveTo(612, 1168);
    c.lineTo(664, pullY);
    c.stroke();
    c.strokeStyle = b.armor;
    c.lineWidth = 7;
    c.stroke();
  },
  BORDER_PATROL_CLASH(s) {
    const { c, t, b, r } = s;
    c.save();
    borderBase(s);

    // Blue & Red patrol squads with grounded contact shadows & exact tracked muzzle positions
    const bluePos: Array<[number, number]> = [];
    const redPos: Array<[number, number]> = [];
    for (let i = 0; i < 4; i++) {
      const bx = 210 + i * 64 + Math.sin(t * 3.2 + i) * 5;
      const by = 1260 - (i % 2) * 14;
      const rx = 870 - i * 64 - Math.sin(t * 3.2 + i) * 5;
      const ry = 1260 - (i % 2) * 14;
      bluePos.push([bx, by]);
      redPos.push([rx, ry]);
      drawGroundedShadow(c, bx, by + 4, 52, 0.56);
      drawGroundedShadow(c, rx, ry + 4, 52, 0.56);
      soldier(s, b, bx, by, 1.12, i, 'rifle', false, { stance: 'fire' });
      soldier(s, r, rx, ry, 1.12, i, 'rifle', true, { stance: 'fire' });
    }

    // Muzzle flashes, brass shell casings, and tracer streaks firing DIRECTLY from the soldiers' rifle muzzles!
    // In soldier(x, y, k=1.12): rifle muzzle is at (x ± 54*k, y - 64*k) => (x ± 60, y - 72)
    for (let i = 0; i < 4; i++) {
      const bFire = Math.sin(t * 22 + i * 1.7) > 0.45;
      const rFire = Math.sin(t * 21 + i * 2.3 + 1.1) > 0.45;
      const [bx, by] = bluePos[i];
      const [rx, ry] = redPos[i];
      const bMx = bx + 60;
      const bMy = by - 72;
      const rMx = rx - 60;
      const rMy = ry - 72;

      if (bFire) {
        muzzleFlash(c, bMx, bMy, 0, 0.85, t + i, b.tracer);
        // Ejecting spinning brass casing arcing up and back
        const ek = (t * 6 + i * 0.37) % 1;
        c.fillStyle = '#f2c85b';
        c.fillRect(bx + 18 - ek * 34, bMy - 10 - Math.sin(ek * Math.PI) * 28, 7, 3);
      }
      if (rFire) {
        muzzleFlash(c, rMx, rMy, Math.PI, 0.85, t + i + 0.5, r.tracer);
        const ek = (t * 6.2 + i * 0.41) % 1;
        c.fillStyle = '#f2c85b';
        c.fillRect(rx - 18 + ek * 34, rMy - 10 - Math.sin(ek * Math.PI) * 28, 7, 3);
      }

      // Continuous high-velocity tracer rounds streaking from each rifle muzzle across no-man's land
      for (let shot = 0; shot < 2; shot++) {
        const bk = (t * 2.4 + i * 0.23 + shot * 0.5) % 1;
        const txB = bMx + bk * (rMx - bMx);
        const tyB = bMy + bk * (rMy - bMy) + Math.sin(i * 3) * 14 * bk;
        c.strokeStyle = withAlpha('#2CE8F5', 0.92 * (1 - bk * 0.4));
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(txB - 38, tyB);
        c.lineTo(txB, tyB);
        c.stroke();

        const rk = (t * 2.5 + i * 0.29 + shot * 0.5 + 0.25) % 1;
        const txR = rMx - rk * (rMx - bMx);
        const tyR = rMy + rk * (bMy - rMy) - Math.sin(i * 2.5) * 14 * rk;
        c.strokeStyle = withAlpha('#E23E3E', 0.92 * (1 - rk * 0.4));
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(txR + 38, tyR);
        c.lineTo(txR, tyR);
        c.stroke();
      }
    }

    // Center ricochet sparks, impact bloom & dust puffs
    const sparkCycle = (t * 1.45) % 1;
    if (sparkCycle < 0.42) {
      drawImpactBloom(c, CX, 1185, 78, '#F5C542', sparkCycle / 0.42);
    }
    sparks(c, CX, 1185, t, 14, '#F5C542', 95);
    c.restore();
  },
  RESERVIST_MOBILIZATION(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.62);
    clouds(s, 360, 4, 0.16);
    mountains(s, 1150, shadeHex(LIGHTS[s.p.light].ground, -0.22), 190, 3.6);
    ground(s, 1150, 0.04);
    roadBand(s, 1165, 130);
    // Staging depot canopy & warm floodlight glow
    rrect(c, 105, 965, 290, 195, 6, '#434d5b', 4);
    poly(c, [[90, 965], [250, 915], [410, 965]], '#2d3542', 4);
    glowAt(c, 250, 985, 180, '#ffd890', 0.26);
    // Grounded reservists & newly kitted troops marching toward waiting troop truck (scaled to truck height)
    const mobK = lockedSoldierScale('truck', 1.18);
    for (let i = 0; i < 6; i++) {
      const x = 140 + i * 76 + ((u * 140 + i * 20) % 44);
      if (i > 3) {
        soldier(s, b, x, 1222, mobK, i, 'none', false, { stance: 'march', noFire: true });
      } else {
        civilian(s, x, 1222, mobK, i, 'pack', false, i);
      }
    }
    truck(s, b, 815, 1215, 1.18, true, 'troops');
    drawMountedFlag(c, b, 92, 1160, 60, t, { mount: 'pole', staffHeight: 260, side: 'blue' });
  },
  DUAL_FLAG_SHOWDOWN(s) {
    const { c, t, b, r } = s;
    backdrop(s, 0.64);
    clouds(s, 420, 5, 0.16);
    glowAt(c, CX, 860, 540, '#ffae42', 0.36);
    ground(s, 1260, 0.05);
    for (const [th, x, flip, side] of [[b, 130, false, 'blue'], [r, 950, true, 'red']] as const) {
      contactShadow(c, x, 1266, 36, 10, 0.48);
      // Heavy brushed steel flagpole with top gold finial
      c.strokeStyle = INK;
      c.lineWidth = 18;
      c.beginPath();
      c.moveTo(x, 1264);
      c.lineTo(x, 476);
      c.stroke();
      c.strokeStyle = '#dce2ec';
      c.lineWidth = 8;
      c.stroke();
      c.beginPath();
      c.arc(x, 472, 13, 0, Math.PI * 2);
      fs(c, '#f0c452', 3);
      drawWavingFlag(c, th, x + (flip ? 0 : 4), 495, 340, 212, t, { wind: 1.65, flip, side });
    }
    sparks(c, CX, 940, t, 22, '#ffd070', 260);
  },
  WAR_ROOM_TABLE_SLAM(s) {
    const { c, t, b } = s;
    const cycle = (t * 0.85) % 1;
    // Raise arm (0..0.38), rapid slam down (0.38..0.48), hold impact (0.48..0.78), recover
    const armLift =
      cycle < 0.36
        ? ease(cycle / 0.36)
        : cycle < 0.46
          ? 1 - ease((cycle - 0.36) / 0.1)
          : cycle < 0.78
            ? 0.04
            : ease((cycle - 0.78) / 0.22) * 0.45;
    const hit = cycle >= 0.45 && cycle < 0.68 ? Math.pow(1 - (cycle - 0.45) / 0.23, 1.8) : 0;

    c.save();
    warBase(s);

    // Rear internal faction-b commanders debating across the war room
    officer(s, b, 370, 1045, 1.02, 0.52 + Math.sin(t * 3.2) * 0.12, false, {
      lean: 0.06,
      rimColor: '#76f5c2',
    });
    officer(s, b, 710, 1045, 1.02, 0.45 + Math.cos(t * 2.8) * 0.12, true, {
      lean: 0.06,
      rimColor: '#76f5c2',
    });

    // Heavy cast shadow beneath the command table
    c.fillStyle = 'rgba(0,0,0,0.62)';
    c.beginPath();
    c.ellipse(CX, 1305, 490, 58, 0, 0, Math.PI * 2);
    c.fill();

    // Beveled war-room table slab & dark steel pedestal
    poly(c, [[150, 1085], [930, 1085], [1025, 1270], [55, 1270]], '#1a2422', 5);
    // Table front thickness lip
    poly(c, [[55, 1270], [1025, 1270], [1015, 1296], [65, 1296]], '#0e1415', 4);
    // Recessed glowing holographic table well
    poly(c, [[190, 1102], [890, 1102], [964, 1248], [116, 1248]], '#0b2220', 3.5);

    // Glowing emerald/cyan tactical hologram grid & projected terrain contours
    c.save();
    c.beginPath();
    c.moveTo(190, 1102);
    c.lineTo(890, 1102);
    c.lineTo(964, 1248);
    c.lineTo(116, 1248);
    c.closePath();
    c.clip();

    const holoGlow = c.createRadialGradient(CX, 1175, 20, CX, 1175, 410);
    holoGlow.addColorStop(0, withAlpha('#52f2b8', 0.34 + hit * 0.3));
    holoGlow.addColorStop(0.6, withAlpha('#1c8a72', 0.16));
    holoGlow.addColorStop(1, 'rgba(8,24,22,0)');
    c.fillStyle = holoGlow;
    c.fillRect(100, 1090, 880, 175);

    c.strokeStyle = withAlpha('#6ef5c4', 0.42 + hit * 0.35);
    c.lineWidth = 2;
    for (let i = 0; i <= 10; i++) {
      const f = i / 10;
      c.beginPath();
      c.moveTo(190 + f * 700, 1102);
      c.lineTo(116 + f * 848, 1248);
      c.stroke();
    }
    for (let j = 1; j <= 4; j++) {
      const yy = 1102 + (j / 5) * 146;
      c.beginPath();
      c.moveTo(110, yy);
      c.lineTo(970, yy);
      c.stroke();
    }
    // Projected tactical front & target rings on table glass
    c.strokeStyle = withAlpha('#9bffd8', 0.72);
    c.lineWidth = 2.5;
    c.beginPath();
    c.ellipse(CX, 1175, 190, 42, 0, 0, Math.PI * 2);
    c.ellipse(CX, 1175, 105, 23, 0, 0, Math.PI * 2);
    c.stroke();
    // Tactical chevron markers
    for (let m = 0; m < 4; m++) {
      const mx = 340 + m * 130 + Math.sin(t * 2 + m) * 10;
      const my = 1150 + (m % 2) * 38;
      poly(c, [[mx - 12, my + 8], [mx, my - 9], [mx + 12, my + 8]], '#7bffcc', 1.5);
    }
    c.restore();

    // Upward volumetric hologram projection cone
    const cone = c.createLinearGradient(0, 1170, 0, 910);
    cone.addColorStop(0, withAlpha('#6ef5c4', 0.22 + hit * 0.2));
    cone.addColorStop(1, 'rgba(110,245,196,0)');
    c.fillStyle = cone;
    c.beginPath();
    c.moveTo(220, 1165);
    c.lineTo(860, 1165);
    c.lineTo(740, 920);
    c.lineTo(340, 920);
    c.closePath();
    c.fill();

    // Floating holographic ridge wireframes above table
    c.strokeStyle = withAlpha('#8cffd8', 0.45 + hit * 0.3);
    c.lineWidth = 2;
    for (let l = 0; l < 3; l++) {
      const ly = 1095 - l * 26 - Math.sin(t * 3 + l) * 4;
      c.beginPath();
      c.ellipse(CX, ly, 160 - l * 36, 26 - l * 5, 0, 0, Math.PI * 2);
      c.stroke();
    }

    // Scattered briefing sheets jolting slightly on slam impact
    const jolt = hit * 18;
    c.save();
    c.translate(310, 1195 - jolt * 0.7);
    c.rotate(-0.14 - hit * 0.08);
    rrect(c, -42, -26, 84, 52, 3, '#e8e2d2', 2.5);
    c.restore();
    c.save();
    c.translate(770, 1190 - jolt);
    c.rotate(0.18 + hit * 0.09);
    rrect(c, -44, -26, 88, 52, 3, '#e8e2d2', 2.5);
    c.restore();

    // Foreground senior faction-b commanders leaning aggressively into the table slam
    const leanIn = 0.05 + (1 - armLift) * 0.16;
    officer(s, b, 200, 1165, 1.32, armLift, false, {
      lean: leanIn,
      rimColor: '#8effd6',
      pose: 'slam',
    });
    officer(s, b, 880, 1165, 1.32, 0.55 + Math.sin(t * 2.4) * 0.18, true, {
      lean: 0.09,
      rimColor: '#8effd6',
      pose: 'idle',
    });

    // Slam impact shockwave ring + upward glow flare at left general's fist point
    const impactX = 355;
    const impactY = 1175;
    glowAt(c, impactX, impactY, 210 + hit * 150, '#72f8c8', 0.18 + hit * 0.55);
    if (hit > 0.02) {
      ring(c, impactX, impactY, 28 + (1 - hit) * 290, '#a8ffe0', hit * 0.9, 5);
      ring(c, impactX, impactY, 16 + (1 - hit) * 180, '#ffffff', hit * 0.65, 3);
      sparks(c, impactX, impactY, t * 2, 10, '#a8ffe0', 95);
    }
    c.restore();
  },
  EMERGENCY_CABINET_HUDDLE(s) {
    const { c, t, b } = s;
    warBase(s);

    // Sweeping red-hand wall clock with tick marks, metallic bezel & glass glint
    const clkX = CX;
    const clkY = 505;
    const clkR = 78;
    // Wall drop shadow
    c.fillStyle = 'rgba(0,0,0,0.52)';
    c.beginPath();
    c.arc(clkX + 8, clkY + 12, clkR + 6, 0, Math.PI * 2);
    c.fill();
    // Brushed steel/brass outer case
    const bezelG = c.createLinearGradient(clkX - clkR, clkY - clkR, clkX + clkR, clkY + clkR);
    bezelG.addColorStop(0, '#c8d0dc');
    bezelG.addColorStop(0.5, '#596475');
    bezelG.addColorStop(1, '#202630');
    c.beginPath();
    c.arc(clkX, clkY, clkR + 7, 0, Math.PI * 2);
    c.fillStyle = bezelG;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 4;
    c.stroke();
    // Clock dial
    c.beginPath();
    c.arc(clkX, clkY, clkR - 2, 0, Math.PI * 2);
    fs(c, '#f2efe6', 3);
    // 60 minute ticks & 12 bold hour ticks
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const major = i % 5 === 0;
      c.strokeStyle = major ? '#181e28' : 'rgba(30,36,48,0.45)';
      c.lineWidth = major ? 3.5 : 1.5;
      c.beginPath();
      c.moveTo(clkX + Math.cos(a) * (clkR - (major ? 16 : 9)), clkY + Math.sin(a) * (clkR - (major ? 16 : 9)));
      c.lineTo(clkX + Math.cos(a) * (clkR - 5), clkY + Math.sin(a) * (clkR - 5));
      c.stroke();
    }
    // Hour & minute hands (near midnight crisis tension)
    c.strokeStyle = '#121720';
    c.lineCap = 'round';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(clkX, clkY);
    c.lineTo(clkX + Math.cos(-Math.PI / 2 - 0.14) * 40, clkY + Math.sin(-Math.PI / 2 - 0.14) * 40);
    c.stroke();
    c.lineWidth = 4.2;
    c.beginPath();
    c.moveTo(clkX, clkY);
    c.lineTo(clkX + Math.cos(-Math.PI / 2 - 0.28 + t * 0.05) * 56, clkY + Math.sin(-Math.PI / 2 - 0.28 + t * 0.05) * 56);
    c.stroke();
    // Sweeping red second hand + counterbalance
    const secA = t * 1.9 - Math.PI / 2;
    c.strokeStyle = '#d93228';
    c.lineWidth = 3.2;
    c.beginPath();
    c.moveTo(clkX - Math.cos(secA) * 16, clkY - Math.sin(secA) * 16);
    c.lineTo(clkX + Math.cos(secA) * 62, clkY + Math.sin(secA) * 62);
    c.stroke();
    c.fillStyle = '#d93228';
    c.beginPath();
    c.arc(clkX, clkY, 5.5, 0, Math.PI * 2);
    c.fill();
    // Curved glass glint highlight across clock crystal
    c.save();
    c.beginPath();
    c.arc(clkX, clkY, clkR - 3, 0, Math.PI * 2);
    c.clip();
    c.fillStyle = 'rgba(255,255,255,0.28)';
    c.beginPath();
    c.moveTo(clkX - clkR, clkY - 12);
    c.lineTo(clkX + 10, clkY - clkR);
    c.lineTo(clkX + 46, clkY - clkR);
    c.lineTo(clkX - clkR, clkY + 26);
    c.closePath();
    c.fill();
    c.restore();

    // Rear 3 cabinet commanders/officials (ALL faction b) leaning over the oval table
    officer(s, b, 265, 1085, 1.0, 0.55 + Math.sin(t * 2.2) * 0.12, false, { lean: 0.1, rimColor: '#ffd996' });
    officer(s, b, CX, 1055, 1.04, 0.45 + Math.cos(t * 1.9) * 0.1, false, { lean: 0.04, rimColor: '#ffd996', pose: 'diplomat' });
    officer(s, b, 815, 1085, 1.0, 0.58 + Math.sin(t * 2.5 + 1) * 0.12, true, { lean: 0.1, rimColor: '#ffd996' });

    // Cast shadow beneath oval cabinet table
    c.fillStyle = 'rgba(0,0,0,0.6)';
    c.beginPath();
    c.ellipse(CX, 1280, 445, 76, 0, 0, Math.PI * 2);
    c.fill();

    // Oval mahogany cabinet table with bevel highlight
    const tblG = c.createRadialGradient(CX, 1140, 40, CX, 1185, 430);
    tblG.addColorStop(0, '#5a402c');
    tblG.addColorStop(0.65, '#3b281b');
    tblG.addColorStop(1, '#231710');
    c.beginPath();
    c.ellipse(CX, 1185, 420, 126, 0, 0, Math.PI * 2);
    c.fillStyle = tblG;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 5;
    c.stroke();
    // Overhead rim light along top bevel of table
    c.strokeStyle = 'rgba(255,222,168,0.38)';
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(CX, 1185, 412, 118, 0, Math.PI * 1.08, Math.PI * 1.92);
    c.stroke();

    // Central tactical grid mat on the table
    c.save();
    c.beginPath();
    c.ellipse(CX, 1175, 165, 52, 0, 0, Math.PI * 2);
    fs(c, '#152c2b', 3);
    c.clip();
    c.strokeStyle = withAlpha('#68e8b8', 0.35);
    c.lineWidth = 1.5;
    for (let x = CX - 160; x <= CX + 160; x += 28) {
      c.beginPath();
      c.moveTo(x, 1120);
      c.lineTo(x, 1230);
      c.stroke();
    }
    for (let y = 1130; y <= 1220; y += 22) {
      c.beginPath();
      c.moveTo(CX - 170, y);
      c.lineTo(CX + 170, y);
      c.stroke();
    }
    c.restore();

    // Open classified dossiers with cast table shadows & TOP SECRET stamps
    const drawDossier = (dx: number, dy: number, rot: number) => {
      c.save();
      c.translate(dx, dy);
      c.rotate(rot);
      c.fillStyle = 'rgba(0,0,0,0.42)';
      c.fillRect(-62, -26, 130, 62);
      // Manila folder halves
      rrect(c, -64, -32, 62, 58, 3, '#c8a66e', 2.5);
      rrect(c, 0, -32, 64, 58, 3, '#d7b77e', 2.5);
      // White briefing page inside right half
      rrect(c, 6, -26, 50, 46, 2, '#f2ede0', 1.8);
      c.fillStyle = '#c42b23';
      c.fillRect(12, -21, 36, 6);
      c.fillStyle = 'rgba(30,36,48,0.5)';
      c.fillRect(12, -10, 38, 3.5);
      c.fillRect(12, -2, 32, 3.5);
      c.fillRect(12, 6, 36, 3.5);
      c.restore();
    };
    drawDossier(350, 1170, -0.18);
    drawDossier(725, 1168, 0.2);
    drawDossier(540, 1218, -0.04);

    // Coffee cups with saucers, dark coffee, specular glints & rising steam wisps
    const drawCoffeeCup = (cx: number, cy: number, phase: number) => {
      c.save();
      c.translate(cx, cy);
      // Cast shadow on wood
      c.fillStyle = 'rgba(0,0,0,0.45)';
      c.beginPath();
      c.ellipse(5, 8, 22, 9, 0, 0, Math.PI * 2);
      c.fill();
      // Saucer
      c.beginPath();
      c.ellipse(0, 5, 20, 8, 0, 0, Math.PI * 2);
      fs(c, '#d7dde6', 2);
      // Cup body & handle
      c.strokeStyle = '#e8edf4';
      c.lineWidth = 3.5;
      c.beginPath();
      c.arc(12, -4, 6, -Math.PI / 2, Math.PI / 2);
      c.stroke();
      rrect(c, -12, -13, 24, 17, 5, '#e8edf4', 2);
      // Dark coffee inside
      c.beginPath();
      c.ellipse(0, -12, 10, 4, 0, 0, Math.PI * 2);
      c.fillStyle = '#2b190f';
      c.fill();
      // Rising steam wisp
      c.strokeStyle = 'rgba(255,255,255,0.28)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-2, -18);
      c.quadraticCurveTo(Math.sin(t * 2.5 + phase) * 8, -32, Math.cos(t * 2 + phase) * 6, -46);
      c.stroke();
      c.restore();
    };
    drawCoffeeCup(265, 1196, 0.3);
    drawCoffeeCup(640, 1138, 1.7);
    drawCoffeeCup(805, 1202, 3.1);

    // Foreground left & right faction-b officials framing the huddle
    officer(s, b, 155, 1185, 1.18, 0.35, false, { lean: 0.14, rimColor: '#ffd996' });
    officer(s, b, 925, 1185, 1.18, 0.38, true, { lean: 0.14, rimColor: '#ffd996' });
  },
  RED_PHONE_HOTLINE(s) {
    const { c, t, u, b } = s;
    warBase(s);

    const ringing = u < 0.7;
    const pickup = ease(clamp01((u - 0.7) / 0.22));
    const ringPulse = ringing ? 0.5 + 0.5 * Math.sin(t * 14) : 0.2;

    // Dramatic red rim light wash synced with phone ring waves
    glowAt(c, CX, 1090, 440, '#ff2626', 0.16 + ringPulse * 0.28);

    // Commander (faction b ONLY — no enemy flag) standing on left side leaning in
    officer(s, b, 195, 1135, 1.25, 0.2, false, {
      lean: 0.08 + pickup * 0.05,
      rimColor: ringing ? '#ff5c5c' : '#ffd2a0',
      hideArm: true,
    });

    // Executive desk surface with cast shadow & wood bevel highlight
    c.fillStyle = 'rgba(0,0,0,0.58)';
    c.fillRect(100, 1175, 880, 165);
    const deskG = c.createLinearGradient(0, 1140, 0, 1320);
    deskG.addColorStop(0, '#5a3d28');
    deskG.addColorStop(0.25, '#3f291b');
    deskG.addColorStop(1, '#21150e');
    rrect(c, 110, 1148, 860, 175, 12, '#3f291b', 5);
    c.save();
    c.beginPath();
    c.roundRect(110, 1148, 860, 175, 12);
    c.clip();
    c.fillStyle = deskG;
    c.fillRect(110, 1148, 860, 175);
    // Leather desk blotter pad
    rrect(c, 270, 1168, 540, 120, 8, '#171c22', 2.5);
    // Pulsing red rim reflection across desk top
    c.fillStyle = withAlpha('#ff3b3b', 0.12 + ringPulse * 0.18);
    c.fillRect(110, 1148, 860, 14);
    c.restore();

    const sh = ringing ? Math.sin(t * 46) * (3 + ringPulse * 3.5) : 0;
    const baseX = CX;
    const baseY = 1138;

    // Cast shadow under phone base & coiled cord
    c.fillStyle = 'rgba(0,0,0,0.58)';
    c.beginPath();
    c.ellipse(baseX + 8, baseY + 54, 152, 24, 0, 0, Math.PI * 2);
    c.fill();

    // Handset position (vibrating on cradle before 0.7, lifted up cleanly after 0.7)
    const handLiftY = -pickup * 105;
    const handLiftX = -pickup * 58;
    const handRot = -pickup * 0.24 + (ringing ? Math.sin(t * 46) * 0.03 : 0);
    const cordStartX = baseX - 118 + handLiftX;
    const cordStartY = baseY - 22 + handLiftY;
    const cordEndX = baseX - 126;
    const cordEndY = baseY + 34;

    // Coiled phone cord with cast shadow and glossy red loops
    c.save();
    const coils = 9;
    const drawCord = (ox: number, oy: number, col: string, lw: number) => {
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.lineCap = 'round';
      c.beginPath();
      for (let i = 0; i <= coils * 12; i++) {
        const f = i / (coils * 12);
        const sag = Math.sin(f * Math.PI) * (58 - pickup * 22);
        const cx = cordStartX + (cordEndX - cordStartX) * f - Math.sin(f * Math.PI) * 52;
        const cy = cordStartY + (cordEndY - cordStartY) * f + sag;
        const spiralX = Math.cos(f * coils * Math.PI * 2) * 9;
        const spiralY = Math.sin(f * coils * Math.PI * 2) * 9;
        if (i === 0) c.moveTo(cx + spiralX + ox, cy + spiralY + oy);
        else c.lineTo(cx + spiralX + ox, cy + spiralY + oy);
      }
      c.stroke();
    };
    drawCord(6, 12, 'rgba(0,0,0,0.45)', 7);
    drawCord(0, 0, INK, 8.5);
    drawCord(0, 0, '#b52626', 5);
    drawCord(-1, -1.5, '#ff7878', 1.8);
    c.restore();

    // Sculpted hotline telephone base (Era-switched: WWI Brass Telegraph vs WWII Rotary Phone vs Modern Hotline)
    if (s.era === 'WWI') {
      c.save();
      c.translate(baseX + sh * 0.25, baseY);
      // Mahogany WWI field telegraph box + brass crank magneto handle
      rrect(c, -158, -14, 316, 68, 8, '#5a321a', 4.5);
      rrect(c, -142, -4, 284, 48, 5, '#3b2010', 2.8);
      // Brass crank handle on right side
      c.strokeStyle = '#d4a64a';
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(158, 18);
      c.lineTo(192, 18);
      c.lineTo(192, 18 + Math.sin(t * 9) * 20);
      c.stroke();
      // Paper ticker-tape register & scrolling strip
      c.beginPath();
      c.arc(-72, -32, 34, 0, Math.PI * 2);
      fs(c, '#c9973b', 3.5);
      rrect(c, -40, -44, 150, 14, 2, '#f1e5c8', 2.2);
      // Brass Morse tapping key with spark pulse when active
      c.save();
      const tapY = ringing ? Math.max(0, Math.sin(t * 22)) * 6 : 4;
      rrect(c, 32, -22 + tapY, 82, 10, 3, '#e5b94c', 2.8);
      c.beginPath();
      c.arc(108, -17 + tapY, 13, 0, Math.PI * 2);
      fs(c, '#1e293b', 2.6);
      if (ringing && tapY > 3) {
        glowAt(c, 42, -10, 32, '#fde047', 0.85);
      }
      c.restore();
      c.restore();
    } else if (s.era === 'WWII') {
      // 1940s Bakelite Rotary Desk Phone (rotary wheel + zero modern LEDs)
      c.save();
      c.translate(baseX + sh * 0.35, baseY);
      poly(c, [[-136, 48], [-112, -16], [112, -16], [136, 48]], '#1e1b22', 4.5);
      rrect(c, -86, -30, 20, 18, 4, '#334155', 3);
      rrect(c, 66, -30, 20, 18, 4, '#334155', 3);
      // Classic circular rotary finger dial wheel on tilted front
      c.beginPath();
      c.arc(0, 16, 42, 0, Math.PI * 2);
      fs(c, '#cbd5e1', 3.2);
      c.beginPath();
      c.arc(0, 16, 16, 0, Math.PI * 2);
      fs(c, '#1e1b22', 2);
      for (let d = 0; d < 10; d++) {
        const a = -0.35 + d * 0.5;
        c.fillStyle = '#0f172a';
        c.beginPath();
        c.arc(Math.cos(a) * 29, 16 + Math.sin(a) * 29, 4.6, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();

      // Heavy 1940s Bakelite cradle handset
      c.save();
      c.translate(baseX + sh + handLiftX, baseY - 30 + handLiftY);
      c.rotate(handRot);
      rrect(c, -158, -18, 316, 28, 14, '#242029', 4.5);
      rrect(c, -164, -6, 60, 30, 12, '#141118', 4);
      rrect(c, 104, -6, 60, 30, 12, '#141118', 4);
      c.restore();
    } else {
      c.save();
      c.translate(baseX + sh * 0.35, baseY);
      poly(c, [[-136, 48], [-116, -8], [116, -8], [136, 48]], '#a62020', 4.5);
      // Glossy red top rim highlight
      c.strokeStyle = withAlpha('#ff9a9a', 0.65 + ringPulse * 0.3);
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-110, -5);
      c.lineTo(110, -5);
      c.stroke();
      // Cradle prongs
      rrect(c, -88, -22, 22, 18, 4, '#242934', 3);
      rrect(c, 66, -22, 22, 18, 4, '#242934', 3);
      // Dark recessed front keypad/status panel
      rrect(c, -94, 8, 188, 32, 6, '#141922', 3);
      // Glowing indicator LEDs on phone base
      const leds: Array<{ x: number; col: string; on: boolean }> = [
        { x: -66, col: '#ff3030', on: ringing ? Math.sin(t * 14) > -0.2 : true },
        { x: -34, col: '#ff3030', on: ringing ? Math.sin(t * 14 + 1.2) > -0.2 : true },
        { x: -2, col: '#ffae2b', on: true },
        { x: 30, col: '#34e89e', on: !ringing },
      ];
      for (const led of leds) {
        if (led.on) glowAt(c, led.x, 24, 24, led.col, 0.72);
        c.beginPath();
        c.arc(led.x, 24, 6, 0, Math.PI * 2);
        fs(c, led.on ? led.col : '#2a2f38', 2);
      }
      // Silver "DIRECT" engraved plate
      rrect(c, 48, 16, 36, 16, 3, '#c8d0dc', 1.8);
      c.restore();

      // Sculpted red receiver handset
      c.save();
      c.translate(baseX + sh + handLiftX, baseY - 26 + handLiftY);
      c.rotate(handRot);
      // Handset bar + ear/mouth cups
      rrect(c, -158, -18, 316, 30, 15, '#c92a2a', 4.5);
      rrect(c, -162, -6, 62, 28, 12, '#9e1d1d', 4);
      rrect(c, 100, -6, 62, 28, 12, '#9e1d1d', 4);
      // Pulsing crimson specular rim along handset top
      c.strokeStyle = withAlpha('#ffb4b4', 0.65 + ringPulse * 0.35);
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(-136, -13);
      c.lineTo(136, -13);
      c.stroke();
      c.restore();
    }

    // Expanding red ring waves while ringing
    if (ringing) {
      for (let i = 0; i < 4; i++) {
        const k = (t * 1.35 + i / 4) % 1;
        c.strokeStyle = withAlpha('#ff4242', 0.85 * (1 - k));
        c.lineWidth = 4.5;
        c.beginPath();
        c.arc(baseX, baseY - 46, 54 + k * 230, -2.45, -0.68);
        c.stroke();
      }
    }

    // Commander's uniformed forearm & tense hand hovering over the receiver, picking up at u > 0.7
    const hoverBob = ringing ? Math.sin(t * 7) * 6 : 0;
    const hoverDrift = ringing ? Math.cos(t * 3.5) * 2.0 : 0;
    const handX = baseX - 10 + handLiftX * 0.95 + hoverDrift;
    const handY = ringing ? baseY - 96 + hoverBob : baseY - 34 + handLiftY;

    // Soft cast shadow of hovering hand onto the red phone
    c.fillStyle = `rgba(0,0,0,${0.25 + pickup * 0.25})`;
    c.beginPath();
    c.ellipse(handX + 8, baseY - 12, 48, 12, 0, 0, Math.PI * 2);
    c.fill();

    // Articulated forearm extending from left commander into frame
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const shoulderX = 250;
    const shoulderY = 1040;
    const elbowX = 365;
    const elbowY = handY + 26;

    // Sleeve outline + base
    c.strokeStyle = INK;
    c.lineWidth = 46;
    c.beginPath();
    c.moveTo(shoulderX, shoulderY);
    c.quadraticCurveTo(elbowX, elbowY, handX - 44, handY);
    c.stroke();
    c.strokeStyle = b.armor;
    c.lineWidth = 36;
    c.stroke();
    // Red pulsing rim light along underside/top of sleeve
    c.strokeStyle = withAlpha('#ff5c5c', 0.45 + ringPulse * 0.45);
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(shoulderX + 18, shoulderY + 14);
    c.quadraticCurveTo(elbowX, elbowY + 14, handX - 46, handY + 13);
    c.stroke();

    // Crisp shirt cuff & gold rank braid at wrist
    c.save();
    c.translate(handX - 42, handY);
    c.rotate(-0.12 - pickup * 0.12);
    rrect(c, -22, -17, 14, 34, 3, '#e5b84b', 2);
    rrect(c, -8, -15, 14, 30, 3, '#eef2f7', 2);
    // Detailed hand: hovering open/tense before 0.7, gripping handset after 0.7
    rrect(c, 6, -15, 34, 28, 10, '#dbb997', 3);
    const curl = pickup;
    for (let f = 0; f < 4; f++) {
      const fx = 34 + f * 6;
      const fy = -11 + f * 7;
      c.strokeStyle = INK;
      c.lineWidth = 9;
      c.beginPath();
      c.moveTo(34, fy);
      c.quadraticCurveTo(fx + 14, fy + (ringing ? 4 : 12), fx + 12 - curl * 8, fy + 16 + curl * 10);
      c.stroke();
      c.strokeStyle = '#dbb997';
      c.lineWidth = 5.5;
      c.stroke();
    }
    // Red glow bounce on fingertips
    glowAt(c, 42, 6, 42, '#ff4040', 0.25 + ringPulse * 0.35);
    c.restore();
    c.restore();
  },
  GENERAL_MAP_PIN_STRIKE(s) {
    const { c, t, u, b, r } = s;
    const d = ease(clamp01(u * 1.45));
    const impact = d > 0.92 ? clamp01((d - 0.92) / 0.08) : 0;

    c.save();
    warBase(s);

    // General behind the upper-right of the map table (arm drawn separately reaching over table)
    officer(s, b, 865, 970, 1.25, 0.2, true, {
      lean: 0.16,
      rimColor: '#ffd898',
      hideArm: true,
    });

    // Cast shadow beneath map table
    c.fillStyle = 'rgba(0,0,0,0.62)';
    c.beginPath();
    c.ellipse(CX, 1300, 495, 60, 0, 0, Math.PI * 2);
    c.fill();

    // Heavy wooden map table frame
    poly(c, [[110, 945], [970, 945], [1040, 1295], [40, 1295]], '#3a291c', 5.5);
    // Brass corner brackets on frame
    c.fillStyle = '#d4a644';
    for (const [bx, by] of [[116, 950], [948, 950], [50, 1274], [1014, 1274]]) {
      c.fillRect(bx, by, 18, 12);
    }

    // Detailed vector theater map clipped inside table surface
    c.save();
    c.beginPath();
    c.moveTo(136, 968);
    c.lineTo(944, 968);
    c.lineTo(1002, 1272);
    c.lineTo(78, 1272);
    c.closePath();
    c.clip();

    // Deep cartographic sea water
    const seaG = c.createLinearGradient(0, 968, 0, 1272);
    seaG.addColorStop(0, '#142c40');
    seaG.addColorStop(1, '#0e1f30');
    c.fillStyle = seaG;
    c.fillRect(70, 960, 940, 320);

    // Western Blue (b) landmass with irregular coastline
    c.beginPath();
    c.moveTo(70, 960);
    c.lineTo(475, 960);
    c.lineTo(498, 1005);
    c.lineTo(462, 1048);
    c.lineTo(518, 1098);
    c.lineTo(486, 1145);
    c.lineTo(524, 1198);
    c.lineTo(470, 1242);
    c.lineTo(492, 1280);
    c.lineTo(70, 1280);
    c.closePath();
    c.fillStyle = '#243c3c';
    c.fill();
    c.fillStyle = withAlpha(b.primary, 0.28);
    c.fill();
    c.strokeStyle = '#7db0c8';
    c.lineWidth = 3;
    c.stroke();

    // Eastern Red (r) landmass / peninsula with irregular coastline
    c.beginPath();
    c.moveTo(1010, 960);
    c.lineTo(585, 960);
    c.lineTo(564, 1012);
    c.lineTo(604, 1054);
    c.lineTo(558, 1106);
    c.lineTo(596, 1152);
    c.lineTo(548, 1205);
    c.lineTo(615, 1248);
    c.lineTo(592, 1280);
    c.lineTo(1010, 1280);
    c.closePath();
    c.fillStyle = '#3c2a2c';
    c.fill();
    c.fillStyle = withAlpha(r.primary, 0.3);
    c.fill();
    c.strokeStyle = '#c88c8c';
    c.lineWidth = 3;
    c.stroke();

    // Coastal island in strait
    poly(c, [[522, 1030], [546, 1022], [552, 1048], [528, 1056]], '#2f4542', 2);

    // Vector mountain ridges (shaded chevrons on both theaters)
    const ridges: Array<[number, number, number]> = [
      [255, 1050, 34], [295, 1082, 40], [335, 1044, 30], [215, 1155, 38], [268, 1185, 32],
      [755, 1045, 36], [805, 1078, 42], [848, 1038, 30], [790, 1170, 38], [845, 1200, 34],
    ];
    for (const [mx, my, ms] of ridges) {
      poly(c, [[mx - ms, my + ms * 0.45], [mx, my - ms * 0.45], [mx, my + ms * 0.45]], 'rgba(220,235,245,0.22)', 1.5);
      poly(c, [[mx, my - ms * 0.45], [mx + ms, my + ms * 0.45], [mx, my + ms * 0.45]], 'rgba(8,14,22,0.38)', 1.5);
    }

    // Sector grid lines & alphanumeric tactical coordinates
    c.strokeStyle = 'rgba(200,230,255,0.16)';
    c.lineWidth = 1.5;
    for (let i = 1; i < 8; i++) {
      const f = i / 8;
      c.beginPath();
      c.moveTo(136 + f * 808, 968);
      c.lineTo(78 + f * 924, 1272);
      c.stroke();
    }
    for (let j = 1; j < 4; j++) {
      const yy = 968 + (j / 4) * 304;
      c.beginPath();
      c.moveTo(78, yy);
      c.lineTo(1002, yy);
      c.stroke();
    }
    c.fillStyle = 'rgba(220,240,255,0.38)';
    c.font = '600 18px "JetBrains Mono", monospace';
    c.fillText('SEC-A2', 160, 1002);
    c.fillText('SEC-C4', 655, 1002);
    c.fillText('SEC-D7', 845, 1248);

    // Blue (b) vs Red (r) contested frontlines
    c.lineWidth = 5;
    c.setLineDash([14, 9]);
    c.strokeStyle = withAlpha(b.highlight, 0.92);
    c.beginPath();
    c.moveTo(452, 978);
    c.quadraticCurveTo(492, 1095, 456, 1262);
    c.stroke();

    c.strokeStyle = withAlpha(r.highlight, 0.92);
    c.beginPath();
    c.moveTo(598, 978);
    c.quadraticCurveTo(564, 1105, 608, 1262);
    c.stroke();
    c.setLineDash([]);

    // Strategic strike vector arrow from Blue to Red target sector
    const tx = 682;
    const ty = 1126;
    c.strokeStyle = withAlpha('#ffd24a', 0.65);
    c.lineWidth = 3.5;
    c.setLineDash([10, 8]);
    c.lineDashOffset = -t * 36;
    c.beginPath();
    c.moveTo(410, 1110);
    c.quadraticCurveTo(540, 1055, tx, ty);
    c.stroke();
    c.setLineDash([]);

    // Spotlight glow on target sector intensifying upon pin strike
    glowAt(c, tx, ty, 190 + impact * 130, '#ff4242', 0.14 + impact * 0.42);
    glowAt(c, tx, ty, 110 + impact * 70, '#ffd480', 0.1 + impact * 0.28);

    // Expanding target rings once pin is driven in
    if (impact > 0.1) {
      for (let i = 0; i < 3; i++) {
        const k = (t * 0.85 + i / 3) % 1;
        c.strokeStyle = withAlpha('#ff3d3d', 0.9 * (1 - k) * impact);
        c.lineWidth = 4;
        c.beginPath();
        c.ellipse(tx, ty, 18 + k * 195, 9 + k * 78, 0, 0, Math.PI * 2);
        c.stroke();
      }
    }

    // Cast shadow of the reaching forearm & pin on the map surface
    const pinLift = (1 - d) * 190;
    c.fillStyle = `rgba(0,0,0,${0.18 + d * 0.34})`;
    c.beginPath();
    c.ellipse(tx + 12 + pinLift * 0.22, ty + 8 + pinLift * 0.12, 24 + (1 - d) * 18, 9 + (1 - d) * 6, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.28)';
    c.lineWidth = 44;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(1010, 1090);
    c.lineTo(tx + 55 + pinLift * 0.2, ty + 18 + pinLift * 0.14);
    c.stroke();
    c.restore();

    // Glowing red target pin driven into (tx, ty)
    const pinTipY = ty - pinLift;
    c.save();
    c.translate(tx, pinTipY);
    // Steel needle
    c.strokeStyle = '#dfe6f0';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -48);
    c.stroke();
    // Glowing crimson pin head
    glowAt(c, 0, -68, 64, '#ff3030', 0.45 + impact * 0.45);
    c.beginPath();
    c.arc(0, -68, 22, 0, Math.PI * 2);
    fs(c, '#e63232', 4);
    // Specular glint on pin dome
    c.fillStyle = 'rgba(255,220,220,0.8)';
    c.beginPath();
    c.arc(-7, -75, 6, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // General's uniformed forearm & gloved hand reaching over the table to drive the pin
    const handX = tx + 10;
    const handY = pinTipY - 78;
    const armRootX = 1030;
    const armRootY = 890 - pinLift * 0.25;
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    // Sleeve outer stroke & base fill
    c.strokeStyle = INK;
    c.lineWidth = 64;
    c.beginPath();
    c.moveTo(armRootX, armRootY);
    c.quadraticCurveTo(860, handY - 12, handX + 54, handY + 4);
    c.stroke();
    c.strokeStyle = b.armor;
    c.lineWidth = 52;
    c.stroke();
    // Crisp top spotlight rim light along general's sleeve
    c.strokeStyle = 'rgba(255,226,174,0.68)';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(armRootX - 10, armRootY - 22);
    c.quadraticCurveTo(860, handY - 35, handX + 52, handY - 19);
    c.stroke();
    // Gold general cuff braid & shirt cuff
    c.save();
    c.translate(handX + 46, handY + 2);
    c.rotate(-0.14);
    rrect(c, 8, -25, 16, 50, 3, '#e5b84b', 2.5);
    rrect(c, -5, -22, 14, 44, 3, '#eef2f7', 2);
    // Dark tactical/dress leather gloved hand pinching the pin head
    rrect(c, -48, -22, 46, 42, 14, '#1f2530', 3.5);
    // Gloved thumb & index finger gripping pin dome
    rrect(c, -62, -16, 26, 15, 7, '#2a3240', 3);
    rrect(c, -56, 2, 24, 15, 7, '#181d26', 3);
    // Rim highlight across gloved knuckles
    c.strokeStyle = 'rgba(255,220,180,0.55)';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(-42, -18);
    c.lineTo(-8, -18);
    c.stroke();
    c.restore();
    c.restore();

    c.restore();
  },
  MAP_PIN_STRIKE(s) {
    const comb = resolveAttackerDefender(s.b, s.r, s.attackerSide ?? 'B', s.coalitionA, s.coalitionB);
    drawTacticalBallisticMap2D(s.c, SCENE_W, SCENE_H, {
      u: s.u,
      t: s.t,
      attackerTheme: comb.attackerTheme,
      defenderTheme: comb.defenderTheme,
      attackerIso: comb.attackerCodes[0],
      defenderIso: comb.defenderCodes[0],
      narration: s.narration,
      outcomeVariant: s.outcomeVariant,
      stylePreset: s.stylePreset,
    });
  },
  SHELL_FACTORY_LINE(s) {
    const { c, t, b } = s;
    // Industrial munitions plant interior (faction `b` ONLY — zero enemy `r` flags!)
    const wallG = c.createLinearGradient(0, 0, 0, SCENE_H);
    wallG.addColorStop(0, '#161b24');
    wallG.addColorStop(0.55, '#222834');
    wallG.addColorStop(1, '#12161e');
    c.fillStyle = wallG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Overhead steel roof trusses & hanging warm industrial sodium lamps
    for (let x = 0; x < SCENE_W; x += 180) {
      c.strokeStyle = '#11161f';
      c.lineWidth = 8;
      c.beginPath();
      c.moveTo(x, 310);
      c.lineTo(x + 90, 420);
      c.lineTo(x + 180, 310);
      c.stroke();
    }
    for (const lx of [240, CX, 840]) {
      poly(c, [[lx - 34, 415], [lx + 34, 415], [lx + 48, 438], [lx - 48, 438]], '#323a48', 3);
      glowAt(c, lx, 465, 220, '#ffcb72', 0.24);
    }

    // Background steel factory columns & heavy gantry rail beam
    for (const px of [110, 970]) {
      rrect(c, px - 46, 360, 92, 920, 4, '#1b212c', 4);
      c.fillStyle = 'rgba(255,255,255,0.08)';
      c.fillRect(px - 36, 368, 12, 904);
    }
    rrect(c, 60, 490, 960, 46, 6, '#394252', 4.5);
    // Hazard stripes on overhead gantry rail
    for (let i = 0; i < 12; i++) {
      c.fillStyle = i % 2 === 0 ? '#e6b234' : '#1b2029';
      c.fillRect(100 + i * 74, 524, 74, 12);
    }

    // Steel roller conveyor track & shadowed base
    rrect(c, 0, 1178, SCENE_W, 52, 4, '#2d3442', 4);
    c.fillStyle = '#485266';
    c.fillRect(0, 1178, SCENE_W, 12);
    for (let rx = ((t * 140) % 44); rx < SCENE_W; rx += 44) {
      c.beginPath();
      c.arc(rx, 1198, 9, 0, Math.PI * 2);
      fs(c, '#6c778c', 2.5);
    }

    // Moving line of 155mm brass artillery shells with faction `b` band & rim speculars
    const shellXs: number[] = [];
    for (let i = 0; i < 6; i++) {
      const x = ((t * 130 + i * 196) % 1176) - 60;
      shellXs.push(x + 20);
      contactShadow(c, x + 20, 1178, 24, 6, 0.45);
      // Machined brass shell body with cel-shaded metallic sheen
      rrect(c, x, 1086, 40, 92, 8, '#c89b3c', 3.5);
      c.fillStyle = 'rgba(255,242,190,0.42)';
      c.fillRect(x + 6, 1090, 8, 84);
      c.fillStyle = 'rgba(0,0,0,0.24)';
      c.fillRect(x + 28, 1090, 10, 84);
      // Steel ogive nosecone & fuze tip
      poly(c, [[x, 1088], [x + 20, 1034], [x + 40, 1088]], '#cfd7e4', 3.5);
      poly(c, [[x + 15, 1046], [x + 20, 1030], [x + 25, 1046]], '#e6b234', 2);
      // Faction `b` identification ring
      c.fillStyle = b.primary;
      c.fillRect(x + 2, 1122, 36, 12);
    }

    // Articulated yellow robotic gantry welding arm lowering right onto the active brass shell!
    const nearestX = shellXs.reduce((best, sx) => (Math.abs(sx - CX) < Math.abs(best - CX) ? sx : best), CX);
    const trackX = CX + (nearestX - CX) * 0.55;
    const weldCycle = 0.5 + 0.5 * Math.sin(t * 5.2);
    const tipY = 1005 + weldCycle * 62; // lowers directly onto shell shoulder/ogive at y=1067
    const isWelding = weldCycle > 0.65;

    // Overhead carriage trolley
    rrect(c, trackX - 54, 482, 108, 66, 8, '#e3a72f', 4);
    // Hydraulic upper & lower articulated arm links
    const elbowX = trackX + 58;
    const elbowY = 760 + weldCycle * 22;
    c.lineCap = 'round';
    c.strokeStyle = INK;
    c.lineWidth = 24;
    c.beginPath();
    c.moveTo(trackX, 544);
    c.lineTo(elbowX, elbowY);
    c.lineTo(trackX, tipY - 26);
    c.stroke();
    c.strokeStyle = '#e6ad34';
    c.lineWidth = 14;
    c.stroke();
    // Elbow & wrist rotary servo joints
    for (const [jx, jy] of [[elbowX, elbowY], [trackX, tipY - 26]] as const) {
      c.beginPath();
      c.arc(jx, jy, 18, 0, Math.PI * 2);
      fs(c, '#2d3442', 3.5);
    }
    // Welding torch nozzle
    poly(c, [[trackX - 10, tipY - 24], [trackX + 10, tipY - 24], [trackX + 4, tipY], [trackX - 4, tipY]], '#8f9db2', 3);

    // Blinding welding arc & flying orange-gold slag sparks on contact!
    if (isWelding) {
      glowAt(c, trackX, tipY + 6, 200, '#ff9830', 0.48);
      glowAt(c, trackX, tipY + 6, 84, '#d8f4ff', 0.92);
      sparks(c, trackX, tipY + 6, t, 18, '#ffd468', 110);
    }

    // Single-nation faction `b` banner & mounted flag ONLY
    drawMountedFlag(c, b, 138, 1265, 64, t, { mount: 'pole', staffHeight: 275, side: 'blue' });
  },
  SPY_RECON_LOCK(s) {
    const { c, t, u, b, r } = s;
    // High-resolution overhead reconnaissance satellite tile mosaic
    c.fillStyle = '#13211b';
    c.fillRect(0, 0, SCENE_W, SCENE_H);
    for (let i = 0; i < 12; i++) {
      for (let j = 0; j < 15; j++) {
        const hash = (i * 7 + j * 13) % 7;
        c.fillStyle = hash === 0 ? '#274231' : hash === 3 ? '#1e3528' : '#182b21';
        c.fillRect(i * 90, 260 + j * 90, 88, 88);
      }
    }
    // Overhead asphalt highway & access road network
    c.strokeStyle = '#38414c';
    c.lineWidth = 26;
    c.beginPath();
    c.moveTo(0, 1060);
    c.lineTo(460, 995);
    c.lineTo(1080, 1085);
    c.moveTo(540, 995);
    c.lineTo(540, 860);
    c.stroke();

    // Target military compound with long directional sun shadows & fortified revetments
    c.fillStyle = 'rgba(0,0,0,0.45)';
    c.fillRect(436, 796, 248, 178);
    rrect(c, 418, 774, 248, 178, 6, '#585f6a', 4);
    c.strokeStyle = 'rgba(255,255,255,0.22)';
    c.lineWidth = 2;
    c.strokeRect(434, 790, 216, 146);
    // Parked armored missile launchers inside concrete bays
    for (let i = 0; i < 3; i++) {
      const vx = 446 + i * 66;
      c.fillStyle = 'rgba(0,0,0,0.42)';
      c.fillRect(vx + 6, 976, 46, 26);
      rrect(c, vx, 968, 46, 26, 4, shadeHex(r.armor, 0.1), 3);
    }

    // Scanning optical reconnaissance sweep line
    const scanY = 360 + ((t * 240) % 980);
    const scanG = c.createLinearGradient(0, scanY - 40, 0, scanY + 4);
    scanG.addColorStop(0, 'rgba(110,255,180,0)');
    scanG.addColorStop(1, 'rgba(110,255,180,0.28)');
    c.fillStyle = scanG;
    c.fillRect(0, scanY - 40, SCENE_W, 44);

    // Zooming target acquisition reticle tightly around enemy compound
    const locked = u > 0.68;
    const z = 165 - ease(clamp01(u * 1.45)) * 75;
    const col = locked ? '#ff3c3c' : '#ffd24a';
    brackets(c, CX, 875, z, col, 4.5);
    ring(c, CX, 875, z * 0.62, col, locked ? 0.72 : 0.4, 2.5);
    if (locked) glowAt(c, CX, 875, 110, '#ff3535', 0.28);
    c.strokeStyle = withAlpha(col, 0.45);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(CX, 320);
    c.lineTo(CX, 1340);
    c.moveTo(60, 875);
    c.lineTo(1020, 875);
    c.stroke();

    // Overhead Blue spy satellite emblem
    satellite(s, b, 170, 265, 0.48, 0.28);
  },
  FIELD_HOSPITAL_TENT(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.62);
    clouds(s, 360, 4, 0.16);
    mountains(s, 1165, shadeHex(LIGHTS[s.p.light].ground, -0.22), 210, 4.7);
    ground(s, 1165, 0.04);

    // Distant medevac chopper approaching
    heli(s, b, 830 - u * 120, 560 + Math.sin(t * 2.5) * 8, 0.56, true);

    // Grounded canvas field hospital tent with tension guy-ropes & cel-shaded folds
    contactShadow(c, CX, 1226, 395, 28, 0.48);
    // Guy ropes anchored to stakes
    c.strokeStyle = '#30363e';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(160, 880);
    c.lineTo(94, 1224);
    c.moveTo(920, 880);
    c.lineTo(986, 1224);
    c.stroke();

    // Main canvas tent body with shadow split
    poly(c, [[156, 1222], [156, 876], [CX, 668], [924, 876], [924, 1222]], '#e9e4d5', 5);
    poly(c, [[CX, 668], [924, 876], [924, 1222], [CX, 1222]], 'rgba(0,0,0,0.12)', 0);
    // Bright sunlit roof ridge rim
    c.strokeStyle = 'rgba(255,255,255,0.65)';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(160, 874);
    c.lineTo(CX, 672);
    c.stroke();

    // Bold medical red cross emblem on white placard
    rrect(c, CX - 86, 764, 172, 168, 10, '#f7f5ee', 3);
    c.fillStyle = '#d4362c';
    c.fillRect(CX - 22, 782, 44, 132);
    c.fillRect(CX - 66, 826, 132, 44);

    // Warm backlit interior tent opening & medical cots
    rrect(c, 376, 986, 328, 234, 4, '#241c15', 4);
    glowAt(c, CX, 1065, 220, '#ffcb74', 0.38);
    for (let i = 0; i < 2; i++) {
      rrect(c, 408 + i * 144, 1142, 118, 42, 6, '#d4dce6', 3);
      rrect(c, 416 + i * 144, 1134, 34, 14, 4, '#f0f4fa', 2);
    }

    // Grounded soldier & medic carrying a litter/stretcher with gripping arms into the lit medical tent
    const carryX = 270 + u * 115;
    soldier(s, b, carryX, 1262, 1.0, 0.5, 'none');
    civilian(s, carryX + 104, 1264, 1.0, 1.2, 'medic', false, 1);
    // Stretcher bed + rails gripped by both carriers
    rrect(c, carryX + 6, 1205, 98, 12, 4, '#6a7a8a', 3);
    rrect(c, carryX + 20, 1195, 68, 11, 4, '#d9d4c6', 2);
    c.strokeStyle = INK;
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(carryX + 6, 1184);
    c.lineTo(carryX + 12, 1210);
    c.moveTo(carryX + 100, 1184);
    c.lineTo(carryX + 94, 1210);
    c.stroke();
    c.fillStyle = '#dbb997';
    c.beginPath();
    c.arc(carryX + 12, 1210, 5.5, 0, Math.PI * 2);
    c.arc(carryX + 94, 1210, 5.5, 0, Math.PI * 2);
    c.fill();

    drawMountedFlag(c, b, 905, 1222, 60, t, { mount: 'pole', staffHeight: 330, side: 'blue' });
  },
  BURNING_WRECKAGE_DAWN(s) {
    const { c, t, b, r } = s;
    backdrop(s, 0.62);
    // Warm golden dawn sun bloom & crepuscular light rays
    glowAt(c, CX, 1140, 680, '#ffa960', 0.52);
    for (let i = 0; i < 4; i++) {
      const rx = 240 + i * 195;
      const ray = c.createLinearGradient(CX, 1140, rx, 260);
      ray.addColorStop(0, 'rgba(255,210,140,0.22)');
      ray.addColorStop(1, 'rgba(255,210,140,0)');
      c.fillStyle = ray;
      poly(c, [[CX - 40, 1140], [CX + 40, 1140], [rx + 120, 260], [rx - 90, 260]], 'rgba(0,0,0,0)', 0);
      c.fill();
    }
    mountains(s, 1115, '#2b2833', 220, 6.1);
    ground(s, 1115, 0);

    // Scorched disabled enemy armored wrecks positioned cleanly above y=1280 caption
    for (const [x, y, k, th, f] of [[265, 1185, 1.15, r, false], [795, 1205, 0.98, r, true]] as const) {
      c.save();
      c.translate(x, y);
      c.rotate(f ? 0.13 : -0.1);
      c.translate(-x, -y);
      tank(s, th, x, y, k, f, 0.34, false);
      c.restore();
      // Flickering hatch fire core
      glowAt(c, x, y - 62 * k, 88 + Math.sin(t * 14 + x) * 14, '#ff7b24', 0.72);
      glowAt(c, x, y - 68 * k, 40, '#ffe885', 0.85);
      // Rising layered smoke column
      for (let d = 0; d < 8; d++) {
        const rise = (t * 48 + d * 68) % 540;
        const frac = rise / 540;
        c.fillStyle = `rgba(40,40,46,${0.42 * (1 - frac)})`;
        c.beginPath();
        c.arc(x + Math.sin(t * 1.4 + d + x) * 24 + frac * 42, y - 70 * k - rise, 30 + frac * 62, 0, Math.PI * 2);
        c.fill();
      }
      sparks(c, x, y - 68 * k, t + x * 0.01, 8, '#ffbe55', 85);
    }
    // Weathered Blue flag standing tall against the dawn
    drawMountedFlag(c, b, CX, 1215, 72, t, { mount: 'pole', staffHeight: 300, wind: 0.75, side: 'blue' });
  },
  CEASEFIRE_TABLE_SIGNING(s) {
    const { c, t, u, b, r } = s;
    // Rich summit hall interior with mahogany paneling & gold vertical moldings
    const hallG = c.createLinearGradient(0, 260, 0, 1500);
    hallG.addColorStop(0, '#1c1510');
    hallG.addColorStop(0.55, '#120e0b');
    hallG.addColorStop(1, '#090706');
    c.fillStyle = hallG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Architectural wood wall panels & subtle gold trim lines
    for (let i = 0; i < 4; i++) {
      const px = 78 + i * 240;
      rrect(c, px, 330, 204, 650, 6, '#1f1712', 3);
      c.strokeStyle = 'rgba(218,176,94,0.22)';
      c.lineWidth = 2;
      c.strokeRect(px + 12, 346, 180, 618);
    }

    // Warm gilded lamp ambient wash across the hall
    glowAt(c, CX, 950, 580, '#ffd48a', 0.34);

    // Both national flags flanking behind the diplomats with grounded shadows
    c.fillStyle = 'rgba(0,0,0,0.48)';
    c.beginPath();
    c.ellipse(135, 1185, 58, 16, 0, 0, Math.PI * 2);
    c.ellipse(945, 1185, 58, 16, 0, 0, Math.PI * 2);
    c.fill();
    drawMountedFlag(c, b, 135, 1180, 74, t, { mount: 'pole', staffHeight: 440, side: 'blue' });
    drawMountedFlag(c, r, 945, 1180, 74, t, { mount: 'pole', staffHeight: 440, flip: true, side: 'red' });

    // Left (b) & Right (r) diplomats/officers leaning forward toward the central treaty
    const leftSign = ease(clamp01((u - 0.05) / 0.42));
    const rightSign = ease(clamp01((u - 0.45) / 0.42));

    officer(s, b, 275, 1095, 1.38, 0.3, false, {
      lean: 0.16,
      rimColor: '#ffe0a0',
      pose: 'diplomat',
      hideArm: true,
    });
    officer(s, r, 805, 1095, 1.38, 0.3, true, {
      lean: 0.16,
      rimColor: '#ffe0a0',
      pose: 'diplomat',
      hideArm: true,
    });

    // Cast shadow under mahogany treaty table
    c.fillStyle = 'rgba(0,0,0,0.62)';
    c.beginPath();
    c.ellipse(CX, 1285, 470, 52, 0, 0, Math.PI * 2);
    c.fill();

    // Heavy polished mahogany conference table
    const tblG = c.createLinearGradient(0, 1070, 0, 1275);
    tblG.addColorStop(0, '#6a462b');
    tblG.addColorStop(0.25, '#4c311d');
    tblG.addColorStop(1, '#26170d');
    poly(c, [[120, 1072], [960, 1072], [1024, 1272], [56, 1272]], '#4c311d', 5);
    c.save();
    c.beginPath();
    c.moveTo(120, 1072);
    c.lineTo(960, 1072);
    c.lineTo(1024, 1272);
    c.lineTo(56, 1272);
    c.closePath();
    c.clip();
    c.fillStyle = tblG;
    c.fillRect(50, 1070, 980, 205);
    // Warm golden spotlight reflection pool on polished wood
    glowAt(c, CX, 1145, 340, '#ffda92', 0.36);
    c.restore();

    // Ornate gilded diplomatic table lamp at center-back of table
    c.save();
    // Cast lamp base shadow
    c.fillStyle = 'rgba(0,0,0,0.45)';
    c.beginPath();
    c.ellipse(CX, 1082, 46, 12, 0, 0, Math.PI * 2);
    c.fill();
    // Brass pedestal & stem
    rrect(c, CX - 34, 1068, 68, 16, 6, '#c89b3c', 3);
    rrect(c, CX - 8, 996, 16, 74, 4, '#ddb24d', 3);
    // Gilded lamp shade & warm downward light cone
    const lampCone = c.createLinearGradient(0, 995, 0, 1220);
    lampCone.addColorStop(0, 'rgba(255,222,140,0.42)');
    lampCone.addColorStop(1, 'rgba(255,200,110,0)');
    c.fillStyle = lampCone;
    c.beginPath();
    c.moveTo(CX - 54, 996);
    c.lineTo(CX + 54, 996);
    c.lineTo(CX + 260, 1235);
    c.lineTo(CX - 260, 1235);
    c.closePath();
    c.fill();
    poly(c, [[CX - 40, 956], [CX + 40, 956], [CX + 62, 998], [CX - 62, 998]], '#d6a43e', 3.5);
    c.fillStyle = '#fff3c4';
    c.fillRect(CX - 54, 994, 108, 6);
    glowAt(c, CX, 996, 130, '#ffdf90', 0.45);
    c.restore();

    // Central treaty document with leather blotter, signature lines & red wax seal
    c.fillStyle = 'rgba(0,0,0,0.45)';
    c.fillRect(326, 1110, 434, 136);
    rrect(c, 320, 1102, 440, 140, 6, '#1c1816', 3);
    // Parchment treaty sheet
    poly(c, [[356, 1112], [724, 1112], [744, 1232], [336, 1232]], '#f4eedf', 3.5);
    c.fillStyle = '#24201c';
    c.font = '800 22px "Barlow Condensed", sans-serif';
    c.textAlign = 'center';
    c.fillText('CEASEFIRE ACCORD', CX, 1138);
    c.textAlign = 'left';
    c.fillStyle = 'rgba(40,36,32,0.45)';
    c.fillRect(382, 1148, 316, 4);
    c.fillRect(382, 1160, 294, 4);
    c.fillRect(382, 1172, 310, 4);
    // Signature baselines
    c.strokeStyle = 'rgba(30,30,35,0.55)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(372, 1212);
    c.lineTo(486, 1212);
    c.moveTo(594, 1212);
    c.lineTo(708, 1212);
    c.stroke();

    // Animated ink signature strokes appearing as each diplomat signs
    if (leftSign > 0.02) {
      c.strokeStyle = '#182b52';
      c.lineWidth = 3;
      c.beginPath();
      const steps = Math.max(2, Math.floor(leftSign * 18));
      for (let i = 0; i <= steps; i++) {
        const f = i / 18;
        const sx = 378 + f * 96;
        const sy = 1205 - Math.sin(f * 20) * 7 - Math.cos(f * 9) * 3;
        if (i === 0) c.moveTo(sx, sy);
        else c.lineTo(sx, sy);
      }
      c.stroke();
    }
    if (rightSign > 0.02) {
      c.strokeStyle = '#3c1822';
      c.lineWidth = 3;
      c.beginPath();
      const steps = Math.max(2, Math.floor(rightSign * 18));
      for (let i = 0; i <= steps; i++) {
        const f = i / 18;
        const sx = 600 + f * 96;
        const sy = 1205 - Math.cos(f * 18) * 7 - Math.sin(f * 11) * 3;
        if (i === 0) c.moveTo(sx, sy);
        else c.lineTo(sx, sy);
      }
      c.stroke();
    }

    // Visible crimson wax seal with ribbon tails in center bottom of treaty
    poly(c, [[CX - 14, 1206], [CX - 22, 1236], [CX - 6, 1228]], '#a61c22', 1.8);
    poly(c, [[CX + 14, 1206], [CX + 22, 1236], [CX + 6, 1228]], '#a61c22', 1.8);
    c.beginPath();
    c.arc(CX, 1204, 18, 0, Math.PI * 2);
    fs(c, '#b82026', 2.5);
    c.strokeStyle = '#f2c14e';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(CX, 1204, 11, 0, Math.PI * 2);
    c.stroke();

    // Articulated arms holding gold-nibbed fountain pens for both diplomats
    const drawSigningArm = (
      th: FactionTheme,
      shoulderX: number,
      shoulderY: number,
      nibX: number,
      nibY: number,
      isRight: boolean
    ) => {
      const dir = isRight ? -1 : 1;
      const wristX = nibX - dir * 32;
      const wristY = nibY - 20;
      const elbowX = (shoulderX + wristX) * 0.5 - dir * 24;
      const elbowY = (shoulderY + wristY) * 0.5 + 34;

      // Cast arm shadow onto table
      c.strokeStyle = 'rgba(0,0,0,0.34)';
      c.lineWidth = 30;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(shoulderX, shoulderY + 26);
      c.quadraticCurveTo(elbowX, elbowY + 24, wristX, wristY + 20);
      c.stroke();

      // Suit sleeve
      c.strokeStyle = INK;
      c.lineWidth = 42;
      c.beginPath();
      c.moveTo(shoulderX, shoulderY);
      c.quadraticCurveTo(elbowX, elbowY, wristX, wristY);
      c.stroke();
      c.strokeStyle = th.armor;
      c.lineWidth = 32;
      c.stroke();
      // Warm golden lamp rim light along sleeve top
      c.strokeStyle = 'rgba(255,228,168,0.62)';
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(shoulderX, shoulderY - 14);
      c.quadraticCurveTo(elbowX, elbowY - 14, wristX, wristY - 13);
      c.stroke();

      // Crisp white cuff + hand holding fountain pen
      rrect(c, wristX - 10, wristY - 13, 20, 26, 4, '#eef2f7', 2);
      c.beginPath();
      c.arc(wristX + dir * 18, wristY + 6, 15, 0, Math.PI * 2);
      fs(c, '#dbb997', 2.8);

      // Fountain pen barrel & gold nib touching treaty
      c.strokeStyle = INK;
      c.lineWidth = 9;
      c.beginPath();
      c.moveTo(nibX, nibY);
      c.lineTo(nibX - dir * 56, nibY - 46);
      c.stroke();
      c.strokeStyle = '#1b202b';
      c.lineWidth = 5;
      c.stroke();
      // Gold pen nib & band
      c.strokeStyle = '#f2c14e';
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(nibX, nibY);
      c.lineTo(nibX - dir * 13, nibY - 11);
      c.stroke();
    };

    // Left diplomat pen point tracks across left signature line
    const lNibX = 378 + leftSign * 96;
    const lNibY = leftSign > 0.02 && leftSign < 0.98 ? 1205 - Math.sin(leftSign * 20) * 6 : 1192;
    drawSigningArm(b, 312, 1020, lNibX, lNibY, false);

    // Right diplomat pen point tracks across right signature line
    const rNibX = 600 + rightSign * 96;
    const rNibY = rightSign > 0.02 && rightSign < 0.98 ? 1205 - Math.cos(rightSign * 18) * 6 : 1192;
    drawSigningArm(r, 768, 1020, rNibX, rNibY, true);
  },
  VICTORY_OR_STALEMATE_MAP(s) {
    const { c, t, u, b, r } = s;
    // Illuminated dark-military strategic theater table (#0D131A -> #26323F)
    const bg = c.createRadialGradient(CX, 860, 100, CX, 860, 820);
    bg.addColorStop(0, '#26323F');
    bg.addColorStop(1, '#0D131A');
    c.fillStyle = bg;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Subtle tactical lat/lon grid with slow drift across sea backdrop
    const gridShift = (t * 12) % 96;
    c.strokeStyle = 'rgba(44, 232, 245, 0.11)';
    c.lineWidth = 1.5;
    for (let i = 0; i <= 10; i++) {
      c.beginPath();
      c.moveTo(60 + ((i * 96 + gridShift) % 960), 360);
      c.lineTo(60 + ((i * 96 + gridShift) % 960), 1340);
      c.moveTo(60, 360 + i * 98);
      c.lineTo(1020, 360 + i * 98);
      c.stroke();
    }

    const split = 540 + Math.sin(u * 2.2) * 115;
    // Organic sculpted continental theater landmass with coastline
    const drawCoast = () => {
      c.beginPath();
      c.moveTo(130, 500);
      c.lineTo(310, 445);
      c.lineTo(540, 485);
      c.lineTo(790, 455);
      c.lineTo(955, 555);
      c.lineTo(920, 810);
      c.lineTo(960, 1090);
      c.lineTo(810, 1235);
      c.lineTo(520, 1210);
      c.lineTo(250, 1245);
      c.lineTo(145, 1045);
      c.lineTo(185, 760);
      c.closePath();
    };

    // Drop shadow under landmass
    c.save();
    c.translate(10, 14);
    drawCoast();
    c.fillStyle = 'rgba(0,0,0,0.45)';
    c.fill();
    c.restore();

    // Clipped Blue (#2CE8F5) vs Red (#E23E3E) territory control fills + contour lines
    c.save();
    drawCoast();
    c.clip();
    c.fillStyle = 'rgba(44, 232, 245, 0.34)';
    c.fillRect(0, 420, split, 860);
    c.fillStyle = 'rgba(226, 62, 62, 0.36)';
    c.fillRect(split, 420, SCENE_W - split, 860);
    // Topographic ridge elevation rings
    c.strokeStyle = 'rgba(205, 220, 236, 0.22)';
    c.lineWidth = 2;
    for (const [mx, my, rad] of [[320, 740, 120], [740, 780, 130], [540, 960, 150]] as const) {
      c.beginPath();
      c.ellipse(mx, my, rad, rad * 0.65, 0.25, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();

    // Crisp steel rim coastline outline
    drawCoast();
    c.strokeStyle = 'rgba(205, 220, 236, 0.65)';
    c.lineWidth = 4;
    c.stroke();

    // Animated shifting contested frontline with battle flash nodes
    c.strokeStyle = '#ffe078';
    c.setLineDash([20, 12]);
    c.lineDashOffset = -t * 44;
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(split, 475);
    for (let y = 515; y <= 1210; y += 58) {
      c.lineTo(split + Math.sin(y * 0.02 + t * 1.4) * 26, y);
    }
    c.stroke();
    c.setLineDash([]);

    for (let k = 0; k < 3; k++) {
      const fy = 620 + k * 210;
      const fx = split + Math.sin(fy * 0.02 + t * 1.4) * 26;
      glowAt(c, fx, fy, 42, '#ffae42', 0.45 + 0.25 * Math.sin(t * 7 + k));
      ring(c, fx, fy, 16 + ((t * 40 + k * 14) % 28), '#ffe078', 0.7, 2.5);
    }

    drawMountedFlag(c, b, split - 245, 965, 58, t, { mount: 'pole', staffHeight: 215, side: 'blue' });
    drawMountedFlag(c, r, split + 245, 965, 58, t, { mount: 'pole', staffHeight: 215, flip: true, side: 'red' });

    // Dramatic crimson STALEMATE stamp slamming down cleanly above Shorts caption zone
    if (u > 0.48) {
      const sp = ease(clamp01((u - 0.48) / 0.14));
      const scale = 1.45 - sp * 0.45;
      c.save();
      c.translate(CX, 1145);
      c.rotate(-0.09);
      c.scale(scale, scale);
      rrect(c, -245, -52, 490, 104, 8, 'rgba(20,10,14,0.82)', 0);
      c.strokeStyle = '#ff4852';
      c.lineWidth = 8;
      c.strokeRect(-240, -48, 480, 96);
      c.fillStyle = '#ff4852';
      c.font = '800 78px "Barlow Condensed", sans-serif';
      c.textAlign = 'center';
      c.fillText('STALEMATE', 0, 27);
      c.textAlign = 'left';
      c.restore();
    }
  },
  SANCTIONS_EMBARGO_STAMP(s) {
    const { c, t, u, b, r } = s;
    // Stamp timeline: descend 0.15..0.35 -> slam & press 0.35..0.50 -> lift cleanly UP & away by 0.65
    const downP = ease(clamp01((u - 0.15) / 0.2));
    const liftP = ease(clamp01((u - 0.5) / 0.15));
    const impactTime = u >= 0.35 ? clamp01((u - 0.35) / 0.16) : 0;

    c.save();

    // Rich dark executive desk backdrop with warm overhead spotlight
    const deskG = c.createRadialGradient(CX, 840, 80, CX, 900, 780);
    deskG.addColorStop(0, '#3a2b20');
    deskG.addColorStop(0.65, '#221812');
    deskG.addColorStop(1, '#120d0a');
    c.fillStyle = deskG;
    c.fillRect(-20, -20, SCENE_W + 40, SCENE_H + 40);

    // Subtle wood grain lines on desk
    c.strokeStyle = 'rgba(0,0,0,0.16)';
    c.lineWidth = 2;
    for (let y = 320; y < 1460; y += 34) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(SCENE_W, y + Math.sin(y) * 8);
      c.stroke();
    }

    // Cast shadow & stacked paper depth beneath the official directive
    c.fillStyle = 'rgba(0,0,0,0.55)';
    c.fillRect(198, 466, 704, 804);
    rrect(c, 188, 456, 696, 796, 5, '#dfd8c6', 3.5);
    // Main cream archival directive sheet (cleanly above y=1280 caption)
    rrect(c, 178, 444, 704, 796, 5, '#f5efe2', 4.5);
    // Subtle aged parchment border line
    c.strokeStyle = 'rgba(90,78,60,0.38)';
    c.lineWidth = 2.5;
    c.strokeRect(200, 466, 660, 752);

    // National seal flags in header corners
    const blueSeal = new Path2D();
    blueSeal.rect(224, 492, 136, 82);
    fillPathWithFlag(c, b, blueSeal, 224, 492, 136, 82, 'blue');
    c.strokeStyle = '#303846';
    c.lineWidth = 3;
    c.stroke(blueSeal);

    const redSeal = new Path2D();
    redSeal.rect(700, 492, 136, 82);
    fillPathWithFlag(c, r, redSeal, 700, 492, 136, 82, 'red');
    c.strokeStyle = '#303846';
    c.lineWidth = 3;
    c.stroke(redSeal);

    // Directive header & structured decree lines
    c.fillStyle = '#1d222b';
    c.font = '800 36px "Barlow Condensed", sans-serif';
    c.textAlign = 'center';
    c.fillText('EXECUTIVE SANCTIONS DIRECTIVE', CX, 534);
    c.font = '600 20px "JetBrains Mono", monospace';
    c.fillStyle = '#5a606c';
    c.fillText('ORDER NO. 409-B // IMMEDIATE ENFORCEMENT', CX, 566);
    c.textAlign = 'left';

    c.fillStyle = '#252a34';
    c.fillRect(224, 594, 612, 4);
    c.fillStyle = 'rgba(45,50,62,0.52)';
    const lineWidths = [590, 540, 604, 480, 575, 520, 598, 430, 560, 490];
    lineWidths.forEach((lw, idx) => {
      c.fillRect(224, 622 + idx * 34, lw, 9);
    });

    // Embossed gold notary seal & official cursive signature at bottom of directive
    c.beginPath();
    c.arc(286, 1142, 40, 0, Math.PI * 2);
    fs(c, '#d8a93e', 3);
    c.strokeStyle = '#9c731c';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(286, 1142, 30, 0, Math.PI * 2);
    c.stroke();

    c.strokeStyle = '#3b4250';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(470, 1168);
    c.lineTo(818, 1168);
    c.stroke();
    c.strokeStyle = '#182b52';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(492, 1154);
    c.bezierCurveTo(530, 1110, 558, 1172, 608, 1134);
    c.bezierCurveTo(648, 1106, 682, 1170, 742, 1138);
    c.bezierCurveTo(765, 1126, 785, 1148, 804, 1142);
    c.stroke();

    // Crisp distressed red "EMBARGO" ink stamp permanently visible from impact (u >= 0.36) onward
    const stampY = 890;
    if (u >= 0.36) {
      c.save();
      c.translate(CX, stampY);
      c.rotate(-0.12);
      // Slight ink bleed halo
      c.fillStyle = 'rgba(186,28,24,0.08)';
      c.fillRect(-268, -94, 536, 188);
      // Double distressed border
      c.strokeStyle = '#b91c18';
      c.lineWidth = 11;
      c.strokeRect(-258, -86, 516, 172);
      c.lineWidth = 3.5;
      c.strokeRect(-242, -70, 484, 140);
      // Bold EMBARGO lettering
      c.fillStyle = '#b91c18';
      c.font = '800 108px "Barlow Condensed", sans-serif';
      c.textAlign = 'center';
      c.fillText('EMBARGO', 0, 22);
      c.font = '700 24px "JetBrains Mono", monospace';
      c.fillText('ASSETS FROZEN · TRADE HALTED', 0, 56);
      c.textAlign = 'left';
      // Realistic paper-grain distress speckles over the ink
      c.fillStyle = 'rgba(245,239,226,0.58)';
      for (let i = 0; i < 42; i++) {
        const dx = ((i * 97) % 490) - 245;
        const dy = ((i * 53) % 156) - 78;
        c.fillRect(dx, dy, 4 + (i % 5), 2.5 + (i % 3));
      }
      c.restore();

      // Impact dust & red ink shockwave bursting radially right after slam (u = 0.36..0.58)
      if (u < 0.62) {
        const waveK = clamp01((u - 0.36) / 0.26);
        ring(c, CX, stampY, 85 + waveK * 320, '#c0261f', 0.68 * (1 - waveK), 5);
        ring(c, CX, stampY, 60 + waveK * 230, '#e8d8be', 0.55 * (1 - waveK), 4);
        // Radial ink/dust particles
        for (let i = 0; i < 14; i++) {
          const ang = (i / 14) * Math.PI * 2 + 0.2;
          const dist = 135 + waveK * (120 + (i % 3) * 55);
          c.fillStyle = i % 2 === 0 ? withAlpha('#b91c18', 0.72 * (1 - waveK)) : withAlpha('#d8cbb2', 0.65 * (1 - waveK));
          c.beginPath();
          c.arc(CX + Math.cos(ang) * dist, stampY + Math.sin(ang) * dist * 0.65, 5 * (1 - waveK * 0.5), 0, Math.PI * 2);
          c.fill();
        }
      }
    }

    // Heavy wooden/steel rubber stamp: slams down at 0.35..0.50, then lifts cleanly UP and away by 0.65
    if (liftP < 0.999) {
      const hoverHeight = (1 - downP) * 520 + liftP * 760;
      const sx = CX + liftP * 140;
      const sy = stampY - hoverHeight;
      const stampAlpha = 1 - clamp01((liftP - 0.65) / 0.35);

      c.save();
      c.globalAlpha = stampAlpha;
      // Dynamic cast shadow on paper tightening as stamp nears contact
      const shadowScale = 1 + hoverHeight * 0.0008;
      c.fillStyle = `rgba(0,0,0,${Math.max(0.08, 0.42 - hoverHeight * 0.0005)})`;
      c.beginPath();
      c.ellipse(CX + 26 + hoverHeight * 0.14, stampY + 24 + hoverHeight * 0.08, 175 * shadowScale, 48 * shadowScale, -0.12, 0, Math.PI * 2);
      c.fill();

      // Stamp body & turned hardwood handle
      c.translate(sx, sy);
      c.rotate(-0.12 + liftP * 0.1);
      // Rubber base pad with crimson ink edge
      rrect(c, -172, -32, 344, 52, 8, '#1e222b', 4.5);
      c.fillStyle = '#a81c18';
      c.fillRect(-164, 12, 328, 9);
      // Brushed brass mounting plate
      rrect(c, -158, -56, 316, 26, 5, '#c99b3a', 3.5);
      // Sculpted turned mahogany handle
      const hG = c.createLinearGradient(-56, -260, 56, -56);
      hG.addColorStop(0, '#7a4b2d');
      hG.addColorStop(0.55, '#4f2e1a');
      hG.addColorStop(1, '#2b170c');
      c.beginPath();
      c.moveTo(-42, -56);
      c.quadraticCurveTo(-24, -135, -56, -198);
      c.quadraticCurveTo(-64, -258, 0, -266);
      c.quadraticCurveTo(64, -258, 56, -198);
      c.quadraticCurveTo(24, -135, 42, -56);
      c.closePath();
      c.fillStyle = hG;
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 5;
      c.stroke();
      // Crisp rim light along left side of wooden handle
      c.strokeStyle = 'rgba(255,222,175,0.58)';
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(-44, -214);
      c.quadraticCurveTo(-48, -248, -8, -256);
      c.stroke();
      c.restore();
    }

    void impactTime;
    c.restore();
  },
  NUCLEAR_FACILITY_CORE(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.64);
    clouds(s, 360, 4, 0.14);
    mountains(s, 1260, '#3a4654', 190, 6.4);
    ground(s, 1260, 0.02);

    // Twin hyperbolic concrete cooling towers (proper curved pinched-waist silhouette + rising steam plumes)
    for (const tx of [185, 895]) {
      // Rising dense cooling-tower steam plumes
      for (let i = 0; i < 8; i++) {
        const k = (t * 0.34 + i / 8) % 1;
        const drift = Math.sin(t * 0.8 + i * 1.3) * 24 + k * 44;
        c.fillStyle = `rgba(235,244,252,${0.48 * (1 - k)})`;
        c.beginPath();
        c.arc(tx + drift, 765 - k * 310, 42 + k * 66, 0, Math.PI * 2);
        c.fill();
      }
      // Hyperbolic cooling tower concrete shell with cel-shading
      const tGrad = c.createLinearGradient(tx - 130, 0, tx + 130, 0);
      tGrad.addColorStop(0, '#dde4ee');
      tGrad.addColorStop(0.55, '#b6c0cf');
      tGrad.addColorStop(1, '#798598');
      c.beginPath();
      c.moveTo(tx - 135, 1280);
      c.quadraticCurveTo(tx - 72, 1010, tx - 86, 775);
      c.lineTo(tx + 86, 775);
      c.quadraticCurveTo(tx + 72, 1010, tx + 135, 1280);
      c.closePath();
      c.fillStyle = tGrad;
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 4.5;
      c.stroke();
      // Cooling tower lip rim highlight & structural concrete bands
      c.strokeStyle = 'rgba(255,255,255,0.45)';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(tx - 84, 778);
      c.lineTo(tx + 84, 778);
      c.stroke();
      // Diagonal concrete base intake struts
      c.strokeStyle = '#38404d';
      c.lineWidth = 4;
      for (let sx = -110; sx <= 110; sx += 28) {
        c.beginPath();
        c.moveTo(tx + sx, 1254);
        c.lineTo(tx + sx + 14, 1280);
        c.stroke();
      }
    }

    // Overhead containment reactor hall gantry crane spanning across the top (replaces floating triangle!)
    rrect(c, 195, 585, 690, 34, 5, '#d8a62e', 4);
    for (let i = 0; i < 9; i++) {
      c.fillStyle = i % 2 === 0 ? '#1b2029' : '#d8a62e';
      c.fillRect(210 + i * 74, 608, 74, 10);
    }
    // Crane vertical support stanchions
    rrect(c, 224, 618, 28, 360, 3, '#4c5666', 3.5);
    rrect(c, 828, 618, 28, 360, 3, '#4c5666', 3.5);
    // Center hoist carriage lowering control-rod grapple block
    rrect(c, CX - 42, 576, 84, 54, 6, '#36404f', 3.5);
    const hoistY = 820 + Math.sin(t * 1.4) * 18;
    c.strokeStyle = '#c8d2e2';
    c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(CX - 16, 630);
    c.lineTo(CX - 16, hoistY);
    c.moveTo(CX + 16, 630);
    c.lineTo(CX + 16, hoistY);
    c.stroke();
    // Weighted pulley block & fuel-rod grapple claw attached cleanly at cable ends
    rrect(c, CX - 30, hoistY - 4, 60, 28, 5, '#d8a62e', 3.5);
    rrect(c, CX - 18, hoistY + 24, 36, 36, 4, '#36404f', 3);
    c.strokeStyle = '#9aa6b8';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(CX - 14, hoistY + 60);
    c.lineTo(CX - 22, hoistY + 76);
    c.moveTo(CX + 14, hoistY + 60);
    c.lineTo(CX + 22, hoistY + 76);
    c.stroke();

    // Massive reinforced concrete reactor containment dome with structural ribs
    contactShadow(c, CX, 1296, 305, 28, 0.48);
    const domeG = c.createRadialGradient(CX - 70, 960, 40, CX, 1140, 320);
    domeG.addColorStop(0, '#cfd8e6');
    domeG.addColorStop(0.65, '#9ea9ba');
    domeG.addColorStop(1, '#616d80');
    c.beginPath();
    c.arc(CX, 1285, 290, Math.PI, 0);
    c.closePath();
    c.fillStyle = domeG;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 5;
    c.stroke();

    // Crisp authentic circular radiation trefoil insignia mounted on containment wall
    const trY = 1046;
    c.beginPath();
    c.arc(CX, trY, 44, 0, Math.PI * 2);
    fs(c, '#f4c830', 4);
    c.fillStyle = '#12161d';
    for (let k = 0; k < 3; k++) {
      const a0 = -Math.PI / 2 + k * ((Math.PI * 2) / 3) - 0.52;
      c.beginPath();
      c.moveTo(CX, trY);
      c.arc(CX, trY, 34, a0, a0 + 1.04);
      c.closePath();
      c.fill();
    }
    c.beginPath();
    c.arc(CX, trY, 12, 0, Math.PI * 2);
    c.fillStyle = '#f4c830';
    c.fill();
    c.beginPath();
    c.arc(CX, trY, 7, 0, Math.PI * 2);
    c.fillStyle = '#12161d';
    c.fill();

    // Glowing Cherenkov radiation reactor core cutaway pool & animated control rods
    c.beginPath();
    c.arc(CX, 1205, 112, 0, Math.PI * 2);
    fs(c, '#0a1c2e', 5);
    const cherenkovPulse = Math.sin(t * 4.2) * 14;
    glowAt(c, CX, 1205, 195 + cherenkovPulse, '#29e8ff', 0.62);
    glowAt(c, CX, 1205, 115 + cherenkovPulse * 0.5, '#72ffb8', 0.78);

    c.save();
    c.beginPath();
    c.arc(CX, 1205, 106, 0, Math.PI * 2);
    c.clip();
    const rodDrop = ease(clamp01(u * 1.25)) * 74;
    for (let i = -2; i <= 2; i++) {
      const rx = CX + i * 32;
      rrect(c, rx - 7, 1105 + rodDrop, 14, 155, 4, '#d8e4f2', 2.5);
      // Glowing blue-white fuel rod rim
      c.fillStyle = '#8ef6ff';
      c.fillRect(rx - 3, 1145 + rodDrop, 6, 108);
    }
    c.restore();

    drawMountedFlag(c, b, 315, 1285, 62, t, { mount: 'pole', staffHeight: 245, side: 'blue' });
  },
  CAPITAL_FLAG_RALLY(s) {
    const { c, t, b } = s;
    backdrop(s, 0.66);
    clouds(s, 360, 4, 0.14);
    // Warm civic uplighting behind capital dome
    glowAt(c, CX, 860, 460, '#ffd890', 0.32);
    ground(s, 1210, 0.04);

    // Domestic `b` ceremonial fireworks ONLY (zero enemy `r` fireworks!)
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.72 + i * 0.25) % 1;
      const fx = 195 + i * 230;
      const fy = 365 + (i % 2) * 65;
      const col = i % 2 === 0 ? b.highlight : '#ffd65a';
      glowAt(c, fx, fy, 95 * (1 - k), col, 0.35 * (1 - k));
      for (let a = 0; a < 14; a++) {
        const ang = (a / 14) * Math.PI * 2;
        const px = fx + Math.cos(ang) * k * 135;
        const py = fy + Math.sin(ang) * k * 135 + k * k * 52;
        c.fillStyle = withAlpha(col, 1 - k);
        c.beginPath();
        c.arc(px, py, 3.8 * (1 - k * 0.4), 0, Math.PI * 2);
        c.fill();
      }
    }

    // Neoclassical National Capitol Palace with ribbed dome, colonnade & fluttering domestic banners
    contactShadow(c, CX, 1222, 310, 22, 0.46);
    c.beginPath();
    c.arc(CX, 855, 158, Math.PI, 0);
    fs(c, '#cac2b0', 5);
    // Dome architectural ribs & golden spire
    c.strokeStyle = 'rgba(0,0,0,0.22)';
    c.lineWidth = 3;
    for (const rx of [-90, -45, 0, 45, 90]) {
      c.beginPath();
      c.moveTo(CX + rx, 855);
      c.quadraticCurveTo(CX + rx * 0.5, 760, CX, 700);
      c.stroke();
    }
    rrect(c, 265, 852, 550, 366, 5, '#ddd5c4', 5);
    // Classical fluted columns & fluttering vertical domestic `b` banners between columns
    for (let i = 0; i < 6; i++) {
      const colX = 294 + i * 88;
      rrect(c, colX, 898, 36, 318, 3, '#f0eadb', 3);
      if (i < 5) {
        const bx = colX + 46;
        const sway = Math.sin(t * 4.5 + i) * 6;
        poly(
          c,
          [[bx, 908], [bx + 32, 908], [bx + 32 + sway, 1085], [bx + 16 + sway, 1062], [bx + sway, 1085]],
          b.primary,
          2.5,
        );
      }
    }
    // Grand ceremonial stairs
    for (let st = 0; st < 3; st++) {
      rrect(c, 240 - st * 14, 1188 + st * 12, 600 + st * 28, 14, 2, '#cfc7b6', 2);
    }

    // Domestic national flags crowning the capitol & flanking the plaza
    drawMountedFlag(c, b, CX, 705, 224, t, { mount: 'pole', staffHeight: 345, side: 'blue' });
    for (const x of [165, 915]) {
      drawMountedFlag(c, b, x, 1235, 62, t, { mount: 'pole', staffHeight: 335, flip: x > 500, side: 'blue' });
    }

    // Animated cheering & waving crowd silhouettes with raised arms and mini domestic flags
    for (let i = 0; i < 16; i++) {
      const cx = 62 + i * 64;
      const bounce = Math.abs(Math.sin(t * 5.2 + i * 1.15)) * 10;
      const cy = 1232 + (i % 2) * 28 - bounce;
      if (i === 7) {
        soldier(s, b, cx, cy, 0.96, i, 'flag');
      } else {
        civilian(s, cx, cy, 0.9, i, i % 2 === 0 ? 'coat' : 'suit', false, i);
        // Cheering raised arm & small waving domestic pennant
        const wave = Math.sin(t * 8 + i * 1.4) * 14;
        c.strokeStyle = INK;
        c.lineWidth = 8;
        c.beginPath();
        c.moveTo(cx + 14, cy - 66);
        c.lineTo(cx + 26 + wave * 0.4, cy - 114);
        c.stroke();
        if (i % 3 === 0) {
          c.strokeStyle = '#dbe2ec';
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(cx + 26 + wave * 0.4, cy - 114);
          c.lineTo(cx + 28 + wave * 0.6, cy - 156);
          c.stroke();
          poly(
            c,
            [
              [cx + 28 + wave * 0.6, cy - 156],
              [cx + 62 + wave, cy - 146],
              [cx + 28 + wave * 0.6, cy - 134],
            ],
            b.primary,
            2,
          );
        }
      }
    }
  },
  EXOATMOSPHERE_INTERCEPT(s) {
    const { c, t, u, b, r } = s;
    const impU = 0.64;
    const post = clamp01((u - impU) / (1 - impU));
    const blastAge = (u - impU) * s.duration;
    const impactShakeX = dampedImpactOffset(blastAge, 11, 'x');
    const impactShakeY = dampedImpactOffset(blastAge, 7.5, 'y');

    c.save();
    c.translate(impactShakeX, impactShakeY);
    // Layer (a) 0.2x Orbital starfield & luminous curved Earth limb
    const bg = c.createLinearGradient(0, 0, 0, SCENE_H);
    bg.addColorStop(0, '#02040a');
    bg.addColorStop(0.65, '#071226');
    bg.addColorStop(1, '#0e284d');
    c.fillStyle = bg;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    for (let i = 0; i < 72; i++) {
      const sx = (i * 197 + 43 + t * 5) % SCENE_W;
      const sy = (i * 131 + 29) % 1260;
      const sa = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.4 + i));
      c.fillStyle = `rgba(235,245,255,${sa})`;
      c.fillRect(sx, sy, 2.5, 2.5);
    }

    // Layer (b) 0.6x Curved Earth atmosphere glow arc + drifting high cloud wisps
    glowAt(c, CX, 1850, 920, '#38bdf8', 0.44);
    c.beginPath();
    c.arc(CX, 2240, 1260, Math.PI * 1.15, Math.PI * 1.85);
    c.fillStyle = '#091a36';
    c.fill();
    c.strokeStyle = '#7dd3fc';
    c.lineWidth = 7;
    c.stroke();

    const hitX = CX + 15;
    const hitY = 760;
    const kFly = clamp01(u / impU);

    const ekvX = lerp(180, hitX, ease(kFly));
    const ekvY = lerp(1070, hitY, ease(kFly));
    const mirvX = lerp(915, hitX, ease(kFly));
    const mirvY = lerp(490, hitY, ease(kFly));

    c.strokeStyle = withAlpha(b.highlight, 0.55);
    c.lineWidth = 3;
    c.setLineDash([12, 12]);
    c.beginPath();
    c.moveTo(180, 1070);
    c.lineTo(ekvX, ekvY);
    c.stroke();
    c.strokeStyle = withAlpha(r.highlight, 0.55);
    c.beginPath();
    c.moveTo(915, 490);
    c.lineTo(mirvX, mirvY);
    c.stroke();
    c.setLineDash([]);

    if (u < impU) {
      c.save();
      c.translate(ekvX, ekvY);
      c.rotate(Math.atan2(hitY - 1070, hitX - 180));
      rrect(c, -48, -18, 92, 36, 8, '#cbd5e1', 4);
      poly(c, [[44, -16], [76, 0], [44, 16]], b.primary, 3.5);
      if (Math.sin(t * 24) > 0) {
        glowAt(c, -8, -28, 28, '#7dd3fc', 0.88);
        poly(c, [[-14, -18], [-2, -18], [-8, -58]], '#e0f2fe', 0);
      }
      c.restore();
      missile(c, mirvX, mirvY, Math.atan2(hitY - 490, hitX - 915), 1.05, r.primary, t, true);
    } else {
      explosionLightSpill25D(c, hitX, hitY, 360 * (1 - post * 0.4), 1020, '#38bdf8', 0.92 * (1 - post * 0.35));
      drawInterceptShatter25D(c, hitX, hitY, post, -0.45, b.primary, r.armor, 1.55, 19, t);
    }
    c.restore();
  },
  DEFCON_BOARD_FLIP(s) {
    const { c, t, u, b } = s;
    warBase(s);

    // Towering dark-military steel-rim DEFCON status board on command wall (#0D131A-#26323F)
    const bx = 175;
    const by = 385;
    const bw = 730;
    const bh = 665;
    contactShadow(c, CX, by + bh + 18, 360, 22, 0.55);
    rrect(c, bx - 16, by - 16, bw + 32, bh + 32, 12, '#0D131A', 5);
    rrect(c, bx, by, bw, bh, 8, '#17212C', 4);
    c.strokeStyle = 'rgba(195, 212, 230, 0.42)';
    c.lineWidth = 2;
    c.strokeRect(bx + 2, by + 2, bw - 4, bh - 4);

    // Rotating crimson/amber alarm beacons above board once escalated (u > 0.45)
    const alertOn = u > 0.45 && Math.sin(t * 14) > 0;
    for (const lx of [bx + 68, bx + bw - 68]) {
      glowAt(c, lx, by - 26, alertOn ? 140 : 45, alertOn ? '#E23E3E' : '#F5C542', alertOn ? 0.68 : 0.22);
      rrect(c, lx - 18, by - 40, 36, 24, 5, alertOn ? '#E23E3E' : '#78350f', 3);
    }

    c.fillStyle = '#e2e8f0';
    c.font = '800 34px "Barlow Condensed", sans-serif';
    c.textAlign = 'center';
    c.fillText('STRATEGIC COMMAND READINESS', CX, by + 48);

    const levels = [
      { n: 5, tag: 'FADE OUT // NORMAL', col: '#2CE8F5', trigger: 0 },
      { n: 4, tag: 'DOUBLE TAKE // WATCH', col: '#2CE8F5', trigger: 0.14 },
      { n: 3, tag: 'ROUND HOUSE // 15M', col: '#F5C542', trigger: 0.3 },
      { n: 2, tag: 'FAST PACE // 6H READY', col: '#F5C542', trigger: 0.48 },
      { n: 1, tag: 'COCKED PISTOL // MAX FORCE', col: '#E23E3E', trigger: 0.66 },
    ];

    const activeIdx = levels.reduce((acc, lv, idx) => (u >= lv.trigger ? idx : acc), 0);

    levels.forEach((lv, idx) => {
      const ry = by + 82 + idx * 112;
      const isActive = idx === activeIdx;
      const flipProgress = clamp01((u - lv.trigger) / 0.08);
      const flipSquash = isActive && flipProgress < 1 ? Math.abs(Math.cos(flipProgress * Math.PI)) : 1;

      c.save();
      c.translate(CX, ry + 45);
      c.scale(1, Math.max(0.18, flipSquash));
      rrect(
        c,
        -bw / 2 + 28,
        -45,
        bw - 56,
        90,
        7,
        isActive ? withAlpha(lv.col, 0.28) : '#0b1019',
        isActive ? 4 : 2.5,
      );
      if (isActive) {
        c.strokeStyle = lv.col;
        c.lineWidth = 4;
        c.strokeRect(-bw / 2 + 28, -45, bw - 56, 90);
        glowAt(c, 0, 0, 175, lv.col, 0.32);
      }
      // Split-flap horizontal seam across middle of digit block
      c.fillStyle = isActive ? lv.col : '#475569';
      c.font = '800 50px "JetBrains Mono", monospace';
      c.textAlign = 'left';
      c.fillText(`DEFCON ${lv.n}`, -bw / 2 + 54, 17);
      c.font = '700 24px "Barlow Condensed", sans-serif';
      c.textAlign = 'right';
      c.fillText(lv.tag, bw / 2 - 54, 10);
      c.strokeStyle = 'rgba(0,0,0,0.6)';
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(-bw / 2 + 30, 0);
      c.lineTo(bw / 2 - 30, 0);
      c.stroke();
      c.restore();
    });
    c.textAlign = 'left';

    // Faction `b` officers watching command board from dark floor below
    officer(s, b, 275, 1275, 1.05, 0.1, false, { pose: 'idle', rimColor: u > 0.65 ? '#fca5a5' : '#93c5fd' });
    officer(s, b, 805, 1275, 1.05, 0.15, true, { pose: 'idle', rimColor: u > 0.65 ? '#fca5a5' : '#93c5fd' });
  },
  DOOMSDAY_PLANE_SCRAMBLE(s) {
    const { c, t, u, b } = s;
    const rollK = ease(clamp01(u / 0.85));
    const liftK = ease(clamp01((u - 0.32) / 0.65));

    c.save();
    backdrop(s, 0.66);
    clouds(s, 320, 6, 0.28);
    parallaxMidground25D(s, 1180, { samSilhouettes: true, smokePlumes: 3, shiftDir: -1 });
    mountains(s, 1180, '#1e2736', 190, 2.2, false);
    ground(s, 1180, -0.1);

    roadBand(s, 1200, 320);
    for (let i = 0; i < 6; i++) {
      const lx = 110 + i * 175;
      const flash = Math.sin(t * 14 - i * 1.2) > 0.2;
      const col = i % 2 === 0 ? '#f59e0b' : '#ef4444';
      explosionLightSpill25D(c, lx, 1230, flash ? 78 : 24, 1260, col, flash ? 0.55 : 0.16);
      c.fillStyle = flash ? col : '#451a03';
      c.beginPath();
      c.arc(lx, 1230, 8, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = withAlpha(col, flash ? 0.28 : 0.08);
      c.fillRect(lx - 6, 1236, 12, 58);
    }

    const jetX = lerp(240, 740, rollK);
    const jetY = lerp(1155, 765, liftK);
    const pitch = -liftK * 0.26;

    // Angled 2.5D runway shadow separating on liftoff
    angledShadow25D(c, jetX - 24, 1272, 215 * (1 - liftK * 0.35), 22, 34, 0.48 * (1 - liftK * 0.6));

    c.save();
    c.translate(jetX, jetY);
    c.rotate(pitch);

    poly(c, [[-195, -18], [-255, -148], [-192, -148], [-115, -22]], '#94a3b8', 4.5);
    poly(c, [[-238, -135], [-198, -135], [-168, -68], [-212, -68]], b.primary, 2.5);
    poly(
      c,
      [[-225, 10], [-210, -26], [-85, -42], [95, -52], [185, -36], [238, -2], [210, 22], [-185, 22]],
      '#cbd5e1',
      5,
    );
    poly(c, [[-45, -42], [12, -68], [68, -62], [88, -42]], '#e2e8f0', 3.5);
    poly(c, [[-195, -4], [218, -8], [210, 6], [-195, 8]], b.primary, 2);
    poly(c, [[145, -36], [198, -22], [184, -12], [136, -24]], '#0f172a', 2.5);
    c.strokeStyle = 'rgba(255,255,255,0.8)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-185, -24);
    c.lineTo(175, -34);
    c.stroke();

    for (const ex of [38, -44]) {
      const ey = ex === 38 ? 28 : 22;
      glowAt(c, ex - 65, ey, 58, '#38bdf8', 0.65);
      poly(c, [[ex - 25, ey], [ex - 125 - Math.sin(t * 45) * 18, ey - 8], [ex - 125, ey + 10], [ex - 25, ey + 6]], '#fbbf24', 0);
      rrect(c, ex - 32, ey - 14, 64, 28, 8, '#475569', 3.5);
    }
    poly(c, [[-28, 6], [62, 6], [-135, 76], [-178, 68]], '#64748b', 4);
    c.strokeStyle = 'rgba(230,245,255,0.48)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-165, 70);
    c.lineTo(-390, 88);
    c.stroke();
    c.restore();

    sparks(c, jetX - 140, jetY + 38, t, 12, '#fbbf24', 95);
    c.restore();
  },
  UN_COUNCIL_VETO(s) {
    const { c, t, u, b, r } = s;
    // Daylight modernist UN Security Council chamber walls & timber curve
    const wall = c.createLinearGradient(0, 220, 0, 1480);
    wall.addColorStop(0, '#1e2c40');
    wall.addColorStop(0.55, '#2b3d55');
    wall.addColorStop(1, '#121a26');
    c.fillStyle = wall;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Circular architectural ceiling ring & warm daylight flood
    glowAt(c, CX, 560, 460, '#fff7dc', 0.34);
    c.strokeStyle = '#94a3b8';
    c.lineWidth = 10;
    c.beginPath();
    c.ellipse(CX, 390, 390, 95, 0, 0, Math.PI * 2);
    c.stroke();

    // Sweeping horseshoe timber council table
    contactShadow(c, CX, 1020, 440, 175, 0.48);
    c.beginPath();
    c.ellipse(CX, 955, 430, 195, 0, Math.PI, Math.PI * 2.02);
    c.lineTo(CX + 265, 955);
    c.ellipse(CX, 955, 265, 112, 0, 0, Math.PI, true);
    c.closePath();
    fs(c, '#7c4a26', 5);
    // Rim highlight on inner table edge
    c.strokeStyle = 'rgba(255,235,195,0.45)';
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(CX, 955, 424, 189, 0, Math.PI * 1.05, Math.PI * 1.95);
    c.stroke();

    // Delegates around horseshoe table + `b` & `r` desk flags
    for (let i = 0; i < 7; i++) {
      const ang = Math.PI + (i / 6) * Math.PI;
      const dx = CX + Math.cos(ang) * 348;
      const dy = 918 + Math.sin(ang) * 145;
      civilian(s, dx, dy, 0.78, i * 0.9, 'suit', i > 3, i);
    }
    drawMountedFlag(c, b, 240, 968, 44, t, { mount: 'pole', staffHeight: 165, side: 'blue' });
    drawMountedFlag(c, r, 840, 968, 44, t, { mount: 'pole', staffHeight: 165, flip: true, side: 'red' });

    // Foreground draft resolution sheet on center desk
    rrect(c, 345, 995, 390, 265, 6, '#f8fafc', 4);
    c.fillStyle = '#1e293b';
    c.font = '800 24px "Barlow Condensed", sans-serif';
    c.textAlign = 'center';
    c.fillText('DRAFT RESOLUTION S/2026', CX, 1038);
    c.fillStyle = '#94a3b8';
    for (let i = 0; i < 5; i++) {
      c.fillRect(382, 1060 + i * 24, 316 - (i % 2) * 55, 7);
    }

    // One raised delegate arm/hand in foreground extending from bottom-right edge casting VETO authority
    const raiseK = ease(clamp01(u / 0.42));
    const handY = lerp(950, 745, raiseK);
    c.save();
    // Sleeve & forearm rising cleanly from foreground shoulder off bottom-right edge
    poly(c, [[780, 1295], [848, 1295], [802, handY + 34], [766, handY + 34]], r.primary, 4);
    rrect(c, 766, handY + 26, 36, 14, 3, '#f8fafc', 2.5);
    // Raised open palm / hand silhouette
    rrect(c, 764, handY - 16, 40, 46, 8, '#e2b992', 3.5);
    for (let f = 0; f < 4; f++) {
      rrect(c, 765 + f * 9.5, handY - 44, 7.5, 32, 3, '#e2b992', 2.5);
    }
    c.restore();

    // Bold crimson VETO stamp slamming onto draft resolution at u > 0.48
    if (u > 0.48) {
      const sp = ease(clamp01((u - 0.48) / 0.14));
      c.save();
      c.translate(CX, 1140);
      c.rotate(-0.14);
      c.scale(1.38 - sp * 0.38, 1.38 - sp * 0.38);
      c.fillStyle = 'rgba(185,28,28,0.14)';
      c.fillRect(-155, -52, 310, 104);
      c.strokeStyle = '#dc2626';
      c.lineWidth = 9;
      c.strokeRect(-150, -48, 300, 96);
      c.fillStyle = '#dc2626';
      c.font = '800 84px "Barlow Condensed", sans-serif';
      c.fillText('VETO', 0, 28);
      c.restore();
    }
    c.textAlign = 'left';
  },
  OIL_REFINERY_INFERNO(s) {
    const { c, t, u, r } = s;
    backdrop(s, 0.68);
    clouds(s, 330, 5, 0.2);
    const baseFireGlow = u >= 0.6 ? 0.72 + Math.sin(t * 9) * 0.08 : 0.44 + Math.sin(t * 7) * 0.06;
    glowAt(c, CX, 960, 540, '#ff6b1a', baseFireGlow);
    ground(s, 1190, -0.14);

    // Industrial steel truss pipeline gantry & tall cel-shaded cracking towers with orange fire rim-lighting
    c.strokeStyle = INK;
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(90, 975);
    c.lineTo(990, 975);
    c.stroke();
    c.strokeStyle = '#64748b';
    c.lineWidth = 5;
    c.stroke();

    for (const [tx, tw, th] of [[210, 44, 340], [420, 54, 420], [785, 48, 370]] as const) {
      drawCelShadedShape(
        c,
        [[tx, 1200 - th], [tx + tw, 1200 - th], [tx + tw, 1200], [tx, 1200]],
        '#334155',
        { lineWidth: 3.8, highlightColor: 'rgba(255, 165, 65, 0.72)' },
      );
      c.strokeStyle = 'rgba(255, 145, 45, 0.78)';
      c.lineWidth = 3.2;
      c.beginPath();
      c.moveTo(tx + tw - 2, 1200 - th + 6);
      c.lineTo(tx + tw - 2, 1195);
      c.stroke();
    }

    // Cel-shaded cylindrical crude oil storage tanks with contact shadows & warm fire rim-lighting
    const tanks: ReadonlyArray<readonly [number, number, number]> = [
      [185, 205, 175],
      [460, 235, 195],
      [745, 195, 165],
    ];
    for (let ti = 0; ti < tanks.length; ti++) {
      const [cx, cw, ch] = tanks[ti];
      const topY = 1210 - ch;
      drawContactShadow(c, cx + cw * 0.5, 1222, cw * 0.56, 17, 0.52);
      drawCelShadedShape(
        c,
        [[cx, topY], [cx + cw, topY], [cx + cw, 1210], [cx, 1210]],
        ti === 2 && u >= 0.6 ? '#2d3748' : '#475569',
        { lineWidth: 4, highlightColor: 'rgba(255, 185, 88, 0.85)' },
      );
      drawCelShadedShape(
        c,
        [[cx + 8, topY - 12], [cx + cw - 8, topY - 12], [cx + cw, topY], [cx, topY]],
        '#94a3b8',
        { lineWidth: 3, highlightColor: 'rgba(255, 205, 120, 0.78)' },
      );
      // Warm orange rim glow facing center blaze
      c.strokeStyle = 'rgba(251, 146, 60, 0.68)';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(ti === 0 ? cx + cw - 3 : cx + 3, topY + 4);
      c.lineTo(ti === 0 ? cx + cw - 3 : cx + 3, 1206);
      c.stroke();
    }

    // Primary oil tank blaze & rising black smoke column (Setup 0.0 -> 1.0)
    const fires: Array<[number, number, number]> = [
      [300, 1020, 0.85],
      [578, 995, 1.15],
    ];
    if (u >= 0.6) {
      fires.push([840, 1030, 1.05]);
    }
    for (const [fx, fy, scale] of fires) {
      for (let i = 0; i < 8; i++) {
        const sp = (t * 0.42 + i * 0.125) % 1;
        const px = fx + Math.sin(t * 1.4 + i + fx) * 34 + sp * 58;
        const py = fy - 45 - sp * 620;
        const rad = (42 + sp * 102) * scale;
        c.fillStyle = `rgba(14,17,24,${(1 - sp) * 0.84})`;
        c.beginPath();
        c.arc(px, py, rad, 0, Math.PI * 2);
        c.fill();
      }
      const flicker = 1 + Math.sin(t * 15 + fx) * 0.14;
      glowAt(c, fx, fy - 40, 175 * scale * flicker, '#ff7b00', 0.68);
      poly(
        c,
        [
          [fx - 64 * scale, fy + 10],
          [fx - 36 * scale, fy - 120 * scale * flicker],
          [fx, fy - 180 * scale * flicker],
          [fx + 40 * scale, fy - 110 * scale * flicker],
          [fx + 64 * scale, fy + 10],
        ],
        '#f97316',
        3,
      );
      poly(
        c,
        [
          [fx - 34 * scale, fy + 10],
          [fx, fy - 105 * scale * flicker],
          [fx + 34 * scale, fy + 10],
        ],
        '#fde047',
        0,
      );
    }

    // Phase 2 (0.25..0.60): Secondary incoming strike missile arcing onto right-hand storage tank
    const detX = 840;
    const detY = 1045;
    if (u >= 0.25 && u < 0.6) {
      const mp = (u - 0.25) / 0.35;
      const mx = lerp(1040, detX, mp);
      const my = lerp(520, detY, mp);
      missile(c, mx, my, Math.atan2(detY - 520, detX - 1040), 0.9, r.primary, t, true, r);
    }

    // Phase 3 (0.60..1.00): Secondary storage tank detonation + concrete_chunks & steel_sparks rising into rolling smoke
    if (u >= 0.6) {
      const ip = (u - 0.6) / 0.4;
      if (ip < 0.7) {
        const bp = ip / 0.7;
        glowAt(c, detX, detY - 30, 220 * (1 - bp * 0.3), '#f97316', 0.95 * (1 - bp * 0.35));
        glowAt(c, detX, detY - 30, 115, '#fef08a', 0.92 * (1 - bp * 0.55));
        ring(c, detX, detY - 25, 28 + bp * 165, '#fed7aa', 1 - bp, 5);
      }
      spawnMaterialDebris(c, detX, detY - 20, Math.min(0.99, ip * 1.15), s.debrisStyle ?? 'steel_sparks');
      spawnMaterialDebris(c, detX, detY + 12, Math.min(0.99, ip), 'concrete_chunks');
    }

    // Foreground industrial pipe / gantry silhouette sweeping across lower edge
    drawForegroundSilhouette(c, SCENE_W, SCENE_H, t, 'girder');
  },
  AIS_TRANSPONDER_DARK(s) {
    const { c, t, u, r } = s;
    const cyan = '#2CE8F5';
    const crimson = '#E23E3E';
    const amber = '#F5C542';
    backdrop(s, 0.32);
    // Deep dark-military maritime radar & sea chart backdrop (#0D131A -> #26323F)
    const bg = c.createRadialGradient(CX, 790, 90, CX, 790, 740);
    bg.addColorStop(0, '#1D2936');
    bg.addColorStop(1, '#0D131A');
    c.fillStyle = bg;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Sea horizon & real moving tanker silhouette in lower mid-frame
    sea(s, 1110, '#13212E', '#080D14', 8);
    const tankerX = lerp(310, 740, u);
    const tankerY = 1135;
    c.save();
    c.translate(tankerX, tankerY);
    contactShadow(c, 0, 18, 185, 16, 0.45);
    poly(c, [[-175, 14], [155, 14], [185, -18], [-168, -18]], '#1e293b', 4);
    poly(c, [[-155, -18], [135, -18], [135, -28], [-155, -28]], r.primary, 2.5);
    // Aft tanker bridge superstructure + deck pipeline manifold
    rrect(c, -142, -74, 48, 46, 3, '#cbd5e1', 3);
    rrect(c, -126, -88, 16, 14, 2, '#94a3b8', 2);
    c.strokeStyle = '#64748b';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-80, -34);
    c.lineTo(120, -34);
    c.stroke();
    c.restore();

    // Concentric Maritime AIS Radar Scope with steel rim bezel
    const rx = CX;
    const ry = 670;
    const rr = 340;
    c.fillStyle = 'rgba(13, 19, 26, 0.9)';
    c.beginPath();
    c.arc(rx, ry, rr, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(195, 212, 230, 0.48)';
    c.lineWidth = 5;
    c.stroke();

    for (const ringR of [95, 190, 285]) {
      ring(c, rx, ry, ringR, cyan, 0.28, 2);
    }
    // Sweeping radar cone
    const sweepAng = t * 1.75;
    c.save();
    c.translate(rx, ry);
    c.rotate(sweepAng);
    const swG = c.createRadialGradient(0, 0, 10, 0, 0, rr);
    swG.addColorStop(0, 'rgba(44, 232, 245, 0.34)');
    swG.addColorStop(1, 'rgba(44, 232, 245, 0)');
    c.fillStyle = swG;
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, rr, -0.42, 0);
    c.closePath();
    c.fill();
    c.strokeStyle = cyan;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(rr, 0);
    c.stroke();
    c.restore();

    // Tanker radar blip switching OFF around u = 0.45 -> Ghost dashed path
    const blipX = lerp(rx - 150, rx + 135, u);
    const blipY = lerp(ry + 80, ry - 45, u);
    const aisActive = u < 0.45;
    c.strokeStyle = aisActive ? cyan : 'rgba(195, 212, 230, 0.45)';
    c.lineWidth = 3.5;
    c.setLineDash([10, 10]);
    c.beginPath();
    c.moveTo(rx - 150, ry + 80);
    c.lineTo(blipX, blipY);
    c.stroke();
    c.setLineDash([]);

    if (aisActive) {
      glowAt(c, blipX, blipY, 44, cyan, 0.72);
      c.fillStyle = cyan;
      c.beginPath();
      c.arc(blipX, blipY, 11, 0, Math.PI * 2);
      c.fill();
      c.font = '700 22px "JetBrains Mono", monospace';
      c.fillText('AIS: ON // TANKER 419', blipX - 80, blipY - 26);
    } else {
      const blink = Math.sin(t * 14) > 0;
      c.strokeStyle = blink ? crimson : amber;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(blipX, blipY, 13, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = crimson;
      c.font = '800 24px "JetBrains Mono", monospace';
      c.textAlign = 'center';
      c.fillText('TRANSPONDER OFF // DARK FLEET', rx, ry + rr + 48);
      c.textAlign = 'left';
    }
  },
  SWIFT_BANK_CUTOFF(s) {
    const { c, t, u } = s;
    const cyan = '#2CE8F5';
    const crimson = '#E23E3E';
    const amber = '#F5C542';
    const bg = c.createRadialGradient(CX, 790, 90, CX, 790, 760);
    bg.addColorStop(0, '#202B37');
    bg.addColorStop(1, '#0D131A');
    c.fillStyle = bg;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Subtle global financial grid lines with continuous drift
    const gridOff = (t * 14) % 96;
    c.strokeStyle = 'rgba(44, 232, 245, 0.08)';
    c.lineWidth = 1.5;
    for (let i = 0; i <= 10; i++) {
      c.beginPath();
      c.moveTo(60 + ((i * 96 + gridOff) % 960), 260);
      c.lineTo(60 + ((i * 96 + gridOff) % 960), 1340);
      c.moveTo(60, 260 + i * 108);
      c.lineTo(1020, 260 + i * 108);
      c.stroke();
    }

    const cutoff = u > 0.42;
    const hubX = CX;
    const hubY = 740;
    const nodes = [
      [215, 435],
      [865, 435],
      [175, 760],
      [905, 760],
      [230, 1085],
      [850, 1085],
    ];

    // Fiber network links snapping cleanly when cutoff hits
    nodes.forEach(([nx, ny], idx) => {
      const midX = (hubX + nx) / 2;
      const midY = (hubY + ny) / 2;
      if (!cutoff) {
        c.strokeStyle = withAlpha(cyan, 0.55);
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(hubX, hubY);
        c.lineTo(nx, ny);
        c.stroke();
        // Moving transfer pulse dots
        const p = (t * 0.9 + idx * 0.18) % 1;
        c.fillStyle = cyan;
        c.beginPath();
        c.arc(lerp(hubX, nx, p), lerp(hubY, ny, p), 7, 0, Math.PI * 2);
        c.fill();
      } else {
        // Severed link halves with electric spark gap
        c.strokeStyle = withAlpha(crimson, 0.72);
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(hubX, hubY);
        c.lineTo(lerp(hubX, midX, 0.78), lerp(hubY, midY, 0.78));
        c.moveTo(nx, ny);
        c.lineTo(lerp(nx, midX, 0.78), lerp(ny, midY, 0.78));
        c.stroke();
        if (u < 0.75) {
          sparks(c, midX, midY, t + idx, 5, amber, 45);
        }
      }

      // Outer banking nodes with steel rim bezel
      rrect(c, nx - 64, ny - 42, 128, 84, 12, '#131C26', 4);
      c.strokeStyle = cutoff ? crimson : idx % 2 === 0 ? cyan : 'rgba(195, 212, 230, 0.55)';
      c.lineWidth = 3;
      c.strokeRect(nx - 64, ny - 42, 128, 84);
      c.fillStyle = cutoff ? crimson : '#e2e8f0';
      c.font = '800 22px "JetBrains Mono", monospace';
      c.textAlign = 'center';
      c.fillText(cutoff ? 'SEVERED' : `NODE 0${idx + 1}`, nx, ny + 8);
    });

    // Central clearing bank vault hub
    glowAt(c, hubX, hubY, 175, cutoff ? crimson : cyan, 0.35);
    c.beginPath();
    c.arc(hubX, hubY, 108, 0, Math.PI * 2);
    fs(c, '#131C26', 5);
    c.strokeStyle = cutoff ? crimson : cyan;
    c.lineWidth = 5;
    c.stroke();
    c.fillStyle = '#f8fafc';
    c.font = '800 40px "JetBrains Mono", monospace';
    c.textAlign = 'center';
    c.fillText('SWIFT', hubX, hubY + 4);
    c.font = '700 18px "JetBrains Mono", monospace';
    c.fillStyle = cutoff ? amber : cyan;
    c.fillText(cutoff ? 'CLEARING BLOCKED' : 'CLEARING ACTIVE', hubX, hubY + 34);

    if (cutoff) {
      const pulse = Math.sin(t * 10) > -0.3;
      if (pulse) {
        rrect(c, 220, 1175, 640, 92, 10, 'rgba(127, 29, 29, 0.92)', 4);
        c.strokeStyle = crimson;
        c.lineWidth = 4;
        c.strokeRect(220, 1175, 640, 92);
        c.fillStyle = '#fecaca';
        c.font = '800 44px "JetBrains Mono", monospace';
        c.fillText('ACCESS REVOKED', CX, 1236);
      }
    }
    c.textAlign = 'left';
  },
  URBAN_RUINS_OVERWATCH(s) {
    const { c, t, b } = s;
    backdrop(s, 0.58);
    clouds(s, 360, 4, 0.18);
    skyline(s, 1020, 0.12, '#1f2937');
    ground(s, 1020, -0.15);

    // Distant rising smoke columns over contested city blocks
    for (const sx of [295, 635, 815]) {
      for (let i = 0; i < 6; i++) {
        const sp = (t * 0.3 + i * 0.16) % 1;
        c.fillStyle = `rgba(22,26,34,${(1 - sp) * 0.65})`;
        c.beginPath();
        c.arc(sx + sp * 75, 960 - sp * 460, 26 + sp * 68, 0, Math.PI * 2);
        c.fill();
      }
      glowAt(c, sx, 975, 70, '#ff7b29', 0.35);
    }

    // Silhouetted bombed-out apartment interior framing window & jagged brick rubble
    c.fillStyle = '#090d14';
    // Left wall & jagged ceiling slab
    poly(c, [[0, 0], [1080, 0], [1080, 440], [875, 440], [820, 495], [705, 430], [285, 455], [220, 520], [140, 445], [0, 445]], '#0a0e16', 4);
    poly(c, [[0, 445], [160, 445], [190, 990], [150, 1295], [0, 1295]], '#0a0e16', 4);
    poly(c, [[910, 440], [1080, 440], [1080, 1295], [905, 1295], [885, 820]], '#0a0e16', 4);
    // Cracked concrete window sill
    poly(c, [[120, 1140], [340, 1125], [560, 1148], [780, 1128], [940, 1142], [940, 1460], [120, 1460]], '#161d28', 4.5);

    // Exposed twisted rebar rods sticking from shattered concrete
    c.strokeStyle = '#334155';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(220, 520);
    c.lineTo(255, 595);
    c.moveTo(820, 495);
    c.lineTo(785, 565);
    c.stroke();

    // Dusk light shaft streaming through ruined window
    const shaft = c.createLinearGradient(250, 520, 760, 1160);
    shaft.addColorStop(0, 'rgba(255,190,115,0.2)');
    shaft.addColorStop(1, 'rgba(255,190,115,0)');
    c.fillStyle = shaft;
    c.beginPath();
    c.moveTo(230, 515);
    c.lineTo(845, 515);
    c.lineTo(910, 1145);
    c.lineTo(190, 1145);
    c.closePath();
    c.fill();

    // Sniper & spotter team crouched at ruined sill (`b`) with optic glint (stealth overwatch, zero gunfire)
    soldier(s, b, 395, 1140, 1.14, 0.2, 'rifle', false, { stance: 'low_ready', noFire: true });
    soldier(s, b, 585, 1145, 1.08, 1.8, 'none', false);
    // Long sniper barrel & optic glint
    c.strokeStyle = INK;
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(410, 1068);
    c.lineTo(548, 1082);
    c.stroke();
    glowAt(c, 505, 1070, 20 + Math.sin(t * 5) * 6, '#fef08a', 0.55);
  },
  TIMELINE_WAR_CALENDAR(s) {
    const { c, t, u, b, r } = s;
    // Tactical theater frontline map backdrop
    const bg = c.createRadialGradient(CX, 840, 80, CX, 840, 780);
    bg.addColorStop(0, '#16283e');
    bg.addColorStop(1, '#09111d');
    c.fillStyle = bg;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Shifting frontline territory split responding to calendar page flips
    const pageIdx = Math.min(3, Math.floor(u * 4));
    const shifts = [0, 95, -45, 40];
    const split = CX + shifts[pageIdx] + Math.sin(t * 1.4) * 16;

    c.fillStyle = withAlpha(b.primary, 0.34);
    c.fillRect(75, 360, split - 75, 890);
    c.fillStyle = withAlpha(r.primary, 0.34);
    c.fillRect(split, 360, SCENE_W - 75 - split, 890);
    c.strokeStyle = '#fde047';
    c.lineWidth = 6;
    c.setLineDash([22, 14]);
    c.beginPath();
    c.moveTo(split, 360);
    for (let y = 410; y <= 1250; y += 60) {
      c.lineTo(split + Math.sin(y * 0.015 + pageIdx) * 28, y);
    }
    c.stroke();
    c.setLineDash([]);

    drawMountedFlag(c, b, 155, 1185, 48, t, { mount: 'pole', staffHeight: 220, side: 'blue' });
    drawMountedFlag(c, r, 925, 1185, 48, t, { mount: 'pole', staffHeight: 220, flip: true, side: 'red' });

    // Large foreground ring-bound military war calendar flipping DAY 1 -> DAY 30 -> DAY 90 -> DAY 365
    const days = ['DAY 1', 'DAY 30', 'DAY 90', 'DAY 365'];
    const phases = ['INITIAL INVASION', 'ATTRITION LINE', 'WINTER STALEMATE', 'YEAR ONE'];
    const calX = 275;
    const calY = 515;
    const calW = 530;
    const calH = 590;

    contactShadow(c, CX, calY + calH + 22, 280, 24, 0.55);
    // Stacked base pages
    rrect(c, calX + 12, calY + 12, calW, calH, 12, '#cbd5e1', 4);
    rrect(c, calX, calY, calW, calH, 12, '#f8fafc', 5);
    // Red calendar header banner
    rrect(c, calX, calY, calW, 112, 12, '#b91c18', 4.5);
    c.fillStyle = '#f8fafc';
    c.font = '800 34px "Barlow Condensed", sans-serif';
    c.textAlign = 'center';
    c.fillText(phases[pageIdx], CX, calY + 72);

    // Metallic spiral binding rings along top
    for (let i = 0; i < 8; i++) {
      rrect(c, calX + 46 + i * 60, calY - 22, 16, 44, 6, '#94a3b8', 3);
    }

    // Current day bold numeral + red ink tallies
    c.fillStyle = '#0f172a';
    c.font = '800 128px "Barlow Condensed", sans-serif';
    c.fillText(days[pageIdx], CX, calY + 325);
    c.fillStyle = '#64748b';
    c.font = '700 24px "JetBrains Mono", monospace';
    c.fillText('CONFLICT DURATION LOG', CX, calY + 390);
    // Red pen tally marks at bottom of calendar page
    c.strokeStyle = '#dc2626';
    c.lineWidth = 4;
    for (let m = 0; m < (pageIdx + 1) * 4; m++) {
      const tx = calX + 75 + m * 24;
      c.beginPath();
      c.moveTo(tx, calY + 455);
      c.lineTo(tx, calY + 515);
      c.stroke();
    }

    // Animated curling page flip transition at each quarter mark
    const localU = (u * 4) % 1;
    if (localU > 0.72 && pageIdx < 3) {
      const flipK = ease((localU - 0.72) / 0.28);
      const liftY = lerp(calY + calH, calY + 40, flipK);
      c.save();
      c.fillStyle = 'rgba(0,0,0,0.22)';
      c.fillRect(calX + 8, liftY, calW - 16, 26);
      rrect(c, calX + 4, liftY - (1 - flipK) * 140, calW - 8, Math.max(24, (1 - flipK) * 260), 8, '#e2e8f0', 3.5);
      c.restore();
    }
    c.textAlign = 'left';
  },
  CUTSCENE_FALLEN_BROTHER(s) {
    const { c, t, u, stylePreset } = s;
    const b = styleTheme(s, s.b);
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isWarDoc = stylePreset === 'WAR_DOC_MUTED';
    const isFlir = stylePreset === 'FLIR_RECON';
    const drawAshAndRain = (density: number, speedMul: number) => {
      c.save();
      c.strokeStyle = isNeon
        ? 'rgba(0,245,255,0.34)'
        : isFlir
          ? 'rgba(148,163,184,0.22)'
          : isWarDoc
            ? 'rgba(180,190,202,0.28)'
            : 'rgba(205,222,242,0.34)';
      c.lineWidth = 2.2;
      for (let i = 0; i < density; i++) {
        const sx = ((i * 97 + t * 210 * speedMul) % (SCENE_W + 140)) - 70;
        const sy = ((i * 151 + t * 520 * speedMul) % (SCENE_H + 120)) - 60;
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(sx - 18, sy + 44);
        c.stroke();
      }
      for (let i = 0; i < Math.round(density * (isWarDoc ? 0.8 : 0.45)); i++) {
        const ax = (i * 131 + Math.sin(t * 1.2 + i) * 45 + t * 48) % SCENE_W;
        const ay = 1480 - ((t * (72 + (i % 4) * 18) + i * 119) % 1200);
        c.fillStyle = isNeon
          ? i % 2 === 0 ? 'rgba(255,42,133,0.75)' : 'rgba(0,245,255,0.68)'
          : isFlir
            ? i % 3 === 0 ? 'rgba(255,176,32,0.78)' : 'rgba(148,163,184,0.32)'
            : i % 3 === 0 ? 'rgba(255,148,66,0.72)' : 'rgba(203,213,225,0.45)';
        c.beginPath();
        c.arc(ax, ay, i % 3 === 0 ? 3.2 : 2.2, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    };

    if (u < 0.34) {
      // Cut 1: Wide ridge silhouette in driving rain & ash
      backdrop(s, 0.56);
      clouds(s, 360, 5, 0.24);
      parallaxMidground25D(s, 1140, { samSilhouettes: false, smokePlumes: 4, shiftDir: -1 });
      mountains(s, 1160, '#1e2736', 320, 4.9, false);
      ground(s, 1150, -0.22);

      // Scarred ridge crest & distant ember glow
      explosionLightSpill25D(c, 220, 1085, 220, 1175, isNeon ? '#ff2a85' : isFlir ? '#ffb020' : '#f97316', 0.34);
      poly(
        c,
        [[0, 1340], [180, 1165], [520, 1118], [860, 1162], [SCENE_W, 1245], [SCENE_W, 1620], [0, 1620]],
        isNeon ? '#15082e' : isFlir ? '#0b1118' : isWarDoc ? '#252b34' : '#161b24',
        5,
      );
      // Stepped cel-shaded rim on ridge spine
      c.strokeStyle = isNeon ? '#00f5ff' : isFlir ? '#ffb020' : 'rgba(148,175,212,0.45)';
      c.lineWidth = isNeon ? 2.8 : 3.5;
      c.beginPath();
      c.moveTo(180, 1165);
      c.lineTo(520, 1118);
      c.lineTo(860, 1162);
      c.stroke();

      // Rifle & helmet memorial cross planted on crest + knelt comrade silhouette
      angledShadow25D(c, 535, 1124, 95, 14, 28, 0.55);
      c.strokeStyle = styleInk();
      c.lineWidth = 10 * styleLwScale();
      c.beginPath();
      c.moveTo(565, 1122);
      c.lineTo(565, 978);
      c.stroke();
      c.strokeStyle = isNeon ? '#00f5ff' : isFlir ? '#94a3b8' : '#334155';
      c.lineWidth = 5;
      c.stroke();
      poly(c, [[536, 982], [552, 952], [582, 952], [596, 982]], b.armor, 3.6);
      // Knelt comrade silhouette paying respect
      const comradeCol = isNeon ? '#160934' : isFlir ? '#f59e0b' : '#0c1018';
      poly(c, [[430, 1124], [448, 1068], [488, 1044], [516, 1062], [502, 1124]], comradeCol, 4);
      c.beginPath();
      c.arc(482, 1024, 22, 0, Math.PI * 2);
      fs(c, isFlir ? '#fef08a' : comradeCol, 3.6);
      drawMountedFlag(c, s.b, 685, 1138, 48, t, { mount: 'pole', staffHeight: 210, side: 'blue' });
      drawAshAndRain(74, 1.0);
    } else if (u < 0.68) {
      // Cut 2: Tight close-up on dented combat helmet & dog-tags
      const cu = clamp01((u - 0.34) / 0.34);
      const sky = c.createLinearGradient(0, 0, 0, SCENE_H);
      if (isNeon) {
        sky.addColorStop(0, '#0b0320');
        sky.addColorStop(0.58, '#280d54');
        sky.addColorStop(1, '#090218');
      } else if (isFlir) {
        sky.addColorStop(0, '#05080d');
        sky.addColorStop(0.58, '#0f1722');
        sky.addColorStop(1, '#04060a');
      } else if (isWarDoc) {
        sky.addColorStop(0, '#181c23');
        sky.addColorStop(0.58, '#2d3440');
        sky.addColorStop(1, '#14171d');
      } else {
        sky.addColorStop(0, '#0c1524');
        sky.addColorStop(0.58, '#233145');
        sky.addColorStop(1, '#10141c');
      }
      c.fillStyle = sky;
      c.fillRect(0, 0, SCENE_W, SCENE_H);

      // Key vs fill rim light
      glowAt(c, 220, 820, 420, isNeon ? '#00f5ff' : isFlir ? '#475569' : '#38bdf8', 0.24);
      glowAt(c, 840, 1140, 380, isNeon ? '#ff2a85' : isFlir ? '#ffb020' : '#fb923c', 0.32);

      // Foreground muddy stone slab supporting helmet
      poly(
        c,
        [[0, 1140], [320, 1095], [780, 1110], [SCENE_W, 1165], [SCENE_W, SCENE_H], [0, SCENE_H]],
        isNeon ? '#160934' : isFlir ? '#0b1017' : isWarDoc ? '#262c35' : '#1c222d',
        5,
      );
      angledShadow25D(c, CX, 1125, 290, 42, 38, 0.62);

      // Hero inked combat helmet with cel-shading bands & battle scratches
      c.save();
      c.translate(CX, 955);
      c.scale(1 + cu * 0.04, 1 + cu * 0.04);
      poly(
        c,
        [[-265, 130], [-245, -45], [-175, -185], [0, -230], [185, -180], [260, -25], [275, 135], [140, 162], [-145, 160]],
        isFlir ? '#f59e0b' : b.armor,
        7,
      );
      // Cel-shaded highlight dome & shadow facet
      poly(c, [[-175, -185], [0, -230], [115, -195], [35, -75], [-195, -55]], isFlir ? '#fef08a' : b.armorHighlight, 3.5);
      poly(c, [[95, -192], [185, -180], [260, -25], [275, 135], [145, 152], [110, 15]], isFlir ? '#b45309' : shadeHex(b.armor, -0.35), 3);
      // Helmet tactical strap & faction stripe
      rrect(c, -235, 32, 475, 26, 8, isNeon ? b.visor : b.primary, 4);
      // Steel dents & scratch marks
      c.strokeStyle = isNeon ? '#00f5ff' : isFlir ? '#ffffff' : '#e2e8f0';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-75, -135);
      c.lineTo(-18, -108);
      c.moveTo(-64, -148);
      c.lineTo(-26, -124);
      c.stroke();

      // Twin stainless dog-tags draping from helmet brim swaying gently
      const sway = Math.sin(t * 2.1) * 9;
      c.strokeStyle = isNeon ? '#00f5ff' : isFlir ? '#fde047' : '#cbd5e1';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(45, 115);
      c.quadraticCurveTo(68 + sway * 0.4, 210, 82 + sway, 265);
      c.stroke();
      for (const [dx, dy, ang] of [[68 + sway, 285, -0.14], [108 + sway * 1.15, 296, 0.16]] as const) {
        c.save();
        c.translate(dx, dy);
        c.rotate(ang);
        rrect(c, -26, -42, 52, 84, 16, isNeon ? '#1e0a42' : isFlir ? '#f59e0b' : '#94a3b8', 4);
        c.fillStyle = isNeon ? '#ff2a85' : isFlir ? '#fef08a' : '#e2e8f0';
        c.fillRect(-16, -24, 32, 6);
        c.fillRect(-16, -6, 24, 5);
        c.restore();
      }
      c.restore();
      drawAshAndRain(88, 1.15);
    } else {
      // Cut 3: Slow upward pan from smoke pillars into parted storm sky
      const cu = clamp01((u - 0.68) / 0.32);
      const panY = ease(cu) * 380;
      c.save();
      c.translate(0, panY);
      backdrop(s, 0.72);
      // Pale parting light rays descending through storm cloud deck
      for (let i = 0; i < 4; i++) {
        const rx = 210 + i * 210;
        const rg = c.createLinearGradient(rx, -420, rx + 90, 1200);
        rg.addColorStop(
          0,
          isNeon ? 'rgba(0,245,255,0.22)' : isFlir ? 'rgba(255,176,32,0.18)' : 'rgba(255,232,190,0.22)',
        );
        rg.addColorStop(1, 'rgba(255,232,190,0)');
        c.fillStyle = rg;
        c.beginPath();
        c.moveTo(rx - 45, -420);
        c.lineTo(rx + 45, -420);
        c.lineTo(rx + 185, 1200);
        c.lineTo(rx - 15, 1200);
        c.closePath();
        c.fill();
      }
      clouds(s, 140 - panY * 0.4, 6, 0.32);
      // Thick billowing battlefield smoke columns drifting upward
      for (let col = 0; col < 4; col++) {
        const bx = 180 + col * 245;
        for (let k = 0; k < 7; k++) {
          const f = (t * 0.18 + col * 0.23 + k * 0.14) % 1;
          c.fillStyle = isNeon
            ? `rgba(48,14,92,${0.48 * (1 - f)})`
            : isFlir
              ? `rgba(255,176,32,${0.32 * (1 - f)})`
              : `rgba(18,22,30,${0.48 * (1 - f)})`;
          c.beginPath();
          c.arc(bx + Math.sin(t + k + col) * 28, 1180 - f * 1160, 56 + f * 96, 0, Math.PI * 2);
          c.fill();
        }
      }
      mountains(s, 1220, '#18202c', 290, 5.2, false);
      c.restore();
      drawAshAndRain(64, 0.9);
    }
  },
  CUTSCENE_HOME_FRONT_WAIT(s) {
    const { c, t, u, stylePreset } = s;
    const b = styleTheme(s, s.b);
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isWarDoc = stylePreset === 'WAR_DOC_MUTED';
    const isFlir = stylePreset === 'FLIR_RECON';
    if (u < 0.34) {
      // Cut 1: Warm lamp & untouched ceramic teacup on dark wood table
      const bg = c.createLinearGradient(0, 0, 0, SCENE_H);
      if (isNeon) {
        bg.addColorStop(0, '#0b0320');
        bg.addColorStop(0.55, '#1e0a42');
        bg.addColorStop(1, '#090218');
      } else if (isFlir) {
        bg.addColorStop(0, '#04070b');
        bg.addColorStop(0.55, '#0b111a');
        bg.addColorStop(1, '#040609');
      } else if (isWarDoc) {
        bg.addColorStop(0, '#14171d');
        bg.addColorStop(0.55, '#22262e');
        bg.addColorStop(1, '#121214');
      } else {
        bg.addColorStop(0, INK);
        bg.addColorStop(0.55, '#171923');
        bg.addColorStop(1, '#0c0908');
      }
      c.fillStyle = bg;
      c.fillRect(0, 0, SCENE_W, SCENE_H);

      // Warm radial tungsten pool vs cold moonlight / neon edge
      glowAt(c, 160, 520, 420, isNeon ? '#00f5ff' : isFlir ? '#334155' : '#38bdf8', isNeon ? 0.22 : 0.12);
      glowAt(c, 740, 780, 540, isNeon ? '#ff2a85' : isFlir ? '#ffb020' : '#ffae42', 0.52);

      // Heavy table plane
      poly(
        c,
        [[0, 1080], [SCENE_W, 1055], [SCENE_W, SCENE_H], [0, SCENE_H]],
        isNeon ? '#160934' : isFlir ? '#0c131d' : isWarDoc ? '#252220' : '#2c1b12',
        5,
      );
      c.fillStyle = isNeon ? 'rgba(0,245,255,0.24)' : isFlir ? 'rgba(255,176,32,0.18)' : 'rgba(255,188,92,0.18)';
      c.fillRect(0, 1080, SCENE_W, 18);

      // Brass/neon lamp at right casting light cone downward
      angledShadow25D(c, 760, 1135, 110, 20, -35, 0.48);
      rrect(c, 710, 1060, 125, 34, 8, isNeon ? '#1e0a42' : isFlir ? '#475569' : '#78562b', 4);
      c.strokeStyle = styleInk();
      c.lineWidth = 14 * styleLwScale();
      c.beginPath();
      c.moveTo(772, 1060);
      c.lineTo(772, 745);
      c.stroke();
      c.strokeStyle = isNeon ? '#00f5ff' : isFlir ? '#ffb020' : '#b48a46';
      c.lineWidth = 7;
      c.stroke();
      poly(c, [[640, 760], [690, 625], [855, 625], [905, 760]], isNeon ? '#ff2a85' : isFlir ? '#fef08a' : '#f59e0b', 5);
      const cone = c.createLinearGradient(772, 760, 620, 1320);
      cone.addColorStop(
        0,
        isNeon ? 'rgba(255,42,133,0.38)' : isFlir ? 'rgba(255,176,32,0.38)' : 'rgba(255,212,120,0.42)',
      );
      cone.addColorStop(1, 'rgba(255,175,70,0)');
      c.fillStyle = cone;
      c.beginPath();
      c.moveTo(648, 760);
      c.lineTo(895, 760);
      c.lineTo(980, 1340);
      c.lineTo(240, 1340);
      c.closePath();
      c.fill();

      // Untouched porcelain cup on saucer + subtle cooling steam + folded letter
      angledShadow25D(c, 420, 1165, 92, 18, -28, 0.52);
      c.beginPath();
      c.ellipse(420, 1152, 82, 20, 0, 0, Math.PI * 2);
      fs(c, isNeon ? '#00f5ff' : isFlir ? '#f59e0b' : '#cbd5e1', 4);
      poly(c, [[362, 1058], [478, 1058], [462, 1146], [378, 1146]], isFlir ? '#fef08a' : '#f1f5f9', 4.5);
      c.strokeStyle = styleInk();
      c.lineWidth = 8 * styleLwScale();
      c.beginPath();
      c.arc(482, 1098, 22, -Math.PI * 0.45, Math.PI * 0.45);
      c.stroke();
      c.strokeStyle = isNeon ? '#00f5ff' : isFlir ? '#fef08a' : '#e2e8f0';
      c.lineWidth = 4;
      c.stroke();
      // Subtle fading steam wisp (bright thermal signature in FLIR)
      for (let i = 0; i < 3; i++) {
        const sf = (t * 0.35 + i * 0.33) % 1;
        c.strokeStyle = isNeon
          ? `rgba(0,245,255,${0.42 * (1 - sf)})`
          : isFlir
            ? `rgba(255,176,32,${0.55 * (1 - sf)})`
            : `rgba(255,244,220,${0.32 * (1 - sf)})`;
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(410 + i * 10, 1045 - sf * 110);
        c.quadraticCurveTo(395 + Math.sin(t * 2 + i) * 18, 995 - sf * 120, 428, 940 - sf * 120);
        c.stroke();
      }
      // Folded dispatch envelope with blue emblem seal
      poly(c, [[165, 1155], [310, 1125], [340, 1215], [190, 1245]], isNeon ? '#261447' : isFlir ? '#334155' : '#e2d9c8', 3.6);
      c.fillStyle = b.primary;
      c.fillRect(198, 1152, 34, 22);
    } else if (u < 0.68) {
      // Cut 2: Silhouette at rain-streaked apartment window
      c.fillStyle = isNeon ? '#080216' : isFlir ? '#04070b' : '#070b14';
      c.fillRect(0, 0, SCENE_W, SCENE_H);

      const winX = 140;
      const winY = 440;
      const winW = 800;
      const winH = 880;
      const nightSky = c.createLinearGradient(0, winY, 0, winY + winH);
      if (isNeon) {
        nightSky.addColorStop(0, '#0b0320');
        nightSky.addColorStop(0.65, '#3b0764');
        nightSky.addColorStop(1, '#ff2a85');
      } else if (isFlir) {
        nightSky.addColorStop(0, '#06090e');
        nightSky.addColorStop(0.65, '#111824');
        nightSky.addColorStop(1, '#1a2332');
      } else if (isWarDoc) {
        nightSky.addColorStop(0, '#171b22');
        nightSky.addColorStop(0.65, '#2b313d');
        nightSky.addColorStop(1, '#262b33');
      } else {
        nightSky.addColorStop(0, '#09152a');
        nightSky.addColorStop(0.65, '#192f4d');
        nightSky.addColorStop(1, '#1e293b');
      }
      c.fillStyle = nightSky;
      c.fillRect(winX, winY, winW, winH);

      // Distant city rooftop silhouettes outside window
      for (let i = 0; i < 9; i++) {
        const bx = winX + i * 92;
        const bh = 95 + ((i * 53) % 135);
        poly(
          c,
          [[bx, winY + winH], [bx, winY + winH - bh], [bx + 86, winY + winH - bh], [bx + 86, winY + winH]],
          isNeon ? '#14062b' : isFlir ? '#0b1017' : '#0a101d',
          3,
        );
      }

      // Rain droplets streaking down glass pane
      c.strokeStyle = isNeon ? 'rgba(0,245,255,0.5)' : isFlir ? 'rgba(148,163,184,0.28)' : 'rgba(186,230,253,0.45)';
      c.lineWidth = 2.4;
      for (let i = 0; i < 36; i++) {
        const rx = winX + 20 + ((i * 67) % (winW - 40));
        const ry = winY + ((i * 93 + t * 240) % (winH - 40));
        c.beginPath();
        c.moveTo(rx, ry);
        c.lineTo(rx, ry + 28);
        c.stroke();
      }

      // Person silhouette standing motionless before window (hot amber thermal signature in FLIR)
      const bodyCol = isNeon ? '#0f0424' : isFlir ? '#f59e0b' : '#05080f';
      const headCol = isFlir ? '#fef08a' : bodyCol;
      poly(c, [[395, 1320], [420, 965], [472, 912], [595, 912], [652, 965], [678, 1320]], bodyCol, 4);
      c.beginPath();
      c.arc(535, 845, 58, 0, Math.PI * 2);
      fs(c, headCol, 4);
      // Rim light around head/shoulders
      c.strokeStyle = isNeon ? 'rgba(0,245,255,0.85)' : isFlir ? '#ffffff' : 'rgba(125,211,252,0.65)';
      c.lineWidth = 3.5;
      c.beginPath();
      c.arc(535, 845, 57, Math.PI * 0.9, Math.PI * 1.9);
      c.stroke();

      // Window frame & mullions inked over foreground
      c.strokeStyle = isNeon ? '#1a0a3c' : '#0f172a';
      c.lineWidth = 22;
      c.strokeRect(winX, winY, winW, winH);
      c.lineWidth = 14;
      c.beginPath();
      c.moveTo(CX, winY);
      c.lineTo(CX, winY + winH);
      c.moveTo(winX, winY + 430);
      c.lineTo(winX + winW, winY + 430);
      c.stroke();
    } else {
      // Cut 3: Slow pull-back as horizon flash illuminates the darkened room
      const cu = clamp01((u - 0.68) / 0.32);
      const flash = Math.sin(Math.min(1, cu * 1.35) * Math.PI * 0.65);
      const pull = 1.12 - ease(cu) * 0.18;

      c.save();
      c.translate(CX, CY);
      c.scale(pull, pull);
      c.translate(-CX, -CY);

      c.fillStyle = isNeon ? '#080216' : '#070a11';
      c.fillRect(0, 0, SCENE_W, SCENE_H);

      const winX = 240;
      const winY = 470;
      const winW = 600;
      const winH = 560;
      const skyG = c.createLinearGradient(0, winY, 0, winY + winH);
      skyG.addColorStop(0, isNeon ? '#0b0320' : '#0b1426');
      skyG.addColorStop(1, flash > 0.2 ? (isNeon ? '#00f5ff' : '#fef3c7') : isNeon ? '#280d54' : '#1e293b');
      c.fillStyle = skyG;
      c.fillRect(winX, winY, winW, winH);

      // Distant horizon flash & light spill across floor
      glowAt(c, 620, winY + winH - 35, 580 * (0.4 + flash), isNeon ? '#ff2a85' : '#fde68a', 0.92 * flash);
      glowAt(c, 620, winY + winH - 35, 360 * (0.4 + flash), '#ffffff', 0.85 * flash);

      const spill = c.createLinearGradient(CX, winY + winH, CX - 120, 1520);
      spill.addColorStop(0, isNeon ? `rgba(0,245,255,${0.56 * flash})` : `rgba(254,243,199,${0.56 * flash})`);
      spill.addColorStop(1, 'rgba(254,243,199,0)');
      c.fillStyle = spill;
      c.beginPath();
      c.moveTo(winX, winY + winH);
      c.lineTo(winX + winW, winY + winH);
      c.lineTo(940, 1540);
      c.lineTo(120, 1540);
      c.closePath();
      c.fill();

      // Table & lamp silhouette in lower foreground
      poly(c, [[120, 1260], [520, 1260], [560, 1540], [80, 1540]], isNeon ? '#160934' : '#120d0a', 4);
      c.strokeStyle = isNeon ? '#00f5ff' : INK;
      c.lineWidth = isNeon ? 10 : 18;
      c.strokeRect(winX, winY, winW, winH);
      c.beginPath();
      c.moveTo(CX, winY);
      c.lineTo(CX, winY + winH);
      c.stroke();
      c.restore();
    }
  },
  CUTSCENE_LAST_TRANSMISSION(s) {
    const { c, t, u, stylePreset } = s;
    const b = styleTheme(s, s.b);
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isWarDoc = stylePreset === 'WAR_DOC_MUTED';
    const isFlir = stylePreset === 'FLIR_RECON';
    if (u < 0.35) {
      // Cut 1: Cracked helmet visor & cockpit instrument close-up
      c.fillStyle = isNeon ? '#0b0320' : isFlir ? '#04070b' : '#050811';
      c.fillRect(0, 0, SCENE_W, SCENE_H);
      const alertBlink = Math.sin(t * 11) > 0;
      glowAt(c, 260, 740, 420, isNeon ? '#ff2a85' : alertBlink ? '#ef4444' : '#7f1d1d', alertBlink ? 0.45 : 0.16);
      glowAt(c, 740, 920, 440, b.tracer, 0.25);

      // Pilot flight helmet shell & oxygen mask close-up
      poly(
        c,
        [[210, 1290], [185, 760], [295, 520], [545, 445], [810, 525], [885, 795], [820, 1290]],
        isFlir ? '#f59e0b' : b.armor,
        7,
      );
      poly(c, [[295, 520], [545, 445], [760, 505], [640, 650], [275, 680]], isFlir ? '#fef08a' : b.armorHighlight, 4);

      // Cracked stealth visor with radial spiderweb fracture lines
      const vg = c.createLinearGradient(250, 620, 820, 980);
      if (isNeon) {
        vg.addColorStop(0, '#1e0a42');
        vg.addColorStop(0.5, '#00f5ff');
        vg.addColorStop(1, '#ff2a85');
      } else {
        vg.addColorStop(0, '#1e293b');
        vg.addColorStop(0.5, isFlir ? '#ffb020' : '#b45309');
        vg.addColorStop(1, '#0f172a');
      }
      c.beginPath();
      c.roundRect(245, 625, 595, 345, 95);
      fs(c, isNeon ? '#00f5ff' : '#92400e', 6);
      c.fillStyle = vg;
      c.fill();
      c.stroke();

      // Visor HUD glare & cracked glass spiderweb centered right
      glowAt(c, 690, 765, 160, isNeon ? '#00f5ff' : '#fbbf24', 0.45);
      c.strokeStyle = isNeon ? '#ffffff' : '#e2e8f0';
      c.lineWidth = 3.5;
      const fx = 660;
      const fy = 775;
      for (const [dx, dy] of [[-190, -110], [-235, 25], [-145, 130], [115, -105], [140, 95], [25, 155]] as const) {
        c.beginPath();
        c.moveTo(fx, fy);
        c.lineTo(fx + dx * 0.45, fy + dy * 0.52);
        c.lineTo(fx + dx, fy + dy);
        c.stroke();
      }
      // Oxygen respirator mask & braided hose
      poly(c, [[380, 945], [705, 945], [645, 1210], [435, 1210]], isNeon ? '#160934' : isFlir ? '#f59e0b' : '#1e293b', 5.5);
      rrect(c, 470, 1185, 140, 165, 22, isNeon ? '#0b0320' : isFlir ? '#b45309' : '#0f172a', 5);
    } else if (u < 0.7) {
      // Cut 2: Pulsing radio waveform oscilloscope
      c.fillStyle = isNeon ? '#0b0320' : '#070b12';
      c.fillRect(0, 0, SCENE_W, SCENE_H);
      rrect(c, 74, 480, 932, 860, 26, isNeon ? '#1e0a42' : '#1c2432', 7);
      rrect(c, 110, 520, 860, 520, 18, isNeon ? '#080218' : isFlir ? '#04080d' : '#04120c', 6);

      const scopeCol = isNeon ? '#00f5ff' : isFlir || isWarDoc ? '#ffb020' : '#4ade80';
      const gridCol = isNeon ? 'rgba(255,42,133,0.22)' : isFlir || isWarDoc ? 'rgba(255,176,32,0.18)' : 'rgba(34,197,94,0.18)';

      // Subtle CRT grid
      c.strokeStyle = gridCol;
      c.lineWidth = 2;
      for (let x = 160; x < 940; x += 80) {
        c.beginPath();
        c.moveTo(x, 535);
        c.lineTo(x, 1025);
        c.stroke();
      }
      for (let y = 580; y < 1010; y += 72) {
        c.beginPath();
        c.moveTo(125, y);
        c.lineTo(955, y);
        c.stroke();
      }

      // Live pulsing voice/carrier waveform
      const cu = clamp01((u - 0.35) / 0.35);
      const decay = 1 - cu * 0.35;
      glowAt(c, CX, 780, 320, scopeCol, 0.24 * decay);
      c.strokeStyle = scopeCol;
      c.lineWidth = 6;
      c.beginPath();
      for (let x = 132; x <= 948; x += 12) {
        const k = (x - 132) / 816;
        const env = Math.sin(k * Math.PI) * decay;
        const wave =
          Math.sin(k * 26 + t * 18) * 105 * env +
          Math.sin(k * 64 - t * 32) * 44 * env;
        const y = 780 + wave;
        if (x === 132) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();

      // Brushed metal radio controls & blinking TX lamp
      for (let i = 0; i < 4; i++) {
        const kx = 215 + i * 165;
        c.beginPath();
        c.arc(kx, 1190, 52, 0, Math.PI * 2);
        fs(c, isNeon ? '#261447' : '#334155', 5);
        c.beginPath();
        c.arc(kx, 1190, 34, 0, Math.PI * 2);
        fs(c, isNeon ? '#00f5ff' : '#475569', 3);
      }
      const txOn = Math.sin(t * 14) > 0;
      const txCol = isNeon ? '#ff2a85' : isFlir ? '#fef08a' : '#ef4444';
      c.beginPath();
      c.arc(875, 1190, 26, 0, Math.PI * 2);
      fs(c, txOn ? txCol : '#450a0a', 4);
      if (txOn) glowAt(c, 875, 1190, 88, txCol, 0.65);
    } else {
      // Cut 3: Radar blip fading & dissolving into CRT static snow
      const cu = clamp01((u - 0.7) / 0.3);
      c.fillStyle = isNeon ? '#0b0320' : '#04080e';
      c.fillRect(0, 0, SCENE_W, SCENE_H);

      const radarStroke = isNeon ? 'rgba(0,245,255,0.34)' : isFlir || isWarDoc ? 'rgba(255,176,32,0.28)' : 'rgba(34,197,94,0.28)';
      const sweepCol = isNeon ? 'rgba(255,42,133,0.75)' : isFlir || isWarDoc ? 'rgba(255,176,32,0.72)' : 'rgba(74,222,128,0.65)';

      // Circular radar bezel
      c.beginPath();
      c.arc(CX, CY, 425, 0, Math.PI * 2);
      fs(c, isNeon ? '#100426' : isFlir ? '#040910' : '#03120b', 10);

      for (const rad of [110, 220, 330, 410]) {
        c.strokeStyle = radarStroke;
        c.lineWidth = 2.5;
        c.beginPath();
        c.arc(CX, CY, rad, 0, Math.PI * 2);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(CX - 410, CY);
      c.lineTo(CX + 410, CY);
      c.moveTo(CX, CY - 410);
      c.lineTo(CX, CY + 410);
      c.stroke();

      // Radar sweep arm
      const sw = t * 2.6;
      c.strokeStyle = sweepCol;
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(CX, CY);
      c.lineTo(CX + Math.cos(sw) * 415, CY + Math.sin(sw) * 415);
      c.stroke();

      // Fading friendly contact blip turning into static interference
      const blipAlpha = Math.max(0, 1 - cu * 1.45);
      if (blipAlpha > 0.02) {
        const bx = CX + 175;
        const by = CY - 145;
        glowAt(c, bx, by, 54, b.highlight, blipAlpha * 0.8);
        c.fillStyle = withAlpha(isNeon ? '#00f5ff' : isFlir ? '#fef08a' : '#86efac', blipAlpha);
        c.beginPath();
        c.arc(bx, by, 12, 0, Math.PI * 2);
        c.fill();
      }

      // Increasing CRT static snow inside bezel
      const snowDensity = Math.round(cu * 240);
      c.save();
      c.beginPath();
      c.arc(CX, CY, 418, 0, Math.PI * 2);
      c.clip();
      for (let i = 0; i < snowDensity; i++) {
        const sx = CX - 420 + ((i * 193 + Math.floor(t * 60) * 71) % 840);
        const sy = CY - 420 + ((i * 257 + Math.floor(t * 60) * 113) % 840);
        c.fillStyle = isNeon
          ? `rgba(0,245,255,${0.18 + ((i * 13) % 5) * 0.14})`
          : `rgba(226,232,240,${0.18 + ((i * 13) % 5) * 0.14})`;
        c.fillRect(sx, sy, 10 + (i % 4) * 8, 4);
      }
      c.restore();
    }
  },
  LIFE_MORNING_COOKING(s) {
    const { c, t, u, stylePreset } = s;
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isWarDoc = stylePreset === 'WAR_DOC_MUTED';
    const isFlir = stylePreset === 'FLIR_RECON';
    const ink = isNeon ? '#00f5ff' : styleInk();

    // Warm morning kitchen backdrop + tile backsplash
    const wallG = c.createLinearGradient(0, 0, 0, SCENE_H);
    if (isNeon) {
      wallG.addColorStop(0, '#0b0320');
      wallG.addColorStop(0.6, '#1a0938');
      wallG.addColorStop(1, '#0d0424');
    } else if (isFlir) {
      wallG.addColorStop(0, '#05080d');
      wallG.addColorStop(0.65, '#0b121c');
      wallG.addColorStop(1, '#04060a');
    } else if (isWarDoc) {
      wallG.addColorStop(0, '#444b52');
      wallG.addColorStop(0.65, '#333940');
      wallG.addColorStop(1, '#1e2228');
    } else {
      wallG.addColorStop(0, '#f5d7ad');
      wallG.addColorStop(0.55, '#e8be8c');
      wallG.addColorStop(1, '#5a4332');
    }
    c.fillStyle = wallG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Subtle tile backsplash grid behind stove
    c.strokeStyle = isNeon
      ? 'rgba(0,245,255,0.16)'
      : isFlir
        ? 'rgba(148,163,184,0.12)'
        : 'rgba(120,84,54,0.18)';
    c.lineWidth = 2;
    for (let tx = 80; tx <= SCENE_W - 80; tx += 76) {
      c.beginPath();
      c.moveTo(tx, 610);
      c.lineTo(tx, 1020);
      c.stroke();
    }
    for (let ty = 610; ty <= 1020; ty += 68) {
      c.beginPath();
      c.moveTo(80, ty);
      c.lineTo(SCENE_W - 80, ty);
      c.stroke();
    }

    // Morning kitchen window (left) + warm sunbeam cone
    rrect(c, 92, 340, 290, 410, 10, isNeon ? '#14062b' : isFlir ? '#0b131f' : '#fdf0d5', 5);
    c.fillStyle = isNeon ? '#ff2a85' : isFlir ? '#1e293b' : '#ffe8b0';
    c.fillRect(108, 356, 258, 378);
    // Window crossbars
    c.fillStyle = isNeon ? '#1e0a42' : isFlir ? '#0f172a' : '#5e4430';
    c.fillRect(232, 356, 12, 378);
    c.fillRect(108, 536, 258, 12);

    // Volumetric morning sunbeam ray across kitchen
    const sunG = c.createLinearGradient(140, 380, 920, 1340);
    sunG.addColorStop(0, isNeon ? 'rgba(255,42,133,0.22)' : isFlir ? 'rgba(255,176,32,0.12)' : 'rgba(255,236,178,0.34)');
    sunG.addColorStop(0.7, isNeon ? 'rgba(0,245,255,0.06)' : 'rgba(255,220,150,0.08)');
    sunG.addColorStop(1, 'rgba(255,220,150,0)');
    c.fillStyle = sunG;
    c.beginPath();
    c.moveTo(108, 356);
    c.lineTo(366, 356);
    c.lineTo(1040, 1340);
    c.lineTo(520, 1460);
    c.closePath();
    c.fill();

    // Floating illuminated dust motes in morning sunbeam
    for (let i = 0; i < 20; i++) {
      const mx = 190 + ((i * 113 + t * 14) % 690);
      const my = 440 + ((i * 89 + Math.sin(t * 1.4 + i) * 32) % 720);
      c.fillStyle = isNeon ? 'rgba(0,245,255,0.36)' : 'rgba(255,244,210,0.42)';
      c.beginPath();
      c.arc(mx, my, 2 + (i % 3) * 1.1, 0, Math.PI * 2);
      c.fill();
    }

    // Kitchen upper shelf + spice jars
    rrect(c, 450, 520, 520, 22, 6, isNeon ? '#1e0a42' : isFlir ? '#1e293b' : '#6c4932', 4);
    for (let j = 0; j < 5; j++) {
      const jx = 490 + j * 94;
      const jCol = isFlir ? '#334155' : ['#d97706', '#dc2626', '#16a34a', '#ca8a04', '#ea580c'][j];
      rrect(c, jx, 454, 48, 64, 8, jCol, 3);
      rrect(c, jx + 6, 442, 36, 12, 3, isNeon ? '#00f5ff' : '#d6d3d1', 2.5);
    }

    // Kitchen floor + counter cabinet
    c.fillStyle = isNeon ? '#12052c' : isFlir ? '#070b11' : isWarDoc ? '#26292e' : '#73533d';
    c.fillRect(0, 1280, SCENE_W, 640);
    // Countertop & stove body
    angledShadow25D(c, 710, 1296, 285, 28, -32, 0.42);
    rrect(c, 420, 1005, 580, 285, 10, isNeon ? '#190836' : isFlir ? '#131b26' : '#a88464', 5);
    c.fillStyle = isNeon ? '#26114d' : isFlir ? '#1e293b' : '#d4c3b0';
    c.fillRect(408, 990, 604, 24);
    c.strokeStyle = ink;
    c.lineWidth = 4 * styleLwScale();
    c.strokeRect(408, 990, 604, 24);

    // Gas stove base + glowing blue/thermal burner ring
    rrect(c, 535, 962, 270, 28, 6, isNeon ? '#0f0524' : '#27303d', 3.5);
    const flameFlicker = 0.86 + Math.sin(t * 24) * 0.14;
    glowAt(c, 670, 956, 75, isFlir ? '#ffb020' : '#38bdf8', 0.55 * flameFlicker);
    for (let f = -3; f <= 3; f++) {
      c.fillStyle = isFlir ? '#fef08a' : isNeon ? '#00f5ff' : '#60a5fa';
      c.beginPath();
      c.ellipse(670 + f * 18, 954, 6, 11 * flameFlicker, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Cooking pan / tawa slightly bobbing during stir
    const stirCycle = t * 4.4;
    const stirX = Math.cos(stirCycle) * 16;
    const stirY = Math.sin(stirCycle * 2) * 3.5;
    c.save();
    c.translate(670 + stirX * 0.18, 944 + stirY * 0.2);
    rrect(c, -94, -18, 188, 28, 10, isFlir ? '#f59e0b' : '#1f2937', 4);
    rrect(c, -172, -16, 82, 11, 5, '#111827', 3); // pan handle
    // Simmering golden curry / veggies inside pan
    c.fillStyle = isFlir ? '#fef08a' : '#f59e0b';
    c.beginPath();
    c.ellipse(0, -18, 72, 11, 0, 0, Math.PI * 2);
    c.fill();
    // Wooden spatula stirring inside the pan
    c.strokeStyle = isNeon ? '#ff2a85' : '#b45309';
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(stirX * 0.8, -18);
    c.lineTo(-108 + stirX * 0.35, -72 + stirY);
    c.stroke();
    c.restore();

    // Secondary follow-through motion: curling rising cooking steam ribbons
    for (let st = 0; st < 7; st++) {
      const sp = (t * 0.65 + st * 0.145) % 1;
      const baseSx = 620 + st * 17;
      const sy = lerp(924, 610, sp);
      const sx = baseSx + Math.sin(t * 2.8 + st * 1.4 + sp * 5) * (14 + sp * 28);
      const alpha = Math.sin(sp * Math.PI) * (isFlir ? 0.45 : 0.36);
      c.fillStyle = isNeon
        ? `rgba(0,245,255,${alpha})`
        : isFlir
          ? `rgba(255,176,32,${alpha})`
          : `rgba(255,248,236,${alpha})`;
      c.beginPath();
      c.arc(sx, sy, 12 + sp * 28, 0, Math.PI * 2);
      c.fill();
    }

    // 3-joint articulated cook standing left of stove stirring & breathing smoothly
    const cookScale = 3.25;
    const armReachX = 28 + Math.cos(stirCycle) * 7;
    const armReachY = -20 + Math.sin(stirCycle * 2) * 3.5;
    articulatedPerson25D(s, {
      x: 345,
      y: 1320,
      scale: cookScale,
      phase: u * 2,
      walkSpeed: 0,
      torsoTilt: 0.08 + Math.sin(stirCycle) * 0.035,
      torsoColor: isNeon ? '#ff2a85' : '#3b82f6',
      pantsColor: '#1e293b',
      apronColor: isNeon ? '#14062b' : '#f8fafc',
      frontArmTarget: [armReachX, armReachY],
      backArmTarget: [20, -14],
      headTilt: 0.12 + Math.sin(t * 1.7) * 0.04,
    });
  },
  LIFE_LAUNDRY_WASH(s) {
    const { c, t, u, stylePreset } = s;
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isWarDoc = stylePreset === 'WAR_DOC_MUTED';
    const isFlir = stylePreset === 'FLIR_RECON';
    const ink = isNeon ? '#00f5ff' : styleInk();

    // Sunny courtyard sky + sunlit terrace tiles
    backdrop(s, 0.56);
    clouds(s, 310, 5, 0.22);
    mountains(s, 960, isWarDoc ? '#58626e' : '#7b8fa3', 140, 1.9, false);

    // Neighboring apartment balcony walls behind courtyard
    rrect(c, 50, 620, 290, 420, 6, isNeon ? '#15062d' : isFlir ? '#0f172a' : '#d6c3a8', 4);
    rrect(c, 740, 640, 290, 400, 6, isNeon ? '#1a0836' : isFlir ? '#131d2c' : '#cbb496', 4);

    // Courtyard stone ground
    ground(s, 1020, 0.05);
    c.strokeStyle = 'rgba(0,0,0,0.12)';
    c.lineWidth = 2;
    for (let gy = 1080; gy < SCENE_H; gy += 90) {
      c.beginPath();
      c.moveTo(0, gy);
      c.lineTo(SCENE_W, gy);
      c.stroke();
    }

    // Steel laundry poles left and right
    for (const px of [120, 960]) {
      angledShadow25D(c, px + 18, 1260, 46, 12, -25, 0.35);
      rrect(c, px - 10, 690, 20, 570, 5, isNeon ? '#26114d' : isFlir ? '#334155' : '#64748b', 4);
    }

    // Secondary breeze motion: swaying clotheslines + hanging garments billowing cleanly
    const breeze = (x: number, amp: number) => Math.sin(t * 2.9 + x * 0.011) * amp + Math.cos(t * 1.4 + x * 0.006) * amp * 0.4;
    for (const row of [0, 1]) {
      const lyBase = row === 0 ? 745 : 855;
      c.strokeStyle = ink;
      c.lineWidth = 4;
      c.beginPath();
      for (let x = 120; x <= 960; x += 24) {
        const sag = Math.sin(((x - 120) / 840) * Math.PI) * 32;
        const wy = lyBase + sag + breeze(x, 6);
        if (x === 120) c.moveTo(x, wy);
        else c.lineTo(x, wy);
      }
      c.stroke();

      const items = row === 0 ? [220, 390, 580, 770] : [290, 680, 840];
      const colors = row === 0 ? ['#f8fafc', '#38bdf8', '#f59e0b', '#fb7185'] : ['#a7f3d0', '#fef08a', '#c4b5fd'];
      items.forEach((ix, idx) => {
        const sag = Math.sin(((ix - 120) / 840) * Math.PI) * 32;
        const topY = lyBase + sag + breeze(ix, 6);
        const sway = breeze(ix + idx * 40, 22);
        const col = isFlir ? '#64748b' : isNeon ? (idx % 2 === 0 ? '#00f5ff' : '#ff2a85') : colors[idx];
        const w = idx === 2 && row === 0 ? 132 : 84;
        const h = idx === 2 && row === 0 ? 156 : 112;
        poly(
          c,
          [
            [ix - w * 0.5, topY],
            [ix + w * 0.5, topY],
            [ix + w * 0.5 + sway, topY + h],
            [ix - w * 0.5 + sway * 0.85, topY + h],
          ],
          col,
          3.2,
        );
        // Clothespins
        rrect(c, ix - w * 0.38, topY - 12, 8, 16, 2, '#92400e', 2);
        rrect(c, ix + w * 0.3, topY - 12, 8, 16, 2, '#92400e', 2);
      });
    }

    // Water wash bucket + concentric liquid surface ripples + falling droplets
    const bx = 715;
    const by = 1325;
    angledShadow25D(c, bx, by + 48, 86, 20, -24, 0.45);
    poly(c, [[bx - 74, by - 30], [bx + 74, by - 30], [bx + 56, by + 48], [bx - 56, by + 48]], isNeon ? '#ff2a85' : isFlir ? '#475569' : '#0284c7', 4.5);
    c.fillStyle = isFlir ? '#94a3b8' : '#38bdf8';
    c.beginPath();
    c.ellipse(bx, by - 30, 72, 16, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 3;
    c.stroke();

    // Expanding liquid ripples inside bucket
    for (let rp = 0; rp < 3; rp++) {
      const rPhase = (t * 0.9 + rp * 0.33) % 1;
      c.strokeStyle = `rgba(255,255,255,${(1 - rPhase) * 0.72})`;
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(bx, by - 30, 12 + rPhase * 52, 3 + rPhase * 10, 0, 0, Math.PI * 2);
      c.stroke();
    }
    // Dripping water drops off hung laundry down into courtyard
    for (let dr = 0; dr < 4; dr++) {
      const dp = (t * 1.15 + dr * 0.25) % 1;
      const dx = 580 + dr * 58;
      const dy = lerp(930, 1290, dp * dp);
      c.fillStyle = isNeon ? '#00f5ff' : 'rgba(186,230,253,0.85)';
      c.beginPath();
      c.ellipse(dx, dy, 3.5, 7, 0, 0, Math.PI * 2);
      c.fill();
    }

    // 3-joint articulated person hanging/adjusting wet garment onto the line
    const reachWave = springWave(t * 2.1);
    const liftY = -36 - reachWave * 16;
    articulatedPerson25D(s, {
      x: 470,
      y: 1350,
      scale: 3.15,
      phase: u * 2.5,
      walkSpeed: 0,
      torsoTilt: -0.04 + reachWave * 0.05,
      torsoColor: isNeon ? '#00f5ff' : '#ec4899',
      pantsColor: '#334155',
      frontArmTarget: [24, liftY],
      backArmTarget: [16, liftY + 6],
      headTilt: -0.14 + reachWave * 0.04,
      squat: Math.max(0, -reachWave) * 0.35,
    });
  },
  LIFE_HOUSE_CLEANING(s) {
    const { c, t, u, stylePreset } = s;
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isWarDoc = stylePreset === 'WAR_DOC_MUTED';
    const isFlir = stylePreset === 'FLIR_RECON';
    const ink = isNeon ? '#00f5ff' : styleInk();

    // Living room walls & wooden plank floor
    c.fillStyle = isNeon ? '#0d0424' : isFlir ? '#05080d' : isWarDoc ? '#2f353d' : '#efe3ce';
    c.fillRect(0, 0, SCENE_W, 1140);
    c.fillStyle = isNeon ? '#160738' : isFlir ? '#090e15' : isWarDoc ? '#21252b' : '#9c6f44';
    c.fillRect(0, 1140, SCENE_W, SCENE_H - 1140);

    // Floor plank perspective lines
    c.strokeStyle = isNeon ? 'rgba(0,245,255,0.18)' : 'rgba(40,22,8,0.22)';
    c.lineWidth = 2.5;
    for (let px = -300; px <= SCENE_W + 300; px += 140) {
      c.beginPath();
      c.moveTo(CX + (px - CX) * 0.45, 1140);
      c.lineTo(px, SCENE_H);
      c.stroke();
    }

    // Living room window casting sunlit beam across room
    rrect(c, 690, 360, 300, 420, 8, isNeon ? '#1e0a42' : isFlir ? '#0f172a' : '#d8f3dc', 5);
    c.fillStyle = isNeon ? '#ff2a85' : isFlir ? '#1e293b' : '#fef3c7';
    c.fillRect(706, 376, 268, 388);
    const beamG = c.createLinearGradient(840, 380, 260, 1380);
    beamG.addColorStop(0, isNeon ? 'rgba(0,245,255,0.24)' : isFlir ? 'rgba(255,176,32,0.14)' : 'rgba(255,245,204,0.34)');
    beamG.addColorStop(1, 'rgba(255,245,204,0)');
    c.fillStyle = beamG;
    c.beginPath();
    c.moveTo(706, 376);
    c.lineTo(974, 376);
    c.lineTo(560, 1420);
    c.lineTo(120, 1320);
    c.closePath();
    c.fill();

    // Living room sofa + framed wall art + potted indoor plant
    rrect(c, 220, 490, 210, 160, 6, isNeon ? '#14062b' : '#f8fafc', 4);
    rrect(c, 240, 510, 170, 120, 4, isNeon ? '#ff2a85' : isFlir ? '#334155' : '#60a5fa', 2);

    // Sofa
    angledShadow25D(c, 290, 1165, 220, 24, 24, 0.35);
    rrect(c, 84, 920, 400, 225, 18, isNeon ? '#26114d' : isFlir ? '#1e293b' : '#475569', 5);
    rrect(c, 118, 1020, 332, 65, 12, isNeon ? '#190836' : isFlir ? '#334155' : '#64748b', 3.5);

    // Potted plant gently swaying in breeze
    rrect(c, 855, 1030, 74, 96, 8, isNeon ? '#ff2a85' : isFlir ? '#334155' : '#b45309', 4);
    for (let lf = -2; lf <= 2; lf++) {
      const sway = Math.sin(t * 2.1 + lf) * 10;
      c.fillStyle = isFlir ? '#64748b' : isNeon ? '#00f5ff' : '#16a34a';
      c.beginPath();
      c.ellipse(892 + lf * 20 + sway * 0.5, 965 - Math.abs(lf) * 12, 16, 48, lf * 0.32 + sway * 0.008, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = ink;
      c.lineWidth = 2.5;
      c.stroke();
    }

    // Sweeping broom/mop motion + glistening cleaned floor arc + trailing dust puffs
    const sweepWave = springWave(t * 3.1);
    const mopX = 635 + sweepWave * 125;
    const mopY = 1358 + Math.abs(sweepWave) * 12;

    // Fresh mopped glossy floor streak
    c.fillStyle = isNeon ? 'rgba(0,245,255,0.22)' : 'rgba(255,255,255,0.22)';
    c.beginPath();
    c.ellipse(635, 1365, 175, 24, 0, 0, Math.PI * 2);
    c.fill();

    // Secondary floating dust puffs kicked up around broom head
    for (let d = 0; d < 6; d++) {
      const dp = (t * 1.4 + d * 0.16) % 1;
      const dx = mopX - sweepWave * 45 + (d - 2.5) * 18;
      const dy = mopY - dp * 78;
      c.fillStyle = `rgba(255,244,214,${(1 - dp) * 0.42})`;
      c.beginPath();
      c.arc(dx, dy, 6 + dp * 14, 0, Math.PI * 2);
      c.fill();
    }

    // Articulated person gripping & pushing sweeping broom/mop
    const handleTopX = 525 + sweepWave * 28;
    const handleTopY = 1095;
    articulatedPerson25D(s, {
      x: 500 + sweepWave * 12,
      y: 1355,
      scale: 3.15,
      phase: u * 2,
      walkSpeed: 0,
      torsoTilt: 0.14 + sweepWave * 0.07,
      torsoColor: isNeon ? '#00f5ff' : '#f59e0b',
      pantsColor: '#1e293b',
      frontArmTarget: [14 + sweepWave * 9, -22],
      backArmTarget: [8 + sweepWave * 6, -34],
      headTilt: 0.1 + sweepWave * 0.04,
      squat: 0.16 + Math.abs(sweepWave) * 0.1,
    });

    // Draw broom/mop shaft & head cleanly aligned to hands + floor
    c.strokeStyle = isNeon ? '#ff2a85' : '#78350f';
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(handleTopX - 24, handleTopY - 62);
    c.lineTo(mopX, mopY);
    c.stroke();
    rrect(c, mopX - 44, mopY - 12, 88, 22, 6, isFlir ? '#fbbf24' : '#e2e8f0', 3.5);
  },
  LIFE_DELHI_STREET_COMMUTE(s) {
    const { c, t, u, stylePreset } = s;
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isWarDoc = stylePreset === 'WAR_DOC_MUTED';
    const isFlir = stylePreset === 'FLIR_RECON';
    const ink = isNeon ? '#00f5ff' : styleInk();

    // Warm hazy Delhi morning sky + distant elevated metro viaduct (0.4x parallax)
    backdrop(s, 0.56);
    glowAt(c, 820, 420, 360, isNeon ? '#ff2a85' : isFlir ? '#ffb020' : '#fcd34d', 0.45);
    clouds(s, 270, 4, 0.14);

    // Distant elevated Delhi Metro concrete viaduct & gliding metro train
    rrect(c, -20, 740, SCENE_W + 40, 42, 0, isNeon ? '#1e0a42' : isFlir ? '#1e293b' : '#94a3b8', 3.5);
    for (const px of [180, 540, 900]) {
      rrect(c, px - 22, 782, 44, 260, 4, isNeon ? '#14062b' : isFlir ? '#0f172a' : '#64748b', 3);
    }
    const metroX = ((t * 210) % (SCENE_W + 640)) - 340;
    rrect(c, metroX, 688, 360, 52, 10, isFlir ? '#cbd5e1' : '#e2e8f0', 3.5);
    c.fillStyle = isNeon ? '#00f5ff' : '#2563eb';
    c.fillRect(metroX + 12, 706, 336, 12);

    // Streetfront shops & roadside trees
    for (let i = 0; i < 6; i++) {
      const sx = 20 + i * 185;
      rrect(c, sx, 845, 168, 220, 4, isNeon ? '#190836' : isFlir ? '#0f172a' : '#d6b899', 4);
      // Striped shop awnings
      poly(
        c,
        [[sx - 8, 935], [sx + 176, 935], [sx + 188, 972], [sx - 18, 972]],
        isNeon ? (i % 2 === 0 ? '#00f5ff' : '#ff2a85') : isFlir ? '#334155' : i % 2 === 0 ? '#ea580c' : '#0284c7',
        3,
      );
    }

    // Overhead sagging utility wires
    c.strokeStyle = ink;
    c.lineWidth = 2.5;
    for (let w = 0; w < 3; w++) {
      c.beginPath();
      c.moveTo(0, 590 + w * 24);
      c.quadraticCurveTo(CX, 650 + w * 24 + Math.sin(t * 2 + w) * 5, SCENE_W, 595 + w * 24);
      c.stroke();
    }

    // Asphalt avenue & zebra crosswalk
    roadBand(s, 1060, 540);
    c.fillStyle = isNeon ? 'rgba(0,245,255,0.65)' : 'rgba(248,250,252,0.82)';
    for (let z = 0; z < 6; z++) {
      rrect(c, 420, 1110 + z * 78, 180, 38, 4, isFlir ? '#64748b' : '#f1f5f9', 2);
    }

    // Articulated morning commuters walking briskly across crosswalk & sidewalk
    const ped1X = (210 + t * 68) % (SCENE_W + 120) - 60;
    const ped2X = SCENE_W + 60 - ((150 + t * 54) % (SCENE_W + 120));
    articulatedPerson25D(s, {
      x: ped1X,
      y: 1125,
      scale: 2.05,
      phase: 0.4,
      walkSpeed: 6.2,
      torsoColor: isNeon ? '#00f5ff' : '#f97316',
      pantsColor: '#1e293b',
      backArmTarget: [-10, -4],
    });
    articulatedPerson25D(s, {
      x: ped2X,
      y: 1175,
      scale: 2.25,
      phase: 2.1,
      flip: true,
      walkSpeed: 5.5,
      torsoColor: isNeon ? '#ff2a85' : '#0ea5e9',
      pantsColor: '#334155',
    });

    // Rolling auto-rickshaw #1 (iconic green & yellow body with spring bob & spinning spoked wheels)
    const drawAuto = (ax: number, ay: number, scale: number, dir: number, ph: number) => {
      const bob = Math.sin(t * 14 + ph) * 2.8;
      c.save();
      c.translate(ax, ay + bob);
      c.scale(dir * scale, scale);
      angledShadow25D(c, 0, 54, 108, 18, -18 * dir, 0.46);
      // Trailing warm exhaust/dust puffs behind tailpipe
      for (let ex = 0; ex < 4; ex++) {
        const ep = (t * 2.1 + ex * 0.25 + ph) % 1;
        c.fillStyle = `rgba(214,211,209,${(1 - ep) * 0.45})`;
        c.beginPath();
        c.arc(-84 - ep * 85, 34 - ep * 24, 9 + ep * 18, 0, Math.PI * 2);
        c.fill();
      }
      // Yellow canopy + green lower cab body
      poly(c, [[-76, -54], [48, -54], [74, -6], [-72, -6]], isFlir ? '#f59e0b' : isNeon ? '#00f5ff' : '#facc15', 4);
      poly(c, [[-82, -6], [86, -6], [88, 36], [-80, 36]], isFlir ? '#d97706' : isNeon ? '#ff2a85' : '#16a34a', 4);
      // Windshield + glowing warm headlight
      poly(c, [[38, -48], [62, -8], [40, -8]], '#1e293b', 2.5);
      glowAt(c, 92, 16, 46, isFlir ? '#fef08a' : '#fde047', 0.55);
      // Spinning front & rear wheels
      for (const wx of [-46, 56]) {
        c.save();
        c.translate(wx, 38);
        c.rotate(t * 11 * dir);
        c.beginPath();
        c.arc(0, 0, 22, 0, Math.PI * 2);
        fs(c, '#111827', 3.5);
        c.strokeStyle = '#94a3b8';
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(-14, 0);
        c.lineTo(14, 0);
        c.moveTo(0, -14);
        c.lineTo(0, 14);
        c.stroke();
        c.restore();
      }
      c.restore();
    };

    const auto1X = ((220 + t * 185) % (SCENE_W + 420)) - 210;
    const auto2X = SCENE_W + 210 - ((110 + t * 150) % (SCENE_W + 420));
    drawAuto(auto1X, 1280, 1.35, 1, 0);
    drawAuto(auto2X, 1445, 1.55, -1, 1.8);

    // Commuter motor-scooter weaving smoothly alongside the rickshaws
    const scootX = ((40 + t * 245) % (SCENE_W + 320)) - 160;
    const scootBob = Math.sin(t * 16 + 0.7) * 2.5;
    c.save();
    c.translate(scootX, 1355 + scootBob);
    angledShadow25D(c, 0, 34, 62, 11, -12, 0.42);
    for (const wx of [-34, 34]) {
      c.save();
      c.translate(wx, 24);
      c.rotate(t * 15);
      c.beginPath();
      c.arc(0, 0, 15, 0, Math.PI * 2);
      fs(c, '#111827', 3);
      c.strokeStyle = '#cbd5e1';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-10, 0);
      c.lineTo(10, 0);
      c.stroke();
      c.restore();
    }
    poly(c, [[-44, 6], [30, 12], [44, -22], [28, -28], [16, 4], [-36, -6]], isFlir ? '#f59e0b' : isNeon ? '#00f5ff' : '#38bdf8', 3.2);
    // Rider leaning slightly into motion
    articulatedPerson25D(s, {
      x: -4,
      y: 2,
      scale: 1.5,
      phase: 0.7,
      walkSpeed: 0,
      torsoTilt: 0.22,
      torsoColor: isNeon ? '#ff2a85' : '#e11d48',
      pantsColor: '#1e293b',
      frontArmTarget: [28, -28],
      backArmTarget: [24, -26],
      squat: 0.55,
    });
    c.restore();

    // Foreground commuter stepping off curb (keeps foreground clear of caption bar zone)
    articulatedPerson25D(s, {
      x: 185 + Math.sin(u * Math.PI) * 75,
      y: 1390,
      scale: 2.8,
      phase: 1.2,
      walkSpeed: 5.2,
      torsoColor: isWarDoc ? '#64748b' : '#eab308',
      pantsColor: '#1e293b',
    });
  },
  COVERT_OPS_WAR_ROOM(s) {
    const { c, t, b } = s;
    warBase(s);
    // Back-wall tactical radar & telemetry screens with crisp directional rim highlights
    rrect(c, 150, 350, 780, 320, 10, '#08121E', 5);
    drawRimStroke(c, [[156, 352], [924, 352]], 'rgba(44, 232, 245, 0.55)', 1.8);
    c.strokeStyle = 'rgba(44, 232, 245, 0.35)';
    c.lineWidth = 2;
    c.strokeRect(168, 368, 744, 284);
    // Live radar ring + sweep on wall display (#2CE8F5 friendly/tech)
    const rCx = 360;
    const rCy = 510;
    for (const rad of [46, 86, 122]) {
      c.strokeStyle = 'rgba(44, 232, 245, 0.28)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(rCx, rCy, rad, 0, Math.PI * 2);
      c.stroke();
    }
    const swAng = t * 2.1;
    c.strokeStyle = '#2CE8F5';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(rCx, rCy);
    c.lineTo(rCx + Math.cos(swAng) * 122, rCy + Math.sin(swAng) * 122);
    c.stroke();
    // Pulsing target blips (disciplined cyan / crimson / amber)
    for (const [bx, by, col] of [[rCx + 52, rCy - 40, '#E23E3E'], [rCx - 64, rCy + 34, '#2CE8F5'], [rCx + 24, rCy + 64, '#F5C542']] as const) {
      c.fillStyle = col;
      c.beginPath();
      c.arc(bx, by, 6 + Math.sin(t * 7) * 2, 0, Math.PI * 2);
      c.fill();
    }
    // Right monitor telemetry bars
    for (let row = 0; row < 5; row++) {
      const bw = 140 + Math.sin(t * 2 + row * 1.4) * 55;
      c.fillStyle = row % 2 === 0 ? '#2CE8F5' : row === 1 ? '#F5C542' : '#E23E3E';
      c.fillRect(545, 405 + row * 44, bw, 18);
      c.fillStyle = 'rgba(208, 224, 240, 0.2)';
      c.fillRect(545, 428 + row * 44, 260, 4);
    }
    // Flanking command officers stand BEHIND the situation table rim (proper 2.5D depth)
    articulatedPerson25D(s, {
      x: 290,
      y: 1188 + Math.sin(t * 2.1) * 2.5,
      scale: 2.35,
      phase: t * 1.1 + 0.4,
      walkSpeed: 0,
      torsoTilt: 0.08 + Math.sin(t * 1.5) * 0.02,
      torsoColor: shadeHex(b.armor, -0.15),
      pantsColor: '#111827',
      frontArmTarget: [28 + Math.sin(t * 2.0) * 6, -22 + Math.sin(t * 2.4) * 8],
      backArmTarget: [-10, -8],
      headTilt: 0.08 + Math.sin(t * 1.7) * 0.04,
      rimColor: 'rgba(44, 232, 245, 0.45)',
    });
    articulatedPerson25D(s, {
      x: 790,
      y: 1188 + Math.cos(t * 2.0) * 2.5,
      scale: 2.3,
      flip: true,
      phase: t * 1.0 + 1.6,
      walkSpeed: 0,
      torsoTilt: 0.06 + Math.cos(t * 1.6) * 0.02,
      torsoColor: '#1f2937',
      pantsColor: '#111827',
      frontArmTarget: [26 + Math.cos(t * 2.2) * 7, -20 + Math.cos(t * 2.6) * 7],
      backArmTarget: [-12, -10],
      headTilt: 0.07 + Math.cos(t * 1.5) * 0.04,
      rimColor: 'rgba(44, 232, 245, 0.45)',
    });
    // Grounded contact shadow beneath situation table + crisp rim highlight
    drawGroundedShadow(c, CX, 1372, 820, 0.68);
    rrect(c, 160, 1180, 760, 190, 14, '#141E2C', 4.5);
    drawRimStroke(c, [[168, 1181], [912, 1181]], 'rgba(44, 232, 245, 0.62)', 2);
    c.fillStyle = 'rgba(44, 232, 245, 0.22)';
    c.fillRect(210, 1210, 660, 110);
    glowAt(c, CX, 1210, 235 + Math.sin(t * 3.1) * 18, '#2CE8F5', 0.26);
    // Animated holographic missile arc over war-room table (#E23E3E threat arc)
    c.save();
    c.strokeStyle = 'rgba(226, 62, 62, 0.88)';
    c.lineWidth = 3;
    c.setLineDash([10, 8]);
    c.lineDashOffset = -t * 42;
    c.beginPath();
    c.moveTo(270, 1208);
    c.quadraticCurveTo(CX, 1085 + Math.sin(t * 1.8) * 10, 810, 1208);
    c.stroke();
    c.setLineDash([]);
    const holoU = (t * 0.45) % 1;
    const hx = (1 - holoU) * (1 - holoU) * 270 + 2 * (1 - holoU) * holoU * CX + holoU * holoU * 810;
    const hy = (1 - holoU) * (1 - holoU) * 1208 + 2 * (1 - holoU) * holoU * 1085 + holoU * holoU * 1208;
    glowAt(c, hx, hy, 22, '#F5C542', 0.9);
    c.restore();
  },
  TROOP_MARCH_MOBILIZATION(s) {
    const { c, t, u, b, stylePreset } = s;
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isFlir = stylePreset === 'FLIR_RECON';

    c.save();
    backdrop(s, 0.58);
    clouds(s, 340, 6, 0.24);

    // Dusk dust-storm atmospheric gradient haze
    const stormG = c.createLinearGradient(0, 380, 0, 1180);
    stormG.addColorStop(0, 'rgba(180, 120, 64, 0)');
    stormG.addColorStop(0.55, isNeon ? 'rgba(255, 42, 133, 0.16)' : isFlir ? 'rgba(255, 176, 32, 0.12)' : 'rgba(196, 136, 76, 0.28)');
    stormG.addColorStop(1, isNeon ? 'rgba(24, 5, 59, 0.36)' : 'rgba(112, 74, 42, 0.42)');
    c.fillStyle = stormG;
    c.fillRect(0, 380, SCENE_W, 800);

    mountains(s, 960, isNeon ? '#1a0a3c' : '#4a3d36', 220, 2.7, false);
    ground(s, 960, -0.05);

    const eraSpeed = s.era === 'WWI' ? 0.5 : s.era === 'WWII' ? 0.76 : 1.0;

    // Trench berm & forward supply roadBand
    poly(c, [[0, 990], [SCENE_W, 990], [SCENE_W, 1135], [0, 1135]], s.era === 'WWI' ? '#3a2d21' : '#3a322c', 3);
    if (s.era === 'MODERN') {
      c.strokeStyle = 'rgba(251, 191, 36, 0.42)';
      c.lineWidth = 4;
      c.setLineDash([28, 24]);
      c.lineDashOffset = t * 145;
      c.beginPath();
      c.moveTo(0, 1068);
      c.lineTo(SCENE_W, 1068);
      c.stroke();
      c.setLineDash([]);
    }

    roadBand(s, 1130, 440);

    // Escort armor (WWI Mark V rhomboid / WWII-Modern IFV)
    const ifvX = 240 + ((u * 210 * eraSpeed) % 280);
    const ifvY = 1235;
    dust(c, ifvX - 130, ifvY + 34, 1.15, 7);
    // Exhaust heat shimmer behind rear deck
    for (let h = 0; h < 6; h++) {
      const hf = (t * 2.2 + h / 6) % 1;
      c.fillStyle = isFlir
        ? `rgba(254, 240, 138, ${0.32 * (1 - hf)})`
        : s.era === 'WWI'
          ? `rgba(92, 86, 80, ${0.32 * (1 - hf)})`
          : `rgba(255, 224, 178, ${0.18 * (1 - hf)})`;
      c.beginPath();
      c.ellipse(
        ifvX - 118 - hf * 78,
        ifvY - 18 - Math.sin(t * 14 + h * 1.4) * 7 - hf * 14,
        14 + hf * 18,
        6 + hf * 8,
        0,
        0,
        Math.PI * 2,
      );
      c.fill();
    }
    if (s.era === 'WWI') {
      tank(s, b, ifvX, ifvY, 1.04, false, -0.04, false);
    } else {
      ifv(s, b, ifvX, ifvY, 1.12);
    }

    // Synchronized 60-soldier battalion column (5 staggered depth rows x 12 columns, port-arms, ZERO gunfire)
    const marchFreq = s.era === 'WWI' ? 4.4 : s.era === 'WWII' ? 6.0 : 7.2;
    const battalionRows = 5;
    const battalionCols = 12;
    const marchScroll = (t * 62 * eraSpeed) % 94;
    for (let row = 0; row < battalionRows; row++) {
      const rowScale = 0.48 + row * 0.065;
      const rowY = 1138 + row * 82;
      const syncCadencePhase = t * marchFreq + row * 0.15;
      const depthTintAlpha = ((battalionRows - 1 - row) / (battalionRows - 1)) * 0.48;
      const staggerOffset = (row % 2) * 44;
      for (let col = 0; col < battalionCols; col++) {
        const walkX = 28 + col * 92 + staggerOffset + marchScroll - 64;
        if (walkX < -45 || walkX > SCENE_W + 45) continue;
        const carryMode = row === 3 && col === 7 ? 'flag' : 'port_arms';
        soldier(s, b, walkX, rowY, rowScale, 0, carryMode, false, {
          noFire: true,
          syncCadencePhase,
          depthTintAlpha,
        });
      }
    }

    // Drifting storm dust particles
    for (let d = 0; d < 26; d++) {
      const px = ((d * 137 + t * (190 + (d % 5) * 35)) % (SCENE_W + 120)) - 60;
      const py = 540 + ((d * 89 + Math.sin(t * 2.1 + d) * 28) % 980);
      c.fillStyle = `rgba(224, 178, 120, ${0.16 + (d % 4) * 0.05})`;
      c.beginPath();
      c.ellipse(px, py, 14 + (d % 3) * 8, 2.5, -0.06, 0, Math.PI * 2);
      c.fill();
    }

    // Foreground parallax silhouettes: WWI sandbags + barbed wire, WWII stone parapet, MODERN Jersey barriers
    const barShift = (t * 230 * eraSpeed) % 420;
    for (let bx = -420; bx < SCENE_W + 420; bx += 420) {
      const rx = bx - barShift;
      if (s.era === 'WWI') {
        for (let row = 0; row < 2; row++) {
          for (let sb = 0; sb < 3; sb++) {
            rrect(c, rx + sb * 74 + row * 18, 1690 + row * 48, 72, 42, 16, '#4b3f30', 3);
          }
        }
        c.strokeStyle = '#18181b';
        c.lineWidth = 3;
        for (let wx = 20; wx < 220; wx += 36) {
          c.beginPath();
          c.arc(rx + wx, 1665, 22, 0, Math.PI * 2);
          c.stroke();
        }
      } else if (s.era === 'WWII') {
        poly(c, [[rx, 1890], [rx + 18, 1665], [rx + 96, 1682], [rx + 148, 1658], [rx + 225, 1890]], '#292623', 4);
      } else {
        poly(
          c,
          [[rx, 1890], [rx + 42, 1650], [rx + 185, 1650], [rx + 225, 1890]],
          '#141820',
          4,
        );
        c.fillStyle = 'rgba(245, 158, 11, 0.45)';
        c.fillRect(rx + 64, 1672, 92, 12);
      }
    }

    drawMountedFlag(c, b, 94, 1140, 56, t, { mount: 'pole', staffHeight: 225, side: 'blue' });
    c.restore();
  },
  SPECIAL_FORCES_HALO_DROP(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.52);
    clouds(s, 460, 5, 0.24);
    clouds(s, 860, 4, 0.16);
    // Moonlit distant enemy compound & mountains far below (y = 1090..1240)
    mountains(s, 1110, '#161f30', 185, 5.1, true);
    ground(s, 1110, -0.18);
    rrect(c, 390, 1115, 290, 54, 4, '#1e293b', 3);
    c.fillStyle = 'rgba(250, 204, 21, 0.35)';
    c.fillRect(425, 1130, 28, 16);
    c.fillRect(585, 1130, 28, 16);

    // 4 HALO spec-ops troopers descending through cloud layer & popping stealth ram-air canopies
    for (let i = 0; i < 4; i++) {
      const px = 240 + i * 195 + Math.sin(t * 1.4 + i) * 16;
      const startY = 425 + (i % 2) * 65;
      const py = lerp(startY, 965 - (i % 2) * 40, u);
      const canopyOpen = u >= 0.45 + i * 0.04;

      // Speed-line fall streaks during freefall
      if (!canopyOpen) {
        c.strokeStyle = 'rgba(226, 232, 240, 0.35)';
        c.lineWidth = 2.5;
        for (let l = -1; l <= 1; l++) {
          c.beginPath();
          c.moveTo(px + l * 16, py - 95);
          c.lineTo(px + l * 16, py - 35);
          c.stroke();
        }
      } else {
        // Dark ram-air rectangular stealth parafoil canopy
        const cw = 84;
        c.strokeStyle = '#64748b';
        c.lineWidth = 1.8;
        c.beginPath();
        c.moveTo(px - cw * 0.85, py - 88);
        c.lineTo(px, py - 32);
        c.lineTo(px + cw * 0.85, py - 88);
        c.stroke();
        poly(
          c,
          [[px - cw, py - 88], [px - cw * 0.72, py - 116], [px + cw * 0.72, py - 116], [px + cw, py - 88]],
          '#1e293b',
          3.2,
        );
        c.fillStyle = b.primary;
        c.fillRect(px - 22, py - 108, 44, 6);
      }
      soldier(s, b, px, py + 24, 0.72, i * 0.9, 'rifle', false, { stance: 'low_ready', noFire: true });
      // Glowing green IR strobe on helmet
      if (Math.sin(t * 8 + i) > 0.3) {
        glowAt(c, px, py - 36, 16, '#4ade80', 0.85);
      }
    }
  },
  THREE_WAY_STANDOFF_SPLIT(s) {
    const { c, t, u } = s;
    const bandH = 640;
    const panels = [
      { y0: 0, label: 'TOKYO', status: 'ALERT LEVEL 4', skyTop: '#0D131A', skyBot: '#26323F', accent: '#F5C542', seed: 1.1, dir: 1 },
      { y0: bandH, label: 'PYONGYANG', status: 'LAUNCH READY', skyTop: '#0D131A', skyBot: '#2B1920', accent: '#E23E3E', seed: 2.7, dir: -1 },
      { y0: bandH * 2, label: 'SEOUL', status: 'DEFCON HEIGHTENED', skyTop: '#0D131A', skyBot: '#1B2C3A', accent: '#2CE8F5', seed: 4.3, dir: 1 },
    ];

    for (let i = 0; i < panels.length; i++) {
      const p = panels[i];
      c.save();
      c.beginPath();
      c.rect(0, p.y0, SCENE_W, bandH);
      c.clip();

      // Sky gradient
      const sg = c.createLinearGradient(0, p.y0, 0, p.y0 + bandH);
      sg.addColorStop(0, p.skyTop);
      sg.addColorStop(1, p.skyBot);
      c.fillStyle = sg;
      c.fillRect(0, p.y0, SCENE_W, bandH);

      // Subtle tactical grid lines
      c.strokeStyle = 'rgba(255,255,255,0.05)';
      c.lineWidth = 1;
      for (let gx = 0; gx < SCENE_W; gx += 90) {
        c.beginPath();
        c.moveTo(gx, p.y0);
        c.lineTo(gx, p.y0 + bandH);
        c.stroke();
      }

      // Sweeping searchlights
      for (let k = 0; k < 2; k++) {
        const sx = 240 + k * 540;
        const ang = Math.sin(t * (1.2 + k * 0.4) + p.seed) * 0.42 * p.dir;
        c.save();
        c.translate(sx, p.y0 + bandH - 48);
        c.rotate(ang);
        const bg = c.createLinearGradient(0, 0, 0, -560);
        bg.addColorStop(0, withAlpha(p.accent, 0.28));
        bg.addColorStop(1, withAlpha(p.accent, 0));
        c.fillStyle = bg;
        c.beginPath();
        c.moveTo(-16, 0);
        c.lineTo(-140, -560);
        c.lineTo(140, -560);
        c.lineTo(16, 0);
        c.closePath();
        c.fill();
        c.restore();
      }

      // Parallax city/mountain skyline silhouette per capital
      const baseY = p.y0 + bandH - 96;
      c.fillStyle = '#090c12';
      c.beginPath();
      c.moveTo(0, p.y0 + bandH);
      if (i === 1) {
        // Pyongyang ridge + concrete command towers
        for (let bx = 0; bx <= SCENE_W; bx += 60) {
          const ridge = 55 + Math.sin(bx * 0.012 + p.seed) * 38 + Math.cos(bx * 0.025) * 18;
          c.lineTo(bx, baseY - ridge);
        }
      } else {
        // Tokyo / Seoul urban towers
        for (let bx = 0; bx < SCENE_W; bx += 48) {
          const bh = 42 + ((Math.sin(bx * 1.7 + p.seed * 10) * 0.5 + 0.5) * 145);
          c.lineTo(bx, baseY - bh);
          c.lineTo(bx + 44, baseY - bh);
          c.lineTo(bx + 44, baseY - 12);
        }
      }
      c.lineTo(SCENE_W, p.y0 + bandH);
      c.closePath();
      c.fill();

      // Ground strip & moving alert marker (jet in Tokyo, launch plume in Pyongyang, armor dots in Seoul)
      c.fillStyle = '#0f141e';
      c.fillRect(0, baseY + 12, SCENE_W, 88);
      if (i === 0) {
        const jx = -120 + ((u * 1360) % 1360);
        const jy = p.y0 + 215 + Math.sin(t * 2.1) * 8;
        c.fillStyle = withAlpha(p.accent, 0.9);
        c.fillRect(jx - 32, jy - 2, 26, 4);
        poly(c, [[jx, jy], [jx - 18, jy - 8], [jx - 18, jy + 8]], '#e2e8f0', 0);
      } else if (i === 1) {
        const glowR = 54 + Math.sin(t * 5.2) * 14;
        glowAt(c, SCENE_W * 0.5, baseY - 18, glowR * 2.2, '#ef4444', 0.58);
        c.fillStyle = '#fee2e2';
        c.fillRect(SCENE_W * 0.5 - 6, baseY - 82 - u * 44, 12, 68 + u * 44);
      } else {
        for (let tx = 0; tx < 3; tx++) {
          const cx = ((t * 95 + tx * 310) % (SCENE_W + 160)) - 80;
          rrect(c, cx, baseY - 14, 72, 22, 5, '#334155', 2);
          c.fillStyle = '#38bdf8';
          c.fillRect(cx + 62, baseY - 10, 8, 5);
        }
      }

      // Crisp city badge top-left inside each third
      const badgeX = 48;
      const badgeY = p.y0 + 44;
      rrect(c, badgeX, badgeY, 390, 68, 8, 'rgba(9,12,18,0.84)', 2.5);
      c.fillStyle = p.accent;
      c.fillRect(badgeX, badgeY, 10, 68);
      c.font = 'bold 28px "Inter", "Segoe UI", sans-serif';
      c.fillStyle = '#f8fafc';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(p.label, badgeX + 26, badgeY + 26);
      c.font = '600 18px "JetBrains Mono", monospace';
      c.fillStyle = p.accent;
      c.fillText(p.status, badgeX + 26, badgeY + 51);

      c.restore();
    }

    // Soft vertical edge vignette + crisp horizontal standoff divider bars between thirds
    for (const dy of [bandH, bandH * 2]) {
      const vgTop = c.createLinearGradient(0, dy - 38, 0, dy);
      vgTop.addColorStop(0, 'rgba(9,12,18,0)');
      vgTop.addColorStop(1, 'rgba(9,12,18,0.68)');
      c.fillStyle = vgTop;
      c.fillRect(0, dy - 38, SCENE_W, 38);
      const vgBot = c.createLinearGradient(0, dy, 0, dy + 38);
      vgBot.addColorStop(0, 'rgba(9,12,18,0.68)');
      vgBot.addColorStop(1, 'rgba(9,12,18,0)');
      c.fillStyle = vgBot;
      c.fillRect(0, dy, SCENE_W, 38);
      c.fillStyle = '#090c12';
      c.fillRect(0, dy - 7, SCENE_W, 14);
      c.fillStyle = '#f5c542';
      c.fillRect(0, dy - 2, SCENE_W, 4);
    }
  },
  CITY_CAPTURE_FLAG_RAISE(s) {
    const { c, t, u, b, era } = s;
    backdrop(s, 0.56);
    clouds(s, 335, 5, 0.22);

    // Ruined smoking city blocks across skyline with glowing ember windows
    skyline(s, 1085, 0.34, '#1f2632');
    for (const [rx, rw, ry] of [[30, 175, 560], [220, 145, 650], [725, 155, 620], [895, 165, 535]] as const) {
      drawCelShadedShape(
        c,
        [[rx, ry + 35], [rx + rw * 0.35, ry], [rx + rw * 0.72, ry + 48], [rx + rw, ry + 15], [rx + rw, 1085], [rx, 1085]],
        '#2b3342',
        { lineWidth: 4 },
      );
      for (let wy = ry + 75; wy < 1010; wy += 95) {
        const lit = (wy + rx) % 3 === 0;
        rrect(c, rx + 24, wy, rw - 48, 44, 2, lit ? '#7c2d12' : '#0b1018', 2.4);
        if (lit) glowAt(c, rx + rw * 0.5, wy + 22, 42, '#f97316', 0.28);
      }
      for (let sm = 0; sm < 5; sm++) {
        const sp = (t * 0.36 + sm * 0.2 + rx * 0.002) % 1;
        c.fillStyle = `rgba(30, 35, 45, ${0.46 * (1 - sp)})`;
        c.beginPath();
        c.arc(rx + rw * 0.5 + Math.sin(t + sm) * 18 + sp * 42, ry - sp * 250, 26 + sp * 44, 0, Math.PI * 2);
        c.fill();
      }
    }

    ground(s, 1085, -0.05);
    roadBand(s, 1175, 225);

    // Central cel-shaded masonry rubble mound where Faction A flag is hoisted
    drawContactShadow(c, 522, 1142, 240, 18, 0.52);
    drawCelShadedShape(
      c,
      [[395, 1048], [520, 995], [645, 1032], [775, 1142], [270, 1142]],
      '#474b54',
      { lineWidth: 4 },
    );
    drawCelShadedShape(
      c,
      [[495, 1020], [600, 1048], [670, 1128], [380, 1110]],
      '#5b606b',
      { lineWidth: 3 },
    );
    // Exposed rebar rods jutting out of rubble
    c.strokeStyle = '#1e293b';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(435, 1048);
    c.lineTo(405, 1004);
    c.moveTo(615, 1042);
    c.lineTo(652, 1002);
    c.stroke();

    // Flagpole hoisting cleanly to full height at u = 0.56 BEFORE beat cut
    const hoistP = easeOutBack(clamp01(u / 0.56));
    const poleTilt = lerp(0.65, 0.02, clamp01(hoistP));
    const basePoleX = 525;
    const basePoleY = 1022;
    const staffLen = 300;

    // Squad of 3 articulated cel-shaded soldiers hoisting Faction A flag with grounded shadows (scaled to street armor)
    const capK = lockedSoldierScale('tank', 0.95);
    drawContactShadow(c, 456, 1072, 18, 5, 0.48);
    drawContactShadow(c, 505, 1044, 19, 5, 0.5);
    drawContactShadow(c, 566, 1058, 18, 5, 0.48);
    soldier(s, b, 456, 1068, capK, 0.3, 'none', false);
    soldier(s, b, 505, 1040, capK * 1.04, 1.1, 'none', false);
    soldier(s, b, 566, 1054, capK, 2.0, 'rifle', true, { stance: 'low_ready', noFire: true });

    drawArticulatedLimb25D(c, 460, 1024, 484, 1004, lerp(492, basePoleX + 10, 0.7), lerp(994, basePoleY - 62, 0.7), 4.2, b.armor, INK);
    drawArticulatedLimb25D(c, 510, 996, 522, 972, basePoleX + Math.sin(poleTilt) * 90, basePoleY - Math.cos(poleTilt) * 90, 4.2, b.armor, INK);

    // Flagstaff & billowing Faction A banner locked at full vertical height from u=0.56..1.0
    c.save();
    c.translate(basePoleX, basePoleY);
    c.rotate(poleTilt);
    c.strokeStyle = INK;
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(0, 14);
    c.lineTo(0, -staffLen);
    c.stroke();
    c.strokeStyle = '#cbd5e1';
    c.lineWidth = 4;
    c.stroke();
    drawWavingFlag(c, b, 4, -staffLen + 8, 142, 88, t, { side: 'blue' });
    c.restore();

    // Tier-1 rubble impact dust & debris burst when flag plants firmly (u = 0.56..0.92)
    if (u >= 0.56) {
      const pp = clamp01((u - 0.56) / 0.36);
      if (pp < 0.8) {
        glowAt(c, basePoleX, basePoleY, 105 * (1 - pp * 0.4), '#fbbf24', 0.78 * (1 - pp));
        ring(c, basePoleX, basePoleY, 20 + pp * 95, '#e2e8f0', 0.85 * (1 - pp), 3.5);
      }
      spawnMaterialDebris(c, basePoleX, basePoleY, Math.min(0.99, pp * 1.1), s.debrisStyle ?? 'concrete_chunks');
    }

    // Foreground street armor holding the captured avenue with contact shadows
    drawContactShadow(c, 215, 1212, 118, 16, 0.5);
    drawContactShadow(c, 845, 1214, 105, 15, 0.48);
    tank(s, b, 215, 1188, 0.95, false, -0.08, true);
    if (era === 'MODERN') {
      ifv(s, b, 845, 1192, 0.88, true);
    } else {
      tank(s, b, 855, 1192, 0.82, true, -0.06, false);
    }

    // Foreground structural rebar/girder passing the low-angle lens
    drawForegroundSilhouette(c, SCENE_W, SCENE_H, t, 'girder');
  },
  SIM_NIGHT_VISION(s) {
    const { c, t, u, b, r } = s;
    // Moonlit night backdrop + ridge (nvg_green visual filter & vignette applied cleanly in drawArchetype)
    backdrop(s, 0.45);
    clouds(s, 315, 4, 0.16);
    mountains(s, 960, '#1e293b', 225, 3.6, false);
    ground(s, 960, -0.08);

    // Target enemy trench bunker on upper-right slope (y = 890..985)
    const bunkerX = 785;
    const bunkerY = 935;
    drawContactShadow(c, bunkerX, bunkerY + 32, 130, 15, 0.52);
    drawCelShadedShape(
      c,
      [[bunkerX - 108, bunkerY - 34], [bunkerX + 98, bunkerY - 34], [bunkerX + 124, bunkerY + 34], [bunkerX - 128, bunkerY + 34]],
      '#334155',
      { lineWidth: 3.8 },
    );
    c.fillStyle = INK;
    c.fillRect(bunkerX - 64, bunkerY - 12, 118, 16);

    // Forward cel-shaded trench parapet & sandbags on lower-left ridge
    drawCelShadedShape(
      c,
      [[95, 1080], [490, 1080], [525, 1175], [65, 1175]],
      '#2d3748',
      { lineWidth: 3.8 },
    );

    // Strict 3-phase timing: Setup & IR lock 0.0-0.25 -> Night squad advance & laser fire 0.25-0.60 -> Bunker breach & secure 0.60-1.0
    const isFire = u >= 0.25 && u < 0.6;
    const isImpact = u >= 0.6;
    const impactP = isImpact ? (u - 0.6) / 0.4 : 0;

    // 4 cel-shaded night squad soldiers clearing the trench with contact shadows
    const pushX = lerp(0, 115, clamp01(u * 0.95));
    const squadSpots: Array<[number, number, number]> = [
      [210 + pushX, 1110, 0.2],
      [305 + pushX, 1096, 1.0],
      [395 + pushX, 1114, 1.8],
      [480 + pushX, 1102, 2.5],
    ];
    for (let si = 0; si < squadSpots.length; si++) {
      const [sx, sy, phase] = squadSpots[si];
      drawContactShadow(c, sx, sy + 12, 26, 7, 0.48);
      soldier(s, b, sx, sy, 1.0, phase, 'rifle', false, { stance: isFire ? 'fire' : 'low_ready', moving: true });

      // Crisp IR laser designator beams locked onto enemy bunker embrasure
      const muzzleX = sx + (isFire ? 38 : 26);
      const muzzleY = sy - (isFire ? 54 : 48);
      const aimX = bunkerX - 32 + si * 14;
      const aimY = bunkerY - 4 + (si % 2) * 6;
      c.save();
      c.strokeStyle = 'rgba(134, 239, 172, 0.85)';
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(muzzleX, muzzleY);
      c.lineTo(aimX, aimY);
      c.stroke();
      glowAt(c, aimX, aimY, 16, '#bbf7d0', 0.85);
      c.restore();

      if (isFire && si % 2 === Math.floor(u * 24) % 2) {
        muzzleFlash(c, muzzleX, muzzleY, Math.atan2(aimY - muzzleY, aimX - muzzleX), 0.72, t, '#ecfccb');
      }
    }

    if (isFire) {
      const fp = (u - 0.25) / 0.35;
      const tx = lerp(395 + pushX, bunkerX - 24, fp);
      const ty = lerp(1058, bunkerY - 4, fp);
      c.strokeStyle = '#fef9c3';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(tx - 38, ty + 8);
      c.lineTo(tx, ty);
      c.stroke();
    }

    if (isImpact) {
      if (impactP < 0.7) {
        const bp = impactP / 0.7;
        glowAt(c, bunkerX - 12, bunkerY - 6, 155 * (1 - bp * 0.3), '#ecfccb', 0.94 * (1 - bp * 0.45));
        ring(c, bunkerX - 12, bunkerY - 6, 24 + bp * 125, '#d9f99d', 1 - bp, 4.5);
      }
      spawnMaterialDebris(c, bunkerX - 12, bunkerY - 8, Math.min(0.99, impactP * 1.15), 'steel_sparks');
      spawnMaterialDebris(c, bunkerX - 12, bunkerY + 20, Math.min(0.99, impactP), 'sand_clods');
    }

    // Subtle NVG optical stadia ticks (crisp, zero flicker)
    c.save();
    c.strokeStyle = 'rgba(187, 247, 208, 0.34)';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(CX, CY - 20, 42, 0, Math.PI * 2);
    c.moveTo(CX - 68, CY - 20);
    c.lineTo(CX - 22, CY - 20);
    c.moveTo(CX + 22, CY - 20);
    c.lineTo(CX + 68, CY - 20);
    c.stroke();
    c.restore();

    // Foreground trench sandbag rim passing across the lower edge
    drawForegroundSilhouette(c, SCENE_W, SCENE_H, t, 'sandbag');
  },
  };
}

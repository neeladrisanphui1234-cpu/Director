// Auto-extracted from src/sim/sceneArchetypes.ts (PASS3 split: aftermath)
// Contains 8 scene drawers verbatim. Zero circular imports.

export type Pass3SceneDrawer = (s: any) => void;

export function createAftermathDrawers(h: Record<string, any>): Record<string, Pass3SceneDrawer> {
  const {
  CX,
  INK,
  SCENE_H,
  SCENE_W,
  backdrop,
  civilian,
  clamp01,
  clouds,
  contactShadow,
  drawAmbientMotes,
  drawArticulatedLimb25D,
  drawCelShadedShape,
  drawContactShadow,
  drawForegroundSilhouette,
  drawMountedFlag,
  dust,
  ease,
  fs,
  glowAt,
  ground,
  heli,
  lerp,
  lockedSoldierScale,
  mountains,
  officer,
  poly,
  posterDoc,
  ring,
  roadBand,
  rrect,
  skyline,
  soldier,
  tank,
  withAlpha
  } = h;

  return {
  DIPLOMATIC_EMBASSY_EVAC(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.62);
    clouds(s, 360, 4, 0.16);
    ground(s, 1220, 0.04);
    // Neoclassical embassy compound with pediment, marble columns & glowing windows
    contactShadow(c, 380, 1226, 285, 22, 0.45);
    rrect(c, 118, 820, 524, 400, 6, '#d8d0c0', 4.5);
    poly(c, [[94, 820], [380, 712], [666, 820]], '#988c76', 4.5);
    // Vertical stone pilasters & warm-lit arched windows
    for (let i = 0; i < 4; i++) {
      const wx = 162 + i * 116;
      rrect(c, wx, 882, 72, 110, 6, '#2d4560', 3.5);
      c.fillStyle = 'rgba(255,216,138,0.45)';
      c.fillRect(wx + 8, 892, 56, 90);
      rrect(c, wx - 22, 832, 16, 386, 2, '#ece5d6', 2.5);
    }
    // Rooftop burn-bag smoke rising from embassy parapet
    for (let i = 0; i < 5; i++) {
      const sk = (t * 0.55 + i / 5) % 1;
      c.fillStyle = `rgba(62,64,72,${0.38 * (1 - sk)})`;
      c.beginPath();
      c.arc(240 + Math.sin(t + i) * 18, 760 - sk * 180, 22 + sk * 36, 0, Math.PI * 2);
      c.fill();
    }
    drawMountedFlag(c, b, 380, 712, 98, t, { mount: 'pole', staffHeight: 150, side: 'blue' });
    // Extraction chopper searchlight cone & anti-collision strobe illuminating evacuees
    const hx = 800 + u * 60;
    const hy = 585 - u * 110 + Math.sin(t * 3) * 6;
    c.save();
    const extBeam = c.createLinearGradient(hx, hy + 24, hx - 90, 1240);
    extBeam.addColorStop(0, 'rgba(254, 249, 195, 0.34)');
    extBeam.addColorStop(1, 'rgba(254, 249, 195, 0)');
    c.fillStyle = extBeam;
    c.beginPath();
    c.moveTo(hx - 14, hy + 24);
    c.lineTo(hx - 195, 1245);
    c.lineTo(hx + 75, 1245);
    c.lineTo(hx + 18, hy + 24);
    c.closePath();
    c.fill();
    c.restore();

    // Evacuating diplomatic personnel hurrying with animated stride bob toward extraction zone
    for (let i = 0; i < 5; i++) {
      const bob = Math.abs(Math.sin(t * 5.2 + i * 1.1)) * 4.5;
      civilian(s, 665 - i * 58 + u * 75, 1245 - bob, 0.9, t * 2.4 + i, 'suit', false, i);
    }
    // Rotor-wash dust & ambient smoke motes
    dust(c, hx, 1235, 1.15, 6);
    drawAmbientMotes(c, t, 14, '226,232,240', 620, 1230, 18, -14, 0.22);
    heli(s, b, hx, hy, 1.5, false);
    if ((t % 0.9) < 0.14) {
      glowAt(c, hx - 48, hy - 8, 36, '#ef4444', 0.92);
    }
  },
  REFUGEE_HIGHWAY_EXODUS(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.62);
    // Distant burning horizon ember glow & layered drifting smoke columns
    glowAt(c, 815, 960, 320, '#ff7430', 0.36);
    for (let i = 0; i < 8; i++) {
      const k = (t * 0.28 + i / 8) % 1;
      c.fillStyle = `rgba(42,42,48,${0.44 * (1 - k)})`;
      c.beginPath();
      c.arc(810 + Math.sin(t + i * 1.4) * 34 + k * 40, 940 - k * 480, 42 + k * 78, 0, Math.PI * 2);
      c.fill();
    }
    mountains(s, 995, '#434d5b', 200, 9.1);
    ground(s, 995, 0.02);
    roadBand(s, 1075, 185);
    // Stranded stalled civilian car on highway shoulder
    contactShadow(c, 865, 1106, 66, 12, 0.42);
    rrect(c, 808, 1068, 114, 34, 8, '#55606e', 3);
    poly(c, [[828, 1068], [848, 1044], [894, 1044], [910, 1068]], '#7b8b9e', 2.5);
    // Grounded fleeing families carrying duffel bags & luggage along the highway
    for (let i = 0; i < 9; i++) {
      const x = ((u * 265 + i * 134) % 1280) - 95;
      const cy = 1138 + (i % 3) * 42;
      const sc = 0.82 + (i % 3) * 0.1;
      civilian(s, x, cy, sc, i, i % 2 === 0 ? 'coat' : 'pack', false, i);
      rrect(c, x - 34 * sc, cy - 58 * sc, 22 * sc, 32 * sc, 4, '#6e5c47', 2.5);
    }
    drawMountedFlag(c, b, 92, 1080, 46, t, { mount: 'pole', staffHeight: 205, side: 'blue' });
  },
  METRO_BUNKER_SHELTER(s) {
    const { c, t, b } = s;
    // Underground tiled subway bunker interior with flickering lights
    c.fillStyle = '#0d131d';
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Arched concrete subway vault ceiling + ceramic tile wall bands
    const flicker = Math.sin(t * 27) > -0.65 && Math.sin(t * 7.3) > -0.82 ? 1 : 0.25;
    c.beginPath();
    c.arc(CX, 950, 565, Math.PI, 0);
    c.lineTo(SCENE_W, 1340);
    c.lineTo(0, 1340);
    c.closePath();
    c.fillStyle = '#1f2937';
    c.fill();

    // Subway arch concrete ribs & overhead flickering fluorescent tubes
    for (let i = 0; i < 4; i++) {
      const ry = 465 + i * 105;
      c.strokeStyle = '#111827';
      c.lineWidth = 14;
      c.beginPath();
      c.moveTo(80, ry);
      c.lineTo(SCENE_W - 80, ry);
      c.stroke();
    }
    for (const lx of [280, CX, 800]) {
      glowAt(c, lx, 520, 210 * flicker, '#dbeafe', 0.32 * flicker);
      rrect(c, lx - 85, 495, 170, 14, 4, flicker > 0.5 ? '#f8fafc' : '#475569', 2.5);
    }

    // Parked subway train silhouette along left track edge
    rrect(c, 55, 680, 290, 480, 18, '#334155', 4.5);
    rrect(c, 75, 725, 250, 145, 8, '#0f172a', 3);
    c.fillStyle = withAlpha(b.primary, 0.85);
    c.fillRect(58, 905, 284, 34);
    rrect(c, 425, 580, 230, 56, 6, '#0f172a', 3);
    c.fillStyle = '#f8fafc';
    c.font = '800 24px "Barlow Condensed", sans-serif';
    c.textAlign = 'center';
    c.fillText('METRO SHELTER', CX, 617);
    c.textAlign = 'left';

    // Subway tiled pillars & concrete platform floor
    for (const px of [380, 745]) {
      rrect(c, px - 28, 490, 56, 690, 4, '#374151', 4);
    }
    ground(s, 1170, -0.18);

    // Pulsing warm headlight beacon on parked subway car
    const hlPulse = 0.55 + 0.35 * Math.sin(t * 2.8);
    glowAt(c, 198, 1020, 125, '#fef08a', 0.28 * hlPulse);
    c.fillStyle = withAlpha('#fef9c3', 0.72 + hlPulse * 0.25);
    c.beginPath();
    c.arc(135, 1020, 12, 0, Math.PI * 2);
    c.arc(262, 1020, 12, 0, Math.PI * 2);
    c.fill();

    // Non-helmeted civilians sheltering with bags & subtle breathing sway
    const styles: Array<'coat' | 'pack' | 'suit'> = ['coat', 'pack', 'suit', 'coat', 'pack', 'coat', 'suit'];
    for (let i = 0; i < 7; i++) {
      const swayX = Math.sin(t * 1.4 + i * 1.3) * 3.5;
      const breatheY = Math.sin(t * 2.2 + i * 0.9) * 2.2;
      const cx = 215 + i * 114 + swayX;
      const cy = 1235 + (i % 2) * 38 + breatheY;
      civilian(s, cx, cy, 0.94, t * 0.9 + i * 0.8, styles[i], i % 2 === 1, i + 2);
      // Small carry-on suitcase beside sheltering civilians
      if (i % 2 === 0) {
        rrect(c, 215 + i * 114 + 18, 1235 + (i % 2) * 38 - 28, 26, 28, 4, '#78350f', 2.5);
      }
    }

    // Subtle drifting dust motes under fluorescent lights
    for (let d = 0; d < 18; d++) {
      const dx = 120 + ((d * 149 + t * (10 + (d % 3) * 4)) % 840);
      const dy = 520 + ((d * 83 + Math.sin(t * 0.8 + d) * 18) % 620);
      c.fillStyle = `rgba(219, 234, 254, ${0.14 + 0.14 * Math.sin(t * 2.1 + d)})`;
      c.beginPath();
      c.arc(dx, dy, 1.5 + (d % 3) * 0.8, 0, Math.PI * 2);
      c.fill();
    }
    drawMountedFlag(c, b, 930, 1175, 48, t, { mount: 'pole', staffHeight: 245, side: 'blue' });
  },
  PEACE_SUMMIT_SIGNING(s) {
    const { c, t, u, b, r } = s;
    // Formal sunlit diplomatic summit rotunda (clear of y=0.15 & y=0.67 safe zones)
    const hallG = c.createLinearGradient(0, 260, 0, 1480);
    hallG.addColorStop(0, '#1e293b');
    hallG.addColorStop(0.55, '#151c28');
    hallG.addColorStop(1, '#090d14');
    c.fillStyle = hallG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Tall sunlit arched diplomatic windows behind summit table
    for (const wx of [220, CX, 860]) {
      rrect(c, wx - 115, 360, 230, 540, 110, '#2c425e', 4);
      const sunG = c.createLinearGradient(wx, 360, wx, 920);
      sunG.addColorStop(0, 'rgba(254, 240, 138, 0.42)');
      sunG.addColorStop(1, 'rgba(254, 215, 170, 0.08)');
      c.fillStyle = sunG;
      c.fillRect(wx - 102, 375, 204, 515);
    }

    glowAt(c, CX, 920, 560, '#fde68a', 0.34);

    // Both national flags standing proudly flanking the summit desk
    drawMountedFlag(c, b, 132, 1165, 72, t, { mount: 'pole', staffHeight: 430, side: 'blue' });
    drawMountedFlag(c, r, 948, 1165, 72, t, { mount: 'pole', staffHeight: 430, flip: true, side: 'red' });

    // Both summit leaders seated/leaning toward center treaty table
    officer(s, b, 285, 1085, 1.36, 0.25, false, {
      lean: 0.14,
      rimColor: '#fde68a',
      pose: 'diplomat',
      hideArm: true,
    });
    officer(s, r, 795, 1085, 1.36, 0.25, true, {
      lean: 0.14,
      rimColor: '#fde68a',
      pose: 'diplomat',
      hideArm: true,
    });

    // Polished oak treaty desk (y = 1045..1195)
    rrect(c, 155, 1045, 770, 145, 10, '#5c3a21', 4.5);
    c.fillStyle = 'rgba(255, 224, 178, 0.22)';
    c.fillRect(168, 1052, 744, 14);

    // Central cream treaty parchment + red wax seal descending cleanly onto signature line
    posterDoc(c, CX - 135, 965, 270, 165);
    const sealDrop = ease(clamp01((u - 0.35) / 0.35));
    if (sealDrop > 0.05) {
      const sy = lerp(905, 1082, sealDrop);
      c.beginPath();
      c.arc(CX, sy, 22, 0, Math.PI * 2);
      fs(c, '#b91c1c', 3);
      glowAt(c, CX, sy, 48, '#fde047', 0.45 * sealDrop);
    }
  },
  FATHER_DAUGHTER_BUNKER_RADIO(s) {
    const { c, t, u } = s;
    // Grave of the Fireflies concrete basement shelter in intimate tungsten amber shadow
    const bgG = c.createLinearGradient(0, 0, 0, SCENE_H);
    bgG.addColorStop(0, '#070608');
    bgG.addColorStop(0.5, '#120e0b');
    bgG.addColorStop(1, '#060506');
    c.fillStyle = bgG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Concrete bunker back wall, masonry seams & heavy overhead timber beam (y = 330..1230)
    rrect(c, 58, 330, SCENE_W - 116, 895, 6, '#1c1816', 4.5);
    rrect(c, 42, 330, SCENE_W - 84, 38, 4, '#2d2218', 4);
    for (const bx of [110, 915]) {
      rrect(c, bx, 368, 55, 855, 3, '#251c15', 3.5);
    }

    // Swaying overhead warm amber battery bulb casting dramatic cone of light
    const rumble = Math.sin(t * 1.45) > 0.78 ? Math.sin(t * 6.5) * 1.6 : 0;
    const bulbAng = Math.sin(t * 1.35) * 0.06 + rumble * 0.008;
    c.save();
    c.translate(CX, 368);
    c.rotate(bulbAng);
    c.strokeStyle = '#09090b';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, 125);
    c.stroke();

    const coneG = c.createLinearGradient(0, 130, 0, 860);
    coneG.addColorStop(0, 'rgba(251, 191, 36, 0.34)');
    coneG.addColorStop(0.55, 'rgba(245, 158, 11, 0.12)');
    coneG.addColorStop(1, 'rgba(245, 158, 11, 0)');
    c.fillStyle = coneG;
    c.beginPath();
    c.moveTo(-18, 130);
    c.lineTo(18, 130);
    c.lineTo(340, 840);
    c.lineTo(-340, 840);
    c.closePath();
    c.fill();

    glowAt(c, 0, 142, 165 + Math.sin(t * 11) * 10, '#f59e0b', 0.65);
    c.fillStyle = '#fef08a';
    c.beginPath();
    c.arc(0, 140, 13, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // Concrete floor slab & folded wool shelter blanket (y = 1140..1235)
    c.fillStyle = '#121010';
    c.fillRect(58, 1140, SCENE_W - 116, 85);
    poly(c, [[230, 1185], [560, 1152], [600, 1212], [210, 1218]], '#3f2e26', 3.5);

    // Parent & child silhouettes huddled warmly beside the shortwave radio
    // Parent silhouette (hunched gently over child with protective arm)
    contactShadow(c, 395, 1205, 135, 18, 0.55);
    poly(
      c,
      [[278, 1192], [295, 1018], [348, 976], [420, 1002], [442, 1192]],
      '#1e2430',
      4,
    );
    c.beginPath();
    c.arc(368, 944, 34, 0, Math.PI * 2);
    fs(c, '#292524', 3.5);
    // Warm amber rim light along parent shoulder & face edge facing bulb
    c.strokeStyle = 'rgba(253, 224, 138, 0.68)';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(368, 944, 33, -0.8, 0.75);
    c.stroke();

    // Child silhouette leaning warmly beside parent toward radio
    poly(
      c,
      [[422, 1194], [435, 1072], [472, 1048], [516, 1074], [525, 1194]],
      '#362a26',
      3.8,
    );
    c.beginPath();
    c.arc(478, 1022, 25, 0, Math.PI * 2);
    fs(c, '#2d2420', 3);

    // Wooden crate + glowing analog shortwave radio receiver (right-center, y = 1045..1195)
    rrect(c, 610, 1110, 195, 86, 4, '#452f1d', 3.8);
    rrect(c, 632, 1015, 152, 95, 8, '#2b2725', 4);
    // Whip antenna
    c.strokeStyle = '#94a3b8';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(762, 1015);
    c.lineTo(762, 865);
    c.stroke();

    // Glowing amber analog frequency dial & needle
    rrect(c, 650, 1034, 116, 36, 4, '#78350f', 2.5);
    c.fillStyle = '#fbbf24';
    c.fillRect(656, 1040, 104, 24);
    const dialX = 670 + (0.5 + 0.5 * Math.sin(t * 1.1 + u * 2)) * 78;
    c.strokeStyle = '#dc2626';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(dialX, 1040);
    c.lineTo(dialX, 1064);
    c.stroke();
    glowAt(c, 708, 1052, 72, '#f59e0b', 0.45);

    // Gentle speaker grille & pulsing radio wave arcs
    for (let gy = 1080; gy <= 1096; gy += 6) {
      c.fillStyle = '#18181b';
      c.fillRect(654, gy, 74, 3);
    }
    for (let wi = 0; wi < 3; wi++) {
      const wp = (t * 0.9 + wi * 0.33) % 1;
      ring(c, 762, 865, 16 + wp * 68, '#fbbf24', (1 - wp) * 0.5, 2.2);
    }

    // Falling concrete ceiling dust motes trembling in the amber beam
    for (let di = 0; di < 22; di++) {
      const dx = 220 + ((di * 167 + Math.sin(t * 1.6 + di) * 32 + rumble * 4) % 640);
      const dy = 395 + ((di * 119 + t * (28 + (di % 4) * 9)) % 720);
      c.fillStyle = `rgba(253, 230, 138, ${0.22 + (di % 3) * 0.1})`;
      c.beginPath();
      c.arc(dx, dy, 1.8 + (di % 2), 0, Math.PI * 2);
      c.fill();
    }
  },
  MEDIC_RAIN_STRETCHER_CARRY(s) {
    const { c, t, u, b } = s;
    // Hacksaw Ridge / Saving Private Ryan rain-swept dusk ridge lit by falling crimson parachute flare
    backdrop(s, 0.56);
    clouds(s, 330, 5, 0.24);

    // Falling crimson parachute signal flare in upper-right sky bathing the scene in red rim-lighting
    const flareY = lerp(420, 670, clamp01(u * 0.85));
    const flareX = 765 + Math.sin(t * 1.4) * 14;
    c.strokeStyle = '#94a3b8';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(flareX - 24, flareY - 46);
    c.lineTo(flareX, flareY);
    c.lineTo(flareX + 24, flareY - 46);
    c.stroke();
    poly(c, [[flareX - 28, flareY - 46], [flareX, flareY - 66], [flareX + 28, flareY - 46]], '#cbd5e1', 2.4);
    glowAt(c, flareX, flareY, 295 + Math.sin(t * 14) * 14, '#ef4444', 0.62);
    glowAt(c, flareX, flareY, 76, '#fef08a', 0.92);
    for (let si = 0; si < 6; si++) {
      const sy = flareY - 12 - si * 28;
      c.fillStyle = `rgba(239, 68, 68, ${0.24 - si * 0.035})`;
      c.beginPath();
      c.arc(flareX + Math.sin(t * 2 + si) * 12, sy, 14 + si * 7, 0, Math.PI * 2);
      c.fill();
    }

    // Muddy shell-scarred dusk ridge terrain (y = 1020..SCENE_H)
    mountains(s, 1020, '#2a2832', 210, 3.6, false);
    ground(s, 1025, -0.06);

    // Smoking disabled tank wreck on left ridge with contact shadow & cel ember glow
    drawContactShadow(c, 205, 1094, 112, 16, 0.48);
    c.save();
    c.translate(205, 1072);
    c.rotate(-0.09);
    c.translate(-205, -1072);
    tank(s, b, 205, 1072, 0.74, false, 0.16, false);
    c.restore();
    glowAt(c, 222, 1036, 62, '#ea580c', 0.45 + 0.1 * Math.sin(t * 5));
    for (let sm = 0; sm < 8; sm++) {
      const sp = (t * 0.44 + sm * 0.125) % 1;
      c.fillStyle = `rgba(24, 26, 34, ${0.58 * (1 - sp)})`;
      c.beginPath();
      c.arc(212 + Math.sin(t * 1.5 + sm) * 20 + sp * 48, 1020 - sp * 340, 28 + sp * 52, 0, Math.PI * 2);
      c.fill();
    }

    // Two articulated medics carrying a stretcher with crimson flare rim-lighting across the ridge
    const carryX = lerp(415, 650, u);
    const carryY = 1142;
    const stepBob = Math.abs(Math.sin(t * 5.2)) * 3.2;
    const stY = carryY - 38 - stepBob;

    drawContactShadow(c, carryX, carryY + 18, 138, 15, 0.5);
    for (const [mx, ph] of [[carryX - 112, 0], [carryX + 112, Math.PI]] as const) {
      drawContactShadow(c, mx, carryY + 16, 28, 7, 0.45);
      soldier(s, b, mx, carryY + 12, 0.98, ph, 'none', false, { moving: true });
      // Red flare rim highlight across medic helmet & shoulder
      c.strokeStyle = 'rgba(248, 113, 113, 0.85)';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(mx + 2, carryY - 78, 15, -Math.PI * 0.75, 0.1);
      c.stroke();
      // Medic helmet white badge & red cross
      rrect(c, mx - 8, carryY - 82, 16, 12, 2, '#f8fafc', 1.6);
      c.fillStyle = '#dc2626';
      c.fillRect(mx - 2, carryY - 80, 4, 8);
      c.fillRect(mx - 4, carryY - 78, 8, 4);
      drawArticulatedLimb25D(c, mx + 4, carryY - 62, mx + 2, carryY - 46, mx, stY + 2, 5.2, '#475569', INK);
    }

    // Cel-shaded field stretcher suspended between medics + wounded soldier with red flare rim-light
    c.strokeStyle = '#334155';
    c.lineWidth = 6.5;
    c.beginPath();
    c.moveTo(carryX - 120, stY);
    c.lineTo(carryX + 120, stY);
    c.stroke();
    drawCelShadedShape(
      c,
      [[carryX - 92, stY - 8], [carryX + 92, stY - 8], [carryX + 92, stY + 10], [carryX - 92, stY + 10]],
      '#57534e',
      { lineWidth: 3, highlightColor: 'rgba(248, 113, 113, 0.65)' },
    );
    drawCelShadedShape(
      c,
      [[carryX - 54, stY - 26], [carryX + 58, stY - 22], [carryX + 76, stY - 8], [carryX - 80, stY - 8]],
      '#64748b',
      { lineWidth: 3, highlightColor: 'rgba(248, 113, 113, 0.78)' },
    );
    c.beginPath();
    c.arc(carryX - 66, stY - 22, 11, 0, Math.PI * 2);
    fs(c, '#d6b494', 2.4);

    // Abundant diagonal wind-driven rain streaks across sky & terrain
    c.strokeStyle = 'rgba(226, 232, 240, 0.36)';
    c.lineWidth = 1.9;
    for (let ri = 0; ri < 64; ri++) {
      const rx = ((ri * 137 + t * 310) % (SCENE_W + 180)) - 90;
      const ry = 280 + ((ri * 193 + t * 920) % 1020);
      c.beginPath();
      c.moveTo(rx, ry);
      c.lineTo(rx - 22, ry + 56);
      c.stroke();
    }

    // Foreground sandbag ridge silhouette passing the lens
    drawForegroundSilhouette(c, SCENE_W, SCENE_H, t, 'sandbag');
  },
  MEMORIAL_BOOTS_HELMET_FIELD(s) {
    const { c, t, b, era } = s;
    // Band of Brothers / All Quiet quiet golden dawn mist over empty scarred field
    const skyG = c.createLinearGradient(0, 0, 0, 1080);
    skyG.addColorStop(0, '#1e293b');
    skyG.addColorStop(0.45, '#645460');
    skyG.addColorStop(0.8, '#d98a5f');
    skyG.addColorStop(1, '#fbd38d');
    c.fillStyle = skyG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Soft glowing golden dawn sun disc + crepuscular rays fanning upward
    glowAt(c, CX, 1020, 620, '#fde68a', 0.48);
    c.fillStyle = '#fef3c7';
    c.beginPath();
    c.arc(CX, 1025, 92, 0, Math.PI * 2);
    c.fill();
    for (let i = -2; i <= 2; i++) {
      const rx = CX + i * 195;
      const rayG = c.createLinearGradient(CX, 1025, rx, 260);
      rayG.addColorStop(0, 'rgba(254, 243, 199, 0.2)');
      rayG.addColorStop(1, 'rgba(254, 243, 199, 0)');
      c.fillStyle = rayG;
      poly(c, [[CX - 36, 1025], [CX + 36, 1025], [rx + 120, 260], [rx - 90, 260]], 'rgba(0,0,0,0)', 0);
      c.fill();
    }

    // Quiet scarred dawn hills & muddy ash field (y = 1015..SCENE_H)
    mountains(s, 1015, '#3b3338', 135, 2.8, false);
    ground(s, 1025, -0.08);

    // Slow drifting ground mist ribbons across the battlefield
    for (let mi = 0; mi < 5; mi++) {
      const mx = ((mi * 290 + t * 24) % (SCENE_W + 320)) - 160;
      c.fillStyle = 'rgba(254, 243, 199, 0.14)';
      c.beginPath();
      c.ellipse(mx, 1065 + (mi % 2) * 44, 185, 22, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Three soldier's-cross memorial markers (inverted rifle, combat boots, helmet, swaying dog tags)
    const markers: Array<[number, number, number]> = [
      [270, 1140, 0.84],
      [CX, 1180, 1.18],
      [815, 1132, 0.8],
    ];
    for (let i = 0; i < markers.length; i++) {
      const [mx, my, mk] = markers[i];
      c.save();
      c.translate(mx, my);
      c.scale(mk, mk);

      contactShadow(c, 0, 8, 52, 11, 0.48);

      // Pair of muddy combat boots standing beside the bayonet-planted rifle
      for (const bx of [-28, 8]) {
        rrect(c, bx, -24, 18, 28, 3, '#29221d', 2.8);
        rrect(c, bx - 3, -6, 26, 12, 4, '#1c1917', 2.8);
      }

      // Inverted vertical rifle silhouette planted in soil
      rrect(c, -5, -138, 10, 140, 2, '#27272a', 3);
      rrect(c, -11, -138, 22, 24, 3, '#452b1a', 2.6);

      // Gently swaying dog-tag chain near trigger guard
      const sway = Math.sin(t * 2.1 + i * 1.4) * 5;
      c.strokeStyle = '#cbd5e1';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(4, -76);
      c.lineTo(14 + sway, -54);
      c.stroke();
      c.fillStyle = '#e2e8f0';
      c.fillRect(10 + sway, -54, 7, 10);

      // Era-authentic helmet perched solemnly atop rifle butt with golden dawn rim highlight
      if (era === 'WWI') {
        poly(c, [[-34, -134], [34, -134], [24, -156], [-24, -156]], b.armor, 3.2);
      } else {
        c.beginPath();
        c.arc(0, -138, 26, Math.PI, 0);
        c.closePath();
        fs(c, b.armor, 3.2);
      }
      c.strokeStyle = 'rgba(254, 243, 199, 0.78)';
      c.lineWidth = 2.4;
      c.beginPath();
      c.arc(0, -138, 24, Math.PI * 1.12, Math.PI * 1.88);
      c.stroke();
      c.restore();
    }

    // Soft floating ash particles drifting slowly upward in sunrise light
    for (let ai = 0; ai < 26; ai++) {
      const ax = (ai * 151 + Math.sin(t * 0.9 + ai) * 28) % SCENE_W;
      const ay = 1220 - ((ai * 97 + t * (26 + (ai % 4) * 7)) % 760);
      c.fillStyle = 'rgba(255, 247, 237, 0.42)';
      c.beginPath();
      c.arc(ax, ay, 1.8 + (ai % 2) * 1.1, 0, Math.PI * 2);
      c.fill();
    }
  },
  SURRENDER_WHITE_FLAG_RUINS(s) {
    const { c, t, u, b, r } = s;
    // Stalingrad / Dunkirk shattered grey ruined city square in cold ash smoke
    const bgG = c.createLinearGradient(0, 0, 0, 1120);
    bgG.addColorStop(0, '#181e27');
    bgG.addColorStop(0.55, '#2b323d');
    bgG.addColorStop(1, '#47505e');
    c.fillStyle = bgG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    clouds(s, 360, 5, 0.24);
    skyline(s, 1085, 0.01, '#262d38');

    // Jagged bombed concrete archway & fallen masonry beams across ruins
    poly(c, [[0, 620], [185, 680], [235, 1085], [0, 1085]], '#2e3540', 4.5);
    poly(c, [[SCENE_W, 590], [885, 675], [840, 1085], [SCENE_W, 1085]], '#29303b', 4.5);
    ground(s, 1085, -0.08);

    // Cold pale smoke drifting slowly across bombed rubble
    for (let si = 0; si < 7; si++) {
      const sx = ((si * 210 + t * 32) % (SCENE_W + 240)) - 120;
      c.fillStyle = 'rgba(203, 213, 225, 0.16)';
      c.beginPath();
      c.arc(sx, 1075 + (si % 2) * 32, 68 + (si % 3) * 26, 0, Math.PI * 2);
      c.fill();
    }

    // Opposing enemy tanks halted on right rubble flank, barrels lowered silently (+0.18 rad)
    tank(s, r, 845, 1112, 0.92, true, 0.16, true);
    tank(s, r, 995, 1082, 0.62, true, 0.14, false);

    // Exhausted defenders emerging slowly from left rubble carrying a crisp white truce flag (scaled to tanks)
    const marchX = lerp(225, 425, ease(u));
    const surrK = lockedSoldierScale('tank', 0.92);
    soldier(s, b, marchX - 66, 1152, surrK * 0.96, 0.4, 'none', false, { moving: true });
    soldier(s, b, marchX - 28, 1164, surrK, 1.3, 'none', false, { moving: true });
    soldier(s, b, marchX + 16, 1156, surrK * 1.04, 2.2, 'none', false, { moving: true });

    // Tall staff held aloft with crisp fluttering white surrender truce cloth
    const poleX = marchX + 34;
    const poleTop = 945;
    c.strokeStyle = INK;
    c.lineWidth = 6.5;
    c.beginPath();
    c.moveTo(poleX, 1142);
    c.lineTo(poleX, poleTop);
    c.stroke();
    c.strokeStyle = '#cbd5e1';
    c.lineWidth = 3;
    c.stroke();

    const wave1 = Math.sin(t * 2.8) * 10;
    const wave2 = Math.cos(t * 3.4) * 12;
    poly(
      c,
      [
        [poleX, poleTop + 4],
        [poleX - 62, poleTop + 14 + wave1],
        [poleX - 118, poleTop + 8 + wave2],
        [poleX - 114, poleTop + 76 + wave2],
        [poleX - 58, poleTop + 82 + wave1],
        [poleX, poleTop + 72],
      ],
      '#f8fafc',
      3.5,
    );
  },
  };
}

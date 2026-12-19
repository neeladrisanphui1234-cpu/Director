// Auto-extracted from src/sim/sceneArchetypes.ts (PASS3 split: naval)
// Contains 13 scene drawers verbatim. Zero circular imports.

export type Pass3SceneDrawer = (s: any) => void;

export function createNavalDrawers(h: Record<string, any>): Record<string, Pass3SceneDrawer> {
  const {
  CX,
  INK,
  SCENE_H,
  SCENE_W,
  angledShadow25D,
  backdrop,
  clamp01,
  clouds,
  contactShadow,
  drawAmbientMotes,
  drawCelShadedShape,
  drawContactShadow,
  drawCountryRoundel,
  drawEnvLayer,
  drawGroundedShadow,
  drawImpactBloom,
  drawInterceptShatter25D,
  drawLayeredHorizon,
  drawMastFlag,
  drawMountedFlag,
  drawRimStroke,
  ease,
  fs,
  getDestroyerRigImages,
  getDestroyerWeaponWorldPos,
  getHypersonicWarheadImage,
  glowAt,
  ground,
  heli,
  ifv,
  jet,
  lerp,
  lockedSoldierScale,
  missile,
  mountains,
  muzzleFlash,
  parallaxMidground25D,
  poly,
  resolveAttackerDefender,
  resolveCountryHardware,
  ring,
  rrect,
  sea,
  shadeHex,
  ship,
  skyline,
  soldier,
  sparks,
  spawnMaterialDebris,
  styleInk,
  styleTheme,
  sub,
  tank,
  truck,
  withAlpha
  } = h;

  return {
  FLEET_SORTIE_LINE(s) {
    const { c, t, b } = s;
    backdrop(s, 0.52);
    clouds(s, 360, 5, 0.16);
    // Sunlit maritime horizon bloom
    glowAt(c, CX, 900, 520, '#ffd498', 0.2);
    sea(s, 900, '#27779e', '#072235', 8);
    // Escort patrol helicopter hovering over task force
    heli(s, b, 240 + ((t * 55) % 680), 690 + Math.sin(t * 2.6) * 8, 0.52, false);
    // Echelon surface strike group
    for (let i = 0; i < 3; i++) {
      ship(s, b, 320 + i * 215 + Math.sin(t * 1.4 + i) * 5, 995 + i * 145, 0.68 + i * 0.22, false);
    }
  },
  SUB_SURFACE_TRANSIT(s) {
    const { c, t, b } = s;
    backdrop(s, 0.56);
    clouds(s, 360, 4, 0.15);
    const horizonY = 955;
    sea(s, horizonY, '#26759c', '#051d2e', 7);

    // Distant escort frigate positioned cleanly BELOW the sea horizon line (never floating in sky!)
    ship(s, b, 835, horizonY + 58, 0.38, false);

    // Surfacing submarine hull clipped at dynamic waterline
    const waveY = 1095 + Math.sin(t * 2.2) * 5;
    c.save();
    c.beginPath();
    c.rect(0, 0, SCENE_W, waveY);
    c.clip();
    sub(s, b, CX - 20, 1170, 1.45, false);
    c.restore();

    // Mast flag cleanly attached directly to the submarine's conning tower sail roof
    // sub(CX-20, 1170, 1.45): sail roof sits at x = (CX-20) + 14*1.45, y = 1170 + bob - 68*1.45
    const subBob = Math.sin(t * 1.8 + (CX - 20) * 0.01) * 4;
    const sailMastX = CX - 20 + 14 * 1.45;
    const sailMastY = 1170 + subBob - 68 * 1.45;
    drawMastFlag(c, b, sailMastX, sailMastY, 0.92, t, false, 'blue');

    // Churning whitewater bow wave & long foaming stern wake along the waterline
    for (let i = 0; i < 12; i++) {
      const k = (t * 0.85 + i / 12) % 1;
      const wx = CX - 220 - k * 420;
      c.fillStyle = `rgba(225,244,255,${0.68 * (1 - k)})`;
      c.beginPath();
      c.ellipse(wx, waveY + (i % 3) * 7, 26 + k * 42, 7 + k * 8, 0, 0, Math.PI * 2);
      c.fill();
    }
    // Bow crest splash
    for (let i = 0; i < 6; i++) {
      const sp = (t * 2.2 + i / 6) % 1;
      c.fillStyle = `rgba(240,250,255,${0.75 * (1 - sp)})`;
      c.beginPath();
      c.arc(CX + 235 - sp * 45, waveY - 6 - Math.sin(sp * Math.PI) * 28, 7 + sp * 10, 0, Math.PI * 2);
      c.fill();
    }
  },
  MARITIME_WATER_CANNON(s) {
    const { c, t, b, r } = s;
    backdrop(s, 0.56);
    clouds(s, 360, 4, 0.16);
    sea(s, 995, '#27779c', '#072235', 9);
    const bobB = Math.sin(t * 2.4 + 240 * 0.01) * 3;
    const bobR = Math.sin(t * 2.4 + 835 * 0.01) * 3;
    ship(s, b, 240, 1105, 0.85, false);
    ship(s, r, 835, 1130, 0.66, true);
    // Bow water-monitor cannon turret mounted cleanly on Blue ship deck
    const nozX = 368;
    const nozY = 1076 + bobB;
    rrect(c, nozX - 10, nozY - 8, 22, 16, 4, '#d8e4f0', 2.5);
    c.strokeStyle = INK;
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(nozX + 8, nozY - 2);
    c.lineTo(nozX + 24, nozY - 22);
    c.stroke();
    const startX = nozX + 24;
    const startY = nozY - 22;
    const endX = 765;
    const endY = 1076 + bobR;
    // High-pressure arching water-cannon stream from Blue bow monitor onto Red deck
    c.strokeStyle = 'rgba(220,244,255,0.85)';
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(startX, startY);
    c.quadraticCurveTo((startX + endX) * 0.5, 815, endX, endY);
    c.stroke();
    for (let i = 0; i < 28; i++) {
      const k = (t * 1.35 + i / 28) % 1;
      const x = startX + k * (endX - startX);
      const y = lerp(startY, endY, k) - Math.sin(k * Math.PI) * 215;
      c.fillStyle = `rgba(225,246,255,${0.86 - k * 0.45})`;
      c.beginPath();
      c.arc(x, y, 6 + k * 9, 0, Math.PI * 2);
      c.fill();
    }
    // Bursting white spray cloud on Red ship's deck
    for (let i = 0; i < 8; i++) {
      const sk = (t * 1.8 + i / 8) % 1;
      c.fillStyle = `rgba(235,248,255,${0.62 * (1 - sk)})`;
      c.beginPath();
      c.arc(endX + Math.sin(i * 2.4) * 44 * sk, endY - sk * 72, 14 + sk * 28, 0, Math.PI * 2);
      c.fill();
    }
  },
  PORT_BLOCKADE_YARD(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.56);
    clouds(s, 360, 4, 0.16);
    // Open harbor channel water
    sea(s, 960, '#24739a', '#062032', 6);

    // Distant commercial/naval ships framed cleanly in the open harbor channel
    ship(s, r, 465 + u * 55, 1085, 0.72, false);
    ship(s, b, 895, 1110, 0.62, true);

    // Glowing maritime blockade perimeter line across the harbor channel
    c.strokeStyle = '#ffd24a';
    c.setLineDash([20, 14]);
    c.lineWidth = 4.5;
    c.lineDashOffset = -t * 42;
    c.beginPath();
    c.moveTo(695, 965);
    c.lineTo(695, 1215);
    c.stroke();
    c.setLineDash([]);

    // Solid reinforced concrete quay pier / dock wall cleanly UNDER the container yard & crane legs (nothing floats!)
    // Timber/concrete pilings descending into harbor water
    for (let px = 34; px <= 830; px += 76) {
      rrect(c, px, 1245, 24, 85, 3, '#2d333d', 3);
      c.fillStyle = 'rgba(210,238,255,0.35)';
      c.fillRect(px - 6, 1296, 36, 5);
    }
    // Main concrete pier apron slab extending across foreground
    poly(c, [[0, 1215], [855, 1215], [880, 1265], [0, 1265]], '#68717f', 4);
    rrect(c, 0, 1256, SCENE_W, SCENE_H - 1256, 0, '#454d5a', 0);
    // Bright concrete dock curb & yellow safety stripe
    c.fillStyle = '#e6b83a';
    c.fillRect(0, 1217, 852, 8);

    // Grounded stacked intermodal shipping containers resting squarely on the concrete pier
    const colors = [b.primary, '#c79a3c', '#3c6382', '#9e3b33', '#4b6858'];
    for (let i = 0; i < 6; i++) {
      const cx = 36 + i * 86;
      const tiers = (i % 2) + 1;
      contactShadow(c, cx + 40, 1236, 44, 7, 0.42);
      for (let tier = 0; tier < tiers; tier++) {
        const cy = 1188 - tier * 46;
        const col = colors[(i + tier * 2) % colors.length];
        rrect(c, cx, cy, 80, 46, 3, col, 3.5);
        // Corrugated steel vertical ribs & top rim light
        c.strokeStyle = 'rgba(0,0,0,0.26)';
        c.lineWidth = 2;
        for (let rib = 12; rib < 72; rib += 12) {
          c.beginPath();
          c.moveTo(cx + rib, cy + 4);
          c.lineTo(cx + rib, cy + 42);
          c.stroke();
        }
        c.fillStyle = 'rgba(255,255,255,0.22)';
        c.fillRect(cx + 3, cy + 3, 74, 5);
      }
    }

    // Giant port gantry crane anchored squarely onto the concrete pier rails (x = 590..790, y = 1235)
    c.save();
    // Crane shadow on concrete deck
    contactShadow(c, 690, 1238, 125, 14, 0.48);
    // Steel A-frame gantry legs & cross-braces
    c.strokeStyle = INK;
    c.lineWidth = 16;
    c.beginPath();
    c.moveTo(598, 1234);
    c.lineTo(626, 748);
    c.lineTo(768, 748);
    c.lineTo(796, 1234);
    // Cantilevered harbor boom extending out over the channel
    c.moveTo(520, 748);
    c.lineTo(955, 748);
    // Support cable stays to crane apex
    c.moveTo(697, 650);
    c.lineTo(540, 748);
    c.moveTo(697, 650);
    c.lineTo(935, 748);
    c.moveTo(626, 748);
    c.lineTo(697, 650);
    c.lineTo(768, 748);
    c.stroke();
    c.strokeStyle = '#dca92e';
    c.lineWidth = 8;
    c.stroke();
    // Operator cab & suspended container spreader
    rrect(c, 744, 756, 46, 34, 4, '#242b36', 3);
    const trolleyX = 835 + Math.sin(t * 1.1) * 32;
    c.strokeStyle = INK;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(trolleyX - 18, 754);
    c.lineTo(trolleyX - 18, 868);
    c.moveTo(trolleyX + 18, 754);
    c.lineTo(trolleyX + 18, 868);
    c.stroke();
    rrect(c, trolleyX - 30, 868, 60, 14, 3, '#dca92e', 3);
    c.restore();

    drawMountedFlag(c, b, 92, 1245, 58, t, { mount: 'pole', staffHeight: 240, side: 'blue' });
  },
  SUB_VLS_HATCH_OPEN(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.12);
    // Deep ocean underwater caustics & vertical sunlit shafts
    const waterG = c.createLinearGradient(0, 0, 0, SCENE_H);
    waterG.addColorStop(0, '#09436b');
    waterG.addColorStop(0.45, '#04233d');
    waterG.addColorStop(1, '#020c18');
    c.fillStyle = waterG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    for (let i = 0; i < 6; i++) {
      const rx = 120 + i * 165 + Math.sin(t * 0.8 + i) * 28;
      const beam = c.createLinearGradient(rx, 0, rx + 70, 1280);
      beam.addColorStop(0, 'rgba(130,225,255,0.18)');
      beam.addColorStop(1, 'rgba(130,225,255,0)');
      c.fillStyle = beam;
      c.beginPath();
      c.moveTo(rx - 30, 0);
      c.lineTo(rx + 40, 0);
      c.lineTo(rx + 170, 1280);
      c.lineTo(rx - 90, 1280);
      c.closePath();
      c.fill();
    }

    // Ballistic missile submarine cruising underwater (`b`)
    const subX = CX - 20;
    const subY = 980 + Math.sin(t * 1.4) * 8;
    sub(s, b, subX, subY, 1.65, false, 0.96);

    // 4 heavy VLS missile tubes + hydraulic hatches swinging open along dorsal hull behind sail
    for (let i = 0; i < 4; i++) {
      const tx = subX - 185 + i * 68;
      const ty = subY - 58;
      const openK = ease(clamp01((u - (0.12 + i * 0.14)) / 0.25));

      // Tube shaft dark interior + glowing ballistic warhead shroud inside
      rrect(c, tx - 20, ty - 6, 40, 28, 3, '#070c14', 3);
      if (openK > 0.2) {
        glowAt(c, tx, ty - 2, 34 * openK, '#fbbf24', 0.48 * openK);
        poly(c, [[tx - 11, ty + 16], [tx + 11, ty + 16], [tx + 8, ty - 14 * openK], [tx, ty - 24 * openK], [tx - 8, ty - 14 * openK]], '#e2e8f0', 2);
      }

      // Swinging hydraulic armored hatch cover
      c.save();
      c.translate(tx - 22, ty - 6);
      c.rotate(-openK * 1.45);
      rrect(c, 0, -10, 44, 11, 2, '#475569', 3);
      c.restore();

      // Streaming rising air bubble columns escaping open tube
      if (openK > 0.15) {
        for (let k = 0; k < 7; k++) {
          const bp = (t * 0.9 + i * 0.2 + k * 0.14) % 1;
          const bx = tx + Math.sin(t * 4 + k + i) * 14;
          const by = ty - 14 - bp * 360;
          c.fillStyle = `rgba(210,245,255,${(1 - bp) * 0.72 * openK})`;
          c.beginPath();
          c.arc(bx, by, 3 + (1 - bp) * 6, 0, Math.PI * 2);
          c.fill();
        }
      }
    }
  },
  CUTSCENE_EVAC_LAST_SEAT(s) {
    const { c, t, u, stylePreset } = s;
    const b = styleTheme(s, s.b);
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isFlir = stylePreset === 'FLIR_RECON';
    if (u < 0.34) {
      // Cut 1: Low-angle helicopter rear ramp in swirling dust & floodlights
      const drift = Math.sin(t * 1.4) * 2.0;
      c.save();
      c.translate(drift, drift * 0.5);
      backdrop(s, 0.58);
      parallaxMidground25D(s, 1180, { samSilhouettes: false, smokePlumes: 3, shiftDir: -1 });
      ground(s, 1180, -0.15);

      // Cargo ramp floodlight cone
      const floodCol = isNeon ? '#00f5ff' : isFlir ? '#ffb020' : '#f59e0b';
      glowAt(c, CX, 780, 420, floodCol, 0.45);
      const cone = c.createLinearGradient(CX, 720, CX, 1340);
      cone.addColorStop(0, isNeon ? 'rgba(0,245,255,0.42)' : 'rgba(255,212,120,0.45)');
      cone.addColorStop(1, 'rgba(255,212,120,0.02)');
      c.fillStyle = cone;
      c.beginPath();
      c.moveTo(390, 720);
      c.lineTo(690, 720);
      c.lineTo(910, 1350);
      c.lineTo(170, 1350);
      c.closePath();
      c.fill();

      // Rear low-angle cargo helicopter silhouette hovering just above LZ
      angledShadow25D(c, CX, 1265, 360, 34, 24, 0.58);
      c.fillStyle = isNeon ? 'rgba(0,245,255,0.28)' : isFlir ? 'rgba(255,176,32,0.26)' : 'rgba(215,232,248,0.28)';
      c.beginPath();
      c.ellipse(CX, 495, 495, 32, 0, 0, Math.PI * 2);
      c.fill();
      poly(c, [[150, 825], [220, 560], [860, 560], [930, 825], [820, 930], [260, 930]], isFlir ? '#f59e0b' : b.armor, 6);
      if (isFlir) glowAt(c, CX, 660, 220, '#fef08a', 0.42);
      // Open illuminated cargo bay & lowered hydraulic ramp
      rrect(c, 345, 650, 390, 275, 16, isNeon ? '#100426' : '#141822', 5);
      poly(c, [[355, 920], [725, 920], [805, 1185], [275, 1185]], isNeon ? '#261447' : '#334155', 5);

      // Running soldiers scrambling up ramp + rotor-wash dust vortex
      for (let i = 0; i < 3; i++) {
        soldier(s, s.b, 340 + i * 165, 1165 - i * 28, 0.86, t * 2 + i, 'rifle', i > 1, {
          stance: 'low_ready',
          noFire: true,
        });
      }
      for (let d = 0; d < 12; d++) {
        const k = (t * 1.4 + d / 12) % 1;
        const side = d % 2 === 0 ? 1 : -1;
        c.fillStyle = isNeon
          ? `rgba(255,42,133,${0.32 * (1 - k)})`
          : isFlir
            ? `rgba(255,176,32,${0.34 * (1 - k)})`
            : `rgba(186,166,136,${0.4 * (1 - k)})`;
        c.beginPath();
        c.arc(CX + side * (160 + k * 360), 1235 - Math.sin(k * Math.PI) * 55, 32 + k * 42, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    } else if (u < 0.68) {
      // Cut 2: Intense close-up outstretched hand grab
      const cu = clamp01((u - 0.34) / 0.34);
      const clasp = ease(clamp01(cu * 1.4));
      c.save();

      const bg = c.createLinearGradient(0, 0, SCENE_W, SCENE_H);
      if (isNeon) {
        bg.addColorStop(0, '#0b0320');
        bg.addColorStop(0.5, '#ff2a85');
        bg.addColorStop(1, '#12052c');
      } else if (isFlir) {
        bg.addColorStop(0, '#04070b');
        bg.addColorStop(0.5, '#1e293b');
        bg.addColorStop(1, '#04070b');
      } else {
        bg.addColorStop(0, '#1e1b2e');
        bg.addColorStop(0.5, '#7c2d12');
        bg.addColorStop(1, INK);
      }
      c.fillStyle = bg;
      c.fillRect(0, 0, SCENE_W, SCENE_H);
      glowAt(c, 360, 560, 480, isNeon ? '#00f5ff' : '#fbbf24', 0.45);

      const topY = lerp(680, 790, clasp);
      poly(
        c,
        [[110, 260], [320, 240], [505, topY - 45], [395, topY + 25], [160, 450]],
        isFlir ? '#fef08a' : b.armorHighlight,
        7,
      );
      poly(
        c,
        [[395, topY + 25], [505, topY - 45], [595, topY + 25], [545, topY + 110], [420, topY + 95]],
        isNeon ? '#00f5ff' : isFlir ? '#f59e0b' : '#1f2937',
        6,
      );

      const botY = lerp(1040, 860, clasp);
      poly(
        c,
        [[970, 1460], [740, 1480], [510, botY + 80], [600, botY + 10], [890, 1240]],
        isFlir ? '#f59e0b' : b.armor,
        7,
      );
      poly(
        c,
        [[510, botY + 80], [600, botY + 10], [515, botY - 85], [430, botY - 45], [440, botY + 55]],
        isNeon ? '#ff2a85' : isFlir ? '#fde047' : '#374151',
        6,
      );

      const sparkCol = isNeon ? '#00f5ff' : '#fde047';
      ring(c, 520, (topY + botY) * 0.5, 55 + Math.sin(t * 14) * 14, sparkCol, 0.72 * clasp, 5);
      sparks(c, 520, (topY + botY) * 0.5, t, 18, isNeon ? '#ff2a85' : '#ffbe55', 140);
      c.restore();
    } else {
      // Cut 3: Chopper banking steeply away across dusk sky popping IR decoy flares
      const cu = clamp01((u - 0.68) / 0.32);
      backdrop(s, 0.68);
      clouds(s, 420, 6, 0.25);
      mountains(s, 1340, '#1e2636', 250, 3.2, false);
      ground(s, 1330, -0.2);

      const hx = lerp(340, 790, ease(cu));
      const hy = lerp(980, 620, ease(cu));
      c.save();
      c.translate(hx, hy);
      c.rotate(0.24 + cu * 0.14);
      heli(s, s.b, 0, 0, 1.55, false);
      c.restore();

      // Cascading golden decoy flares trailing behind banking tailboom
      for (let i = 0; i < 10; i++) {
        const k = (cu * 1.4 + i * 0.09) % 1;
        const fx = hx - 95 - k * 210 + Math.sin(i * 2.4) * 24;
        const fy = hy + 30 + k * 340;
        c.strokeStyle = isNeon ? `rgba(0,245,255,${0.55 * (1 - k)})` : `rgba(245,240,232,${0.48 * (1 - k)})`;
        c.lineWidth = 6 * (1 - k * 0.4);
        c.beginPath();
        c.moveTo(fx, fy);
        c.lineTo(fx - 35 * k, fy - 75 * k);
        c.stroke();
        glowAt(c, fx, fy, 54 * (1 - k) + 12, isNeon ? '#ff2a85' : '#ffb838', 0.92 * (1 - k));
        c.fillStyle = '#fffbeb';
        c.beginPath();
        c.arc(fx, fy, 6 * (1 - k) + 2, 0, Math.PI * 2);
        c.fill();
      }
    }
  },
  NAVAL_CARRIER_STRIKE_GROUP(s) {
    const { c, t, u, b, stylePreset } = s;
    const th = styleTheme(s, b);
    const hw = resolveCountryHardware(b);
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isFlir = stylePreset === 'FLIR_RECON';
    const isSkiCarrier = hw.ship === 'vikrant_ski_carrier';

    if (isNeon || isFlir) {
      backdrop(s, 0.56);
      clouds(s, 330, 5, 0.2);
    } else {
      drawLayeredHorizon(c, 820, SCENE_W, SCENE_H, t, {
        skyTop: '#060C16',
        skyMid: '#102035',
        horizonGlow: '#23405E',
        ridgeFar: '#122234',
        ridgeMid: '#0D1928',
        accentColor: '#2CE8F5',
        accentAlpha: 0.11,
        ridgeAmplitude: 86,
        showGround: false,
        seed: 7.2,
      });
      clouds(s, 330, 5, 0.14);
    }

    // Deep blue ocean surface with horizon glow and animated rolling swells
    const seaY = 820;
    const seaG = c.createLinearGradient(0, seaY, 0, SCENE_H);
    seaG.addColorStop(0, isNeon ? '#161144' : isFlir ? '#0b1926' : '#18324F');
    seaG.addColorStop(0.45, isNeon ? '#0f0a30' : isFlir ? '#07111a' : '#0E2036');
    seaG.addColorStop(1, isNeon ? '#09041d' : '#060E1B');
    c.fillStyle = seaG;
    c.fillRect(0, seaY, SCENE_W, SCENE_H - seaY);

    c.strokeStyle = isNeon ? 'rgba(34,211,238,0.28)' : 'rgba(186,230,253,0.26)';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(0, seaY);
    c.lineTo(SCENE_W, seaY);
    c.stroke();

    for (let w = 0; w < 11; w++) {
      const wy = seaY + 38 + w * 86;
      c.strokeStyle = isNeon ? 'rgba(56,189,248,0.16)' : 'rgba(186,230,253,0.16)';
      c.lineWidth = 2.2;
      c.beginPath();
      for (let wx = 0; wx <= SCENE_W; wx += 48) {
        const yOff = Math.sin(wx * 0.014 + t * 2.2 + w * 1.1) * 5.5;
        if (wx === 0) c.moveTo(wx, wy + yOff);
        else c.lineTo(wx, wy + yOff);
      }
      c.stroke();
    }

    if (s.era === 'WWII' || s.era === 'WWI') {
      const isWwi = s.era === 'WWI';
      const drift = u * 72;
      // Escort warships (WWI dreadnought destroyers / WWII gun destroyers)
      c.strokeStyle = 'rgba(226, 242, 255, 0.34)';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(155 + drift * 0.45, 932);
      c.lineTo(15 + drift * 0.45, 944);
      c.moveTo(945 + drift * 0.4, 958);
      c.lineTo(1065 + drift * 0.4, 970);
      c.stroke();
      ship(s, b, 245 + drift * 0.45, 922, 0.72, false);
      ship(s, b, 855 + drift * 0.4, 948, 0.66, true);
      // Centerpiece Hero Battleship / Dreadnought firing heavy broadside salvo
      const bx = 505 + drift * 0.7;
      const by = 1142;
      ship(s, b, bx, by, 1.56, false);
      if (u > 0.25 && u < 0.85) {
        const salvoP = ((u - 0.25) * 2.1) % 1;
        if (salvoP < 0.28) {
          muzzleFlash(c, bx + 235, by - 58, -0.25, 1.35, t, '#fb923c');
        }
        const shellX = bx + 245 + salvoP * 320;
        const shellY = by - 64 - salvoP * 260 + salvoP * salvoP * 85;
        glowAt(c, shellX, shellY, 22, '#fde047', 0.85);
      }
      // Era-accurate prop fighters or biplanes flying CAP overhead
      jet(s, b, ((u * 720 + 180) % 1360) - 140, 465, 0.88, false, 0);
      jet(s, b, ((u * 720 + 40) % 1360) - 140, 545, 0.72, false, 0);
      if (isWwi) {
        // Thick coal-smoke horizon haze for WWI fleet
        for (let k = 0; k < 5; k++) {
          c.fillStyle = 'rgba(20, 24, 30, 0.26)';
          c.beginPath();
          c.ellipse(260 + k * 145, 845 - k * 12, 95, 28, -0.08, 0, Math.PI * 2);
          c.fill();
        }
      }
      return;
    }

    const drift = u * 72;

    // Helper: sleek modern gray guided-missile destroyer escort with active VLS cell
    const drawDestroyerEscort = (dx: number, dy: number, k: number, vlsLaunchPhase: number, hullTag: string) => {
      const bob = Math.sin(t * 2.3 + dx * 0.01) * 2.8;
      const useRig = !isNeon && !isFlir && getDestroyerRigImages() !== null;
      const hullDark = isNeon ? '#1b1145' : isFlir ? '#334155' : '#475569';
      const hullMid = isNeon ? '#261a5e' : isFlir ? '#64748b' : '#64748b';
      const deckCol = isNeon ? '#150c38' : '#334155';
      const bootRed = isNeon ? '#be185d' : isFlir ? '#1e293b' : '#7f1d1d';

      if (useRig) {
        ship(s, b, dx, dy, k, false, { forceDestroyer: true });
      } else {
        c.save();
        c.translate(dx, dy + bob);
        c.scale(k, k);

        // Wake trail
        for (let wk = 0; wk < 4; wk++) {
          const wf = (t * 0.9 + wk * 0.25) % 1;
          c.fillStyle = isFlir ? `rgba(255,176,32,${0.32 * (1 - wf)})` : `rgba(226,242,255,${0.44 * (1 - wf)})`;
          c.beginPath();
          c.ellipse(-185 - wf * 105, 16, 26 + wf * 24, 4.5 + wf * 3, 0, 0, Math.PI * 2);
          c.fill();
        }
        c.fillStyle = 'rgba(241,245,249,0.65)';
        c.beginPath();
        c.ellipse(185, 12, 18, 5.5, -0.2, 0, Math.PI * 2);
        c.fill();

        // Main destroyer hull + stealth flared sheer + red boot stripe
        poly(c, [[-175, -18], [156, -18], [202, -44], [182, -2], [142, 18], [-162, 18]], hullMid, 3.4);
        poly(c, [[-165, 10], [152, 10], [142, 18], [-162, 18]], bootRed, 2.0);
        c.fillStyle = deckCol;
        c.fillRect(-162, -18, 310, 6);

        // Forward 5-inch deck gun & VLS deck bank
        rrect(c, 104, -30, 28, 12, 3, hullMid, 2.2);
        c.strokeStyle = styleInk();
        c.lineWidth = 3.5;
        c.beginPath();
        c.moveTo(132, -25);
        c.lineTo(164, -32);
        c.stroke();
        rrect(c, 58, -24, 34, 7, 2, '#1e293b', 2);

        // Enclosed stealth superstructure + phased-array mast + aft hangar
        poly(c, [[-88, -18], [-70, -68], [38, -68], [60, -18]], hullDark, 3.0);
        poly(c, [[-34, -68], [-16, -112], [16, -112], [30, -68]], hullMid, 2.6);
        rrect(c, 4, -58, 22, 14, 3, th.visor, 2);
        c.fillStyle = isNeon ? th.visor : '#94a3b8';
        for (let w = -52; w < 24; w += 15) {
          c.fillRect(w, -54, 9, 5);
        }
        // Mast & spinning radar bar
        c.strokeStyle = styleInk();
        c.lineWidth = 3.2;
        c.beginPath();
        c.moveTo(0, -112);
        c.lineTo(0, -138);
        c.moveTo(-16, -126);
        c.lineTo(16, -126);
        c.stroke();

        c.fillStyle = 'rgba(248,250,252,0.78)';
        c.font = 'bold 12px "JetBrains Mono", monospace';
        c.fillText(hullTag, 118, 2);

        c.restore();
      }

      // Active VLS vertical missile launch from destroyer forward deck
      const lp = (u + vlsLaunchPhase) % 1;
      if (lp > 0.08 && lp < 0.92) {
        const fly = (lp - 0.08) / 0.84;
        const vlsOrigin = useRig
          ? getDestroyerWeaponWorldPos(s, b, dx, dy, k, false, 'vls', true)
          : { x: dx + 74 * k, y: dy + bob - 24 * k };
        const vlsX = vlsOrigin.x;
        const vlsY = vlsOrigin.y;
        const mX = vlsX + Math.pow(fly, 1.35) * 145 * k;
        const mY = vlsY - Math.pow(fly, 0.88) * 390 * k;

        // Billowing VLS cold/hot launch cloud on deck
        if (fly < 0.48) {
          const puffK = fly / 0.48;
          for (let pf = 0; pf < 5; pf++) {
            c.fillStyle = `rgba(241,245,249,${0.62 * (1 - puffK) * (1 - pf * 0.14)})`;
            c.beginPath();
            c.arc(
              vlsX - pf * 8 * k + Math.sin(pf * 2) * 14 * puffK,
              vlsY - pf * 10 * puffK * k,
              (12 + pf * 6 + puffK * 18) * k,
              0,
              Math.PI * 2,
            );
            c.fill();
          }
        }

        // Rocket exhaust smoke trail & flame
        c.strokeStyle = isNeon ? withAlpha(th.primary, 0.65) : 'rgba(241,245,249,0.72)';
        c.lineWidth = 7 * k;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(vlsX, vlsY);
        c.quadraticCurveTo(vlsX + 26 * fly * k, vlsY - 210 * fly * k, mX, mY);
        c.stroke();

        glowAt(c, mX, mY + 8 * k, 34 * k, '#fb923c', 0.75);
        const ang = Math.atan2(mY - vlsY, mX - vlsX);
        c.save();
        c.translate(mX, mY);
        c.rotate(ang);
        poly(c, [[-14 * k, -3.5 * k], [12 * k, -3.5 * k], [20 * k, 0], [12 * k, 3.5 * k], [-14 * k, 3.5 * k]], '#f8fafc', 2);
        c.fillStyle = th.primary;
        c.fillRect(-6 * k, -3 * k, 8 * k, 6 * k);
        c.restore();
      }
    };

    // Flanking modern gray guided-missile destroyer escorts (mid-ocean band) + waterline shadows
    drawGroundedShadow(c, 240 + drift * 0.5, 938, 250, 0.42);
    drawDestroyerEscort(240 + drift * 0.5, 922, 0.74, 0.02, 'DDG-108');
    drawGroundedShadow(c, 845 + drift * 0.45, 962, 230, 0.4);
    drawDestroyerEscort(845 + drift * 0.45, 948, 0.68, 0.42, 'DDG-114');

    // Hero multi-layer 2.5D Aircraft Carrier centerpiece (angled flight deck, island, parked + launching jets)
    const cx = 495 + drift * 0.72;
    const cy = 1135 + Math.sin(t * 1.45) * 3.5;
    drawGroundedShadow(c, cx, cy + 48, 740, 0.52);
    const ck = 1.06;
    const carrierHull = isNeon ? '#180d3d' : isFlir ? '#334155' : '#475569';
    const carrierSide = isNeon ? '#10082a' : isFlir ? '#1e293b' : '#334155';
    const deckColor = isNeon ? '#0d0622' : isFlir ? '#475569' : '#2b3444';
    const waterRed = isNeon ? '#be185d' : isFlir ? '#0f172a' : '#7f1d1d';

    c.save();
    c.translate(cx, cy);
    c.scale(ck, ck);

    // Wide stern wake + Kelvin bow V-foam
    for (let sw = 0; sw < 6; sw++) {
      const wf = (t * 0.75 + sw / 6) % 1;
      c.fillStyle = isFlir ? `rgba(255,176,32,${0.32 * (1 - wf)})` : `rgba(226,242,255,${0.48 * (1 - wf)})`;
      c.beginPath();
      c.ellipse(-365 - wf * 155, 36 + (sw % 2 === 0 ? -7 : 7), 44 + wf * 42, 7 + wf * 6, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.strokeStyle = 'rgba(241,245,249,0.58)';
    c.lineWidth = 4.5;
    c.beginPath();
    c.moveTo(355, 36);
    c.lineTo(-420, 108);
    c.moveTo(355, 36);
    c.lineTo(-340, 2);
    c.stroke();

    // Multi-tier lower hull + red anti-fouling boot stripe + sponson shadows
    poly(
      c,
      [[-345, -10], [295, -10], [362, 16], [330, 44], [-318, 44], [-358, 18]],
      carrierHull,
      4.2,
    );
    poly(c, [[-326, 29], [342, 29], [330, 44], [-318, 44]], waterRed, 2.4);
    // Hangar bay openings & hull armor sponsons
    poly(c, [[-295, -8], [260, -8], [248, 22], [-285, 22]], carrierSide, 2.6);
    for (const bx of [-165, 35, 165]) {
      rrect(c, bx, -2, 54, 20, 3, '#0f172a', 2);
    }

    // Sweeping 2.5D angled flight deck overhang (top oblique perspective)
    const bowTipY = isSkiCarrier ? -96 : -54;
    const deckPts: Array<[number, number]> = isSkiCarrier
      ? [[-368, -22], [-318, -74], [95, -74], [190, -68], [358, bowTipY], [372, -46], [285, -10], [-348, -10]]
      : [[-372, -20], [-320, -76], [280, -64], [368, bowTipY], [378, -24], [285, -8], [-348, -10]];
    poly(c, deckPts, deckColor, 4.2);

    // Deck safety edge stripe & angled landing corridor stripes
    c.strokeStyle = '#f8fafc';
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(-344, -22);
    c.lineTo(280, -14);
    c.stroke();

    // Angled landing area centerline (dashed yellow/white) + arresting wires
    c.save();
    c.strokeStyle = '#facc15';
    c.lineWidth = 3.2;
    c.setLineDash([18, 14]);
    c.beginPath();
    c.moveTo(-332, -46);
    c.lineTo(148, -26);
    c.stroke();
    c.setLineDash([]);

    // 4 arresting wires across landing zone
    c.strokeStyle = 'rgba(226,232,240,0.65)';
    c.lineWidth = 2;
    for (let w = 0; w < 4; w++) {
      const wx = -255 + w * 26;
      c.beginPath();
      c.moveTo(wx, -64);
      c.lineTo(wx + 12, -22);
      c.stroke();
    }

    // Bow catapult tracks (or ski-jump ramp rails)
    c.strokeStyle = '#facc15';
    c.lineWidth = 3.4;
    c.beginPath();
    c.moveTo(110, -48);
    c.lineTo(348, bowTipY + 12);
    c.moveTo(135, -32);
    c.lineTo(352, bowTipY + 26);
    c.stroke();
    c.restore();

    // Parked carrier-wing aircraft spotted neatly on aft/mid deck
    const drawDeckJet = (jx: number, jy: number, ang: number, jk: number) => {
      c.save();
      c.translate(jx, jy);
      c.rotate(ang);
      c.scale(jk, jk);
      poly(c, [[-26, 0], [-6, -15], [22, -4], [30, 0], [22, 4], [-6, 15]], th.armorHighlight, 2.2);
      c.fillStyle = th.visor;
      c.beginPath();
      c.ellipse(12, 0, 7, 2.6, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    };
    drawDeckJet(-215, -56, -0.35, 0.92);
    drawDeckJet(-145, -56, -0.35, 0.92);
    drawDeckJet(-75, -54, -0.32, 0.92);
    drawDeckJet(195, -52, 0.14, 0.92);

    // Multi-tier starboard Island Superstructure with radar arrays, bridge windows, lattice mast + rim light
    const ix = isSkiCarrier ? 18 : -48;
    poly(c, [[ix - 54, -56], [ix - 40, -148], [ix + 48, -148], [ix + 64, -56]], isNeon ? '#261a5e' : '#64748b', 3.6);
    poly(c, [[ix - 34, -148], [ix - 22, -196], [ix + 34, -196], [ix + 44, -148]], carrierHull, 3.2);
    drawRimStroke(c, [[ix - 22, -195], [ix + 34, -195]], 'rgba(44, 232, 245, 0.68)', 1.8);
    // Bridge & flight-control glass
    rrect(c, ix - 22, -138, 56, 16, 3, th.visor, 2.2);
    rrect(c, ix - 14, -178, 36, 12, 3, th.visor, 2);
    // Phased-array octagonal radar panels
    rrect(c, ix - 36, -112, 22, 22, 4, '#cbd5e1', 2.2);
    rrect(c, ix + 16, -112, 20, 20, 4, '#cbd5e1', 2.2);
    // Hull number on island side
    c.fillStyle = '#f8fafc';
    c.font = '900 18px "JetBrains Mono", monospace';
    c.textAlign = 'center';
    c.fillText(hw.key === 'INDIA' ? 'R11' : hw.key === 'USA' ? '78' : '01', ix + 4, -72);
    c.textAlign = 'left';
    // Lattice communications mast + spinning air-search radar bar
    c.strokeStyle = styleInk();
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(ix + 8, -196);
    c.lineTo(ix + 8, -246);
    c.moveTo(ix - 18, -224);
    c.lineTo(ix + 34, -224);
    c.stroke();
    const radW = 24 * Math.max(0.25, Math.abs(Math.cos(t * 3.1)));
    c.fillStyle = '#e2e8f0';
    c.fillRect(ix + 8 - radW, -250, radW * 2, 6);

    if (!isNeon && !isFlir) drawCountryRoundel(c, hw, -235, 6, 8.5);
    c.restore();

    // Faction mast flag atop carrier island
    drawMastFlag(c, b, cx + (isSkiCarrier ? 26 : -40) * ck, cy - 232 * ck, ck * 0.95, t, false, 'blue');

    // Steam catapult / ski-jump launching jet clearing the carrier bow!
    const launchCycle = (u * 1.15) % 1;
    const catX = cx + 120 * ck + launchCycle * 460;
    const catY = cy - 48 * ck - Math.pow(launchCycle, 1.5) * 290;
    // White steam-catapult wisp across bow deck
    if (launchCycle < 0.55) {
      for (let st = 0; st < 5; st++) {
        c.fillStyle = `rgba(241,245,249,${0.48 * (1 - launchCycle / 0.55)})`;
        c.beginPath();
        c.ellipse(cx + (150 + st * 42) * ck, cy - (50 + st * 6) * ck, 26 + st * 6, 8, -0.1, 0, Math.PI * 2);
        c.fill();
      }
    }
    jet(s, b, catX, catY, 0.78, false, 1.25);

    // Overhead Combat Air Patrol (CAP) fighters cleanly above carrier (inside safe focal zone)
    jet(s, b, ((u * 780 + 180) % 1360) - 140, 465, 0.88, false, 1.0);
    jet(s, b, ((u * 780 + 40) % 1360) - 140, 545, 0.72, false, 0.8);
  },
  SUBMARINE_TORPEDO_AMBUSH(s) {
    const { c, t, u, b, r, stylePreset } = s;
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isFlir = stylePreset === 'FLIR_RECON';

    // Deep-ocean abyssal gradient (#040d18 to #0a1f33)
    const abyssG = c.createLinearGradient(0, 0, 0, SCENE_H);
    abyssG.addColorStop(0, isNeon ? '#140638' : '#0a1f33');
    abyssG.addColorStop(0.22, isNeon ? '#0d0428' : '#071728');
    abyssG.addColorStop(1, isNeon ? '#04010f' : '#040d18');
    c.fillStyle = abyssG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Subtle surface sheen band & distant surface warship silhouette in upper third
    const surfY = 390;
    const surfG = c.createLinearGradient(0, 0, 0, surfY);
    surfG.addColorStop(0, isFlir ? 'rgba(255,176,32,0.18)' : 'rgba(56, 189, 248, 0.22)');
    surfG.addColorStop(1, 'rgba(10, 31, 51, 0)');
    c.fillStyle = surfG;
    c.fillRect(0, 0, SCENE_W, surfY);

    // Caustic light shafts angling down from ocean surface
    for (let i = 0; i < 6; i++) {
      const sx = 90 + i * 185 + Math.sin(t * 0.8 + i) * 28;
      const shaftG = c.createLinearGradient(sx, 0, sx + 120, 1080);
      shaftG.addColorStop(0, isFlir ? 'rgba(255,176,32,0.14)' : 'rgba(125, 211, 252, 0.16)');
      shaftG.addColorStop(1, 'rgba(10, 31, 51, 0)');
      c.fillStyle = shaftG;
      c.beginPath();
      c.moveTo(sx - 28, 0);
      c.lineTo(sx + 46, 0);
      c.lineTo(sx + 210, 1080);
      c.lineTo(sx + 20, 1080);
      c.closePath();
      c.fill();
    }

    // Distant enemy surface warship silhouette at top third
    const targetX = 760 - u * 55;
    const targetY = 395;
    ship(s, r, targetX, targetY, 0.56, true);

    // Subtle sonar sweep wedge & expanding ping rings from submarine bow sonar
    const subX = 335 + u * 62;
    const subY = 1140 + Math.sin(t * 1.4) * 5;
    const bowX = subX + 225;
    const bowY = subY - 6;

    for (let p = 0; p < 3; p++) {
      const pf = (t * 0.68 + p / 3) % 1;
      const rad = 40 + pf * 760;
      c.strokeStyle = isFlir
        ? `rgba(255, 176, 32, ${0.52 * (1 - pf)})`
        : `rgba(56, 189, 248, ${0.52 * (1 - pf)})`;
      c.lineWidth = 3.2;
      c.beginPath();
      c.arc(bowX, bowY, rad, -Math.PI * 0.62, Math.PI * 0.18);
      c.stroke();
    }

    // Subtle HUD sonar sweep beam & depth/bearing ticks along edges
    const swAng = -Math.PI * 0.42 + Math.sin(t * 1.5) * 0.28;
    const beamG = c.createRadialGradient(bowX, bowY, 20, bowX, bowY, 860);
    beamG.addColorStop(0, 'rgba(34, 211, 238, 0.22)');
    beamG.addColorStop(1, 'rgba(34, 211, 238, 0)');
    c.fillStyle = beamG;
    c.beginPath();
    c.moveTo(bowX, bowY);
    c.arc(bowX, bowY, 860, swAng - 0.14, swAng + 0.14);
    c.closePath();
    c.fill();

    // Multi-layer 2D attack submarine silhouette + bow/sail hydroplanes
    sub(s, b, subX, subY, 1.24, false, 1);
    // Explicit bow & sail hydroplane fins for extra silhouette sharpness
    poly(c, [[subX + 125, subY - 4], [subX + 168, subY - 11], [subX + 164, subY + 3], [subX + 122, subY + 6]], shadeHex(b.armor, 0.12), 2.8);
    poly(c, [[subX - 10, subY - 58], [subX + 42, subY - 64], [subX + 38, subY - 50], [subX - 14, subY - 48]], b.armorHighlight, 2.6);

    // Launch 2 wire-guided torpedoes racing diagonally up toward target warship
    const fireP = clamp01((u - 0.12) / 0.85);
    for (let k = 0; k < 2; k++) {
      const tp = clamp01(fireP * 1.15 - k * 0.14);
      if (tp <= 0.01) continue;
      const startX = bowX + 8;
      const startY = bowY + (k === 0 ? -12 : 16);
      const endX = targetX - 30 + k * 42;
      const endY = targetY + 26;
      const tx = startX + (endX - startX) * tp;
      const ty = startY + (endY - startY) * tp;
      const ang = Math.atan2(endY - startY, endX - startX);

      // Guidance wire trailing back to submarine tube
      c.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      c.lineWidth = 1.6;
      c.setLineDash([8, 6]);
      c.beginPath();
      c.moveTo(startX, startY);
      c.lineTo(tx, ty);
      c.stroke();
      c.setLineDash([]);

      // Crisp bubble wake behind torpedo
      for (let bw = 0; bw < 14; bw++) {
        const bf = bw / 14;
        const bx = tx - Math.cos(ang) * (24 + bf * 220 * tp);
        const by = ty - Math.sin(ang) * (24 + bf * 220 * tp) + Math.sin(t * 14 + bw + k) * 4;
        c.fillStyle = `rgba(224, 242, 254, ${0.65 * (1 - bf)})`;
        c.beginPath();
        c.arc(bx, by, 2.5 + bf * 5.5, 0, Math.PI * 2);
        c.fill();
      }

      // Wire-guided torpedo body with warhead cone
      c.save();
      c.translate(tx, ty);
      c.rotate(ang);
      rrect(c, -26, -6.5, 42, 13, 4, '#334155', 2.4);
      poly(c, [[16, -6.5], [32, 0], [16, 6.5]], isFlir ? '#fbbf24' : '#f97316', 2.2);
      c.fillStyle = '#fef08a';
      c.fillRect(-30, -3.5, 5, 7);
      c.restore();
    }

    // Floating deep-sea plankton & micro-bubbles
    for (let i = 0; i < 32; i++) {
      const bx = (i * 113 + Math.sin(t * 0.7 + i) * 24) % SCENE_W;
      const by = (SCENE_H - ((i * 157 + t * (28 + (i % 4) * 10)) % SCENE_H));
      c.fillStyle = `rgba(186, 230, 253, ${0.14 + (i % 3) * 0.08})`;
      c.beginPath();
      c.arc(bx, by, 1.8 + (i % 3) * 1.1, 0, Math.PI * 2);
      c.fill();
    }

    // Subtle perimeter depth & bearing HUD ticks (clear of y=0.15 and y=0.67 safe zones)
    c.strokeStyle = 'rgba(56, 189, 248, 0.36)';
    c.lineWidth = 2;
    for (let dy = 480; dy <= 1040; dy += 56) {
      const tickLen = dy % 112 === 0 ? 18 : 9;
      c.beginPath();
      c.moveTo(42, dy);
      c.lineTo(42 + tickLen, dy);
      c.moveTo(SCENE_W - 42, dy);
      c.lineTo(SCENE_W - 42 - tickLen, dy);
      c.stroke();
    }
    for (let bx = 220; bx <= 860; bx += 64) {
      const tickH = bx % 128 === 0 ? 14 : 7;
      c.beginPath();
      c.moveTo(bx, 1520);
      c.lineTo(bx, 1520 - tickH);
      c.stroke();
    }
  },
  AMPHIBIOUS_BEACH_ASSAULT(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.46);
    clouds(s, 310, 4, 0.18);
    // Coastal cliff dunes & fortified concrete pillbox on upper beach (y = 850..960)
    mountains(s, 865, '#465261', 155, 3.2, false);
    poly(c, [[0, 865], [SCENE_W, 895], [SCENE_W, 1080], [0, 1060]], '#b89a6c', 3.5);
    // Concrete coastal bunker & Czech anti-tank hedgehogs
    poly(c, [[685, 864], [945, 864], [980, 952], [655, 952]], '#5b636e', 4);
    c.fillStyle = '#0f172a';
    c.fillRect(735, 892, 138, 16);
    if (Math.sin(t * 16) > 0.45) glowAt(c, 780, 900, 32, '#ef4444', 0.85);

    for (const hx of [210, 455, 690, 875]) {
      const hy = 975 + ((hx * 11) % 24);
      c.strokeStyle = '#1e293b';
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(hx - 20, hy - 22);
      c.lineTo(hx + 20, hy + 18);
      c.moveTo(hx + 20, hy - 22);
      c.lineTo(hx - 20, hy + 18);
      c.moveTo(hx, hy - 26);
      c.lineTo(hx, hy + 20);
      c.stroke();
    }

    // Churning coastal surf & shallow ocean (y = 1045..SCENE_H)
    sea(s, 1045, '#1b6d8c', '#072235', 7);
    // Rolling white foam surf line along wet beach
    for (let sx = -40; sx < SCENE_W + 40; sx += 95) {
      const surfY = 1045 + Math.sin(t * 2.8 + sx * 0.02) * 8;
      c.fillStyle = 'rgba(235, 248, 255, 0.56)';
      c.beginPath();
      c.ellipse(sx, surfY, 64, 9, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Two ramp-down landing craft / LCACs grounded in the surf disgorging troops & armor
    for (let li = 0; li < 2; li++) {
      const lx = li === 0 ? 255 : 640;
      const ly = 1138 + Math.sin(t * 2.8 + li) * 4;
      contactShadow(c, lx, ly + 36, 148, 16, 0.44);
      poly(c, [[lx - 134, ly + 26], [lx - 118, ly - 32], [lx + 100, ly - 22], [lx + 128, ly + 26]], b.armor, 4);
      // Lowered bow ramp & pilot house onto wet sand
      poly(c, [[lx - 78, ly - 16], [lx - 18, ly - 72], [lx + 58, ly - 72], [lx + 82, ly - 16]], shadeHex(b.armor, 0.12), 3.2);
      c.fillStyle = b.primary;
      c.fillRect(lx - 108, ly + 6, 208, 7);
    }

    // Assault infantry storming up the beach toward the pillbox (scaled to landing craft & bunker)
    for (let si = 0; si < 5; si++) {
      const prog = clamp01(u * 0.78 + si * 0.08);
      const sx = 240 + si * 115 + prog * 36;
      const sy = lerp(1078, 965, prog) + (si % 2) * 16;
      soldier(s, b, sx, sy, 0.5, si * 0.85, 'rifle', false, { stance: 'fire', moving: true });
    }

    // Coastal shell water splash
    const wc = (t * 0.55) % 1;
    if (wc < 0.5) {
      const sp = wc / 0.5;
      glowAt(c, 480, 1110, 62 * (1 - sp * 0.4), '#e0f2fe', 0.72 * (1 - sp));
      ring(c, 480, 1145, 22 + sp * 58, '#bae6fd', 1 - sp, 3.5);
    }
  },
  DESTROYER_CIWS_INTERCEPT(s) {
    const { c, t, u, b, r } = s;
    const isNeon = s.stylePreset === 'BLOOD_DRAGON_NEON';
    const isFlir = s.stylePreset === 'FLIR_RECON';
    if (isNeon || isFlir) {
      backdrop(s, 0.56);
      clouds(s, 360, 4, 0.18);
    } else {
      drawLayeredHorizon(c, 1115, SCENE_W, SCENE_H, t, {
        skyTop: '#060B14',
        skyMid: '#0F1B2C',
        horizonGlow: '#22364C',
        ridgeFar: '#122030',
        ridgeMid: '#0C1622',
        accentColor: '#2CE8F5',
        accentAlpha: 0.10,
        ridgeAmplitude: 105,
        showGround: false,
        seed: 4.9,
      });
      clouds(s, 360, 4, 0.14);
    }
    drawEnvLayer(s, 'naval', 1124, { targetHeight: 196, alpha: 0.8, seed: 1.4, parallaxSpeed: 0.08 });
    sea(s, 1115, '#133e59', '#051320', 7);

    // Hero Faction A destroyer with tighter CIWS focal framing, waterline shadow & bow sheer rim
    const shipX = 335;
    const shipY = 1098;
    const useDestroyerRig = s.era === 'MODERN' && !isNeon && !isFlir && getDestroyerRigImages() !== null;
    drawGroundedShadow(c, shipX + 10, shipY + 34, 420, 0.52);
    ship(s, b, shipX, shipY, 1.44, false, { forceDestroyer: true });
    drawRimStroke(c, [[shipX - 180, shipY - 26], [shipX + 210, shipY - 38]], 'rgba(44, 232, 245, 0.48)', 1.8);

    // Strict 3-phase timing: Setup 0.0-0.25 -> CIWS tracer sweep 0.25-0.60 -> Mid-air intercept & water plume 0.60-1.0
    const isFire = u >= 0.25 && u < 0.6;
    const isIntercept = u >= 0.6;
    const impP = isIntercept ? (u - 0.6) / 0.4 : 0;

    const startX = 1025;
    const startY = 675;
    const hitX = 765;
    const hitY = 855;
    const trackP = clamp01(u / 0.6);
    const curX = lerp(startX, hitX, trackP);
    const curY = lerp(startY, hitY, trackP);

    let ciwsMuzzleX: number;
    let ciwsMuzzleY: number;

    if (useDestroyerRig) {
      // Anchor CIWS rotary tracking barrel & tracer emission directly to destroyer_turret.png Phalanx mount
      const ciwsPivot = getDestroyerWeaponWorldPos(s, b, shipX, shipY, 1.44, false, 'ciws_pivot', true);
      const aimAng = Math.atan2(curY - ciwsPivot.y, curX - ciwsPivot.x);
      c.save();
      c.translate(ciwsPivot.x, ciwsPivot.y);
      c.rotate(aimAng);
      rrect(c, -2, -4, 32, 8, 2, '#1e293b', 2.2);
      if (isFire) {
        muzzleFlash(c, 32, 0, 0, 0.72, t, '#fde047');
        glowAt(c, 34, 0, 38, '#fde047', 0.88);
      }
      c.restore();
      ciwsMuzzleX = ciwsPivot.x + Math.cos(aimAng) * 32;
      ciwsMuzzleY = ciwsPivot.y + Math.sin(aimAng) * 32;
    } else {
      // Fallback vector Phalanx / CIWS mount + white radar dome + rotary barrel assembly on bow deck
      const ciwsX = shipX + 102;
      const ciwsY = shipY - 48;
      drawCelShadedShape(
        c,
        [[ciwsX - 20, ciwsY - 24], [ciwsX + 20, ciwsY - 24], [ciwsX + 24, ciwsY + 2], [ciwsX - 24, ciwsY + 2]],
        '#475569',
        { lineWidth: 3 },
      );
      c.beginPath();
      c.arc(ciwsX, ciwsY - 28, 17, Math.PI, 0);
      fs(c, '#f1f5f9', 3);

      const aimAng = Math.atan2(curY - (ciwsY - 20), curX - ciwsX);
      c.save();
      c.translate(ciwsX + 10, ciwsY - 18);
      c.rotate(aimAng);
      rrect(c, 0, -4, 34, 8, 2, '#1e293b', 2.4);
      if (isFire) {
        glowAt(c, 38, 0, 38, '#fde047', 0.88);
      }
      c.restore();
      ciwsMuzzleX = ciwsX + 10 + Math.cos(aimAng) * 34;
      ciwsMuzzleY = ciwsY - 18 + Math.sin(aimAng) * 34;
    }

    const mAng = Math.atan2(hitY - startY, hitX - startX);
    if (!isIntercept) {
      const hyperWarhead = s.era === 'MODERN' && !isNeon && !isFlir ? getHypersonicWarheadImage() : null;
      if (hyperWarhead) {
        const whW = 148;
        const whH = whW * (256 / 900);
        c.save();
        c.translate(curX, curY);
        c.rotate(mAng);
        const flen = 96 + Math.sin(t * 58) * 16;
        glowAt(c, -whW * 0.56, 0, 56, '#ff8a2a', 0.68);
        const fg = c.createLinearGradient(-whW * 0.44, 0, -whW * 0.44 - flen, 0);
        fg.addColorStop(0, '#fff7d6');
        fg.addColorStop(0.35, 'rgba(255,150,40,0.94)');
        fg.addColorStop(1, 'rgba(255,80,20,0)');
        c.fillStyle = fg;
        c.beginPath();
        c.moveTo(-whW * 0.44, -9);
        c.lineTo(-whW * 0.44 - flen, 0);
        c.lineTo(-whW * 0.44, 9);
        c.closePath();
        c.fill();
        c.drawImage(hyperWarhead, -whW * 0.5, -whH * 0.5, whW, whH);
        c.restore();
      } else {
        missile(c, curX, curY, mAng, 0.96, r.primary, t, true, r);
      }
      if (isFire) {
        // Dense golden CIWS rotary tracer stream from actual CIWS barrel tip into incoming anti-ship missile
        for (let tr = 0; tr < 9; tr++) {
          const tp = (t * 5.6 + tr * 0.11) % 1;
          const prevTp = Math.max(0, tp - 0.09);
          const jitter = Math.sin(tr + t * 20) * 4 * tp;
          const tx0 = lerp(ciwsMuzzleX, curX, prevTp);
          const ty0 = lerp(ciwsMuzzleY, curY, prevTp) + jitter;
          const tx1 = lerp(ciwsMuzzleX, curX, tp);
          const ty1 = lerp(ciwsMuzzleY, curY, tp) + jitter;
          c.strokeStyle = '#fde047';
          c.lineWidth = 4;
          c.beginPath();
          c.moveTo(tx0, ty0);
          c.lineTo(tx1, ty1);
          c.stroke();
        }
      }
    } else {
      // Mid-air intercept fireball + crisp impact bloom + spinning vector debris shatter + falling ocean splash
      drawImpactBloom(c, hitX, hitY, 195, '#E23E3E', impP);
      drawInterceptShatter25D(c, hitX, hitY, impP, mAng, r.primary, r.armor, 1.18, 23, t);
      if (impP >= 0.25) {
        const wp = Math.min(0.99, (impP - 0.25) / 0.75);
        spawnMaterialDebris(c, hitX + 24, 1118, wp, 'water_plume');
      }
    }
  },
  HARBOR_BLOCKADE_MINES(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.48);
    clouds(s, 330, 4, 0.18);
    // Distant naval port horizon behind blockade warships (procedural cranes fallback if PNG missing)
    const navalPortDrawn = drawEnvLayer(s, 'naval', 958, { targetHeight: 215, alpha: 0.9, seed: 2.1, parallaxSpeed: 0.06 });
    if (!navalPortDrawn) {
      skyline(s, 945, 0.22, '#223044');
      for (const cx of [180, 420, 760]) {
        c.strokeStyle = '#64748b';
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(cx, 945);
        c.lineTo(cx, 815);
        c.lineTo(cx + 68, 835);
        c.stroke();
      }
    }

    // Sea surface at y = 945 with clear abyssal cross-section below (y = 945..SCENE_H)
    const waterG = c.createLinearGradient(0, 945, 0, SCENE_H);
    waterG.addColorStop(0, '#134e6f');
    waterG.addColorStop(0.28, '#0b2c44');
    waterG.addColorStop(1, '#040e1a');
    c.fillStyle = waterG;
    c.fillRect(0, 945, SCENE_W, SCENE_H - 945);

    // Animated choppy waterline
    c.strokeStyle = 'rgba(186, 230, 253, 0.65)';
    c.lineWidth = 4;
    c.beginPath();
    for (let x = 0; x <= SCENE_W; x += 24) {
      const wy = 945 + Math.sin(x * 0.025 + t * 2.5) * 6;
      if (x === 0) c.moveTo(x, wy);
      else c.lineTo(x, wy);
    }
    c.stroke();

    // Patrol warship blocking the harbor channel & halted rival vessel behind (waterline at y=945)
    ship(s, r, 785, 954, 0.68, true);
    ship(s, b, lerp(255, 395, u * 0.65), 962, 0.96, false);

    // Tethered naval contact mines bobbing menacingly below the surface (strictly in y = 1010..1215)
    for (const [mx, my, rad] of [[240, 1085, 26], [495, 1140, 32], [725, 1075, 25], [905, 1130, 28]] as const) {
      const bobY = my + Math.sin(t * 2.2 + mx * 0.03) * 8;
      // Tether mooring chain down into the abyss
      c.strokeStyle = '#334155';
      c.lineWidth = 3.5;
      c.setLineDash([7, 5]);
      c.beginPath();
      c.moveTo(mx, bobY + rad);
      c.lineTo(mx, SCENE_H);
      c.stroke();
      c.setLineDash([]);

      // Contact mine spikes
      c.strokeStyle = INK;
      c.lineWidth = 5;
      for (let a = 0; a < 8; a++) {
        const ang = (a * Math.PI) / 4 + t * 0.25;
        c.beginPath();
        c.moveTo(mx + Math.cos(ang) * (rad - 3), bobY + Math.sin(ang) * (rad - 3));
        c.lineTo(mx + Math.cos(ang) * (rad + 14), bobY + Math.sin(ang) * (rad + 14));
        c.stroke();
      }
      // Armored sphere hull & pulsing warning beacon
      c.beginPath();
      c.arc(mx, bobY, rad, 0, Math.PI * 2);
      fs(c, '#293548', 4);
      const blink = Math.sin(t * 5 + mx) > 0.2;
      if (blink) glowAt(c, mx, bobY - 4, 28, '#ef4444', 0.72);
      c.fillStyle = blink ? '#ef4444' : '#7f1d1d';
      c.beginPath();
      c.arc(mx, bobY - 4, 5, 0, Math.PI * 2);
      c.fill();
    }
  },
  HELICOPTER_GUNSHIP_STRIKE(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.58);
    clouds(s, 330, 4, 0.16);
    mountains(s, 1085, '#3b4557', 265, 3.9, true);
    ground(s, 1085, 0.04);

    // Distant target Red armored vehicles on valley floor (y = 1130..1185)
    tank(s, r, 785, 1136, 0.72, true, -0.05, true);
    truck(s, r, 945, 1152, 0.56, true, 'fuel', 0);

    // Two low-level attack gunships sweeping diagonally across center sky (y = 630..790)
    const helis = [
      { x: 245 + Math.sin(t * 1.1) * 35 + u * 65, y: 655, k: 1.18 },
      { x: 465 + Math.cos(t * 1.2) * 28 + u * 45, y: 765, k: 0.92 },
    ];
    for (let hi = 0; hi < helis.length; hi++) {
      const h = helis[hi];
      heli(s, b, h.x, h.y, h.k, false);
    }

    // Staggered unguided rocket pod salvos diving from lead gunship onto Red convoy
    for (let ri = 0; ri < 3; ri++) {
      const rp = (t * 0.88 + ri * 0.33) % 1;
      const sx = helis[0].x + 28;
      const sy = helis[0].y + 18;
      const tx = 790 + ri * 65;
      const ty = 1126;
      if (rp < 0.68) {
        const fp = rp / 0.68;
        const rx = lerp(sx, tx, fp);
        const ry = lerp(sy, ty, fp);
        c.strokeStyle = 'rgba(226, 232, 240, 0.45)';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(lerp(sx, tx, Math.max(0, fp - 0.18)), lerp(sy, ty, Math.max(0, fp - 0.18)));
        c.lineTo(rx, ry);
        c.stroke();
        missile(c, rx, ry, Math.atan2(ty - sy, tx - sx), 0.58, b.primary, t, true, b);
      } else {
        const ip = (rp - 0.68) / 0.32;
        glowAt(c, tx, ty - 14, 130 * (1 - ip * 0.35), '#ff7b1a', 0.9 * (1 - ip));
        glowAt(c, tx, ty - 14, 58, '#fde047', 0.92 * (1 - ip));
        ring(c, tx, ty, 24 + ip * 98, '#fdba74', 1 - ip, 4);
        sparks(c, tx, ty - 12, t + ri, 10, '#fef08a', 95);
      }
    }
  },
  CITY_NIGHT_CURFEW_SEARCHLIGHTS(s) {
    const { c, t, u, b, r, era } = s;
    // Patlabor 2 moody occupied night avenue with 3-layer atmospheric horizon
    drawLayeredHorizon(c, 1110, SCENE_W, SCENE_H, t, {
      skyTop: '#040810',
      skyMid: '#0B1320',
      horizonGlow: '#1C2B3E',
      groundTop: '#121A26',
      groundBottom: '#06090F',
      ridgeFar: '#0F1824',
      ridgeMid: '#0B121C',
      accentColor: '#F5C542',
      accentAlpha: 0.08,
      ridgeAmplitude: 120,
      showGround: false,
      seed: 8.2,
    });

    // Dark shuttered apartment canyon flanking the wet avenue (y = 390..1110) with directional rim light
    skyline(s, 1110, 0.03, '#101722');
    for (const [bx, bw, bh] of [[24, 215, 650], [840, 220, 680]] as const) {
      rrect(c, bx, 1110 - bh, bw, bh, 4, '#111824', 4);
      drawRimStroke(c, [[bx + 2, 1110 - bh + 2], [bx + bw - 2, 1110 - bh + 2]], 'rgba(44, 232, 245, 0.32)', 1.5);
      for (let wy = 1110 - bh + 44; wy < 1040; wy += 68) {
        for (let wx = bx + 26; wx < bx + bw - 36; wx += 52) {
          const isSlit = wx === bx + 78 && wy > 640 && wy < 760;
          c.fillStyle = isSlit ? 'rgba(245, 197, 66, 0.52)' : '#070a10';
          c.fillRect(wx, wy, isSlit ? 10 : 32, 42);
        }
      }
    }

    // Rain-slicked wet avenue asphalt (y = 1110..SCENE_H) with shimmering vertical light reflections
    const roadG = c.createLinearGradient(0, 1110, 0, SCENE_H);
    roadG.addColorStop(0, '#131b28');
    roadG.addColorStop(0.5, '#0b1019');
    roadG.addColorStop(1, '#05070c');
    c.fillStyle = roadG;
    c.fillRect(0, 1110, SCENE_W, SCENE_H - 1110);

    // Sweeping armored patrol searchlights cutting through rain mist
    const sweep1 = -0.38 + Math.sin(t * 0.72) * 0.34;
    const sweep2 = 0.25 + Math.cos(t * 0.61 + 1.2) * 0.32;
    for (const [ox, oy, ang, tint] of [
      [795, 1082, sweep1, 'rgba(254, 243, 199, 0.26)'],
      [255, 1140, sweep2, 'rgba(186, 230, 253, 0.18)'],
    ] as const) {
      c.save();
      c.translate(ox, oy);
      c.rotate(ang);
      const cone = c.createLinearGradient(0, 0, -680, -420);
      cone.addColorStop(0, tint);
      cone.addColorStop(1, 'rgba(255, 255, 255, 0)');
      c.fillStyle = cone;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(-760, -560);
      c.lineTo(-760, -240);
      c.closePath();
      c.fill();
      c.restore();
    }

    // Wet street searchlight sheen reflections & animated rain splash ripples (y = 1125..1235)
    for (let i = 0; i < 6; i++) {
      const rx = 210 + i * 135 + Math.sin(t * 0.9 + i) * 35;
      c.fillStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.14)' : 'rgba(148, 163, 184, 0.10)';
      c.beginPath();
      c.ellipse(rx, 1175 + (i % 2) * 26, 56, 7, 0, 0, Math.PI * 2);
      c.fill();
    }
    for (let rp = 0; rp < 8; rp++) {
      const rpU = (t * 1.9 + rp * 0.37) % 1;
      const rpx = 140 + ((rp * 137) % 800);
      const rpy = 1135 + ((rp * 53) % 110);
      c.strokeStyle = `rgba(186, 230, 253, ${(0.28 * (1 - rpU)).toFixed(3)})`;
      c.lineWidth = 1.6;
      c.beginPath();
      c.ellipse(rpx, rpy, 6 + rpU * 24, 2 + rpU * 6, 0, 0, Math.PI * 2);
      c.stroke();
    }
    // Crisp slanted night rain streaks catching the patrol searchlights
    c.strokeStyle = 'rgba(203, 213, 225, 0.22)';
    c.lineWidth = 1.5;
    for (let rn = 0; rn < 34; rn++) {
      const rnx = ((rn * 179 + t * 140) % (SCENE_W + 120)) - 60;
      const rny = ((rn * 251 + t * 760) % 1260);
      c.beginPath();
      c.moveTo(rnx, rny);
      c.lineTo(rnx - 14, rny + 42);
      c.stroke();
    }
    drawAmbientMotes(c, t, 20, '226,232,240', 480, 1190, 22, -4, 0.2);

    // Defender-side quiet night patrol with grounded shadows + directional rim highlight
    const curfewComb = resolveAttackerDefender(b, r, s.attackerSide ?? 'B', s.coalitionA, s.coalitionB);
    const defCurfew = curfewComb.defenderTheme;
    const patrolX = lerp(835, 675, clamp01(u * 0.65));
    drawGroundedShadow(c, patrolX, 1144, 210, 0.6);
    if (era === 'MODERN') {
      ifv(s, defCurfew, patrolX, 1112, 0.90, true, false);
    } else {
      tank(s, defCurfew, patrolX, 1112, 0.86, true, -0.02, false);
    }
    drawRimStroke(c, [[patrolX - 54, 1078], [patrolX + 54, 1078]], 'rgba(245, 197, 66, 0.48)', 1.5);
    glowAt(c, patrolX - 88, 1086, 54, '#F5C542', 0.78);

    // Concrete checkpoint booth (2.8x sentry height), closed red gate bar & SAME-faction non-firing sentry
    drawGroundedShadow(c, 144, 1172, 128, 0.58);
    rrect(c, 98, 1002, 92, 168, 4, '#1b2230', 3.5);
    drawRimStroke(c, [[100, 1003], [188, 1003]], 'rgba(208, 224, 240, 0.45)', 1.5);
    c.fillStyle = 'rgba(226, 62, 62, 0.68)';
    c.fillRect(114, 1024, 60, 22);
    c.strokeStyle = '#E23E3E';
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(190, 1125);
    c.lineTo(395, 1125);
    c.stroke();
    // Quiet non-firing patrol guard silhouette (matches checkpoint defender coalition, Global Scale Lock)
    const sentryK = Math.min(
      lockedSoldierScale(era === 'MODERN' ? 'ifv' : 'tank', era === 'MODERN' ? 0.90 : 0.86),
      lockedSoldierScale('door', 168),
    );
    drawGroundedShadow(c, 245, 1170, 44, 0.54);
    soldier(s, defCurfew, 245, 1168, sentryK, 0.0, 'rifle', false, { stance: 'idle', noFire: true });

    // Fine diagonal night rain streaks across frame
    c.strokeStyle = 'rgba(203, 213, 225, 0.24)';
    c.lineWidth = 1.6;
    for (let ri = 0; ri < 34; ri++) {
      const rx = ((ri * 173 + t * 240) % (SCENE_W + 140)) - 70;
      const ry = 320 + ((ri * 197 + t * 720) % 940);
      c.beginPath();
      c.moveTo(rx, ry);
      c.lineTo(rx - 14, ry + 42);
      c.stroke();
    }
  },
  };
}

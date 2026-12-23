// Auto-extracted from src/sim/sceneArchetypes.ts (PASS3 split: cyberEconomy)
// Contains 8 scene drawers verbatim. Zero circular imports.

export type Pass3SceneDrawer = (s: any) => void;

export function createCyberEconomyDrawers(h: Record<string, any>): Record<string, Pass3SceneDrawer> {
  const {
  CX,
  SCENE_H,
  SCENE_W,
  backdrop,
  drawAmbientMotes,
  drawImpactBloom,
  drawRimStroke,
  glowAt,
  resolveAttackerDefender,
  roadBand,
  rrect,
  skyline,
  soldier,
  INK,
  building,
  angledShadow25D,
  articulatedPerson25D,
  clamp01,
  clouds,
  drawMountedFlag,
  ease,
  fs,
  ground,
  lerp,
  mountains,
  poly,
  ring,
  styleInk,
  withAlpha
  } = h;

  return {
  NIGHT_CURFEW_BLACKOUT(s) {
    const { c, t, u, b, r } = s;
    const comb = resolveAttackerDefender(b, r, s.attackerSide ?? 'B', s.coalitionA, s.coalitionB);
    const patrolTh = comb.defenderTheme;
    backdrop(s, 0.74);
    skyline(s, 1215, Math.max(0, 0.52 - u * 0.52), '#0b1220');
    roadBand(s, 1180, 145);
    for (let i = 0; i < 2; i++) {
      const x = 315 + i * 350;
      // Sweeping volumetric tactical weapon-light beam (zero gunfire during curfew patrol)
      const dir = i ? -1 : 1;
      const g = c.createLinearGradient(x + dir * 40, 1140, x + dir * 350, 1140);
      g.addColorStop(0, 'rgba(255,248,205,0.62)');
      g.addColorStop(0.6, 'rgba(220,240,255,0.18)');
      g.addColorStop(1, 'rgba(220,240,255,0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x + dir * 46, 1138);
      c.lineTo(x + dir * 360, 1068 + Math.sin(t * 1.4 + i) * 42);
      c.lineTo(x + dir * 360, 1212 + Math.sin(t * 1.4 + i) * 28);
      c.closePath();
      c.fill();
      glowAt(c, x + dir * 48, 1138, 34, '#fff8cc', 0.85);
      soldier(s, patrolTh, x, 1212, 1.12, i, 'port_arms', !!i, { stance: 'patrol', noFire: true });
    }
    drawAmbientMotes(c, t, 18, '254,243,199', 880, 1240, 16, -6, 0.22);
  },
  BREAKING_NEWS_BROADCAST(s) {
    const { c, t, b, r } = s;
    // Deep broadcast studio room shell
    const bgG = c.createLinearGradient(0, 0, 0, SCENE_H);
    bgG.addColorStop(0, '#070d18');
    bgG.addColorStop(0.5, '#0e192d');
    bgG.addColorStop(1, '#060a12');
    c.fillStyle = bgG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Main broadcast frame screen
    rrect(c, 74, 415, 932, 855, 18, '#0c1526', 6);

    c.save();
    c.beginPath();
    c.roundRect(78, 419, 924, 847, 15);
    c.clip();

    // Glowing studio backdrop panels & architectural light columns
    const studioG = c.createRadialGradient(CX, 720, 40, CX, 760, 560);
    studioG.addColorStop(0, '#1d375c');
    studioG.addColorStop(0.55, '#0f1d35');
    studioG.addColorStop(1, '#08101e');
    c.fillStyle = studioG;
    c.fillRect(78, 419, 924, 847);

    // Studio vertical accent pillars & subtle world grid lines
    for (const px of [140, 260, 820, 940]) {
      c.fillStyle = 'rgba(80,155,255,0.08)';
      c.fillRect(px, 419, 14, 720);
      c.fillStyle = 'rgba(130,195,255,0.22)';
      c.fillRect(px + 5, 419, 3, 720);
    }
    c.strokeStyle = 'rgba(120,185,255,0.1)';
    c.lineWidth = 1.5;
    for (let y = 470; y < 1050; y += 56) {
      c.beginPath();
      c.moveTo(80, y);
      c.lineTo(1000, y);
      c.stroke();
    }

    // Glowing studio glass monitor behind anchor's right shoulder: "CONFLICT ALERT" tactical map
    const monX = 562;
    const monY = 478;
    const monW = 398;
    const monH = 324;
    // Monitor drop shadow
    c.fillStyle = 'rgba(0,0,0,0.48)';
    c.fillRect(monX + 10, monY + 12, monW, monH);
    rrect(c, monX, monY, monW, monH, 10, '#0a1829', 4);
    // Red CONFLICT ALERT header bar
    c.fillStyle = '#c92323';
    c.fillRect(monX + 4, monY + 4, monW - 8, 42);
    c.fillStyle = '#ffffff';
    c.font = '800 26px "Barlow Condensed", sans-serif';
    c.fillText('CONFLICT ALERT // THEATER LIVE', monX + 18, monY + 34);
    // Tactical map inside monitor
    c.save();
    c.beginPath();
    c.rect(monX + 8, monY + 50, monW - 16, monH - 58);
    c.clip();
    c.fillStyle = '#0d2238';
    c.fillRect(monX + 8, monY + 50, monW - 16, monH - 58);
    // Blue vs Red landmasses inside tactical map monitor
    poly(c, [[monX, monY + 50], [monX + 195, monY + 50], [monX + 215, monY + 145], [monX + 182, monY + 230], [monX + 205, monY + 330], [monX, monY + 330]], withAlpha(b.primary, 0.45), 2);
    poly(c, [[monX + 400, monY + 50], [monX + 235, monY + 50], [monX + 225, monY + 150], [monX + 252, monY + 240], [monX + 228, monY + 330], [monX + 400, monY + 330]], withAlpha(r.primary, 0.48), 2);
    // Tactical grid + pulsing conflict blips
    c.strokeStyle = 'rgba(130,210,255,0.18)';
    c.lineWidth = 1;
    for (let gx = monX + 40; gx < monX + monW; gx += 44) {
      c.beginPath();
      c.moveTo(gx, monY + 50);
      c.lineTo(gx, monY + monH);
      c.stroke();
    }
    const blipPulse = (t * 1.4) % 1;
    ring(c, monX + 226, monY + 165, 10 + blipPulse * 56, '#ff4242', 0.9 * (1 - blipPulse), 3);
    ring(c, monX + 250, monY + 225, 8 + ((blipPulse + 0.5) % 1) * 44, '#ffae3b', 0.85 * (1 - ((blipPulse + 0.5) % 1)), 2.5);
    c.fillStyle = '#ff4242';
    c.beginPath();
    c.arc(monX + 226, monY + 165, 6, 0, Math.PI * 2);
    c.arc(monX + 250, monY + 225, 5, 0, Math.PI * 2);
    c.fill();
    // Sweep line
    const sweepX = monX + 12 + ((t * 95) % (monW - 24));
    c.strokeStyle = 'rgba(110,220,255,0.35)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(sweepX, monY + 50);
    c.lineTo(sweepX, monY + monH);
    c.stroke();
    c.restore();

    // Pulsing red "LIVE" badge in upper-left of broadcast feed
    const livePulse = 0.5 + 0.5 * Math.sin(t * 7);
    rrect(c, 114, 464, 152, 48, 6, '#cc2020', 3);
    glowAt(c, 140, 488, 22, '#ff6060', 0.4 + livePulse * 0.45);
    c.fillStyle = withAlpha('#ffffff', 0.55 + livePulse * 0.45);
    c.beginPath();
    c.arc(140, 488, 8, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ffffff';
    c.font = '800 32px "Barlow Condensed", sans-serif';
    c.fillText('LIVE', 162, 499);

    // Sharp news presenter silhouette (hair, eyes/brow, suit lapels, shirt collar, tie, rim light)
    const anchorX = 408;
    const anchorY = 1045;
    // Studio halo behind presenter shoulders
    glowAt(c, anchorX, 820, 290, '#4fa3ff', 0.24);

    // Suit torso & structured shoulders
    const suitG = c.createLinearGradient(anchorX - 160, 880, anchorX + 160, 1080);
    suitG.addColorStop(0, '#1f2b42');
    suitG.addColorStop(0.55, '#151e30');
    suitG.addColorStop(1, '#0c121f');
    c.beginPath();
    c.moveTo(anchorX - 170, anchorY + 20);
    c.quadraticCurveTo(anchorX - 158, 905, anchorX - 64, 882);
    c.lineTo(anchorX + 64, 882);
    c.quadraticCurveTo(anchorX + 158, 905, anchorX + 170, anchorY + 20);
    c.closePath();
    c.fillStyle = suitG;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 4.5;
    c.stroke();

    // Crisp white dress shirt V & collar + knotted red broadcast tie
    poly(c, [[anchorX - 42, 882], [anchorX + 42, 882], [anchorX + 16, 1018], [anchorX - 16, 1018]], '#eef3fa', 2.5);
    // Shirt collar wings
    poly(c, [[anchorX - 42, 880], [anchorX - 10, 888], [anchorX - 24, 916]], '#ffffff', 2);
    poly(c, [[anchorX + 42, 880], [anchorX + 10, 888], [anchorX + 24, 916]], '#ffffff', 2);
    // Tie knot & blade
    poly(c, [[anchorX - 11, 892], [anchorX + 11, 892], [anchorX + 8, 912], [anchorX - 8, 912]], '#b81f24', 2);
    poly(c, [[anchorX - 8, 912], [anchorX + 8, 912], [anchorX + 15, 1018], [anchorX - 15, 1018]], '#d42a2f', 2);
    // Suit lapels
    poly(c, [[anchorX - 66, 884], [anchorX - 36, 884], [anchorX - 14, 1016], [anchorX - 58, 962]], '#263450', 2.5);
    poly(c, [[anchorX + 66, 884], [anchorX + 36, 884], [anchorX + 14, 1016], [anchorX + 58, 962]], '#1d2940', 2.5);
    // Pocket square accent
    poly(c, [[anchorX + 66, 956], [anchorX + 94, 952], [anchorX + 92, 966], [anchorX + 66, 966]], '#eef3fa', 1.5);

    // Neck & sculpted presenter head
    rrect(c, anchorX - 24, 840, 48, 52, 12, '#c59e7d', 3);
    c.fillStyle = 'rgba(0,0,0,0.22)';
    c.beginPath();
    c.ellipse(anchorX, 856, 26, 12, 0, 0, Math.PI * 2);
    c.fill();

    // Ears
    c.beginPath();
    c.ellipse(anchorX - 62, 774, 11, 18, 0, 0, Math.PI * 2);
    c.ellipse(anchorX + 62, 774, 11, 18, 0, 0, Math.PI * 2);
    fs(c, '#cea785', 3);

    // Sculpted jaw & face
    c.beginPath();
    c.moveTo(anchorX - 58, 748);
    c.quadraticCurveTo(anchorX - 60, 825, anchorX - 22, 852);
    c.quadraticCurveTo(anchorX, 862, anchorX + 22, 852);
    c.quadraticCurveTo(anchorX + 60, 825, anchorX + 58, 748);
    c.quadraticCurveTo(anchorX + 56, 688, anchorX, 688);
    c.quadraticCurveTo(anchorX - 56, 688, anchorX - 58, 748);
    c.closePath();
    fs(c, '#deb998', 4);

    // Right-side cheek contour shadow
    c.save();
    c.clip();
    c.fillStyle = 'rgba(22,18,32,0.18)';
    c.fillRect(anchorX + 8, 686, 56, 180);
    c.restore();

    // Styled broadcast hair with parted volume & rim glint
    c.beginPath();
    c.moveTo(anchorX - 60, 756);
    c.quadraticCurveTo(anchorX - 68, 692, anchorX - 18, 676);
    c.quadraticCurveTo(anchorX + 36, 668, anchorX + 64, 706);
    c.quadraticCurveTo(anchorX + 66, 738, anchorX + 56, 756);
    c.quadraticCurveTo(anchorX + 48, 722, anchorX + 22, 718);
    c.quadraticCurveTo(anchorX - 16, 714, anchorX - 48, 730);
    c.closePath();
    fs(c, '#1c212c', 3.5);

    // Defined brows, eyes, nose bridge & speaking mouth
    c.strokeStyle = '#1c1816';
    c.lineWidth = 4.5;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(anchorX - 38, 755);
    c.lineTo(anchorX - 12, 758);
    c.moveTo(anchorX + 12, 758);
    c.lineTo(anchorX + 38, 755);
    c.stroke();
    // Eyes
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.ellipse(anchorX - 24, 772, 10, 5.5, 0, 0, Math.PI * 2);
    c.ellipse(anchorX + 24, 772, 10, 5.5, 0, 0, Math.PI * 2);
    c.fill();
    const isBlink = (t % 3.4) > 3.24;
    if (isBlink) {
      c.strokeStyle = '#141820';
      c.lineWidth = 3.2;
      c.beginPath();
      c.moveTo(anchorX - 31, 772);
      c.lineTo(anchorX - 15, 772);
      c.moveTo(anchorX + 15, 772);
      c.lineTo(anchorX + 31, 772);
      c.stroke();
    } else {
      c.fillStyle = '#141820';
      c.beginPath();
      c.arc(anchorX - 23, 772, 4.4, 0, Math.PI * 2);
      c.arc(anchorX + 23, 772, 4.4, 0, Math.PI * 2);
      c.fill();
    }
    // Nose bridge shadow
    c.strokeStyle = 'rgba(85,55,40,0.45)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(anchorX, 770);
    c.lineTo(anchorX - 3, 800);
    c.lineTo(anchorX + 6, 802);
    c.stroke();
    // Animated speaking mouth
    const speakOpen = 3 + Math.abs(Math.sin(t * 11)) * 6;
    c.fillStyle = '#3a1a1c';
    c.beginPath();
    c.ellipse(anchorX, 824, 15, speakOpen, 0, 0, Math.PI * 2);
    c.fill();

    // Studio key rim-light along presenter's hair and left shoulder
    c.strokeStyle = 'rgba(130,205,255,0.72)';
    c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(anchorX - 60, 738);
    c.quadraticCurveTo(anchorX - 62, 688, anchorX - 8, 678);
    c.moveTo(anchorX - 156, 985);
    c.quadraticCurveTo(anchorX - 146, 906, anchorX - 66, 886);
    c.stroke();

    // Sleek glass & dark steel studio anchor desk
    c.fillStyle = 'rgba(0,0,0,0.5)';
    c.fillRect(108, 1044, 864, 128);
    const deskGrad = c.createLinearGradient(0, 1030, 0, 1150);
    deskGrad.addColorStop(0, '#2a3a54');
    deskGrad.addColorStop(0.2, '#172234');
    deskGrad.addColorStop(1, '#0c121e');
    rrect(c, 114, 1032, 852, 124, 10, '#172234', 4.5);
    c.fillStyle = deskGrad;
    c.fillRect(118, 1036, 844, 116);
    // Glowing blue studio accent strip across desk front
    c.fillStyle = '#3c9eff';
    c.fillRect(118, 1054, 844, 5);
    // Script papers on desk
    poly(c, [[310, 1042], [440, 1038], [452, 1052], [300, 1052]], '#eceff5', 2);

    // Gooseneck desk microphone with red on-air ring
    c.strokeStyle = '#0c1018';
    c.lineWidth = 10;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(540, 1038);
    c.quadraticCurveTo(532, 950, 480, 916);
    c.stroke();
    c.strokeStyle = '#6a7688';
    c.lineWidth = 4.5;
    c.stroke();
    rrect(c, 456, 902, 34, 24, 10, '#1c222c', 3);
    c.strokeStyle = '#ff3838';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(482, 905);
    c.lineTo(482, 923);
    c.stroke();

    // Lower-third broadcast graphics bar (BREAKING NEWS + scrolling ticker, cleanly inside frame above y=1280 caption)
    c.fillStyle = '#c82020';
    c.fillRect(78, 1144, 924, 68);
    // Subtle top glossy highlight on banner
    c.fillStyle = 'rgba(255,255,255,0.18)';
    c.fillRect(78, 1144, 924, 6);
    c.fillStyle = '#ffffff';
    c.font = '800 50px "Barlow Condensed", sans-serif';
    c.fillText('BREAKING NEWS', 112, 1195);
    // Right-side urgent sub-badge
    rrect(c, 740, 1156, 232, 42, 4, '#111827', 2);
    c.fillStyle = '#f5c542';
    c.font = '700 24px "JetBrains Mono", monospace';
    c.fillText('ALERT LEVEL 5', 758, 1185);

    // Scrolling amber/yellow news ticker
    c.fillStyle = '#f2c14e';
    c.fillRect(78, 1212, 924, 54);
    c.save();
    c.beginPath();
    c.rect(78, 1212, 924, 54);
    c.clip();
    c.fillStyle = '#0e131b';
    c.font = '700 28px "JetBrains Mono", monospace';
    const msg = 'FORCES MOBILIZE · AIRSPACE CLOSED · MARKETS FALL · EMERGENCY TALKS COLLAPSE · ';
    const tw = Math.max(1, c.measureText(msg).width);
    const off = (t * 135) % tw;
    c.fillText(msg + msg + msg, 118 - off, 1248);
    c.restore();

    c.restore();
  },
  CYBER_OPS_WALL(s) {
    const { c, t, u } = s;
    const breach = clamp01((u - 0.36) * 2.8);
    const alertPulse = 0.5 + 0.5 * Math.sin(t * 12);
    const cyan = '#2CE8F5';
    const crimson = '#E23E3E';
    const amber = '#F5C542';
    const screenColor = breach > 0.35 ? crimson : cyan;

    // Dark-military subterranean cyber bunker (#0D131A -> #26323F)
    const roomG = c.createLinearGradient(0, 0, 0, SCENE_H);
    roomG.addColorStop(0, '#0D131A');
    roomG.addColorStop(0.55, '#19232E');
    roomG.addColorStop(1, '#0D131A');
    c.fillStyle = roomG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Ambient wall bounce glow
    glowAt(c, CX, 680, 560, screenColor, 0.22 + breach * alertPulse * 0.14);

    // Multi-panel curved ops wall (left wing, wide center network map, right wing)
    const drawCurvedWing = (
      pts: number[][],
      xMin: number,
      yMin: number,
      w: number,
      h: number,
      seed: number
    ) => {
      poly(c, pts, '#111A24', 4.5);
      c.save();
      c.strokeStyle = 'rgba(195, 212, 230, 0.36)';
      c.lineWidth = 2;
      c.beginPath();
      pts.forEach(([px, py], idx) => (idx ? c.lineTo(px, py) : c.moveTo(px, py)));
      c.closePath();
      c.stroke();
      c.clip();

      // Scrolling hex / packet stream lines
      c.font = '600 18px "JetBrains Mono", monospace';
      const rows = 15;
      const scroll = Math.floor(t * 10);
      const hexChunks = ['7F 4A C9 01', 'PKT >> 10.4.8', 'SYN_ACK 0xFF', 'SHA256::OK', 'PORT 443 >>', 'EXFIL_NODE'];
      for (let i = 0; i < rows; i++) {
        const yy = yMin + 34 + i * 27;
        const isRed = breach > 0.2 && ((i + seed + scroll) % 3 === 0 || breach > 0.75);
        c.fillStyle = isRed ? withAlpha(crimson, 0.9) : withAlpha(cyan, 0.8);
        const txt = hexChunks[(i + scroll + seed) % hexChunks.length];
        c.fillText(txt, xMin + 14, yy);
        // Mini packet bar
        const bw = 24 + ((i * 29 + scroll * 13 + seed * 7) % 68);
        c.fillStyle = isRed ? 'rgba(226, 62, 62, 0.35)' : 'rgba(44, 232, 245, 0.28)';
        c.fillRect(xMin + 14, yy + 4, bw, 4);
      }

      // Waveform at bottom of wing panel
      c.strokeStyle = breach > 0.4 ? crimson : amber;
      c.lineWidth = 2.5;
      c.beginPath();
      for (let k = 0; k < w; k += 8) {
        const wy = yMin + h - 46 + Math.sin(k * 0.08 + t * 5 + seed) * (16 + breach * 14);
        if (k === 0) c.moveTo(xMin + k, wy);
        else c.lineTo(xMin + k, wy);
      }
      c.stroke();
      c.restore();
    };

    // Left angled curved panel
    drawCurvedWing([[56, 412], [292, 444], [292, 876], [56, 916]], 64, 434, 224, 456, 1);
    // Right angled curved panel
    drawCurvedWing([[788, 444], [1024, 412], [1024, 916], [788, 876]], 794, 434, 224, 456, 4);

    // Wide central theater network screen with steel rim bezel
    rrect(c, 308, 442, 464, 436, 8, '#0D151F', 5);
    c.strokeStyle = 'rgba(195, 212, 230, 0.42)';
    c.lineWidth = 2;
    c.strokeRect(310, 444, 460, 432);
    c.save();
    c.beginPath();
    c.roundRect(312, 446, 456, 428, 6);
    c.clip();

    // World network grid lines
    c.strokeStyle = 'rgba(44, 232, 245, 0.14)';
    c.lineWidth = 1.5;
    for (let x = 340; x < 760; x += 48) {
      c.beginPath();
      c.moveTo(x, 446);
      c.lineTo(x, 874);
      c.stroke();
    }
    for (let y = 480; y < 860; y += 48) {
      c.beginPath();
      c.moveTo(312, y);
      c.lineTo(768, y);
      c.stroke();
    }

    // Stylized continental landmasses on world network map
    c.fillStyle = 'rgba(38, 50, 63, 0.72)';
    poly(c, [[334, 535], [442, 515], [472, 608], [412, 720], [352, 675]], 'rgba(195, 212, 230, 0.3)', 1.5);
    poly(c, [[496, 512], [652, 504], [734, 578], [712, 692], [588, 704], [520, 622]], 'rgba(195, 212, 230, 0.3)', 1.5);
    poly(c, [[648, 738], [736, 734], [748, 812], [662, 818]], 'rgba(195, 212, 230, 0.3)', 1.5);

    // World network nodes & curved arcs flipping from Cyan to breached Crimson
    const nodes: Array<[number, number]> = [
      [388, 572], [430, 646], [534, 560], [608, 605], [684, 562], [692, 770], [568, 668],
    ];
    const links: Array<[number, number]> = [
      [0, 2], [0, 1], [1, 6], [2, 3], [3, 4], [3, 6], [4, 5], [2, 6],
    ];
    links.forEach(([aIdx, bIdx], idx) => {
      const [x1, y1] = nodes[aIdx];
      const [x2, y2] = nodes[bIdx];
      const breachedArc = breach > idx / links.length;
      const col = breachedArc ? crimson : cyan;
      c.strokeStyle = withAlpha(col, 0.85);
      c.lineWidth = breachedArc ? 3.2 : 2.2;
      c.beginPath();
      c.moveTo(x1, y1);
      c.quadraticCurveTo((x1 + x2) / 2, Math.min(y1, y2) - 42, x2, y2);
      c.stroke();
      // Traveling data packet dot along arc
      const pf = (t * 0.9 + idx * 0.17) % 1;
      const qx = (1 - pf) * (1 - pf) * x1 + 2 * (1 - pf) * pf * ((x1 + x2) / 2) + pf * pf * x2;
      const qy = (1 - pf) * (1 - pf) * y1 + 2 * (1 - pf) * pf * (Math.min(y1, y2) - 42) + pf * pf * y2;
      c.fillStyle = breachedArc ? amber : '#ffffff';
      c.beginPath();
      c.arc(qx, qy, 3.8, 0, Math.PI * 2);
      c.fill();
    });
    nodes.forEach(([nx, ny], idx) => {
      const breachedNode = breach > idx / nodes.length;
      const col = breachedNode ? '#ff3b3b' : '#4ec9ff';
      glowAt(c, nx, ny, 28, col, 0.65);
      c.beginPath();
      c.arc(nx, ny, 7, 0, Math.PI * 2);
      fs(c, col, 2);
    });

    // Pulsing "INTRUSION DETECTED" alert banner on center wall
    if (breach > 0.12) {
      c.save();
      c.globalAlpha = clamp01(breach * 1.4) * (0.65 + alertPulse * 0.35);
      rrect(c, 344, 466, 392, 56, 6, '#b81414', 3.5);
      c.fillStyle = '#ffffff';
      c.font = '800 34px "Barlow Condensed", sans-serif';
      c.textAlign = 'center';
      c.fillText('INTRUSION DETECTED', CX, 505);
      c.textAlign = 'left';
      c.restore();
    }
    c.restore();

    // Curved ops console desk with glowing keyboards
    poly(c, [[48, 1138], [1032, 1138], [1065, 1268], [15, 1268]], '#131a26', 4.5);
    c.strokeStyle = withAlpha(screenColor, 0.5);
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(52, 1140);
    c.lineTo(1028, 1140);
    c.stroke();

    // 3 detailed operator silhouettes (ergonomic chairs, headsets, shoulder posture, keyboard glow on hands)
    const opPositions = [225, CX, 855];
    opPositions.forEach((ox, idx) => {
      const lean = idx === 0 ? 0.08 : idx === 2 ? -0.08 : 0;
      const bob = Math.sin(t * 4.5 + idx * 1.7) * 3;
      const kbCol = breach > 0.45 && idx === 1 ? '#ff4444' : '#3ecbff';

      // Keyboard glow on console in front of operator
      rrect(c, ox - 68, 1146, 136, 22, 4, '#1b2636', 2);
      c.fillStyle = withAlpha(kbCol, 0.72);
      c.fillRect(ox - 58, 1152, 116, 10);
      glowAt(c, ox, 1142, 115, kbCol, 0.34);

      c.save();
      c.translate(ox, 1168 + bob);
      c.rotate(lean);

      // Cast shadow behind chair
      c.fillStyle = 'rgba(0,0,0,0.58)';
      c.beginPath();
      c.ellipse(0, 92, 82, 20, 0, 0, Math.PI * 2);
      c.fill();

      // Typing forearms/hands reaching forward onto glowing keyboard
      c.strokeStyle = INK;
      c.lineWidth = 22;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-64, 4);
      c.lineTo(-42, -24 + Math.sin(t * 14 + idx) * 4);
      c.moveTo(64, 4);
      c.lineTo(42, -24 + Math.cos(t * 15 + idx) * 4);
      c.stroke();
      c.strokeStyle = '#1d2738';
      c.lineWidth = 15;
      c.stroke();
      // Upward keyboard light on typing hands
      c.fillStyle = withAlpha(kbCol, 0.85);
      c.beginPath();
      c.arc(-40, -24 + Math.sin(t * 14 + idx) * 4, 7, 0, Math.PI * 2);
      c.arc(40, -24 + Math.cos(t * 15 + idx) * 4, 7, 0, Math.PI * 2);
      c.fill();

      // Operator shoulders & back torso silhouette
      c.beginPath();
      c.moveTo(-82, 82);
      c.quadraticCurveTo(-84, -14, -36, -32);
      c.lineTo(36, -32);
      c.quadraticCurveTo(84, -14, 82, 82);
      c.closePath();
      fs(c, '#121926', 4);

      // Head silhouette
      c.beginPath();
      c.ellipse(0, -68, 30, 34, 0, 0, Math.PI * 2);
      fs(c, '#151c2a', 3.5);

      // Crisp tactical headset (headband, ear cups with LED, boom mic silhouette)
      c.strokeStyle = '#2d394c';
      c.lineWidth = 7;
      c.beginPath();
      c.arc(0, -70, 34, Math.PI * 1.05, Math.PI * 1.95);
      c.stroke();
      rrect(c, -40, -82, 13, 28, 5, '#253042', 2.5);
      rrect(c, 27, -82, 13, 28, 5, '#253042', 2.5);
      c.fillStyle = kbCol;
      c.fillRect(-36, -71, 4, 7);
      c.fillRect(32, -71, 4, 7);

      // High-back ergonomic gaming/ops chair silhouette layered behind back
      rrect(c, -56, -12, 112, 102, 24, '#0c111b', 3.5);
      rrect(c, -34, -22, 68, 26, 10, '#131b29', 2.5);
      // Crisp screen rim-light tracing head, headset & shoulders
      c.strokeStyle = withAlpha(screenColor, 0.78);
      c.lineWidth = 3;
      c.beginPath();
      c.arc(0, -70, 34, Math.PI * 1.15, Math.PI * 1.85);
      c.stroke();
      c.beginPath();
      c.moveTo(-76, 10);
      c.quadraticCurveTo(-72, -26, -30, -32);
      c.moveTo(76, 10);
      c.quadraticCurveTo(72, -26, 30, -32);
      c.stroke();

      c.restore();
    });
  },
  CUTSCENE_EMPTY_OUTPOST_DAWN(s) {
    const { c, t, u, stylePreset } = s;
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isWarDoc = stylePreset === 'WAR_DOC_MUTED';
    const isFlir = stylePreset === 'FLIR_RECON';
    const isTight = u < 0.44;
    const pull = isTight ? 1.48 : lerp(1.42, 0.92, ease(clamp01((u - 0.44) / 0.56)));

    c.save();
    c.translate(CX, 1080);
    c.scale(pull, pull);
    c.translate(-CX, -1080);

    // Dawn sky gradient adapted per active Style Pack
    const sky = c.createLinearGradient(0, 0, 0, SCENE_H);
    if (isNeon) {
      sky.addColorStop(0, '#0b0320');
      sky.addColorStop(0.45, '#3b0764');
      sky.addColorStop(0.62, '#ff2a85');
      sky.addColorStop(1, '#12052c');
    } else if (isFlir) {
      sky.addColorStop(0, '#04070b');
      sky.addColorStop(0.58, '#0c131d');
      sky.addColorStop(1, '#05080d');
    } else if (isWarDoc) {
      sky.addColorStop(0, '#1e242c');
      sky.addColorStop(0.48, '#525963');
      sky.addColorStop(0.65, '#8c8374');
      sky.addColorStop(1, '#1c2026');
    } else {
      sky.addColorStop(0, '#1e2f4f');
      sky.addColorStop(0.45, '#d98c66');
      sky.addColorStop(0.62, '#fde2ad');
      sky.addColorStop(1, '#262f26');
    }
    c.fillStyle = sky;
    c.fillRect(-300, -300, SCENE_W + 600, SCENE_H + 600);

    glowAt(c, 740, 960, 620, isNeon ? '#ff2a85' : isFlir ? '#ffb020' : '#ffd89b', isFlir ? 0.25 : 0.48);
    clouds(s, 420, 4, 0.16);
    mountains(s, 1140, '#3a4654', 240, 2.8, false);
    mountains(s, 1210, '#2a352c', 150, 5.4, false);
    ground(s, 1185, 0.02);

    // Quiet morning valley mist drifting along the empty border
    for (let i = 0; i < 6; i++) {
      const mx = ((i * 220 + t * 14) % (SCENE_W + 300)) - 150;
      c.fillStyle = isNeon
        ? 'rgba(0,245,255,0.14)'
        : isFlir
          ? 'rgba(148,163,184,0.10)'
          : 'rgba(255,244,225,0.16)';
      c.beginPath();
      c.ellipse(mx, 1190 + (i % 2) * 28, 220, 32, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Sandbagged empty frontier outpost with angled dawn shadows
    const ox = 470;
    const oy = 1175;
    angledShadow25D(c, ox + 15, oy + 44, 210, 24, -46, 0.45);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 6; col++) {
        const bagCol = isNeon
          ? row % 2 === 0 ? '#1e0a42' : '#281154'
          : isFlir
            ? row % 2 === 0 ? '#1e293b' : '#0f172a'
            : isWarDoc
              ? row % 2 === 0 ? '#5c5a52' : '#4a4842'
              : row % 2 === 0 ? '#9c8c6c' : '#857558';
        rrect(c, ox - 140 + col * 48, oy - row * 22, 46, 22, 8, bagCol, 3);
      }
    }
    poly(
      c,
      [[ox - 165, oy - 82], [ox + 165, oy - 82], [ox + 185, oy - 102], [ox - 145, oy - 102]],
      isNeon ? '#ff2a85' : isFlir ? '#334155' : '#5c4938',
      4,
    );
    // Ammo crate + abandoned tin mug (warm thermal spot in FLIR)
    rrect(c, ox + 148, oy - 16, 64, 42, 4, isNeon ? '#14062b' : isFlir ? '#f59e0b' : '#47553b', 3.5);
    rrect(c, ox + 168, oy - 34, 18, 18, 3, isNeon ? '#00f5ff' : isFlir ? '#fef08a' : '#cbd5e1', 2.5);

    // Lone national flag fluttering peacefully in morning breeze
    drawMountedFlag(c, s.b, ox - 115, oy + 12, 58, t, { mount: 'pole', staffHeight: 285, side: 'blue' });
    c.restore();
  },
  LIFE_CHAI_MORNING_NEWS(s) {
    const { c, t, u, stylePreset } = s;
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isWarDoc = stylePreset === 'WAR_DOC_MUTED';
    const isFlir = stylePreset === 'FLIR_RECON';
    const ink = isNeon ? '#00f5ff' : styleInk();

    // Dawn city sky from apartment balcony
    backdrop(s, 0.54);
    glowAt(c, 780, 740, 480, isNeon ? '#ff2a85' : isFlir ? '#ffb020' : '#fde09b', 0.42);
    clouds(s, 300, 5, 0.18);

    // Distant city apartment skyline silhouettes
    for (let i = 0; i < 8; i++) {
      const bx = 40 + i * 135;
      const bh = 210 + (i % 3) * 85;
      building(c, bx, 1020 - bh, 118, bh, isWarDoc ? '#38404a' : '#2f3d52', '#fde68a', 0.35, i + 4);
    }

    // Balcony floor & iron railing
    c.fillStyle = isNeon ? '#12052c' : isFlir ? '#080c12' : '#7c5d47';
    c.fillRect(0, 1020, SCENE_W, 900);
    c.strokeStyle = ink;
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(0, 860);
    c.lineTo(SCENE_W, 860);
    c.stroke();
    c.lineWidth = 5;
    for (let rx = 40; rx < SCENE_W; rx += 68) {
      c.beginPath();
      c.moveTo(rx, 860);
      c.lineTo(rx, 1020);
      c.stroke();
    }

    // Breakfast balcony table + saucer + glass chai cup
    angledShadow25D(c, 580, 1345, 210, 26, -34, 0.44);
    rrect(c, 370, 1045, 420, 26, 8, isNeon ? '#26114d' : isFlir ? '#1e293b' : '#8b5e3c', 4.5);
    rrect(c, 560, 1071, 36, 265, 4, isNeon ? '#190836' : '#4a3525', 4);

    // Chai cup & saucer on table
    const cupX = 590;
    const cupY = 1022;
    c.fillStyle = '#f8fafc';
    c.beginPath();
    c.ellipse(cupX, cupY + 18, 48, 10, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 3;
    c.stroke();
    poly(c, [[cupX - 24, cupY - 22], [cupX + 24, cupY - 22], [cupX + 18, cupY + 18], [cupX - 18, cupY + 18]], isFlir ? '#f59e0b' : '#f1f5f9', 3.5);
    c.fillStyle = isFlir ? '#fef08a' : '#b45309';
    c.beginPath();
    c.ellipse(cupX, cupY - 14, 20, 6, 0, 0, Math.PI * 2);
    c.fill();

    // Kettle pouring curved parabolic liquid chai stream into glass cup
    const pourBob = Math.sin(t * 2.2) * 0.08;
    c.save();
    c.translate(698, 916);
    c.rotate(-0.48 + pourBob);
    rrect(c, -36, -26, 76, 56, 14, isFlir ? '#94a3b8' : '#cbd5e1', 4);
    poly(c, [[-36, -10], [-66, -24], [-60, -8], [-36, 6]], isFlir ? '#94a3b8' : '#cbd5e1', 3); // spout
    c.restore();

    // Curved parabolic chai stream + cup ripples
    c.strokeStyle = isFlir ? '#fef08a' : isNeon ? '#ff2a85' : '#d97706';
    c.lineWidth = 6 + Math.sin(t * 16) * 1.2;
    c.beginPath();
    c.moveTo(640, 944);
    c.quadraticCurveTo(605, 962, cupX, cupY - 12);
    c.stroke();

    // Rising curling aromatic steam ribbons from hot chai cup
    for (let st = 0; st < 6; st++) {
      const sp = (t * 0.62 + st * 0.16) % 1;
      const sx = cupX + Math.sin(t * 2.6 + st * 1.3 + sp * 4.5) * (8 + sp * 20);
      const sy = lerp(cupY - 22, cupY - 225, sp);
      const alpha = Math.sin(sp * Math.PI) * 0.42;
      c.fillStyle = isFlir ? `rgba(255,176,32,${alpha})` : `rgba(255,248,236,${alpha})`;
      c.beginPath();
      c.arc(sx, sy, 7 + sp * 18, 0, Math.PI * 2);
      c.fill();
    }

    // Articulated person seated beside balcony table reading fluttering morning newspaper
    articulatedPerson25D(s, {
      x: 345,
      y: 1320,
      scale: 3.15,
      phase: u * 1.5,
      walkSpeed: 0,
      torsoTilt: 0.08 + Math.sin(t * 1.6) * 0.025,
      torsoColor: isNeon ? '#00f5ff' : '#0ea5e9',
      pantsColor: '#334155',
      frontArmTarget: [32, -24],
      backArmTarget: [26, -26],
      headTilt: 0.18 + Math.sin(t * 1.8) * 0.03,
      squat: 0.45,
    });

    // Fluttering morning newspaper held in front of reader (abstract columns, zero text)
    const flutter = Math.sin(t * 5.2) * 8 + Math.cos(t * 3.1) * 5;
    c.save();
    c.translate(458, 1020);
    poly(c, [[0, -54], [64, -64 + flutter], [56, 36 + flutter * 0.6], [-4, 34]], isFlir ? '#94a3b8' : '#f8fafc', 3.5);
    poly(c, [[-48, -50 - flutter * 0.4], [0, -54], [-4, 34], [-42, 32]], isFlir ? '#64748b' : '#e2e8f0', 3.5);
    c.fillStyle = isNeon ? '#ff2a85' : '#475569';
    c.fillRect(10, -40, 38, 10);
    c.fillRect(10, -22, 34, 6);
    c.fillRect(10, -10, 32, 6);
    c.fillRect(-34, -36, 26, 22);
    c.restore();
  },
  LIFE_APARTMENT_BLACKOUT(s) {
    const { c, t, u, stylePreset } = s;
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isFlir = stylePreset === 'FLIR_RECON';
    const ink = isNeon ? '#00f5ff' : styleInk();

    // Power snaps off at u = 0.28 after rapid tungsten sputter between 0.18 and 0.28
    const flicker =
      u < 0.18
        ? 1
        : u < 0.28
          ? Math.sin(t * 48) * Math.cos(t * 31) > 0
            ? 0.85
            : 0.1
          : 0;
    const isDark = flicker < 0.35;

    // Room backdrop shifts smoothly from lit apartment evening to blackout shadow
    c.fillStyle = isNeon
      ? '#0b0320'
      : isFlir
        ? '#05080d'
        : isDark
          ? '#0b101a'
          : '#3e332c';
    c.fillRect(0, 0, SCENE_W, 1180);
    c.fillStyle = isDark ? '#070a12' : '#574234';
    c.fillRect(0, 1180, SCENE_W, SCENE_H - 1180);

    // Wide apartment window overlooking neighbor city block
    rrect(c, 580, 390, 390, 440, 10, '#0f172a', 5);
    c.fillStyle = isDark ? '#050811' : '#1e293b';
    c.fillRect(598, 408, 354, 404);
    // Neighbor buildings inside window (lit windows go dark cleanly on cascade)
    for (let nb = 0; nb < 4; nb++) {
      const bx = 612 + nb * 84;
      const bh = 180 + (nb % 2) * 85;
      rrect(c, bx, 812 - bh, 72, bh, 2, '#0b111c', 2);
      if (!isDark) {
        c.fillStyle = isFlir ? '#f59e0b' : '#fde047';
        for (let wy = 812 - bh + 20; wy < 790; wy += 36) {
          c.fillRect(bx + 14, wy, 16, 16);
          c.fillRect(bx + 42, wy, 16, 16);
        }
      }
    }
    // Distant storm lightning flash outside window post-blackout
    const lightning = isDark && Math.sin(t * 7.3) > 0.94 ? 0.55 : 0;
    if (lightning > 0) {
      c.fillStyle = `rgba(186,230,253,${lightning})`;
      c.fillRect(598, 408, 354, 404);
    }

    // Ceiling fan spinning briskly before blackout, then coasting down with rotational inertia
    const fanCutT = 0.28;
    const fanAngle =
      u < fanCutT
        ? t * 13
        : 2.2 + (u - fanCutT) * 16 * Math.exp(-(u - fanCutT) * 3.4);
    c.save();
    c.translate(CX, 300);
    rrect(c, -8, -80, 16, 80, 4, '#334155', 3);
    // Ceiling bulb socket
    c.beginPath();
    c.arc(0, 16, 22, 0, Math.PI * 2);
    fs(c, flicker > 0.4 ? '#fef08a' : '#1e293b', 3);
    if (flicker > 0.35) {
      glowAt(c, 0, 24, 520 * flicker, '#fde68a', 0.45 * flicker);
    }
    // Rotating fan blades foreshortened in 2.5D
    for (let b = 0; b < 3; b++) {
      const ba = fanAngle + (b * Math.PI * 2) / 3;
      const bxSpan = Math.cos(ba) * 195;
      const byTilt = Math.sin(ba) * 26;
      c.strokeStyle = ink;
      c.lineWidth = 4;
      c.fillStyle = isFlir ? '#475569' : '#64748b';
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(bxSpan, byTilt - 10);
      c.lineTo(bxSpan, byTilt + 10);
      c.closePath();
      c.fill();
      c.stroke();
    }
    c.restore();

    // Living room sofa + TV console
    rrect(c, 92, 960, 410, 230, 18, isDark ? '#141b26' : '#475569', 5);
    rrect(c, 740, 1040, 250, 145, 8, isDark ? '#111622' : '#574234', 4);
    rrect(c, 775, 920, 180, 112, 6, '#090d14', 4);

    // Dark shadow wash over room once blackout kicks in
    if (isDark) {
      c.fillStyle = isFlir ? 'rgba(4,7,11,0.45)' : 'rgba(2,5,14,0.72)';
      c.fillRect(0, 0, SCENE_W, SCENE_H);
    }

    // Articulated resident reacts & raises handheld emergency torch / phone beam sweeping organically
    const torchOn = u > 0.34;
    const sweepAim = torchOn ? Math.sin((u - 0.34) * 7.2) * 0.28 : 0;
    const armAimY = torchOn ? -36 + Math.sin(t * 2.1) * 8 : -8;
    articulatedPerson25D(s, {
      x: 410,
      y: 1345,
      scale: 3.15,
      phase: u * 2,
      walkSpeed: 0,
      torsoTilt: torchOn ? 0.06 : 0.01,
      torsoColor: isNeon ? '#ff2a85' : '#3b82f6',
      pantsColor: '#1e293b',
      frontArmTarget: [torchOn ? 30 : 12, armAimY],
      backArmTarget: [-8, 4],
      headTilt: torchOn ? -0.08 + sweepAim * 0.3 : 0.02,
    });

    // Organic emergency torch beam cone illuminating walls, window, and drifting dust
    if (torchOn) {
      const tx = 505;
      const ty = 1130 + armAimY * 2.2;
      c.save();
      c.translate(tx, ty);
      c.rotate(sweepAim - 0.26);
      const torchG = c.createRadialGradient(0, 0, 12, 0, 0, 560);
      torchG.addColorStop(0, isFlir ? 'rgba(254,240,138,0.88)' : isNeon ? 'rgba(0,245,255,0.72)' : 'rgba(255,248,214,0.75)');
      torchG.addColorStop(0.45, isFlir ? 'rgba(255,176,32,0.28)' : 'rgba(254,240,138,0.24)');
      torchG.addColorStop(1, 'rgba(254,240,138,0)');
      c.fillStyle = torchG;
      c.beginPath();
      c.moveTo(0, -10);
      c.lineTo(540, -195);
      c.lineTo(540, 195);
      c.lineTo(0, 10);
      c.closePath();
      c.fill();
      c.restore();

      // Dust motes caught in torchlight
      for (let d = 0; d < 14; d++) {
        const dx = 540 + ((d * 67 + t * 16) % 360);
        const dy = 860 + ((d * 43 + Math.sin(t * 2 + d) * 22) % 260);
        c.fillStyle = 'rgba(255,250,225,0.48)';
        c.beginPath();
        c.arc(dx, dy, 2, 0, Math.PI * 2);
        c.fill();
      }
    }
  },
  CYBER_GRID_BREACH(s) {
    const { c, t, u, stylePreset } = s;
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isFlir = stylePreset === 'FLIR_RECON';

    // Dark-military war-room tactical cyber grid backdrop (#0D131A -> #26323F)
    const bgG = c.createLinearGradient(0, 0, 0, SCENE_H);
    bgG.addColorStop(0, isNeon ? '#09021c' : '#0D131A');
    bgG.addColorStop(0.5, isNeon ? '#11042e' : '#1E2A36');
    bgG.addColorStop(1, '#0D131A');
    c.fillStyle = bgG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Drifting tactical coordinate grid
    const gridDrift = (t * 16) % 72;
    c.strokeStyle = isFlir ? 'rgba(255,176,32,0.08)' : 'rgba(44, 232, 245, 0.08)';
    c.lineWidth = 1.5;
    for (let gx = -72 + gridDrift; gx <= SCENE_W + 72; gx += 72) {
      c.beginPath();
      c.moveTo(gx, 0);
      c.lineTo(gx, SCENE_H);
      c.stroke();
    }
    for (let gy = 0; gy <= SCENE_H; gy += 72) {
      c.beginPath();
      c.moveTo(0, gy);
      c.lineTo(SCENE_W, gy);
      c.stroke();
    }

    // Dark-military tactical landmass polygon with directional steel/cyan rim inside central map canvas
    poly(
      c,
      [[180, 520], [380, 410], [690, 390], [890, 540], [920, 860], [760, 1140], [420, 1190], [210, 960]],
      '#131E29',
      3,
    );
    drawRimStroke(c, [[180, 520], [380, 410], [690, 390], [890, 540]], 'rgba(44, 232, 245, 0.45)', 1.8);

    const nodes = [
      { x: 260, y: 560, hitAt: 0.08 },
      { x: 520, y: 455, hitAt: 0.24 },
      { x: 785, y: 545, hitAt: 0.42 },
      { x: 405, y: 745, hitAt: 0.52 },
      { x: 675, y: 765, hitAt: 0.66 },
      { x: 295, y: 1020, hitAt: 0.76 },
      { x: 570, y: 1055, hitAt: 0.85 },
      { x: 805, y: 975, hitAt: 0.92 },
    ] as const;

    const links: Array<[number, number, number]> = [
      [0, 1, 0.08],
      [1, 2, 0.24],
      [0, 3, 0.14],
      [1, 3, 0.3],
      [1, 4, 0.44],
      [2, 4, 0.48],
      [3, 4, 0.56],
      [3, 5, 0.62],
      [4, 6, 0.7],
      [4, 7, 0.74],
      [5, 6, 0.8],
      [6, 7, 0.86],
    ];

    const blueFiber = isFlir ? '#F5C542' : '#2CE8F5';
    const redBreach = isNeon ? '#ff2a85' : '#E23E3E';

    // Glowing fiber routes pulsing between cities + racing red breach packets
    for (let li = 0; li < links.length; li++) {
      const [aIdx, bIdx, startU] = links[li];
      const na = nodes[aIdx];
      const nb = nodes[bIdx];
      const breached = u > startU + 0.14;

      // Fiber route base glow
      c.strokeStyle = breached ? withAlpha(redBreach, 0.62) : withAlpha(blueFiber, 0.48);
      c.lineWidth = breached ? 5 : 3.5;
      c.beginPath();
      c.moveTo(na.x, na.y);
      c.lineTo(nb.x, nb.y);
      c.stroke();

      // Steady cyan telemetry pulse along intact routes
      const flowP = (t * 0.95 + li * 0.23) % 1;
      const fx = na.x + (nb.x - na.x) * flowP;
      const fy = na.y + (nb.y - na.y) * flowP;
      c.fillStyle = breached ? '#F5C542' : '#2CE8F5';
      c.beginPath();
      c.arc(fx, fy, 4, 0, Math.PI * 2);
      c.fill();

      // Animated red breach packet racing across link
      const pktP = clamp01((u - startU) / 0.14);
      if (pktP > 0 && pktP < 1) {
        const px = na.x + (nb.x - na.x) * pktP;
        const py = na.y + (nb.y - na.y) * pktP;
        glowAt(c, px, py, 36, redBreach, 0.78);
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(px, py, 7.5, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = redBreach;
        c.lineWidth = 3;
        c.stroke();
      }
    }

    // Power/telecom city nodes + cascading failure impact blooms, amber-to-crimson rings & firewall shatter
    for (let ni = 0; ni < nodes.length; ni++) {
      const nd = nodes[ni];
      const hitDelta = u - nd.hitAt;
      const isHit = hitDelta >= 0;
      const nodeCol = !isHit ? blueFiber : hitDelta < 0.12 ? '#F5C542' : redBreach;

      if (isHit) {
        if (hitDelta < 0.26) {
          drawImpactBloom(c, nd.x, nd.y, 72, redBreach, hitDelta / 0.26);
        }
        // Amber-to-crimson alert ring
        const ringP = (t * 1.4 + ni * 0.2) % 1;
        c.strokeStyle = withAlpha(hitDelta < 0.15 ? '#F5C542' : redBreach, 0.72 * (1 - ringP));
        c.lineWidth = 3.5;
        c.beginPath();
        c.arc(nd.x, nd.y, 20 + ringP * 58, 0, Math.PI * 2);
        c.stroke();

        // Brief hexagonal firewall shatter burst right after breach impact
        if (hitDelta < 0.22) {
          const shP = hitDelta / 0.22;
          for (let side = 0; side < 6; side++) {
            const ang = (side * Math.PI) / 3 + shP * 0.45;
            const dist = 24 + shP * 56;
            const sx = nd.x + Math.cos(ang) * dist;
            const sy = nd.y + Math.sin(ang) * dist;
            c.strokeStyle = withAlpha('#F5C542', 1 - shP);
            c.lineWidth = 3.5;
            c.beginPath();
            c.moveTo(sx - Math.sin(ang) * 12, sy + Math.cos(ang) * 12);
            c.lineTo(sx + Math.sin(ang) * 12, sy - Math.cos(ang) * 12);
            c.stroke();
          }
          // Node-failure sparks
          for (let sp = 0; sp < 8; sp++) {
            const sAng = (sp * Math.PI) / 4 + ni;
            const r1 = 18 + shP * 24;
            const r2 = r1 + 18 * (1 - shP);
            c.strokeStyle = '#F5C542';
            c.lineWidth = 2.5;
            c.beginPath();
            c.moveTo(nd.x + Math.cos(sAng) * r1, nd.y + Math.sin(sAng) * r1);
            c.lineTo(nd.x + Math.cos(sAng) * r2, nd.y + Math.sin(sAng) * r2);
            c.stroke();
          }
        }
      }

      // Outer node ink shell + core
      c.fillStyle = INK;
      c.beginPath();
      c.arc(nd.x, nd.y, 20, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = nodeCol;
      c.lineWidth = 4;
      c.stroke();

      c.fillStyle = isHit ? nodeCol : '#e0f2fe';
      c.beginPath();
      c.arc(nd.x, nd.y, 9, 0, Math.PI * 2);
      c.fill();
    }

    // Clean terminal/packet-trace side telemetry bars strictly inside y = 440..1100 (clear of y=0.15 and y=0.67 safe zones)
    for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
      const bx = sideIdx === 0 ? 44 : SCENE_W - 124;
      rrect(c, bx, 450, 80, 620, 8, 'rgba(9, 15, 28, 0.86)', 2.5);
      for (let bar = 0; bar < 12; bar++) {
        const by = 472 + bar * 48;
        const level = 0.25 + 0.72 * Math.abs(Math.sin(t * (2.6 + sideIdx) + bar * 0.75));
        const alertBar = u > 0.35 && bar % 3 === 0;
        c.fillStyle = 'rgba(148, 163, 184, 0.16)';
        c.fillRect(bx + 12, by, 56, 22);
        c.fillStyle = alertBar ? redBreach : blueFiber;
        c.fillRect(bx + 12, by, Math.max(8, 56 * level), 22);
      }
    }
  },
  STOCK_MARKET_CRASH_BOARD(s) {
    const { c, t, u } = s;
    const crimson = '#E23E3E';
    const cyan = '#2CE8F5';
    const amber = '#F5C542';
    // Dark-military financial exchange dark floor (#0D131A -> #26323F) & crimson ticker display
    const bgG = c.createLinearGradient(0, 0, 0, SCENE_H);
    bgG.addColorStop(0, '#0D131A');
    bgG.addColorStop(0.55, '#1D2733');
    bgG.addColorStop(1, '#0D131A');
    c.fillStyle = bgG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Pulsing circuit-breaker alert glow around frame as crash deepens
    const alertIntensity = clamp01((u - 0.35) * 1.6) * (0.45 + 0.55 * Math.sin(t * 7.5));
    if (alertIntensity > 0.05) {
      glowAt(c, CX, 760, 560, crimson, 0.18 * alertIntensity);
    }
    // Master trading exchange display frame strictly in y = 390..1130 with steel rim
    rrect(c, 58, 390, SCENE_W - 116, 740, 14, '#111922', 5);
    c.strokeStyle = 'rgba(195, 212, 230, 0.42)';
    c.lineWidth = 2.5;
    c.strokeRect(62, 394, SCENE_W - 124, 732);
    c.strokeStyle = `rgba(226, 62, 62, ${(0.38 + 0.48 * alertIntensity).toFixed(2)})`;
    c.lineWidth = 3 + alertIntensity * 2.5;
    c.strokeRect(72, 404, SCENE_W - 144, 712);
    // Subtle rolling telemetry scanline sweep
    const scanY = 408 + ((t * 140) % 700);
    c.fillStyle = 'rgba(226, 62, 62, 0.08)';
    c.fillRect(74, scanY, SCENE_W - 148, 18);

    // Financial grid lines
    c.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    c.lineWidth = 1.5;
    for (let gy = 480; gy <= 1040; gy += 80) {
      c.beginPath();
      c.moveTo(92, gy);
      c.lineTo(SCENE_W - 92, gy);
      c.stroke();
    }
    for (let gx = 150; gx <= 930; gx += 110) {
      c.beginPath();
      c.moveTo(gx, 430);
      c.lineTo(gx, 1080);
      c.stroke();
    }

    // Animated collapsing red candlesticks & crashing market trend curve
    const bars = 12;
    const activeBars = Math.max(2, Math.floor(ease(clamp01(u * 1.15)) * bars));
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < bars; i++) {
      const bx = 128 + i * 74;
      const stepDrop = i < 3 ? 520 + i * 28 : 580 + (i - 2) * 44;
      const cy = Math.min(1020, stepDrop);
      pts.push([bx + 18, cy]);
      if (i < activeBars) {
        const isGreen = i === 1;
        const barCol = isGreen ? cyan : crimson;
        const hBar = isGreen ? 36 : 48 + (i % 3) * 28;
        c.strokeStyle = barCol;
        c.lineWidth = 3.5;
        c.beginPath();
        c.moveTo(bx + 18, cy - hBar - 18);
        c.lineTo(bx + 18, cy + 24);
        c.stroke();
        rrect(c, bx, cy - hBar, 36, hBar, 3, barCol, 2.5);
      }
    }

    // Jagged glowing crimson crash index line + continuously pulsing down-arrow tip
    if (activeBars >= 2) {
      c.strokeStyle = amber;
      c.lineWidth = 7;
      c.beginPath();
      for (let i = 0; i < activeBars; i++) {
        const [px, py] = pts[i];
        if (i === 0) c.moveTo(px, py - 24);
        else c.lineTo(px, py - 10);
      }
      c.stroke();
      const [lx, ly] = pts[activeBars - 1];
      const pulseBounce = Math.sin(t * 7) * 4;
      glowAt(c, lx, ly - 10 + pulseBounce, 68, crimson, 0.72);
      ring(c, lx, ly - 10, 20 + ((t * 48) % 36), crimson, 0.65, 2.5);
      poly(c, [[lx - 22, ly - 24 + pulseBounce], [lx + 24, ly - 8 + pulseBounce], [lx - 6, ly + 22 + pulseBounce]], crimson, 3);
    }

    // Continuous scrolling bottom market ticker strip inside exchange board
    c.save();
    c.beginPath();
    c.rect(76, 1068, SCENE_W - 152, 42);
    c.clip();
    c.fillStyle = '#0D131A';
    c.fillRect(76, 1068, SCENE_W - 152, 42);
    c.fillStyle = crimson;
    c.font = '700 20px "JetBrains Mono", monospace';
    c.textAlign = 'left';
    const tickerMsg = 'IDX -14.8%  ▼  BRENT +22.4%  ▲  VOLATILITY HALT  ▼  BONDS -9.2%  ▼  FX FREEZE  ▼  ';
    const tickerOff = (t * 145) % 920;
    c.fillText(tickerMsg + tickerMsg, 84 - tickerOff, 1096);
    c.restore();

    // Flashing red circuit-breaker alert bars along top inside board frame (y = 420..465)
    if (Math.sin(t * 9) > -0.2) {
      rrect(c, 110, 418, 360, 42, 6, '#7f1d1d', 3);
      c.fillStyle = '#fecaca';
      c.font = '700 24px "JetBrains Mono", monospace';
      c.textAlign = 'center';
      c.fillText('CIRCUIT BREAKER · LIMIT DOWN', 290, 447);
      c.textAlign = 'left';
    }
  },
  };
}

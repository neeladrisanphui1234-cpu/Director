// Compute & Iron — 30 Reusable HOI4 × Vox Real-Country Map Scenes (v31)
// Real Natural Earth world-atlas/countries-110m.json coastlines & ISO-numeric country fills,
// diagonal hatched contested occupation zones, bold HOI4 battle-plan push arrows,
// crisp NATO-style unit counters (ARMOR / INF / NAV / AIR / MSL), and Vox telemetry chrome.
// Zero blue-spreadsheet boxes. Zero static AI images. Uses d3-geo + topojson-client already in repo.

import { geoMercator, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import worldAtlas from 'world-atlas/countries-110m.json';

const NE_COLLECTION = feature(
  worldAtlas as unknown as Parameters<typeof feature>[0],
  (worldAtlas as unknown as { objects: { countries: Parameters<typeof feature>[1] } }).objects.countries,
) as unknown as { features: Array<{ id?: string | number; properties?: Record<string, unknown>; geometry: unknown }> };

export const VOX_MAP_SCENE_IDS: readonly string[] = [
  'VOX_CHOKEPOINT_PINCH',
  'VOX_RANGE_RINGS_RADAR',
  'VOX_SUBSEA_CABLE_MAP',
  'VOX_SANCTIONS_BLOCKADE_ARC',
  'VOX_SHIPPING_REROUTE_COMPARE',
  'VOX_PIPELINE_ENERGY_CORRIDOR',
  'VOX_ALLIANCE_COALITION_SWEEP',
  'VOX_DUAL_AXIS_PINCER_MAP',
  'VOX_SATELLITE_GROUND_TRACK',
  'VOX_TIMEZONE_CRISIS_RIPPLE',
  'HOI4_BLITZ_FRONT_PUSH',
  'HOI4_ENCIRCLEMENT_POCKET',
  'HOI4_AMPHIBIOUS_INVASION',
  'HOI4_AIR_SUPERIORITY_ZONES',
  'HOI4_SUPPLY_HUB_BOTTLENECK',
  'HOI4_FORTIFIED_MAGINOT_LINE',
  'HOI4_PARATROOPER_AIRDROP_NET',
  'HOI4_NAVAL_CONVOY_RAIDING',
  'HOI4_BORDER_ESCALATION_ZOOM',
  'HOI4_NUCLEAR_TRIAD_DISPERSAL',
  'HOI4_PROXY_THEATER_OVERLAY',
  'HOI4_MOUNTAIN_PASS_SIEGE',
  'HOI4_ARCTIC_POLAR_CORRIDOR',
  'HOI4_ISLAND_HOPPING_CHAIN',
  'HOI4_DEFENSE_IN_DEPTH_BELTS',
  'HOI4_DIPLOMATIC_ANNEX_FLIP',
  'HOI4_EMBARGO_RING_GLOBAL',
  'HOI4_RECON_SAT_GRID_SWEEP',
  'HOI4_COUNTER_OFFENSIVE_TURN',
  'HOI4_CEASEFIRE_DMZ_FREEZE',
];

type LonLat = [number, number];
type NatoKind = 'armor' | 'inf' | 'nav' | 'air' | 'msl';

interface RegionPreset {
  key: string;
  center: LonLat;
  scale: number;
  redIso: string[];
  blueIso: string[];
  amberIso: string[];
  a: LonLat;
  b: LonLat;
  c: LonLat;
  tagA: string;
  tagB: string;
}

// Natural Earth ISO 3166-1 numeric codes:
// 356 India, 586 Pakistan, 156 China, 364 Iran, 512 Oman, 682 Saudi Arabia, 887 Yemen,
// 818 Egypt, 458 Malaysia, 360 Indonesia, 702 Singapore, 158 Taiwan, 643 Russia,
// 804 Ukraine, 616 Poland, 276 Germany, 250 France, 826 UK, 408 North Korea,
// 410 South Korea, 392 Japan, 840 USA, 124 Canada, 578 Norway, 304 Greenland, 608 Philippines
const THEATERS: Record<string, RegionPreset> = {
  indpak: { key: 'indpak', center: [74.2, 26.2], scale: 1180, redIso: ['586'], blueIso: ['356'], amberIso: ['156'], a: [73.0, 33.6], b: [77.2, 28.6], c: [70.9, 26.9], tagA: 'PAKISTAN', tagB: 'INDIA' },
  hormuz: { key: 'hormuz', center: [56.2, 26.6], scale: 1850, redIso: ['364'], blueIso: ['512', '784'], amberIso: ['682'], a: [56.3, 27.1], b: [56.4, 26.0], c: [51.0, 28.5], tagA: 'IRAN', tagB: 'OMAN' },
  taiwan: { key: 'taiwan', center: [120.8, 24.4], scale: 1580, redIso: ['156'], blueIso: ['158'], amberIso: ['392', '608'], a: [118.1, 24.5], b: [121.5, 25.0], c: [119.5, 26.0], tagA: 'CHINA', tagB: 'TAIWAN' },
  europe: { key: 'europe', center: [24.5, 51.0], scale: 880, redIso: ['643', '112'], blueIso: ['804'], amberIso: ['616', '276', '250', '826'], a: [37.6, 55.7], b: [30.5, 50.4], c: [21.0, 52.2], tagA: 'RUSSIA', tagB: 'UKRAINE' },
  korea:  { key: 'korea',  center: [128.0, 37.8], scale: 1500, redIso: ['408'], blueIso: ['410'], amberIso: ['392'], a: [125.7, 39.0], b: [127.0, 37.5], c: [139.7, 35.7], tagA: 'DPRK', tagB: 'ROK' },
  redsea: { key: 'redsea', center: [41.0, 17.5], scale: 1020, redIso: ['887'], blueIso: ['818'], amberIso: ['682'], a: [43.3, 12.6], b: [32.6, 30.0], c: [45.0, 14.5], tagA: 'RED SEA', tagB: 'SUEZ' },
  malacca:{ key: 'malacca',center: [102.0, 3.0], scale: 1380, redIso: ['360'], blueIso: ['458', '702'], amberIso: ['764'], a: [99.6, 5.2], b: [103.8, 1.3], c: [96.2, 5.8], tagA: 'MALACCA', tagB: 'SINGAPORE' },
  arctic: { key: 'arctic', center: [22.0, 68.0], scale: 620, redIso: ['643'], blueIso: ['578', '304', '124'], amberIso: ['840'], a: [33.0, 69.0], b: [10.7, 59.9], c: [26.0, 71.0], tagA: 'ARCTIC', tagB: 'NATO NORTH' },
  global: { key: 'global', center: [35.0, 24.0], scale: 250, redIso: ['643', '364'], blueIso: ['840', '826', '250', '276', '392'], amberIso: ['356', '156'], a: [51.4, 35.7], b: [-77.0, 38.9], c: [77.2, 28.6], tagA: 'SANCTIONED', tagB: 'COALITION' },
};

function pickTheater(id: string, idx: number): RegionPreset {
  if (id === 'VOX_CHOKEPOINT_PINCH' || id === 'VOX_SANCTIONS_BLOCKADE_ARC' || id === 'VOX_SHIPPING_REROUTE_COMPARE' || id === 'HOI4_NAVAL_CONVOY_RAIDING') return THEATERS.hormuz;
  if (id === 'VOX_SUBSEA_CABLE_MAP' || id === 'HOI4_AMPHIBIOUS_INVASION' || id === 'HOI4_ISLAND_HOPPING_CHAIN') return THEATERS.taiwan;
  if (id === 'VOX_RANGE_RINGS_RADAR' || id === 'VOX_DUAL_AXIS_PINCER_MAP' || id === 'HOI4_BORDER_ESCALATION_ZOOM' || id === 'HOI4_MOUNTAIN_PASS_SIEGE' || id === 'HOI4_COUNTER_OFFENSIVE_TURN') return THEATERS.indpak;
  if (id === 'VOX_PIPELINE_ENERGY_CORRIDOR' || id === 'VOX_ALLIANCE_COALITION_SWEEP' || id === 'HOI4_BLITZ_FRONT_PUSH' || id === 'HOI4_ENCIRCLEMENT_POCKET' || id === 'HOI4_FORTIFIED_MAGINOT_LINE' || id === 'HOI4_SUPPLY_HUB_BOTTLENECK' || id === 'HOI4_DEFENSE_IN_DEPTH_BELTS') return THEATERS.europe;
  if (id === 'VOX_SATELLITE_GROUND_TRACK' || id === 'HOI4_CEASEFIRE_DMZ_FREEZE' || id === 'HOI4_PARATROOPER_AIRDROP_NET') return THEATERS.korea;
  if (id === 'HOI4_ARCTIC_POLAR_CORRIDOR') return THEATERS.arctic;
  if (id === 'HOI4_EMBARGO_RING_GLOBAL' || id === 'HOI4_NUCLEAR_TRIAD_DISPERSAL') return THEATERS.global;
  const arr = [THEATERS.indpak, THEATERS.hormuz, THEATERS.taiwan, THEATERS.europe, THEATERS.redsea, THEATERS.malacca, THEATERS.korea];
  return arr[idx % arr.length];
}

function drawHatchPattern(c: CanvasRenderingContext2D, color: string): CanvasPattern | null {
  const tile = document.createElement('canvas');
  tile.width = 16;
  tile.height = 16;
  const tx = tile.getContext('2d');
  if (!tx) return null;
  tx.strokeStyle = color;
  tx.lineWidth = 2.4;
  tx.beginPath();
  tx.moveTo(-4, 16); tx.lineTo(16, -4);
  tx.moveTo(4, 20); tx.lineTo(20, 4);
  tx.stroke();
  return c.createPattern(tile, 'repeat');
}

function drawHoi4BaseMap(c: CanvasRenderingContext2D, w: number, h: number, t: number, th: RegionPreset, id: string) {
  const cx = w * 0.5;
  const cy = h * 0.49;

  // HOI4 × Vox deep ocean tactical gradient
  const bg = c.createRadialGradient(cx, cy, 40, cx, cy, Math.max(w, h) * 0.74);
  bg.addColorStop(0, '#1e3042');
  bg.addColorStop(0.55, '#12202e');
  bg.addColorStop(1, '#09111a');
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);

  // Subtle lat/lon command grid
  const gOff = (t * 10) % 64;
  c.save();
  c.strokeStyle = 'rgba(148, 197, 232, 0.055)';
  c.lineWidth = 1;
  for (let gx = -64 + gOff; gx < w + 64; gx += 64) {
    c.beginPath(); c.moveTo(gx, 0); c.lineTo(gx, h); c.stroke();
  }
  for (let gy = 0; gy < h; gy += 64) {
    c.beginPath(); c.moveTo(0, gy); c.lineTo(w, gy); c.stroke();
  }
  c.restore();

  const zoomBoost = id === 'HOI4_BORDER_ESCALATION_ZOOM' ? 1.24 : 1.0;
  const proj = geoMercator()
    .center(th.center)
    .scale(th.scale * zoomBoost * (1 + 0.032 * Math.min(1, t / 4.5)))
    .translate([cx, cy]);

  const path = geoPath(proj, c);

  // Drop shadow behind all landmasses for crisp HOI4 board-game relief
  c.save();
  c.translate(5, 8);
  c.beginPath();
  path(NE_COLLECTION as unknown as Parameters<typeof path>[0]);
  c.fillStyle = 'rgba(3, 6, 12, 0.72)';
  c.fill();
  c.restore();

  // Per-country HOI4 faction fills using real ISO numeric IDs
  const hatchRed = drawHatchPattern(c, 'rgba(239, 68, 68, 0.34)');
  const isAnnex = id === 'HOI4_DIPLOMATIC_ANNEX_FLIP';
  const flipPhase = isAnnex && (t % 3.2) > 1.6;

  NE_COLLECTION.features.forEach((feat) => {
    const iso = String(feat.id ?? '').padStart(3, '0');
    const isRed = th.redIso.includes(iso);
    const isBlue = th.blueIso.includes(iso);
    const isAmber = th.amberIso.includes(iso);

    let fill = '#1a2634';
    let stroke = 'rgba(180, 200, 220, 0.30)';
    let lw = 1.4;

    if (isRed) {
      fill = flipPhase ? 'rgba(56, 189, 248, 0.38)' : 'rgba(185, 48, 48, 0.44)';
      stroke = flipPhase ? '#38bdf8' : '#f87171';
      lw = 2.8;
    } else if (isBlue) {
      fill = 'rgba(37, 99, 155, 0.46)';
      stroke = '#38bdf8';
      lw = 2.8;
    } else if (isAmber) {
      fill = 'rgba(180, 134, 34, 0.30)';
      stroke = 'rgba(245, 197, 66, 0.78)';
      lw = 2.2;
    }

    c.beginPath();
    path(feat as unknown as Parameters<typeof path>[0]);
    c.fillStyle = fill;
    c.fill();

    // Contested diagonal hatch overlay on frontline target country for HOI4 war feel
    if (isRed && hatchRed && (id.includes('HOI4_') || id.includes('BLOCKADE') || id.includes('ALLIANCE'))) {
      c.save();
      c.clip();
      c.fillStyle = hatchRed;
      c.fillRect(0, 0, w, h);
      c.restore();
    }

    c.strokeStyle = stroke;
    c.lineWidth = lw;
    c.stroke();
  });

  return proj;
}

function drawBattleArrow(
  c: CanvasRenderingContext2D,
  p1: [number, number],
  p2: [number, number],
  prog: number,
  color: string,
  lift = 95,
  thick = 14,
) {
  const mx = (p1[0] + p2[0]) * 0.5;
  const my = (p1[1] + p2[1]) * 0.5 - lift;
  const u = Math.max(0.05, Math.min(1, prog));

  const ptAt = (s: number): [number, number] => {
    const inv = 1 - s;
    return [
      inv * inv * p1[0] + 2 * inv * s * mx + s * s * p2[0],
      inv * inv * p1[1] + 2 * inv * s * my + s * s * p2[1],
    ];
  };

  c.save();
  // Soft outer glow shaft
  c.strokeStyle = color;
  c.lineWidth = thick + 10;
  c.lineCap = 'round';
  c.globalAlpha = 0.22;
  c.beginPath();
  c.moveTo(p1[0], p1[1]);
  for (let i = 1; i <= 18; i++) {
    const pt = ptAt((u * i) / 18);
    c.lineTo(pt[0], pt[1]);
  }
  c.stroke();

  // Solid HOI4 bold battle-plan shaft
  c.globalAlpha = 0.90;
  c.lineWidth = thick;
  c.strokeStyle = color;
  c.beginPath();
  c.moveTo(p1[0], p1[1]);
  for (let i = 1; i <= 18; i++) {
    const pt = ptAt((u * i) / 18);
    c.lineTo(pt[0], pt[1]);
  }
  c.stroke();

  // Crisp arrowhead triangle at tip
  const tip = ptAt(u);
  const prev = ptAt(Math.max(0, u - 0.06));
  const ang = Math.atan2(tip[1] - prev[1], tip[0] - prev[0]);
  const hs = thick * 1.65;
  c.translate(tip[0], tip[1]);
  c.rotate(ang);
  c.fillStyle = '#fef9c3';
  c.strokeStyle = color;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(hs, 0);
  c.lineTo(-hs * 0.7, -hs * 0.68);
  c.lineTo(-hs * 0.4, 0);
  c.lineTo(-hs * 0.7, hs * 0.68);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();
}

function drawNatoCounter(c: CanvasRenderingContext2D, x: number, y: number, kind: NatoKind, color: string, label: string) {
  c.save();
  const w = 44;
  const h = 30;
  c.fillStyle = 'rgba(9, 17, 26, 0.92)';
  c.strokeStyle = color;
  c.lineWidth = 2.6;
  c.beginPath();
  c.roundRect(x - w * 0.5, y - h * 0.5, w, h, 3);
  c.fill();
  c.stroke();

  c.strokeStyle = '#f8fafc';
  c.lineWidth = 2;
  if (kind === 'armor') {
    c.beginPath(); c.ellipse(x, y, 13, 7, 0, 0, Math.PI * 2); c.stroke();
  } else if (kind === 'inf') {
    c.beginPath(); c.moveTo(x - 16, y - 10); c.lineTo(x + 16, y + 10); c.moveTo(x + 16, y - 10); c.lineTo(x - 16, y + 10); c.stroke();
  } else if (kind === 'nav') {
    c.beginPath(); c.moveTo(x - 13, y + 6); c.lineTo(x, y - 7); c.lineTo(x + 13, y + 6); c.closePath(); c.stroke();
  } else if (kind === 'air') {
    c.beginPath(); c.moveTo(x - 12, y - 5); c.lineTo(x + 12, y + 5); c.moveTo(x + 12, y - 5); c.lineTo(x - 12, y + 5); c.stroke();
  } else {
    c.beginPath(); c.moveTo(x, y - 9); c.lineTo(x + 9, y + 8); c.lineTo(x - 9, y + 8); c.closePath(); c.stroke();
  }

  // Country/unit tag pill underneath
  c.font = '700 13px "JetBrains Mono", monospace';
  const tw = c.measureText(label).width + 14;
  c.fillStyle = 'rgba(9, 17, 26, 0.90)';
  c.fillRect(x - tw * 0.5, y + 19, tw, 19);
  c.fillStyle = '#f8fafc';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(label, x, y + 29);
  c.restore();
}

function drawChrome(c: CanvasRenderingContext2D, w: number, id: string, th: RegionPreset, t: number) {
  c.save();
  // Clean single top theater bar (no double-stack headers)
  c.fillStyle = 'rgba(9, 17, 26, 0.84)';
  c.fillRect(0, 145, w, 52);
  c.strokeStyle = 'rgba(245, 197, 66, 0.32)';
  c.lineWidth = 1.2;
  c.beginPath(); c.moveTo(0, 197); c.lineTo(w, 197); c.stroke();
  c.font = '700 18px "JetBrains Mono", monospace';
  c.textBaseline = 'middle';
  c.fillStyle = '#f87171'; c.textAlign = 'left'; c.fillText(th.tagA, 48, 171);
  c.fillStyle = '#f5c542'; c.textAlign = 'center'; c.fillText(id.replace(/^(VOX|HOI4)_/, '').replace(/_/g, ' '), w * 0.5, 171);
  c.fillStyle = '#38bdf8'; c.textAlign = 'right'; c.fillText(th.tagB, w - 48, 171);

  // Bottom telemetry footer safely above YouTube Shorts captions (y=1280)
  const fy = 1280;
  c.fillStyle = 'rgba(9, 17, 26, 0.86)';
  c.fillRect(58, fy, w - 116, 44);
  c.strokeStyle = 'rgba(56, 189, 248, 0.34)';
  c.strokeRect(58, fy, w - 116, 44);
  c.font = '700 16px "JetBrains Mono", monospace';
  c.fillStyle = '#38bdf8'; c.textAlign = 'left'; c.fillText(`THEATER: ${th.key.toUpperCase()}`, 80, fy + 22);
  c.fillStyle = '#94a3b8'; c.textAlign = 'center'; c.fillText('HOI4 × VOX // NATURAL EARTH', w * 0.5, fy + 22);
  c.fillStyle = '#f5c542'; c.textAlign = 'right'; c.fillText(`T+${String(Math.floor(t)).padStart(2, '0')}:${String(Math.floor((t % 1) * 60)).padStart(2, '0')}`, w - 80, fy + 22);
  c.restore();
}

export function createVoxMapDrawers(_h: Record<string, any> = {}): Record<string, (s: any) => void> {
  const out: Record<string, (s: any) => void> = {};

  VOX_MAP_SCENE_IDS.forEach((id, idx) => {
    const th = pickTheater(id, idx);
    out[id] = (s: any) => {
      const c: CanvasRenderingContext2D | undefined = s?.c ?? s?.ctx;
      if (!c) return;
      const w = Number(s?.w) || 1080;
      const h = Number(s?.h) || 1920;
      const t = Number(s?.t) || 0;
      const u = (t * 0.42) % 1;
      const pulse = 0.5 + 0.5 * Math.sin(t * 4.0);

      c.save();
      const proj = drawHoi4BaseMap(c, w, h, t, th, id);
      const pA = (proj(th.a) ?? [w * 0.35, h * 0.45]) as [number, number];
      const pB = (proj(th.b) ?? [w * 0.65, h * 0.52]) as [number, number];
      const pC = (proj(th.c) ?? [w * 0.50, h * 0.56]) as [number, number];

      if (id === 'VOX_CHOKEPOINT_PINCH' || id === 'VOX_SANCTIONS_BLOCKADE_ARC' || id === 'HOI4_NAVAL_CONVOY_RAIDING') {
        c.strokeStyle = 'rgba(245,197,66,0.72)'; c.lineWidth = 3.5; c.setLineDash([14, 9]);
        c.beginPath(); c.arc((pA[0] + pB[0]) * 0.5, (pA[1] + pB[1]) * 0.5, 110 + pulse * 14, 0, Math.PI * 2); c.stroke();
        c.setLineDash([]);
        drawBattleArrow(c, [pA[0] - 130, pA[1] + 80], [pB[0] + 150, pB[1] + 105], u, '#f5c542', -28, 10);
        drawNatoCounter(c, pA[0] - 48, pA[1] + 35, 'nav', '#f87171', 'FLEET');
        drawNatoCounter(c, pB[0] + 64, pB[1] + 22, 'nav', '#38bdf8', 'ESCORT');
      } else if (id === 'VOX_RANGE_RINGS_RADAR' || id === 'HOI4_NUCLEAR_TRIAD_DISPERSAL') {
        for (let i = 1; i <= 3; i++) {
          c.strokeStyle = i === 3 ? 'rgba(239,68,68,0.68)' : 'rgba(56,189,248,0.50)';
          c.lineWidth = 2.4; c.setLineDash([10, 8]);
          c.beginPath(); c.arc(pA[0], pA[1], 95 * i + pulse * 8, 0, Math.PI * 2); c.stroke();
        }
        c.setLineDash([]);
        drawBattleArrow(c, pA, pB, u, '#f97316', 130, 8);
        drawNatoCounter(c, pA[0], pA[1], 'msl', '#f87171', 'SILO');
        drawNatoCounter(c, pB[0], pB[1], 'inf', '#38bdf8', 'TARGET');
      } else if (id === 'HOI4_ENCIRCLEMENT_POCKET' || id === 'VOX_DUAL_AXIS_PINCER_MAP') {
        drawBattleArrow(c, [pA[0] - 70, pA[1] - 90], pB, u, '#f87171', 120, 14);
        drawBattleArrow(c, [pA[0] - 50, pA[1] + 120], pB, u, '#f5c542', -115, 14);
        c.strokeStyle = 'rgba(239,68,68,0.65)'; c.lineWidth = 3; c.setLineDash([8, 6]);
        c.beginPath(); c.arc(pB[0], pB[1], 68 + pulse * 10, 0, Math.PI * 2); c.stroke();
        c.setLineDash([]);
        drawNatoCounter(c, pA[0] - 70, pA[1] - 90, 'armor', '#f87171', '1ST ARM');
        drawNatoCounter(c, pA[0] - 50, pA[1] + 120, 'armor', '#f5c542', '2ND ARM');
        drawNatoCounter(c, pB[0], pB[1], 'inf', '#38bdf8', 'POCKET');
      } else if (id === 'HOI4_COUNTER_OFFENSIVE_TURN') {
        drawBattleArrow(c, pA, pC, 0.72, 'rgba(239,68,68,0.45)', 55, 10);
        drawBattleArrow(c, pB, pA, u, '#38bdf8', -95, 16);
        drawNatoCounter(c, pB[0], pB[1], 'armor', '#38bdf8', 'COUNTER');
        drawNatoCounter(c, pA[0], pA[1], 'inf', '#f87171', 'FRONT');
      } else if (id === 'VOX_SATELLITE_GROUND_TRACK' || id === 'HOI4_RECON_SAT_GRID_SWEEP') {
        c.strokeStyle = 'rgba(56,189,248,0.82)'; c.lineWidth = 3;
        c.beginPath();
        for (let x = 0; x <= w; x += 28) {
          const y = h * 0.48 + Math.sin((x / w) * Math.PI * 2 + t * 0.4) * 185;
          if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.stroke();
        const sx = u * w;
        const sy = h * 0.48 + Math.sin(u * Math.PI * 2 + t * 0.4) * 185;
        c.fillStyle = 'rgba(56,189,248,0.22)'; c.beginPath(); c.arc(sx, sy, 92, 0, Math.PI * 2); c.fill();
        drawNatoCounter(c, sx, sy, 'air', '#f5c542', 'SAR LEO');
      } else if (id === 'VOX_SHIPPING_REROUTE_COMPARE' || id === 'VOX_PIPELINE_ENERGY_CORRIDOR' || id === 'HOI4_SUPPLY_HUB_BOTTLENECK') {
        drawBattleArrow(c, pA, pB, 0.45, 'rgba(239,68,68,0.55)', -25, 8);
        drawBattleArrow(c, pA, pB, u, '#f5c542', 175, 11);
        drawNatoCounter(c, pA[0], pA[1], 'nav', '#f87171', th.tagA);
        drawNatoCounter(c, pB[0], pB[1], 'nav', '#38bdf8', th.tagB);
      } else if (id === 'VOX_SUBSEA_CABLE_MAP' || id === 'HOI4_AMPHIBIOUS_INVASION' || id === 'HOI4_ISLAND_HOPPING_CHAIN') {
        drawBattleArrow(c, pA, pB, u, '#38bdf8', 75, 12);
        drawBattleArrow(c, [pA[0], pA[1] + 90], [pB[0], pB[1] + 40], (u + 0.35) % 1, '#f5c542', -65, 10);
        const bx = (pA[0] + pB[0]) * 0.5;
        const by = (pA[1] + pB[1]) * 0.5;
        c.strokeStyle = '#ef4444'; c.lineWidth = 4;
        c.beginPath(); c.arc(bx, by, 18 + pulse * 22, 0, Math.PI * 2); c.stroke();
        drawNatoCounter(c, pA[0], pA[1], 'nav', '#f87171', 'ASSAULT');
        drawNatoCounter(c, pB[0], pB[1], 'inf', '#38bdf8', 'BEACH');
      } else if (id === 'HOI4_FORTIFIED_MAGINOT_LINE' || id === 'HOI4_DEFENSE_IN_DEPTH_BELTS' || id === 'HOI4_CEASEFIRE_DMZ_FREEZE') {
        for (let i = 0; i < 6; i++) {
          const fx = pC[0] - 40 + i * 28;
          const fy = pC[1] - 135 + i * 54;
          c.fillStyle = '#f5c542';
          c.strokeStyle = '#09111a';
          c.lineWidth = 2;
          c.fillRect(fx - 7, fy - 7, 14, 14);
          c.strokeRect(fx - 7, fy - 7, 14, 14);
        }
        drawBattleArrow(c, pA, pC, u, '#f87171', 45, 13);
        drawNatoCounter(c, pA[0], pA[1], 'armor', '#f87171', th.tagA);
        drawNatoCounter(c, pB[0], pB[1], 'inf', '#38bdf8', 'FORT');
      } else if (id === 'VOX_TIMEZONE_CRISIS_RIPPLE') {
        for (let i = 0; i < 4; i++) {
          const rr = ((t * 115 + i * 74) % 290) + 22;
          c.strokeStyle = i % 2 === 0 ? '#f5c542' : '#ef4444';
          c.globalAlpha = Math.max(0.08, 1 - rr / 312);
          c.lineWidth = 3.5;
          c.beginPath(); c.arc(pC[0], pC[1], rr, 0, Math.PI * 2); c.stroke();
        }
        c.globalAlpha = 1;
        drawNatoCounter(c, pC[0], pC[1], 'msl', '#ef4444', 'EPICENTER');
      } else {
        // HOI4_BLITZ_FRONT_PUSH, AIR_SUPERIORITY_ZONES, PARATROOPER_AIRDROP_NET, etc.
        drawBattleArrow(c, pA, pB, u, '#f87171', 80, 15);
        drawBattleArrow(c, pA, pC, (u + 0.25) % 1, '#f5c542', -70, 11);
        drawNatoCounter(c, pA[0], pA[1], 'armor', '#f87171', th.tagA);
        drawNatoCounter(c, pB[0], pB[1], 'inf', '#38bdf8', th.tagB);
        drawNatoCounter(c, pC[0], pC[1], 'air', '#f5c542', 'WING');
      }

      drawChrome(c, w, id, th, t);
      c.restore();
    };
  });

  return out;
}

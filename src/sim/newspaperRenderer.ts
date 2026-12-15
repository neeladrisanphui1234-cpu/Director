import rough from 'roughjs';
import type { NewspaperSpec } from './types';

const cache = new Map<string, HTMLCanvasElement>();

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function buildNewspaperOffscreen(spec: NewspaperSpec): HTMLCanvasElement {
  const key = JSON.stringify(spec);
  const hit = cache.get(key);
  if (hit) return hit;

  const PW = 920;
  const PH = 1240;
  const off = document.createElement('canvas');
  off.width = PW;
  off.height = PH;
  const dp = off.getContext('2d')!;

  // Torn paper polygon
  let seed = 42;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const drawTorn = () => {
    dp.beginPath();
    dp.moveTo(16, 16);
    for (let px = 16; px <= PW - 16; px += 18) dp.lineTo(px, 16 + (rnd() - 0.5) * 7);
    for (let py = 16; py <= PH - 16; py += 18) dp.lineTo(PW - 16 + (rnd() - 0.5) * 6, py);
    for (let px = PW - 16; px >= 16; px -= 16) dp.lineTo(px, PH - 16 + (rnd() - 0.5) * 9);
    for (let py = PH - 16; py >= 16; py -= 18) dp.lineTo(16 + (rnd() - 0.5) * 6, py);
    dp.closePath();
  };

  dp.save();
  drawTorn();
  dp.clip();

  // Warm aged newsprint base gradient
  const pGrad = dp.createRadialGradient(PW / 2, PH / 2 - 40, 80, PW / 2, PH / 2, 760);
  pGrad.addColorStop(0, '#efe6d0');
  pGrad.addColorStop(0.65, '#e2d4b4');
  pGrad.addColorStop(1, '#c8b388');
  dp.fillStyle = pGrad;
  dp.fillRect(0, 0, PW, PH);

  // Subtle fiber grain
  for (let i = 0; i < 4500; i++) {
    const fx = rnd() * PW;
    const fy = rnd() * PH;
    dp.fillStyle = rnd() > 0.5 ? 'rgba(80,60,34,0.045)' : 'rgba(255,250,235,0.08)';
    dp.fillRect(fx, fy, 1 + rnd() * 2.5, 1 + rnd() * 1.5);
  }

  // Horizontal center fold crease
  const fold = dp.createLinearGradient(0, PH / 2 - 16, 0, PH / 2 + 16);
  fold.addColorStop(0, 'rgba(0,0,0,0)');
  fold.addColorStop(0.48, 'rgba(60,42,20,0.14)');
  fold.addColorStop(0.52, 'rgba(255,255,255,0.22)');
  fold.addColorStop(1, 'rgba(0,0,0,0)');
  dp.fillStyle = fold;
  dp.fillRect(0, PH / 2 - 16, PW, 32);

  // Outer double rules
  dp.strokeStyle = '#1f1b16';
  dp.lineWidth = 3;
  dp.strokeRect(36, 36, PW - 72, PH - 72);
  dp.lineWidth = 1;
  dp.strokeRect(44, 44, PW - 88, PH - 88);

  // Masthead
  const masthead = (spec.masthead ?? 'THE NATIONAL HERALD').toUpperCase();
  dp.fillStyle = '#181410';
  dp.textAlign = 'center';
  dp.font = '900 62px Georgia, "Liberation Serif", serif';
  dp.fillText(masthead, PW / 2, 108, PW - 140);

  // Dateline bar
  dp.lineWidth = 2;
  dp.beginPath();
  dp.moveTo(56, 134);
  dp.lineTo(PW - 56, 134);
  dp.moveTo(56, 170);
  dp.lineTo(PW - 56, 170);
  dp.stroke();

  dp.font = 'bold 17px ui-monospace, "Liberation Mono", monospace';
  dp.fillStyle = '#2c251d';
  dp.textAlign = 'left';
  dp.fillText((spec.dateline ?? 'LATE NIGHT EXTRA · NEW DELHI').toUpperCase(), 62, 158);
  dp.textAlign = 'center';
  dp.fillText((spec.edition ?? 'VOL. XLVII · NO. 104').toUpperCase(), PW / 2, 158);
  dp.textAlign = 'right';
  dp.fillText('06:15 IST · 50 PAISE', PW - 62, 158);

  // Banner Headline (up to 2 lines)
  dp.textAlign = 'center';
  dp.fillStyle = '#14110e';
  dp.font = '900 52px Georgia, "Liberation Serif", serif';
  const hLines = wrapTextLines(dp, spec.headline.toUpperCase(), PW - 140).slice(0, 2);
  hLines.forEach((ln, idx) => {
    dp.fillText(ln, PW / 2, 224 + idx * 58);
  });

  const subY = 224 + hLines.length * 58 - 10;
  if (spec.subhead) {
    dp.font = 'italic bold 22px Georgia, "Liberation Serif", serif';
    dp.fillStyle = '#362d22';
    dp.fillText(spec.subhead.toUpperCase(), PW / 2, subY, PW - 130);
  }
  const ruleY = subY + 18;
  dp.lineWidth = 1.5;
  dp.beginPath();
  dp.moveTo(56, ruleY);
  dp.lineTo(PW - 56, ruleY);
  dp.stroke();

  // Halftone Engraved Photo Box
  const hx = 62;
  const hy = ruleY + 20;
  const hw = 480;
  const hh = 310;
  dp.save();
  dp.beginPath();
  dp.rect(hx, hy, hw, hh);
  dp.clip();
  const sky = dp.createLinearGradient(0, hy, 0, hy + hh);
  sky.addColorStop(0, '#3a332a');
  sky.addColorStop(1, '#7a6c55');
  dp.fillStyle = sky;
  dp.fillRect(hx, hy, hw, hh);
  const fl = dp.createRadialGradient(hx + 280, hy + 100, 4, hx + 280, hy + 100, 130);
  fl.addColorStop(0, '#fff7dc');
  fl.addColorStop(0.28, '#e8c27a');
  fl.addColorStop(1, 'rgba(50,40,30,0)');
  dp.fillStyle = fl;
  dp.fillRect(hx, hy, hw, hh);
  dp.fillStyle = '#191612';
  dp.beginPath();
  dp.moveTo(hx, hy + hh);
  dp.lineTo(hx + 85, hy + 180);
  dp.lineTo(hx + 180, hy + 225);
  dp.lineTo(hx + 295, hy + 150);
  dp.lineTo(hx + 400, hy + 210);
  dp.lineTo(hx + hw, hy + 168);
  dp.lineTo(hx + hw, hy + hh);
  dp.closePath();
  dp.fill();
  dp.fillStyle = 'rgba(20,16,12,0.28)';
  for (let gy = hy; gy < hy + hh; gy += 7) {
    for (let gx = hx; gx < hx + hw; gx += 7) {
      dp.beginPath();
      dp.arc(gx, gy, 1.5, 0, Math.PI * 2);
      dp.fill();
    }
  }
  dp.restore();
  dp.strokeStyle = '#1a1612';
  dp.lineWidth = 2;
  dp.strokeRect(hx, hy, hw, hh);

  dp.font = 'italic 16px Georgia, serif';
  dp.fillStyle = '#2d251c';
  dp.textAlign = 'left';
  dp.fillText(spec.photoCaption ?? 'FIG 1. — High-altitude thermal signature recorded 05:59 IST.', hx, hy + hh + 22, hw);

  // Right column beside photo
  const rx = hx + hw + 24;
  const rw = PW - 62 - rx;
  dp.font = 'bold 21px Georgia, serif';
  dp.fillStyle = '#16120e';
  dp.fillText((spec.sideHeading ?? 'URGENT DISPATCH').toUpperCase(), rx, hy + 20, rw);
  dp.font = '18px Georgia, serif';
  const sideText = spec.sideBody ?? 'Forward batteries shifted to live tracking within ninety seconds of the border flare discharge while diplomatic lines remained silent.';
  const sideLines = wrapTextLines(dp, sideText, rw).slice(0, 11);
  sideLines.forEach((ln, i) => dp.fillText(ln, rx, hy + 52 + i * 24));

  // Bottom 2-column body
  const by = hy + hh + 48;
  dp.beginPath();
  dp.moveTo(56, by - 12);
  dp.lineTo(PW - 56, by - 12);
  dp.moveTo(PW / 2, by - 2);
  dp.lineTo(PW / 2, PH - 64);
  dp.stroke();

  dp.font = '19px Georgia, serif';
  const colW = PW / 2 - 84;
  const leftLines = wrapTextLines(
    dp,
    spec.bodyLeft ?? 'At 05:58 AM, the capital woke to an ordinary morning. Two minutes later, a single tripwire flare 740 kilometers north triggered automated early-warning radars on both sides of the ridge.',
    colW,
  ).slice(0, 10);
  const rightLines = wrapTextLines(
    dp,
    spec.bodyRight ?? 'Underground command bunkers initiated seal checklists while AWACS sweeps painted the basin in crimson lock-on cones. Every second counts before the next escalation.',
    colW,
  ).slice(0, 10);

  leftLines.forEach((ln, i) => dp.fillText(ln, 62, by + 18 + i * 27));
  rightLines.forEach((ln, i) => dp.fillText(ln, PW / 2 + 22, by + 18 + i * 27));

  // Clean corner rubber stamp (top-right margin, never overlapping text)
  dp.save();
  dp.translate(PW - 155, 86);
  dp.rotate(-0.18);
  dp.strokeStyle = 'rgba(185,28,28,0.85)';
  dp.lineWidth = 3.5;
  dp.strokeRect(-98, -24, 196, 48);
  dp.fillStyle = 'rgba(185,28,28,0.88)';
  dp.font = '900 20px ui-monospace, "Liberation Mono", monospace';
  dp.textAlign = 'center';
  dp.fillText((spec.stamp ?? 'FLASH · URGENT').toUpperCase(), 0, 7);
  dp.restore();

  // Masking tape strips on top corners
  dp.fillStyle = 'rgba(235, 222, 185, 0.65)';
  dp.save();
  dp.translate(58, 16);
  dp.rotate(-0.45);
  dp.fillRect(-52, -14, 104, 28);
  dp.restore();
  dp.save();
  dp.translate(PW - 58, 16);
  dp.rotate(0.45);
  dp.fillRect(-52, -14, 104, 28);
  dp.restore();

  dp.restore(); // end torn clip

  if (cache.size > 16) cache.clear();
  cache.set(key, off);
  return off;
}

export function renderNewspaperBroadsheet(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: NewspaperSpec,
  t: number,
): void {
  // Tactical dark desk backdrop
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 90, w * 0.5, h * 0.5, h * 0.65);
  bg.addColorStop(0, '#1e2736');
  bg.addColorStop(0.6, '#111722');
  bg.addColorStop(1, '#070a0f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(148,163,184,0.06)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 60) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const sheet = buildNewspaperOffscreen(spec);

  // Smooth roll-in / unfold ease-out (0.0 -> 0.42s)
  const enterP = Math.min(1, Math.max(0, t / 0.42));
  const easeOut = 1 - Math.pow(1 - enterP, 3);
  const slideY = (1 - easeOut) * 260;
  const scale = 0.88 + 0.12 * easeOut + Math.sin(t * 0.9) * 0.004;
  const rot = -0.03 + (1 - easeOut) * 0.06;

  ctx.save();
  ctx.translate(w * 0.5, h * 0.46 + slideY);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 48;
  ctx.shadowOffsetX = 16;
  ctx.shadowOffsetY = 26;
  ctx.drawImage(sheet, -sheet.width / 2, -sheet.height / 2);
  ctx.restore();

  // RoughJS hand-drawn red marker circle around headline (animates in 0.38s -> 0.95s)
  if (t > 0.38) {
    const scribbleP = Math.min(1, (t - 0.38) / 0.55);
    ctx.save();
    ctx.globalAlpha = scribbleP;
    const rc = rough.canvas(ctx.canvas);
    rc.ellipse(0, -sheet.height / 2 + 258, 660, 88, {
      stroke: '#dc2626',
      strokeWidth: 5.5,
      roughness: 2.2,
      bowing: 1.8,
      seed: 7,
    });
    ctx.restore();
  }

  ctx.restore();
}

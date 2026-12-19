/**
 * Headless Playwright Multi-Beat Preview Renderer & QA Sheet Builder
 * File: tests/render_short.mjs
 *
 * Captures every beat of a Compute & Iron manifest JSON from the built
 * `dist/` app, checks canvas health per beat, stitches a <5 MB QA preview
 * MP4 (strictly for internal review, never final YouTube upload), builds a
 * contact sheet, and writes a JSON QA report.
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i].startsWith('--')) {
      out[argv[i].slice(2)] = argv[i + 1];
      i += 1;
    }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const scriptPath = args.script;
const outDir = path.resolve(args['out-dir'] || 'review_out');
if (!scriptPath || !fs.existsSync(scriptPath)) {
  console.error(`[RENDER] Missing --script file: ${scriptPath}`);
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(scriptPath, 'utf8'));
const slug = (manifest.id || path.basename(scriptPath, '.json')).replace(/[^A-Za-z0-9_-]/g, '_');
const beatDir = path.join(outDir, `${slug}_beats`);
fs.mkdirSync(beatDir, { recursive: true });

const PORT = Number(process.env.PREVIEW_PORT || 4174);
const URL = `http://127.0.0.1:${PORT}/`;

async function waitForServer(url, timeoutMs = 25000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return true;
    } catch {
      // booting
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

async function sampleCanvas(page) {
  return page.evaluate(() => {
    const cvs = Array.from(document.querySelectorAll('canvas')).filter((c) => c.width >= 100 && c.height >= 100);
    if (!cvs.length) return { found: false, width: 0, height: 0, variance: 0, nonBlack: 0 };
    cvs.sort((a, b) => b.width * b.height - a.width * a.height);
    const cv = cvs[0];
    try {
      const tmp = document.createElement('canvas');
      tmp.width = 64;
      tmp.height = 64;
      const ctx = tmp.getContext('2d');
      ctx.drawImage(cv, 0, 0, 64, 64);
      const d = ctx.getImageData(0, 0, 64, 64).data;
      let sum = 0, sq = 0, nb = 0;
      const n = d.length / 4;
      for (let i = 0; i < d.length; i += 4) {
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        if (lum > 18) nb += 1;
        sum += lum;
        sq += lum * lum;
      }
      const mean = sum / n;
      const variance = Math.max(0, sq / n - mean * mean);
      return {
        found: true,
        width: cv.width,
        height: cv.height,
        variance: Number(variance.toFixed(2)),
        nonBlack: Number((nb / n).toFixed(3)),
      };
    } catch {
      return { found: true, width: cv.width, height: cv.height, variance: -1, nonBlack: -1 };
    }
  });
}

async function clickSceneById(page, sceneId) {
  const token = sceneId.toLowerCase().replace(/_/g, ' ');
  const keyWords = sceneId.toLowerCase().split('_').filter((w) => w.length > 2);
  return page.evaluate(({ sid, full, words }) => {
    const btns = Array.from(document.querySelectorAll('button'));
    // Exact sceneId match first
    let match = btns.find((b) => (b.innerText || '').toUpperCase().includes(sid));
    // Readable text match
    if (!match) {
      match = btns.find((b) => (b.innerText || '').toLowerCase().includes(full));
    }
    // Best keyword overlap fallback
    if (!match && words.length > 0) {
      let bestScore = 0;
      for (const b of btns) {
        const txt = (b.innerText || '').toLowerCase();
        if (txt.length < 4 || txt.length > 80) continue;
        const hits = words.filter((w) => txt.includes(w)).length;
        if (hits > bestScore && hits >= Math.min(2, words.length)) {
          bestScore = hits;
          match = b;
        }
      }
    }
    if (match) {
      match.scrollIntoView({ block: 'center' });
      match.click();
      return (match.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 64);
    }
    return null;
  }, { sid: sceneId, full: token, words: keyWords });
}

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--host', '127.0.0.1', '--strictPort'], {
  stdio: 'ignore',
  detached: false,
});

const report = {
  id: slug,
  timestamp: new Date().toISOString(),
  beats_total: (manifest.beats || []).length,
  beats_matched: 0,
  blank_beats: [],
  console_errors: [],
  beats: [],
};

try {
  const ok = await waitForServer(URL);
  if (!ok) throw new Error(`Preview server failed to start at ${URL}`);

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.on('console', (msg) => {
    if (msg.type() === 'error') report.console_errors.push(msg.text().slice(0, 200));
  });

  await page.goto(URL, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(2000);

  const beats = manifest.beats || [];
  const concatLines = [];

  for (let i = 0; i < beats.length; i += 1) {
    const b = beats[i];
    const dur = Math.max(1.5, Number((b.end - b.start).toFixed(2)) || 2.5);
    const matchedLabel = await clickSceneById(page, b.sceneId || '');
    if (matchedLabel) report.beats_matched += 1;
    await page.waitForTimeout(550);

    const stats = await sampleCanvas(page);
    const pngPath = path.join(beatDir, `beat_${String(i + 1).padStart(2, '0')}.png`);
    // Screenshot largest canvas when present, else full viewport
    const cvHandle = await page.$('canvas');
    if (cvHandle) {
      await cvHandle.screenshot({ path: pngPath }).catch(async () => {
        await page.screenshot({ path: pngPath, fullPage: false });
      });
    } else {
      await page.screenshot({ path: pngPath, fullPage: false });
    }

    const isBlank = stats.found && stats.variance >= 0 && (stats.variance < 8 || stats.nonBlack < 0.05);
    if (isBlank) report.blank_beats.push(`Beat ${b.beat} (${b.sceneId})`);

    report.beats.push({
      beat: b.beat,
      sceneId: b.sceneId,
      durationSec: dur,
      matchedButton: matchedLabel,
      canvas: stats,
      blank: isBlank,
      png: path.basename(pngPath),
    });

    concatLines.push(`file '${pngPath.replace(/'/g, "'\\''")}'`);
    concatLines.push(`duration ${dur}`);
  }
  if (beats.length > 0) {
    const lastPng = path.join(beatDir, `beat_${String(beats.length).padStart(2, '0')}.png`);
    concatLines.push(`file '${lastPng.replace(/'/g, "'\\''")}'`);
  }

  await browser.close();

  const concatPath = path.join(beatDir, 'concat.txt');
  fs.writeFileSync(concatPath, concatLines.join('\n') + '\n', 'utf8');

  const previewMp4 = path.join(outDir, `${slug}_qa_under5mb.mp4`);
  const sheetJpg = path.join(outDir, `${slug}_contact_sheet.jpg`);

  // Build <5 MB 540x960@30fps QA preview
  spawnSync('ffmpeg', [
    '-y', '-f', 'concat', '-safe', '0', '-i', concatPath,
    '-vf', 'scale=540:960:force_original_aspect_ratio=decrease,pad=540:960:(ow-iw)/2:(oh-ih)/2:color=#0b1018,fps=30',
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '28', '-maxrate', '680k', '-bufsize', '1360k',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', previewMp4,
  ], { stdio: 'inherit' });

  // Build 4x4 contact sheet from beat PNGs
  spawnSync('ffmpeg', [
    '-y', '-pattern_type', 'glob', '-i', path.join(beatDir, 'beat_*.png'),
    '-vf', 'scale=270:480:force_original_aspect_ratio=decrease,pad=270:480:(ow-iw)/2:(oh-ih)/2:color=#0b1018,tile=4x4',
    '-frames:v', '1', '-q:v', '3', sheetJpg,
  ], { stdio: 'inherit' });

  if (fs.existsSync(previewMp4)) {
    report.preview_bytes = fs.statSync(previewMp4).size;
  }
} finally {
  server.kill('SIGTERM');
}

const reportPath = path.join(outDir, `${slug}_qa_report.json`);
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
console.log(JSON.stringify({
  id: report.id,
  beats_total: report.beats_total,
  beats_matched: report.beats_matched,
  blank_beats: report.blank_beats,
  console_errors: report.console_errors.length,
  preview_bytes: report.preview_bytes || 0,
}, null, 2));

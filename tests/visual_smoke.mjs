/**
 * Automated Multi-Scene Visual Smoke & Self-Improving Score Gate (`tests/visual_smoke.mjs`)
 *
 * Runs inside GitHub Actions after `npm run build`:
 *   1. Serves `dist/` locally on `127.0.0.1:4173` via `vite preview`
 *   2. Checks the home screen (`/`) for crashes, 404s, and blank canvas
 *   3. Clicks through up to 25 scenes (prioritizing breach / 3D / EW / cyber / WW2 / orbital / mixed-media)
 *      and measures each scene's canvas variance, non-black coverage, and JS errors
 *   4. Writes `qa_artifacts/qa_report.json` with per-scene scores and a 0..100 confidence score:
 *        - score >= 75 && critical_flaws === 0  =>  AUTO-PASS (silent)
 *        - score <  75 || critical_flaws >  0  =>  ESCALATE (triggers [QA Alert] email)
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const OUT_DIR = path.resolve('qa_artifacts');
fs.mkdirSync(OUT_DIR, { recursive: true });

const PORT = 4173;
const URL = `http://127.0.0.1:${PORT}/`;
const MAX_SCENES = Number(process.env.QA_MAX_SCENES || 25);

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      // still booting
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

async function sampleCanvas(page) {
  return page.evaluate(() => {
    const canvases = Array.from(document.querySelectorAll('canvas')).filter(
      (c) => c.width >= 100 && c.height >= 100,
    );
    if (canvases.length === 0) {
      return { found: false, width: 0, height: 0, variance: 0, nonBlack: 0, stddev: 0 };
    }
    // Pick the largest canvas (primary viewport)
    canvases.sort((a, b) => b.width * b.height - a.width * a.height);
    const cv = canvases[0];
    try {
      const tmp = document.createElement('canvas');
      tmp.width = 64;
      tmp.height = 64;
      const tctx = tmp.getContext('2d');
      tctx.drawImage(cv, 0, 0, 64, 64);
      const data = tctx.getImageData(0, 0, 64, 64).data;
      let sum = 0;
      let sumSq = 0;
      let nonBlackCount = 0;
      const n = data.length / 4;
      for (let i = 0; i < data.length; i += 4) {
        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        if (lum > 18) nonBlackCount += 1;
        sum += lum;
        sumSq += lum * lum;
      }
      const mean = sum / n;
      const variance = Math.max(0, sumSq / n - mean * mean);
      return {
        found: true,
        width: cv.width,
        height: cv.height,
        variance: Number(variance.toFixed(2)),
        stddev: Number(Math.sqrt(variance).toFixed(2)),
        nonBlack: Number((nonBlackCount / n).toFixed(3)),
      };
    } catch {
      return { found: true, width: cv.width, height: cv.height, variance: -1, nonBlack: -1, stddev: -1 };
    }
  });
}

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--host', '127.0.0.1', '--strictPort'], {
  stdio: 'ignore',
  detached: false,
});

const consoleErrors = [];
const pageErrors = [];
const brokenAssets = [];
const scenesChecked = [];
const blankScenes = [];
const errorScenes = [];
let homeStats = { found: false, width: 0, height: 0, variance: 0, nonBlack: 0, stddev: 0 };

try {
  const ready = await waitForServer(URL);
  if (!ready) throw new Error(`Preview server did not start on ${URL}`);

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text().slice(0, 220));
  });
  page.on('pageerror', (err) => {
    pageErrors.push(String(err).slice(0, 220));
  });
  page.on('response', (res) => {
    if (res.status() >= 400 && !res.url().includes('favicon')) {
      brokenAssets.push(`${res.status()} ${res.url()}`);
    }
  });

  await page.goto(URL, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(2200);

  homeStats = await sampleCanvas(page);
  await page.screenshot({ path: path.join(OUT_DIR, 'smoke_home.png'), fullPage: false });

  // Discover scene buttons in the sidebar (e.g. "29 EW Signal Blackout", "148 Urban Breach...")
  const sceneCandidates = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const out = [];
    for (let i = 0; i < btns.length; i++) {
      const txt = (btns[i].innerText || '').replace(/\s+/g, ' ').trim();
      if (/^\d{1,3}\s+[A-Za-z]/.test(txt) && txt.length >= 5 && txt.length <= 72) {
        out.push({ idx: i, label: txt });
      }
    }
    return out;
  });

  // Prioritize risky / user-flagged keywords first, then evenly sample the rest
  const priorityRe = /(breach|3d|ew |signal|blackout|urban|cyber|specops|ww2|cold ?war|orbital|subsea|euv|keyframe|mixed)/i;
  const priority = sceneCandidates.filter((s) => priorityRe.test(s.label));
  const others = sceneCandidates.filter((s) => !priorityRe.test(s.label));
  const selected = [...priority];
  if (selected.length < MAX_SCENES && others.length > 0) {
    const step = Math.max(1, Math.floor(others.length / (MAX_SCENES - selected.length)));
    for (let i = 0; i < others.length && selected.length < MAX_SCENES; i += step) {
      selected.push(others[i]);
    }
  }

  let capturedFailShot = false;
  for (const sc of selected.slice(0, MAX_SCENES)) {
    const errBefore = pageErrors.length;
    const consBefore = consoleErrors.length;
    try {
      await page.evaluate((buttonIndex) => {
        const btns = Array.from(document.querySelectorAll('button'));
        const el = btns[buttonIndex];
        if (el) {
          el.scrollIntoView({ block: 'center' });
          el.click();
        }
      }, sc.idx);
      await page.waitForTimeout(450);
      const stats = await sampleCanvas(page);
      const newPageErrs = pageErrors.length - errBefore;
      const newConsErrs = consoleErrors.length - consBefore;
      const isBlank = stats.found && stats.variance >= 0 && (stats.variance < 8 || stats.nonBlack < 0.05);
      const entry = {
        label: sc.label,
        variance: stats.variance,
        nonBlack: stats.nonBlack,
        pageErrors: newPageErrs,
        consoleErrors: newConsErrs,
        blank: isBlank,
      };
      scenesChecked.push(entry);
      if (isBlank) blankScenes.push(sc.label);
      if (newPageErrs > 0) errorScenes.push(`${sc.label} (${pageErrors[errBefore]})`);
      if ((isBlank || newPageErrs > 0) && !capturedFailShot) {
        capturedFailShot = true;
        await page.screenshot({ path: path.join(OUT_DIR, 'smoke_fail_scene.png'), fullPage: false });
      }
    } catch (e) {
      errorScenes.push(`${sc.label} (click failed: ${String(e).slice(0, 80)})`);
    }
  }

  await browser.close();
} finally {
  server.kill('SIGTERM');
}

// Compute confidence score (0..100)
let score = 100;
const criticalFlaws = [];

if (pageErrors.length > 0) {
  score -= 40;
  criticalFlaws.push(`Uncaught JS errors (${pageErrors.length}): ${pageErrors[0]}`);
}
if (brokenAssets.length > 0) {
  score -= Math.min(40, brokenAssets.length * 10);
  criticalFlaws.push(`Broken/404 assets (${brokenAssets.length}): ${brokenAssets.slice(0, 3).join(', ')}`);
}
if (consoleErrors.length > 0) {
  score -= Math.min(20, consoleErrors.length * 5);
}
if (homeStats.found && homeStats.variance >= 0 && homeStats.variance < 5) {
  score -= 35;
  criticalFlaws.push('Primary home canvas rendered completely blank/flat.');
}
if (blankScenes.length > 0) {
  score -= Math.min(45, blankScenes.length * 15);
  criticalFlaws.push(`Blank/flat scenes (${blankScenes.length}): ${blankScenes.slice(0, 6).join(' | ')}`);
}
if (errorScenes.length > 0) {
  criticalFlaws.push(`Scene runtime errors (${errorScenes.length}): ${errorScenes.slice(0, 4).join(' | ')}`);
}

score = Math.max(0, score);
const escalate = score < 75 || criticalFlaws.length > 0;

const report = {
  timestamp: new Date().toISOString(),
  url: URL,
  confidence_score: score,
  auto_pass_threshold: 75,
  escalate,
  critical_flaws: criticalFlaws,
  scenes_total_checked: scenesChecked.length,
  blank_scenes: blankScenes,
  error_scenes: errorScenes,
  console_errors: consoleErrors.slice(0, 10),
  page_errors: pageErrors.slice(0, 10),
  broken_assets: brokenAssets.slice(0, 10),
  canvas: homeStats,
  scenes_checked: scenesChecked,
};

fs.writeFileSync(path.join(OUT_DIR, 'qa_report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({
  confidence_score: score,
  escalate,
  scenes_total_checked: scenesChecked.length,
  blank_scenes: blankScenes,
  error_scenes: errorScenes,
  critical_flaws: criticalFlaws,
  canvas: homeStats,
}, null, 2));

if (escalate) {
  console.error(`\n[SMOKE] ESCALATE — score=${score} (<75 or critical flaw detected).`);
  process.exit(1);
}

console.log(`\n[SMOKE] AUTO-PASS — score=${score} (>=75), ${scenesChecked.length} scenes checked, zero critical flaws.`);
process.exit(0);

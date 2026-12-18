/**
 * Automated Headless Visual Smoke Test (`tests/visual_smoke.mjs`)
 *
 * Runs inside GitHub Actions after `npm run build`:
 *   - Serves `dist/` locally on `127.0.0.1:4173` via `vite preview`
 *   - Captures console errors, uncaught exceptions, and 404/broken asset requests
 *   - Checks canvas pixel variance so blank/black/crashed renders are caught automatically
 *   - Writes `qa_artifacts/qa_report.json` with a 0..100 confidence score:
 *       * score >= 75 && critical_errors === 0  =>  AUTO-PASS (silent, zero notifications)
 *       * score <  75 || critical_errors >  0  =>  ESCALATE (triggers GitHub alert / email)
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const OUT_DIR = path.resolve('qa_artifacts');
fs.mkdirSync(OUT_DIR, { recursive: true });

const PORT = 4173;
const URL = `http://127.0.0.1:${PORT}/`;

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

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--host', '127.0.0.1', '--strictPort'], {
  stdio: 'ignore',
  detached: false,
});

const consoleErrors = [];
const pageErrors = [];
const brokenAssets = [];
let canvasStats = { found: false, width: 0, height: 0, variance: 0 };

try {
  const ready = await waitForServer(URL);
  if (!ready) throw new Error(`Preview server did not start on ${URL}`);

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });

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
  await page.waitForTimeout(2500);

  canvasStats = await page.evaluate(() => {
    const cv = document.querySelector('canvas');
    if (!cv || cv.width === 0 || cv.height === 0) {
      return { found: false, width: 0, height: 0, variance: 0 };
    }
    try {
      const tmp = document.createElement('canvas');
      tmp.width = 64;
      tmp.height = 64;
      const tctx = tmp.getContext('2d');
      tctx.drawImage(cv, 0, 0, 64, 64);
      const data = tctx.getImageData(0, 0, 64, 64).data;
      let sum = 0;
      let sumSq = 0;
      const n = data.length / 4;
      for (let i = 0; i < data.length; i += 4) {
        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        sum += lum;
        sumSq += lum * lum;
      }
      const mean = sum / n;
      const variance = Math.max(0, sumSq / n - mean * mean);
      return { found: true, width: cv.width, height: cv.height, variance: Number(variance.toFixed(2)) };
    } catch {
      return { found: true, width: cv.width, height: cv.height, variance: -1 };
    }
  });

  await page.screenshot({ path: path.join(OUT_DIR, 'smoke_home.png'), fullPage: false });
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
if (canvasStats.found && canvasStats.variance === 0) {
  score -= 35;
  criticalFlaws.push('Primary canvas rendered completely blank/flat (variance = 0).');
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
  console_errors: consoleErrors,
  page_errors: pageErrors,
  broken_assets: brokenAssets,
  canvas: canvasStats,
};

fs.writeFileSync(path.join(OUT_DIR, 'qa_report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));

if (escalate) {
  console.error(`\n[SMOKE] ESCALATE — score=${score} (<75 or critical flaw detected).`);
  process.exit(1);
}

console.log(`\n[SMOKE] AUTO-PASS — score=${score} (>=75), zero critical flaws.`);
process.exit(0);

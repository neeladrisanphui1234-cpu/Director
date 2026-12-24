/**
 * Headless Playwright -> FFmpeg renderer for Thanda Cha 2D Reels (ai-studio).
 * Streams 1080x1920 frames straight into ffmpeg (~200 MB RAM even for long episodes)
 * and muxes the matching pure-Bengali voiceover MP3 normalized to -14 LUFS.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const DRAFTS_DIR = path.resolve('2d-drafts');
const OUT_DIR = path.resolve('fb_render_out');
const WIDTH = 1080;
const HEIGHT = 1920;
const FPS = Math.max(12, Math.min(60, Number(process.env.RENDER_FPS) || 24));
const MAX_DURATION_SEC = Math.max(12, Math.min(60, Number(process.env.MAX_DURATION_SEC) || 60));
const PREVIEW_URL = process.env.PREVIEW_URL || 'http://127.0.0.1:4173';
const TARGET_DRAFT = (process.env.DRAFT_JSON || '').trim();

fs.mkdirSync(OUT_DIR, { recursive: true });

function isValidDraftObject(obj) {
  if (!obj || typeof obj !== 'object') return false;
  const hasShots = Array.isArray(obj.story?.shots) && obj.story.shots.length > 0;
  const hasBeats = Array.isArray(obj.beats) && obj.beats.length > 0;
  return hasShots || hasBeats;
}

function readDraftSafe(filePath) {
  const txt = fs.readFileSync(filePath, 'utf8').trim();
  if (!txt) throw new Error('empty file');
  const parsed = JSON.parse(txt);
  if (!isValidDraftObject(parsed)) throw new Error('missing story.shots or beats');
  return parsed;
}

function pickDraftJson() {
  if (TARGET_DRAFT) {
    const p = path.resolve(TARGET_DRAFT);
    if (!fs.existsSync(p)) throw new Error(`Draft not found: ${p}`);
    try {
      readDraftSafe(p);
    } catch (err) {
      throw new Error(`Invalid TARGET_DRAFT (${path.basename(p)}): ${err.message}`);
    }
    return p;
  }
  if (!fs.existsSync(DRAFTS_DIR)) {
    throw new Error(`Draft directory not found: ${DRAFTS_DIR}`);
  }
  const files = fs
    .readdirSync(DRAFTS_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      const fullPath = path.join(DRAFTS_DIR, f);
      return { f, fullPath, mtimeMs: fs.statSync(fullPath).mtimeMs };
    })
    .sort((a, b) => (b.mtimeMs !== a.mtimeMs ? b.mtimeMs - a.mtimeMs : b.f.localeCompare(a.f)));

  for (const item of files) {
    try {
      readDraftSafe(item.fullPath);
      return item.fullPath;
    } catch (err) {
      console.warn(`WARN skipping invalid draft ${item.f}: ${err.message}`);
    }
  }
  throw new Error(`No valid draft JSON found in ${DRAFTS_DIR}`);
}

function getAudioDurationSec(mp3Path) {
  return new Promise((resolve) => {
    const proc = spawn('ffprobe', [
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      mp3Path,
    ]);
    let out = '';
    let settled = false;
    const done = (val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(val);
    };
    const timer = setTimeout(() => {
      try { proc.kill('SIGKILL'); } catch {}
      done(null);
    }, 15000);
    proc.stdout.on('data', (d) => (out += d.toString()));
    proc.on('close', () => {
      const val = parseFloat(out.trim());
      done(Number.isFinite(val) && val > 1 && val <= 180 ? val : null);
    });
    proc.on('error', () => done(null));
  });
}

async function renderOne(page, draftPath) {
  const raw = readDraftSafe(draftPath);
  const stem = path.basename(draftPath, '.json');
  console.log(`Selected draft: ${path.basename(draftPath)}`);
  const mp3Candidate =
    raw._meta?.voAudioFile && fs.existsSync(raw._meta.voAudioFile)
      ? raw._meta.voAudioFile
      : path.join(path.dirname(draftPath), `${stem}_bn.mp3`);
  const hasVo = fs.existsSync(mp3Candidate) && fs.statSync(mp3Candidate).size > 1024;

  const rawDur = Number(raw.durationSec);
  let durationSec = Number.isFinite(rawDur) && rawDur > 0 ? rawDur : 30;
  if (hasVo) {
    const voDur = await getAudioDurationSec(mp3Candidate);
    if (voDur) durationSec = Math.max(durationSec, Math.ceil(voDur + 0.5));
  }
  durationSec = Math.max(12, Math.min(MAX_DURATION_SEC, durationSec));
  const totalFrames = Math.min(MAX_DURATION_SEC * FPS, Math.round(durationSec * FPS));
  const outMp4 = path.join(OUT_DIR, `thanda_cha_${stem}.mp4`);

  const ffArgs = [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'mjpeg',
    '-framerate', String(FPS),
    '-i', 'pipe:0',
  ];
  if (hasVo) {
    const droneFilter =
      '[1:a]aformat=sample_rates=48000:channel_layouts=stereo,' +
      'silenceremove=start_periods=1:start_threshold=-40dB,asplit=2[vo_main][vo_sc];' +
      '[2:a][3:a]amix=inputs=2:duration=shortest:normalize=0,' +
      'lowpass=f=420,volume=0.025,aformat=sample_rates=48000:channel_layouts=stereo[amb];' +
      '[amb][vo_sc]sidechaincompress=threshold=0.03:ratio=4:attack=30:release=250[amb_ducked];' +
      '[vo_main][amb_ducked]amix=inputs=2:duration=longest:normalize=0,' +
      'loudnorm=I=-14:TP=-1.0:LRA=11,apad[aout]';
    ffArgs.push(
      '-i', mp3Candidate,
      '-f', 'lavfi', '-t', String(durationSec), '-i', 'sine=frequency=110:sample_rate=48000',
      '-f', 'lavfi', '-t', String(durationSec), '-i', 'sine=frequency=165:sample_rate=48000',
      '-filter_complex', droneFilter,
      '-map', '0:v',
      '-map', '[aout]',
      '-c:a', 'aac',
      '-b:a', '160k',
      '-ar', '48000',
      '-ac', '2',
      '-shortest',
    );
  } else {
    ffArgs.push('-map', '0:v');
  }
  ffArgs.push(
    '-c:v', 'libx264',
    '-preset', 'veryfast',
    '-b:v', '8M',
    '-maxrate', '10M',
    '-bufsize', '16M',
    '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart',
    outMp4,
  );

  console.log(`Rendering ${stem}: ${totalFrames} frames @ ${FPS}fps (${durationSec}s, VO=${hasVo})`);
  const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
  ff.stdin.on('error', () => {});
  let ffErr = '';
  ff.stderr.on('data', (d) => (ffErr += d.toString()));

  const useActiveHook = await page.evaluate((reel) => {
    const eng = window.__FB_REEL_ENGINE__;
    if (eng?.setActiveReel && eng?.renderActiveFrame) {
      eng.setActiveReel(reel);
      return true;
    }
    return false;
  }, raw);

  for (let i = 0; i < totalFrames; i++) {
    if (ff.exitCode !== null) {
      throw new Error(`ffmpeg exited early (${ff.exitCode}): ${ffErr.slice(-800)}`);
    }
    const t = i / FPS;
    const base64 = useActiveHook
      ? await page.evaluate(
          ({ timeSec, w, h }) => window.__FB_REEL_ENGINE__.renderActiveFrame(timeSec, w, h),
          { timeSec: t, w: WIDTH, h: HEIGHT },
        )
      : await page.evaluate(
          ({ reel, timeSec, w, h }) => {
            if (!window.__FB_REEL_ENGINE__?.renderFrameAt) {
              throw new Error('Missing window.__FB_REEL_ENGINE__.renderFrameAt hook');
            }
            return window.__FB_REEL_ENGINE__.renderFrameAt(reel, timeSec, w, h);
          },
          { reel: raw, timeSec: t, w: WIDTH, h: HEIGHT },
        );
    const buf = Buffer.from(base64.replace(/^data:image\/\w+;base64,/, ''), 'base64');
    if (!ff.stdin.write(buf)) {
      await new Promise((resolve) => {
        const onFinish = () => {
          ff.stdin.off('drain', onFinish);
          ff.off('close', onFinish);
          ff.off('error', onFinish);
          resolve();
        };
        ff.stdin.once('drain', onFinish);
        ff.once('close', onFinish);
        ff.once('error', onFinish);
      });
    }
    if (i % (FPS * 5) === 0 || i === totalFrames - 1) {
      console.log(`  frame ${i + 1}/${totalFrames} (${((i + 1) / totalFrames * 100).toFixed(0)}%)`);
    }
  }
  ff.stdin.end();

  const code = await new Promise((r) => ff.on('close', r));
  if (code !== 0) {
    throw new Error(`ffmpeg failed (${code}): ${ffErr.slice(-800)}`);
  }
  console.log(`OK wrote ${outMp4}`);
}

async function main() {
  const draftPath = pickDraftJson();
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
  await page.goto(PREVIEW_URL, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForFunction(
    () => Boolean(window.__FB_REEL_ENGINE__?.renderActiveFrame || window.__FB_REEL_ENGINE__?.renderFrameAt),
    { timeout: 30000 },
  );
  await renderOne(page, draftPath);
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

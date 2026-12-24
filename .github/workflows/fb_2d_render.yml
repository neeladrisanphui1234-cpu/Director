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
const FPS = Number(process.env.RENDER_FPS || 30);
const PREVIEW_URL = process.env.PREVIEW_URL || 'http://127.0.0.1:4173';
const TARGET_DRAFT = (process.env.DRAFT_JSON || '').trim();

fs.mkdirSync(OUT_DIR, { recursive: true });

function pickDraftJson() {
  if (TARGET_DRAFT) {
    const p = path.resolve(TARGET_DRAFT);
    if (!fs.existsSync(p)) throw new Error(`Draft not found: ${p}`);
    return p;
  }
  const files = fs
    .readdirSync(DRAFTS_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort();
  if (!files.length) throw new Error(`No draft JSON found in ${DRAFTS_DIR}`);
  return path.join(DRAFTS_DIR, files[files.length - 1]);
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
    proc.stdout.on('data', (d) => (out += d.toString()));
    proc.on('close', () => {
      const val = parseFloat(out.trim());
      resolve(Number.isFinite(val) && val > 1 ? val : null);
    });
    proc.on('error', () => resolve(null));
  });
}

async function renderOne(page, draftPath) {
  const raw = JSON.parse(fs.readFileSync(draftPath, 'utf8'));
  const stem = path.basename(draftPath, '.json');
  const mp3Candidate =
    raw._meta?.voAudioFile && fs.existsSync(raw._meta.voAudioFile)
      ? raw._meta.voAudioFile
      : path.join(path.dirname(draftPath), `${stem}_bn.mp3`);
  const hasVo = fs.existsSync(mp3Candidate);

  let durationSec = Number(raw.durationSec || 30);
  if (hasVo) {
    const voDur = await getAudioDurationSec(mp3Candidate);
    if (voDur) durationSec = Math.max(durationSec, Math.ceil(voDur + 0.5));
  }
  const totalFrames = Math.round(durationSec * FPS);
  const outMp4 = path.join(OUT_DIR, `thanda_cha_${stem}.mp4`);

  const ffArgs = [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'mjpeg',
    '-framerate', String(FPS),
    '-i', 'pipe:0',
  ];
  if (hasVo) {
    ffArgs.push(
      '-i', mp3Candidate,
      '-af', 'loudnorm=I=-14:TP=-1.0:LRA=11',
      '-c:a', 'aac',
      '-b:a', '160k',
      '-ar', '48000',
      '-ac', '2',
      '-shortest',
    );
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
  let ffErr = '';
  ff.stderr.on('data', (d) => (ffErr += d.toString()));

  for (let i = 0; i < totalFrames; i++) {
    const t = i / FPS;
    const base64 = await page.evaluate(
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
      await new Promise((r) => ff.stdin.once('drain', r));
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
  await page.waitForFunction(() => Boolean(window.__FB_REEL_ENGINE__?.renderFrameAt), {
    timeout: 30000,
  });
  await renderOne(page, draftPath);
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

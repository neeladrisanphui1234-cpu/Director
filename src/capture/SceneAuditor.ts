import { SCENE_CATALOG, type SceneId } from '../sim/sceneCatalog';
import {
  DEFAULT_VOX_STYLE,
  clearPooledExportCanvases,
  renderProductionScene,
  resetCanvasContext,
  type ProductionThemes,
  type VoxStyleConfig,
} from './ProductionRenderer';
import type { HistoricalEra, RenderMode } from '../sim/types';

export const AUDIT_CANVAS_W = 180;
export const AUDIT_CANVAS_H = 320;
export const AUDIT_TIMESTAMPS_SEC: readonly [number, number] = [0.5, 2.0];
export const AUDIT_VARIANCE_THRESHOLD = 5;

export interface SceneAuditEntry {
  sceneId: SceneId;
  group: string;
  archetype: string;
  label: string;
  passed: boolean;
  reason?: 'error' | 'blank_t05' | 'blank_t20' | 'blank_both';
  error?: string;
  varianceAt05: number | null;
  varianceAt20: number | null;
}

export interface SceneAuditReport {
  generatedAt: string;
  renderMode: RenderMode;
  era: HistoricalEra;
  resolution: { width: number; height: number };
  timestampsSec: readonly [number, number];
  varianceThreshold: number;
  aborted: boolean;
  total: number;
  passed: number;
  failed: number;
  failures: SceneAuditEntry[];
  results: SceneAuditEntry[];
}

export interface RunSceneAuditOptions {
  themes: ProductionThemes;
  voxStyle?: VoxStyleConfig;
  renderMode?: RenderMode;
  era?: HistoricalEra;
  signal?: AbortSignal;
  onProgress?: (done: number, total: number, currentId: SceneId) => void;
}

function computeLuminanceVariance(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): number {
  const { data } = ctx.getImageData(0, 0, w, h);
  const pixelCount = w * h;
  if (pixelCount <= 0) return 0;

  let sum = 0;
  let sumSq = 0;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3] / 255;
    const y = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) * a;
    sum += y;
    sumSq += y * y;
  }
  const mean = sum / pixelCount;
  const variance = Math.max(0, sumSq / pixelCount - mean * mean);
  return Number(variance.toFixed(2));
}

function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

/**
 * Renders every scene in `SCENE_CATALOG` onto an isolated offscreen 180×320 canvas
 * at t = 0.5s and t = 2.0s (with faction badges hidden so overlays never mask blanks),
 * flagging any scene that throws or has luminance pixel variance < 5.
 */
export async function runAllScenesAudit(
  opts: RunSceneAuditOptions,
): Promise<SceneAuditReport> {
  const {
    themes,
    voxStyle = DEFAULT_VOX_STYLE,
    renderMode = '2D',
    era = 'MODERN',
    signal,
    onProgress,
  } = opts;

  if (typeof document === 'undefined') {
    throw new Error('Scene audit requires a browser DOM canvas.');
  }

  const canvas = document.createElement('canvas');
  canvas.width = AUDIT_CANVAS_W;
  canvas.height = AUDIT_CANVAS_H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Unable to acquire 2D canvas context for scene audit.');
  }

  const auditVoxStyle: VoxStyleConfig = {
    ...voxStyle,
    badgeStyle: 'off',
    aspectRatio: '9:16',
    renderMode,
    era,
  };

  const results: SceneAuditEntry[] = [];
  const failures: SceneAuditEntry[] = [];
  const total = SCENE_CATALOG.length;
  let aborted = false;

  for (let i = 0; i < total; i++) {
    if (signal?.aborted) {
      aborted = true;
      break;
    }

    const def = SCENE_CATALOG[i];
    onProgress?.(i, total, def.id);

    let varianceAt05: number | null = null;
    let varianceAt20: number | null = null;
    let errorMsg: string | undefined;

    try {
      resetCanvasContext(ctx, AUDIT_CANVAS_W, AUDIT_CANVAS_H, true);
      renderProductionScene(ctx, def.id, AUDIT_TIMESTAMPS_SEC[0], themes, {
        isBeatOne: false,
        burnInCaptions: false,
        voxStyle: auditVoxStyle,
        aspectRatio: '9:16',
        renderMode,
        era,
        durationOverride: Math.max(2.5, def.durationSec),
      });
      varianceAt05 = computeLuminanceVariance(ctx, AUDIT_CANVAS_W, AUDIT_CANVAS_H);

      resetCanvasContext(ctx, AUDIT_CANVAS_W, AUDIT_CANVAS_H, true);
      renderProductionScene(ctx, def.id, AUDIT_TIMESTAMPS_SEC[1], themes, {
        isBeatOne: false,
        burnInCaptions: false,
        voxStyle: auditVoxStyle,
        aspectRatio: '9:16',
        renderMode,
        era,
        durationOverride: Math.max(2.5, def.durationSec),
      });
      varianceAt20 = computeLuminanceVariance(ctx, AUDIT_CANVAS_W, AUDIT_CANVAS_H);
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : String(err);
    } finally {
      resetCanvasContext(ctx, AUDIT_CANVAS_W, AUDIT_CANVAS_H, true);
    }

    const blank05 = varianceAt05 !== null && varianceAt05 < AUDIT_VARIANCE_THRESHOLD;
    const blank20 = varianceAt20 !== null && varianceAt20 < AUDIT_VARIANCE_THRESHOLD;
    let reason: SceneAuditEntry['reason'];
    if (errorMsg) {
      reason = 'error';
    } else if (blank05 && blank20) {
      reason = 'blank_both';
    } else if (blank05) {
      reason = 'blank_t05';
    } else if (blank20) {
      reason = 'blank_t20';
    }

    const entry: SceneAuditEntry = {
      sceneId: def.id,
      group: def.group,
      archetype: def.archetype,
      label: def.label,
      passed: !reason,
      ...(reason ? { reason } : {}),
      ...(errorMsg ? { error: errorMsg } : {}),
      varianceAt05,
      varianceAt20,
    };

    results.push(entry);
    if (!entry.passed) {
      failures.push(entry);
    }

    onProgress?.(i + 1, total, def.id);
    if ((i + 1) % 2 === 0 || i + 1 === total) {
      await yieldToBrowser();
    }
  }

  clearPooledExportCanvases();

  return {
    generatedAt: new Date().toISOString(),
    renderMode,
    era,
    resolution: { width: AUDIT_CANVAS_W, height: AUDIT_CANVAS_H },
    timestampsSec: AUDIT_TIMESTAMPS_SEC,
    varianceThreshold: AUDIT_VARIANCE_THRESHOLD,
    aborted,
    total: results.length,
    passed: results.length - failures.length,
    failed: failures.length,
    failures,
    results,
  };
}

export async function copySceneAuditReport(report: SceneAuditReport): Promise<boolean> {
  const payload = JSON.stringify(report, null, 2);
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(payload);
      return true;
    }
  } catch {
    // Fall back to execCommand textarea copy inside sandboxed iframes
  }
  if (typeof document === 'undefined') return false;
  const textarea = document.createElement('textarea');
  textarea.value = payload;
  textarea.setAttribute('readonly', 'true');
  textarea.className = 'fixed -left-[9999px] top-0 opacity-0';
  document.body.appendChild(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(textarea);
  return ok;
}

export function downloadSceneAuditReport(report: SceneAuditReport): void {
  if (typeof document === 'undefined') return;
  const stamp = report.generatedAt.replace(/[:.]/g, '-');
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `director-scene-audit-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

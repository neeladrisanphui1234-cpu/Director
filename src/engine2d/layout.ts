import type { CaptionSafeZone, ResolvedLayout, ViewportSpec } from './types';

/** Canonical reference width used for top-right HUD clamping (x <= 1040). */
export const CANONICAL_WIDTH = 1080;
export const CANONICAL_HEIGHT = 1920;
export const CANONICAL_HUD_MAX_X = 1040;

/** Strict normalized Y thresholds mandated by layout spec. */
export const VISUAL_STAGE_MAX_Y_NORM = 0.60;
export const CAPTION_MIN_Y_NORM = 0.64;

/**
 * Resolves parametric safe zones for any viewport dimensions while strictly preserving:
 * - Visuals inside y <= 0.60 * height
 * - Top-right-only TIME // LOCATION HUD with right edge <= 1040 (scaled proportionally if width != 1080)
 * - Clean caption band starting at or below y = 0.64 * height
 */
export function resolveSafeLayout(
  viewport: ViewportSpec,
  caption?: CaptionSafeZone,
): ResolvedLayout {
  const width = Math.max(160, Math.round(viewport.width));
  const height = Math.max(240, Math.round(viewport.height));
  const aspectRatio = viewport.aspectRatio ?? width / height;
  const unitScale = Math.min(width / CANONICAL_WIDTH, height / CANONICAL_HEIGHT);

  const visualMaxY = Math.floor(height * VISUAL_STAGE_MAX_Y_NORM);
  // Grounded baseline sits comfortably inside the visual stage (y <= 0.60)
  // leaving room beneath for grounded contact shadows & foreground ridge silhouettes.
  const groundBaselineY = Math.round(visualMaxY * 0.82);

  // Enforce x <= 1040 on canonical 1080px width (40px right gutter), scaled cleanly for arbitrary viewports.
  const hudMaxX =
    width === CANONICAL_WIDTH
      ? CANONICAL_HUD_MAX_X
      : Math.floor(width * (CANONICAL_HUD_MAX_X / CANONICAL_WIDTH));
  const hudMinX = Math.max(Math.round(width * 0.36), hudMaxX - Math.round(width * 0.58));
  const hudTopY = Math.max(12, Math.round(height * 0.022));
  const hudMaxY = Math.min(visualMaxY - 12, Math.round(height * 0.145));

  const requestedStartNorm = caption?.yStartNorm ?? 0.665;
  const requestedEndNorm = caption?.yEndNorm ?? 0.90;
  const safeStartNorm = Math.max(CAPTION_MIN_Y_NORM, Math.min(0.86, requestedStartNorm));
  const safeEndNorm = Math.max(safeStartNorm + 0.10, Math.min(0.96, requestedEndNorm));

  const captionYStart = Math.max(Math.ceil(height * CAPTION_MIN_Y_NORM), Math.round(height * safeStartNorm));
  const captionYEnd = Math.round(height * safeEndNorm);
  const sideMargin = Math.round(width * 0.065);

  return {
    viewport: {
      width,
      height,
      aspectRatio,
    },
    visualStage: {
      x: 0,
      y: 0,
      width,
      height: visualMaxY,
      maxY: visualMaxY,
      groundBaselineY,
    },
    hudBox: {
      minX: hudMinX,
      maxX: hudMaxX,
      topY: hudTopY,
      maxY: hudMaxY,
      width: Math.max(120, hudMaxX - hudMinX),
    },
    captionZone: {
      x: sideMargin,
      yStart: captionYStart,
      yEnd: captionYEnd,
      width: Math.max(120, width - sideMargin * 2),
      height: Math.max(48, captionYEnd - captionYStart),
    },
    unitScale: Math.max(0.25, unitScale),
  };
}

/**
 * Maps normalized stage coordinates (0..1) into pixel space strictly inside visualStage (y <= 0.60 * height).
 */
export function stageToPx(
  normX: number,
  normY: number,
  layout: ResolvedLayout,
): { x: number; y: number } {
  const clampedX = Math.max(-0.25, Math.min(1.25, normX));
  const clampedY = Math.max(-0.15, Math.min(1.0, normY));
  return {
    x: clampedX * layout.visualStage.width,
    y: Math.min(layout.visualStage.maxY, clampedY * layout.visualStage.height),
  };
}

/**
 * Clamps any pixel Y coordinate to never exceed visualStage.maxY (y <= 0.60 * height).
 */
export function clampVisualY(yPx: number, layout: ResolvedLayout, padBottomPx = 0): number {
  return Math.min(layout.visualStage.maxY - padBottomPx, Math.max(0, yPx));
}

import { stageToPx } from './layout';
import { drawDirectionalRim, drawGroundedContactShadow } from './lighting';
import type { LayerSpec, ResolvedLayout, SceneSpec } from './types';

export type ExternalLayerSpec = Extract<LayerSpec, { kind: 'external' }>;

export interface ExternalLayerContext {
  scene: SceneSpec;
  layer: ExternalLayerSpec;
  tSec: number;
  layout: ResolvedLayout;
  utils: {
    stageToPx: typeof stageToPx;
    drawDirectionalRim: typeof drawDirectionalRim;
    drawGroundedContactShadow: typeof drawGroundedContactShadow;
  };
}

export type ExternalLayerDrawFn = (
  ctx: CanvasRenderingContext2D,
  context: ExternalLayerContext,
) => void;

const externalLayerRegistry = new Map<string, ExternalLayerDrawFn>();

/**
 * Registers a plug-in layer renderer under `name`.
 * Returns an unregister cleanup function so host apps can manage lifecycles cleanly.
 */
export function registerExternalLayer(
  name: string,
  drawFn: ExternalLayerDrawFn,
): () => void {
  const key = name.trim();
  if (!key) {
    throw new Error('registerExternalLayer: layer name must be non-empty');
  }
  externalLayerRegistry.set(key, drawFn);
  return () => {
    if (externalLayerRegistry.get(key) === drawFn) {
      externalLayerRegistry.delete(key);
    }
  };
}

export function unregisterExternalLayer(name: string): boolean {
  return externalLayerRegistry.delete(name.trim());
}

export function getExternalLayer(name: string): ExternalLayerDrawFn | undefined {
  return externalLayerRegistry.get(name.trim());
}

export function listExternalLayers(): string[] {
  return Array.from(externalLayerRegistry.keys());
}

export function clearExternalLayers(): void {
  externalLayerRegistry.clear();
}

/**
 * Invokes a registered external layer inside an isolated save/restore block
 * strictly clipped to the resolved visualStage (y <= 0.60 * height).
 */
export function invokeExternalLayer(
  ctx: CanvasRenderingContext2D,
  scene: SceneSpec,
  layer: ExternalLayerSpec,
  tSec: number,
  layout: ResolvedLayout,
): boolean {
  const fn = externalLayerRegistry.get(layer.pluginName.trim());
  if (!fn) return false;

  ctx.save();
  try {
    ctx.beginPath();
    ctx.rect(
      layout.visualStage.x,
      layout.visualStage.y,
      layout.visualStage.width,
      layout.visualStage.height,
    );
    ctx.clip();
    if (typeof layer.opacity === 'number') {
      ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
    }
    fn(ctx, {
      scene,
      layer,
      tSec,
      layout,
      utils: {
        stageToPx,
        drawDirectionalRim,
        drawGroundedContactShadow,
      },
    });
  } finally {
    ctx.restore();
  }
  return true;
}

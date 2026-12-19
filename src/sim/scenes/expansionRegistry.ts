// Unified Registry for 150 + 200 Native AI Studio PASS3 Expansion Scenes + 12 Three.js 360° Views (560 Total w/ v13)
import { EXPANSION_150_MANIFEST, EXPANSION_150_SCENE_IDS, createExpansion150Drawers } from './expansion150';
import { EXPANSION_200_MANIFEST, EXPANSION_200_SCENE_IDS, createExpansion200Drawers } from './expansion200Cinematic';
import { ORBIT360_VIEWS, ORBIT360_VIEW_IDS } from './orbit360Views';

export const ALL_VECTOR_EXPANSION_IDS: readonly string[] = [
  ...EXPANSION_150_SCENE_IDS,
  ...EXPANSION_200_SCENE_IDS,
];

export const ALL_EXTENSION_SCENE_IDS: readonly string[] = [
  ...ALL_VECTOR_EXPANSION_IDS,
  ...ORBIT360_VIEW_IDS,
];

const EXP150_SET = new Set<string>(EXPANSION_150_SCENE_IDS);
const EXP200_SET = new Set<string>(EXPANSION_200_SCENE_IDS);
const ORB_SET = new Set<string>(ORBIT360_VIEW_IDS);

export function isExpansion200SceneId(id: string): boolean {
  return EXP200_SET.has(id.trim().toUpperCase());
}

export function isExpansion150SceneId(id: string): boolean {
  const norm = id.trim().toUpperCase();
  return EXP150_SET.has(norm) || EXP200_SET.has(norm);
}

/** Backwards-compatible alias for sceneCatalog.ts */
export const isExpansion100SceneId = isExpansion150SceneId;

export function isOrbit360ViewId(id: string): boolean {
  return ORB_SET.has(id.trim().toUpperCase());
}

export function getExpansionMeta(id: string) {
  const norm = id.trim().toUpperCase();
  return (
    EXPANSION_200_MANIFEST.find((m) => m.id === norm) ??
    EXPANSION_150_MANIFEST.find((m) => m.id === norm) ??
    null
  );
}

export function getOrbit360Meta(id: string) {
  const norm = id.trim().toUpperCase();
  return ORBIT360_VIEWS.find((v) => v.id === norm) ?? null;
}

let cachedHelpers: Record<string, any> = {};
let cached150: Record<string, (s: any) => void> | null = null;
let cached200: Record<string, (s: any) => void> | null = null;

export function setExpansionPass3Helpers(h: Record<string, any>) {
  cachedHelpers = h;
  cached150 = null;
  cached200 = null;
}

export function drawExpansion200Scene(id: string, s: any, h?: Record<string, any>): boolean {
  const norm = id.trim().toUpperCase();
  if (!EXP200_SET.has(norm)) return false;
  if (h) setExpansionPass3Helpers(h);
  if (!cached200) cached200 = createExpansion200Drawers(cachedHelpers);
  const fn = cached200[norm];
  if (!fn) return false;
  fn(s);
  return true;
}

export function drawExpansion150Scene(id: string, s: any, h?: Record<string, any>): boolean {
  const norm = id.trim().toUpperCase();
  if (EXP200_SET.has(norm)) return drawExpansion200Scene(norm, s, h);
  if (!EXP150_SET.has(norm)) return false;
  if (h) setExpansionPass3Helpers(h);
  if (!cached150) cached150 = createExpansion150Drawers(cachedHelpers);
  const fn = cached150[norm];
  if (!fn) return false;
  fn(s);
  return true;
}

export const drawExpansion100Scene = drawExpansion150Scene;

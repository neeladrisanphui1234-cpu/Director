export const RIG_ASSET_PATHS = {
  t90Hull: '/assets/rigs/t90/t90_hull.png',
  t90Turret: '/assets/rigs/t90/t90_turret.png',
  t90Barrel: '/assets/rigs/t90/t90_barrel.png',
  samChassis: '/assets/rigs/sam/sam_chassis.png',
  samPod: '/assets/rigs/sam/sam_pod.png',
  samMissile: '/assets/rigs/sam/sam_missile.png',
} as const;

export type RigAssetPath = (typeof RIG_ASSET_PATHS)[keyof typeof RIG_ASSET_PATHS];

export interface T90RigImages {
  hull: HTMLImageElement;
  turret: HTMLImageElement;
  barrel: HTMLImageElement;
}

export interface SamRigImages {
  chassis: HTMLImageElement;
  pod: HTMLImageElement;
  missile: HTMLImageElement;
}

interface CacheEntry {
  img: HTMLImageElement;
  ready: boolean;
  failed: boolean;
  promise: Promise<void>;
}

const rigCache = new Map<string, CacheEntry>();

function isImageReady(img: HTMLImageElement): boolean {
  return img.complete && img.naturalWidth > 0 && img.naturalHeight > 0;
}

function loadEntry(src: string): CacheEntry | null {
  if (typeof Image === 'undefined') return null;

  const existing = rigCache.get(src);
  if (existing) {
    if (!existing.ready && !existing.failed && isImageReady(existing.img)) {
      existing.ready = true;
    }
    return existing;
  }

  const img = new Image();
  img.decoding = 'async';

  let entry!: CacheEntry;
  const promise = new Promise<void>((resolve) => {
    const finish = (ok: boolean) => {
      entry.ready = ok && isImageReady(img);
      entry.failed = !entry.ready;
      resolve();
    };
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(
          () => finish(true),
          () => finish(true),
        );
      } else {
        finish(true);
      }
    };
    img.onerror = () => finish(false);
  });

  entry = {
    img,
    ready: false,
    failed: false,
    promise,
  };
  rigCache.set(src, entry);
  img.src = src;

  if (isImageReady(img)) {
    entry.ready = true;
  }

  return entry;
}

export function getRigImage(src: RigAssetPath): HTMLImageElement | null {
  const entry = loadEntry(src);
  if (!entry || entry.failed || !entry.ready) return null;
  return entry.img;
}

export function getT90RigImages(): T90RigImages | null {
  const hull = getRigImage(RIG_ASSET_PATHS.t90Hull);
  const turret = getRigImage(RIG_ASSET_PATHS.t90Turret);
  const barrel = getRigImage(RIG_ASSET_PATHS.t90Barrel);
  if (!hull || !turret || !barrel) return null;
  return { hull, turret, barrel };
}

export function getSamRigImages(): SamRigImages | null {
  const chassis = getRigImage(RIG_ASSET_PATHS.samChassis);
  const pod = getRigImage(RIG_ASSET_PATHS.samPod);
  const missile = getRigImage(RIG_ASSET_PATHS.samMissile);
  if (!chassis || !pod || !missile) return null;
  return { chassis, pod, missile };
}

export function getSamLauncherImages(): { chassis: HTMLImageElement; pod: HTMLImageElement } | null {
  const chassis = getRigImage(RIG_ASSET_PATHS.samChassis);
  const pod = getRigImage(RIG_ASSET_PATHS.samPod);
  if (!chassis || !pod) return null;
  return { chassis, pod };
}

export function getSamMissileImage(): HTMLImageElement | null {
  return getRigImage(RIG_ASSET_PATHS.samMissile);
}

let preloadAllPromise: Promise<void> | null = null;

export function preloadAllRigs(): Promise<void> {
  if (typeof Image === 'undefined') return Promise.resolve();
  if (preloadAllPromise) return preloadAllPromise;

  const entries = Object.values(RIG_ASSET_PATHS)
    .map((src) => loadEntry(src))
    .filter((e): e is CacheEntry => e !== null);

  preloadAllPromise = Promise.all(entries.map((e) => e.promise)).then(() => undefined);
  return preloadAllPromise;
}

// Kick off background preload immediately in browser contexts.
if (typeof window !== 'undefined') {
  preloadAllRigs();
}

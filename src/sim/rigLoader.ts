export const RIG_ASSET_PATHS = {
  t90Hull: '/assets/rigs/t90/t90_hull.png',
  t90Turret: '/assets/rigs/t90/t90_turret.png',
  t90Barrel: '/assets/rigs/t90/t90_barrel.png',
  abramsHull: '/assets/rigs/abrams/abrams_hull.png',
  abramsTurret: '/assets/rigs/abrams/abrams_turret.png',
  abramsBarrel: '/assets/rigs/abrams/abrams_barrel.png',
  type99aHull: '/assets/rigs/type99a/type99a_hull.png',
  type99aTurret: '/assets/rigs/type99a/type99a_turret.png',
  type99aBarrel: '/assets/rigs/type99a/type99a_barrel.png',
  destroyerHull: '/assets/rigs/destroyer/destroyer_hull.png',
  destroyerBridge: '/assets/rigs/destroyer/destroyer_bridge.png',
  destroyerTurret: '/assets/rigs/destroyer/destroyer_turret.png',
  samChassis: '/assets/rigs/sam/sam_chassis.png',
  samPod: '/assets/rigs/sam/sam_pod.png',
  samMissile: '/assets/rigs/sam/sam_missile.png',
  f35Airframe: '/assets/rigs/f35/f35_airframe.png',
  f35Missile: '/assets/rigs/f35/f35_missile.png',
  su30Airframe: '/assets/rigs/su30/su30_airframe.png',
  su30Missile: '/assets/rigs/su30/su30_missile.png',
  hypersonicWarhead: '/assets/rigs/hypersonic/hypersonic_warhead.png',
  hypersonicBooster: '/assets/rigs/hypersonic/hypersonic_booster.png',
  satelliteBus: '/assets/rigs/satellite/satellite_bus.png',
  satelliteSolar: '/assets/rigs/satellite/satellite_solar.png',
  ifvBarrel: '/assets/rigs/ifv/ifv_barrel.png',
  ifvTurret: '/assets/rigs/ifv/ifv_turret.png',
  ifvHull: '/assets/rigs/ifv/ifv_hull.png',
  mlrsRocket: '/assets/rigs/mlrs/mlrs_rocket.png',
  mlrsPod: '/assets/rigs/mlrs/mlrs_pod.png',
  mlrsChassis: '/assets/rigs/mlrs/mlrs_chassis.png',
  envCitySkyline: '/assets/env/env_city_skyline.png',
  envMountainRidge: '/assets/env/env_mountain_ridge.png',
  envNavalPort: '/assets/env/env_naval_port.png',
  envForestRidge: '/assets/env/env_forest_ridge.png',
} as const;

export type RigAssetPath = (typeof RIG_ASSET_PATHS)[keyof typeof RIG_ASSET_PATHS];
export type EnvLayerKey = 'city' | 'mountain' | 'naval' | 'forest';

export type TankRigFamily = 't90' | 'abrams' | 'type99a';
export type FighterRigFamily = 'f35' | 'su30';

export interface TankRigImages {
  hull: HTMLImageElement;
  turret: HTMLImageElement;
  barrel: HTMLImageElement;
}

export type T90RigImages = TankRigImages;

export interface DestroyerRigImages {
  hull: HTMLImageElement;
  bridge: HTMLImageElement;
  turret: HTMLImageElement;
}

export interface SamRigImages {
  chassis: HTMLImageElement;
  pod: HTMLImageElement;
  missile: HTMLImageElement;
}

export interface FighterRigImages {
  airframe: HTMLImageElement;
  missile: HTMLImageElement | null;
}

export interface HypersonicRigImages {
  warhead: HTMLImageElement;
  booster: HTMLImageElement;
}

export interface SatelliteRigImages {
  bus: HTMLImageElement;
  solar: HTMLImageElement;
}

export interface IfvRigImages {
  hull: HTMLImageElement;
  turret: HTMLImageElement;
  barrel: HTMLImageElement;
}

export interface MlrsRigImages {
  chassis: HTMLImageElement;
  pod: HTMLImageElement;
  rocket: HTMLImageElement | null;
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

export function getTankRigImages(family: TankRigFamily = 't90'): TankRigImages | null {
  const paths =
    family === 'abrams'
      ? [RIG_ASSET_PATHS.abramsHull, RIG_ASSET_PATHS.abramsTurret, RIG_ASSET_PATHS.abramsBarrel]
      : family === 'type99a'
        ? [RIG_ASSET_PATHS.type99aHull, RIG_ASSET_PATHS.type99aTurret, RIG_ASSET_PATHS.type99aBarrel]
        : [RIG_ASSET_PATHS.t90Hull, RIG_ASSET_PATHS.t90Turret, RIG_ASSET_PATHS.t90Barrel];

  const hull = getRigImage(paths[0]);
  const turret = getRigImage(paths[1]);
  const barrel = getRigImage(paths[2]);
  if (!hull || !turret || !barrel) return null;
  return { hull, turret, barrel };
}

export function getT90RigImages(): T90RigImages | null {
  return getTankRigImages('t90');
}

export function getDestroyerRigImages(): DestroyerRigImages | null {
  const hull = getRigImage(RIG_ASSET_PATHS.destroyerHull);
  const bridge = getRigImage(RIG_ASSET_PATHS.destroyerBridge);
  const turret = getRigImage(RIG_ASSET_PATHS.destroyerTurret);
  if (!hull || !bridge || !turret) return null;
  return { hull, bridge, turret };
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

export function getFighterAirframeImage(family: FighterRigFamily = 'f35'): HTMLImageElement | null {
  return getRigImage(family === 'su30' ? RIG_ASSET_PATHS.su30Airframe : RIG_ASSET_PATHS.f35Airframe);
}

export function getFighterMissileImage(family: FighterRigFamily = 'f35'): HTMLImageElement | null {
  return getRigImage(family === 'su30' ? RIG_ASSET_PATHS.su30Missile : RIG_ASSET_PATHS.f35Missile);
}

export function getFighterRigImages(family: FighterRigFamily = 'f35'): FighterRigImages | null {
  const airframe = getFighterAirframeImage(family);
  if (!airframe) return null;
  return {
    airframe,
    missile: getFighterMissileImage(family),
  };
}

export function getHypersonicWarheadImage(): HTMLImageElement | null {
  return getRigImage(RIG_ASSET_PATHS.hypersonicWarhead);
}

export function getHypersonicBoosterImage(): HTMLImageElement | null {
  return getRigImage(RIG_ASSET_PATHS.hypersonicBooster);
}

export function getHypersonicRigImages(): HypersonicRigImages | null {
  const warhead = getHypersonicWarheadImage();
  const booster = getHypersonicBoosterImage();
  if (!warhead || !booster) return null;
  return { warhead, booster };
}

export function getSatelliteRigImages(): SatelliteRigImages | null {
  const bus = getRigImage(RIG_ASSET_PATHS.satelliteBus);
  const solar = getRigImage(RIG_ASSET_PATHS.satelliteSolar);
  if (!bus || !solar) return null;
  return { bus, solar };
}

export function getIfvRigImages(): IfvRigImages | null {
  const hull = getRigImage(RIG_ASSET_PATHS.ifvHull);
  const turret = getRigImage(RIG_ASSET_PATHS.ifvTurret);
  const barrel = getRigImage(RIG_ASSET_PATHS.ifvBarrel);
  if (!hull || !turret || !barrel) return null;
  return { hull, turret, barrel };
}

export function getMlrsLauncherImages(): { chassis: HTMLImageElement; pod: HTMLImageElement } | null {
  const chassis = getRigImage(RIG_ASSET_PATHS.mlrsChassis);
  const pod = getRigImage(RIG_ASSET_PATHS.mlrsPod);
  if (!chassis || !pod) return null;
  return { chassis, pod };
}

export function getMlrsRocketImage(): HTMLImageElement | null {
  return getRigImage(RIG_ASSET_PATHS.mlrsRocket);
}

export function getMlrsRigImages(): MlrsRigImages | null {
  const launcher = getMlrsLauncherImages();
  if (!launcher) return null;
  return {
    chassis: launcher.chassis,
    pod: launcher.pod,
    rocket: getMlrsRocketImage(),
  };
}

export function getEnvLayerImage(layer: EnvLayerKey): HTMLImageElement | null {
  const path =
    layer === 'city'
      ? RIG_ASSET_PATHS.envCitySkyline
      : layer === 'mountain'
        ? RIG_ASSET_PATHS.envMountainRidge
        : layer === 'naval'
          ? RIG_ASSET_PATHS.envNavalPort
          : RIG_ASSET_PATHS.envForestRidge;
  return getRigImage(path);
}

let preloadAllPromise: Promise<void> | null = null;

export interface RigLoadStats {
  total: number;
  ready: number;
  failed: number;
  failedPaths: string[];
}

export function getRigLoadStats(): RigLoadStats {
  const allPaths = Object.values(RIG_ASSET_PATHS);
  let ready = 0;
  const failedPaths: string[] = [];
  for (const src of allPaths) {
    const entry = rigCache.get(src);
    if (entry?.ready) ready += 1;
    else if (entry?.failed) failedPaths.push(src);
  }
  return { total: allPaths.length, ready, failed: failedPaths.length, failedPaths };
}

function withTimeout(p: Promise<void>, ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    p.then(
      () => {
        clearTimeout(timer);
        resolve();
      },
      () => {
        clearTimeout(timer);
        resolve();
      },
    );
  });
}

export function preloadAllRigs(timeoutMs = 8000): Promise<void> {
  if (typeof Image === 'undefined') return Promise.resolve();

  // Retry any assets that previously failed due to transient mobile network blips
  const allPaths = Object.values(RIG_ASSET_PATHS);
  let hasFailed = false;
  for (const src of allPaths) {
    const existing = rigCache.get(src);
    if (existing?.failed) {
      rigCache.delete(src);
      hasFailed = true;
    }
  }
  if (preloadAllPromise && !hasFailed) return preloadAllPromise;

  const entries = allPaths
    .map((src) => loadEntry(src))
    .filter((e): e is CacheEntry => e !== null);

  preloadAllPromise = Promise.all(entries.map((e) => withTimeout(e.promise, timeoutMs))).then(() => undefined);
  return preloadAllPromise;
}

// Kick off background preload immediately in browser contexts.
if (typeof window !== 'undefined') {
  preloadAllRigs();
}

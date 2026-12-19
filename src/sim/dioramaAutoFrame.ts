import * as THREE from 'three';

export interface AutoFrameResult {
  center: THREE.Vector3;
  size: THREE.Vector3; // x = Length (+X), y = Height (+Y), z = Width (+Z)
  radius: number;
  distance: number;
  minDistance: number;
  maxDistance: number;
  padding: number;
}

/**
 * Compute bounding box across solid geometry inside `roots`
 * (skips debug overlays / translucent wakes tagged `userData.excludeFromBounds = true`).
 */
export function computeSolidBoundingBox(roots: THREE.Object3D | THREE.Object3D[]): THREE.Box3 {
  const list = Array.isArray(roots) ? roots : [roots];
  const box = new THREE.Box3();
  const meshBox = new THREE.Box3();

  for (const root of list) {
    root.updateMatrixWorld(true);
    root.traverse((obj) => {
      if (obj.userData?.excludeFromBounds) return;
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry) return;
      // Exclude ShaderMaterial foam wakes and additive plumes so silhouette framing stays centered
      if (mesh.material instanceof THREE.ShaderMaterial) return;
      if (
        mesh.material instanceof THREE.MeshBasicMaterial &&
        mesh.material.blending === THREE.AdditiveBlending
      ) {
        return;
      }
      mesh.geometry.computeBoundingBox();
      if (mesh.geometry.boundingBox) {
        meshBox.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
        box.union(meshBox);
      }
    });
  }

  if (box.isEmpty()) {
    box.set(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1));
  }
  return box;
}

/**
 * Auto-frame camera strictly from bounding sphere radius, FOV, and viewport aspect:
 *   distance = (radius / Math.sin(effectiveFovRad / 2)) * padding
 *   padding = 1.22 in 9:16 portrait (aspect < 1), 1.45 in landscape
 *   minDistance = radius * 1.4, maxDistance = radius * 6.0
 */
export function computeAutoFrameCamera(
  roots: THREE.Object3D | THREE.Object3D[],
  aspect: number,
  fovDeg = 42,
): AutoFrameResult {
  const box = computeSolidBoundingBox(roots);
  const size = box.getSize(new THREE.Vector3());
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  if (!Number.isFinite(sphere.center.x)) sphere.center.x = 0;
  if (!Number.isFinite(sphere.center.y)) sphere.center.y = 0;
  if (!Number.isFinite(sphere.center.z)) sphere.center.z = 0;
  const radius = Math.max(0.5, Number.isFinite(sphere.radius) ? sphere.radius : 1.0);

  const rawAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 9 / 16;
  const safeAspect = Math.max(0.25, rawAspect);
  const safeFovDeg = Number.isFinite(fovDeg) ? Math.max(20, Math.min(90, fovDeg)) : 42;
  const fovRad = THREE.MathUtils.degToRad(safeFovDeg);
  const hFovRad = 2 * Math.atan(Math.tan(fovRad * 0.5) * safeAspect);
  const effectiveFovRad = safeAspect < 1 ? Math.min(fovRad, hFovRad) : fovRad;

  const padding = safeAspect < 1 ? 1.22 : 1.45;
  const distance = (radius / Math.sin(effectiveFovRad * 0.5)) * padding;

  return {
    center: sphere.center,
    size,
    radius,
    distance,
    minDistance: radius * 1.4,
    maxDistance: radius * 6.0,
    padding,
  };
}

/**
 * Compute generous 2x2 grid spacing (>= 1.8x longest asset dimension)
 * so neighboring assets never touch or crowd each other.
 */
export function computeGenerousGridSpacing(roots: THREE.Object3D[]): number {
  let maxDim = 4;
  for (const root of roots) {
    const box = computeSolidBoundingBox(root);
    const size = box.getSize(new THREE.Vector3());
    const longest = Math.max(size.x, size.y, size.z);
    if (longest > maxDim) maxDim = longest;
  }
  return maxDim * 1.85;
}

export type CameraKeyframeEase = 'linear' | 'smooth' | 'snap';

export interface CameraKeyframe {
  t: number;
  pos: [number, number, number];
  target: [number, number, number];
  fov?: number;
  roll?: number;
  ease?: CameraKeyframeEase;
}

const _kfPos = new THREE.Vector3();
const _kfTarget = new THREE.Vector3();
const _kfFwd = new THREE.Vector3();
const _kfRollQuat = new THREE.Quaternion();
const _kfPtA = new THREE.Vector3();
const _kfPtB = new THREE.Vector3();

function applyKeyframeEase(rawU: number, ease: CameraKeyframeEase = 'smooth'): number {
  const u = Math.max(0, Math.min(1, rawU));
  if (ease === 'linear') return u;
  if (ease === 'snap') return u <= 0 ? 0 : 1 - Math.pow(1 - u, 5);
  return u * u * (3 - 2 * u);
}

function finiteOr(val: number | undefined, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

function toVec3(tuple: [number, number, number], out: THREE.Vector3): THREE.Vector3 {
  return out.set(
    finiteOr(tuple[0], 0),
    finiteOr(tuple[1], 0),
    finiteOr(tuple[2], 0),
  );
}

/**
 * Pure f(t) deterministic camera keyframe evaluator (zero Math.random(), zero mutable state across seeks).
 * Uses centripetal THREE.CatmullRomCurve3 (tension = 0.5) for >= 3 keyframes and eased lerp for 2 keyframes.
 * Interpolates fov (default 45°) and roll (degrees around the camera forward axis).
 *
 * Coordinate spaces (`ActionCameraSpec.offsetMode`):
 * - `'world'` (default): `pos` and `target` are evaluated in world coordinates.
 * - `'relative'`: `anchorOffset` (typically the scene focus sphere center) is added to both `pos` and `target`
 *   so spline passes always track the active action instead of empty ocean.
 *
 * Reference bounds for `NAVAL_MISSILE_STRIKE`:
 * - Boat: `x: -10.5..-3.6`, `y: 0`, `z: 5.2..1.3`
 * - Fuel tanks backdrop: `x: -12.8..14.8`, `y: 0..5.6`, `z: -28.3..-19.0`
 * - Primary impact target: `(-4.6, 3.6, -25.5)`
 */
export function evaluateCameraKeyframes(
  camera: THREE.PerspectiveCamera,
  keyframes: ReadonlyArray<CameraKeyframe>,
  localT: number,
  outLookTarget?: THREE.Vector3,
  anchorOffset?: THREE.Vector3,
): boolean {
  if (!Array.isArray(keyframes) || keyframes.length === 0) return false;

  const valid = keyframes
    .filter(
      (kf): kf is CameraKeyframe =>
        Boolean(kf) &&
        typeof kf.t === 'number' &&
        Number.isFinite(kf.t) &&
        Array.isArray(kf.pos) &&
        kf.pos.length === 3 &&
        Array.isArray(kf.target) &&
        kf.target.length === 3,
    )
    .slice()
    .sort((a, b) => a.t - b.t);

  if (valid.length === 0) return false;

  const safeT = Number.isFinite(localT) ? localT : 0;
  let nextFov = 45;
  let nextRollDeg = 0;

  if (valid.length === 1) {
    const k0 = valid[0];
    toVec3(k0.pos, _kfPos);
    toVec3(k0.target, _kfTarget);
    nextFov = finiteOr(k0.fov, 45);
    nextRollDeg = finiteOr(k0.roll, 0);
  } else {
    const tFirst = valid[0].t;
    const tLast = valid[valid.length - 1].t;
    const clampedT = Math.max(tFirst, Math.min(tLast, safeT));

    let segIdx = valid.length - 2;
    for (let i = 0; i < valid.length - 1; i++) {
      if (clampedT <= valid[i + 1].t || i === valid.length - 2) {
        segIdx = i;
        break;
      }
    }

    const kA = valid[segIdx];
    const kB = valid[segIdx + 1];
    const span = Math.max(1e-6, kB.t - kA.t);
    const rawSegU = Math.max(0, Math.min(1, (clampedT - kA.t) / span));
    const segU = applyKeyframeEase(rawSegU, kA.ease ?? 'smooth');

    const fovA = finiteOr(kA.fov, 45);
    const fovB = finiteOr(kB.fov, 45);
    nextFov = fovA + (fovB - fovA) * segU;

    const rollA = finiteOr(kA.roll, 0);
    const rollB = finiteOr(kB.roll, 0);
    nextRollDeg = rollA + (rollB - rollA) * segU;

    if (valid.length === 2) {
      toVec3(kA.pos, _kfPtA);
      toVec3(kB.pos, _kfPtB);
      _kfPos.lerpVectors(_kfPtA, _kfPtB, segU);

      toVec3(kA.target, _kfPtA);
      toVec3(kB.target, _kfPtB);
      _kfTarget.lerpVectors(_kfPtA, _kfPtB, segU);
    } else {
      const posPts = valid.map((k) => new THREE.Vector3(finiteOr(k.pos[0], 0), finiteOr(k.pos[1], 0), finiteOr(k.pos[2], 0)));
      const targetPts = valid.map((k) => new THREE.Vector3(finiteOr(k.target[0], 0), finiteOr(k.target[1], 0), finiteOr(k.target[2], 0)));
      const posCurve = new THREE.CatmullRomCurve3(posPts, false, 'centripetal', 0.5);
      const targetCurve = new THREE.CatmullRomCurve3(targetPts, false, 'centripetal', 0.5);

      const curveU = Math.max(0, Math.min(1, (segIdx + segU) / (valid.length - 1)));
      posCurve.getPoint(curveU, _kfPos);
      targetCurve.getPoint(curveU, _kfTarget);

      // Guard degenerate identical consecutive control points under centripetal parameterization
      if (!Number.isFinite(_kfPos.x) || !Number.isFinite(_kfPos.y) || !Number.isFinite(_kfPos.z)) {
        toVec3(kA.pos, _kfPtA);
        toVec3(kB.pos, _kfPtB);
        _kfPos.lerpVectors(_kfPtA, _kfPtB, segU);
      }
      if (!Number.isFinite(_kfTarget.x) || !Number.isFinite(_kfTarget.y) || !Number.isFinite(_kfTarget.z)) {
        toVec3(kA.target, _kfPtA);
        toVec3(kB.target, _kfPtB);
        _kfTarget.lerpVectors(_kfPtA, _kfPtB, segU);
      }
    }
  }

  if (anchorOffset) {
    _kfPos.add(anchorOffset);
    _kfTarget.add(anchorOffset);
  }

  const clampedFov = Math.max(20, Math.min(90, nextFov));
  if (Math.abs(camera.fov - clampedFov) > 0.01) {
    camera.fov = clampedFov;
    camera.updateProjectionMatrix();
  }

  camera.position.copy(_kfPos);
  camera.up.set(0, 1, 0);
  camera.lookAt(_kfTarget);

  if (Math.abs(nextRollDeg) > 1e-4) {
    _kfFwd.subVectors(_kfTarget, _kfPos);
    if (_kfFwd.lengthSq() > 1e-8) {
      _kfFwd.normalize();
      _kfRollQuat.setFromAxisAngle(_kfFwd, THREE.MathUtils.degToRad(nextRollDeg));
      camera.quaternion.premultiply(_kfRollQuat);
    }
  }

  if (outLookTarget) outLookTarget.copy(_kfTarget);
  return true;
}

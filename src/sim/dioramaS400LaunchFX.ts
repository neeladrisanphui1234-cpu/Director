import * as THREE from 'three';

/**
 * Compute & Iron — S-400 Cold-Launch & Artillery Muzzle Smoke Plume FX
 *
 * Pure f(t) deterministic cel-ink particle rigs (zero Math.random()) delivering:
 *  - S-400 3-stage vertical cold-launch sequence:
 *      Stage 1 (0.00–0.28s): Canister hatch pop + compressed-gas white/grey ejection cloud
 *      Stage 2 (0.28–0.72s): Missile clears tube vertically + horizontal attitude-thruster puff
 *      Stage 3 (0.72–2.20s): Solid booster ignition flash + thick billowing trailing smoke column
 *  - Expanding muzzle smoke ring + billowing gun plume for tanks/howitzers/AA guns
 */

export interface S400ColdLaunchRig {
  group: THREE.Group;
  update: (cycleT: number) => void;
  dispose: () => void;
}

function detHash(seed: number): number {
  const s = Math.sin(seed * 91.345 + 17.13) * 47453.5453;
  return s - Math.floor(s);
}

export function createS400ColdLaunchRig(opts?: {
  tubeExitLocal?: THREE.Vector3;
  inkHex?: number;
}): S400ColdLaunchRig {
  const exit = opts?.tubeExitLocal ?? new THREE.Vector3(0, 0, 0);
  const inkHex = opts?.inkHex ?? 0x0b1117;

  const group = new THREE.Group();
  group.name = 's400_cold_launch_fx';
  group.userData.excludeFromBounds = true;
  group.position.copy(exit);

  const disposables: Array<{ dispose: () => void }> = [];

  const cloudGeo = new THREE.DodecahedronGeometry(0.28, 0);
  const missileBodyGeo = new THREE.CylinderGeometry(0.11, 0.13, 1.85, 8);
  const missileNoseGeo = new THREE.ConeGeometry(0.11, 0.42, 8);
  const flameGeo = new THREE.ConeGeometry(0.24, 1.15, 7);
  flameGeo.rotateX(Math.PI);
  const edgeGeo = new THREE.EdgesGeometry(cloudGeo, 30);

  const gasMat = new THREE.MeshBasicMaterial({
    color: 0xe8edf2,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0x9aa4ae,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
  });
  const puffMat = new THREE.MeshBasicMaterial({
    color: 0xfff3c4,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xff8c24,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
  });
  const missileMat = new THREE.MeshToonMaterial({ color: 0xd8dde2 });
  const inkMat = new THREE.LineBasicMaterial({ color: inkHex, transparent: true, opacity: 0.65 });
  disposables.push(
    cloudGeo,
    missileBodyGeo,
    missileNoseGeo,
    flameGeo,
    edgeGeo,
    gasMat,
    smokeMat,
    puffMat,
    flameMat,
    missileMat,
    inkMat,
  );

  // Stage 1: Canister mouth cold-launch gas cloud (10 billowing cel-ink puffs)
  const gasPuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(cloudGeo, i < 6 ? gasMat : smokeMat);
    m.add(new THREE.LineSegments(edgeGeo, inkMat));
    m.visible = false;
    group.add(m);
    gasPuffs.push(m);
  }

  // Stage 2 & 3: Vertical missile + booster flame + side pitch-thruster puffs
  const missile = new THREE.Group();
  missile.visible = false;
  const body = new THREE.Mesh(missileBodyGeo, missileMat);
  const nose = new THREE.Mesh(missileNoseGeo, missileMat);
  nose.position.y = 1.12;
  const flame = new THREE.Mesh(flameGeo, flameMat);
  flame.position.y = -1.45;
  missile.add(body, nose, flame);
  group.add(missile);

  const attitudePuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(cloudGeo, puffMat);
    p.visible = false;
    group.add(p);
    attitudePuffs.push(p);
  }

  // Stage 3: Persistent trailing smoke column
  const trailPuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 14; i++) {
    const p = new THREE.Mesh(cloudGeo, i % 3 === 0 ? gasMat : smokeMat);
    p.visible = false;
    group.add(p);
    trailPuffs.push(p);
  }

  const update = (cycleT: number) => {
    const duration = 2.6;
    if (cycleT < 0 || cycleT > duration) {
      for (const p of gasPuffs) p.visible = false;
      for (const p of attitudePuffs) p.visible = false;
      for (const p of trailPuffs) p.visible = false;
      missile.visible = false;
      return;
    }

    // Stage 1: Cold-launch compressed gas ejection cloud (0.00 -> 1.15s)
    for (let i = 0; i < gasPuffs.length; i++) {
      const delay = i * 0.03;
      const dt = cycleT - delay;
      const p = gasPuffs[i];
      if (dt < 0 || dt > 1.25) {
        p.visible = false;
        continue;
      }
      const u = dt / 1.25;
      const a = detHash(i * 4.1) * Math.PI * 2;
      const r = (0.35 + detHash(i * 7.7) * 1.15) * (0.3 + u * 1.25);
      p.visible = true;
      p.position.set(Math.cos(a) * r, 0.2 + dt * (1.2 + detHash(i * 2.3) * 1.4), Math.sin(a) * r);
      const s = (0.65 + u * 2.4) * Math.max(0.05, 1 - u * 0.65);
      p.scale.setScalar(s);
    }

    // Missile flight path (pure vertical -> pitch-over -> boost arc)
    const verticalPhase = Math.min(1, cycleT / 0.58);
    const boostT = Math.max(0, cycleT - 0.58);
    const mx = 0.0 + boostT * boostT * 4.6;
    const my = 0.4 + verticalPhase * 3.8 + boostT * 6.2 + boostT * boostT * 2.4;
    const pitchZ = -Math.min(0.88, Math.max(0, (cycleT - 0.34) * 1.25));

    missile.visible = cycleT < 2.25;
    missile.position.set(mx, my, 0);
    missile.rotation.z = pitchZ;
    // Main booster flame ignites sharply at t = 0.58s
    flame.visible = cycleT >= 0.54;
    if (flame.visible) {
      const flick = 0.92 + Math.sin(cycleT * 42) * 0.16;
      flame.scale.set(1.15 * flick, 1.35 * flick, 1.15 * flick);
    }

    // Stage 2: Side attitude-thruster nose-over puffs (0.34 -> 0.72s)
    for (let i = 0; i < attitudePuffs.length; i++) {
      const dt = cycleT - (0.34 + i * 0.06);
      const p = attitudePuffs[i];
      if (dt < 0 || dt > 0.38) {
        p.visible = false;
        continue;
      }
      const u = dt / 0.38;
      p.visible = true;
      p.position.set(mx - 0.4 - dt * 3.8, my + 0.85, (i % 2 === 0 ? 1 : -1) * dt * 1.1);
      p.scale.setScalar(0.35 + u * 1.05);
    }

    // Stage 3: Thick trailing smoke plume column behind accelerating booster
    for (let i = 0; i < trailPuffs.length; i++) {
      const sampleT = cycleT - 0.05 - i * 0.065;
      const p = trailPuffs[i];
      if (sampleT < 0.52) {
        p.visible = false;
        continue;
      }
      const bt = Math.max(0, sampleT - 0.58);
      const sx = bt * bt * 4.6;
      const sy = 0.4 + Math.min(1, sampleT / 0.58) * 3.8 + bt * 6.2 + bt * bt * 2.4;
      const age = cycleT - sampleT;
      p.visible = true;
      p.position.set(
        sx + Math.sin(i * 2.9) * 0.14 * age,
        sy - 0.8 + age * 0.4,
        Math.cos(i * 3.3) * 0.14 * age,
      );
      const s = 0.55 + age * 2.1;
      p.scale.setScalar(Math.max(0.05, Math.min(2.6, s)));
    }
  };

  return {
    group,
    update,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export interface MuzzleSmokePlumeRig {
  group: THREE.Group;
  update: (dtSinceFire: number) => void;
  dispose: () => void;
}

/** Billowing cel-ink muzzle smoke ring + recoil drift for tanks, howitzers, and AA guns. */
export function createMuzzleSmokePlumeRig(scale = 1.0): MuzzleSmokePlumeRig {
  const group = new THREE.Group();
  group.userData.excludeFromBounds = true;

  const puffGeo = new THREE.DodecahedronGeometry(0.24 * scale, 0);
  const ringGeo = new THREE.TorusGeometry(0.32 * scale, 0.075 * scale, 6, 12);
  ringGeo.rotateY(Math.PI / 2);
  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0xd0d6dc,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xf4f6f8,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });

  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.visible = false;
  group.add(ring);

  const puffs: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(puffGeo, smokeMat);
    p.visible = false;
    group.add(p);
    puffs.push(p);
  }

  return {
    group,
    update: (dtSinceFire: number) => {
      if (dtSinceFire < 0 || dtSinceFire > 1.25) {
        ring.visible = false;
        for (const p of puffs) p.visible = false;
        return;
      }
      const u = dtSinceFire / 1.25;
      ring.visible = dtSinceFire < 0.48;
      if (ring.visible) {
        const ru = dtSinceFire / 0.48;
        ring.position.set(0.35 * scale + ru * 1.45 * scale, 0, 0);
        ring.scale.setScalar(0.55 + ru * 2.2);
      }
      for (let i = 0; i < puffs.length; i++) {
        const p = puffs[i];
        const a = (i / puffs.length) * Math.PI * 2;
        p.visible = true;
        p.position.set(
          (0.25 + dtSinceFire * (1.2 + (i % 3) * 0.5)) * scale,
          (Math.sin(a) * dtSinceFire * 0.7 + dtSinceFire * 0.65) * scale,
          Math.cos(a) * dtSinceFire * 0.9 * scale,
        );
        p.scale.setScalar((0.55 + u * 2.15) * Math.max(0.08, 1 - u * 0.55));
      }
    },
    dispose: () => {
      puffGeo.dispose();
      ringGeo.dispose();
      smokeMat.dispose();
      ringMat.dispose();
    },
  };
}

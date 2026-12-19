import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Crosshair,
  Grid2x2,
  Pause,
  Play,
  RotateCw,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
import {
  CAMO_PRESET_ORDER,
  CAMO_PRESETS,
  CamoPresetId,
  DIORAMA_FOG_HEX,
  DIORAMA_OCEAN_HEX,
  disposeSeaAssetGroup,
  Vec3Tuple,
} from '../sim/dioramaSeaAssets';
import {
  AutoFrameResult,
  computeAutoFrameCamera,
  computeGenerousGridSpacing,
  computeSolidBoundingBox,
} from '../sim/dioramaAutoFrame';

export interface PreviewAssetDescriptor {
  id: string;
  name: string;
  subtitle: string;
  build: (camo: CamoPresetId) => {
    group: THREE.Group;
    forwardAnchor: Vec3Tuple; // bowAnchor, noseAnchor, or front +X point
    aftAnchor: Vec3Tuple;     // sternAnchor, tailAnchor, or rear -X point
    weaponAnchor: Vec3Tuple;
    weaponAnchorObject?: THREE.Object3D;
    deckSlots?: Vec3Tuple[];
    animateAt?: (timeSec: number, active: boolean) => void;
  };
}

export interface DioramaAssetsPreviewViewerProps {
  title: string;
  domain: 'sea' | 'air' | 'ground';
  assets: readonly PreviewAssetDescriptor[];
  initialCamo?: CamoPresetId;
  onClose?: () => void;
  extraControls?: React.ReactNode;
}

interface ContactSheetFrame {
  timeSec: number;
  dataUrl: string;
}

const CONTACT_SHEET_TIMESTAMPS = [0, 1, 2, 3] as const;

function detectSoftwareWebGL(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const info = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(info);
  } catch {
    return false;
  }
}

/** Deterministic flat 2D crew silhouette sprite texture (feet anchored at bottom-center) */
function createCrewSilhouetteTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, 96, 144);
  ctx.fillStyle = 'rgba(11, 17, 23, 0.52)';
  ctx.beginPath();
  ctx.ellipse(48, 138, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawBody = (fill: string, dx: number, dy: number) => {
    ctx.save();
    ctx.translate(dx, dy);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(48, 26, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(36, 21, 24, 6);
    ctx.beginPath();
    ctx.moveTo(33, 40);
    ctx.lineTo(63, 40);
    ctx.lineTo(59, 88);
    ctx.lineTo(37, 88);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(37, 86);
    ctx.lineTo(46, 86);
    ctx.lineTo(41, 136);
    ctx.lineTo(31, 136);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(50, 86);
    ctx.lineTo(59, 86);
    ctx.lineTo(65, 136);
    ctx.lineTo(55, 136);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(26, 44, 9, 28);
    ctx.fillRect(61, 43, 10, 24);
    ctx.restore();
  };

  drawBody('#8ca7bc', -1.5, -1);
  drawBody('#0b1117', 0, 0);
  ctx.fillStyle = '#f5b041';
  ctx.fillRect(45, 50, 6, 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic 2D tactical sky backdrop for air domain */
function drawAirTacticalSkyBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
  isGrid: boolean,
): void {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0.0, '#0b1724');
  grad.addColorStop(0.55, '#10202e');
  grad.addColorStop(1.0, '#162938');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  if (isGrid) {
    ctx.strokeStyle = 'rgba(168, 240, 255, 0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(width * 0.5, 16);
    ctx.lineTo(width * 0.5, height - 16);
    ctx.moveTo(16, height * 0.5);
    ctx.lineTo(width - 16, height * 0.5);
    ctx.stroke();
  }

  const tickStep = 36;
  const altOffset = (timeSec * 22) % tickStep;
  ctx.strokeStyle = 'rgba(168, 240, 255, 0.14)';
  for (let y = -tickStep + altOffset; y < height + tickStep; y += tickStep) {
    const isMajor = Math.round((y - altOffset) / tickStep) % 3 === 0;
    const len = isMajor ? 14 : 7;
    ctx.beginPath();
    ctx.moveTo(14, y);
    ctx.lineTo(14 + len, y);
    ctx.moveTo(width - 14, y);
    ctx.lineTo(width - 14 - len, y);
    ctx.stroke();
  }

  for (let i = 0; i < 22; i++) {
    const seedY = ((i * 73 + 19) % 100) / 100;
    const y = 24 + seedY * (height - 48);
    const len = 48 + ((i * 37) % 90);
    const speed = 110 + ((i * 53) % 140);
    const span = width + len * 2;
    const x = width - (((timeSec * speed + i * 137) % span) - len);

    const alpha = 0.045 + ((i * 17) % 10) * 0.005;
    ctx.strokeStyle = `rgba(168, 240, 255, ${alpha.toFixed(3)})`;
    ctx.lineWidth = i % 4 === 0 ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }
}

/** Build +X Forward Arrow debug overlay (excluded from bounding box framing) */
function createForwardArrowOverlay(length: number, heightY: number): THREE.Group {
  const overlay = new THREE.Group();
  overlay.userData.excludeFromBounds = true;

  const shaftLen = Math.max(2.2, length * 0.65);
  const shaftGeo = new THREE.CylinderGeometry(0.045, 0.045, shaftLen, 8);
  shaftGeo.rotateZ(-Math.PI / 2);
  shaftGeo.translate(shaftLen * 0.5, heightY, 0);

  const headGeo = new THREE.ConeGeometry(0.18, 0.65, 10);
  headGeo.rotateZ(-Math.PI / 2);
  headGeo.translate(shaftLen + 0.325, heightY, 0);

  const originGeo = new THREE.SphereGeometry(0.09, 8, 8);
  originGeo.translate(0, heightY, 0);

  const mat = new THREE.MeshBasicMaterial({
    color: 0xa8f0ff,
    transparent: true,
    opacity: 0.92,
    depthTest: false,
    fog: false,
  });

  const shaft = new THREE.Mesh(shaftGeo, mat);
  const head = new THREE.Mesh(headGeo, mat);
  const dot = new THREE.Mesh(originGeo, mat);
  shaft.renderOrder = 20;
  head.renderOrder = 20;
  dot.renderOrder = 20;
  overlay.add(shaft, head, dot);
  return overlay;
}

/** Build debug dots for bow/nose, stern/tail, weaponAnchor, and deckSlots/groundSlots[] */
function createAnchorsDebugOverlay(
  forwardAnchor: Vec3Tuple,
  aftAnchor: Vec3Tuple,
  weaponAnchor: Vec3Tuple | null,
  deckSlots: Vec3Tuple[] = [],
): THREE.Group {
  const group = new THREE.Group();
  group.userData.excludeFromBounds = true;

  const dotGeo = new THREE.SphereGeometry(0.12, 10, 8);
  const slotGeo = new THREE.SphereGeometry(0.09, 8, 8);

  const addDot = (pos: Vec3Tuple, colorHex: number, geo: THREE.BufferGeometry) => {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      depthTest: false,
      fog: false,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.renderOrder = 22;
    group.add(m);
  };

  addDot(forwardAnchor, 0x38bdf8, dotGeo); // Bow / Nose / Front (+X) = cyan
  addDot(aftAnchor, 0xf97316, dotGeo);     // Stern / Tail / Rear (-X) = orange
  if (weaponAnchor) {
    addDot(weaponAnchor, 0xf5b041, dotGeo); // Static weapon launch anchor = amber
  }
  for (const s of deckSlots) {
    addDot(s, 0x34d399, slotGeo);          // Deck / Ground slot = emerald
  }

  return group;
}

export const DioramaAssetsPreviewViewer: React.FC<DioramaAssetsPreviewViewerProps> = ({
  title,
  domain,
  assets,
  initialCamo = 'naval_slate',
  onClose,
  extraControls,
}) => {
  const skyCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);

  // 'all' = All Grid view, 0..3 = Solo view of that asset index
  const [selectedView, setSelectedView] = useState<'all' | number>('all');
  const [camo, setCamo] = useState<CamoPresetId>(initialCamo);
  const [showArrows, setShowArrows] = useState<boolean>(false);
  const [showAnchors, setShowAnchors] = useState<boolean>(false);
  const [showCrew, setShowCrew] = useState<boolean>(true);
  const [animateMotion, setAnimateMotion] = useState<boolean>(true);
  const [turntablePlaying, setTurntablePlaying] = useState<boolean>(true);
  const [portraitMode, setPortraitMode] = useState<boolean>(false);
  const [contactFrames, setContactFrames] = useState<ContactSheetFrame[] | null>(null);
  const [soloDimensions, setSoloDimensions] = useState<{ l: number; w: number; h: number } | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const stateRef = useRef({
    selectedView,
    camo,
    showArrows,
    showAnchors,
    showCrew,
    animateMotion,
    turntablePlaying,
    portraitMode,
  });
  stateRef.current = {
    selectedView,
    camo,
    showArrows,
    showAnchors,
    showCrew,
    animateMotion,
    turntablePlaying,
    portraitMode,
  };

  const hooksRef = useRef<{
    rebuildAssets: () => void;
    updateModeAndAutoFrame: (resetOrbitAngle?: boolean) => void;
    updateVisibility: () => void;
    captureContactSheet: () => ContactSheetFrame[];
    handleResize: () => void;
  } | null>(null);

  useEffect(() => {
    hooksRef.current?.rebuildAssets();
  }, [camo]);

  useEffect(() => {
    hooksRef.current?.updateModeAndAutoFrame(true);
  }, [selectedView]);

  useEffect(() => {
    hooksRef.current?.updateVisibility();
  }, [showArrows, showAnchors, showCrew]);

  useEffect(() => {
    // Allow CSS layout to apply 9:16 vs responsive frame, then resize & re-frame
    const id = window.requestAnimationFrame(() => {
      hooksRef.current?.handleResize();
    });
    return () => window.cancelAnimationFrame(id);
  }, [portraitMode]);

  useEffect(() => {
    const mount = mountRef.current;
    const skyCanvas = skyCanvasRef.current;
    if (!mount) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: domain === 'air',
      });
    } catch {
      setWebglError('WebGL is unavailable in this browser context.');
      return;
    }

    const isSoftwareGl = detectSoftwareWebGL(renderer);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    if (domain === 'air') {
      renderer.setClearColor(0x000000, 0);
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = false;

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    mount.innerHTML = '';
    mount.appendChild(canvas);

    const scene = new THREE.Scene();
    if (domain === 'sea' || domain === 'ground') {
      scene.background = new THREE.Color(DIORAMA_FOG_HEX);
      scene.fog = new THREE.FogExp2(DIORAMA_FOG_HEX, 0.018);
    }

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = domain === 'air' ? 0.42 : 0.38;

    const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.2, 320);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.maxPolarAngle = domain === 'air' ? Math.PI * 0.85 : Math.PI * 0.48;
    controls.minPolarAngle = 0.12;

    // Cohesive lighting matching OceanInterceptStage
    const hemi = new THREE.HemisphereLight(
      domain === 'air' ? 0x7aa4c4 : 0x638ba8,
      0x0b1822,
      domain === 'air' ? 1.1 : 1.05,
    );
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xd8effc, 1.68);
    key.position.set(-16, 26, 18);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x88cbe2, 0.76);
    rim.position.set(18, 12, -22);
    scene.add(rim);

    // Environment props (SkyDome + Ocean for 'sea', SkyDome + Matte Tactical Ground for 'ground')
    let skyGeo: THREE.BufferGeometry | null = null;
    let skyMat: THREE.Material | null = null;
    let oceanGeo: THREE.PlaneGeometry | null = null;
    let oceanMat: THREE.MeshStandardMaterial | null = null;
    let oceanMesh: THREE.Mesh | null = null;
    let oceanPos: THREE.BufferAttribute | null = null;
    let oceanBaseXZ: Float32Array | null = null;
    let groundGeo: THREE.PlaneGeometry | null = null;
    let groundMat: THREE.MeshStandardMaterial | null = null;

    if (domain === 'sea' || domain === 'ground') {
      skyGeo = new THREE.SphereGeometry(240, 32, 20);
      skyMat = new THREE.ShaderMaterial({
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          varying vec3 vDir;
          void main() {
            float h = clamp(vDir.y, 0.0, 1.0);
            vec3 horizon = vec3(0.086, 0.161, 0.220); // #162938
            vec3 top = vec3(0.043, 0.090, 0.141);     // #0b1724
            vec3 col = mix(horizon, top, smoothstep(0.0, 0.55, h));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      });
      const skyDome = new THREE.Mesh(skyGeo, skyMat);
      skyDome.userData.excludeFromBounds = true;
      scene.add(skyDome);
    }

    if (domain === 'sea') {
      oceanGeo = new THREE.PlaneGeometry(320, 320, 96, 96);
      oceanGeo.rotateX(-Math.PI / 2);
      oceanPos = oceanGeo.attributes.position as THREE.BufferAttribute;
      oceanBaseXZ = new Float32Array(oceanPos.count * 2);
      for (let i = 0; i < oceanPos.count; i++) {
        oceanBaseXZ[i * 2] = oceanPos.getX(i);
        oceanBaseXZ[i * 2 + 1] = oceanPos.getZ(i);
      }
      oceanMat = new THREE.MeshStandardMaterial({
        color: DIORAMA_OCEAN_HEX,
        roughness: 0.86,
        metalness: 0.08,
        flatShading: true,
      });
      oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
      oceanMesh.userData.excludeFromBounds = true;
      scene.add(oceanMesh);
    } else if (domain === 'ground') {
      groundGeo = new THREE.PlaneGeometry(320, 320, 64, 64);
      groundGeo.rotateX(-Math.PI / 2);
      const posAttr = groundGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const gx = posAttr.getX(i);
        const gz = posAttr.getZ(i);
        const dist = Math.hypot(gx, gz);
        // Keep central tactical staging pad strictly flat just under y = 0 so tracks/wheels sit flush with zero z-fighting
        const hillBlend = Math.max(0, Math.min(1, (dist - 24) / 36));
        const relief =
          hillBlend *
          (Math.sin(gx * 0.09 + 0.6) * Math.cos(gz * 0.08 - 0.4) * 1.9 +
            Math.sin((gx + gz) * 0.05) * 1.1);
        posAttr.setY(i, -0.008 + Math.max(0, relief));
      }
      groundGeo.computeVertexNormals();
      groundMat = new THREE.MeshStandardMaterial({
        color: 0x192833,
        roughness: 0.94,
        metalness: 0.04,
        flatShading: true,
      });
      const groundMesh = new THREE.Mesh(groundGeo, groundMat);
      groundMesh.userData.excludeFromBounds = true;
      scene.add(groundMesh);
    }

    // Subtle reference grid shown in Solo view at y = 0.01..0.02 (sea/ground) or y = -1.25 (air)
    const soloRefGrid = new THREE.GridHelper(24, 24, 0x3b637c, 0x193344);
    soloRefGrid.position.y = domain === 'air' ? -1.25 : 0.015;
    if (Array.isArray(soloRefGrid.material)) {
      soloRefGrid.material.forEach((m) => {
        m.transparent = true;
        m.opacity = domain === 'air' ? 0.36 : 0.28;
      });
    } else {
      soloRefGrid.material.transparent = true;
      soloRefGrid.material.opacity = domain === 'air' ? 0.36 : 0.28;
    }
    soloRefGrid.userData.excludeFromBounds = true;
    soloRefGrid.visible = false;
    scene.add(soloRefGrid);

    const crewTex = domain === 'sea' || domain === 'ground' ? createCrewSilhouetteTexture() : null;
    const crewMat = crewTex
      ? new THREE.SpriteMaterial({
          map: crewTex,
          transparent: true,
          depthWrite: false,
        })
      : null;

    interface SlotRuntime {
      descriptor: PreviewAssetDescriptor;
      group: THREE.Group;
      turntablePivot: THREE.Group;
      arrowOverlay: THREE.Group;
      anchorsOverlay: THREE.Group;
      weaponDotOverlay: THREE.Mesh | null;
      crewSprites: THREE.Sprite[];
      animateAt?: (timeSec: number, active: boolean) => void;
      phase: number;
      size: THREE.Vector3;
    }

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);
    let slots: SlotRuntime[] = [];
    let currentFrameInfo: AutoFrameResult | null = null;
    let timeSec = 0;

    const rebuildAssets = () => {
      for (const s of slots) {
        stageGroup.remove(s.turntablePivot);
        disposeSeaAssetGroup(s.turntablePivot);
      }
      slots = [];

      const activeCamo = stateRef.current.camo;
      slots = assets.map((desc, idx) => {
        const built = desc.build(activeCamo);
        const box = computeSolidBoundingBox(built.group);
        const size = box.getSize(new THREE.Vector3());
        const longest = Math.max(size.x, size.y, size.z);

        const arrowOverlay = createForwardArrowOverlay(longest, size.y * 0.52 + 0.55);
        built.group.add(arrowOverlay);

        const anchorsOverlay = createAnchorsDebugOverlay(
          built.forwardAnchor,
          built.aftAnchor,
          built.weaponAnchorObject ? null : built.weaponAnchor,
          built.deckSlots ?? [],
        );
        built.group.add(anchorsOverlay);

        let weaponDotOverlay: THREE.Mesh | null = null;
        if (built.weaponAnchorObject) {
          const wDotGeo = new THREE.SphereGeometry(0.12, 10, 8);
          const wDotMat = new THREE.MeshBasicMaterial({
            color: 0xf5b041,
            depthTest: false,
            fog: false,
          });
          weaponDotOverlay = new THREE.Mesh(wDotGeo, wDotMat);
          weaponDotOverlay.userData.excludeFromBounds = true;
          weaponDotOverlay.renderOrder = 22;
          built.weaponAnchorObject.add(weaponDotOverlay);
        }

        const crewSprites: THREE.Sprite[] = [];
        if (crewMat && built.deckSlots) {
          for (const [dx, dy, dz] of built.deckSlots) {
            const sp = new THREE.Sprite(crewMat);
            sp.center.set(0.5, 0.0);
            sp.position.set(dx, dy, dz);
            sp.scale.set(0.36, 0.54, 1);
            sp.userData.excludeFromBounds = true;
            built.group.add(sp);
            crewSprites.push(sp);
          }
        }

        const turntablePivot = new THREE.Group();
        turntablePivot.add(built.group);
        stageGroup.add(turntablePivot);

        return {
          descriptor: desc,
          group: built.group,
          turntablePivot,
          arrowOverlay,
          anchorsOverlay,
          weaponDotOverlay,
          crewSprites,
          animateAt: built.animateAt,
          phase: idx * 1.25,
          size,
        };
      });

      updateVisibility();
      updateModeAndAutoFrame(false);
    };

    const updateVisibility = () => {
      const { showArrows: arrows, showAnchors: anchors, showCrew: crew } = stateRef.current;
      for (const s of slots) {
        s.arrowOverlay.visible = arrows;
        s.anchorsOverlay.visible = anchors;
        if (s.weaponDotOverlay) {
          s.weaponDotOverlay.visible = anchors;
        }
        for (const sp of s.crewSprites) {
          sp.visible = crew;
        }
      }
    };

    const updateModeAndAutoFrame = (resetOrbitAngle = true) => {
      if (slots.length === 0) return;
      const view = stateRef.current.selectedView;
      const isSolo = typeof view === 'number';

      soloRefGrid.visible = isSolo;

      const visibleRoots: THREE.Object3D[] = [];
      if (isSolo) {
        const activeIdx = Math.max(0, Math.min(slots.length - 1, view));
        slots.forEach((s, idx) => {
          const isActive = idx === activeIdx;
          s.turntablePivot.visible = isActive;
          s.turntablePivot.position.set(0, 0, 0);
          s.turntablePivot.rotation.set(0, 0, 0);
          if (isActive) {
            visibleRoots.push(s.group);
            setSoloDimensions({
              l: Number(s.size.x.toFixed(1)),
              w: Number(s.size.z.toFixed(1)),
              h: Number(s.size.y.toFixed(1)),
            });
          }
        });
      } else {
        setSoloDimensions(null);
        // Generous grid spacing >= 1.85x longest asset dimension
        const spacing = computeGenerousGridSpacing(slots.map((s) => s.group));
        const half = spacing * 0.5;
        let gridOffsets: [number, number, number][];
        if (slots.length === 5) {
          gridOffsets = [
            [-spacing, 0, -spacing * 0.58],
            [0, 0, -spacing * 0.58],
            [spacing, 0, -spacing * 0.58],
            [-spacing * 0.55, 0, spacing * 0.58],
            [spacing * 0.55, 0, spacing * 0.58],
          ];
        } else if (domain === 'air') {
          gridOffsets = [
            [-half, half * 0.58, -1.0],
            [half, half * 0.58, -1.0],
            [-half, -half * 0.52, 1.0],
            [half, -half * 0.52, 1.0],
          ];
        } else {
          gridOffsets = [
            [-half, 0, -half * 0.85],
            [half, 0, -half * 0.85],
            [-half, 0, half * 0.85],
            [half, 0, half * 0.85],
          ];
        }

        slots.forEach((s, idx) => {
          s.turntablePivot.visible = true;
          s.turntablePivot.rotation.set(0, 0, 0);
          const [gx, gy, gz] = gridOffsets[idx] ?? [0, 0, 0];
          s.turntablePivot.position.set(gx, gy, gz);
          visibleRoots.push(s.group);
        });
      }

      const frame = computeAutoFrameCamera(visibleRoots, camera.aspect, camera.fov);
      currentFrameInfo = frame;

      controls.target.copy(frame.center);
      controls.minDistance = frame.minDistance;
      controls.maxDistance = frame.maxDistance;

      if (resetOrbitAngle) {
        // Place camera at a flattering 3/4 elevated angle scaled strictly to computed auto-frame distance
        const dir = new THREE.Vector3(0.46, isSolo ? 0.38 : 0.48, 0.82).normalize();
        camera.position.copy(frame.center).addScaledVector(dir, frame.distance);
      } else {
        const offset = camera.position.clone().sub(controls.target);
        if (offset.lengthSq() < 1e-4) {
          offset.set(0.46, 0.42, 0.82).normalize();
        } else {
          offset.normalize();
        }
        camera.position.copy(frame.center).addScaledVector(
          offset,
          THREE.MathUtils.clamp(frame.distance, frame.minDistance, frame.maxDistance),
        );
      }
      controls.update();
    };

    const renderAt = (t: number) => {
      const { animateMotion: anim, turntablePlaying: turntable, selectedView: view } = stateRef.current;
      const isSolo = typeof view === 'number';

      if (domain === 'sea' && oceanPos && oceanBaseXZ && oceanGeo) {
        for (let i = 0; i < oceanPos.count; i++) {
          const x = oceanBaseXZ[i * 2];
          const z = oceanBaseXZ[i * 2 + 1];
          const y =
            Math.sin(x * 0.22 + t * 1.1) * 0.14 +
            Math.cos(z * 0.2 - t * 0.9) * 0.12;
          oceanPos.setY(i, y);
        }
        oceanPos.needsUpdate = true;
        oceanGeo.computeVertexNormals();
      }

      if (domain === 'air' && skyCanvas) {
        const skyCtx = skyCanvas.getContext('2d');
        if (skyCtx) {
          drawAirTacticalSkyBackdrop(skyCtx, skyCanvas.width, skyCanvas.height, t, !isSolo);
        }
      }

      slots.forEach((slot) => {
        if (!slot.turntablePivot.visible) return;
        if (isSolo && turntable) {
          // Slow deterministic turntable rotation in Solo view
          slot.turntablePivot.rotation.y = t * 0.38;
        }
        if (domain === 'sea') {
          slot.group.position.y = Math.sin(t * 1.35 + slot.phase) * 0.05;
          slot.group.rotation.x = Math.sin(t * 1.1 + slot.phase) * 0.022;
        } else if (domain === 'air') {
          slot.group.position.y = Math.sin(t * 1.45 + slot.phase) * 0.12;
          slot.group.rotation.z = Math.sin(t * 0.95 + slot.phase) * 0.04;
          slot.group.rotation.x = Math.sin(t * 1.1 + slot.phase) * 0.05;
        } else {
          // Ground assets remain strictly planted flush at y = 0
          slot.group.position.y = 0;
          slot.group.rotation.set(0, 0, 0);
        }
        slot.animateAt?.(t, anim);
      });

      controls.update();
      renderer.render(scene, camera);
    };

    const captureContactSheet = (): ContactSheetFrame[] => {
      const savedT = timeSec;
      const frames: ContactSheetFrame[] = [];
      for (const ts of CONTACT_SHEET_TIMESTAMPS) {
        renderAt(ts);
        if (domain === 'air' && skyCanvas) {
          // Composite 2D sky backdrop + transparent WebGL layer for clean air contact sheet captures
          const comp = document.createElement('canvas');
          comp.width = canvas.width;
          comp.height = canvas.height;
          const cctx = comp.getContext('2d');
          if (cctx) {
            cctx.drawImage(skyCanvas, 0, 0, comp.width, comp.height);
            cctx.drawImage(canvas, 0, 0, comp.width, comp.height);
            frames.push({ timeSec: ts, dataUrl: comp.toDataURL('image/png') });
            continue;
          }
        }
        frames.push({ timeSec: ts, dataUrl: canvas.toDataURL('image/png') });
      }
      renderAt(savedT);
      return frames;
    };

    const handleResize = () => {
      const rect = mount.getBoundingClientRect();
      const w = Math.max(240, Math.floor(rect.width));
      const h = Math.max(240, Math.floor(rect.height));
      const scale = isSoftwareGl ? 0.8 : 1;
      renderer.setSize(Math.floor(w * scale), Math.floor(h * scale), false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();

      if (skyCanvas) {
        skyCanvas.width = w;
        skyCanvas.height = h;
      }
      updateModeAndAutoFrame(false);
    };

    hooksRef.current = {
      rebuildAssets,
      updateModeAndAutoFrame,
      updateVisibility,
      captureContactSheet,
      handleResize,
    };

    rebuildAssets();
    handleResize();
    window.addEventListener('resize', handleResize);

    let cancelled = false;
    let rafId = 0;
    let timerId = 0;
    let lastPerf = performance.now();

    const gl2 = renderer.getContext() as WebGL2RenderingContext;
    const scheduleNext = (fn: () => void) => {
      if (cancelled) return;
      if (isSoftwareGl && typeof gl2.fenceSync === 'function') {
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl2.flush();
        const pollFence = () => {
          if (cancelled) {
            if (sync) gl2.deleteSync(sync);
            return;
          }
          if (!sync || gl2.clientWaitSync(sync, 0, 0) !== gl2.TIMEOUT_EXPIRED) {
            if (sync) gl2.deleteSync(sync);
            timerId = window.setTimeout(() => {
              rafId = window.requestAnimationFrame(fn);
            }, 80);
          } else {
            timerId = window.setTimeout(pollFence, 16);
          }
        };
        timerId = window.setTimeout(pollFence, 16);
      } else {
        rafId = window.requestAnimationFrame(fn);
      }
    };

    const tick = () => {
      if (cancelled) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0, (now - lastPerf) / 1000));
      lastPerf = now;

      if (stateRef.current.animateMotion || stateRef.current.turntablePlaying) {
        timeSec += dt;
      }
      renderAt(timeSec);
      scheduleNext(tick);
    };

    renderAt(0);
    scheduleNext(tick);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      for (const s of slots) {
        disposeSeaAssetGroup(s.turntablePivot);
      }
      skyGeo?.dispose();
      skyMat?.dispose();
      oceanGeo?.dispose();
      oceanMat?.dispose();
      groundGeo?.dispose();
      groundMat?.dispose();
      soloRefGrid.geometry.dispose();
      if (Array.isArray(soloRefGrid.material)) {
        soloRefGrid.material.forEach((m) => m.dispose());
      } else {
        soloRefGrid.material.dispose();
      }
      crewTex?.dispose();
      crewMat?.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (canvas.parentElement === mount) {
        mount.removeChild(canvas);
      }
      void currentFrameInfo;
    };
  }, [assets, domain]);

  const activePalette = CAMO_PRESETS[camo];
  const isSolo = typeof selectedView === 'number';
  const activeAsset = isSolo ? assets[selectedView] : null;

  const handleStepAsset = useCallback(
    (delta: -1 | 1) => {
      setSelectedView((prev) => {
        if (typeof prev !== 'number') return delta > 0 ? 0 : assets.length - 1;
        return (prev + delta + assets.length) % assets.length;
      });
    },
    [assets.length],
  );

  const handleToggleContactSheet = useCallback(() => {
    setContactFrames((prev) => {
      if (prev) return null;
      return hooksRef.current?.captureContactSheet() ?? [];
    });
  }, []);

  const soloSpecs = useMemo(() => {
    if (!activeAsset || !soloDimensions) return null;
    return {
      name: activeAsset.name,
      subtitle: activeAsset.subtitle,
      dims: `${soloDimensions.l} × ${soloDimensions.w} × ${soloDimensions.h}`,
      camoLabel: activePalette.label,
    };
  }, [activeAsset, soloDimensions, activePalette.label]);

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#071019] text-slate-100 select-none">
      {/* Top Preview Bar with View Selector, Camo, +X Arrows, 4-Frame Contact Sheet & Domain Controls */}
      <div className="z-20 flex flex-col gap-2 border-b border-slate-700/70 bg-[#0b1724] px-4 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold tracking-wider text-slate-100 uppercase">
              {title}
            </span>
            <span className="font-mono text-[11px] text-slate-400">
              {isSolo ? 'Solo Orbit · Turntable' : 'All Grid · Auto-Framed'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Compact View Selector Row: [All Grid] [Asset 1..4] + < Prev / Next > */}
            <div className="flex flex-wrap items-center gap-1 border border-slate-700/70 bg-[#08121c] p-0.5">
              <button
                type="button"
                onClick={() => setSelectedView('all')}
                className={`px-2 py-1 text-[11px] font-medium transition-colors ${
                  selectedView === 'all'
                    ? 'bg-sky-500/25 text-sky-200'
                    : 'text-slate-300 hover:bg-[#10202e] hover:text-white'
                }`}
              >
                All Grid
              </button>
              {assets.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedView(idx)}
                  className={`px-2 py-1 text-[11px] font-medium transition-colors ${
                    selectedView === idx
                      ? 'bg-amber-500/25 text-amber-200'
                      : 'text-slate-300 hover:bg-[#10202e] hover:text-white'
                  }`}
                >
                  {item.name}
                </button>
              ))}
              <span className="mx-0.5 h-3.5 w-px bg-slate-700/70" />
              <button
                type="button"
                onClick={() => handleStepAsset(-1)}
                className="flex items-center gap-0.5 px-1.5 py-1 text-[11px] text-slate-300 hover:bg-[#10202e] hover:text-white"
                title="Previous asset"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                onClick={() => handleStepAsset(1)}
                className="flex items-center gap-0.5 px-1.5 py-1 text-[11px] text-slate-300 hover:bg-[#10202e] hover:text-white"
                title="Next asset"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="flex items-center gap-1 border border-slate-700/80 bg-[#10202e] px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-slate-500 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
                Close
              </button>
            )}
          </div>
        </div>

        {/* Second compact toolbar row: Camo, Orientation, Anchors, 9:16 test frame, Contact Sheet, Animation */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 border border-slate-700/80 bg-[#10202e] px-2.5 py-1 text-xs text-slate-200">
              <span className="text-[11px] font-medium text-slate-400">Camo</span>
              <select
                value={camo}
                onChange={(e) => setCamo(e.target.value as CamoPresetId)}
                className="cursor-pointer bg-transparent font-medium text-amber-300 outline-none"
                aria-label="Select camo preset"
              >
                {CAMO_PRESET_ORDER.map((id) => (
                  <option key={id} value={id} className="bg-[#0b1724] text-slate-100">
                    {CAMO_PRESETS[id].label}
                  </option>
                ))}
              </select>
              <span
                className="inline-block h-2.5 w-2.5 border border-slate-900"
                style={{ backgroundColor: activePalette.hull }}
              />
            </label>

            <button
              type="button"
              onClick={() => setShowArrows((v) => !v)}
              className={`flex items-center gap-1.5 border px-2.5 py-1 text-xs font-medium transition-colors ${
                showArrows
                  ? 'border-amber-400/80 bg-amber-950/60 text-amber-200'
                  : 'border-slate-700/80 bg-[#10202e] text-slate-300 hover:border-slate-500 hover:text-white'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              +X Arrows
            </button>

            <button
              type="button"
              onClick={() => setShowAnchors((v) => !v)}
              className={`flex items-center gap-1.5 border px-2.5 py-1 text-xs font-medium transition-colors ${
                showAnchors
                  ? 'border-emerald-400/80 bg-emerald-950/60 text-emerald-200'
                  : 'border-slate-700/80 bg-[#10202e] text-slate-300 hover:border-slate-500 hover:text-white'
              }`}
              title="Show bow/nose, stern/tail, weaponAnchor, and deckSlots debug dots"
            >
              <Crosshair className="h-3.5 w-3.5" />
              Anchors / Slots
            </button>

            {(domain === 'sea' || domain === 'ground') && (
              <button
                type="button"
                onClick={() => setShowCrew((v) => !v)}
                className={`flex items-center gap-1.5 border px-2.5 py-1 text-xs font-medium transition-colors ${
                  showCrew
                    ? 'border-emerald-400/80 bg-emerald-950/60 text-emerald-200'
                    : 'border-slate-700/80 bg-[#10202e] text-slate-300 hover:border-slate-500 hover:text-white'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                2D Crew Sprites
              </button>
            )}

            {(domain === 'air' || domain === 'ground') && (
              <button
                type="button"
                onClick={() => setAnimateMotion((v) => !v)}
                className={`flex items-center gap-1.5 border px-2.5 py-1 text-xs font-medium transition-colors ${
                  animateMotion
                    ? 'border-sky-400/80 bg-sky-950/70 text-sky-200'
                    : 'border-slate-700/80 bg-[#10202e] text-slate-300 hover:border-slate-500 hover:text-white'
                }`}
              >
                {animateMotion ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {domain === 'air' ? 'Exhaust / Rotors' : 'Turret / Recoil / Radar'}
              </button>
            )}

            {extraControls}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSolo && (
              <button
                type="button"
                onClick={() => setTurntablePlaying((v) => !v)}
                className={`flex items-center gap-1.5 border px-2.5 py-1 text-xs font-medium transition-colors ${
                  turntablePlaying
                    ? 'border-sky-400/80 bg-sky-950/70 text-sky-200'
                    : 'border-slate-700/80 bg-[#10202e] text-slate-300 hover:border-slate-500 hover:text-white'
                }`}
              >
                <RotateCw className="h-3.5 w-3.5" />
                {turntablePlaying ? 'Turntable ON' : 'Turntable Paused'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setPortraitMode((v) => !v)}
              className={`flex items-center gap-1.5 border px-2.5 py-1 text-xs font-medium transition-colors ${
                portraitMode
                  ? 'border-cyan-400/80 bg-cyan-950/70 text-cyan-200'
                  : 'border-slate-700/80 bg-[#10202e] text-slate-300 hover:border-slate-500 hover:text-white'
              }`}
              title="Switch between full responsive frame and 9:16 vertical auto-frame preview"
            >
              <Smartphone className="h-3.5 w-3.5" />
              {portraitMode ? '9:16 Frame' : 'Auto Frame'}
            </button>

            <button
              type="button"
              onClick={handleToggleContactSheet}
              className={`flex items-center gap-1.5 border px-2.5 py-1 text-xs font-medium transition-colors ${
                contactFrames
                  ? 'border-sky-400/80 bg-sky-950/80 text-sky-200'
                  : 'border-slate-700/80 bg-[#10202e] text-slate-300 hover:border-slate-500 hover:text-white'
              }`}
              title="Render deterministic 4-frame contact sheet at t = 0s, 1s, 2s, 3s"
            >
              <Grid2x2 className="h-3.5 w-3.5" />
              4-Frame Sheet
            </button>
          </div>
        </div>
      </div>

      {/* Main Viewport Area (Responsive or Locked 9:16 Vertical Test Box) */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#060d14] p-2">
        <div
          className={`relative overflow-hidden border border-slate-700/60 bg-[#0b1724] ${
            portraitMode ? 'h-full max-h-full' : 'h-full w-full'
          }`}
          style={portraitMode ? { aspectRatio: '9 / 16' } : undefined}
        >
          {domain === 'air' && (
            <canvas
              ref={skyCanvasRef}
              className="pointer-events-none absolute inset-0 h-full w-full"
            />
          )}

          <div ref={mountRef} className="relative z-10 h-full w-full" />

          {webglError && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0b1724] p-6 text-center">
              <p className="text-sm text-amber-300">{webglError}</p>
            </div>
          )}

          {/* Minimal Corner Spec Label in Solo View */}
          {isSolo && soloSpecs && (
            <div className="pointer-events-auto absolute bottom-3 left-3 z-20 max-w-xs border border-slate-700/80 bg-[#0b1724]/92 px-3 py-2 shadow-xl">
              <div className="flex items-center justify-between gap-4">
                <span className="text-xs font-semibold text-slate-100">
                  {soloSpecs.name}
                </span>
                <span className="font-mono text-[10px] text-amber-300">
                  {soloSpecs.camoLabel}
                </span>
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                L × W × H: {soloSpecs.dims} · Drag to Orbit · Scroll/Pinch Zoom
              </div>
              <div className="mt-2 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowArrows((v) => !v)}
                  className={`border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                    showArrows
                      ? 'border-amber-400/80 bg-amber-950/60 text-amber-200'
                      : 'border-slate-700/80 bg-[#10202e] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  +X Arrow
                </button>
                <button
                  type="button"
                  onClick={() => setShowAnchors((v) => !v)}
                  className={`border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                    showAnchors
                      ? 'border-emerald-400/80 bg-emerald-950/60 text-emerald-200'
                      : 'border-slate-700/80 bg-[#10202e] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  Anchors / Slots
                </button>
              </div>
            </div>
          )}

          {/* Subtle Grid Spec Strip in All Grid View */}
          {!isSolo && (
            <div
              className={`pointer-events-none absolute right-3 bottom-3 left-3 z-20 grid grid-cols-2 gap-2 ${
                assets.length === 5 ? 'sm:grid-cols-5' : 'sm:grid-cols-4'
              }`}
            >
              {assets.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedView(idx)}
                  className="pointer-events-auto border border-slate-700/70 bg-[#0b1724]/90 px-2.5 py-1.5 text-left transition-colors hover:border-amber-400/70"
                >
                  <div className="text-[11px] font-semibold text-slate-100">
                    {item.name}
                  </div>
                  <div className="font-mono text-[10px] text-slate-400">
                    {item.subtitle}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 4-Frame Deterministic Contact Sheet Overlay */}
        {contactFrames && contactFrames.length > 0 && (
          <div className="absolute inset-3 z-30 flex flex-col border border-slate-600/80 bg-[#08121c]/96 p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-slate-700/70 pb-2">
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold tracking-wider text-sky-200 uppercase">
                  Deterministic 4-Frame Contact Sheet
                </span>
                <span className="font-mono text-[11px] text-slate-400">
                  {isSolo ? activeAsset?.name : 'All Grid'} · {activePalette.label}
                </span>
              </div>
              <button
                type="button"
                onClick={handleToggleContactSheet}
                className="flex items-center gap-1 border border-slate-700 bg-[#102030] px-2.5 py-1 text-xs text-slate-200 hover:border-slate-500 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
                Return to Viewer
              </button>
            </div>

            <div className="grid min-h-0 flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
              {contactFrames.map((frame) => (
                <div
                  key={frame.timeSec}
                  className="relative flex min-h-0 flex-col items-center justify-center overflow-hidden border border-slate-700/80 bg-[#0b1724] p-1.5"
                >
                  <img
                    src={frame.dataUrl}
                    alt={`Preview frame at t=${frame.timeSec}s`}
                    className="h-full max-h-full w-auto max-w-full object-contain"
                  />
                  <span className="absolute top-2.5 left-2.5 border border-slate-700/80 bg-[#0b1724]/95 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-300">
                    t = {frame.timeSec.toFixed(1)}s
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default DioramaAssetsPreviewViewer;

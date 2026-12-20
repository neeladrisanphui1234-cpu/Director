import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Anchor,
  Box,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clapperboard,
  Compass,
  Copy,
  Crosshair,
  Flame,
  Globe,
  Grid2x2,
  Layers,
  Orbit,
  Pause,
  Plane,
  Play,
  RotateCcw,
  RotateCw,
  Shield,
  SlidersHorizontal,
  Smartphone,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  ActionCameraMode,
  ActionSceneController,
  ActionTimelineEvent,
  createDioramaActionScene,
} from '../sim/dioramaActionComposer';
import { ActionEventType } from '../sim/dioramaActionBeats';
import {
  computeAutoFrameCamera,
  computeGenerousGridSpacing,
  computeSolidBoundingBox,
} from '../sim/dioramaAutoFrame';
import {
  ACTION_REGISTRY,
  ActionPresetId,
  BACKDROP_REGISTRY,
  CAMO_REGISTRY,
  CREW_CANONICAL_SCALE,
  createWorldFromRegistry,
  DEFAULT_IFF_FLAG_A,
  DEFAULT_IFF_FLAG_B,
  formatRegistryCountsBadge,
  getUnitsByDomain,
  RegisteredBackdropId,
  RegisteredTerrainId,
  RegisteredUnitInstance,
  RegistryWorldHandle,
  TERRAIN_REGISTRY,
  UNIT_REGISTRY,
  UnitDomain,
} from '../sim/dioramaRegistry';
import {
  CamoPresetId,
  DIORAMA_OCEAN_HEX,
  disposeSeaAssetGroup,
  Vec3Tuple,
} from '../sim/dioramaSeaAssets';
import {
  createOrbitalStarfieldPoints,
  ORBITAL_EARTH_ATMOSPHERE,
} from '../sim/dioramaSpaceAssets';
import {
  WORLD_TERRAIN_ATMOSPHERE,
  WorldAtmospherePreset,
} from '../sim/dioramaWorldAssets';
import StageLabPanel from './StageLabPanel';

export type PreviewShellTab = 'action' | 'sea' | 'air' | 'ground' | 'space' | 'world' | 'stagelab';
export type CameraSnapPreset = '3/4' | 'front' | 'side' | 'top' | 'low' | 'reset';

export interface DioramaPreviewShellProps {
  initialTab?: PreviewShellTab;
  initialPreset?: ActionPresetId;
  initialCamo?: CamoPresetId;
  onClose?: () => void;
}

export interface DioramaPreviewShellHandle {
  renderFrameAt: (t: number) => void;
  getEvents: () => ActionTimelineEvent[];
}

interface ContactSheetFrame {
  label: string;
  timeSec: number;
  dataUrl: string;
}

const SHELL_TABS: ReadonlyArray<{
  id: PreviewShellTab;
  label: string;
  Icon: React.FC<{ className?: string }>;
}> = [
  { id: 'action', label: 'Action', Icon: Clapperboard },
  { id: 'sea', label: 'Sea', Icon: Anchor },
  { id: 'air', label: 'Air', Icon: Plane },
  { id: 'ground', label: 'Ground', Icon: Shield },
  { id: 'space', label: 'Space', Icon: Orbit },
  { id: 'world', label: 'World', Icon: Globe },
  { id: 'stagelab', label: 'Stage Lab', Icon: Layers },
];

const ACTION_CAMERA_MODES: ReadonlyArray<{ id: ActionCameraMode; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: 'orbit', label: 'Orbit' },
  { id: 'chase', label: 'Chase' },
  { id: 'flyby', label: 'Flyby' },
  { id: 'topdown', label: 'Topdown' },
  { id: 'low_angle', label: 'Low Angle' },
  { id: 'manual', label: 'Manual' },
];

const EVENT_COLOR_MAP: Record<ActionEventType, { dot: string; text: string }> = {
  lock: { dot: 'bg-sky-400 border-sky-200', text: 'text-sky-200' },
  launch: { dot: 'bg-amber-400 border-amber-200', text: 'text-amber-200' },
  burst: { dot: 'bg-yellow-300 border-yellow-100', text: 'text-yellow-200' },
  flare: { dot: 'bg-cyan-300 border-cyan-100', text: 'text-cyan-200' },
  impact: { dot: 'bg-orange-400 border-orange-200', text: 'text-orange-200' },
  explosion: { dot: 'bg-red-500 border-red-200', text: 'text-red-200' },
  fire_start: { dot: 'bg-orange-500 border-amber-200', text: 'text-orange-200' },
};

const ASSET_CONTACT_TIMESTAMPS = [0, 1, 2, 3] as const;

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

function computeActionContactTimestamps(
  events: ActionTimelineEvent[],
  duration: number,
): Array<{ label: string; timeSec: number }> {
  const tOpen = 0.1;
  const launchEvt =
    events.find((e) => e.type === 'launch') ??
    events.find((e) => e.type === 'burst') ??
    events.find((e) => e.type === 'lock');
  const tLaunch = Math.max(0.25, Math.min(duration - 0.6, launchEvt?.t ?? duration * 0.25));

  const impactEvt =
    events.find((e) => e.type === 'impact') ??
    events.find((e) => e.type === 'explosion') ??
    events[events.length - 1];
  const rawImpact = impactEvt?.t ?? duration * 0.62;
  const tImpact = Math.max(tLaunch + 0.35, Math.min(duration - 0.05, rawImpact + 0.08));
  const tMid = (tLaunch + rawImpact) * 0.5;

  return [
    { label: '01 · Setup', timeSec: Number(tOpen.toFixed(2)) },
    { label: '02 · Launch', timeSec: Number(tLaunch.toFixed(2)) },
    { label: '03 · Mid-Flight', timeSec: Number(tMid.toFixed(2)) },
    { label: '04 · Impact', timeSec: Number(tImpact.toFixed(2)) },
  ];
}

let cachedCrewSilhouetteTex: THREE.CanvasTexture | null = null;
function getSharedCrewSilhouetteTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (cachedCrewSilhouetteTex) return cachedCrewSilhouetteTex;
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
    ctx.fillRect(35, 40, 26, 48);
    ctx.fillRect(37, 86, 9, 50);
    ctx.fillRect(50, 86, 9, 50);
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
  cachedCrewSilhouetteTex = tex;
  return tex;
}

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

  addDot(forwardAnchor, 0x38bdf8, dotGeo);
  addDot(aftAnchor, 0xf97316, dotGeo);
  if (weaponAnchor) {
    addDot(weaponAnchor, 0xf5b041, dotGeo);
  }
  for (const s of deckSlots) {
    addDot(s, 0x34d399, slotGeo);
  }
  return group;
}

export const DioramaPreviewShell = forwardRef<DioramaPreviewShellHandle, DioramaPreviewShellProps>(
  (
    {
      initialTab = 'action',
      initialPreset,
      initialCamo = 'naval_slate',
      onClose,
    },
    ref,
  ) => {
    const skyCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const mountRef = useRef<HTMLDivElement | null>(null);

    // Dynamic reads from dioramaRegistry.ts (zero hardcoded lists)
    const actionPresets = useMemo(() => Object.values(ACTION_REGISTRY), []);
    const camos = useMemo(() => Object.values(CAMO_REGISTRY), []);
    const terrains = useMemo(() => Object.values(TERRAIN_REGISTRY), []);
    const backdrops = useMemo(() => Object.values(BACKDROP_REGISTRY), []);
    const registryBadge = useMemo(() => formatRegistryCountsBadge(), []);

    const firstPreset = useMemo(() => {
      if (initialPreset && ACTION_REGISTRY[initialPreset]) return ACTION_REGISTRY[initialPreset];
      return actionPresets[0];
    }, [actionPresets, initialPreset]);

    const [activeTab, setActiveTab] = useState<PreviewShellTab>(initialTab);
    const [controlsExpanded, setControlsExpanded] = useState<boolean>(() =>
      typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
    );
    const [safeZoneVisible, setSafeZoneVisible] = useState<boolean>(false);
    const [portraitMode, setPortraitMode] = useState<boolean>(() =>
      typeof window !== 'undefined' ? window.innerWidth < 768 : false,
    );

    // Shared playback & camera state
    const [playing, setPlaying] = useState<boolean>(true);
    const [timeSec, setTimeSec] = useState<number>(0);
    const [webglError, setWebglError] = useState<string | null>(null);
    const [contactFrames, setContactFrames] = useState<ContactSheetFrame[] | null>(null);
    const [copiedEvents, setCopiedEvents] = useState<boolean>(false);

    // Action Tab state
    const [presetId, setPresetId] = useState<ActionPresetId>(firstPreset.id);
    const [camoA, setCamoA] = useState<CamoPresetId>(firstPreset.defaults.camoA);
    const [camoB, setCamoB] = useState<CamoPresetId>(firstPreset.defaults.camoB);
    const [actionTerrain, setActionTerrain] = useState<RegisteredTerrainId>(
      firstPreset.defaults.world.terrain,
    );
    const [actionBackdrop, setActionBackdrop] = useState<RegisteredBackdropId>(
      firstPreset.defaults.world.backdrop,
    );
    const [actionFireMode, setActionFireMode] = useState<boolean>(
      firstPreset.defaults.world.fireMode,
    );
    // Free Cam is ON by default across all tabs (unrestricted 360° orbit, pan, zoom 0.6x..12x, never snaps back)
    const [freeCam, setFreeCam] = useState<boolean>(true);
    const [fovDeg, setFovDeg] = useState<number>(firstPreset.defaults.camera?.fov ?? 42);
    const [actionCamMode, setActionCamMode] = useState<ActionCameraMode>(
      firstPreset.defaults.camera?.mode ?? 'auto',
    );
    const [duration, setDuration] = useState<number>(firstPreset.defaults.duration);
    const [events, setEvents] = useState<ActionTimelineEvent[]>([]);

    // Unit Tabs (Sea / Air / Ground / Space) state
    const [unitCamo, setUnitCamo] = useState<CamoPresetId>(initialCamo);
    const [selectedUnitView, setSelectedUnitView] = useState<'all' | number>('all');
    const [showArrows, setShowArrows] = useState<boolean>(false);
    const [showAnchors, setShowAnchors] = useState<boolean>(false);
    const [showCrew, setShowCrew] = useState<boolean>(true);
    const [turntablePlaying, setTurntablePlaying] = useState<boolean>(true);
    const [soloDimensions, setSoloDimensions] = useState<{
      l: number;
      w: number;
      h: number;
      role: string;
      scale: number;
    } | null>(null);

    // World Tab state
    const [worldTerrain, setWorldTerrain] = useState<RegisteredTerrainId>(
      terrains[0]?.id ?? 'ocean',
    );
    const [worldBackdrop, setWorldBackdrop] = useState<RegisteredBackdropId>(
      backdrops[0]?.id ?? 'open_sea',
    );
    const [worldFireMode, setWorldFireMode] = useState<boolean>(true);
    const [worldShowTestUnit, setWorldShowTestUnit] = useState<boolean>(true);
    const [worldInspectMode, setWorldInspectMode] = useState<
      'world' | 'terrain_solo' | 'backdrop_solo'
    >('world');

    const activeDomainUnits = useMemo(
      () =>
        activeTab === 'sea' ||
        activeTab === 'air' ||
        activeTab === 'ground' ||
        activeTab === 'space'
          ? getUnitsByDomain(activeTab)
          : [],
      [activeTab],
    );

    const stateRef = useRef({
      activeTab,
      playing,
      timeSec,
      portraitMode,
      presetId,
      camoA,
      camoB,
      actionTerrain,
      actionBackdrop,
      actionFireMode,
      freeCam,
      fovDeg,
      actionCamMode,
      unitCamo,
      selectedUnitView,
      showArrows,
      showAnchors,
      showCrew,
      turntablePlaying,
      worldTerrain,
      worldBackdrop,
      worldFireMode,
      worldShowTestUnit,
      worldInspectMode,
    });
    stateRef.current = {
      activeTab,
      playing,
      timeSec,
      portraitMode,
      presetId,
      camoA,
      camoB,
      actionTerrain,
      actionBackdrop,
      actionFireMode,
      freeCam,
      fovDeg,
      actionCamMode,
      unitCamo,
      selectedUnitView,
      showArrows,
      showAnchors,
      showCrew,
      turntablePlaying,
      worldTerrain,
      worldBackdrop,
      worldFireMode,
      worldShowTestUnit,
      worldInspectMode,
    };

    const runtimeRef = useRef<{
      rebuildCurrentTab: (resetCamera?: boolean, resetTime?: boolean) => void;
      updateUnitOverlays: () => void;
      reframeUnits: (resetOrbit?: boolean) => void;
      applySnapCamera: (snap: CameraSnapPreset) => void;
      applyFov: (nextFov: number) => void;
      seekTo: (t: number) => void;
      renderFrameAt: (t: number, forceActionCam?: boolean) => void;
      captureContactSheet: () => ContactSheetFrame[];
      handleResize: () => void;
    } | null>(null);

    useImperativeHandle(
      ref,
      () => ({
        renderFrameAt: (t: number) => runtimeRef.current?.renderFrameAt(t),
        getEvents: () => events,
      }),
      [events],
    );

    const selectActionPreset = useCallback((nextId: ActionPresetId) => {
      const entry = ACTION_REGISTRY[nextId];
      if (!entry) return;
      setPresetId(entry.id);
      setCamoA(entry.defaults.camoA);
      setCamoB(entry.defaults.camoB);
      setActionTerrain(entry.defaults.world.terrain);
      setActionBackdrop(entry.defaults.world.backdrop);
      setActionFireMode(entry.defaults.world.fireMode);
      setActionCamMode(entry.defaults.camera?.mode ?? 'auto');
      if (typeof entry.defaults.camera?.fov === 'number') {
        setFovDeg(entry.defaults.camera.fov);
      }
      setTimeSec(0);
      setContactFrames(null);
    }, []);

    // Trigger rebuilds cleanly without allocating duplicate WebGL contexts
    useEffect(() => {
      setContactFrames(null);
      if (
        activeTab === 'sea' ||
        activeTab === 'air' ||
        activeTab === 'ground' ||
        activeTab === 'space'
      ) {
        setSelectedUnitView('all');
      }
      runtimeRef.current?.rebuildCurrentTab(true, true);
    }, [activeTab]);

    useEffect(() => {
      if (activeTab === 'action') {
        runtimeRef.current?.rebuildCurrentTab(true, true);
      }
    }, [presetId]);

    useEffect(() => {
      if (activeTab === 'action') {
        runtimeRef.current?.rebuildCurrentTab(false, false);
      }
    }, [camoA, camoB, actionTerrain, actionBackdrop, actionFireMode]);

    useEffect(() => {
      if (
        activeTab === 'sea' ||
        activeTab === 'air' ||
        activeTab === 'ground' ||
        activeTab === 'space'
      ) {
        runtimeRef.current?.rebuildCurrentTab(false, false);
      }
    }, [unitCamo]);

    useEffect(() => {
      if (
        activeTab === 'sea' ||
        activeTab === 'air' ||
        activeTab === 'ground' ||
        activeTab === 'space'
      ) {
        runtimeRef.current?.reframeUnits(true);
      }
    }, [selectedUnitView]);

    useEffect(() => {
      if (
        activeTab === 'sea' ||
        activeTab === 'air' ||
        activeTab === 'ground' ||
        activeTab === 'space'
      ) {
        runtimeRef.current?.updateUnitOverlays();
      }
    }, [showArrows, showAnchors, showCrew]);

    useEffect(() => {
      runtimeRef.current?.applyFov(fovDeg);
    }, [fovDeg, freeCam, actionCamMode]);

    useEffect(() => {
      if (activeTab === 'world') {
        runtimeRef.current?.rebuildCurrentTab(false, false);
      }
    }, [worldTerrain, worldBackdrop, worldFireMode, worldShowTestUnit]);

    useEffect(() => {
      if (activeTab === 'world') {
        runtimeRef.current?.rebuildCurrentTab(true, false);
      }
    }, [worldInspectMode]);

    useEffect(() => {
      const id = window.requestAnimationFrame(() => {
        runtimeRef.current?.handleResize();
      });
      return () => window.cancelAnimationFrame(id);
    }, [portraitMode, controlsExpanded]);

    // Single persistent WebGL context across all 5 tabs with strict disposal on every switch
    useEffect(() => {
      const mount = mountRef.current;
      if (!mount) return;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          powerPreference: 'high-performance',
          alpha: true,
        });
      } catch {
        setWebglError('WebGL is unavailable in this browser context.');
        return;
      }

      const isSoftwareGl = detectSoftwareWebGL(renderer);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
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

      const handleContextLost = (ev: Event) => {
        ev.preventDefault();
        setWebglError('WebGL context lost. Reloading graphics context...');
      };
      const handleContextRestored = () => {
        setWebglError(null);
        rebuildCurrentTab(true, false);
      };
      canvas.addEventListener('webglcontextlost', handleContextLost);
      canvas.addEventListener('webglcontextrestored', handleContextRestored);

      const scene = new THREE.Scene();
      const initAtm = WORLD_TERRAIN_ATMOSPHERE.ocean;
      scene.background = new THREE.Color(initAtm.fogHex);
      scene.fog = new THREE.FogExp2(initAtm.fogHex, initAtm.fogDensity);

      const pmrem = new THREE.PMREMGenerator(renderer);
      const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.38;

      const camera = new THREE.PerspectiveCamera(stateRef.current.fovDeg, 16 / 9, 0.2, 500);

      const controls = new OrbitControls(camera, canvas);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.enablePan = true;
      controls.screenSpacePanning = true;
      controls.minPolarAngle = 0.01;
      controls.maxPolarAngle = Math.PI - 0.01;

      const hemi = new THREE.HemisphereLight(initAtm.hemiSkyHex, initAtm.hemiGroundHex, 1.05);
      scene.add(hemi);

      const key = new THREE.DirectionalLight(initAtm.keyHex, initAtm.keyIntensity);
      key.position.set(-18, 28, 20);
      scene.add(key);

      const rim = new THREE.DirectionalLight(0xa8dbf5, 1.28);
      rim.position.set(18, 11, -28);
      scene.add(rim);

      // Shared SkyDome (hidden on Air asset preview where 2D sky canvas draws behind transparent WebGL)
      const skyGeo = new THREE.SphereGeometry(260, 32, 20);
      const skyUniforms = {
        uTopColor: { value: new THREE.Color(initAtm.skyTopHex) },
        uMidColor: { value: new THREE.Color(initAtm.skyMidHex) },
        uHorizonColor: { value: new THREE.Color(initAtm.skyHorizonHex) },
        uGlowColor: { value: new THREE.Color(initAtm.horizonGlowHex ?? 0xd19b63) },
      };
      const skyMat = new THREE.ShaderMaterial({
        uniforms: skyUniforms,
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uTopColor;
          uniform vec3 uMidColor;
          uniform vec3 uHorizonColor;
          uniform vec3 uGlowColor;
          varying vec3 vDir;
          void main() {
            float h = clamp(vDir.y, 0.0, 1.0);
            vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.25, h));
            col = mix(col, uTopColor, smoothstep(0.22, 0.7, h));
            float rimBand = pow(1.0 - smoothstep(0.0, 0.16, h), 1.85);
            col = mix(col, uGlowColor, rimBand * 0.42);
            if (vDir.y < 0.0) {
              col = mix(uHorizonColor * 0.68, uTopColor * 0.75, clamp(-vDir.y * 2.4, 0.0, 1.0));
            }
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

      const soloRefGrid = new THREE.GridHelper(28, 28, 0x3b637c, 0x193344);
      soloRefGrid.userData.excludeFromBounds = true;
      if (Array.isArray(soloRefGrid.material)) {
        soloRefGrid.material.forEach((m) => {
          m.transparent = true;
          m.opacity = 0.28;
        });
      } else {
        soloRefGrid.material.transparent = true;
        soloRefGrid.material.opacity = 0.28;
      }
      soloRefGrid.visible = false;
      scene.add(soloRefGrid);

      // Active mode runtime holders (strictly disposed on every switch)
      const tabRoot = new THREE.Group();
      scene.add(tabRoot);

      let actionController: ActionSceneController | null = null;
      let worldHandle: RegistryWorldHandle | null = null;
      let worldTestUnit: RegisteredUnitInstance | null = null;

      interface UnitSlotRuntime {
        id: string;
        name: string;
        subtitle: string;
        role: string;
        canonicalScale: number;
        unit: RegisteredUnitInstance;
        turntablePivot: THREE.Group;
        arrowOverlay: THREE.Group;
        anchorsOverlay: THREE.Group;
        weaponDotOverlay: THREE.Mesh | null;
        crewSprites: THREE.Sprite[];
        phase: number;
        size: THREE.Vector3;
      }
      let unitSlots: UnitSlotRuntime[] = [];
      let unitEnvGroup: THREE.Group | null = null;
      let oceanGeo: THREE.PlaneGeometry | null = null;
      let oceanPos: THREE.BufferAttribute | null = null;
      let oceanBaseXZ: Float32Array | null = null;
      let unitCrewMat: THREE.SpriteMaterial | null = null;

      const focusSphere = new THREE.Sphere();
      const actionLookTarget = new THREE.Vector3();
      let localTime = 0;

      const applyAtmosphere = (atm: WorldAtmospherePreset, focusDist: number) => {
        skyUniforms.uTopColor.value.setHex(atm.skyTopHex);
        skyUniforms.uMidColor.value.setHex(atm.skyMidHex);
        skyUniforms.uHorizonColor.value.setHex(atm.skyHorizonHex);
        skyUniforms.uGlowColor.value.setHex(atm.horizonGlowHex ?? atm.skyHorizonHex);
        if (stateRef.current.activeTab === 'air') {
          scene.background = null;
          scene.fog = null;
          renderer.setClearColor(0x000000, 0);
        } else {
          renderer.setClearColor(atm.fogHex, 1);
          scene.background = new THREE.Color(atm.fogHex);
          scene.fog = new THREE.FogExp2(
            atm.fogHex,
            Math.min(atm.fogDensity, 0.62 / Math.max(30, focusDist)),
          );
        }
        hemi.color.setHex(atm.hemiSkyHex);
        hemi.groundColor.setHex(atm.hemiGroundHex);
        key.color.setHex(atm.keyHex);
        key.intensity = atm.keyIntensity;
      };

      const disposeCurrentTabResources = () => {
        if (actionController) {
          tabRoot.remove(actionController.sceneRoot);
          actionController.dispose();
          actionController = null;
        }
        if (worldHandle) {
          tabRoot.remove(worldHandle.group);
          worldHandle.dispose();
          worldHandle = null;
        }
        if (worldTestUnit) {
          tabRoot.remove(worldTestUnit.group);
          worldTestUnit.dispose();
          worldTestUnit = null;
        }
        for (const s of unitSlots) {
          tabRoot.remove(s.turntablePivot);
          s.unit.dispose();
          disposeSeaAssetGroup(s.turntablePivot);
        }
        unitSlots = [];
        if (unitEnvGroup) {
          tabRoot.remove(unitEnvGroup);
          disposeSeaAssetGroup(unitEnvGroup);
          unitEnvGroup = null;
        }
        oceanGeo = null;
        oceanPos = null;
        oceanBaseXZ = null;
        if (unitCrewMat) {
          unitCrewMat.dispose();
          unitCrewMat = null;
        }
      };

      const updateUnitOverlays = () => {
        const { showArrows: arrows, showAnchors: anchors, showCrew: crew } = stateRef.current;
        for (const s of unitSlots) {
          s.arrowOverlay.visible = arrows;
          s.anchorsOverlay.visible = anchors;
          if (s.weaponDotOverlay) s.weaponDotOverlay.visible = anchors;
          for (const sp of s.crewSprites) sp.visible = crew;
        }
      };

      const getVisibleFramingRoots = (): THREE.Object3D[] => {
        const s = stateRef.current;
        if (s.activeTab === 'world' && worldHandle) {
          const terrainChild = worldHandle.group.children[0];
          const backdropChild = worldHandle.group.children[1];
          const roots: THREE.Object3D[] = [];
          if (s.worldInspectMode === 'terrain_solo') {
            if (terrainChild) roots.push(terrainChild);
            if (worldTestUnit) roots.push(worldTestUnit.group);
          } else if (s.worldInspectMode === 'backdrop_solo') {
            if (backdropChild) roots.push(backdropChild);
          } else {
            if (terrainChild) roots.push(terrainChild);
            if (backdropChild) roots.push(backdropChild);
            if (worldTestUnit) roots.push(worldTestUnit.group);
          }
          return roots;
        }
        return unitSlots
          .filter((slot) => slot.turntablePivot.visible)
          .map((slot) => slot.unit.group);
      };

      const configureFreeOrbitLimits = (radius: number) => {
        const safeR = Math.max(0.5, radius);
        const free = stateRef.current.freeCam;
        controls.enablePan = true;
        controls.screenSpacePanning = true;
        controls.minPolarAngle = free ? 0.01 : 0.06;
        controls.maxPolarAngle = free ? Math.PI - 0.01 : Math.PI * 0.49;
        controls.minDistance = safeR * 0.6;
        controls.maxDistance = safeR * 12.0;
      };

      const reframeUnits = (resetOrbitAngle = true) => {
        if (unitSlots.length === 0) return;
        const { activeTab: tab, selectedUnitView: view } = stateRef.current;
        const isSolo = typeof view === 'number';
        soloRefGrid.visible = isSolo;
        soloRefGrid.position.y = tab === 'air' || tab === 'space' ? -1.25 : 0.015;

        const visibleRoots: THREE.Object3D[] = [];
        if (isSolo) {
          const activeIdx = Math.max(0, Math.min(unitSlots.length - 1, view));
          unitSlots.forEach((s, idx) => {
            const isActive = idx === activeIdx;
            s.turntablePivot.visible = isActive;
            s.turntablePivot.position.set(0, 0, 0);
            s.turntablePivot.rotation.set(0, 0, 0);
            if (isActive) {
              visibleRoots.push(s.unit.group);
              setSoloDimensions({
                l: Number(s.size.x.toFixed(1)),
                w: Number(s.size.z.toFixed(1)),
                h: Number(s.size.y.toFixed(1)),
                role: s.role,
                scale: s.canonicalScale,
              });
            }
          });
        } else {
          setSoloDimensions(null);
          const spacing = computeGenerousGridSpacing(unitSlots.map((s) => s.unit.group));
          const count = unitSlots.length;
          const cols = count <= 4 ? 2 : 3;
          const rows = Math.ceil(count / cols);

          unitSlots.forEach((s, idx) => {
            s.turntablePivot.visible = true;
            s.turntablePivot.rotation.set(0, 0, 0);
            const row = Math.floor(idx / cols);
            const col = idx % cols;
            const colsInThisRow = row === rows - 1 ? count - row * cols : cols;
            const gx = (col - (colsInThisRow - 1) * 0.5) * spacing;
            const gz = (row - (rows - 1) * 0.5) * spacing * 0.86;
            const gy =
              tab === 'air' || tab === 'space'
                ? ((row + col) % 2 === 0 ? 0.35 : -0.35) * spacing * 0.22
                : 0;
            s.turntablePivot.position.set(gx, gy, gz);
            visibleRoots.push(s.unit.group);
          });
        }

        const frame = computeAutoFrameCamera(visibleRoots, camera.aspect, camera.fov);
        configureFreeOrbitLimits(frame.radius);

        if (resetOrbitAngle) {
          controls.target.copy(frame.center);
          const dir = new THREE.Vector3(0.46, isSolo ? 0.38 : 0.48, 0.82).normalize();
          camera.position.copy(frame.center).addScaledVector(dir, frame.distance);
          controls.update();
        }
      };

      const applyFov = (nextFov: number) => {
        const clamped = Math.max(25, Math.min(75, nextFov));
        if (Math.abs(camera.fov - clamped) > 0.05) {
          camera.fov = clamped;
          camera.updateProjectionMatrix();
        }
        renderFrameAt(localTime);
      };

      const applySnapCamera = (snap: CameraSnapPreset) => {
        const s = stateRef.current;
        if (snap === 'reset') {
          const defaultFov =
            s.activeTab === 'action'
              ? (ACTION_REGISTRY[s.presetId]?.defaults.camera?.fov ?? 42)
              : 42;
          setFovDeg(defaultFov);
          camera.fov = defaultFov;
          camera.updateProjectionMatrix();
        }

        let center = new THREE.Vector3();
        let distance = 16;
        let radius = 8;

        if (s.activeTab === 'action' && actionController) {
          actionController.getCameraFocusSphere(focusSphere);
          center.copy(focusSphere.center);
          radius = focusSphere.radius;
          const rawAspect = Number.isFinite(camera.aspect) && camera.aspect > 0 ? camera.aspect : 9 / 16;
          const safeAspect = Math.max(0.25, rawAspect);
          const safeFov = Number.isFinite(camera.fov) ? camera.fov : 42;
          const fovRad = THREE.MathUtils.degToRad(safeFov);
          const hFovRad = 2 * Math.atan(Math.tan(fovRad * 0.5) * safeAspect);
          const eff = safeAspect < 1 ? Math.min(fovRad, hFovRad) : fovRad;
          distance = (radius / Math.sin(eff * 0.5)) * (safeAspect < 1 ? 1.65 : 1.45);
        } else {
          const roots = getVisibleFramingRoots();
          const frame = computeAutoFrameCamera(roots, camera.aspect, camera.fov);
          center.copy(frame.center);
          radius = frame.radius;
          distance = frame.distance;
        }

        const dir = new THREE.Vector3(0.46, 0.38, 0.82);
        let distScale = 1.0;
        if (snap === 'front') {
          dir.set(1.0, 0.14, 0.05);
        } else if (snap === 'side') {
          dir.set(0.0, 0.15, 1.0);
        } else if (snap === 'top') {
          dir.set(0.01, 1.0, 0.04);
        } else if (snap === 'low') {
          dir.set(0.58, 0.06, 0.81);
          distScale = 0.86;
        } else if (snap === '3/4' || snap === 'reset') {
          dir.set(0.46, 0.38, 0.82);
        }
        dir.normalize();

        setFreeCam(true);
        stateRef.current.freeCam = true;
        configureFreeOrbitLimits(radius);
        controls.target.copy(center);
        camera.position
          .copy(center)
          .addScaledVector(
            dir,
            THREE.MathUtils.clamp(distance * distScale, radius * 0.6, radius * 12.0),
          );
        controls.update();
        renderFrameAt(localTime);
      };

      const renderFrameAt = (t: number, forceActionCam?: boolean) => {
        const s = stateRef.current;

        if (s.activeTab === 'action' && actionController) {
          const clamped = Math.max(0, Math.min(actionController.getDuration(), t));
          actionController.update(clamped);
          actionController.getCameraFocusSphere(focusSphere);

          const useScriptedCam = forceActionCam === true || !s.freeCam;
          controls.enabled = !useScriptedCam;
          configureFreeOrbitLimits(focusSphere.radius);

          if (useScriptedCam) {
            actionController.evaluateActionCamera(
              camera,
              clamped,
              camera.aspect,
              {
                mode: s.actionCamMode,
                fov: s.fovDeg,
              },
              actionLookTarget,
            );
            if (forceActionCam !== true) {
              controls.target.copy(actionLookTarget);
            }
          } else {
            // Never overwrite controls.target or camera.position while Free Cam is active!
            controls.update();
          }

          const camDist = camera.position.distanceTo(focusSphere.center);
          applyAtmosphere(actionController.getAtmosphere(), camDist);
          renderer.render(scene, camera);
          return;
        }

        if (
          (s.activeTab === 'sea' ||
            s.activeTab === 'air' ||
            s.activeTab === 'ground' ||
            s.activeTab === 'space') &&
          unitSlots.length > 0
        ) {
          const isSolo = typeof s.selectedUnitView === 'number';
          controls.enabled = true;

          if (s.activeTab === 'sea' && oceanPos && oceanBaseXZ && oceanGeo) {
            for (let i = 0; i < oceanPos.count; i++) {
              const x = oceanBaseXZ[i * 2];
              const z = oceanBaseXZ[i * 2 + 1];
              oceanPos.setY(
                i,
                Math.sin(x * 0.22 + t * 1.1) * 0.14 + Math.cos(z * 0.2 - t * 0.9) * 0.12,
              );
            }
            oceanPos.needsUpdate = true;
            oceanGeo.computeVertexNormals();
          }

          const activeSkyCanvas = skyCanvasRef.current;
          if (s.activeTab === 'air' && activeSkyCanvas) {
            const cw = Math.max(200, activeSkyCanvas.clientWidth || mount.clientWidth || 360);
            const ch = Math.max(200, activeSkyCanvas.clientHeight || mount.clientHeight || 640);
            if (activeSkyCanvas.width !== cw || activeSkyCanvas.height !== ch) {
              activeSkyCanvas.width = cw;
              activeSkyCanvas.height = ch;
            }
            const skyCtx = activeSkyCanvas.getContext('2d');
            if (skyCtx) {
              drawAirTacticalSkyBackdrop(
                skyCtx,
                activeSkyCanvas.width,
                activeSkyCanvas.height,
                t,
                !isSolo,
              );
            }
          }

          unitSlots.forEach((slot) => {
            if (!slot.turntablePivot.visible) return;
            if (isSolo && s.turntablePlaying) {
              slot.turntablePivot.rotation.y = t * 0.38;
            }
            if (s.activeTab === 'sea') {
              slot.unit.group.position.y = Math.sin(t * 1.35 + slot.phase) * 0.05;
              slot.unit.group.rotation.x = Math.sin(t * 1.1 + slot.phase) * 0.022;
            } else if (s.activeTab === 'air') {
              slot.unit.group.position.y = Math.sin(t * 1.45 + slot.phase) * 0.12;
              slot.unit.group.rotation.z = Math.sin(t * 0.95 + slot.phase) * 0.04;
              slot.unit.group.rotation.x = Math.sin(t * 1.1 + slot.phase) * 0.05;
            } else if (s.activeTab === 'space') {
              slot.unit.group.position.y = Math.sin(t * 0.85 + slot.phase) * 0.09;
              slot.unit.group.rotation.z = Math.sin(t * 0.5 + slot.phase) * 0.03;
            } else {
              slot.unit.group.position.y = 0;
              slot.unit.group.rotation.set(0, 0, 0);
            }
            slot.unit.animateAt(t, s.playing);
          });

          controls.update();
          const atm =
            s.activeTab === 'space'
              ? ORBITAL_EARTH_ATMOSPHERE
              : WORLD_TERRAIN_ATMOSPHERE.ocean;
          applyAtmosphere(atm, camera.position.distanceTo(controls.target));
          renderer.render(scene, camera);
          return;
        }

        if (s.activeTab === 'world' && worldHandle) {
          controls.enabled = true;
          const animT = s.playing ? t : 0;
          worldHandle.update(animT);
          if (worldTestUnit && worldTestUnit.group.visible) {
            worldTestUnit.animateAt(animT, s.playing);
            if (worldTestUnit.domain === 'sea') {
              worldTestUnit.group.position.y = Math.sin(animT * 1.35) * 0.04;
              worldTestUnit.group.rotation.x = Math.sin(animT * 1.1) * 0.018;
            }
          }
          controls.update();
          const atm =
            s.worldInspectMode === 'backdrop_solo'
              ? worldHandle.getBackdropType() === 'orbital_earth'
                ? ORBITAL_EARTH_ATMOSPHERE
                : WORLD_TERRAIN_ATMOSPHERE.ocean
              : worldHandle.getAtmosphere();
          applyAtmosphere(atm, camera.position.distanceTo(controls.target));
          renderer.render(scene, camera);
        }
      };

      const rebuildCurrentTab = (resetCamera = true, resetTime = false) => {
        disposeCurrentTabResources();
        const s = stateRef.current;

        if (resetTime) {
          localTime = 0;
          setTimeSec(0);
        }

        if (s.activeTab === 'action') {
          skyDome.visible = true;
          soloRefGrid.visible = false;

          actionController = createDioramaActionScene({
            actionPreset: s.presetId,
            world: {
              terrain: s.actionTerrain,
              backdrop: s.actionBackdrop,
              fireMode: s.actionFireMode,
            },
            camera: {
              mode: s.actionCamMode,
              fov: s.fovDeg,
            },
            camoA: s.camoA,
            camoB: s.camoB,
            flagA: DEFAULT_IFF_FLAG_A,
            flagB: DEFAULT_IFF_FLAG_B,
          });
          tabRoot.add(actionController.sceneRoot);

          const nextDur = actionController.getDuration();
          setDuration(nextDur);
          setEvents(actionController.getEvents());
          localTime = Math.min(localTime, nextDur);

          actionController.update(localTime);
          actionController.getCameraFocusSphere(focusSphere);
          configureFreeOrbitLimits(focusSphere.radius);
          if (resetCamera || !s.freeCam) {
            actionController.evaluateActionCamera(
              camera,
              localTime,
              camera.aspect,
              {
                mode: s.actionCamMode,
                fov: s.fovDeg,
              },
              actionLookTarget,
            );
            controls.target.copy(actionLookTarget);
            controls.update();
          }
          renderFrameAt(localTime);
          return;
        }

        if (
          s.activeTab === 'sea' ||
          s.activeTab === 'air' ||
          s.activeTab === 'ground' ||
          s.activeTab === 'space'
        ) {
          const domain = s.activeTab as UnitDomain;
          skyDome.visible = domain !== 'air';

          unitEnvGroup = new THREE.Group();
          unitEnvGroup.userData.excludeFromBounds = true;
          tabRoot.add(unitEnvGroup);

          if (domain === 'sea') {
            oceanGeo = new THREE.PlaneGeometry(320, 320, 96, 96);
            oceanGeo.rotateX(-Math.PI / 2);
            oceanPos = oceanGeo.attributes.position as THREE.BufferAttribute;
            oceanBaseXZ = new Float32Array(oceanPos.count * 2);
            for (let i = 0; i < oceanPos.count; i++) {
              oceanBaseXZ[i * 2] = oceanPos.getX(i);
              oceanBaseXZ[i * 2 + 1] = oceanPos.getZ(i);
            }
            const oceanMat = new THREE.MeshStandardMaterial({
              color: DIORAMA_OCEAN_HEX,
              roughness: 0.86,
              metalness: 0.08,
              flatShading: true,
            });
            const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
            oceanMesh.userData.excludeFromBounds = true;
            unitEnvGroup.add(oceanMesh);
          } else if (domain === 'ground') {
            const groundGeo = new THREE.PlaneGeometry(320, 320, 64, 64);
            groundGeo.rotateX(-Math.PI / 2);
            const posAttr = groundGeo.attributes.position as THREE.BufferAttribute;
            for (let i = 0; i < posAttr.count; i++) {
              const gx = posAttr.getX(i);
              const gz = posAttr.getZ(i);
              const dist = Math.hypot(gx, gz);
              const hillBlend = Math.max(0, Math.min(1, (dist - 24) / 36));
              const relief =
                hillBlend *
                (Math.sin(gx * 0.09 + 0.6) * Math.cos(gz * 0.08 - 0.4) * 1.9 +
                  Math.sin((gx + gz) * 0.05) * 1.1);
              posAttr.setY(i, -0.008 + Math.max(0, relief));
            }
            groundGeo.computeVertexNormals();
            const groundMat = new THREE.MeshStandardMaterial({
              color: 0x192833,
              roughness: 0.94,
              metalness: 0.04,
              flatShading: true,
            });
            const groundMesh = new THREE.Mesh(groundGeo, groundMat);
            groundMesh.userData.excludeFromBounds = true;
            unitEnvGroup.add(groundMesh);
          } else if (domain === 'space') {
            const stars = createOrbitalStarfieldPoints(480, 105, 165, 7701);
            unitEnvGroup.add(stars);
          }

          const crewTex =
            domain === 'sea' || domain === 'ground' ? getSharedCrewSilhouetteTexture() : null;
          unitCrewMat = crewTex
            ? new THREE.SpriteMaterial({
                map: crewTex,
                transparent: true,
                depthWrite: false,
              })
            : null;

          const entries = getUnitsByDomain(domain);
          unitSlots = entries.map((entry, idx) => {
            const unit = entry.create(s.unitCamo, {
              flagColor: entry.role === 'target' ? DEFAULT_IFF_FLAG_B : DEFAULT_IFF_FLAG_A,
              useCanonicalScale: true,
            });
            const box = computeSolidBoundingBox(unit.group);
            const size = box.getSize(new THREE.Vector3());
            const longest = Math.max(size.x, size.y, size.z);

            const arrowOverlay = createForwardArrowOverlay(longest, size.y * 0.52 + 0.55);
            unit.group.add(arrowOverlay);

            const anchorsOverlay = createAnchorsDebugOverlay(
              unit.forwardAnchor,
              unit.aftAnchor,
              unit.weaponAnchorObject ? null : unit.weaponAnchor,
              unit.deckSlots,
            );
            unit.group.add(anchorsOverlay);

            let weaponDotOverlay: THREE.Mesh | null = null;
            if (unit.weaponAnchorObject) {
              const wDotGeo = new THREE.SphereGeometry(0.12, 10, 8);
              const wDotMat = new THREE.MeshBasicMaterial({
                color: 0xf5b041,
                depthTest: false,
                fog: false,
              });
              weaponDotOverlay = new THREE.Mesh(wDotGeo, wDotMat);
              weaponDotOverlay.userData.excludeFromBounds = true;
              weaponDotOverlay.renderOrder = 22;
              unit.weaponAnchorObject.add(weaponDotOverlay);
            }

            const crewSprites: THREE.Sprite[] = [];
            if (unitCrewMat && !unit.noHumanCrew && unit.deckSlots.length > 0) {
              for (const [dx, dy, dz] of unit.deckSlots) {
                const sp = new THREE.Sprite(unitCrewMat);
                sp.center.set(0.5, 0.0);
                sp.position.set(dx, dy, dz);
                sp.scale.set(CREW_CANONICAL_SCALE * 0.9, CREW_CANONICAL_SCALE * 1.35, 1);
                sp.userData.excludeFromBounds = true;
                unit.group.add(sp);
                crewSprites.push(sp);
              }
            }

            const turntablePivot = new THREE.Group();
            turntablePivot.add(unit.group);
            tabRoot.add(turntablePivot);

            return {
              id: entry.id,
              name: entry.name,
              subtitle: entry.subtitle,
              role: entry.role,
              canonicalScale: entry.canonicalScale,
              unit,
              turntablePivot,
              arrowOverlay,
              anchorsOverlay,
              weaponDotOverlay,
              crewSprites,
              phase: idx * 1.25,
              size,
            };
          });

          updateUnitOverlays();
          reframeUnits(resetCamera);
          renderFrameAt(localTime);
          return;
        }

        // World tab
        skyDome.visible = true;
        worldHandle = createWorldFromRegistry({
          terrain: s.worldTerrain,
          backdrop: s.worldBackdrop,
          fireMode: s.worldFireMode,
        });
        tabRoot.add(worldHandle.group);

        const terrainChild = worldHandle.group.children[0];
        const backdropChild = worldHandle.group.children[1];
        if (terrainChild) terrainChild.visible = s.worldInspectMode !== 'backdrop_solo';
        if (backdropChild) backdropChild.visible = s.worldInspectMode !== 'terrain_solo';

        soloRefGrid.visible = s.worldInspectMode !== 'world';
        soloRefGrid.position.y = s.worldTerrain === 'orbital_earth' ? -1.25 : 0.015;

        const wantUnit = s.worldShowTestUnit && s.worldInspectMode !== 'backdrop_solo';
        if (wantUnit) {
          const sampleUnitId =
            s.worldTerrain === 'ocean'
              ? 'frigate'
              : s.worldTerrain === 'orbital_earth'
                ? 'recon_satellite'
                : 'tank';
          const terrainCamoMap: Record<string, CamoPresetId> = {
            ocean: 'naval_slate',
            desert_dunes: 'desert_tan',
            snow_ridges: 'snow_arctic',
            runway_tarmac: 'urban_grey',
            muddy_plains: 'olive_drab',
            orbital_earth: 'snow_arctic',
          };
          const createdUnit = UNIT_REGISTRY[sampleUnitId].create(
            terrainCamoMap[s.worldTerrain] ?? 'naval_slate',
            {
              flagColor: DEFAULT_IFF_FLAG_A,
              iffSide: 'A',
              useCanonicalScale: true,
            },
          );
          worldTestUnit = createdUnit;
          tabRoot.add(createdUnit.group);
        }

        const visibleRoots = getVisibleFramingRoots();
        const frame = computeAutoFrameCamera(visibleRoots, camera.aspect, camera.fov);
        configureFreeOrbitLimits(frame.radius);

        if (resetCamera) {
          controls.target.copy(frame.center);
          const dir =
            s.worldInspectMode === 'backdrop_solo'
              ? new THREE.Vector3(0.24, 0.28, 0.93).normalize()
              : new THREE.Vector3(0.42, 0.34, 0.84).normalize();
          camera.position.copy(frame.center).addScaledVector(dir, frame.distance);
          controls.update();
        }
        renderFrameAt(localTime);
      };

      const seekTo = (t: number) => {
        const maxDur = actionController ? actionController.getDuration() : 10;
        localTime = Math.max(0, Math.min(maxDur, t));
        stateRef.current.timeSec = localTime;
        setTimeSec(localTime);
        renderFrameAt(localTime);
      };

      const captureContactSheet = (): ContactSheetFrame[] => {
        const savedT = localTime;
        const frames: ContactSheetFrame[] = [];
        const s = stateRef.current;

        if (s.activeTab === 'action' && actionController) {
          const beats = computeActionContactTimestamps(
            actionController.getEvents(),
            actionController.getDuration(),
          );
          for (const b of beats) {
            renderFrameAt(b.timeSec, true);
            frames.push({
              label: b.label,
              timeSec: b.timeSec,
              dataUrl: canvas.toDataURL('image/png'),
            });
          }
        } else {
          for (const ts of ASSET_CONTACT_TIMESTAMPS) {
            renderFrameAt(ts);
            const activeSkyCanvas = skyCanvasRef.current;
            if (s.activeTab === 'air' && activeSkyCanvas) {
              const comp = document.createElement('canvas');
              comp.width = canvas.width;
              comp.height = canvas.height;
              const cctx = comp.getContext('2d');
              if (cctx) {
                cctx.drawImage(activeSkyCanvas, 0, 0, comp.width, comp.height);
                cctx.drawImage(canvas, 0, 0, comp.width, comp.height);
                frames.push({
                  label: `Frame ${ts + 1}`,
                  timeSec: ts,
                  dataUrl: comp.toDataURL('image/png'),
                });
                continue;
              }
            }
            frames.push({
              label: `Frame ${ts + 1}`,
              timeSec: ts,
              dataUrl: canvas.toDataURL('image/png'),
            });
          }
        }

        renderFrameAt(savedT);
        return frames;
      };

      const syncViewportSize = () => {
        const rect = mount.getBoundingClientRect();
        const w = Math.max(200, Math.floor(rect.width) || 360);
        const h = Math.max(200, Math.floor(rect.height) || 640);
        const scale = isSoftwareGl ? 0.8 : 1;
        renderer.setSize(Math.floor(w * scale), Math.floor(h * scale), false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();

        const activeSkyCanvas = skyCanvasRef.current;
        if (activeSkyCanvas) {
          activeSkyCanvas.width = w;
          activeSkyCanvas.height = h;
        }
      };

      const handleResize = () => {
        syncViewportSize();
        // Only reframe automatically if Free Cam is NOT active (never snap user camera back)
        if (
          !stateRef.current.freeCam &&
          (stateRef.current.activeTab === 'sea' ||
            stateRef.current.activeTab === 'air' ||
            stateRef.current.activeTab === 'ground' ||
            stateRef.current.activeTab === 'space')
        ) {
          reframeUnits(false);
        }
        renderFrameAt(localTime);
      };

      runtimeRef.current = {
        rebuildCurrentTab,
        updateUnitOverlays,
        reframeUnits,
        applySnapCamera,
        applyFov,
        seekTo,
        renderFrameAt,
        captureContactSheet,
        handleResize,
      };

      // Expose deterministic offline 60fps capture hook
      (window as unknown as Record<string, unknown>).__dioramaStudio = {
        renderFrameAt: (t: number) => renderFrameAt(t, true),
        getEvents: () => actionController?.getEvents() ?? [],
        getRegistryBadge: () => formatRegistryCountsBadge(),
      };

      // Size renderer & camera aspect BEFORE initial framing so 9:16 portrait frames accurately on mount
      syncViewportSize();
      rebuildCurrentTab(true, true);
      window.addEventListener('resize', handleResize);
      const resizeObserver =
        typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => handleResize()) : null;
      resizeObserver?.observe(mount);

      let cancelled = false;
      let rafId = 0;
      let timerId = 0;
      let lastPerf = performance.now();
      let lastHudSyncPerf = 0;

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

        const s = stateRef.current;
        if (s.playing || (s.activeTab !== 'action' && s.activeTab !== 'world' && s.turntablePlaying)) {
          if (s.activeTab === 'action' && actionController && s.playing) {
            const dur = actionController.getDuration();
            localTime = (localTime + dt) % dur;
            if (now - lastHudSyncPerf > 45) {
              lastHudSyncPerf = now;
              setTimeSec(localTime);
            }
          } else if (s.playing || s.turntablePlaying) {
            localTime += dt;
          }
        }

        renderFrameAt(localTime);
        scheduleNext(tick);
      };

      scheduleNext(tick);

      return () => {
        cancelled = true;
        window.cancelAnimationFrame(rafId);
        window.clearTimeout(timerId);
        resizeObserver?.disconnect();
        window.removeEventListener('resize', handleResize);
        canvas.removeEventListener('webglcontextlost', handleContextLost);
        canvas.removeEventListener('webglcontextrestored', handleContextRestored);
        delete (window as unknown as Record<string, unknown>).__dioramaStudio;
        controls.dispose();
        disposeCurrentTabResources();
        skyGeo.dispose();
        skyMat.dispose();
        soloRefGrid.geometry.dispose();
        if (Array.isArray(soloRefGrid.material)) {
          soloRefGrid.material.forEach((m) => m.dispose());
        } else {
          soloRefGrid.material.dispose();
        }
        envRT.dispose();
        pmrem.dispose();
        renderer.dispose();
        if (canvas.parentElement === mount) {
          mount.removeChild(canvas);
        }
      };
    }, []);

    const handleScrub = useCallback((nextT: number) => {
      setPlaying(false);
      runtimeRef.current?.seekTo(nextT);
    }, []);

    const handlePrevNext = useCallback(
      (delta: -1 | 1) => {
        if (activeTab === 'action') {
          const idx = actionPresets.findIndex((p) => p.id === presetId);
          const next = actionPresets[(idx + delta + actionPresets.length) % actionPresets.length];
          if (next) selectActionPreset(next.id);
          return;
        }
        if (activeTab === 'world') {
          if (worldInspectMode === 'backdrop_solo') {
            const idx = backdrops.findIndex((b) => b.id === worldBackdrop);
            const next = backdrops[(idx + delta + backdrops.length) % backdrops.length];
            if (next) setWorldBackdrop(next.id);
          } else {
            const idx = terrains.findIndex((t) => t.id === worldTerrain);
            const next = terrains[(idx + delta + terrains.length) % terrains.length];
            if (next) setWorldTerrain(next.id);
          }
          return;
        }
        const len = activeDomainUnits.length;
        if (len === 0) return;
        setSelectedUnitView((prev) => {
          if (typeof prev !== 'number') return delta > 0 ? 0 : len - 1;
          return (prev + delta + len) % len;
        });
      },
      [
        activeTab,
        actionPresets,
        presetId,
        selectActionPreset,
        worldInspectMode,
        backdrops,
        worldBackdrop,
        terrains,
        worldTerrain,
        activeDomainUnits.length,
      ],
    );

    const handleToggleContactSheet = useCallback(() => {
      setContactFrames((prev) => {
        if (prev) return null;
        return runtimeRef.current?.captureContactSheet() ?? [];
      });
    }, []);

    const handleCopyEventsJson = useCallback(async () => {
      const json = JSON.stringify(events, null, 2);
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(json);
        } else {
          const ta = document.createElement('textarea');
          ta.value = json;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
        }
        setCopiedEvents(true);
        window.setTimeout(() => setCopiedEvents(false), 1800);
      } catch {
        setCopiedEvents(false);
      }
    }, [events]);

    const activePresetMeta = ACTION_REGISTRY[presetId] ?? firstPreset;
    const isUnitDomainTab =
      activeTab === 'sea' ||
      activeTab === 'air' ||
      activeTab === 'ground' ||
      activeTab === 'space';
    const isSoloUnit = isUnitDomainTab && typeof selectedUnitView === 'number';
    const activeUnitMeta = isSoloUnit ? activeDomainUnits[selectedUnitView] : null;
    const activeEventBadge = useMemo(() => {
      let latest: ActionTimelineEvent | null = null;
      for (const evt of events) {
        if (timeSec >= evt.t && (!latest || evt.t >= latest.t)) latest = evt;
      }
      return latest;
    }, [events, timeSec]);

    return (
      <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#071019] text-slate-100 select-none">
        {/* PERSISTENT HORIZONTAL SCROLLABLE TOP TAB BAR (Always Visible on Mobile) */}
        <header className="z-20 flex shrink-0 items-center justify-between gap-2 border-b border-slate-700/70 bg-[#0b1724] px-2.5 py-2 sm:px-4">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto no-scrollbar">
            {SHELL_TABS.map(({ id, label, Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-amber-400 text-slate-950 shadow-sm'
                      : 'border border-slate-700/80 bg-[#0e1d2c] text-slate-300 hover:border-slate-500 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Read-only Registry Count Readout */}
            <span
              className="hidden font-mono text-[11px] tabular-nums text-slate-400 sm:inline"
              title="Registered Camos / Units / Terrains / Backdrops / Actions"
            >
              {registryBadge}
            </span>

            {/* YT Shorts Safe-Zone Toggle */}
            <button
              type="button"
              onClick={() => setSafeZoneVisible((v) => !v)}
              className={`min-h-[34px] shrink-0 border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                safeZoneVisible
                  ? 'border-rose-400/80 bg-rose-950/70 text-rose-200'
                  : 'border-slate-700/80 bg-[#10202e] text-slate-300 hover:border-slate-500 hover:text-white'
              }`}
              title="Toggle YouTube Shorts UI Safe Zone overlay (top 10%, bottom 22%, right 14%)"
            >
              Safe Zone
            </button>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="flex min-h-[34px] shrink-0 items-center gap-1 border border-slate-700/80 bg-[#10202e] px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-slate-500 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Close</span>
              </button>
            )}
          </div>
        </header>

        {/* CENTER 3D VIEWPORT (Never Overlapped by Bottom Bar) */}
        <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#060d14] p-1.5 sm:p-2">
          <div
            className={`relative overflow-hidden border border-slate-700/60 bg-[#0b1724] ${
              portraitMode ? 'h-full max-h-full' : 'h-full w-full'
            }`}
            style={portraitMode ? { aspectRatio: '9 / 16' } : undefined}
          >
            {activeTab === 'air' && (
              <canvas
                ref={skyCanvasRef}
                className="pointer-events-none absolute inset-0 h-full w-full"
              />
            )}

            <div ref={mountRef} className="relative z-10 h-full w-full" />

            {activeTab === 'stagelab' && (
              <div className="absolute inset-0 z-30 h-full w-full bg-[#0b1724]">
                <StageLabPanel safeZoneVisible={safeZoneVisible} />
              </div>
            )}

            {webglError && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0b1724] p-6 text-center">
                <p className="text-sm text-amber-300">{webglError}</p>
              </div>
            )}

            {/* Minimal Top-Left Context Readout */}
            <div className="pointer-events-none absolute top-2.5 left-2.5 z-20 border border-slate-700/80 bg-[#0b1724]/92 px-2.5 py-1 font-mono text-[10px]">
              {activeTab === 'action' && (
                <span>
                  <span className="font-semibold text-amber-300">{activePresetMeta.shortLabel}</span>
                  {activeEventBadge && (
                    <span className={`ml-2 ${EVENT_COLOR_MAP[activeEventBadge.type].text}`}>
                      · {activeEventBadge.label}
                    </span>
                  )}
                </span>
              )}
              {isUnitDomainTab && (
                <span>
                  <span className="font-semibold text-sky-200">
                    {activeUnitMeta ? activeUnitMeta.name : `${activeTab.toUpperCase()} Grid`}
                  </span>
                  {soloDimensions && (
                    <span className="ml-2 text-slate-400">
                      · {soloDimensions.role} · scale {soloDimensions.scale.toFixed(2)}
                    </span>
                  )}
                </span>
              )}
              {activeTab === 'world' && (
                <span className="text-emerald-200">
                  {TERRAIN_REGISTRY[worldTerrain]?.label} · {BACKDROP_REGISTRY[worldBackdrop]?.label}
                </span>
              )}
            </div>

            {/* Mobile Registry Count Sub-Badge */}
            <div className="pointer-events-none absolute top-2.5 right-2.5 z-20 font-mono text-[10px] tabular-nums text-slate-400 sm:hidden">
              {registryBadge}
            </div>

            {/* YouTube Shorts UI Dead-Zone Dashed Overlay */}
            {safeZoneVisible && (
              <div className="pointer-events-none absolute inset-0 z-20">
                {/* Top 10% dead zone */}
                <div className="absolute inset-x-0 top-0 h-[10%] border-b border-dashed border-rose-400/70 bg-rose-500/10 flex items-end justify-center pb-0.5">
                  <span className="font-mono text-[9px] font-semibold text-rose-300/90">
                    YT TOP HUD (10%)
                  </span>
                </div>
                {/* Bottom 22% captions/title dead zone */}
                <div className="absolute inset-x-0 bottom-0 h-[22%] border-t border-dashed border-rose-400/70 bg-rose-500/10 flex items-start justify-center pt-1">
                  <span className="font-mono text-[9px] font-semibold text-rose-300/90">
                    YT CAPTIONS & TITLE (22%)
                  </span>
                </div>
                {/* Right 14% like/share rail dead zone */}
                <div className="absolute top-[10%] right-0 bottom-[22%] w-[14%] border-l border-dashed border-rose-400/70 bg-rose-500/10 flex items-center justify-center">
                  <span className=" -rotate-90 font-mono text-[9px] font-semibold whitespace-nowrap text-rose-300/90">
                    LIKE / SHARE (14%)
                  </span>
                </div>
                {/* Clear center safe box */}
                <div className="absolute top-[10%] right-[14%] bottom-[22%] left-0 border border-dashed border-cyan-300/55">
                  <span className="absolute bottom-1 left-1.5 font-mono text-[9px] text-cyan-200/80">
                    CLEAR ACTION ZONE
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* 4-Frame Contact Sheet Overlay */}
          {contactFrames && contactFrames.length > 0 && (
            <div className="absolute inset-2 z-30 flex flex-col border border-slate-600/80 bg-[#08121c]/96 p-3 shadow-2xl">
              <div className="mb-2.5 flex items-center justify-between border-b border-slate-700/70 pb-2">
                <span className="text-xs font-semibold tracking-wider text-amber-200 uppercase">
                  Deterministic 4-Frame Contact Sheet
                </span>
                <button
                  type="button"
                  onClick={handleToggleContactSheet}
                  className="flex items-center gap-1 border border-slate-700 bg-[#102030] px-2.5 py-1 text-xs text-slate-200 hover:border-slate-500 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                  Close Sheet
                </button>
              </div>
              <div className="grid min-h-0 flex-1 grid-cols-2 gap-2 sm:grid-cols-4">
                {contactFrames.map((frame) => (
                  <div
                    key={`${frame.label}-${frame.timeSec}`}
                    className="relative flex min-h-0 items-center justify-center overflow-hidden border border-slate-700/80 bg-[#0b1724] p-1"
                  >
                    <img
                      src={frame.dataUrl}
                      alt={`${frame.label} at t=${frame.timeSec}s`}
                      className="h-full max-h-full w-auto max-w-full object-contain"
                    />
                    <span className="absolute top-1.5 left-1.5 border border-slate-700/80 bg-[#0b1724]/95 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                      {frame.label} · {frame.timeSec.toFixed(2)}s
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* COLLAPSIBLE COMPACT BOTTOM BAR (Never Overlaps 9:16 Canvas) */}
        {activeTab !== 'stagelab' && (
        <footer className="z-20 shrink-0 border-t border-slate-700/70 bg-[#0b1724] px-2.5 py-2 sm:px-4">
          {/* Primary Compact Row (Always Visible) */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPlaying((v) => !v)}
              className="flex min-h-[36px] items-center gap-1 border border-slate-600/80 bg-[#102030] px-2.5 py-1 text-xs font-semibold text-slate-100 hover:border-amber-400/70"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{playing ? 'Pause' : 'Play'}</span>
            </button>

            <button
              type="button"
              onClick={() => handlePrevNext(-1)}
              className="flex min-h-[36px] items-center border border-slate-700/80 bg-[#08121c] px-2 py-1 text-xs text-slate-200 hover:border-slate-500"
              title="Previous"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Prev</span>
            </button>
            <button
              type="button"
              onClick={() => handlePrevNext(1)}
              className="flex min-h-[36px] items-center border border-slate-700/80 bg-[#08121c] px-2 py-1 text-xs text-slate-200 hover:border-slate-500"
              title="Next"
            >
              <span className="hidden sm:inline">Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>

            {/* Action Tab Scrubber + Plotted Event Markers */}
            {activeTab === 'action' ? (
              <div className="flex min-w-[140px] flex-1 items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    runtimeRef.current?.seekTo(0);
                  }}
                  className="border border-slate-700/80 bg-[#08121c] p-1.5 text-slate-300 hover:border-slate-500"
                  title="Rewind to 0.00s"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <span className="font-mono text-[11px] tabular-nums text-amber-300">
                  {timeSec.toFixed(2)}s
                </span>
                <div className="relative flex flex-1 flex-col pt-2.5 pb-0.5">
                  <div className="relative h-3 w-full">
                    {events.map((evt, idx) => {
                      const pct = Math.max(0, Math.min(100, (evt.t / Math.max(0.1, duration)) * 100));
                      const st = EVENT_COLOR_MAP[evt.type];
                      return (
                        <button
                          key={`${evt.type}-${evt.t}-${idx}`}
                          type="button"
                          onClick={() => handleScrub(evt.t)}
                          style={{ left: `${pct}%` }}
                          className="group absolute -top-1 -translate-x-1/2 cursor-pointer"
                          title={`${evt.label} (${evt.t.toFixed(2)}s)`}
                        >
                          <span className={`block h-2 w-2 rotate-45 border ${st.dot}`} />
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={duration}
                    step={0.01}
                    value={Math.min(duration, timeSec)}
                    onChange={(e) => handleScrub(parseFloat(e.target.value))}
                    aria-label="Action timeline scrubber"
                    className="h-1.5 w-full cursor-pointer accent-amber-400"
                  />
                </div>
              </div>
            ) : (
              /* Quick Camo & Arrows in Primary Row for Unit/World Tabs */
              <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto no-scrollbar">
                {isUnitDomainTab && (
                  <>
                    <select
                      value={unitCamo}
                      onChange={(e) => setUnitCamo(e.target.value as CamoPresetId)}
                      aria-label="Camo preset"
                      className="min-h-[34px] border border-slate-700/80 bg-[#08121c] px-2 text-xs font-medium text-amber-300 outline-none"
                    >
                      {camos.map((c) => (
                        <option key={c.id} value={c.id} className="bg-[#0b1724] text-slate-100">
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setShowArrows((v) => !v)}
                      className={`flex min-h-[34px] shrink-0 items-center gap-1 border px-2 text-xs font-medium ${
                        showArrows
                          ? 'border-amber-400/80 bg-amber-950/60 text-amber-200'
                          : 'border-slate-700/80 bg-[#10202e] text-slate-300'
                      }`}
                    >
                      <Compass className="h-3.5 w-3.5" />
                      <span>+X Arrows</span>
                    </button>
                  </>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setFreeCam((v) => !v)}
              className={`flex min-h-[36px] shrink-0 items-center gap-1 border px-2 py-1 text-xs font-semibold ${
                freeCam
                  ? 'border-cyan-400/80 bg-cyan-950/75 text-cyan-200'
                  : 'border-slate-700/80 bg-[#10202e] text-slate-300 hover:border-slate-500'
              }`}
              title="Free Cam (ON by default): unrestricted 360° orbit, pan & zoom without snap-back"
            >
              <Camera className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Free Cam</span>
            </button>

            <button
              type="button"
              onClick={handleToggleContactSheet}
              className={`flex min-h-[36px] shrink-0 items-center gap-1 border px-2.5 py-1 text-xs font-medium ${
                contactFrames
                  ? 'border-sky-400/80 bg-sky-950/80 text-sky-200'
                  : 'border-slate-700/80 bg-[#10202e] text-slate-200 hover:border-slate-500'
              }`}
            >
              <Grid2x2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">4-Frame Sheet</span>
            </button>

            <button
              type="button"
              onClick={() => setControlsExpanded((v) => !v)}
              className="flex min-h-[36px] shrink-0 items-center gap-1 border border-slate-700/80 bg-[#08121c] px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-slate-500"
              aria-expanded={controlsExpanded}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{controlsExpanded ? 'Hide' : 'Controls'}</span>
              {controlsExpanded ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronUp className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {/* Collapsible Secondary Controls Row */}
          {controlsExpanded && (
            <div className="mt-2 flex flex-col gap-2 border-t border-slate-700/60 pt-2">
              {activeTab === 'action' && (
                <>
                  {/* Scrollable Preset Strip */}
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                    {actionPresets.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => selectActionPreset(p.id)}
                        className={`min-h-[30px] shrink-0 px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                          presetId === p.id
                            ? 'bg-amber-500/25 text-amber-200 border border-amber-400/70'
                            : 'border border-slate-700/70 bg-[#08121c] text-slate-300 hover:text-white'
                        }`}
                      >
                        {p.shortLabel}
                      </button>
                    ))}
                  </div>

                  {/* IFF Camos, World Overrides, Camera, Portrait, Foley JSON Export */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <label className="flex items-center gap-1.5 border border-cyan-500/40 bg-[#08121c] px-2 py-1 text-[11px]">
                        <span
                          className="inline-block h-2 w-2 border border-slate-900"
                          style={{ backgroundColor: DEFAULT_IFF_FLAG_A }}
                        />
                        <span className="text-sky-300">Side A:</span>
                        <select
                          value={camoA}
                          onChange={(e) => setCamoA(e.target.value as CamoPresetId)}
                          className="bg-transparent font-medium text-slate-100 outline-none"
                        >
                          {camos.map((c) => (
                            <option key={c.id} value={c.id} className="bg-[#0b1724]">
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="flex items-center gap-1.5 border border-orange-500/40 bg-[#08121c] px-2 py-1 text-[11px]">
                        <span
                          className="inline-block h-2 w-2 border border-slate-900"
                          style={{ backgroundColor: DEFAULT_IFF_FLAG_B }}
                        />
                        <span className="text-orange-300">Side B:</span>
                        <select
                          value={camoB}
                          onChange={(e) => setCamoB(e.target.value as CamoPresetId)}
                          className="bg-transparent font-medium text-slate-100 outline-none"
                        >
                          {camos.map((c) => (
                            <option key={c.id} value={c.id} className="bg-[#0b1724]">
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <select
                        value={actionTerrain}
                        onChange={(e) => setActionTerrain(e.target.value as RegisteredTerrainId)}
                        aria-label="Action terrain"
                        className="border border-slate-700/80 bg-[#08121c] px-2 py-1 text-[11px] font-medium text-emerald-200 outline-none"
                      >
                        {terrains.map((t) => (
                          <option key={t.id} value={t.id} className="bg-[#0b1724]">
                            {t.label}
                          </option>
                        ))}
                      </select>

                      <select
                        value={actionBackdrop}
                        onChange={(e) => setActionBackdrop(e.target.value as RegisteredBackdropId)}
                        aria-label="Action backdrop"
                        className="border border-slate-700/80 bg-[#08121c] px-2 py-1 text-[11px] font-medium text-amber-200 outline-none"
                      >
                        {backdrops.map((b) => (
                          <option key={b.id} value={b.id} className="bg-[#0b1724]">
                            {b.label}
                          </option>
                        ))}
                      </select>

                      {BACKDROP_REGISTRY[actionBackdrop]?.supportsFireMode && (
                        <button
                          type="button"
                          onClick={() => setActionFireMode((v) => !v)}
                          className={`flex items-center gap-1 border px-2 py-1 text-[11px] font-medium ${
                            actionFireMode
                              ? 'border-orange-400/80 bg-orange-950/70 text-orange-200'
                              : 'border-slate-700/80 bg-[#10202e] text-slate-300'
                          }`}
                        >
                          <Flame className="h-3 w-3" />
                          <span>{actionFireMode ? 'Fire ON' : 'Fire At Hit'}</span>
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <label className="flex items-center gap-1 border border-amber-500/40 bg-[#08121c] px-2 py-1 text-[11px]">
                        <Video className="h-3.5 w-3.5 text-amber-300" />
                        <select
                          value={actionCamMode}
                          onChange={(e) => {
                            setActionCamMode(e.target.value as ActionCameraMode);
                            setFreeCam(false);
                          }}
                          aria-label="Action camera mode"
                          className="bg-transparent font-medium text-amber-200 outline-none"
                        >
                          {ACTION_CAMERA_MODES.map((m) => (
                            <option key={m.id} value={m.id} className="bg-[#0b1724] text-slate-100">
                              Cam: {m.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <button
                        type="button"
                        onClick={() => setPortraitMode((v) => !v)}
                        className={`flex items-center gap-1 border px-2 py-1 text-[11px] font-medium ${
                          portraitMode
                            ? 'border-cyan-400/80 bg-cyan-950/70 text-cyan-200'
                            : 'border-slate-700/80 bg-[#10202e] text-slate-300'
                        }`}
                      >
                        <Smartphone className="h-3.5 w-3.5" />
                        <span>{portraitMode ? '9:16 Frame' : 'Auto Frame'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleCopyEventsJson()}
                        className={`flex items-center gap-1 border px-2 py-1 text-[11px] font-semibold ${
                          copiedEvents
                            ? 'border-emerald-400/80 bg-emerald-950/70 text-emerald-200'
                            : 'border-slate-600/80 bg-[#102030] text-slate-200 hover:border-amber-400/70'
                        }`}
                        title="Copy deterministic { t, type, label }[] foley timeline JSON"
                      >
                        {copiedEvents ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedEvents ? 'Copied!' : 'Copy Events JSON'}</span>
                      </button>
                    </div>
                  </div>
                </>
              )}

              {isUnitDomainTab && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                    <button
                      type="button"
                      onClick={() => setSelectedUnitView('all')}
                      className={`shrink-0 px-2.5 py-1 text-[11px] font-semibold ${
                        selectedUnitView === 'all'
                          ? 'bg-sky-500/25 text-sky-200 border border-sky-400/70'
                          : 'border border-slate-700/70 bg-[#08121c] text-slate-300'
                      }`}
                    >
                      All Grid
                    </button>
                    {activeDomainUnits.map((u, idx) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => setSelectedUnitView(idx)}
                        className={`shrink-0 px-2.5 py-1 text-[11px] font-semibold ${
                          selectedUnitView === idx
                            ? 'bg-amber-500/25 text-amber-200 border border-amber-400/70'
                            : 'border border-slate-700/70 bg-[#08121c] text-slate-300'
                        }`}
                      >
                        {u.name}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowAnchors((v) => !v)}
                      className={`flex items-center gap-1 border px-2 py-1 text-[11px] font-medium ${
                        showAnchors
                          ? 'border-emerald-400/80 bg-emerald-950/60 text-emerald-200'
                          : 'border-slate-700/80 bg-[#10202e] text-slate-300'
                      }`}
                    >
                      <Crosshair className="h-3.5 w-3.5" />
                      <span>Anchors</span>
                    </button>

                    {(activeTab === 'sea' || activeTab === 'ground') && (
                      <button
                        type="button"
                        onClick={() => setShowCrew((v) => !v)}
                        className={`flex items-center gap-1 border px-2 py-1 text-[11px] font-medium ${
                          showCrew
                            ? 'border-emerald-400/80 bg-emerald-950/60 text-emerald-200'
                            : 'border-slate-700/80 bg-[#10202e] text-slate-300'
                        }`}
                      >
                        <Users className="h-3.5 w-3.5" />
                        <span>2D Crew</span>
                      </button>
                    )}

                    {isSoloUnit && (
                      <button
                        type="button"
                        onClick={() => setTurntablePlaying((v) => !v)}
                        className={`flex items-center gap-1 border px-2 py-1 text-[11px] font-medium ${
                          turntablePlaying
                            ? 'border-sky-400/80 bg-sky-950/70 text-sky-200'
                            : 'border-slate-700/80 bg-[#10202e] text-slate-300'
                        }`}
                      >
                        <RotateCw className="h-3.5 w-3.5" />
                        <span>Turntable</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setPortraitMode((v) => !v)}
                      className={`flex items-center gap-1 border px-2 py-1 text-[11px] font-medium ${
                        portraitMode
                          ? 'border-cyan-400/80 bg-cyan-950/70 text-cyan-200'
                          : 'border-slate-700/80 bg-[#10202e] text-slate-300'
                      }`}
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      <span>{portraitMode ? '9:16 Frame' : 'Auto Frame'}</span>
                    </button>
                  </div>
                </div>
              )}

              {activeTab === 'world' && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                      {terrains.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setWorldTerrain(t.id)}
                          className={`shrink-0 px-2 py-1 text-[11px] font-medium ${
                            worldTerrain === t.id
                              ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/70'
                              : 'border border-slate-700/70 bg-[#08121c] text-slate-300'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                      {backdrops.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => setWorldBackdrop(b.id)}
                          className={`shrink-0 px-2 py-1 text-[11px] font-medium ${
                            worldBackdrop === b.id
                              ? 'bg-amber-500/25 text-amber-200 border border-amber-400/70'
                              : 'border border-slate-700/70 bg-[#08121c] text-slate-300'
                          }`}
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ['world', 'World'],
                        ['terrain_solo', 'Terrain'],
                        ['backdrop_solo', 'Backdrop'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setWorldInspectMode(id)}
                        className={`border px-2 py-1 text-[11px] font-medium ${
                          worldInspectMode === id
                            ? 'border-sky-400/80 bg-sky-950/70 text-sky-200'
                            : 'border-slate-700/80 bg-[#10202e] text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}

                    {BACKDROP_REGISTRY[worldBackdrop]?.supportsFireMode && (
                      <button
                        type="button"
                        onClick={() => setWorldFireMode((v) => !v)}
                        className={`flex items-center gap-1 border px-2 py-1 text-[11px] font-medium ${
                          worldFireMode
                            ? 'border-orange-400/80 bg-orange-950/70 text-orange-200'
                            : 'border-slate-700/80 bg-[#10202e] text-slate-300'
                        }`}
                      >
                        <Flame className="h-3.5 w-3.5" />
                        <span>Fire {worldFireMode ? 'ON' : 'OFF'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setWorldShowTestUnit((v) => !v)}
                      className={`flex items-center gap-1 border px-2 py-1 text-[11px] font-medium ${
                        worldShowTestUnit
                          ? 'border-emerald-400/80 bg-emerald-950/60 text-emerald-200'
                          : 'border-slate-700/80 bg-[#10202e] text-slate-300'
                      }`}
                    >
                      <Box className="h-3.5 w-3.5" />
                      <span>Test Unit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPortraitMode((v) => !v)}
                      className={`flex items-center gap-1 border px-2 py-1 text-[11px] font-medium ${
                        portraitMode
                          ? 'border-cyan-400/80 bg-cyan-950/70 text-cyan-200'
                          : 'border-slate-700/80 bg-[#10202e] text-slate-300'
                      }`}
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      <span>{portraitMode ? '9:16 Frame' : 'Auto Frame'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Shared Full Camera Access Bar (All Tabs: Free Cam, Quick Snaps, FOV 25°-75°) */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-700/50 pt-1.5">
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setFreeCam((v) => !v)}
                    className={`shrink-0 border px-2 py-0.5 text-[11px] font-semibold ${
                      freeCam
                        ? 'border-cyan-400/80 bg-cyan-950/70 text-cyan-200'
                        : 'border-slate-700/80 bg-[#10202e] text-slate-300'
                    }`}
                  >
                    Free Cam: {freeCam ? 'ON' : 'OFF'}
                  </button>
                  {(
                    [
                      ['3/4', '3/4'],
                      ['front', 'Front'],
                      ['side', 'Side'],
                      ['top', 'Top'],
                      ['low', 'Low'],
                      ['reset', 'Reset'],
                    ] as ReadonlyArray<[CameraSnapPreset, string]>
                  ).map(([snapId, snapLabel]) => (
                    <button
                      key={snapId}
                      type="button"
                      onClick={() => runtimeRef.current?.applySnapCamera(snapId)}
                      className="shrink-0 border border-slate-700/80 bg-[#08121c] px-2 py-0.5 text-[11px] font-medium text-slate-200 hover:border-cyan-400/70 hover:text-cyan-200"
                    >
                      {snapLabel}
                    </button>
                  ))}
                </div>

                <label className="flex items-center gap-2 text-[11px] text-slate-300">
                  <span className="font-mono text-[10px] text-slate-400">FOV</span>
                  <input
                    type="range"
                    min={25}
                    max={75}
                    step={1}
                    value={fovDeg}
                    onChange={(e) => setFovDeg(parseInt(e.target.value, 10))}
                    aria-label="Camera field of view"
                    className="h-1.5 w-24 cursor-pointer accent-cyan-400"
                  />
                  <span className="w-8 text-right font-mono text-[11px] tabular-nums text-cyan-200">
                    {fovDeg}°
                  </span>
                </label>
              </div>
            </div>
          )}
        </footer>
        )}
      </div>
    );
  },
);

DioramaPreviewShell.displayName = 'DioramaPreviewShell';

export default DioramaPreviewShell;

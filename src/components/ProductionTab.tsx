import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Faction, FactionTheme, ScenarioId } from '../sim/types';
import {
  COUNTRIES,
  FACTION_PRESETS,
  PRODUCTION_THEATERS,
  countryToFactionTheme,
  getCountryByThemeId,
  getProductionTheater,
  searchCountries,
  type CountryPreset,
  type CountryRegion,
  type FlagDescriptor,
  type ProductionTheaterId,
} from '../sim/factionThemes';
import {
  SCENE_CATALOG,
  SCENE_GROUP_LABELS,
  SCENE_GROUP_ORDER,
  getSceneById,
  scenesInGroup,
  type SceneGroup,
  type SceneId,
} from '../sim/sceneCatalog';
import {
  DEFAULT_VOX_STYLE,
  PACING_ORDER,
  PACING_PRESETS,
  PRODUCTION_H,
  PRODUCTION_W,
  applyPacingToShots,
  clearPooledExportCanvases,
  exportProductionMp4,
  renderProductionScene,
  renderShotList,
  resolvePacedDuration,
  shotListDuration,
  type FactionBadgeStyle,
  type PacingPresetId,
  type SceneTransitionStyle,
  type ShotCue,
  type VoxStyleConfig,
} from '../capture/ProductionRenderer';
import {
  generateScriptAndVoiceover,
  loadGeminiApiKey,
  loadGroqApiKey,
  saveGeminiApiKey,
  saveGroqApiKey,
} from '../capture/DirectorAiClient';
import { SoundEngine } from '../audio/SoundEngine';

interface ProductionTabProps {
  open: boolean;
  onClose: () => void;
  factionThemes: Record<Faction, FactionTheme>;
  scenarioId?: ScenarioId;
}

type StudioTabId = 'scenes' | 'matchup' | 'style' | 'ai_export';
type SceneFilterGroup = 'ALL' | SceneGroup;

const GROUP_SHORT_LABELS: Record<SceneGroup, string> = {
  AIR_ORBITAL: 'Air',
  NAVAL: 'Naval',
  ARMOR_MOUNTAIN: 'Armor',
  INFANTRY_SPECOPS: 'Spec-Ops',
  CYBER_ECONOMY: 'Cyber',
  MARCHES: 'Marches',
  BORDER_MOBILIZATION: 'Border',
  WAR_ROOMS: 'War Rooms',
  INDUSTRY_SCRAMBLE: 'Industry',
  MEDIA_CYBER: 'Media',
  MEDICAL_CIVILIAN: 'Medical',
  AFTERMATH_CEASEFIRE: 'Aftermath',
  STRATEGIC_CIVIC: 'Civic',
  MODERN_ESCALATION: 'Escalation',
  LIVE_SIM: 'Live Sim',
};

const REGIONS: Array<CountryRegion | 'All' | 'Tactical'> = [
  'All',
  'Asia',
  'Europe',
  'Middle East',
  'Americas',
  'Africa',
  'Oceania',
  'Tactical',
];

const BADGE_OPTIONS: Array<{ id: FactionBadgeStyle; label: string }> = [
  { id: 'vox_pill', label: 'Vox Pill' },
  { id: 'minimal_flag', label: 'Minimal Flag Tag' },
  { id: 'military_hud', label: 'Military HUD' },
  { id: 'off', label: 'Off' },
];

const TRANSITION_OPTIONS: Array<{ id: SceneTransitionStyle; label: string }> = [
  { id: 'ink_bleed', label: 'Ink Bleed' },
  { id: 'diagonal_wipe', label: 'Diagonal Wipe' },
  { id: 'zoom_punch', label: 'Zoom Punch' },
  { id: 'glitch_cut', label: 'Glitch Cut' },
  { id: 'crossfade', label: 'Crossfade' },
];

function scenarioToTheater(scenarioId?: ScenarioId): ProductionTheaterId {
  if (scenarioId === 'ladakh') return 'ladakh';
  if (scenarioId === 'hormuz') return 'hormuz';
  if (scenarioId === 'taiwan') return 'taiwan';
  if (scenarioId === 'antarctica') return 'arctic';
  return 'global_custom';
}

function triggerBrowserDownload(blob: Blob, filename: string): string {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return url;
}

/** Lightweight inline SVG flag thumbnail for country selectors (zero image fetches). */
function MiniFlagSvg({
  flag,
  fallbackPrimary,
  fallbackAccent,
}: {
  flag?: FlagDescriptor;
  fallbackPrimary: string;
  fallbackAccent?: string;
}) {
  if (!flag) {
    return (
      <svg viewBox="0 0 30 20" className="h-4 w-6 shrink-0 rounded-[2px] ring-1 ring-white/20" aria-hidden="true">
        <rect width="30" height="20" fill={fallbackPrimary} />
        <polygon points="0,0 13,10 0,20" fill={fallbackAccent ?? '#0f172a'} />
      </svg>
    );
  }
  const [c1, c2, c3] = flag.colors;
  return (
    <svg viewBox="0 0 30 20" className="h-4 w-6 shrink-0 rounded-[2px] ring-1 ring-white/25" aria-hidden="true">
      {flag.pattern === 'h3' && (
        <>
          <rect x="0" y="0" width="30" height="6.8" fill={c1} />
          <rect x="0" y="6.6" width="30" height="6.8" fill={c2} />
          <rect x="0" y="13.3" width="30" height="6.8" fill={c3 ?? c1} />
        </>
      )}
      {flag.pattern === 'v3' && (
        <>
          <rect x="0" y="0" width="10.2" height="20" fill={c1} />
          <rect x="10" y="0" width="10.2" height="20" fill={c2} />
          <rect x="20" y="0" width="10.2" height="20" fill={c3 ?? c1} />
        </>
      )}
      {flag.pattern === 'h2' && (
        <>
          <rect x="0" y="0" width="30" height="10.2" fill={c1} />
          <rect x="0" y="10" width="30" height="10.2" fill={c2} />
        </>
      )}
      {flag.pattern === 'v2' && (
        <>
          <rect x="0" y="0" width="10.5" height="20" fill={c1} />
          <rect x="10.5" y="0" width="19.5" height={c3 ? '10.2' : '20'} fill={c2} />
          {c3 && <rect x="10.5" y="10" width="19.5" height="10.2" fill={c3} />}
        </>
      )}
      {flag.pattern === 'canton' && (
        <>
          <rect x="0" y="0" width="30" height="20" fill={c1} />
          {(flag.stripes ?? 7) > 1 && (
            <>
              <rect x="0" y="3" width="30" height="2.6" fill={c2} />
              <rect x="0" y="8.5" width="30" height="2.6" fill={c2} />
              <rect x="0" y="14" width="30" height="2.6" fill={c2} />
            </>
          )}
          <rect x="0" y="0" width="13.5" height="11" fill={flag.cantonColor ?? c1} />
        </>
      )}
      {flag.pattern === 'nordic' && (
        <>
          <rect x="0" y="0" width="30" height="20" fill={c1} />
          {c3 && (
            <>
              <rect x="8.5" y="0" width="5.2" height="20" fill={c3} />
              <rect x="0" y="7.4" width="30" height="5.2" fill={c3} />
            </>
          )}
          <rect x="9.5" y="0" width="3.2" height="20" fill={c2} />
          <rect x="0" y="8.4" width="30" height="3.2" fill={c2} />
        </>
      )}
      {flag.pattern === 'cross' && (
        <>
          <rect x="0" y="0" width="30" height="20" fill={c1} />
          <rect x="13" y="3" width="4" height="14" fill={c2} />
          <rect x="8" y="8" width="14" height="4" fill={c2} />
        </>
      )}
      {flag.pattern === 'saltire' && (
        <>
          <rect x="0" y="0" width="30" height="20" fill={c1} />
          <line x1="0" y1="0" x2="30" y2="20" stroke={c3 ?? '#fff'} strokeWidth="4.2" />
          <line x1="30" y1="0" x2="0" y2="20" stroke={c3 ?? '#fff'} strokeWidth="4.2" />
          <line x1="0" y1="0" x2="30" y2="20" stroke={c2} strokeWidth="2.2" />
          <line x1="30" y1="0" x2="0" y2="20" stroke={c2} strokeWidth="2.2" />
        </>
      )}
      {flag.pattern === 'chevron' && (
        <>
          <rect x="0" y="0" width="30" height="10.2" fill={c1} />
          <rect x="0" y="10" width="30" height="10.2" fill={c2} />
          <polygon points="0,0 13,10 0,20" fill={c3 ?? '#111827'} />
        </>
      )}
      {flag.pattern === 'diagonal' && (
        <>
          <rect x="0" y="0" width="30" height="20" fill={c1} />
          <polygon points="30,0 30,20 0,20" fill={c2} />
          {c3 && <line x1="0" y1="20" x2="30" y2="0" stroke={c3} strokeWidth="4" />}
        </>
      )}
      {flag.pattern === 'solid' && <rect x="0" y="0" width="30" height="20" fill={c1} />}
      {flag.emblem && flag.emblem !== 'none' && (
        <circle
          cx={flag.pattern === 'canton' ? 6.5 : flag.pattern === 'chevron' ? 4.8 : 15}
          cy={flag.pattern === 'canton' ? 5.5 : 10}
          r={flag.emblem === 'disc' ? 4.4 : 2.6}
          fill={flag.emblemColor ?? '#ffffff'}
        />
      )}
    </svg>
  );
}

interface BatchProgressState {
  active: boolean;
  paused: boolean;
  currentIndex: number;
  total: number;
  currentLabel: string;
  clipProgress: number;
  completedCount: number;
}

export function ProductionTab({ open, onClose, factionThemes, scenarioId }: ProductionTabProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrubberRef = useRef<HTMLInputElement>(null);

  // Mobile-first tabbed UI & collapsible sticky preview state
  const [activeTab, setActiveTab] = useState<StudioTabId>('scenes');
  const [previewCollapsed, setPreviewCollapsed] = useState(false);
  const [sceneQuery, setSceneQuery] = useState('');
  const [sceneGroupFilter, setSceneGroupFilter] = useState<SceneFilterGroup>('ALL');
  const [keysOpen, setKeysOpen] = useState(false);

  const [sceneId, setSceneId] = useState<SceneId>('AWACS_SWEEP');
  const [theaterId, setTheaterId] = useState<ProductionTheaterId>(() => scenarioToTheater(scenarioId));
  const [localThemes, setLocalThemes] = useState<Record<Faction, FactionTheme>>(() => ({
    blue: countryToFactionTheme('IN'),
    red: countryToFactionTheme('CN'),
  }));
  const [countryPickerSide, setCountryPickerSide] = useState<Faction | null>(null);
  const [countryQuery, setCountryQuery] = useState('');
  const [countryRegion, setCountryRegion] = useState<CountryRegion | 'All' | 'Tactical'>('All');

  const [pacing, setPacing] = useState<PacingPresetId>('standard');
  const [voxStyle, setVoxStyle] = useState<VoxStyleConfig>(() => ({
    ...DEFAULT_VOX_STYLE,
    theaterLabel: getProductionTheater(scenarioToTheater(scenarioId)).mapHeader,
  }));

  const [shots, setShots] = useState<ShotCue[]>([]);
  const [mode, setMode] = useState<'scene' | 'sequence'>('scene');
  const [playing, setPlaying] = useState(true);
  const [topic, setTopic] = useState('');
  const [geminiKey, setGeminiKey] = useState(() => loadGeminiApiKey());
  const [groqKey, setGroqKey] = useState(() => loadGroqApiKey());
  const [planning, setPlanning] = useState(false);
  const [planSource, setPlanSource] = useState<string>('');
  const [validationNotes, setValidationNotes] = useState<string[]>([]);
  const [status, setStatus] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [lastDownload, setLastDownload] = useState<{ url: string; filename: string } | null>(null);

  // Batch extraction state (All 83 scenes or Current Group)
  const [batchScope, setBatchScope] = useState<'all' | 'group'>('all');
  const [batchGroup, setBatchGroup] = useState<SceneGroup>('AIR_ORBITAL');
  const [batch, setBatch] = useState<BatchProgressState>({
    active: false,
    paused: false,
    currentIndex: 0,
    total: 0,
    currentLabel: '',
    clipProgress: 0,
    completedCount: 0,
  });

  const timeRef = useRef(0);
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const exportingRef = useRef(exporting);
  exportingRef.current = exporting;
  const themesRef = useRef(localThemes);
  themesRef.current = localThemes;
  const pacingRef = useRef(pacing);
  pacingRef.current = pacing;
  const voxStyleRef = useRef(voxStyle);
  voxStyleRef.current = voxStyle;

  const exportAbortRef = useRef<AbortController | null>(null);
  const batchPausedRef = useRef(false);
  const batchCancelledRef = useRef(false);
  const lastMp4UrlRef = useRef<string | null>(null);

  // Live preview audio context & SoundEngine for Orus VO + procedural SFX sync
  const [previewMuted, setPreviewMuted] = useState(false);
  const previewMutedRef = useRef(previewMuted);
  previewMutedRef.current = previewMuted;
  const previewAudioCtxRef = useRef<AudioContext | null>(null);
  const previewSoundRef = useRef<SoundEngine | null>(null);
  const previewSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const activeVoBeatRef = useRef<number>(-1);
  const singleSfxCycleRef = useRef<string>('');

  const activeTheater = useMemo(() => getProductionTheater(theaterId), [theaterId]);
  const activeScenarioRef = useRef<ScenarioId>(activeTheater.scenarioId);
  activeScenarioRef.current = activeTheater.scenarioId;

  useEffect(() => {
    if (!scenarioId) return;
    const mapped = scenarioToTheater(scenarioId);
    setTheaterId(mapped);
    setVoxStyle((prev) => ({ ...prev, theaterLabel: getProductionTheater(mapped).mapHeader }));
  }, [scenarioId]);

  // Keep synced with simulator themes only if user hasn't picked a country yet
  const didInitSyncRef = useRef(false);
  useEffect(() => {
    if (!didInitSyncRef.current) {
      didInitSyncRef.current = true;
      const t = getProductionTheater(scenarioToTheater(scenarioId));
      if (t.defaultBlueIso && t.defaultRedIso) {
        setLocalThemes({
          blue: countryToFactionTheme(t.defaultBlueIso),
          red: countryToFactionTheme(t.defaultRedIso),
        });
      } else {
        setLocalThemes(factionThemes);
      }
    }
  }, [factionThemes, scenarioId]);

  // Keep batch group synced when picking a scene
  useEffect(() => {
    setBatchGroup(getSceneById(sceneId).group);
  }, [sceneId]);

  const unlockPreviewSound = useCallback((mutedOverride?: boolean) => {
    if (typeof AudioContext === 'undefined') return null;
    if (!previewAudioCtxRef.current) {
      previewAudioCtxRef.current = new AudioContext();
    }
    const actx = previewAudioCtxRef.current;
    if (actx.state === 'suspended') {
      void actx.resume();
    }
    const shouldMute = mutedOverride ?? previewMutedRef.current;
    if (!previewSoundRef.current) {
      previewSoundRef.current = new SoundEngine({
        context: actx,
        startMuted: shouldMute,
      });
    } else {
      if (previewSoundRef.current.getContext() !== actx) {
        previewSoundRef.current.attachContext(actx, { muted: shouldMute });
      } else {
        previewSoundRef.current.setMuted(shouldMute);
        previewSoundRef.current.unlock();
      }
    }
    return previewSoundRef.current;
  }, []);

  const stopPreviewVo = useCallback((silenceSfx = true) => {
    if (previewSourceRef.current) {
      try {
        previewSourceRef.current.stop();
        previewSourceRef.current.disconnect();
      } catch {
        // ignore stopped source
      }
      previewSourceRef.current = null;
    }
    activeVoBeatRef.current = -1;
    singleSfxCycleRef.current = '';
    if (previewSoundRef.current) {
      previewSoundRef.current.stopAllSfx();
      if (silenceSfx) {
        previewSoundRef.current.setMuted(true);
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      stopPreviewVo(true);
      previewSoundRef.current = null;
      batchCancelledRef.current = true;
      exportAbortRef.current?.abort();
      clearPooledExportCanvases();
      if (lastMp4UrlRef.current) {
        URL.revokeObjectURL(lastMp4UrlRef.current);
        lastMp4UrlRef.current = null;
      }
      if (previewAudioCtxRef.current) {
        void previewAudioCtxRef.current.close().catch(() => {});
        previewAudioCtxRef.current = null;
      }
    };
  }, [stopPreviewVo]);

  const def = getSceneById(sceneId);
  const pacedShots = useMemo(() => applyPacingToShots(shots, pacing), [shots, pacing]);
  const singleSceneDuration = useMemo(
    () => resolvePacedDuration(def.durationSec, pacing),
    [def.durationSec, pacing],
  );
  const total = useMemo(
    () =>
      mode === 'sequence' && pacedShots.length
        ? shotListDuration(pacedShots, pacing)
        : singleSceneDuration,
    [mode, pacedShots, pacing, singleSceneDuration],
  );

  const filteredScenes = useMemo(() => {
    const q = sceneQuery.trim().toLowerCase();
    return SCENE_CATALOG.filter((item) => {
      if (sceneGroupFilter !== 'ALL' && item.group !== sceneGroupFilter) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        String(item.index).padStart(2, '0').includes(q) ||
        item.subtitle.toLowerCase().includes(q)
      );
    });
  }, [sceneGroupFilter, sceneQuery]);

  const syncPreviewVo = useCallback(
    (t: number) => {
      if (!open || !playingRef.current || exportingRef.current || mode !== 'sequence' || !pacedShots.length) {
        if (previewSourceRef.current) stopPreviewVo(true);
        return;
      }
      let start = 0;
      let hitIdx = -1;
      let hitOffset = 0;
      for (let i = 0; i < pacedShots.length; i++) {
        const dur =
          pacedShots[i].durationSec ??
          resolvePacedDuration(
            getSceneById(pacedShots[i].sceneId).durationSec,
            pacingRef.current,
            pacedShots[i].voBuffer?.duration,
          );
        if (t < start + dur) {
          hitIdx = i;
          hitOffset = t - start;
          break;
        }
        start += dur;
      }
      if (hitIdx === -1) {
        stopPreviewVo(true);
        return;
      }
      if (activeVoBeatRef.current !== hitIdx) {
        const actx = previewAudioCtxRef.current;
        if (!previewMutedRef.current && (!actx || actx.state !== 'running')) {
          return;
        }
        stopPreviewVo(false);
        activeVoBeatRef.current = hitIdx;
        const buf = pacedShots[hitIdx].voBuffer;
        const voStartOffset = Math.max(0, hitOffset - 0.08);

        if (!previewMutedRef.current && actx && actx.state === 'running') {
          if (buf && voStartOffset < buf.duration - 0.08) {
            const src = actx.createBufferSource();
            src.buffer = buf;
            src.connect(actx.destination);
            src.start(0, voStartOffset);
            previewSourceRef.current = src;
          }
          const sound = unlockPreviewSound(false);
          if (sound) {
            const sDef = getSceneById(pacedShots[hitIdx].sceneId);
            const dur =
              pacedShots[hitIdx].durationSec ??
              resolvePacedDuration(sDef.durationSec, pacingRef.current, buf?.duration);
            const remainingDur = Math.max(0.4, dur - hitOffset);
            sound.scheduleSceneSfx(
              sDef.archetype,
              sDef.id,
              actx.currentTime,
              remainingDur,
              hitIdx === 0 && hitOffset < 0.35,
            );
          }
        }
      }
    },
    [mode, open, pacedShots, stopPreviewVo, unlockPreviewSound],
  );

  const syncSingleSceneSfx = useCallback(
    (t: number) => {
      if (!open || !playingRef.current || exportingRef.current || mode !== 'scene') return;
      if (previewMutedRef.current) return;
      const actx = previewAudioCtxRef.current;
      const sound = previewSoundRef.current;
      if (!actx || !sound || actx.state !== 'running') return;
      const sDef = getSceneById(sceneId);
      const dur = resolvePacedDuration(sDef.durationSec, pacingRef.current);
      const cycleKey = `${sceneId}:${pacingRef.current}`;
      if (singleSfxCycleRef.current !== cycleKey) {
        singleSfxCycleRef.current = cycleKey;
        sound.stopAllSfx();
        sound.setMuted(false);
        const remainingDur = Math.max(0.4, dur - t);
        sound.scheduleSceneSfx(
          sDef.archetype,
          sDef.id,
          actx.currentTime,
          remainingDur,
          t < 0.25,
        );
      }
    },
    [mode, open, sceneId],
  );

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const t = timeRef.current;
    if (mode === 'sequence' && pacedShots.length) {
      renderShotList(
        ctx,
        pacedShots,
        t,
        themesRef.current,
        pacingRef.current,
        voxStyleRef.current,
        activeScenarioRef.current,
      );
      syncPreviewVo(t);
    } else {
      renderProductionScene(ctx, sceneId, t, themesRef.current, {
        isBeatOne: t < 2.0,
        durationOverride: resolvePacedDuration(getSceneById(sceneId).durationSec, pacingRef.current),
        pacing: pacingRef.current,
        voxStyle: voxStyleRef.current,
        scenarioId: activeScenarioRef.current,
        showEntryTransition: true,
      });
      syncSingleSceneSfx(t);
    }
    if (scrubberRef.current) {
      scrubberRef.current.value = Math.min(total, t).toFixed(2);
    }
  }, [mode, pacedShots, sceneId, syncPreviewVo, syncSingleSceneSfx, total]);

  useEffect(() => {
    timeRef.current = 0;
    stopPreviewVo(!open || !playingRef.current);
  }, [open, sceneId, mode, stopPreviewVo]);

  useEffect(() => {
    if (!playing || exporting || !open) {
      stopPreviewVo(true);
    }
  }, [playing, exporting, open, stopPreviewVo]);

  useEffect(() => {
    if (!open) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!exportingRef.current) {
        if (playingRef.current) {
          const prev = timeRef.current;
          const next = (prev + dt) % Math.max(0.5, total);
          if (next < prev) {
            stopPreviewVo(false);
          }
          timeRef.current = next;
        }
        drawFrame();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [open, total, drawFrame, stopPreviewVo]);

  const handleSelectTheater = (id: ProductionTheaterId) => {
    const t = getProductionTheater(id);
    setTheaterId(id);
    setVoxStyle((prev) => ({ ...prev, theaterLabel: t.mapHeader }));
    if (t.defaultBlueIso && t.defaultRedIso) {
      setLocalThemes({
        blue: countryToFactionTheme(t.defaultBlueIso),
        red: countryToFactionTheme(t.defaultRedIso),
      });
    }
  };

  const handleSwapSides = () => {
    setLocalThemes((prev) => ({ blue: prev.red, red: prev.blue }));
  };

  const handlePickCountry = (country: CountryPreset) => {
    if (!countryPickerSide) return;
    setLocalThemes((prev) => ({
      ...prev,
      [countryPickerSide]: countryToFactionTheme(country),
    }));
    setCountryPickerSide(null);
    setCountryQuery('');
  };

  const handlePickTacticalPreset = (preset: FactionTheme) => {
    if (!countryPickerSide) return;
    setLocalThemes((prev) => ({
      ...prev,
      [countryPickerSide]: preset,
    }));
    setCountryPickerSide(null);
    setCountryQuery('');
  };

  const filteredCountries = useMemo(
    () =>
      countryRegion === 'Tactical'
        ? []
        : searchCountries(countryQuery, countryRegion === 'All' ? 'All' : countryRegion),
    [countryQuery, countryRegion],
  );

  const handleGeminiKeyChange = (val: string) => {
    setGeminiKey(val);
    saveGeminiApiKey(val);
  };

  const handleGroqKeyChange = (val: string) => {
    setGroqKey(val);
    saveGroqApiKey(val);
  };

  const runGenerateScriptAndVo = async () => {
    const blueName = localThemes.blue.name;
    const redName = localThemes.red.name;
    const briefText =
      topic.trim() || `${blueName} vs ${redName} — ${activeTheater.promptHint}`;
    if (!topic.trim()) setTopic(briefText);
    stopPreviewVo(true);
    setPlanning(true);
    setValidationNotes([]);
    setStatus('Generating 8-beat script…');
    try {
      const plan = await generateScriptAndVoiceover(briefText, {
        geminiApiKey: geminiKey,
        groqApiKey: groqKey,
        scenarioId: activeTheater.scenarioId,
        maxShots: 8,
        onProgress: (msg, prog) => {
          setExportProgress(prog);
          setStatus(msg);
        },
      });
      setShots(plan.shots);
      setMode('sequence');
      unlockPreviewSound();
      setPlaying(true);
      timeRef.current = 0;
      setValidationNotes(plan.validationNotes);
      setPlanSource(`${plan.source.toUpperCase()} · VO: ${plan.ttsSource.toUpperCase()}`);
      const scaledTotal = shotListDuration(applyPacingToShots(plan.shots, pacing), pacing);
      setStatus(
        `${plan.shots.length} beats (${scaledTotal.toFixed(1)}s · ${PACING_PRESETS[pacing].label}) via ${plan.source} · Orus ${
          plan.ttsSource === 'orus' ? 'ready' : 'off'
        }${plan.note ? ` — ${plan.note}` : ''}`,
      );
    } catch (err) {
      setStatus(`Generation failed: ${err instanceof Error ? err.message : 'unknown error'}`);
    } finally {
      setPlanning(false);
      setExportProgress(0);
    }
  };

  const togglePlayPreview = () => {
    const next = !playing;
    if (next) {
      singleSfxCycleRef.current = '';
      activeVoBeatRef.current = -1;
      unlockPreviewSound();
    } else {
      stopPreviewVo(true);
    }
    setPlaying(next);
  };

  const togglePreviewMute = () => {
    const nextMuted = !previewMuted;
    setPreviewMuted(nextMuted);
    previewMutedRef.current = nextMuted;
    if (nextMuted) {
      stopPreviewVo(true);
    } else {
      singleSfxCycleRef.current = '';
      activeVoBeatRef.current = -1;
      unlockPreviewSound(false);
    }
  };

  const exportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `${String(def.index).padStart(2, '0')}_${sceneId.toLowerCase()}.png`;
    a.click();
  };

  const cancelExport = () => {
    batchCancelledRef.current = true;
    batchPausedRef.current = false;
    exportAbortRef.current?.abort();
  };

  const toggleBatchPause = () => {
    const next = !batchPausedRef.current;
    batchPausedRef.current = next;
    setBatch((prev) => ({ ...prev, paused: next }));
    setStatus(next ? 'Batch paused — finishing current clip…' : 'Resuming batch extraction…');
  };

  const exportMp4 = async () => {
    if (exportingRef.current) return;
    stopPreviewVo();
    const activeShots: ShotCue[] =
      mode === 'sequence' && pacedShots.length
        ? pacedShots
        : [{ sceneId, durationSec: singleSceneDuration }];
    const ctrl = new AbortController();
    exportAbortRef.current = ctrl;
    setExporting(true);
    setExportProgress(0.01);
    setStatus('Starting 60fps MP4+AAC export…');

    try {
      const res = await exportProductionMp4({
        shots: activeShots,
        themes: themesRef.current,
        fps: 60,
        pacing: pacingRef.current,
        voxStyle: voxStyleRef.current,
        scenarioId: activeScenarioRef.current,
        signal: ctrl.signal,
        onProgress: (p) => {
          setExportProgress(p.progress);
          setStatus(p.message);
        },
      });

      if (lastMp4UrlRef.current) {
        URL.revokeObjectURL(lastMp4UrlRef.current);
      }
      const filename =
        mode === 'sequence' && pacedShots.length
          ? `${theaterId}_${pacing}_60fps.mp4`
          : `${String(def.index).padStart(2, '0')}_${sceneId}.mp4`;
      const url = triggerBrowserDownload(res.blob, filename);
      lastMp4UrlRef.current = url;
      setLastDownload({ url, filename });

      setStatus(
        `MP4 ready · ${res.durationSec}s @ ${res.fps}fps · ${res.videoCodec}${
          res.audioCodec ? ` + ${res.audioCodec}` : ' (silent)'
        } · ${(res.blob.size / (1024 * 1024)).toFixed(2)} MB`,
      );
    } catch (err) {
      setStatus(
        ctrl.signal.aborted
          ? 'Export cancelled.'
          : `MP4 export failed: ${err instanceof Error ? err.message : 'WebCodecs error'}`,
      );
    } finally {
      exportAbortRef.current = null;
      setExporting(false);
    }
  };

  /**
   * Auto-Batch Sequential Scene Extractor (All 83 scenes or Current Group):
   * Encodes one clip at a time on the pooled canvas, downloads it immediately,
   * revokes its blob URL, clears pooled buffers, and yields 220ms between clips
   * so Android Chrome / mobile browsers never exhaust memory.
   */
  const runBatchExtract = async (scope: 'all' | 'group') => {
    if (exportingRef.current) return;
    stopPreviewVo();

    const queue = scope === 'all' ? SCENE_CATALOG : scenesInGroup(batchGroup);
    if (!queue.length) return;

    batchCancelledRef.current = false;
    batchPausedRef.current = false;
    setExporting(true);
    setBatch({
      active: true,
      paused: false,
      currentIndex: 1,
      total: queue.length,
      currentLabel: queue[0].label,
      clipProgress: 0,
      completedCount: 0,
    });

    let completed = 0;
    try {
      for (let i = 0; i < queue.length; i++) {
        while (batchPausedRef.current && !batchCancelledRef.current) {
          setStatus(`Paused at Scene ${i + 1} / ${queue.length} — ${queue[i].label}`);
          await new Promise<void>((r) => setTimeout(r, 200));
        }
        if (batchCancelledRef.current) break;

        const item = queue[i];
        const clipDur = resolvePacedDuration(item.durationSec, pacingRef.current);
        const ctrl = new AbortController();
        exportAbortRef.current = ctrl;

        setBatch({
          active: true,
          paused: batchPausedRef.current,
          currentIndex: i + 1,
          total: queue.length,
          currentLabel: item.label,
          clipProgress: 0,
          completedCount: completed,
        });
        setStatus(`Scene ${i + 1} / ${queue.length} — ${item.label}`);

        const res = await exportProductionMp4({
          shots: [{ sceneId: item.id, durationSec: clipDur }],
          themes: themesRef.current,
          fps: 60,
          seed: 0x517cc1b7 + item.index * 9973,
          pacing: pacingRef.current,
          voxStyle: voxStyleRef.current,
          scenarioId: activeScenarioRef.current,
          signal: ctrl.signal,
          onProgress: (p) => {
            setBatch((prev) => ({
              ...prev,
              clipProgress: p.progress,
            }));
            setExportProgress((i + p.progress) / queue.length);
          },
        });

        const filename = `${String(item.index).padStart(2, '0')}_${item.id}.mp4`;
        const url = triggerBrowserDownload(res.blob, filename);
        completed += 1;

        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
        clearPooledExportCanvases();
        exportAbortRef.current = null;

        setBatch((prev) => ({
          ...prev,
          completedCount: completed,
          clipProgress: 1,
        }));

        if (i + 1 < queue.length && !batchCancelledRef.current) {
          await new Promise<void>((r) => setTimeout(r, 220));
        }
      }

      setStatus(
        batchCancelledRef.current
          ? `Batch cancelled after ${completed} / ${queue.length} clips.`
          : `Extracted ${completed} / ${queue.length} MP4 clips successfully.`,
      );
    } catch (err) {
      setStatus(
        batchCancelledRef.current
          ? `Batch cancelled after ${completed} / ${queue.length} clips.`
          : `Batch stopped at clip ${completed + 1}: ${err instanceof Error ? err.message : 'WebCodecs error'}`,
      );
    } finally {
      exportAbortRef.current = null;
      batchPausedRef.current = false;
      clearPooledExportCanvases();
      setBatch((prev) => ({ ...prev, active: false, paused: false }));
      setExporting(false);
      setExportProgress(0);
    }
  };

  if (!open) return null;

  const blueCountry = getCountryByThemeId(localThemes.blue.id);
  const redCountry = getCountryByThemeId(localThemes.red.id);
  const currentGroupScenes = scenesInGroup(batchGroup);

  const stageTitle =
    mode === 'sequence' && pacedShots.length
      ? `Sequence · ${pacedShots.length} beats`
      : `${String(def.index).padStart(2, '0')} · ${def.label}`;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#060911]/98 text-slate-100 backdrop-blur-md">
      {/* Compact Header */}
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#080c16] px-3 py-2 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <h2 className="truncate text-sm font-semibold tracking-wide text-white whitespace-nowrap">
            Production Studio
          </h2>
          <span className="hidden truncate text-xs text-slate-400 sm:inline">
            {SCENE_CATALOG.length} Scenes · {COUNTRIES.length} Countries
            {planSource ? ` · ${planSource}` : ''}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[40px] shrink-0 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-medium text-slate-200 transition hover:bg-white/15"
        >
          Close
        </button>
      </header>

      {/* Main Responsive Workspace: Mobile vertical scroll w/ sticky preview, Desktop 2-column split */}
      <div className="min-h-0 flex-1 overflow-y-auto lg:flex lg:overflow-hidden">
        {/* Sticky Live Preview Stage (Pinned on Mobile top, Sticky Left Column on Desktop) */}
        <aside className="sticky top-0 z-20 shrink-0 border-b border-white/10 bg-[#080d18]/96 px-3 py-2 backdrop-blur-md lg:static lg:flex lg:w-[356px] lg:flex-col lg:items-center lg:gap-3 lg:overflow-y-auto lg:border-b-0 lg:border-r lg:bg-[#070b14] lg:p-4">
          {/* Mobile Stage Header with Collapse / Expand toggle */}
          <div className="mb-1.5 flex items-center justify-between gap-2 lg:hidden">
            <div className="min-w-0 flex-1">
              <div className="truncate font-mono text-[11px] font-semibold text-slate-200">
                {stageTitle}
              </div>
              <div className="truncate text-[10px] text-slate-400">
                {localThemes.blue.name} vs {localThemes.red.name} · {PACING_PRESETS[pacing].label} ({total.toFixed(1)}s)
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPreviewCollapsed((c) => !c)}
              className="min-h-[36px] shrink-0 rounded-lg border border-white/15 bg-white/5 px-2.5 text-[11px] font-medium text-slate-200 transition hover:bg-white/15"
            >
              {previewCollapsed ? 'Expand' : 'Collapse'}
            </button>
          </div>

          {/* Mobile Stacked Preview + Transport Controls (prevents right-edge clipping on 390–412px phones) */}
          <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-3 lg:w-full lg:flex-col">
            {/* Keep canvas always mounted so live drawFrame() never drops context; visually hidden when collapsed on mobile */}
            <canvas
              ref={canvasRef}
              width={PRODUCTION_W}
              height={PRODUCTION_H}
              className={
                previewCollapsed
                  ? 'hidden aspect-[9/16] w-full max-w-[300px] rounded-xl border border-white/15 bg-black shadow-2xl lg:block'
                  : 'aspect-[9/16] h-[22vh] min-h-[144px] max-h-[188px] w-auto shrink-0 rounded-lg border border-white/15 bg-black shadow-2xl sm:h-[28vh] sm:max-h-[240px] lg:h-auto lg:max-h-[470px] lg:w-full lg:max-w-[264px] lg:rounded-xl'
              }
            />

            {/* Transport + Scrubber + Export MP4 */}
            <div className="flex w-full min-w-0 flex-1 flex-col gap-1.5">
              {previewCollapsed ? (
                <div className="space-y-1.5 lg:hidden">
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      disabled={exporting}
                      onClick={togglePlayPreview}
                      className="min-h-[40px] min-w-0 truncate rounded-lg bg-white/10 px-2 text-xs font-medium text-white transition hover:bg-white/20 disabled:opacity-40"
                    >
                      {playing ? 'Pause' : 'Play'}
                    </button>
                    <button
                      type="button"
                      disabled={exporting}
                      onClick={togglePreviewMute}
                      className={`min-h-[40px] min-w-0 truncate rounded-lg px-2 text-xs font-medium transition disabled:opacity-40 ${
                        previewMuted
                          ? 'bg-white/5 text-slate-400 hover:bg-white/15'
                          : 'bg-sky-500/25 text-sky-200 hover:bg-sky-500/35'
                      }`}
                    >
                      {previewMuted ? 'Muted' : 'Sound On'}
                    </button>
                    <button
                      type="button"
                      disabled={exporting || planning}
                      onClick={exportMp4}
                      className="min-h-[40px] min-w-0 truncate rounded-lg bg-emerald-600 px-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-40"
                    >
                      {exporting ? `${Math.round(exportProgress * 100)}%` : 'Export MP4'}
                    </button>
                  </div>
                  {exporting && (
                    <button
                      type="button"
                      onClick={cancelExport}
                      className="min-h-[38px] w-full rounded-lg bg-rose-600 px-2.5 text-xs font-semibold text-white"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={exporting}
                      onClick={togglePlayPreview}
                      className="min-h-[38px] min-w-0 truncate rounded-lg bg-white/10 px-2.5 text-xs font-medium text-white transition hover:bg-white/20 disabled:opacity-40 sm:min-h-[42px]"
                    >
                      {playing ? 'Pause' : 'Play'}
                    </button>
                    <button
                      type="button"
                      disabled={exporting}
                      onClick={togglePreviewMute}
                      className={`min-h-[38px] min-w-0 truncate rounded-lg px-2.5 text-xs font-medium transition disabled:opacity-40 sm:min-h-[42px] ${
                        previewMuted
                          ? 'bg-white/5 text-slate-400 hover:bg-white/15'
                          : 'bg-sky-500/25 text-sky-200 hover:bg-sky-500/35'
                      }`}
                    >
                      {previewMuted ? 'Muted' : 'Sound On'}
                    </button>
                    <button
                      type="button"
                      disabled={exporting}
                      onClick={exportPng}
                      className="min-h-[38px] min-w-0 truncate rounded-lg bg-white/10 px-2.5 text-xs font-medium text-white transition hover:bg-white/20 disabled:opacity-40 sm:min-h-[42px]"
                    >
                      PNG
                    </button>
                    <button
                      type="button"
                      disabled={exporting || planning}
                      onClick={exportMp4}
                      className="min-h-[38px] min-w-0 truncate rounded-lg bg-emerald-600 px-2.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-40 sm:min-h-[44px]"
                    >
                      {exporting && !batch.active
                        ? `${Math.round(exportProgress * 100)}%`
                        : 'Export MP4'}
                    </button>
                  </div>

                  {exporting && !batch.active && (
                    <button
                      type="button"
                      onClick={cancelExport}
                      className="min-h-[40px] w-full rounded-lg bg-rose-600/85 px-3 text-xs font-semibold text-white transition hover:bg-rose-500"
                    >
                      Cancel Export
                    </button>
                  )}

                  <div className="space-y-1 pt-0.5">
                    <input
                      ref={scrubberRef}
                      type="range"
                      min={0}
                      max={total}
                      step={0.02}
                      defaultValue={0}
                      disabled={exporting}
                      onChange={(e) => {
                        setPlaying(false);
                        stopPreviewVo();
                        timeRef.current = Number(e.target.value);
                        drawFrame();
                      }}
                      className="w-full accent-sky-400"
                      aria-label="Timeline Scrubber"
                    />
                    <div className="flex items-center justify-between font-mono text-[10px] text-slate-400 tabular-nums">
                      <span className="truncate">{stageTitle}</span>
                      <span className="shrink-0">{total.toFixed(1)}s</span>
                    </div>
                  </div>
                </>
              )}

              {(exporting || planning) && exportProgress > 0 && (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-150"
                    style={{ width: `${Math.round(exportProgress * 100)}%` }}
                  />
                </div>
              )}

              {lastDownload && !exporting && (
                <a
                  href={lastDownload.url}
                  download={lastDownload.filename}
                  className="flex min-h-[36px] items-center justify-center truncate rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 font-mono text-[11px] text-emerald-300 transition hover:bg-emerald-500/25"
                >
                  Download {lastDownload.filename}
                </a>
              )}

              {status && (
                <p className="truncate text-center font-mono text-[10px] text-slate-300 tabular-nums lg:whitespace-normal">
                  {status}
                </p>
              )}
            </div>
          </div>
        </aside>

        {/* Right / Lower Panel: 4 Clean Sub-Tabs + Tab Viewport */}
        <main className="flex min-w-0 flex-1 flex-col lg:overflow-y-auto">
          {/* 4-Tab Bar */}
          <nav
            aria-label="Production Studio Sections"
            className="grid shrink-0 grid-cols-4 gap-1 border-b border-white/10 bg-[#070b14] p-2 sm:px-4"
          >
            {(
              [
                { id: 'scenes', label: 'Scenes' },
                { id: 'matchup', label: 'Matchup' },
                { id: 'style', label: 'Style' },
                { id: 'ai_export', label: 'AI & Export' },
              ] as Array<{ id: StudioTabId; label: string }>
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[44px] rounded-lg px-2 text-xs font-semibold whitespace-nowrap transition ${
                    active
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Active Sub-Tab Body */}
          <div className="flex-1 space-y-4 p-3 pb-8 sm:p-4">
            {/* TAB 1: SCENES */}
            {activeTab === 'scenes' && (
              <div className="space-y-3">
                {/* Compact Search Input */}
                <div className="relative">
                  <input
                    type="search"
                    value={sceneQuery}
                    onChange={(e) => setSceneQuery(e.target.value)}
                    placeholder={`Search ${SCENE_CATALOG.length} scenes...`}
                    className="min-h-[44px] w-full rounded-xl border border-white/15 bg-black/45 px-3.5 pr-10 text-sm text-white placeholder:text-slate-400 outline-none focus:border-sky-400"
                  />
                  {sceneQuery && (
                    <button
                      type="button"
                      onClick={() => setSceneQuery('')}
                      aria-label="Clear scene search"
                      className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-xs text-slate-300 hover:bg-white/10"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Single Horizontal Scrollable Group Filter Row */}
                <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <button
                    type="button"
                    onClick={() => setSceneGroupFilter('ALL')}
                    className={`min-h-[38px] shrink-0 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition ${
                      sceneGroupFilter === 'ALL'
                        ? 'bg-sky-600 text-white'
                        : 'bg-white/5 text-slate-300 hover:bg-white/15'
                    }`}
                  >
                    All ({SCENE_CATALOG.length})
                  </button>
                  {SCENE_GROUP_ORDER.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setSceneGroupFilter(g)}
                      className={`min-h-[38px] shrink-0 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition ${
                        sceneGroupFilter === g
                          ? 'bg-sky-600 text-white'
                          : 'bg-white/5 text-slate-300 hover:bg-white/15'
                      }`}
                    >
                      {GROUP_SHORT_LABELS[g]}
                    </button>
                  ))}
                </div>

                {/* 2-Column Mobile Grid (expands cleanly on wider screens) */}
                {filteredScenes.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-400">
                    No scenes matched "{sceneQuery}".
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 xl:grid-cols-4">
                    {filteredScenes.map((d) => {
                      const active = d.id === sceneId && mode === 'scene';
                      return (
                        <button
                          key={d.id}
                          type="button"
                          disabled={exporting}
                          onClick={() => {
                            stopPreviewVo(true);
                            unlockPreviewSound();
                            setSceneId(d.id);
                            setMode('scene');
                            setPlaying(true);
                            timeRef.current = 0;
                          }}
                          className={`flex min-h-[44px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                            active
                              ? 'border-sky-400 bg-sky-500/20 text-white'
                              : 'border-white/10 bg-black/30 text-slate-200 hover:bg-white/10'
                          }`}
                        >
                          <span className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                            {String(d.index).padStart(2, '0')}
                          </span>
                          <span className="truncate font-medium">{d.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: MATCHUP (Countries, Swap, Theater, Pacing) */}
            {activeTab === 'matchup' && (
              <div className="space-y-4">
                <section className="space-y-2.5 rounded-xl border border-white/10 bg-slate-900/55 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-slate-200">
                      Blue vs. Red Countries
                    </h3>
                    <span className="text-[11px] text-slate-400">
                      {COUNTRIES.length} countries
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                    <button
                      type="button"
                      disabled={exporting}
                      onClick={() => {
                        setCountryPickerSide('blue');
                        setCountryQuery('');
                      }}
                      className="flex min-h-[48px] items-center justify-between gap-2.5 rounded-xl border border-sky-400/35 bg-sky-950/35 px-3 py-2 text-left transition hover:bg-sky-900/40 disabled:opacity-45"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <MiniFlagSvg
                          flag={blueCountry?.flag}
                          fallbackPrimary={localThemes.blue.primary}
                          fallbackAccent={localThemes.blue.armorHighlight}
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] font-medium text-sky-300">
                            Blue · {blueCountry?.iso ?? 'CUSTOM'}
                          </div>
                          <div className="truncate text-sm font-semibold text-white">
                            {localThemes.blue.name}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs text-slate-400">Pick</span>
                    </button>

                    <button
                      type="button"
                      disabled={exporting}
                      onClick={handleSwapSides}
                      className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 text-xs font-semibold text-slate-100 transition hover:bg-white/15 disabled:opacity-45"
                    >
                      <span aria-hidden="true">⇄</span>
                      <span className="whitespace-nowrap">Swap</span>
                    </button>

                    <button
                      type="button"
                      disabled={exporting}
                      onClick={() => {
                        setCountryPickerSide('red');
                        setCountryQuery('');
                      }}
                      className="flex min-h-[48px] items-center justify-between gap-2.5 rounded-xl border border-rose-400/35 bg-rose-950/35 px-3 py-2 text-left transition hover:bg-rose-900/40 disabled:opacity-45"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <MiniFlagSvg
                          flag={redCountry?.flag}
                          fallbackPrimary={localThemes.red.primary}
                          fallbackAccent={localThemes.red.armorHighlight}
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] font-medium text-rose-300">
                            Red · {redCountry?.iso ?? 'CUSTOM'}
                          </div>
                          <div className="truncate text-sm font-semibold text-white">
                            {localThemes.red.name}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs text-slate-400">Pick</span>
                    </button>
                  </div>
                </section>

                <section className="space-y-2.5 rounded-xl border border-white/10 bg-slate-900/55 p-3.5">
                  <h3 className="text-xs font-semibold text-slate-200">Scenario / Theater</h3>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {PRODUCTION_THEATERS.map((th) => {
                      const active = theaterId === th.id;
                      return (
                        <button
                          key={th.id}
                          type="button"
                          disabled={exporting}
                          onClick={() => handleSelectTheater(th.id)}
                          className={`min-h-[44px] truncate rounded-lg border px-2.5 text-xs font-medium transition ${
                            active
                              ? 'border-amber-400/75 bg-amber-500/20 text-amber-100'
                              : 'border-white/10 bg-black/30 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {th.label}
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="space-y-2.5 rounded-xl border border-white/10 bg-slate-900/55 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-slate-200">Pacing</h3>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {PACING_PRESETS[pacing].rangeLabel}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {PACING_ORDER.map((id) => {
                      const p = PACING_PRESETS[id];
                      const active = pacing === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          disabled={exporting}
                          onClick={() => setPacing(id)}
                          className={`flex min-h-[48px] flex-col items-start justify-center rounded-lg border px-3 py-1.5 text-left transition ${
                            active
                              ? 'border-sky-400/80 bg-sky-500/20 text-white'
                              : 'border-white/10 bg-black/30 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          <span className="text-xs font-semibold whitespace-nowrap">{p.label}</span>
                          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                            {p.rangeLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}

            {/* TAB 3: STYLE (Faction Badges & Transitions) */}
            {activeTab === 'style' && (
              <div className="space-y-4">
                <section className="space-y-2.5 rounded-xl border border-white/10 bg-slate-900/55 p-3.5">
                  <h3 className="text-xs font-semibold text-slate-200">Faction Badge Style</h3>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {BADGE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={exporting}
                        onClick={() => setVoxStyle((prev) => ({ ...prev, badgeStyle: opt.id }))}
                        className={`min-h-[44px] rounded-lg border px-2.5 text-xs font-medium transition ${
                          voxStyle.badgeStyle === opt.id
                            ? 'border-sky-400/80 bg-sky-500/20 text-white'
                            : 'border-white/10 bg-black/30 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="space-y-2.5 rounded-xl border border-white/10 bg-slate-900/55 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-slate-200">
                      Bleed-In / Wipe Transition
                    </h3>
                    <span className="text-[11px] text-slate-400">Tap to preview live</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                    {TRANSITION_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={exporting}
                        onClick={() => {
                          setVoxStyle((prev) => ({ ...prev, transitionStyle: opt.id }));
                          timeRef.current = 0;
                          setPlaying(true);
                        }}
                        className={`min-h-[44px] rounded-lg border px-2.5 text-xs font-medium transition ${
                          voxStyle.transitionStyle === opt.id
                            ? 'border-amber-400/80 bg-amber-500/20 text-amber-100'
                            : 'border-white/10 bg-black/30 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {/* TAB 4: AI & EXPORT (Topic Brief, 8-Beat Storyboard, Batch Extract, Collapsed Keys) */}
            {activeTab === 'ai_export' && (
              <div className="space-y-4">
                {/* Topic Brief & AI Script + Orus TTS */}
                <section className="space-y-3 rounded-xl border border-white/10 bg-slate-900/55 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-slate-200">
                      AI Director · 8-Beat Script &amp; Orus VO
                    </h3>
                    <span className="text-[11px] text-slate-400">
                      {activeTheater.label} · {localThemes.blue.name} vs {localThemes.red.name}
                    </span>
                  </div>

                  <textarea
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder={`Topic brief (e.g. ${localThemes.blue.name} vs ${localThemes.red.name}: ${activeTheater.promptHint})`}
                    className="h-20 w-full rounded-xl border border-white/15 bg-black/45 p-3 text-sm text-white placeholder:text-slate-400 outline-none focus:border-sky-400"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={runGenerateScriptAndVo}
                      disabled={planning || exporting}
                      className="min-h-[44px] flex-1 rounded-xl bg-sky-600 px-4 text-xs font-semibold text-white transition hover:bg-sky-500 disabled:opacity-40 sm:flex-none"
                    >
                      {planning ? 'Generating Script + VO…' : 'Generate Script + VO'}
                    </button>
                    {pacedShots.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          stopPreviewVo(true);
                          unlockPreviewSound();
                          setMode(mode === 'sequence' ? 'scene' : 'sequence');
                          timeRef.current = 0;
                        }}
                        className="min-h-[44px] rounded-xl bg-white/10 px-3.5 text-xs font-medium text-white transition hover:bg-white/20"
                      >
                        {mode === 'sequence' ? 'Single Scene' : `Play Sequence (${pacedShots.length})`}
                      </button>
                    )}
                    {pacedShots.length > 0 && (
                      <span className="ml-auto font-mono text-xs text-amber-300 tabular-nums">
                        {shotListDuration(pacedShots, pacing).toFixed(1)}s
                      </span>
                    )}
                  </div>

                  {validationNotes.length > 0 && (
                    <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 font-mono text-[11px] text-amber-200">
                      {validationNotes.join(' · ')}
                    </div>
                  )}

                  {pacedShots.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-medium text-slate-400">
                        8-Beat Storyboard (tap beat to preview VO)
                      </div>
                      <div className="grid gap-1.5 sm:grid-cols-2">
                        {pacedShots.map((s, idx) => {
                          const sDef = getSceneById(s.sceneId);
                          const dur =
                            s.durationSec ??
                            resolvePacedDuration(sDef.durationSec, pacing, s.voBuffer?.duration);
                          let beatStart = 0;
                          for (let k = 0; k < idx; k++) {
                            beatStart +=
                              pacedShots[k].durationSec ??
                              resolvePacedDuration(
                                getSceneById(pacedShots[k].sceneId).durationSec,
                                pacing,
                                pacedShots[k].voBuffer?.duration,
                              );
                          }
                          return (
                            <button
                              key={`${s.sceneId}-${idx}`}
                              type="button"
                              onClick={() => {
                                stopPreviewVo(true);
                                unlockPreviewSound();
                                setMode('sequence');
                                setPlaying(true);
                                timeRef.current = beatStart;
                                drawFrame();
                              }}
                              className="flex min-h-[48px] w-full flex-col justify-center gap-0.5 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-left transition hover:border-sky-400/50 hover:bg-white/10"
                            >
                              <div className="flex w-full items-center justify-between gap-2 text-xs">
                                <span className="truncate font-semibold text-slate-100">
                                  <span className="font-mono text-sky-400 tabular-nums">
                                    B{idx + 1}·{String(sDef.index).padStart(2, '0')}
                                  </span>{' '}
                                  {sDef.label}
                                </span>
                                <span className="shrink-0 font-mono text-[11px] text-amber-300 tabular-nums">
                                  {s.voBuffer ? 'VO · ' : ''}
                                  {dur.toFixed(1)}s
                                </span>
                              </div>
                              <div className="line-clamp-1 text-[11px] text-slate-400">
                                {s.voText ?? sDef.subtitle}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </section>

                {/* Batch Extract (Group or All 83 MP4s) */}
                <section className="space-y-3 rounded-xl border border-emerald-500/25 bg-emerald-950/15 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold text-emerald-200">
                        Batch Extract (60fps MP4)
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Sequential download with mobile buffer cleanup
                      </p>
                    </div>
                    <div className="flex items-center gap-1 rounded-lg bg-black/45 p-1">
                      <button
                        type="button"
                        disabled={exporting}
                        onClick={() => setBatchScope('all')}
                        className={`min-h-[38px] rounded-md px-2.5 text-xs font-medium transition ${
                          batchScope === 'all'
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        All {SCENE_CATALOG.length}
                      </button>
                      <button
                        type="button"
                        disabled={exporting}
                        onClick={() => setBatchScope('group')}
                        className={`min-h-[38px] rounded-md px-2.5 text-xs font-medium transition ${
                          batchScope === 'group'
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        Group ({currentGroupScenes.length})
                      </button>
                    </div>
                  </div>

                  {batchScope === 'group' && (
                    <label className="block text-xs text-slate-400">
                      <span className="mb-1 block">Target Group</span>
                      <select
                        value={batchGroup}
                        disabled={exporting}
                        onChange={(e) => setBatchGroup(e.target.value as SceneGroup)}
                        className="min-h-[44px] w-full rounded-xl border border-white/15 bg-black/50 px-3 text-xs text-slate-100 outline-none focus:border-emerald-400"
                      >
                        {SCENE_GROUP_ORDER.map((g) => (
                          <option key={g} value={g}>
                            {SCENE_GROUP_LABELS[g]} ({scenesInGroup(g).length} clips)
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  {!batch.active ? (
                    <button
                      type="button"
                      disabled={exporting || planning}
                      onClick={() => runBatchExtract(batchScope)}
                      className="min-h-[46px] w-full rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-40"
                    >
                      {batchScope === 'all'
                        ? `Extract All ${SCENE_CATALOG.length} Scenes (MP4)`
                        : `Extract ${currentGroupScenes.length} Group Scenes (MP4)`}
                    </button>
                  ) : (
                    <div className="space-y-2.5 rounded-xl border border-emerald-400/25 bg-black/45 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs tabular-nums">
                        <span className="font-semibold text-emerald-200">
                          Scene {batch.currentIndex} / {batch.total} — {batch.currentLabel}
                        </span>
                        <span className="text-slate-300">
                          {Math.round(batch.clipProgress * 100)}%
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full bg-emerald-400 transition-all duration-150"
                          style={{
                            width: `${Math.round(
                              ((batch.currentIndex - 1 + batch.clipProgress) /
                                Math.max(1, batch.total)) *
                                100,
                            )}%`,
                          }}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={toggleBatchPause}
                          className="min-h-[42px] rounded-lg border border-amber-400/40 bg-amber-500/20 px-3 text-xs font-semibold text-amber-100 transition hover:bg-amber-500/30"
                        >
                          {batch.paused ? 'Resume' : 'Pause'}
                        </button>
                        <button
                          type="button"
                          onClick={cancelExport}
                          className="min-h-[42px] rounded-lg bg-rose-600/85 px-3 text-xs font-semibold text-white transition hover:bg-rose-500"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </section>

                {/* Collapsed-by-Default API Keys Accordion */}
                <section className="rounded-xl border border-white/10 bg-slate-900/45">
                  <button
                    type="button"
                    aria-expanded={keysOpen}
                    onClick={() => setKeysOpen((k) => !k)}
                    className="flex min-h-[46px] w-full items-center justify-between gap-3 px-3.5 text-left transition hover:bg-white/5"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-200">
                        API Keys (Gemini / Groq)
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {geminiKey ? 'Gemini saved' : 'Gemini not set'} ·{' '}
                        {groqKey ? 'Groq saved' : 'Groq optional'}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-xs text-slate-300">
                      {keysOpen ? 'Hide −' : 'Edit +'}
                    </span>
                  </button>

                  {keysOpen && (
                    <div className="grid gap-2.5 border-t border-white/10 p-3.5 sm:grid-cols-2">
                      <label className="block text-[11px] text-slate-400">
                        <span className="mb-1 block">Gemini API Key (Orus TTS + fallback)</span>
                        <input
                          type="password"
                          value={geminiKey}
                          onChange={(e) => handleGeminiKeyChange(e.target.value)}
                          placeholder="AIza… (saved locally)"
                          className="min-h-[44px] w-full rounded-lg border border-white/15 bg-black/50 px-3 text-xs text-slate-100 outline-none focus:border-sky-500"
                          autoComplete="off"
                        />
                      </label>

                      <label className="block text-[11px] text-slate-400">
                        <span className="mb-1 block">Optional Groq Key (llama-3.3-70b JSON)</span>
                        <input
                          type="password"
                          value={groqKey}
                          onChange={(e) => handleGroqKeyChange(e.target.value)}
                          placeholder="gsk_… (optional fast draft)"
                          className="min-h-[44px] w-full rounded-lg border border-white/15 bg-black/50 px-3 text-xs text-slate-100 outline-none focus:border-sky-500"
                          autoComplete="off"
                        />
                      </label>
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Searchable Worldwide Country Picker Modal / Mobile Sheet */}
      {countryPickerSide && (
        <div
          className="fixed inset-0 z-60 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setCountryPickerSide(null)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-t-2xl border border-white/15 bg-[#0b111e] shadow-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Select {countryPickerSide === 'blue' ? 'Blue' : 'Red'} Side Country
                </h3>
                <p className="text-xs text-slate-400">
                  {COUNTRIES.length} countries + tactical color presets
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCountryPickerSide(null)}
                className="min-h-[40px] rounded-lg border border-white/15 px-3 text-xs font-medium text-slate-200 hover:bg-white/10"
              >
                Done
              </button>
            </div>

            <div className="space-y-2.5 border-b border-white/10 p-3.5">
              <input
                type="search"
                autoFocus
                value={countryQuery}
                onChange={(e) => setCountryQuery(e.target.value)}
                placeholder="Search any country or ISO code (e.g. India, US, JP, France)…"
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-black/50 px-3.5 text-sm text-white outline-none focus:border-sky-400"
              />
              <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {REGIONS.map((reg) => (
                  <button
                    key={reg}
                    type="button"
                    onClick={() => setCountryRegion(reg)}
                    className={`min-h-[36px] shrink-0 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition ${
                      countryRegion === reg
                        ? 'bg-sky-600 text-white'
                        : 'bg-white/5 text-slate-300 hover:bg-white/15'
                    }`}
                  >
                    {reg}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5">
              {countryRegion === 'Tactical' ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {FACTION_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handlePickTacticalPreset(preset)}
                      className="flex min-h-[48px] items-center gap-2.5 rounded-xl border border-white/10 bg-black/35 px-3 text-left transition hover:border-sky-400/60 hover:bg-white/10"
                    >
                      <MiniFlagSvg
                        fallbackPrimary={preset.primary}
                        fallbackAccent={preset.armorHighlight}
                      />
                      <span className="truncate text-xs font-medium text-slate-100">
                        {preset.name}
                      </span>
                    </button>
                  ))}
                </div>
              ) : filteredCountries.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  No countries matched "{countryQuery}".
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {filteredCountries.map((c) => {
                    const isSelected = localThemes[countryPickerSide].id === `country:${c.iso}`;
                    return (
                      <button
                        key={c.iso}
                        type="button"
                        onClick={() => handlePickCountry(c)}
                        className={`flex min-h-[48px] items-center justify-between gap-2.5 rounded-xl border px-3 text-left transition ${
                          isSelected
                            ? 'border-sky-400 bg-sky-500/20 text-white'
                            : 'border-white/10 bg-black/30 text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <MiniFlagSvg
                            flag={c.flag}
                            fallbackPrimary={c.primary}
                            fallbackAccent={c.highlight}
                          />
                          <span className="truncate text-sm font-medium">{c.name}</span>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-slate-400">
                          {c.iso}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

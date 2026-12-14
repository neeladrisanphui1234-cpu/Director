import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SCENARIOS, SCENARIO_ORDER } from '../sim/scenarios';
import type { Faction, FactionTheme, ScenarioId } from '../sim/types';
import {
  SCENE_CATALOG,
  SCENE_GROUP_LABELS,
  SCENE_GROUP_ORDER,
  getSceneById,
  scenesInGroup,
  type SceneId,
} from '../sim/sceneCatalog';
import {
  PRODUCTION_H,
  PRODUCTION_W,
  exportProductionMp4,
  renderProductionScene,
  renderShotList,
  shotListDuration,
  type ShotCue,
} from '../capture/ProductionRenderer';
import {
  generateScriptAndVoiceover,
  loadGeminiApiKey,
  loadGroqApiKey,
  saveGeminiApiKey,
  saveGroqApiKey,
} from '../capture/DirectorAiClient';

interface ProductionTabProps {
  open: boolean;
  onClose: () => void;
  factionThemes: Record<Faction, FactionTheme>;
  scenarioId?: ScenarioId;
}

const SCENARIO_SHORT: Record<ScenarioId, string> = {
  city_skyline: 'City',
  hormuz: 'Hormuz',
  taiwan: 'Taiwan',
  antarctica: 'Antarctica',
  ladakh: 'Ladakh',
};

export function ProductionTab({ open, onClose, factionThemes, scenarioId }: ProductionTabProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrubberRef = useRef<HTMLInputElement>(null);

  const [sceneId, setSceneId] = useState<SceneId>('AWACS_SWEEP');
  const [theater, setTheater] = useState<ScenarioId>(scenarioId ?? 'ladakh');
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

  const timeRef = useRef(0);
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const exportingRef = useRef(exporting);
  exportingRef.current = exporting;
  const themesRef = useRef(factionThemes);
  themesRef.current = factionThemes;
  const exportAbortRef = useRef<AbortController | null>(null);
  const lastMp4UrlRef = useRef<string | null>(null);

  // Live preview audio context for Orus VO playback sync
  const previewAudioCtxRef = useRef<AudioContext | null>(null);
  const previewSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const activeVoBeatRef = useRef<number>(-1);

  useEffect(() => {
    if (scenarioId) setTheater(scenarioId);
  }, [scenarioId]);

  const stopPreviewVo = useCallback(() => {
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
  }, []);

  useEffect(() => {
    return () => {
      stopPreviewVo();
      exportAbortRef.current?.abort();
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
  const total = useMemo(
    () => (mode === 'sequence' && shots.length ? shotListDuration(shots) : def.durationSec),
    [mode, shots, def.durationSec],
  );

  const syncPreviewVo = useCallback(
    (t: number) => {
      if (!open || !playingRef.current || exportingRef.current || mode !== 'sequence' || !shots.length) {
        if (previewSourceRef.current) stopPreviewVo();
        return;
      }
      let start = 0;
      let hitIdx = -1;
      let hitOffset = 0;
      for (let i = 0; i < shots.length; i++) {
        const dur = shots[i].durationSec ?? getSceneById(shots[i].sceneId).durationSec;
        if (t < start + dur) {
          hitIdx = i;
          hitOffset = t - start;
          break;
        }
        start += dur;
      }
      if (hitIdx === -1) {
        stopPreviewVo();
        return;
      }
      if (activeVoBeatRef.current !== hitIdx) {
        stopPreviewVo();
        activeVoBeatRef.current = hitIdx;
        const buf = shots[hitIdx].voBuffer;
        const voStartOffset = Math.max(0, hitOffset - 0.08);
        if (buf && voStartOffset < buf.duration - 0.08 && typeof AudioContext !== 'undefined') {
          if (!previewAudioCtxRef.current) {
            previewAudioCtxRef.current = new AudioContext();
          }
          const actx = previewAudioCtxRef.current;
          if (actx.state === 'suspended') void actx.resume();
          const src = actx.createBufferSource();
          src.buffer = buf;
          src.connect(actx.destination);
          src.start(0, voStartOffset);
          previewSourceRef.current = src;
        }
      }
    },
    [mode, open, shots, stopPreviewVo],
  );

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const t = timeRef.current;
    if (mode === 'sequence' && shots.length) {
      renderShotList(ctx, shots, t, themesRef.current);
      syncPreviewVo(t);
    } else {
      renderProductionScene(ctx, sceneId, t, themesRef.current, { isBeatOne: t < 2.0 });
    }
    if (scrubberRef.current) {
      scrubberRef.current.value = t.toFixed(2);
    }
  }, [mode, shots, sceneId, syncPreviewVo]);

  useEffect(() => {
    timeRef.current = 0;
    stopPreviewVo();
  }, [open, sceneId, mode, stopPreviewVo]);

  useEffect(() => {
    if (!playing || exporting || !open) {
      stopPreviewVo();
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
          if (next < prev) stopPreviewVo();
          timeRef.current = next;
        }
        drawFrame();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [open, total, drawFrame, stopPreviewVo]);

  const handleGeminiKeyChange = (val: string) => {
    setGeminiKey(val);
    saveGeminiApiKey(val);
  };

  const handleGroqKeyChange = (val: string) => {
    setGroqKey(val);
    saveGroqApiKey(val);
  };

  const runGenerateScriptAndVo = async () => {
    const briefText = topic.trim() || `${SCENARIOS[theater].name} flashpoint escalation`;
    if (!topic.trim()) setTopic(briefText);
    stopPreviewVo();
    setPlanning(true);
    setValidationNotes([]);
    setStatus('Generating 8-beat script…');
    try {
      const plan = await generateScriptAndVoiceover(briefText, {
        geminiApiKey: geminiKey,
        groqApiKey: groqKey,
        scenarioId: theater,
        maxShots: 8,
        onProgress: (msg, prog) => {
          setExportProgress(prog);
          setStatus(msg);
        },
      });
      setShots(plan.shots);
      setMode('sequence');
      setPlaying(true);
      timeRef.current = 0;
      setValidationNotes(plan.validationNotes);
      setPlanSource(`${plan.source.toUpperCase()} · VO: ${plan.ttsSource.toUpperCase()}`);
      setStatus(
        `${plan.shots.length} beats (${plan.totalDurationSec.toFixed(1)}s) via ${plan.source} · Orus ${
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

  const exportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `${sceneId.toLowerCase()}.png`;
    a.click();
  };

  const cancelExport = () => {
    exportAbortRef.current?.abort();
  };

  const exportMp4 = async () => {
    if (exportingRef.current) return;
    stopPreviewVo();
    const activeShots: ShotCue[] = mode === 'sequence' && shots.length ? shots : [{ sceneId }];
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
        signal: ctrl.signal,
        onProgress: (p) => {
          setExportProgress(p.progress);
          setStatus(p.message);
        },
      });

      if (lastMp4UrlRef.current) {
        URL.revokeObjectURL(lastMp4UrlRef.current);
      }
      const url = URL.createObjectURL(res.blob);
      lastMp4UrlRef.current = url;
      const filename =
        mode === 'sequence' && shots.length
          ? `compute_iron_${theater}_60fps.mp4`
          : `${sceneId.toLowerCase()}_60fps.mp4`;

      setLastDownload({ url, filename });
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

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

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#05080e]/95 text-slate-100 backdrop-blur">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-3">
          <h2 className="font-mono text-sm uppercase tracking-widest">
            Production · {SCENE_CATALOG.length} Scenes
          </h2>
          {planSource && (
            <span className="rounded bg-sky-500/20 px-2 py-0.5 font-mono text-[10px] text-sky-300">
              {planSource}
            </span>
          )}
        </div>
        <button onClick={onClose} className="rounded border border-white/20 px-3 py-1 text-xs hover:bg-white/10">
          Close
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 lg:flex-row">
        <div className="flex flex-col items-center gap-3 lg:w-[360px]">
          <canvas
            ref={canvasRef}
            width={PRODUCTION_W}
            height={PRODUCTION_H}
            className="aspect-[9/16] w-full max-w-[320px] rounded border border-white/15 bg-black"
          />
          <div className="flex flex-wrap justify-center gap-2 text-xs">
            <button
              className="rounded bg-white/10 px-3 py-1 hover:bg-white/20 disabled:opacity-40"
              disabled={exporting}
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? 'Pause' : 'Play'}
            </button>
            <button
              className="rounded bg-white/10 px-3 py-1 hover:bg-white/20 disabled:opacity-40"
              disabled={exporting}
              onClick={exportPng}
            >
              PNG
            </button>
            <button
              className="rounded bg-emerald-600/90 px-3 py-1 font-medium hover:bg-emerald-500 disabled:opacity-40"
              disabled={exporting || planning}
              onClick={exportMp4}
            >
              {exporting ? `Exporting ${Math.round(exportProgress * 100)}%` : 'Export 60fps MP4'}
            </button>
            {exporting && (
              <button
                className="rounded bg-rose-600/80 px-2.5 py-1 hover:bg-rose-500"
                onClick={cancelExport}
              >
                Cancel
              </button>
            )}
          </div>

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
            className="w-full max-w-[320px]"
            aria-label="Scrub"
          />

          {(exporting || planning) && exportProgress > 0 && (
            <div className="h-1.5 w-full max-w-[320px] overflow-hidden rounded bg-white/10">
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
              className="rounded border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 font-mono text-[11px] text-emerald-300 hover:bg-emerald-500/25"
            >
              Download {lastDownload.filename}
            </a>
          )}

          {status && (
            <p className="max-w-[320px] text-center font-mono text-[11px] text-slate-300">{status}</p>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-4">
          <div className="space-y-3 rounded border border-white/10 bg-black/25 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[11px] uppercase tracking-widest text-slate-400">
                AI Director · Groq + Gemini Orus TTS
              </p>
              <div className="flex flex-wrap gap-1">
                {SCENARIO_ORDER.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTheater(id)}
                    className={`rounded px-2 py-0.5 font-mono text-[10px] transition ${
                      theater === id
                        ? 'bg-amber-500/30 text-amber-200 ring-1 ring-amber-400/60'
                        : 'bg-white/5 text-slate-400 hover:bg-white/10'
                    }`}
                  >
                    {SCENARIO_SHORT[id]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <label className="block text-[11px] text-slate-400">
                <span className="mb-1 block font-mono uppercase tracking-wider">
                  Gemini API Key (Orus TTS + fallback)
                </span>
                <input
                  type="password"
                  value={geminiKey}
                  onChange={(e) => handleGeminiKeyChange(e.target.value)}
                  placeholder="AIza… (saved in browser localStorage)"
                  className="w-full rounded border border-white/10 bg-black/50 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-sky-500"
                  autoComplete="off"
                />
              </label>

              <label className="block text-[11px] text-slate-400">
                <span className="mb-1 block font-mono uppercase tracking-wider">
                  Optional Groq Key (llama-3.3-70b JSON)
                </span>
                <input
                  type="password"
                  value={groqKey}
                  onChange={(e) => handleGroqKeyChange(e.target.value)}
                  placeholder="gsk_… (optional fast script draft)"
                  className="w-full rounded border border-white/10 bg-black/50 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-sky-500"
                  autoComplete="off"
                />
              </label>
            </div>

            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Short Topic / Scenario Prompt
              </label>
              <textarea
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Ladakh ridge flashpoint: what happens if rival armored brigades clash at 4,900m"
                className="h-16 w-full rounded border border-white/10 bg-black/50 p-2 text-sm text-slate-100 outline-none focus:border-sky-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={runGenerateScriptAndVo}
                disabled={planning || exporting}
                className="rounded bg-sky-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-sky-500 disabled:opacity-40"
              >
                {planning ? 'Generating Script + VO…' : 'Generate Script + VO'}
              </button>
              {shots.length > 0 && (
                <button
                  onClick={() => {
                    stopPreviewVo();
                    setMode(mode === 'sequence' ? 'scene' : 'sequence');
                    timeRef.current = 0;
                  }}
                  className="rounded bg-white/10 px-3 py-1.5 text-xs hover:bg-white/20"
                >
                  {mode === 'sequence' ? 'Single scene' : `Play sequence (${shots.length})`}
                </button>
              )}
              {shots.length > 0 && (
                <span className="ml-auto font-mono text-[11px] text-amber-300">
                  {total.toFixed(1)}s · {shots.length} beats
                </span>
              )}
            </div>

            {validationNotes.length > 0 && (
              <div className="rounded border border-amber-400/30 bg-amber-500/10 px-2.5 py-1.5 font-mono text-[10px] text-amber-200">
                {validationNotes.join(' · ')}
              </div>
            )}

            {shots.length > 0 && (
              <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
                {shots.map((s, idx) => {
                  const sDef = getSceneById(s.sceneId);
                  const dur = s.durationSec ?? sDef.durationSec;
                  let beatStart = 0;
                  for (let k = 0; k < idx; k++) {
                    beatStart += shots[k].durationSec ?? getSceneById(shots[k].sceneId).durationSec;
                  }
                  return (
                    <button
                      key={`${s.sceneId}-${idx}`}
                      type="button"
                      onClick={() => {
                        stopPreviewVo();
                        setMode('sequence');
                        timeRef.current = beatStart;
                        drawFrame();
                      }}
                      className="flex w-full items-start gap-2 rounded border border-white/10 bg-black/35 px-2 py-1 text-left text-[11px] hover:bg-white/10"
                    >
                      <span className="shrink-0 font-mono text-sky-400">
                        B{idx + 1}·{String(sDef.index).padStart(2, '0')}
                      </span>
                      <span className="shrink-0 font-mono text-slate-300">{sDef.label}</span>
                      <span className="min-w-0 flex-1 truncate text-slate-400">
                        {s.voText ?? sDef.subtitle}
                      </span>
                      {s.voBuffer && (
                        <span className="shrink-0 rounded bg-emerald-500/20 px-1 font-mono text-[9px] text-emerald-300">
                          ORUS
                        </span>
                      )}
                      <span className="shrink-0 font-mono text-amber-300">{dur.toFixed(1)}s</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {SCENE_GROUP_ORDER.map((g) => (
            <div key={g}>
              <p className="mb-1 font-mono text-[11px] uppercase tracking-widest text-slate-400">
                {SCENE_GROUP_LABELS[g]}
              </p>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {scenesInGroup(g).map((d) => (
                  <button
                    key={d.id}
                    onClick={() => {
                      stopPreviewVo();
                      setSceneId(d.id);
                      setMode('scene');
                      setPlaying(true);
                      timeRef.current = 0;
                    }}
                    className={`rounded border px-2 py-1.5 text-left text-xs transition ${
                      d.id === sceneId && mode === 'scene'
                        ? 'border-sky-400 bg-sky-500/20'
                        : 'border-white/10 hover:bg-white/10'
                    }`}
                  >
                    <span className="font-mono text-slate-400">{String(d.index).padStart(2, '0')}</span> {d.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <p className="font-mono text-[10px] text-slate-500">{SCENE_CATALOG.length} scenes loaded</p>
        </div>
      </div>
    </div>
  );
}

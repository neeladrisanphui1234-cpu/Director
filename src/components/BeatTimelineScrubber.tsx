import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  resolveShotDuration,
  type PacingPresetId,
  type ShotCue,
} from '../capture/ProductionRenderer';
import { getSceneById } from '../sim/sceneCatalog';

export interface BeatTimelineScrubberHandle {
  syncPlayhead: (tSec: number) => void;
}

export interface BeatTimelineScrubberProps {
  shots: ShotCue[];
  pacing: PacingPresetId;
  totalDuration: number;
  stageTitle: string;
  disabled?: boolean;
  canEditBeats?: boolean;
  onScrubStart?: () => void;
  onScrubTime: (tSec: number) => void;
  onResizeBeat?: (beatIndex: number, nextDurationSec: number) => void;
  onFitBeatToVo?: (beatIndex: number) => void;
}

const WAVEFORM_BUCKETS = 48;
const waveformPeakCache = new WeakMap<AudioBuffer, Float32Array>();

function extractWaveformPeaks(buffer: AudioBuffer): Float32Array {
  const cached = waveformPeakCache.get(buffer);
  if (cached) return cached;

  const peaks = new Float32Array(WAVEFORM_BUCKETS);
  const channelCount = Math.max(1, buffer.numberOfChannels);
  const sampleLength = buffer.length;
  if (sampleLength <= 0) {
    waveformPeakCache.set(buffer, peaks);
    return peaks;
  }

  const ch0 = buffer.getChannelData(0);
  const ch1 = channelCount > 1 ? buffer.getChannelData(1) : null;
  const samplesPerBucket = Math.max(1, Math.floor(sampleLength / WAVEFORM_BUCKETS));
  const step = Math.max(1, Math.floor(samplesPerBucket / 24));

  let maxRms = 0;
  for (let b = 0; b < WAVEFORM_BUCKETS; b++) {
    const start = Math.floor((b / WAVEFORM_BUCKETS) * sampleLength);
    const end = Math.min(sampleLength, Math.floor(((b + 1) / WAVEFORM_BUCKETS) * sampleLength));
    let sumSq = 0;
    let count = 0;
    for (let i = start; i < end; i += step) {
      const s = ch1 ? (ch0[i] + ch1[i]) * 0.5 : ch0[i];
      sumSq += s * s;
      count++;
    }
    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    peaks[b] = rms;
    if (rms > maxRms) maxRms = rms;
  }

  const norm = maxRms > 0.005 ? 1 / maxRms : 1;
  for (let b = 0; b < WAVEFORM_BUCKETS; b++) {
    peaks[b] = Math.min(1, peaks[b] * norm);
  }

  waveformPeakCache.set(buffer, peaks);
  return peaks;
}

function formatShortCameraTag(cameraMode?: string): string {
  if (!cameraMode) return '';
  return cameraMode
    .replace(/_ORBIT|_OVERWATCH|_CHASE|_TRACK|_FOLLOW/g, '')
    .replace(/_/g, ' ')
    .slice(0, 10);
}

interface BeatLayout {
  index: number;
  shot: ShotCue;
  label: string;
  cameraTag: string;
  startSec: number;
  durationSec: number;
  widthPct: number;
  voDurationSec: number;
  voOverhangSec: number;
  peaks: Float32Array | null;
}

export const BeatTimelineScrubber = forwardRef<
  BeatTimelineScrubberHandle,
  BeatTimelineScrubberProps
>(function BeatTimelineScrubber(
  {
    shots,
    pacing,
    totalDuration,
    stageTitle,
    disabled = false,
    canEditBeats = false,
    onScrubStart,
    onScrubTime,
    onResizeBeat,
    onFitBeatToVo,
  },
  ref,
) {
  const trackRef = useRef<HTMLDivElement>(null);
  const playheadLineRef = useRef<HTMLDivElement>(null);
  const playheadFillRef = useRef<HTMLDivElement>(null);
  const timeTextRef = useRef<HTMLSpanElement>(null);
  const activeTimeRef = useRef<number>(0);
  const scrubPointerIdRef = useRef<number | null>(null);
  const resizeStateRef = useRef<{
    pointerId: number;
    beatIndex: number;
    startX: number;
    initialDurSec: number;
    trackWidthPx: number;
  } | null>(null);

  const [resizingBeatIdx, setResizingBeatIdx] = useState<number | null>(null);
  const [resizePreviewDur, setResizePreviewDur] = useState<number | null>(null);

  const safeTotal = Math.max(0.5, totalDuration);

  const beatLayouts = useMemo<BeatLayout[]>(() => {
    let cursor = 0;
    return shots.map((shot, idx) => {
      const dur = resolveShotDuration(shot, pacing);
      const def = getSceneById(shot.sceneId, shot.sceneSpec);
      const voDurationSec = shot.voBuffer?.duration ?? 0;
      const voOverhangSec =
        voDurationSec > 0 ? Math.max(0, voDurationSec + 0.08 - dur) : 0;
      const layout: BeatLayout = {
        index: idx,
        shot,
        label: def.label,
        cameraTag: formatShortCameraTag(String(shot.cameraMode ?? def.group ?? '')),
        startSec: cursor,
        durationSec: dur,
        widthPct: (dur / safeTotal) * 100,
        voDurationSec,
        voOverhangSec,
        peaks: shot.voBuffer ? extractWaveformPeaks(shot.voBuffer) : null,
      };
      cursor += dur;
      return layout;
    });
  }, [pacing, safeTotal, shots]);

  useImperativeHandle(
    ref,
    () => ({
      syncPlayhead(tSec: number) {
        const clamped = Math.max(0, Math.min(safeTotal, tSec));
        activeTimeRef.current = clamped;
        const pct = Math.max(0, Math.min(100, (clamped / safeTotal) * 100));
        if (playheadLineRef.current) {
          playheadLineRef.current.style.left = `${pct.toFixed(3)}%`;
        }
        if (playheadFillRef.current) {
          playheadFillRef.current.style.width = `${pct.toFixed(3)}%`;
        }
        if (timeTextRef.current) {
          timeTextRef.current.textContent = `${clamped.toFixed(2)}s / ${safeTotal.toFixed(1)}s`;
        }
      },
    }),
    [safeTotal],
  );

  const clientXToTime = useCallback(
    (clientX: number): number => {
      const el = trackRef.current;
      if (!el) return 0;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return 0;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      return Number((ratio * safeTotal).toFixed(2));
    },
    [safeTotal],
  );

  const handleTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || resizeStateRef.current) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    scrubPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    onScrubStart?.();
    onScrubTime(clientXToTime(e.clientX));
  };

  const handleTrackPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || scrubPointerIdRef.current !== e.pointerId) return;
    onScrubTime(clientXToTime(e.clientX));
  };

  const handleTrackPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (scrubPointerIdRef.current === e.pointerId) {
      scrubPointerIdRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handleTrackKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const step = e.shiftKey ? 0.5 : 0.1;
      const delta = e.key === 'ArrowRight' ? step : -step;
      const next = Math.max(0, Math.min(safeTotal, activeTimeRef.current + delta));
      onScrubStart?.();
      onScrubTime(Number(next.toFixed(2)));
    }
  };

  const startResize = (
    e: React.PointerEvent<HTMLDivElement>,
    beatIndex: number,
    initialDurSec: number,
  ) => {
    if (disabled || !canEditBeats || !onResizeBeat) return;
    e.stopPropagation();
    e.preventDefault();
    const trackWidthPx = Math.max(120, trackRef.current?.getBoundingClientRect().width ?? 320);
    resizeStateRef.current = {
      pointerId: e.pointerId,
      beatIndex,
      startX: e.clientX,
      initialDurSec,
      trackWidthPx,
    };
    setResizingBeatIdx(beatIndex);
    setResizePreviewDur(initialDurSec);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const moveResize = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = resizeStateRef.current;
    if (!st || st.pointerId !== e.pointerId || !onResizeBeat) return;
    e.stopPropagation();
    const dx = e.clientX - st.startX;
    const secPerPx = safeTotal / st.trackWidthPx;
    const nextDur = Math.max(0.5, Math.min(12.0, Number((st.initialDurSec + dx * secPerPx).toFixed(2))));
    setResizePreviewDur(nextDur);
    onResizeBeat(st.beatIndex, nextDur);
  };

  const endResize = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = resizeStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    resizeStateRef.current = null;
    setResizingBeatIdx(null);
    setResizePreviewDur(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const hasOverhangs = beatLayouts.some((b) => b.voOverhangSec > 0.04);

  return (
    <div className="space-y-1.5 select-none">
      {/* Multi-beat proportional timeline track + VO waveforms */}
      <div
        ref={trackRef}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label="Multi-beat timeline scrubber"
        aria-valuemin={0}
        aria-valuemax={Number(safeTotal.toFixed(2))}
        aria-valuenow={Number(activeTimeRef.current.toFixed(2))}
        onPointerDown={handleTrackPointerDown}
        onPointerMove={handleTrackPointerMove}
        onPointerUp={handleTrackPointerEnd}
        onPointerCancel={handleTrackPointerEnd}
        onKeyDown={handleTrackKeyDown}
        className={`relative flex h-14 w-full overflow-hidden rounded-lg border border-white/15 bg-[#060b14] touch-none outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
          disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
        }`}
      >
        {/* Subtle progress wash behind beat blocks */}
        <div
          ref={playheadFillRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 bg-cyan-400/10"
          style={{ width: '0%' }}
        />

        {/* Proportional Beat Segments */}
        {beatLayouts.map((beat, idx) => {
          const isLast = idx === beatLayouts.length - 1;
          const isCompact = beat.widthPct < 14;
          const isTiny = beat.widthPct < 8;
          const hasOverhang = beat.voOverhangSec > 0.04;
          const leadPct = Math.min(18, (0.08 / beat.durationSec) * 100);
          const voCoveragePct =
            beat.voDurationSec > 0
              ? Math.min(100 - leadPct, (beat.voDurationSec / beat.durationSec) * 100)
              : 0;

          return (
            <div
              key={`${beat.shot.sceneId}-${idx}`}
              style={{ width: `${beat.widthPct}%` }}
              title={`B${idx + 1} · ${beat.label} (${beat.durationSec.toFixed(2)}s)${
                beat.voDurationSec > 0 ? ` · VO ${beat.voDurationSec.toFixed(2)}s` : ''
              }`}
              className={`relative flex h-full min-w-0 flex-col justify-between overflow-hidden px-1.5 py-1 ${
                !isLast ? 'border-r border-white/15' : ''
              } ${
                hasOverhang
                  ? 'bg-rose-950/25'
                  : idx % 2 === 0
                    ? 'bg-slate-900/45'
                    : 'bg-slate-800/30'
              }`}
            >
              {/* Top row: Beat # + label + duration */}
              <div className="relative z-10 flex items-center justify-between gap-1 font-mono text-[9px] leading-none">
                <span className="truncate font-semibold text-slate-100">
                  <span className="text-cyan-300">B{idx + 1}</span>
                  {!isCompact && (
                    <span className="ml-1 text-slate-300">{beat.label}</span>
                  )}
                </span>
                {!isTiny && (
                  <span className="shrink-0 text-[8.5px] text-amber-300/90 tabular-nums">
                    {resizingBeatIdx === idx && resizePreviewDur !== null
                      ? `${resizePreviewDur.toFixed(1)}s`
                      : `${beat.durationSec.toFixed(1)}s`}
                  </span>
                )}
              </div>

              {/* Middle: VO Waveform envelope aligned to +0.08s beat lead */}
              <div className="relative my-auto h-6 w-full">
                {beat.peaks ? (
                  <svg
                    viewBox={`0 0 ${WAVEFORM_BUCKETS * 2} 24`}
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    style={{
                      left: `${leadPct.toFixed(2)}%`,
                      width: `${Math.max(4, voCoveragePct).toFixed(2)}%`,
                    }}
                    className="pointer-events-none absolute inset-y-0 h-full overflow-visible"
                  >
                    {Array.from(beat.peaks).map((amp, pIdx) => {
                      const barH = Math.max(1.5, amp * 20);
                      const y = 12 - barH / 2;
                      return (
                        <rect
                          key={pIdx}
                          x={pIdx * 2 + 0.35}
                          y={y}
                          width={1.3}
                          height={barH}
                          rx={0.5}
                          fill={hasOverhang ? '#fbbf24' : '#38bdf8'}
                          fillOpacity={0.78}
                        />
                      );
                    })}
                  </svg>
                ) : (
                  <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-white/10" />
                )}

                {/* VO overhang warning badge */}
                {hasOverhang && canEditBeats && onFitBeatToVo && !isTiny && (
                  <button
                    type="button"
                    disabled={disabled}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onFitBeatToVo(idx);
                    }}
                    title={`VO exceeds beat by +${beat.voOverhangSec.toFixed(2)}s — click to fit beat duration to VO`}
                    className="absolute right-1 top-1/2 z-20 -translate-y-1/2 rounded border border-rose-400/60 bg-rose-950/90 px-1 py-0.5 font-mono text-[8px] font-bold text-rose-200 hover:bg-rose-800/90"
                  >
                    VO +{beat.voOverhangSec.toFixed(1)}s
                  </button>
                )}
              </div>

              {/* Bottom row: Camera tag */}
              <div className="relative z-10 flex items-center justify-between font-mono text-[8px] leading-none text-slate-400">
                <span className="truncate">{!isTiny ? beat.cameraTag : ''}</span>
                {beat.peaks && !isCompact && (
                  <span className="shrink-0 text-sky-300/80 tabular-nums">
                    VO {beat.voDurationSec.toFixed(1)}s
                  </span>
                )}
              </div>

              {/* Right-edge drag handle to resize beat duration */}
              {canEditBeats && onResizeBeat && (
                <div
                  role="separator"
                  aria-orientation="vertical"
                  aria-label={`Resize Beat ${idx + 1} duration`}
                  onPointerDown={(e) => startResize(e, idx, beat.durationSec)}
                  onPointerMove={moveResize}
                  onPointerUp={endResize}
                  onPointerCancel={endResize}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (beat.voDurationSec > 0 && onFitBeatToVo) {
                      onFitBeatToVo(idx);
                    }
                  }}
                  title="Drag to resize beat duration (double-click to snap to VO)"
                  className="group absolute inset-y-0 right-0 z-20 flex w-2.5 cursor-ew-resize items-center justify-center touch-none hover:bg-amber-400/20"
                >
                  <span className="h-5 w-[2px] rounded-full bg-white/25 transition group-hover:bg-amber-300" />
                </div>
              )}
            </div>
          );
        })}

        {/* Crisp 60fps Cyan Playhead Needle */}
        <div
          ref={playheadLineRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 z-30 -ml-px w-[2px] bg-[#2CE8F5] shadow-[0_0_8px_rgba(44,232,245,0.85)]"
          style={{ left: '0%' }}
        >
          <div className="absolute -top-0.5 -left-[4px] h-2 w-[10px] rounded-b-sm bg-[#2CE8F5]" />
        </div>
      </div>

      {/* Compact Timeline Status Readout */}
      <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-slate-400 tabular-nums">
        <span className="truncate">
          {stageTitle}
          {canEditBeats && shots.length > 0 && hasOverhangs ? (
            <span className="ml-1.5 text-amber-300">· Drag edge or tap VO badge to fit</span>
          ) : null}
        </span>
        <span ref={timeTextRef} className="shrink-0 text-slate-200">
          0.00s / {safeTotal.toFixed(1)}s
        </span>
      </div>
    </div>
  );
});

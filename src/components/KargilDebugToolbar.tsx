import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Pause, Play } from 'lucide-react';
import { getKargilLiveTelemetry } from '../capture/LiveSimBridge';
import { CONTINUOUS_CAMPAIGNS } from '../sim/continuousCampaigns';
import type { ContinuousCampaignId } from '../sim/KargilLevel';
import type { AspectRatioMode } from '../sim/types';

export type KargilPlaybackSpeed = 0.25 | 0.5 | 1;

export interface KargilDebugToolbarHandle {
  syncPlayhead: (tSec: number) => void;
}

export interface KargilDebugToolbarProps {
  campaignId?: ContinuousCampaignId;
  playing: boolean;
  speed: KargilPlaybackSpeed;
  aspectRatio: AspectRatioMode;
  disabled?: boolean;
  exporting?: boolean;
  onTogglePlay: () => void;
  onChangeSpeed: (nextSpeed: KargilPlaybackSpeed) => void;
  onChangeAspectRatio: (nextRatio: AspectRatioMode) => void;
  onScrubStart?: () => void;
  onSeek: (tSec: number) => void;
  onExportMp4: () => void;
}

const SPEED_OPTIONS: KargilPlaybackSpeed[] = [0.25, 0.5, 1];
const ASPECT_OPTIONS: AspectRatioMode[] = ['9:16', '16:9'];

function findBeatIndex(
  beats: (typeof CONTINUOUS_CAMPAIGNS)['SIM_KARGIL_1999']['beats'],
  tSec: number,
): number {
  for (let i = beats.length - 1; i >= 0; i--) {
    if (tSec >= beats[i].startSec - 0.001) {
      return i;
    }
  }
  return 0;
}

export const KargilDebugToolbar = forwardRef<
  KargilDebugToolbarHandle,
  KargilDebugToolbarProps
>(function KargilDebugToolbar(
  {
    campaignId = 'SIM_KARGIL_1999',
    playing,
    speed,
    aspectRatio,
    disabled = false,
    exporting = false,
    onTogglePlay,
    onChangeSpeed,
    onChangeAspectRatio,
    onScrubStart,
    onSeek,
    onExportMp4,
  },
  ref,
) {
  const campaign = CONTINUOUS_CAMPAIGNS[campaignId] ?? CONTINUOUS_CAMPAIGNS.SIM_KARGIL_1999;
  const beats = campaign.beats;
  const durationSec = campaign.durationSec;

  const sliderRef = useRef<HTMLInputElement>(null);
  const timeTextRef = useRef<HTMLSpanElement>(null);
  const telemetryRef = useRef<HTMLSpanElement>(null);
  const lastBeatIdxRef = useRef<number>(0);
  const [activeBeatIdx, setActiveBeatIdx] = useState<number>(0);

  useImperativeHandle(
    ref,
    () => ({
      syncPlayhead(tSec: number) {
        const clamped = Math.max(0, Math.min(durationSec, tSec));
        if (sliderRef.current && document.activeElement !== sliderRef.current) {
          sliderRef.current.value = clamped.toFixed(3);
        }
        if (timeTextRef.current) {
          timeTextRef.current.textContent = `${clamped.toFixed(2)}s / ${durationSec.toFixed(2)}s`;
        }
        const nextBeatIdx = findBeatIndex(beats, clamped);
        if (nextBeatIdx !== lastBeatIdxRef.current) {
          lastBeatIdxRef.current = nextBeatIdx;
          setActiveBeatIdx(nextBeatIdx);
        }
        if (telemetryRef.current) {
          const tel = getKargilLiveTelemetry('preview', campaign.id);
          const beat = beats[nextBeatIdx];
          if (tel) {
            const camText = `Cam ${Math.round(tel.camX)},${Math.round(tel.camY)} (${tel.zoom.toFixed(2)}x)`;
            const scaleText =
              tel.timeScale < 0.99
                ? `Scale ${tel.timeScale.toFixed(2)}x Slow-Mo`
                : 'Scale 1.00x';
            const lgbText = tel.lgbReleased
              ? `${campaign.ordnanceName} Released`
              : `${campaign.ordnanceName} Mounted`;
            const laserText = tel.laserLocked ? 'Laser Locked' : 'Laser Standby';
            telemetryRef.current.textContent = `${beat.label} · ${camText} · ${scaleText} · ${lgbText} · ${laserText} · ${tel.activeUnits} active`;
          } else {
            telemetryRef.current.textContent = `${beat.label} · Continuous Zombotron Level`;
          }
        }
      },
    }),
    [beats, campaign.id, campaign.ordnanceName, durationSec],
  );

  const handleStepBeat = (dir: -1 | 1) => {
    const targetIdx = Math.max(0, Math.min(beats.length - 1, activeBeatIdx + dir));
    onSeek(beats[targetIdx].startSec);
  };

  return (
    <section
      aria-label={`${campaign.title} Continuous Level Scrubber`}
      className="w-full rounded-xl border border-amber-400/25 bg-[#0a0f19]/95 p-2.5 text-slate-100 shadow-lg"
    >
      {/* Top Bar: Title + Segmented Aspect & Speed Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="truncate text-xs font-semibold tracking-tight text-amber-300">
            {campaign.title}
          </span>
          <span
            ref={timeTextRef}
            className="shrink-0 font-mono text-[11px] font-semibold text-slate-200 tabular-nums"
          >
            0.00s / {durationSec.toFixed(2)}s
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Playback Speed */}
          <div
            role="group"
            aria-label="Playback Speed"
            className="inline-flex rounded-lg border border-white/15 bg-black/50 p-0.5"
          >
            {SPEED_OPTIONS.map((opt) => {
              const active = speed === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={disabled}
                  onClick={() => onChangeSpeed(opt)}
                  className={`min-h-[26px] whitespace-nowrap shrink-0 rounded-md px-2 font-mono text-[10px] font-semibold tabular-nums transition ${
                    active
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  } disabled:opacity-40`}
                >
                  {opt}x
                </button>
              );
            })}
          </div>

          {/* Aspect Ratio */}
          <div
            role="group"
            aria-label="Stage Aspect Ratio"
            className="inline-flex rounded-lg border border-white/15 bg-black/50 p-0.5"
          >
            {ASPECT_OPTIONS.map((ratio) => {
              const active = aspectRatio === ratio;
              return (
                <button
                  key={ratio}
                  type="button"
                  disabled={disabled}
                  onClick={() => onChangeAspectRatio(ratio)}
                  className={`min-h-[26px] whitespace-nowrap shrink-0 rounded-md px-2 font-mono text-[10px] font-semibold tabular-nums transition ${
                    active
                      ? 'bg-sky-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  } disabled:opacity-40`}
                >
                  {ratio}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Transport + Continuous Slider */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={disabled}
          onClick={onTogglePlay}
          aria-label={playing ? `Pause ${campaign.title}` : `Play ${campaign.title}`}
          className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-white/15 bg-white/10 px-2.5 text-[11px] font-semibold text-white transition hover:bg-white/20 disabled:opacity-40"
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span>{playing ? 'Pause' : 'Play'}</span>
        </button>

        <button
          type="button"
          disabled={disabled || activeBeatIdx === 0}
          onClick={() => handleStepBeat(-1)}
          aria-label="Previous beat"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-black/40 text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-35"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <input
          ref={sliderRef}
          type="range"
          min={0}
          max={durationSec}
          step={1 / 60}
          defaultValue={0}
          disabled={disabled}
          aria-label={`${campaign.title} timeline scrubber`}
          onPointerDown={() => onScrubStart?.()}
          onChange={(e) => {
            const val = Number.parseFloat(e.target.value);
            if (Number.isFinite(val)) {
              onSeek(val);
            }
          }}
          className="h-2 min-w-0 flex-1 cursor-pointer appearance-none rounded-lg bg-slate-800 accent-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
        />

        <button
          type="button"
          disabled={disabled || activeBeatIdx >= beats.length - 1}
          onClick={() => handleStepBeat(1)}
          aria-label="Next beat"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-black/40 text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-35"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        <button
          type="button"
          disabled={exporting || disabled}
          onClick={onExportMp4}
          className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-emerald-400/40 bg-emerald-500/20 px-2.5 text-[11px] font-semibold text-emerald-100 transition hover:bg-emerald-500/30 disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" />
          <span>{exporting ? 'Exporting…' : 'Export 60fps MP4'}</span>
        </button>
      </div>

      {/* Clickable Beat Marker Strip */}
      <div className="mt-2 grid grid-cols-3 gap-1 sm:grid-cols-6">
        {beats.map((beat, idx) => {
          const isCurrent = idx === activeBeatIdx;
          return (
            <button
              key={beat.id}
              type="button"
              disabled={disabled}
              onClick={() => onSeek(beat.startSec)}
              title={`${beat.label} (${beat.startSec.toFixed(1)}s–${beat.endSec.toFixed(1)}s)`}
              className={`min-h-[28px] whitespace-nowrap shrink-0 rounded-md border px-1.5 py-1 text-left font-mono text-[10px] tabular-nums transition ${
                isCurrent
                  ? 'border-amber-400/70 bg-amber-400/20 font-semibold text-amber-200'
                  : 'border-white/10 bg-black/35 text-slate-300 hover:border-white/25 hover:bg-white/10 hover:text-white'
              } disabled:opacity-40`}
            >
              <span className="text-slate-400">{beat.startSec.toFixed(1)}s</span>{' '}
              <span>{beat.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Compact Live Physics & Camera Telemetry Readout */}
      <div className="mt-2 border-t border-white/10 pt-1.5">
        <span
          ref={telemetryRef}
          className="block truncate font-mono text-[10px] text-slate-400 tabular-nums"
        >
          {beats[0].label} · Continuous Zombotron Level
        </span>
      </div>
    </section>
  );
});


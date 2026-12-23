import { useEffect, useRef, useState } from 'react';
import type React from 'react';
import { AlertTriangle, Download, Mic, Pause, Play, PlusSquare, RotateCcw, Upload, X } from 'lucide-react';
import type { ProductionThemes } from '../capture/ProductionRenderer';
import {
  FB_REELS_CAPTION_MAX_BOTTOM_Y,
  FB_REELS_HEIGHT,
  FB_REELS_MARGIN_V,
  FB_REELS_WIDTH,
  downloadFbReelResult,
  exportFbReel,
  type FbReelExportFormat,
  type FbReelExportProgress,
  type FbReelQueueEntry,
} from '../engine2d/fbReelsBatchLoader';

export interface FbReelsQueuePanelProps {
  entries: FbReelQueueEntry[];
  activeId: string | null;
  themes: ProductionThemes;
  playing: boolean;
  burnInCaptions: boolean;
  previewCanvasRef?: React.RefObject<HTMLCanvasElement | null>;
  onTogglePlay: () => void;
  onBurnInCaptionsChange: (val: boolean) => void;
  onSelectEntry: (entry: FbReelQueueEntry, autoPlay?: boolean) => void;
  onSeek: (timeSec: number) => void;
  onSendToStoryboard?: (entry: FbReelQueueEntry) => void;
  onVoiceoverChange?: (voiceoverData: ArrayBuffer | null, name: string | null) => void;
  onToast: (kind: 'info' | 'error', message: string) => void;
  onExportingChange?: (exporting: boolean) => void;
}

const BEAT_TYPE_LABELS: Record<string, string> = {
  kpi_stat: 'KPI Stat',
  bar_compare: 'Bar Compare',
  map_arc: 'Map Arc',
  timeline_steps: 'Timeline Steps',
};

const CAMERA_LABELS: Record<string, string> = {
  wide: 'Wide Stage',
  left_closeup: 'Left Close-Up (DOF Blur)',
  right_closeup: 'Right Close-Up (DOF Blur)',
  center_pop: 'Center Two-Shot',
  prop_zoom: 'Prop Zoom',
};

export function FbReelsQueuePanel({
  entries,
  activeId,
  themes,
  playing,
  burnInCaptions,
  previewCanvasRef,
  onTogglePlay,
  onBurnInCaptionsChange,
  onSelectEntry,
  onSeek,
  onSendToStoryboard,
  onVoiceoverChange,
  onToast,
  onExportingChange,
}: FbReelsQueuePanelProps) {
  const [format, setFormat] = useState<FbReelExportFormat>('mp4');
  const [fps, setFps] = useState<30 | 60>(60);
  const [includeAudio, setIncludeAudio] = useState(true);
  const [voiceoverFile, setVoiceoverFile] = useState<{ name: string; data: ArrayBuffer } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportLabel, setExportLabel] = useState('');
  const [exportWarning, setExportWarning] = useState<string | null>(null);
  const [progress, setProgress] = useState<FbReelExportProgress | null>(null);
  const [lastDownload, setLastDownload] = useState<{ url: string; filename: string } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const lastDownloadUrlRef = useRef<string | null>(null);
  const voInputRef = useRef<HTMLInputElement | null>(null);

  const selectedEntry = entries.find((e) => e.id === activeId) ?? entries[0] ?? null;

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (lastDownloadUrlRef.current) {
        URL.revokeObjectURL(lastDownloadUrlRef.current);
        lastDownloadUrlRef.current = null;
      }
    };
  }, []);

  const setExportBusy = (busy: boolean) => {
    setExporting(busy);
    onExportingChange?.(busy);
  };

  const handleVoiceoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = await file.arrayBuffer();
      setVoiceoverFile({ name: file.name, data });
      onVoiceoverChange?.(data, file.name);
      setExportWarning(null);
      onToast('info', `Loaded voiceover "${file.name}" (0 dB over -10 dB SFX).`);
    } catch {
      onToast('error', `Could not read audio file "${file.name}".`);
    }
  };

  const clearVoiceover = () => {
    setVoiceoverFile(null);
    onVoiceoverChange?.(null, null);
  };

  const runExport = async (targets: FbReelQueueEntry[]) => {
    if (!targets.length || exporting) return;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setExportBusy(true);
    setProgress(null);
    setExportWarning(
      format === 'webm' && voiceoverFile
        ? 'WebM export is video-only in browser capture; switch format to MP4 to mux your Voiceover and SFX audio.'
        : null,
    );
    let completed = 0;
    let firstAudioWarning: string | null = null;
    try {
      for (let i = 0; i < targets.length; i++) {
        const entry = targets[i];
        onSelectEntry(entry, false);
        setExportLabel(
          targets.length > 1
            ? `Reel ${i + 1}/${targets.length}: ${entry.title}`
            : entry.title,
        );
        const result = await exportFbReel(entry, themes, {
          format,
          fps,
          burnInCaptions,
          includeAudio: format === 'mp4' && (includeAudio || Boolean(voiceoverFile)),
          voiceoverData: format === 'mp4' ? (voiceoverFile?.data ?? null) : null,
          previewCanvas: previewCanvasRef?.current ?? null,
          signal: ctrl.signal,
          onProgress: (p) => setProgress(p),
          onWarning: (msg) => {
            if (!firstAudioWarning) firstAudioWarning = msg;
            setExportWarning(msg);
          },
        });
        if (result.audioWarning && !firstAudioWarning) {
          firstAudioWarning = result.audioWarning;
          setExportWarning(result.audioWarning);
        }
        const url = downloadFbReelResult(result);
        if (lastDownloadUrlRef.current) {
          URL.revokeObjectURL(lastDownloadUrlRef.current);
        }
        lastDownloadUrlRef.current = url;
        setLastDownload({ url, filename: result.filename });
        completed += 1;
      }
      onToast(
        'info',
        completed > 1
          ? `Exported ${completed} Reels (${format.toUpperCase()} @ ${fps}fps).`
          : `Exported ${targets[0].id}.${format} (${FB_REELS_WIDTH}×${FB_REELS_HEIGHT} @ ${fps}fps).`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Export failed.';
      if (msg !== 'Export cancelled.') {
        onToast('error', msg);
      } else {
        onToast('info', 'Export cancelled.');
      }
    } finally {
      abortRef.current = null;
      setExportBusy(false);
      setExportLabel('');
      setProgress(null);
    }
  };

  const cancelExport = () => {
    abortRef.current?.abort();
  };

  const pct = Math.max(2, Math.min(100, Math.round((progress?.progress ?? 0) * 100)));

  return (
    <div className="space-y-6">
      {/* Primary Export & Playback Bar */}
      <section className="space-y-4 rounded-xl border border-slate-800 bg-[#0b1120] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-slate-100">
              6-Layer 2D Puppet Storytelling Engine
            </h3>
            <p className="mt-1 font-mono text-xs tabular-nums text-slate-400">
              {entries.length} queued · {FB_REELS_WIDTH}×{FB_REELS_HEIGHT} · {fps}fps · Safe bottom ≤ {FB_REELS_CAPTION_MAX_BOTTOM_Y}px (MarginV={FB_REELS_MARGIN_V})
            </p>
          </div>
          {lastDownload && !exporting && (
            <a
              href={lastDownload.url}
              download={lastDownload.filename}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-3 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/20"
            >
              <Download className="h-3.5 w-3.5" />
              {lastDownload.filename}
            </a>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={exporting}
            onClick={onTogglePlay}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3.5 text-xs font-semibold text-slate-100 transition hover:bg-slate-800 disabled:opacity-40"
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {playing ? 'Pause Preview' : 'Play Preview'}
          </button>

          <div
            role="group"
            aria-label="Export format"
            className="inline-flex items-center rounded-lg border border-slate-800 bg-slate-950 p-1 text-xs"
          >
            {(['webm', 'mp4'] as FbReelExportFormat[]).map((fmt) => (
              <button
                key={fmt}
                type="button"
                disabled={exporting}
                onClick={() => setFormat(fmt)}
                className={`min-h-[32px] whitespace-nowrap rounded-md px-3 font-semibold uppercase transition ${
                  format === fmt
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="Frame rate"
            className="inline-flex items-center rounded-lg border border-slate-800 bg-slate-950 p-1 text-xs"
          >
            {([30, 60] as const).map((rate) => (
              <button
                key={rate}
                type="button"
                disabled={exporting}
                onClick={() => setFps(rate)}
                className={`min-h-[32px] whitespace-nowrap rounded-md px-2.5 font-mono font-semibold tabular-nums transition ${
                  fps === rate
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {rate}fps
              </button>
            ))}
          </div>

          <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/70 px-3 text-xs text-slate-200">
            <input
              type="checkbox"
              checked={burnInCaptions}
              disabled={exporting}
              onChange={(e) => onBurnInCaptionsChange(e.target.checked)}
              className="accent-cyan-400"
            />
            Word Captions
          </label>

          {format === 'mp4' && (
            <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/70 px-3 text-xs text-slate-200">
              <input
                type="checkbox"
                checked={includeAudio}
                disabled={exporting}
                onChange={(e) => setIncludeAudio(e.target.checked)}
                className="accent-cyan-400"
              />
              SFX Audio (-14 LUFS)
            </label>
          )}
        </div>

        {/* Optional Voiceover Track (.mp3/.wav) */}
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-800/90 bg-slate-950/70 px-3 py-2.5">
          <input
            ref={voInputRef}
            type="file"
            accept=".mp3,.wav,audio/mpeg,audio/wav,audio/*"
            disabled={exporting}
            onChange={(e) => void handleVoiceoverUpload(e)}
            className="hidden"
            aria-label="Upload Voiceover (.mp3/.wav)"
          />
          <button
            type="button"
            disabled={exporting}
            onClick={() => voInputRef.current?.click()}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs font-medium text-slate-100 transition hover:border-cyan-500/50 hover:bg-slate-800 disabled:opacity-40"
          >
            <Upload className="h-3.5 w-3.5 text-cyan-300" />
            Upload Voiceover (.mp3/.wav)
          </button>

          {voiceoverFile ? (
            <div className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1.5 text-xs text-cyan-100">
              <span className="flex min-w-0 items-center gap-1.5">
                <Mic className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                <span className="truncate font-medium">{voiceoverFile.name}</span>
                <span className="hidden shrink-0 font-mono text-[11px] text-cyan-300/90 sm:inline">
                  (0 dB over -10 dB SFX)
                </span>
              </span>
              <button
                type="button"
                disabled={exporting}
                onClick={clearVoiceover}
                aria-label="Remove voiceover"
                className="shrink-0 rounded p-0.5 text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-40"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <span className="text-xs text-slate-400">
              Optional: mix spoken voiceover at 0 dB over ducked SFX (-10 dB).
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={exporting || !selectedEntry}
            onClick={() => selectedEntry && void runExport([selectedEntry])}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-500 px-4 text-xs font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            Export {format.toUpperCase()} ({fps}fps)
          </button>
          {entries.length > 1 && (
            <button
              type="button"
              disabled={exporting}
              onClick={() => void runExport(entries)}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-4 text-xs font-semibold text-slate-100 transition hover:bg-slate-800 disabled:opacity-40"
            >
              Export All ({entries.length})
            </button>
          )}
          {exporting && (
            <button
              type="button"
              onClick={cancelExport}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-rose-500/40 bg-rose-950/60 px-3.5 text-xs font-semibold text-rose-200 hover:bg-rose-900/70"
            >
              <X className="h-3.5 w-3.5" />
              Cancel
            </button>
          )}
        </div>

        {exportWarning && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-lg border border-amber-500/50 bg-amber-500/15 px-3.5 py-2.5 text-xs text-amber-100"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>{exportWarning}</span>
            </div>
            <button
              type="button"
              onClick={() => setExportWarning(null)}
              aria-label="Dismiss audio warning"
              className="shrink-0 rounded p-0.5 text-amber-300 hover:bg-amber-500/20"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {exporting && (
          <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950 p-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-slate-100">
                {exportLabel || 'Exporting Story Reel'}
              </span>
              <span className="shrink-0 font-mono tabular-nums text-cyan-300">
                {pct}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-amber-500 transition-all duration-100"
                style={{ width: `${pct}%` }}
              />
            </div>
            <div className="flex items-center justify-between font-mono text-xs tabular-nums text-slate-300">
              <span>{progress?.message ?? `Rendering 0.0s / ${(selectedEntry?.durationSec ?? 15).toFixed(1)}s...`}</span>
              {progress && progress.totalFrames > 0 && (
                <span className="text-slate-400">
                  Frame {progress.frame}/{progress.totalFrames}
                </span>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Queue List */}
      <section className="space-y-3">
        <h4 className="text-xs font-semibold text-slate-300">
          Queue Entries
        </h4>

        <div className="divide-y divide-slate-800/90 overflow-hidden rounded-xl border border-slate-800 bg-[#0b1120]">
          {entries.map((entry, idx) => {
            const isActive = selectedEntry?.id === entry.id;
            const unitCount = entry.story ? entry.story.shots.length : entry.beats.length;
            const unitLabel = entry.story ? `${unitCount} camera shots` : `${unitCount} blocks`;
            return (
              <div
                key={entry.id}
                className={`flex flex-wrap items-center justify-between gap-3 p-4 transition ${
                  isActive ? 'bg-slate-900/90' : 'hover:bg-slate-900/45'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums text-slate-400">
                    <span className={isActive ? 'font-semibold text-cyan-300' : 'text-slate-300'}>
                      0{idx + 1}. {entry.topic || 'Story'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.contentRating ?? 'PG-13'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{entry.durationSec.toFixed(1)}s</span>
                    <span aria-hidden="true">·</span>
                    <span>{unitLabel}</span>
                  </div>
                  <h5 className="text-sm font-semibold text-slate-100">{entry.title}</h5>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={() => onSelectEntry(entry, true)}
                    className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-xs font-semibold transition disabled:opacity-40 ${
                      isActive
                        ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                        : 'border border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800'
                    }`}
                  >
                    <Play className="h-3.5 w-3.5" />
                    Preview
                  </button>
                  {onSendToStoryboard && (
                    <button
                      type="button"
                      disabled={exporting}
                      onClick={() => onSendToStoryboard(entry)}
                      className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-40"
                    >
                      <PlusSquare className="h-3.5 w-3.5" />
                      Storyboard
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Selected Story / Beat Breakdown */}
      {selectedEntry && (
        <section className="space-y-5 rounded-xl border border-slate-800 bg-[#0b1120] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="min-w-0">
              <h4 className="truncate text-sm font-semibold text-slate-100">
                {selectedEntry.title}
              </h4>
              <p className="font-mono text-xs tabular-nums text-slate-400">
                {selectedEntry.id} · {selectedEntry.durationSec.toFixed(1)}s
                {selectedEntry.story ? ` · Stage: ${selectedEntry.story.stageSet}` : ''}
              </p>
            </div>
            <button
              type="button"
              disabled={exporting}
              onClick={() => onSeek(0)}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restart 0.0s
            </button>
          </div>

          {selectedEntry.story ? (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-300">
                Camera Shots & Puppet Beats (click to seek)
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {selectedEntry.story.shots.map((shot, idx) => {
                  const charSummary = Object.entries(shot.characters)
                    .map(([cid, st]) => `${cid}: ${st.gesture ?? 'idle'}${st.speaking ? ' (speaking)' : ''}`)
                    .join(' · ');
                  return (
                    <button
                      key={shot.id}
                      type="button"
                      disabled={exporting}
                      onClick={() => onSeek(shot.startSec + 0.35)}
                      className="flex flex-col items-start gap-1 rounded-lg border border-slate-800 bg-slate-900/70 p-3 text-left transition hover:border-cyan-500/50 hover:bg-slate-900 disabled:opacity-40"
                    >
                      <div className="flex w-full items-center justify-between gap-2 font-mono text-xs tabular-nums text-slate-400">
                        <span className="text-amber-400">
                          {String(idx + 1).padStart(2, '0')}. {CAMERA_LABELS[shot.camera] ?? shot.camera}
                        </span>
                        <span>
                          {shot.startSec.toFixed(1)}–{(shot.startSec + shot.durationSec).toFixed(1)}s
                        </span>
                      </div>
                      <div className="text-xs text-slate-200">{charSummary}</div>
                      {shot.prop && (
                        <div className="font-mono text-[11px] text-cyan-300">
                          Prop: {shot.prop.kind}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-300">
                Visual Beats (click to seek)
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {selectedEntry.beats.map((beat, idx) => (
                  <button
                    key={beat.id}
                    type="button"
                    disabled={exporting}
                    onClick={() => onSeek(beat.startSec + 0.35)}
                    className="flex flex-col items-start gap-1 rounded-lg border border-slate-800 bg-slate-900/70 p-3 text-left transition hover:border-cyan-500/50 hover:bg-slate-900 disabled:opacity-40"
                  >
                    <div className="flex w-full items-center justify-between gap-2 font-mono text-xs tabular-nums text-slate-400">
                      <span className={beat.accent === 'amber' ? 'text-amber-400' : 'text-cyan-400'}>
                        {String(idx + 1).padStart(2, '0')}. {BEAT_TYPE_LABELS[beat.type] ?? beat.type}
                      </span>
                      <span>
                        {beat.startSec.toFixed(1)}–{(beat.startSec + beat.durationSec).toFixed(1)}s
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-slate-100">{beat.headline}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Timed Safe-Zone Captions */}
          <div className="space-y-2 border-t border-slate-800 pt-4">
            <div className="text-xs font-semibold text-slate-300">
              Word-by-Word Pill Captions (MarginV={FB_REELS_MARGIN_V})
            </div>
            <div className="space-y-1.5">
              {selectedEntry.captionLines.map((line, i) => (
                <button
                  key={`${line.t}-${i}`}
                  type="button"
                  disabled={exporting}
                  onClick={() => onSeek(line.t + 0.1)}
                  className="flex w-full items-baseline gap-3 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-left text-xs transition hover:border-cyan-500/50 hover:bg-slate-900 disabled:opacity-40"
                >
                  <span className="shrink-0 font-mono tabular-nums text-cyan-300">
                    {line.t.toFixed(1)}–{(line.t + line.dur).toFixed(1)}s
                  </span>
                  <span className="text-slate-200">{line.text}</span>
                </button>
              ))}
            </div>
          </div>

          {/* SFX Cue Strip */}
          <div className="space-y-2 border-t border-slate-800 pt-4">
            <div className="text-xs font-semibold text-slate-300">
              Audio SFX Cues
            </div>
            <div className="flex flex-wrap gap-2">
              {selectedEntry.sfxCues.map((cue, i) => (
                <button
                  key={`${cue.t}-${cue.tag}-${i}`}
                  type="button"
                  disabled={exporting}
                  onClick={() => onSeek(cue.t)}
                  className="min-h-[34px] whitespace-nowrap rounded-lg border border-slate-800 bg-slate-900 px-3 font-mono text-xs tabular-nums text-slate-300 transition hover:border-amber-400/50 hover:text-white disabled:opacity-40"
                >
                  <span className="text-amber-400">{cue.t.toFixed(1)}s</span> · {cue.tag}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

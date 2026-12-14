import React, { useState } from 'react';
import { Download, FileJson, Film, FolderArchive, Play, Trash2, X } from 'lucide-react';
import {
  downloadClipsZip,
  triggerClipDownload,
  triggerTelemetryDownload,
} from '../capture/ClipRecorder';
import type { CapturedClip } from '../sim/types';

interface ClipVaultDrawerProps {
  open: boolean;
  clips: CapturedClip[];
  onClose: () => void;
  onDeleteClip: (id: string) => void;
  onClearAll: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatClock(ts: number): string {
  return new Date(ts).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const ClipVaultDrawer: React.FC<ClipVaultDrawerProps> = ({
  open,
  clips,
  onClose,
  onDeleteClip,
  onClearAll,
}) => {
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [zipping, setZipping] = useState(false);

  if (!open) return null;

  const activePreview = clips.find((c) => c.id === previewId) ?? null;

  const handleDownloadAll = async () => {
    if (clips.length === 0 || zipping) return;
    setZipping(true);
    try {
      await downloadClipsZip(clips);
    } finally {
      setZipping(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[86dvh] flex flex-col bg-[#0d121c] border border-slate-800 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-800/80">
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold tracking-wide text-slate-100 truncate">
              Clip Vault
            </h2>
            <p className="text-xs text-slate-400 font-mono-tabular">
              {clips.length} {clips.length === 1 ? 'clip' : 'clips'} · 1080×1920 · 60.00fps + JSON
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {clips.length > 0 && (
              <button
                type="button"
                onClick={handleDownloadAll}
                disabled={zipping}
                className="min-h-[40px] px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FolderArchive className="w-4 h-4" />
                <span>{zipping ? 'Packing…' : 'Download All (.zip)'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Clip Vault"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Inline Video Preview Player */}
        {activePreview && (
          <div className="px-5 py-3 bg-[#080b12] border-b border-slate-800/80 flex flex-col items-center gap-2">
            <div className="relative w-full max-w-[200px] aspect-[9/16] rounded-lg overflow-hidden border border-slate-700 bg-black">
              <video
                key={activePreview.id}
                src={activePreview.url}
                controls
                autoPlay
                loop
                playsInline
                className="w-full h-full object-contain"
              />
            </div>
            <div className="w-full flex items-center justify-between text-xs text-slate-400">
              <span className="truncate font-medium text-slate-200">
                {activePreview.scenarioName} · {activePreview.cameraMode}
              </span>
              <button
                type="button"
                onClick={() => setPreviewId(null)}
                className="text-slate-400 hover:text-slate-200 px-2 py-1 cursor-pointer whitespace-nowrap"
              >
                Close Preview
              </button>
            </div>
          </div>
        )}

        {/* Clip List */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {clips.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Film className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-sm font-medium text-slate-300">No clips recorded yet</p>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                Tap Rec 5s for a deterministic 60.00fps MP4 highlight + .json telemetry, or enable Auto-Capture 5s.
              </p>
            </div>
          ) : (
            clips.map((clip) => (
              <div
                key={clip.id}
                className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-900/75 border border-slate-800/90"
              >
                {/* Thumbnail */}
                <button
                  type="button"
                  onClick={() => setPreviewId(clip.id === previewId ? null : clip.id)}
                  className="relative w-12 h-[85px] rounded-lg overflow-hidden bg-slate-950 border border-slate-700/80 shrink-0 group cursor-pointer"
                  aria-label={`Preview ${clip.scenarioName}`}
                >
                  {clip.thumbnailUrl ? (
                    <img
                      src={clip.thumbnailUrl}
                      alt={clip.scenarioName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-600">
                      <Film className="w-4 h-4" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/35 group-hover:bg-black/20 flex items-center justify-center transition-colors">
                    <Play className="w-4 h-4 text-white fill-white" />
                  </div>
                </button>

                {/* Metadata */}
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-slate-100 truncate">
                    {clip.scenarioName}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-400 font-mono-tabular">
                    <span>{clip.cameraMode}</span>
                    <span aria-hidden="true">·</span>
                    <span>{clip.durationSec.toFixed(1)}s</span>
                    <span aria-hidden="true">·</span>
                    <span>{clip.fps.toFixed(2)}fps</span>
                    <span aria-hidden="true">·</span>
                    <span>{clip.extension.toUpperCase()}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatBytes(clip.sizeBytes)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatClock(clip.createdAt)}</span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => triggerTelemetryDownload(clip)}
                    title="Export .json telemetry"
                    aria-label={`Export ${clip.scenarioName} JSON telemetry`}
                    className="min-h-[40px] px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 text-xs font-mono-tabular font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    <span>.json</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerClipDownload(clip)}
                    aria-label={`Download ${clip.scenarioName}`}
                    className="min-h-[40px] px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Save</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (previewId === clip.id) setPreviewId(null);
                      onDeleteClip(clip.id);
                    }}
                    aria-label="Delete clip"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-slate-800/60 hover:bg-red-950/70 hover:text-red-300 text-slate-400 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {clips.length > 0 && (
          <div className="px-5 py-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <span>Includes MP4 + frame telemetry JSON</span>
            <button
              type="button"
              onClick={() => {
                setPreviewId(null);
                onClearAll();
              }}
              className="text-slate-400 hover:text-red-300 transition-colors py-1 px-2 cursor-pointer"
            >
              Clear All
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

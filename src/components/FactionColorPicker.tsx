import React from 'react';
import { Palette, RotateCcw, X } from 'lucide-react';
import {
  buildFactionTheme,
  DEFAULT_FACTION_THEMES,
  FACTION_PRESETS,
  NAMED_FACTION_OPTIONS,
} from '../sim/factionThemes';
import type { Faction, FactionTheme } from '../sim/types';
import { MiniFlagSvg } from './MiniFlagSvg';

interface FactionColorPickerProps {
  themes: Record<Faction, FactionTheme>;
  onChangeTheme: (faction: Faction, theme: FactionTheme) => void;
  onReset: () => void;
  onClose: () => void;
}

const FACTIONS: Array<{ id: Faction; title: string }> = [
  { id: 'blue', title: 'Force A (Left)' },
  { id: 'red', title: 'Force B (Right)' },
];

export const FactionColorPicker: React.FC<FactionColorPickerProps> = ({
  themes,
  onChangeTheme,
  onReset,
  onClose,
}) => {
  const isDefault =
    themes.blue.id === DEFAULT_FACTION_THEMES.blue.id &&
    themes.red.id === DEFAULT_FACTION_THEMES.red.id;

  return (
    <section
      aria-label="Faction Color Customization"
      className="pointer-events-auto w-full max-w-[98%] p-2.5 rounded-2xl bg-[#0b1019]/95 backdrop-blur-md border border-slate-700/80 shadow-2xl flex flex-col gap-2"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100 whitespace-nowrap">
          <Palette className="w-3.5 h-3.5 text-amber-400" />
          <span>Factions &amp; Highlight Colors</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isDefault && (
            <button
              type="button"
              onClick={onReset}
              title="Reset to Cyan/Gold & Crimson"
              className="h-6 px-2 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-medium flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Faction Color Picker"
            className="h-6 w-6 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Side-by-side Force A & Force B Pickers */}
      <div className="grid grid-cols-2 gap-2">
        {FACTIONS.map(({ id, title }) => {
          const active = themes[id];
          return (
            <div
              key={id}
              className="p-2 rounded-xl bg-slate-900/85 border border-slate-800 flex flex-col gap-1.5 min-w-0"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-semibold text-slate-200 truncate">
                  {title}
                </span>
                <span className="text-[10px] font-mono-tabular text-slate-400 truncate">
                  {active.name}
                </span>
              </div>

              {/* Quick Country / NATO Presets */}
              <div className="grid grid-cols-5 gap-1">
                {NAMED_FACTION_OPTIONS.map((opt) => {
                  const selected = active.id === opt.theme.id;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => onChangeTheme(id, opt.theme)}
                      title={opt.label}
                      aria-label={`${title}: ${opt.label}`}
                      className={`h-6 rounded-md overflow-hidden border flex items-center justify-center bg-slate-950/80 transition-transform cursor-pointer ${
                        selected
                          ? 'border-white scale-105 shadow-md'
                          : 'border-slate-700/80 hover:border-slate-400'
                      }`}
                    >
                      <MiniFlagSvg
                        flag={opt.flag}
                        fallbackPrimary={opt.theme.primary}
                        fallbackAccent={opt.theme.armorHighlight}
                        className="w-full h-full"
                      />
                    </button>
                  );
                })}
              </div>

              {/* Tactical Color Preset Swatches */}
              <div className="grid grid-cols-5 gap-1">
                {FACTION_PRESETS.slice(0, 10).map((preset) => {
                  const selected = active.id === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onChangeTheme(id, preset)}
                      title={preset.name}
                      aria-label={`${title}: ${preset.name}`}
                      className={`h-5 rounded-md overflow-hidden border transition-transform cursor-pointer ${
                        selected
                          ? 'border-white scale-105 shadow-md'
                          : 'border-slate-700/80 hover:border-slate-400'
                      }`}
                    >
                      <svg viewBox="0 0 24 24" className="w-full h-full block">
                        <rect width="24" height="24" fill={preset.primary} />
                        <polygon points="24,0 24,24 8,24" fill={preset.armorHighlight} />
                      </svg>
                    </button>
                  );
                })}
              </div>

              {/* Custom Primary + Accent Hex Pickers */}
              <div className="flex items-center justify-between gap-1.5 pt-0.5">
                <label className="flex items-center gap-1 text-[10px] text-slate-300 cursor-pointer min-w-0">
                  <input
                    type="color"
                    value={active.primary}
                    onChange={(e) =>
                      onChangeTheme(
                        id,
                        buildFactionTheme(
                          `custom_${id}`,
                          'Custom',
                          e.target.value,
                          active.armorHighlight
                        )
                      )
                    }
                    className="w-5 h-5 rounded bg-transparent border border-slate-600 cursor-pointer shrink-0 p-0"
                    aria-label={`${title} custom primary color`}
                  />
                  <span className="truncate">Primary</span>
                </label>

                <label className="flex items-center gap-1 text-[10px] text-slate-300 cursor-pointer min-w-0">
                  <input
                    type="color"
                    value={active.armorHighlight}
                    onChange={(e) =>
                      onChangeTheme(
                        id,
                        buildFactionTheme(
                          `custom_${id}`,
                          'Custom',
                          active.primary,
                          e.target.value
                        )
                      )
                    }
                    className="w-5 h-5 rounded bg-transparent border border-slate-600 cursor-pointer shrink-0 p-0"
                    aria-label={`${title} custom accent color`}
                  />
                  <span className="truncate">Accent</span>
                </label>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

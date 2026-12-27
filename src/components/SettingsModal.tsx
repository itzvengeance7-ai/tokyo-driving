import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  GameSettings,
  GraphicsPreset,
  TimeOfDayPreset,
  WeatherPreset,
} from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdate: (partial: Partial<GameSettings>) => void;
  onResetProgress: () => void;
  onBack: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdate,
  onResetProgress,
  onBack,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center p-4 sm:p-6"
      style={{ backgroundColor: 'rgba(6, 9, 15, 0.78)' }}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-xl border border-white/15"
        style={{ backgroundColor: '#101621' }}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h2 className="font-display text-2xl font-bold text-white">Settings & Controls</h2>
          <button
            onClick={onBack}
            className="flex items-center gap-2 rounded-lg border border-white/15 px-3.5 py-2 text-sm text-white transition-colors hover:bg-white/10 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
        </div>

        <div className="sim-scroll flex-1 space-y-6 overflow-y-auto p-6">
          {/* Graphics & Performance */}
          <section>
            <h3 className="font-display text-sm font-semibold text-amber-400">
              Graphics & Performance
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="text-xs text-slate-300">Quality Preset</div>
                <div className="mt-2 flex gap-1.5">
                  {[
                    { id: GraphicsPreset.Low, label: 'Low' },
                    { id: GraphicsPreset.Medium, label: 'Medium' },
                    { id: GraphicsPreset.High, label: 'High' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => onUpdate({ graphics: opt.id })}
                      className={`flex-1 rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        settings.graphics === opt.id
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-300 tabular-nums">
                  <span>Resolution Scale</span>
                  <span>{Math.round(settings.resolutionScale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={1.0}
                  step={0.05}
                  value={settings.resolutionScale}
                  onChange={(e) => onUpdate({ resolutionScale: parseFloat(e.target.value) })}
                  className="sim-slider mt-3"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-6 text-sm text-slate-200">
              <label className="flex cursor-pointer items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={settings.showFps}
                  onChange={(e) => onUpdate({ showFps: e.target.checked })}
                  className="h-4 w-4 accent-amber-500"
                />
                Show FPS Counter
              </label>
              <label className="flex cursor-pointer items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={settings.showMinimap}
                  onChange={(e) => onUpdate({ showMinimap: e.target.checked })}
                  className="h-4 w-4 accent-amber-500"
                />
                Show Mini-Map
              </label>
            </div>
          </section>

          {/* Time of Day & Weather */}
          <section className="border-t border-white/10 pt-5">
            <h3 className="font-display text-sm font-semibold text-amber-400">
              Time of Day & Weather
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="text-xs text-slate-300">Time Preset</div>
                <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {[
                    { id: TimeOfDayPreset.Morning, label: 'Morning' },
                    { id: TimeOfDayPreset.Afternoon, label: 'Noon' },
                    { id: TimeOfDayPreset.Evening, label: 'Evening' },
                    { id: TimeOfDayPreset.Night, label: 'Night' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => onUpdate({ timeOfDay: opt.id, autoTimeCycle: false })}
                      className={`rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        settings.timeOfDay === opt.id && !settings.autoTimeCycle
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={settings.autoTimeCycle}
                    onChange={(e) => onUpdate({ autoTimeCycle: e.target.checked })}
                    className="h-4 w-4 accent-amber-500"
                  />
                  Smooth Auto Day/Night Cycle
                </label>
              </div>

              <div>
                <div className="text-xs text-slate-300">Weather</div>
                <div className="mt-2 flex gap-1.5">
                  {[
                    { id: WeatherPreset.Clear, label: 'Clear' },
                    { id: WeatherPreset.Cloudy, label: 'Cloudy' },
                    { id: WeatherPreset.Rain, label: 'Light Rain' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => onUpdate({ weather: opt.id })}
                      className={`flex-1 rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        settings.weather === opt.id
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Audio */}
          <section className="border-t border-white/10 pt-5">
            <h3 className="font-display text-sm font-semibold text-amber-400">Audio Volume</h3>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[
                { key: 'masterVolume', label: 'Master Volume', val: settings.masterVolume },
                { key: 'engineVolume', label: 'Engine Sound', val: settings.engineVolume },
                { key: 'sfxVolume', label: 'SFX & Horn', val: settings.sfxVolume },
                { key: 'ambienceVolume', label: 'City Ambience', val: settings.ambienceVolume },
              ].map((item) => (
                <div key={item.key}>
                  <div className="flex justify-between text-xs text-slate-300 tabular-nums">
                    <span>{item.label}</span>
                    <span>{Math.round(item.val * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={item.val}
                    onChange={(e) =>
                      onUpdate({ [item.key]: parseFloat(e.target.value) } as Partial<GameSettings>)
                    }
                    className="sim-slider mt-2"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* Controls Guide */}
          <section className="border-t border-white/10 pt-5">
            <h3 className="font-display text-sm font-semibold text-amber-400">Controls Guide</h3>
            <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-xs sm:grid-cols-3">
              {[
                ['W / Up Arrow', 'Accelerate'],
                ['S / Down Arrow', 'Brake & Reverse'],
                ['A / Left Arrow', 'Steer Left'],
                ['D / Right Arrow', 'Steer Right'],
                ['Space', 'Handbrake'],
                ['C', 'Change Camera'],
                ['H', 'Headlights'],
                ['F', 'Horn'],
                ['R', 'Reset Car'],
                ['P / Esc', 'Pause Menu'],
              ].map(([k, action]) => (
                <div key={k} className="flex items-center justify-between border-b border-white/5 py-1.5">
                  <span className="font-semibold text-white">{k}</span>
                  <span className="text-slate-400">{action}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Reset Save */}
          <section className="border-t border-white/10 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-white">Local Save Data</div>
                <div className="text-xs text-slate-400">
                  Saves selected vehicle, paint color, missions, landmarks, and settings in your browser.
                </div>
              </div>
              {!confirmReset ? (
                <button
                  onClick={() => setConfirmReset(true)}
                  className="rounded-lg border border-red-500/40 px-3.5 py-2 text-xs font-semibold text-red-300 transition-colors hover:bg-red-500/15 cursor-pointer"
                >
                  Reset Progress
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      onResetProgress();
                      setConfirmReset(false);
                    }}
                    className="rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
                  >
                    Confirm Reset
                  </button>
                  <button
                    onClick={() => setConfirmReset(false)}
                    className="rounded-lg border border-white/15 px-3 py-2 text-xs text-slate-300 hover:bg-white/10 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

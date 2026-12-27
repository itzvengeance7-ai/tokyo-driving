import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Car,
  Compass,
  Flag,
  Info,
  Play,
  Settings,
} from 'lucide-react';
import { GaragePanel } from './components/GaragePanel';
import { HudOverlay } from './components/HudOverlay';
import { MissionsModal } from './components/MissionsModal';
import { SettingsModal } from './components/SettingsModal';
import { CityDriveEngine } from './game/engine';
import { loadSaveData } from './game/storage';
import {
  CameraMode,
  GameScreen,
  GameSettings,
  HudSnapshot,
  SaveData,
  TimeOfDayPreset,
  VEHICLE_SPECS,
  VehicleId,
  WeatherPreset,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  speedKmh: 0,
  gear: 'N',
  rpmRatio: 0.1,
  headlightsOn: false,
  handbrakeOn: false,
  cameraMode: CameraMode.Cockpit,
  fps: 60,
  currentDistrict: 'Shibuya Scramble Crossing',
  timeLabel: '23:00',
  timeOfDay: TimeOfDayPreset.Night,
  weather: WeatherPreset.Rain,
  credits: 1200,
  discoveredCount: 0,
  totalLandmarks: 12,
  completedMissionsCount: 0,
  totalMissionsCount: 7,
  activeMission: null,
  toast: null,
  missionResult: null,
};

export function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<CityDriveEngine | null>(null);

  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<GameScreen>(GameScreen.MainMenu);
  const [returnScreen, setReturnScreen] = useState<GameScreen>(GameScreen.MainMenu);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);

  const screenRef = useRef<GameScreen>(GameScreen.MainMenu);
  screenRef.current = screen;

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    let engine: CityDriveEngine | null = null;
    try {
      const initialSave = loadSaveData();
      setSaveData(initialSave);
      engine = new CityDriveEngine(
        mount,
        initialSave,
        (snap) => setHud(snap),
        (updated) => setSaveData(updated),
      );
      engine.setPauseHotkeyHandler(() => {
        if (screenRef.current === GameScreen.Playing) {
          engine?.setScreen(GameScreen.Paused);
          setScreen(GameScreen.Paused);
        } else if (screenRef.current === GameScreen.Paused) {
          engine?.setScreen(GameScreen.Playing);
          setScreen(GameScreen.Playing);
        }
      });
      engineRef.current = engine;
    } catch (err) {
      setInitError(err instanceof Error ? err.message : 'Unable to initialize 3D WebGL engine.');
    }

    return () => {
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setMinimapCanvas(
      screen === GameScreen.Playing && saveData.settings.showMinimap
        ? minimapRef.current
        : null,
    );
  }, [screen, saveData.settings.showMinimap]);

  const navigate = useCallback((target: GameScreen, from?: GameScreen) => {
    engineRef.current?.audio.unlock();
    engineRef.current?.audio.playClick();
    if (from) setReturnScreen(from);
    engineRef.current?.setScreen(target);
    setScreen(target);
  }, []);

  const handlePlayFreeRoam = useCallback(() => {
    engineRef.current?.startFreeRoam();
    setScreen(GameScreen.Playing);
  }, []);

  const handleStartMission = useCallback((id: string) => {
    engineRef.current?.startMission(id);
    setScreen(GameScreen.Playing);
  }, []);

  const handleUpdateSettings = useCallback((partial: Partial<GameSettings>) => {
    engineRef.current?.updateSettings(partial);
  }, []);

  const handleToggleMute = useCallback(() => {
    const next = !muted;
    setMuted(next);
    engineRef.current?.audio.setMuted(next);
  }, [muted]);

  const selectedSpec = VEHICLE_SPECS[saveData.selectedVehicle];

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0b0f17] text-white">
      {/* Isolated Full-Viewport WebGL Canvas Container */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* Graceful Error Fallback */}
      {initError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0f17] p-6 text-center">
          <div className="max-w-md rounded-xl border border-white/15 bg-[#111824] p-6">
            <h1 className="font-display text-2xl font-bold text-white">WebGL Required</h1>
            <p className="mt-2 text-sm text-slate-300">
              City Drive: Urban Life requires WebGL hardware or software rendering in your browser.
            </p>
            <p className="mt-2 text-xs text-slate-400">{initError}</p>
          </div>
        </div>
      )}

      {/* MAIN MENU */}
      {!initError && screen === GameScreen.MainMenu && (
        <div
          className="fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10"
          style={{
            background:
              'linear-gradient(95deg, rgba(9,13,20,0.88) 0%, rgba(9,13,20,0.62) 44%, rgba(9,13,20,0.18) 100%)',
          }}
        >
          <div className="flex items-start justify-between">
            <div className="text-xs font-medium tracking-wider text-slate-300">
              Tokyo Open-World Driving Simulator
            </div>
            <div className="text-xs text-slate-300 tabular-nums">
              {selectedSpec.name}
              <span className="mx-2" aria-hidden="true">·</span>
              ${saveData.credits}
            </div>
          </div>

          <div className="max-w-md">
            <h1 className="font-display text-5xl font-bold leading-[0.98] tracking-tight text-white sm:text-6xl">
              City Drive
            </h1>
            <div className="mt-1 font-display text-xl font-medium tracking-widest text-amber-400">
              Tokyo Nights
            </div>
            <p className="mt-4 text-sm leading-relaxed text-slate-300">
              Cruise rain-slicked Shibuya Scramble, roar through three highway tunnels, explore twelve narrow lantern-lit Yokocho alleys, and reach the Odaiba Ferris Wheel waterfront.
            </p>

            <div className="mt-7 flex flex-col gap-2.5 sm:max-w-[280px]">
              <button
                onClick={handlePlayFreeRoam}
                className="flex items-center justify-center gap-2.5 rounded-lg bg-amber-500 px-5 py-3 font-display text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                Play
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={handlePlayFreeRoam}
                  className="flex items-center justify-center gap-2 rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:border-amber-400/50 hover:bg-white/10 cursor-pointer"
                  style={{ backgroundColor: 'rgba(11, 15, 23, 0.72)' }}
                >
                  <Compass className="h-4 w-4" />
                  Free Roam
                </button>
                <button
                  onClick={() => navigate(GameScreen.Missions, GameScreen.MainMenu)}
                  className="flex items-center justify-center gap-2 rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:border-amber-400/50 hover:bg-white/10 cursor-pointer"
                  style={{ backgroundColor: 'rgba(11, 15, 23, 0.72)' }}
                >
                  <Flag className="h-4 w-4" />
                  Missions
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={() => navigate(GameScreen.Garage, GameScreen.MainMenu)}
                  className="flex items-center justify-center gap-2 rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:border-amber-400/50 hover:bg-white/10 cursor-pointer"
                  style={{ backgroundColor: 'rgba(11, 15, 23, 0.72)' }}
                >
                  <Car className="h-4 w-4" />
                  Garage
                </button>
                <button
                  onClick={() => navigate(GameScreen.Settings, GameScreen.MainMenu)}
                  className="flex items-center justify-center gap-2 rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:border-amber-400/50 hover:bg-white/10 cursor-pointer"
                  style={{ backgroundColor: 'rgba(11, 15, 23, 0.72)' }}
                >
                  <Settings className="h-4 w-4" />
                  Settings
                </button>
              </div>

              <button
                onClick={() => navigate(GameScreen.Credits, GameScreen.MainMenu)}
                className="flex items-center justify-center gap-2 rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <Info className="h-3.5 w-3.5" />
                Credits
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
            <span>{hud.completedMissionsCount}/{hud.totalMissionsCount} Missions</span>
            <span aria-hidden="true">·</span>
            <span>{hud.discoveredCount}/{hud.totalLandmarks} Landmarks</span>
            <span aria-hidden="true">·</span>
            <span>Offline Ready</span>
          </div>
        </div>
      )}

      {/* IN-GAME HUD */}
      {!initError && screen === GameScreen.Playing && (
        <HudOverlay
          hud={hud}
          settings={saveData.settings}
          muted={muted}
          minimapRef={minimapRef}
          onPause={() => navigate(GameScreen.Paused, GameScreen.Playing)}
          onToggleMute={handleToggleMute}
          onCycleCamera={() => engineRef.current?.cycleCamera()}
          onToggleHeadlights={() => engineRef.current?.toggleHeadlights()}
          onResetCar={() => engineRef.current?.resetCarPosition()}
          onRestartMission={() => {
            engineRef.current?.restartActiveMission();
            setScreen(GameScreen.Playing);
          }}
          onContinueAfterResult={() => {
            engineRef.current?.dismissMissionResultAndContinue();
            setScreen(GameScreen.Playing);
          }}
          onOpenMissions={() => navigate(GameScreen.Missions, GameScreen.Playing)}
        />
      )}

      {/* PAUSE MENU */}
      {!initError && screen === GameScreen.Paused && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(6, 9, 15, 0.72)' }}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-white/15 p-6"
            style={{ backgroundColor: '#101621' }}
          >
            <h2 className="font-display text-2xl font-bold text-white">Paused</h2>
            <p className="mt-1 text-xs text-slate-400">
              {hud.currentDistrict} · {hud.timeLabel}
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                onClick={() => navigate(GameScreen.Playing)}
                className="w-full rounded-lg bg-amber-500 px-4 py-2.5 font-display text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer"
              >
                Resume Driving
              </button>
              <button
                onClick={() => {
                  engineRef.current?.restartActiveMission();
                  setScreen(GameScreen.Playing);
                }}
                className="w-full rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10 cursor-pointer"
              >
                {hud.activeMission ? 'Restart Mission' : 'Reset to Shibuya Crossing'}
              </button>
              <button
                onClick={() => navigate(GameScreen.Missions, GameScreen.Paused)}
                className="w-full rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10 cursor-pointer"
              >
                Missions & Parking
              </button>
              <button
                onClick={() => navigate(GameScreen.Garage, GameScreen.Paused)}
                className="w-full rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10 cursor-pointer"
              >
                Garage
              </button>
              <button
                onClick={() => navigate(GameScreen.Settings, GameScreen.Paused)}
                className="w-full rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10 cursor-pointer"
              >
                Settings & Controls
              </button>
              <button
                onClick={() => navigate(GameScreen.MainMenu)}
                className="w-full rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GARAGE */}
      {!initError && screen === GameScreen.Garage && (
        <GaragePanel
          selectedVehicle={saveData.selectedVehicle}
          selectedColor={saveData.vehicleColor}
          credits={saveData.credits}
          onSelectVehicle={(id: VehicleId) => engineRef.current?.selectVehicle(id)}
          onSelectColor={(c: string) => engineRef.current?.selectPaintColor(c)}
          onBack={() => navigate(returnScreen)}
          onDrive={handlePlayFreeRoam}
        />
      )}

      {/* MISSIONS */}
      {!initError && screen === GameScreen.Missions && (
        <MissionsModal
          saveData={saveData}
          onStartMission={handleStartMission}
          onBack={() => navigate(returnScreen)}
        />
      )}

      {/* SETTINGS */}
      {!initError && screen === GameScreen.Settings && (
        <SettingsModal
          settings={saveData.settings}
          onUpdate={handleUpdateSettings}
          onResetProgress={() => engineRef.current?.resetAllProgress()}
          onBack={() => navigate(returnScreen)}
        />
      )}

      {/* CREDITS */}
      {!initError && screen === GameScreen.Credits && (
        <div
          className="fixed inset-0 z-20 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(6, 9, 15, 0.78)' }}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-white/15 p-6"
            style={{ backgroundColor: '#101621' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-white">Credits</h2>
              <button
                onClick={() => navigate(GameScreen.MainMenu)}
                className="flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white hover:bg-white/10 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
            </div>
            <div className="mt-5 space-y-4 text-sm text-slate-300">
              <div>
                <div className="font-display text-base font-bold text-amber-400">
                  City Drive: Tokyo Nights
                </div>
                <p className="mt-1">
                  An offline-ready 3D open-world driving simulator set across expanded Tokyo featuring three drivable tunnels, an elevated expressway viaduct, Odaiba Bayfront & Ferris Wheel, narrow Yokocho alleys, animated pedestrians, and six detailed cars.
                </p>
              </div>
              <div className="space-y-1.5 border-t border-white/10 pt-4 text-xs text-slate-400">
                <div>3D Engine: Three.js WebGL with procedural PBR geometry & textures</div>
                <div>Audio: Procedural Web Audio API synthesizer (zero external audio files)</div>
                <div>Persistence: Browser LocalStorage</div>
                <div>Optimization: Instanced world geometry, adaptive shadows & resolution scaling</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;

import React from 'react';
import {
  Camera,
  Lightbulb,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CameraMode, GameSettings, HudSnapshot } from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  settings: GameSettings;
  muted: boolean;
  minimapRef: React.RefObject<HTMLCanvasElement | null>;
  onPause: () => void;
  onToggleMute: () => void;
  onCycleCamera: () => void;
  onToggleHeadlights: () => void;
  onResetCar: () => void;
  onRestartMission: () => void;
  onContinueAfterResult: () => void;
  onOpenMissions: () => void;
}

const CAM_LABELS: Record<CameraMode, string> = {
  [CameraMode.Cockpit]: 'Cockpit',
  [CameraMode.Chase]: 'Chase',
  [CameraMode.Front]: 'Hood',
};

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  settings,
  muted,
  minimapRef,
  onPause,
  onToggleMute,
  onCycleCamera,
  onToggleHeadlights,
  onResetCar,
  onRestartMission,
  onContinueAfterResult,
  onOpenMissions,
}) => {
  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-5">
      {/* Top Row */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Location & Clock */}
        <div
          className="rounded-lg border border-white/10 px-3.5 py-2"
          style={{ backgroundColor: 'rgba(11, 15, 23, 0.80)' }}
        >
          <div className="font-display text-sm font-semibold tracking-wide text-white">
            {hud.currentDistrict}
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-300 tabular-nums">
            <span>{hud.timeLabel}</span>
            <span aria-hidden="true">·</span>
            <span>${hud.credits}</span>
            {settings.showFps && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-400">{hud.fps} FPS</span>
              </>
            )}
          </div>
        </div>

        {/* Top-Center: Active Mission Objective */}
        <div className="flex flex-col items-center gap-2">
          {hud.activeMission && (
            <div
              className="rounded-lg border border-sky-400/30 px-4 py-2 text-center"
              style={{ backgroundColor: 'rgba(11, 15, 23, 0.84)' }}
            >
              <div className="text-xs font-medium text-sky-300">
                {hud.activeMission.title}
                {hud.activeMission.type === 'delivery' && (
                  <span className="ml-2 text-slate-300 tabular-nums">
                    ({hud.activeMission.stepIndex + 1}/{hud.activeMission.totalSteps})
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex items-center justify-center gap-3 text-sm font-semibold text-white tabular-nums">
                <span>{hud.activeMission.distanceMeters} m</span>
                {hud.activeMission.timeRemaining !== null && (
                  <>
                    <span aria-hidden="true" className="text-slate-500">·</span>
                    <span className={hud.activeMission.timeRemaining < 15 ? 'text-red-400' : 'text-amber-400'}>
                      {formatTime(hud.activeMission.timeRemaining)}
                    </span>
                  </>
                )}
                {hud.activeMission.type === 'parking' && (
                  <>
                    <span aria-hidden="true" className="text-slate-500">·</span>
                    <span
                      className={
                        hud.activeMission.parkingInside && hud.activeMission.parkingAligned
                          ? 'text-emerald-400'
                          : hud.activeMission.parkingInside
                            ? 'text-sky-300'
                            : 'text-amber-300'
                      }
                    >
                      {hud.activeMission.parkingInside && hud.activeMission.parkingAligned
                        ? 'Hold to Park'
                        : hud.activeMission.parkingInside
                          ? 'Align Straight'
                          : 'Park Inside Bay'}
                    </span>
                  </>
                )}
              </div>
            </div>
          )}

          {hud.toast && (
            <div
              className={`rounded-lg border px-4 py-2 text-center transition-opacity ${
                hud.toast.kind === 'success'
                  ? 'border-emerald-400/40 text-emerald-200'
                  : hud.toast.kind === 'warning'
                    ? 'border-amber-400/40 text-amber-200'
                    : 'border-white/15 text-white'
              }`}
              style={{ backgroundColor: 'rgba(11, 15, 23, 0.86)' }}
            >
              <div className="text-sm font-semibold">{hud.toast.title}</div>
              {hud.toast.subtitle && (
                <div className="text-xs text-slate-300">{hud.toast.subtitle}</div>
              )}
            </div>
          )}
        </div>

        {/* Top-Right: Quick Actions */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            onClick={onCycleCamera}
            title="Switch Camera (C)"
            className="flex h-10 items-center gap-1.5 rounded-lg border border-white/10 px-3 text-xs font-medium text-slate-200 transition-colors hover:border-amber-400/50 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'rgba(11, 15, 23, 0.80)' }}
          >
            <Camera className="h-4 w-4" />
            <span className="hidden sm:inline">{CAM_LABELS[hud.cameraMode]}</span>
          </button>
          <button
            onClick={onToggleHeadlights}
            title="Toggle Headlights (H)"
            className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
              hud.headlightsOn
                ? 'border-amber-400/60 text-amber-300'
                : 'border-white/10 text-slate-300 hover:border-white/30'
            }`}
            style={{ backgroundColor: 'rgba(11, 15, 23, 0.80)' }}
          >
            <Lightbulb className="h-4 w-4" />
          </button>
          <button
            onClick={onResetCar}
            title="Reset Car (R)"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-slate-300 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
            style={{ backgroundColor: 'rgba(11, 15, 23, 0.80)' }}
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            onClick={onToggleMute}
            title="Mute / Unmute Audio"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-slate-300 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
            style={{ backgroundColor: 'rgba(11, 15, 23, 0.80)' }}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            onClick={onPause}
            title="Pause (P / Esc)"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-slate-200 transition-colors hover:border-amber-400/60 hover:text-white cursor-pointer"
            style={{ backgroundColor: 'rgba(11, 15, 23, 0.80)' }}
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Bottom Row */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom-Left: Optional Minimap */}
        <div>
          {settings.showMinimap && (
            <div
              className="overflow-hidden rounded-lg border border-white/15 p-1"
              style={{ backgroundColor: 'rgba(11, 15, 23, 0.85)' }}
            >
              <canvas
                ref={minimapRef}
                width={156}
                height={156}
                className="block h-[136px] w-[136px] rounded sm:h-[156px] sm:w-[156px]"
              />
            </div>
          )}
        </div>

        {/* Bottom-Center subtle hotkey hint */}
        <div
          className="hidden items-center gap-3 rounded-lg border border-white/10 px-3 py-1.5 text-[11px] text-slate-300 md:flex"
          style={{ backgroundColor: 'rgba(11, 15, 23, 0.68)' }}
        >
          <span>WASD / Arrows Drive</span>
          <span aria-hidden="true">·</span>
          <span>Space Handbrake</span>
          <span aria-hidden="true">·</span>
          <span>C Camera</span>
          <span aria-hidden="true">·</span>
          <span>H Lights</span>
          <span aria-hidden="true">·</span>
          <span>F Horn</span>
        </div>

        {/* Bottom-Right: Crisp Speedometer & Gear */}
        <div
          className="min-w-[168px] rounded-lg border border-white/12 px-4 py-3"
          style={{ backgroundColor: 'rgba(11, 15, 23, 0.84)' }}
        >
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <div className="font-display text-4xl font-bold leading-none tracking-tight text-white tabular-nums">
                {String(Math.round(hud.speedKmh)).padStart(3, '0')}
              </div>
              <div className="mt-1 text-[11px] font-medium text-slate-400">km/h</div>
            </div>
            <div className="text-right">
              <div className="font-display text-3xl font-bold leading-none text-amber-400 tabular-nums">
                {hud.gear}
              </div>
              <div className="mt-1 text-[11px] font-medium text-slate-400">gear</div>
            </div>
          </div>

          {/* RPM Bar */}
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full transition-transform duration-75 ${
                hud.rpmRatio > 0.82
                  ? 'bg-red-500'
                  : hud.rpmRatio > 0.6
                    ? 'bg-amber-400'
                    : 'bg-sky-400'
              }`}
              style={{ width: `${Math.round(hud.rpmRatio * 100)}%` }}
            />
          </div>

          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-300">
            <span className={hud.headlightsOn ? 'text-amber-300 font-medium' : 'text-slate-500'}>
              {hud.headlightsOn ? 'Lights On' : 'Lights Off'}
            </span>
            {hud.handbrakeOn && <span className="font-semibold text-red-400">Brake</span>}
          </div>
        </div>
      </div>

      {/* Mission Result Overlay */}
      {hud.missionResult && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(6, 9, 15, 0.76)' }}
        >
          <div
            className="w-full max-w-md rounded-xl border border-white/15 p-6 text-center"
            style={{ backgroundColor: '#111824' }}
          >
            <div
              className={`font-display text-2xl font-bold ${
                hud.missionResult.success ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {hud.missionResult.success ? 'Challenge Complete' : 'Challenge Failed'}
            </div>
            <div className="mt-1 text-base font-medium text-white">{hud.missionResult.title}</div>
            {hud.missionResult.reason && (
              <p className="mt-2 text-sm text-slate-300">{hud.missionResult.reason}</p>
            )}

            <div className="mt-5 grid grid-cols-2 gap-3 rounded-lg border border-white/10 p-3 text-sm tabular-nums">
              <div>
                <div className="text-xs text-slate-400">Time</div>
                <div className="mt-0.5 font-display text-lg font-semibold text-white">
                  {hud.missionResult.timeSec.toFixed(1)}s
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Reward</div>
                <div className="mt-0.5 font-display text-lg font-semibold text-amber-400">
                  +${hud.missionResult.reward}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <button
                onClick={onRestartMission}
                className="flex-1 rounded-lg border border-white/15 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10 cursor-pointer"
              >
                Retry
              </button>
              <button
                onClick={onOpenMissions}
                className="flex-1 rounded-lg border border-white/15 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10 cursor-pointer"
              >
                Missions
              </button>
              <button
                onClick={onContinueAfterResult}
                className="flex-1 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer"
              >
                Free Roam
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

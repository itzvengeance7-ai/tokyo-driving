import React from 'react';
import { ArrowLeft, Play } from 'lucide-react';
import { PAINT_COLORS, VEHICLE_SPECS, VehicleId } from '../game/types';

interface GaragePanelProps {
  selectedVehicle: VehicleId;
  selectedColor: string;
  credits: number;
  onSelectVehicle: (id: VehicleId) => void;
  onSelectColor: (colorId: string) => void;
  onBack: () => void;
  onDrive: () => void;
}

const VEHICLE_ORDER: VehicleId[] = [
  VehicleId.Compact,
  VehicleId.Sedan,
  VehicleId.Sports,
  VehicleId.Drift,
  VehicleId.Hyper,
  VehicleId.SUV,
  VehicleId.Taxi,
  VehicleId.Van,
  VehicleId.Offroad,
];

export const GaragePanel: React.FC<GaragePanelProps> = ({
  selectedVehicle,
  selectedColor,
  credits,
  onSelectVehicle,
  onSelectColor,
  onBack,
  onDrive,
}) => {
  const spec = VEHICLE_SPECS[selectedVehicle];

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6">
      {/* Top Bar */}
      <div className="pointer-events-auto flex items-center justify-between gap-4">
        <button
          onClick={onBack}
          className="flex items-center gap-2 rounded-lg border border-white/15 px-4 py-2 text-sm font-medium text-white transition-colors hover:border-amber-400/50 cursor-pointer"
          style={{ backgroundColor: 'rgba(11, 15, 23, 0.85)' }}
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        <div
          className="rounded-lg border border-white/10 px-4 py-2 text-right"
          style={{ backgroundColor: 'rgba(11, 15, 23, 0.85)' }}
        >
          <div className="font-display text-lg font-bold text-white">Garage</div>
          <div className="text-xs text-slate-300 tabular-nums">Balance ${credits}</div>
        </div>
      </div>

      {/* Unified Bottom Dock — leaves center 3D rotating vehicle completely unobstructed */}
      <div
        className="pointer-events-auto mx-auto w-full max-w-5xl rounded-xl border border-white/12 p-4 sm:p-5"
        style={{ backgroundColor: 'rgba(11, 15, 23, 0.88)' }}
      >
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Vehicle Selector Tabs */}
          <div className="lg:col-span-5">
            <div className="text-xs font-medium text-slate-400">Select Vehicle (6)</div>
            <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {VEHICLE_ORDER.map((id) => {
                const v = VEHICLE_SPECS[id];
                const active = id === selectedVehicle;
                return (
                  <button
                    key={id}
                    onClick={() => onSelectVehicle(id)}
                    className={`rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-amber-400 bg-amber-500/15 text-white'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    <div className="truncate font-display text-xs font-semibold">{v.name}</div>
                    <div className="truncate text-[10px] text-slate-400">{v.category}</div>
                  </button>
                );
              })}
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-slate-300">{spec.description}</p>
          </div>

          {/* Stats */}
          <div className="lg:col-span-4">
            <div className="text-xs font-medium text-slate-400">Performance</div>
            <div className="mt-2.5 space-y-2.5">
              {[
                { label: 'Top Speed', val: spec.stats.speed, text: `${spec.maxSpeedKmh} km/h` },
                { label: 'Acceleration', val: spec.stats.acceleration, text: `${spec.stats.acceleration}` },
                { label: 'Handling', val: spec.stats.handling, text: `${spec.stats.handling}` },
                { label: 'Braking', val: spec.stats.braking, text: `${spec.stats.braking}` },
              ].map((stat) => (
                <div key={stat.label}>
                  <div className="flex justify-between text-xs text-slate-200 tabular-nums">
                    <span>{stat.label}</span>
                    <span className="text-slate-400">{stat.text}</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-amber-400 transition-all duration-200"
                      style={{ width: `${stat.val}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Paint Swatches & Launch */}
          <div className="flex flex-col justify-between gap-4 lg:col-span-3">
            <div>
              <div className="text-xs font-medium text-slate-400">Paint Finish</div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {PAINT_COLORS.map((p) => {
                  const active = p.id === selectedColor;
                  return (
                    <button
                      key={p.id}
                      onClick={() => onSelectColor(p.id)}
                      title={p.name}
                      className={`h-8 w-8 rounded-full border-2 transition-transform cursor-pointer ${
                        active ? 'scale-110 border-amber-400' : 'border-white/25 hover:scale-105'
                      }`}
                      style={{ backgroundColor: p.hex }}
                    />
                  );
                })}
              </div>
              <div className="mt-1.5 text-xs text-slate-300">
                {PAINT_COLORS.find((c) => c.id === selectedColor)?.name || 'Custom'}
              </div>
            </div>

            <button
              onClick={onDrive}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-3 font-display text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              Drive {spec.name}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { ArrowLeft, Check, Play } from 'lucide-react';
import { LANDMARKS, MISSIONS } from '../game/cityLayout';
import { SaveData } from '../game/types';

interface MissionsModalProps {
  saveData: SaveData;
  onStartMission: (id: string) => void;
  onBack: () => void;
}

export const MissionsModal: React.FC<MissionsModalProps> = ({
  saveData,
  onStartMission,
  onBack,
}) => {
  const [tab, setTab] = useState<'delivery' | 'parking' | 'explore'>('delivery');

  const filteredMissions = MISSIONS.filter((m) => m.type === tab);

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center p-4 sm:p-6"
      style={{ backgroundColor: 'rgba(6, 9, 15, 0.78)' }}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-4xl flex-col rounded-xl border border-white/15"
        style={{ backgroundColor: '#101621' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">Missions & Challenges</h2>
            <div className="mt-0.5 text-xs text-slate-400 tabular-nums">
              {saveData.completedMissions.length}/{MISSIONS.length} Completed
              <span className="mx-2" aria-hidden="true">·</span>
              {saveData.discoveredLandmarks.length}/{LANDMARKS.length} Landmarks Found
              <span className="mx-2" aria-hidden="true">·</span>
              ${saveData.credits}
            </div>
          </div>
          <button
            onClick={onBack}
            className="flex items-center gap-2 rounded-lg border border-white/15 px-3.5 py-2 text-sm text-white transition-colors hover:bg-white/10 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
        </div>

        {/* Filter Tabs */}
        <div className="flex gap-1 border-b border-white/10 px-6 py-3">
          {[
            { id: 'delivery', label: 'Driving Missions' },
            { id: 'parking', label: 'Parking Challenges' },
            { id: 'explore', label: 'City Exploration' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as 'delivery' | 'parking' | 'explore')}
              className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="sim-scroll flex-1 overflow-y-auto p-6">
          {tab !== 'explore' ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredMissions.map((m) => {
                const done = saveData.completedMissions.includes(m.id);
                const best = saveData.bestTimes[m.id];
                return (
                  <div
                    key={m.id}
                    className="flex flex-col justify-between rounded-lg border border-white/10 bg-white/[0.03] p-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-display text-base font-bold text-white">{m.title}</h3>
                        {done && (
                          <span className="flex items-center gap-1 text-xs font-medium text-emerald-400">
                            <Check className="h-3.5 w-3.5" />
                            Done
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-slate-400 tabular-nums">
                        <span>{m.difficulty}</span>
                        <span aria-hidden="true">·</span>
                        <span>${m.reward} Reward</span>
                        {m.timeLimitSec && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{m.timeLimitSec}s Limit</span>
                          </>
                        )}
                      </div>
                      <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                        {m.description}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-3">
                      <span className="text-xs text-slate-400 tabular-nums">
                        {best !== undefined ? `Best: ${best.toFixed(1)}s` : 'Not completed yet'}
                      </span>
                      <button
                        onClick={() => onStartMission(m.id)}
                        className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Start
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {LANDMARKS.map((lm) => {
                const found = saveData.discoveredLandmarks.includes(lm.id);
                return (
                  <div
                    key={lm.id}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3.5"
                  >
                    <div>
                      <div className="font-display text-sm font-semibold text-white">{lm.name}</div>
                      <div className="mt-0.5 text-xs text-slate-400">
                        {lm.district} · +${lm.reward}
                      </div>
                    </div>
                    <div
                      className={`text-xs font-semibold ${
                        found ? 'text-emerald-400' : 'text-slate-500'
                      }`}
                    >
                      {found ? 'Discovered' : 'Undiscovered'}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

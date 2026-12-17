import React, { useState } from 'react';
import { Check, Globe, Home, Inbox, Lock, Plus } from 'lucide-react';
import { getSubMissionStats, Mission } from '../types/mission';
import { SubMissionList } from './SubMissionList';

interface UnpinnedTrayProps {
  unpinnedMissions: Mission[];
  playerMode: boolean;
  busySubMissionId?: string | null;
  onComplete: (mission: Mission) => void;
  onToggleSubMission: (mission: Mission, subMissionId: string) => void;
  onAddSubMission?: (mission: Mission, title: string) => void | Promise<void>;
  onDeleteSubMission?: (mission: Mission, subMissionId: string) => void;
  onPinToHome: (mission: Mission) => void;
  onPinToWorld: (mission: Mission) => void;
  onCreateUnpinned: () => void;
}

export const UnpinnedTray: React.FC<UnpinnedTrayProps> = ({
  unpinnedMissions,
  playerMode,
  busySubMissionId = null,
  onComplete,
  onToggleSubMission,
  onAddSubMission,
  onDeleteSubMission,
  onPinToHome,
  onPinToWorld,
  onCreateUnpinned,
}) => {
  const [open, setOpen] = useState(false);

  if (unpinnedMissions.length === 0 && playerMode) return null;

  return (
    <div className="w-full">
      {open && (
        <div className="mb-2 w-[310px] max-w-[calc(100vw-24px)] bg-[#1a2037]/97 backdrop-blur-md border border-white/12 border-t-[3px] border-t-[#ffbe55] shadow-2xl overflow-hidden">
          <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between gap-2">
            <span className="font-gta font-extrabold text-[15px] uppercase text-[#ffbe55] tracking-wider">
              UNPINNED MISSIONS ({unpinnedMissions.length})
            </span>
            <div className="flex items-center gap-2">
              {!playerMode && (
                <button
                  onClick={() => {
                    setOpen(false);
                    onCreateUnpinned();
                  }}
                  title="Add an unpinned mission"
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-[#f46ea7] hover:bg-[#ff7eb6] text-[#151a2e] font-gta font-extrabold text-[12px] uppercase cursor-pointer"
                >
                  <Plus size={12} strokeWidth={3} />
                  ADD
                </button>
              )}
              <button
                onClick={() => setOpen(false)}
                className="text-[11px] font-mono-hud text-slate-400 hover:text-white cursor-pointer"
              >
                HIDE
              </button>
            </div>
          </div>

          {unpinnedMissions.length === 0 ? (
            <div className="px-3 py-4 text-center text-xs text-slate-400">
              No unpinned missions right now. Add one without a map pin, or unpin any existing task.
            </div>
          ) : (
            <div className="divide-y divide-white/8 max-h-80 overflow-y-auto">
              {unpinnedMissions.map((task) => {
                const subStats = getSubMissionStats(task);
                const isLockedBySubs = !subStats.canCompleteMain;
                return (
                  <div
                    key={task.id}
                    className="px-3 py-2.5 flex flex-col gap-2 hover:bg-white/4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-medium text-white leading-snug break-words">
                          {task.title}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[10px] font-mono-hud text-slate-400">
                          <span className="text-[#f46ea7] font-bold">
                            +{'♥'.repeat(task.hearts)}
                          </span>
                          {task.dueString && <span>{task.dueString}</span>}
                          {task.projectName && <span>#{task.projectName}</span>}
                        </div>
                      </div>
                    </div>

                    <SubMissionList
                      mission={task}
                      playerMode={playerMode}
                      busySubMissionId={busySubMissionId}
                      compact
                      onToggleSubMission={onToggleSubMission}
                      onAddSubMission={onAddSubMission}
                      onDeleteSubMission={onDeleteSubMission}
                    />

                    <div className="flex items-center gap-1.5">
                      <button
                        disabled={isLockedBySubs}
                        onClick={() => onComplete(task)}
                        title={
                          isLockedBySubs
                            ? `Complete ${subStats.remaining} remaining sub-${
                                subStats.remaining === 1 ? 'mission' : 'missions'
                              } first`
                            : 'Complete mission'
                        }
                        className={`inline-flex items-center gap-1 px-2 py-1 font-gta font-extrabold text-[12.5px] uppercase ${
                          isLockedBySubs
                            ? 'bg-white/6 border border-[#ffbe55]/35 text-[#ffbe55]/85 cursor-not-allowed'
                            : 'bg-emerald-400/18 hover:bg-emerald-400/30 text-emerald-300 cursor-pointer'
                        }`}
                      >
                        {isLockedBySubs ? (
                          <>
                            <Lock size={11} strokeWidth={2.6} />
                            {subStats.completed}/{subStats.total}
                          </>
                        ) : (
                          <>
                            <Check size={12} strokeWidth={3} />
                            DONE
                          </>
                        )}
                      </button>
                      {!playerMode && (
                        <>
                          <button
                            onClick={() => {
                              setOpen(false);
                              onPinToHome(task);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 bg-[#f46ea7] hover:bg-[#ff7eb6] text-[#151a2e] font-gta font-extrabold text-[12.5px] uppercase cursor-pointer"
                          >
                            <Home size={11} />
                            PIN HOUSE
                          </button>
                          <button
                            onClick={() => {
                              setOpen(false);
                              onPinToWorld(task);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 bg-[#38d9c0] hover:bg-[#5ce5cf] text-[#151a2e] font-gta font-extrabold text-[12.5px] uppercase cursor-pointer"
                          >
                            <Globe size={11} />
                            PIN OUTSIDE
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <button
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 bg-[#1a2037]/92 hover:bg-[#222946] border shadow-lg transition cursor-pointer ${
          unpinnedMissions.length > 0
            ? 'border-[#ffbe55]/55 text-white'
            : 'border-white/15 text-slate-300'
        }`}
      >
        <Inbox
          size={14}
          className={unpinnedMissions.length > 0 ? 'text-[#ffbe55]' : 'text-slate-400'}
        />
        <span className="font-gta font-extrabold text-[14px] sm:text-[15px] uppercase tracking-wider">
          {unpinnedMissions.length} UNPINNED
        </span>
      </button>
    </div>
  );
};

import React, { useMemo } from 'react';
import { Award, CheckCircle2, Heart, RotateCcw, ShieldCheck } from 'lucide-react';
import { getRoomName, ROOMS } from '../data/floorplan';
import { CompletedLogEntry, Mission } from '../types/mission';

interface ProgressViewProps {
  missions: Mission[];
  completedLog: CompletedLogEntry[];
  customRoomNames?: Record<string, string>;
  onReopenMission: (entry: CompletedLogEntry) => void;
  onClearHistory: () => void;
}

const RANKS = [
  { minHearts: 0, title: 'COUCH POTATO', badge: 'RANK 01' },
  { minHearts: 4, title: 'WEEKEND WARRIOR', badge: 'RANK 02' },
  { minHearts: 10, title: 'DOMESTIC OPERATIVE', badge: 'RANK 03' },
  { minHearts: 18, title: 'GARAGE HQ BOSS', badge: 'RANK 04' },
  { minHearts: 30, title: 'VICE HOME LEGEND', badge: 'RANK 05' },
];

export const ProgressView: React.FC<ProgressViewProps> = ({
  missions,
  completedLog,
  customRoomNames,
  onReopenMission,
  onClearHistory,
}) => {
  const activeMissions = useMemo(
    () => missions.filter((m) => !m.isCompleted),
    [missions]
  );

  const activeSubMissionCounts = useMemo(() => {
    let total = 0;
    let done = 0;
    for (const m of activeMissions) {
      const subs = m.subMissions ?? [];
      total += subs.length;
      done += subs.filter((s) => s.isCompleted).length;
    }
    return { total, done, remaining: total - done };
  }, [activeMissions]);

  const totalHearts = useMemo(
    () => completedLog.reduce((sum, entry) => sum + entry.hearts, 0),
    [completedLog]
  );

  const currentRankIndex = useMemo(() => {
    let idx = 0;
    RANKS.forEach((r, i) => {
      if (totalHearts >= r.minHearts) idx = i;
    });
    return idx;
  }, [totalHearts]);

  const currentRank = RANKS[currentRankIndex];
  const nextRank = RANKS[currentRankIndex + 1] ?? null;

  const rankPercent = useMemo(() => {
    if (!nextRank) return 100;
    const span = nextRank.minHearts - currentRank.minHearts;
    return Math.min(100, Math.round(((totalHearts - currentRank.minHearts) / span) * 100));
  }, [totalHearts, currentRank, nextRank]);

  const totalTracked = activeMissions.length + completedLog.length;
  const completionPct =
    totalTracked === 0 ? 100 : Math.round((completedLog.length / totalTracked) * 100);

  // Per-room + Outside / Unpinned breakdown
  const roomStats = useMemo(() => {
    const house = ROOMS.map((room) => {
      const active = activeMissions.filter((m) => m.roomId === room.id).length;
      const done = completedLog.filter((e) => e.roomId === room.id).length;
      const total = active + done;
      const pct = total === 0 ? 100 : Math.round((done / total) * 100);
      return {
        id: room.id,
        shortCode: room.shortCode,
        name: getRoomName(room.id, customRoomNames),
        active,
        done,
        total,
        pct,
      };
    });

    const outsideActive = activeMissions.filter((m) => Boolean(m.worldLocation)).length;
    const outsideDone = completedLog.filter((e) => !e.roomId && Boolean(e.placeName)).length;
    const outsideTotal = outsideActive + outsideDone;

    const unpinnedActive = activeMissions.filter((m) => !m.roomId && !m.worldLocation).length;
    const unpinnedDone = completedLog.filter((e) => !e.roomId && !e.placeName).length;
    const unpinnedTotal = unpinnedActive + unpinnedDone;

    return [
      {
        id: 'world-osm',
        shortCode: 'OSM',
        name: 'Outside (OpenStreetMap)',
        active: outsideActive,
        done: outsideDone,
        total: outsideTotal,
        pct: outsideTotal === 0 ? 100 : Math.round((outsideDone / outsideTotal) * 100),
      },
      {
        id: 'unpinned',
        shortCode: 'FREE',
        name: 'Unpinned Missions',
        active: unpinnedActive,
        done: unpinnedDone,
        total: unpinnedTotal,
        pct: unpinnedTotal === 0 ? 100 : Math.round((unpinnedDone / unpinnedTotal) * 100),
      },
      ...house,
    ].sort((a, b) => b.active - a.active || b.done - a.done);
  }, [activeMissions, completedLog, customRoomNames]);

  return (
    <div className="h-full overflow-y-auto bg-gradient-to-b from-[#171c30] via-[#1a2138] to-[#14192b] px-4 sm:px-8 py-6">
      <div className="max-w-5xl mx-auto pb-10">
        {/* Header */}
        <div className="pb-5 border-b border-white/10">
          <div className="text-xs font-mono-hud text-[#38d9c0] uppercase tracking-widest">
            CAREER STATS &amp; HOUSEHOLD RESPECT
          </div>
          <h1 className="font-gta font-extrabold text-4xl sm:text-5xl uppercase tracking-wide text-white leading-none mt-1">
            HOME COMPLETION PROGRESS
          </h1>
        </div>

        {/* Hero KPI Cards */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Rank Card */}
          <div className="bg-[#20263f] border border-white/10 border-t-[3px] border-t-[#f46ea7] p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono-hud text-[#f46ea7] uppercase">
                {currentRank.badge}
              </span>
              <Award size={18} className="text-[#ffbe55]" />
            </div>
            <div className="mt-2 font-gta font-extrabold text-3xl uppercase text-white">
              {currentRank.title}
            </div>
            <div className="mt-3">
              <div className="flex justify-between text-[11px] font-mono-hud text-slate-300 mb-1">
                <span>{totalHearts} ♥ EARNED</span>
                <span>{nextRank ? `NEXT: ${nextRank.minHearts} ♥` : 'MAX RANK'}</span>
              </div>
              <div className="h-2 bg-[#14192c] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#f46ea7] to-[#ffbe55] transition-all duration-500"
                  style={{ width: `${rankPercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* Hearts Earned */}
          <div className="bg-[#20263f] border border-white/10 border-t-[3px] border-t-[#ffbe55] p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono-hud text-slate-400 uppercase">
                TOTAL RESPECT HEARTS
              </span>
              <Heart size={18} className="fill-[#f46ea7] text-[#f46ea7]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-gta font-extrabold text-5xl text-white">
                {totalHearts}
              </span>
              <span className="font-gta font-bold text-xl text-[#f46ea7] uppercase">
                HEARTS
              </span>
            </div>
            <div className="text-xs font-mono-hud text-slate-400 mt-2">
              {completedLog.length} {completedLog.length === 1 ? 'MISSION' : 'MISSIONS'} PASSED ·{' '}
              {activeMissions.length} REMAINING
              {activeSubMissionCounts.total > 0 && (
                <>
                  {' '}
                  · {activeSubMissionCounts.done}/{activeSubMissionCounts.total} SUB-MISSIONS
                </>
              )}
            </div>
          </div>

          {/* Completion Percentage */}
          <div className="bg-[#20263f] border border-white/10 border-t-[3px] border-t-[#38d9c0] p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono-hud text-slate-400 uppercase">
                SECTOR CLEARANCE
              </span>
              <ShieldCheck size={18} className="text-[#38d9c0]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-gta font-extrabold text-5xl text-white">
                {completionPct}%
              </span>
              <span className="font-gta font-bold text-xl text-[#38d9c0] uppercase">
                CLEARED
              </span>
            </div>
            <div className="mt-2 h-2 bg-[#14192c] overflow-hidden">
              <div
                className="h-full bg-[#38d9c0] transition-all duration-500"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Two-Column Breakdown: Room Zones + Completed Log */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Room Breakdown */}
          <div className="lg:col-span-3 bg-[#20263f] border border-white/10 p-5">
            <h2 className="font-gta font-extrabold text-2xl uppercase tracking-wide text-white mb-4">
              ZONE CLEARANCE BREAKDOWN
            </h2>
            <div className="space-y-3">
              {roomStats.map(({ id, shortCode, name, active, done, total, pct }) => (
                <div key={id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-mono-hud">
                    <div className="flex items-center gap-2">
                      <span className="w-8 h-5 inline-flex items-center justify-center bg-white/10 text-[#f46ea7] font-bold text-[10px]">
                        {shortCode}
                      </span>
                      <span className="text-white font-semibold uppercase">{name}</span>
                    </div>
                    <span className="text-slate-300">
                      {total === 0 ? (
                        <span className="text-emerald-400">CLEAR</span>
                      ) : (
                        <>
                          <span className="text-emerald-300">{done} DONE</span>
                          {' · '}
                          <span className={active > 0 ? 'text-[#f46ea7]' : 'text-slate-400'}>
                            {active} ACTIVE
                          </span>
                        </>
                      )}
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#14192c] overflow-hidden">
                    <div
                      className="h-full transition-all duration-500"
                      style={{
                        width: `${pct}%`,
                        backgroundColor:
                          active === 0 ? '#38d9c0' : '#f46ea7',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Completed Log */}
          <div className="lg:col-span-2 bg-[#20263f] border border-white/10 p-5 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-gta font-extrabold text-2xl uppercase tracking-wide text-white">
                PASSED MISSIONS
              </h2>
              {completedLog.length > 0 && (
                <button
                  onClick={onClearHistory}
                  className="text-[11px] font-mono-hud text-slate-400 hover:text-rose-300 cursor-pointer"
                >
                  CLEAR LOG
                </button>
              )}
            </div>

            {completedLog.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-10 text-slate-400">
                <CheckCircle2 size={28} className="text-slate-500 mb-2" />
                <p className="text-sm">No missions passed yet.</p>
                <p className="text-xs text-slate-500 mt-1">
                  Click any pin on the Home Map to complete your first objective.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                {completedLog.map((entry) => (
                  <div
                    key={`${entry.id}-${entry.completedAt}`}
                    className="p-3 bg-[#181e33] border border-white/8 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-gta font-bold text-[17px] uppercase text-white leading-tight truncate">
                        {entry.title}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-mono-hud text-slate-400">
                        <span className="text-[#f46ea7] font-bold">
                          +{'♥'.repeat(entry.hearts)}
                        </span>
                        <span>
                          {entry.placeName ||
                            (entry.roomId
                              ? getRoomName(entry.roomId, customRoomNames)
                              : 'Unpinned')}
                        </span>
                        {entry.subMissionCount && entry.subMissionCount > 0 ? (
                          <span className="px-1.5 py-0.2 bg-[#38d9c0]/15 text-[#38d9c0] text-[10px]">
                            {entry.subMissionCount}/{entry.subMissionCount} SUBS
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <button
                      onClick={() => onReopenMission(entry)}
                      title="Undo / Reopen mission"
                      className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
                    >
                      <RotateCcw size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

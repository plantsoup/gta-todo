import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  ExternalLink,
  Globe,
  Heart,
  Home,
  Lock,
  MapPin,
  Pencil,
  PinOff,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { getRoomName, ROOMS, ROOM_BY_ID } from '../data/floorplan';
import {
  getMissionLocationKind,
  getSubMissionStats,
  Mission,
} from '../types/mission';
import { MissionIcon } from './MissionIcon';
import { SubMissionList } from './SubMissionList';

interface BriefViewProps {
  missions: Mission[];
  appreciationName: string;
  customRoomNames?: Record<string, string>;
  playerMode: boolean;
  busyMissionId: string | null;
  busySubMissionId: string | null;
  onLocateOnMap: (mission: Mission) => void;
  onPinToHome: (mission: Mission) => void;
  onPinToWorld: (mission: Mission) => void;
  onUnpin: (mission: Mission) => void;
  onComplete: (mission: Mission) => void;
  onToggleSubMission: (mission: Mission, subMissionId: string) => void;
  onAddSubMission: (mission: Mission, title: string) => void | Promise<void>;
  onDeleteSubMission: (mission: Mission, subMissionId: string) => void;
  onEdit: (mission: Mission) => void;
  onDelete: (mission: Mission) => void;
  onCreateNew: () => void;
  onCreateUnpinned: () => void;
}

type FilterZone = 'all' | 'ground' | 'detached' | 'first' | 'world' | 'unassigned';

export const BriefView: React.FC<BriefViewProps> = ({
  missions,
  appreciationName,
  customRoomNames,
  playerMode,
  busyMissionId,
  busySubMissionId,
  onLocateOnMap,
  onPinToHome,
  onPinToWorld,
  onUnpin,
  onComplete,
  onToggleSubMission,
  onAddSubMission,
  onDeleteSubMission,
  onEdit,
  onDelete,
  onCreateNew,
  onCreateUnpinned,
}) => {
  const [query, setQuery] = useState('');
  const [zone, setZone] = useState<FilterZone>('all');

  const activeMissions = useMemo(
    () => missions.filter((m) => !m.isCompleted),
    [missions]
  );

  const counts = useMemo(() => {
    let world = 0;
    let unpinned = 0;
    let subRemaining = 0;
    for (const m of activeMissions) {
      const kind = getMissionLocationKind(m);
      if (kind === 'world') world += 1;
      else if (kind === 'unpinned') unpinned += 1;
      subRemaining += getSubMissionStats(m).remaining;
    }
    return { world, unpinned, subRemaining };
  }, [activeMissions]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeMissions
      .filter((m) => {
        const kind = getMissionLocationKind(m);
        if (zone === 'unassigned') return kind === 'unpinned';
        if (zone === 'world') return kind === 'world';
        if (zone !== 'all') {
          if (kind !== 'home' || !m.roomId) return false;
          const room = ROOM_BY_ID[m.roomId];
          if (!room) return false;
          if (zone === 'detached') {
            return room.floor === 'detached' || room.floor === 'exterior';
          }
          return room.floor === zone;
        }
        return true;
      })
      .filter((m) => {
        if (!q) return true;
        const roomName = getRoomName(m.roomId, customRoomNames).toLowerCase();
        const placeName = (m.worldLocation?.placeName || '').toLowerCase();
        return (
          m.title.toLowerCase().includes(q) ||
          m.description.toLowerCase().includes(q) ||
          roomName.includes(q) ||
          placeName.includes(q) ||
          m.labels.some((l) => l.toLowerCase().includes(q)) ||
          (m.subMissions || []).some((s) => s.title.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => b.priority - a.priority || b.hearts - a.hearts);
  }, [activeMissions, zone, query, customRoomNames]);

  const filterButtons: Array<{ id: FilterZone; label: string; count?: number }> = [
    { id: 'all', label: 'ALL' },
    { id: 'ground', label: 'GROUND' },
    { id: 'detached', label: 'GARAGE & GARDEN' },
    { id: 'first', label: '1ST FLOOR' },
    { id: 'world', label: 'OUTSIDE (OSM)', count: counts.world },
    { id: 'unassigned', label: 'UNPINNED', count: counts.unpinned },
  ];

  return (
    <div className="h-full overflow-y-auto bg-gradient-to-b from-[#171c30] via-[#1a2138] to-[#14192b] px-4 sm:px-8 py-6">
      <div className="max-w-5xl mx-auto">
        {/* Top Briefing Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-white/10">
          <div>
            <div className="text-xs font-mono-hud text-[#f46ea7] uppercase tracking-widest">
              ACTIVE MISSION DOSSIER
            </div>
            <h1 className="font-gta font-extrabold text-4xl sm:text-5xl uppercase tracking-wide text-white leading-none mt-1">
              ALL OBJECTIVES
            </h1>
            <p className="text-sm text-slate-400 mt-1.5">
              {activeMissions.length} active{' '}
              {activeMissions.length === 1 ? 'mission' : 'missions'}
              {counts.subRemaining > 0
                ? ` (${counts.subRemaining} sub-${
                    counts.subRemaining === 1 ? 'mission' : 'missions'
                  } left to unlock)`
                : ''}{' '}
              across {ROOMS.length} house zones, OpenStreetMap errands, and unpinned tasks.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
            {/* Search input */}
            <div className="relative flex-1 sm:w-64">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search missions, rooms, places..."
                className="w-full pl-9 pr-3 py-2 bg-[#212842] border border-white/12 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-[#f46ea7]"
              />
            </div>

            {!playerMode && (
              <button
                onClick={onCreateUnpinned}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#ffbe55]/18 hover:bg-[#ffbe55]/28 border border-[#ffbe55]/45 text-[#ffbe55] font-gta font-extrabold text-[15px] uppercase tracking-wider cursor-pointer shrink-0"
              >
                <PinOff size={14} />
                + UNPINNED
              </button>
            )}
          </div>
        </div>

        {/* Zone Filter Bar */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          {filterButtons.map((btn) => {
            const active = zone === btn.id;
            return (
              <button
                key={btn.id}
                onClick={() => setZone(btn.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-gta font-extrabold text-[15px] uppercase tracking-wider transition cursor-pointer ${
                  active
                    ? btn.id === 'world'
                      ? 'bg-[#38d9c0] text-[#151a2e]'
                      : btn.id === 'unassigned'
                      ? 'bg-[#ffbe55] text-[#151a2e]'
                      : 'bg-[#f46ea7] text-[#151a2e]'
                    : 'bg-white/6 text-slate-300 hover:bg-white/12 hover:text-white'
                }`}
              >
                <span>{btn.label}</span>
                {btn.count !== undefined && btn.count > 0 && (
                  <span
                    className={`font-mono-hud text-[10px] px-1 ${
                      active ? 'bg-[#151a2e]/20 font-bold' : 'bg-white/10'
                    }`}
                  >
                    {btn.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Missions List */}
        {filtered.length === 0 ? (
          <div className="mt-10 p-10 bg-[#1e243d]/80 border border-white/10 text-center">
            <Sparkles size={32} className="mx-auto text-[#f46ea7] mb-3" />
            <h3 className="font-gta font-extrabold text-3xl uppercase text-white">
              ALL CLEAR IN THIS SECTOR
            </h3>
            <p className="text-sm text-slate-400 mt-1 max-w-md mx-auto">
              No active missions match this filter. Create an indoor, outside (OpenStreetMap), or
              unpinned mission anytime.
            </p>
            {!playerMode && (
              <button
                onClick={zone === 'unassigned' ? onCreateUnpinned : onCreateNew}
                className="mt-5 px-5 py-2.5 bg-[#f46ea7] hover:bg-[#ff7eb6] text-[#151a2e] font-gta font-extrabold text-lg uppercase tracking-wider cursor-pointer"
              >
                {zone === 'unassigned' ? '+ ADD UNPINNED MISSION' : '+ CREATE MISSION'}
              </button>
            )}
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4 pb-10">
            {filtered.map((mission) => {
              const kind = getMissionLocationKind(mission);
              const room = mission.roomId ? ROOM_BY_ID[mission.roomId] : null;
              const locationLabel =
                kind === 'world'
                  ? mission.worldLocation?.placeName || 'Outside Location'
                  : kind === 'home'
                  ? getRoomName(mission.roomId, customRoomNames)
                  : 'Unpinned';
              const isUrgent = mission.priority === 4;
              const isBusy = busyMissionId === mission.id;
              const subStats = getSubMissionStats(mission);
              const isLockedBySubs = !subStats.canCompleteMain;

              return (
                <div
                  key={mission.id}
                  className="bg-[#20263f] border border-white/10 shadow-lg overflow-hidden flex flex-col justify-between"
                >
                  <div
                    className="h-[3px] w-full"
                    style={{
                      backgroundColor:
                        kind === 'unpinned'
                          ? '#ffbe55'
                          : kind === 'world'
                          ? '#38d9c0'
                          : isUrgent
                          ? '#ffbe55'
                          : '#f46ea7',
                    }}
                  />

                  <div className="p-4 flex-1">
                    <div className="flex items-start gap-3">
                      <div
                        className="w-10 h-10 shrink-0 flex items-center justify-center font-gta font-extrabold text-lg text-[#171c2f]"
                        style={{
                          backgroundColor:
                            isUrgent
                              ? '#ffbe55'
                              : kind === 'world'
                              ? '#38d9c0'
                              : '#f46ea7',
                        }}
                      >
                        <MissionIcon icon={mission.icon} size={20} strokeWidth={2.3} />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-gta font-extrabold text-[22px] uppercase leading-tight text-white">
                            {mission.title}
                          </h3>
                          <span className="shrink-0 font-mono-hud text-[11px] px-2 py-0.5 bg-white/10 text-slate-200 uppercase">
                            {kind === 'world' ? 'OSM' : room ? room.shortCode : 'FREE'}
                          </span>
                        </div>

                        <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-300">
                          <span className="inline-flex items-center gap-0.5 text-[#f46ea7] font-bold">
                            +
                            {Array.from({ length: mission.hearts }).map((_, i) => (
                              <Heart
                                key={i}
                                size={11}
                                className="fill-[#f46ea7] text-[#f46ea7]"
                              />
                            ))}
                          </span>
                          <span className="truncate">
                            {mission.appreciationNote || `${appreciationName} will appreciate this`}
                          </span>
                        </div>
                      </div>
                    </div>

                    {mission.description && (
                      <p className="mt-3 text-[13px] text-slate-300/90 leading-relaxed border-l-2 border-[#f46ea7]/50 pl-2.5">
                        {mission.description}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] font-mono-hud">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 uppercase ${
                          kind === 'world'
                            ? 'bg-[#38d9c0]/18 text-[#38d9c0]'
                            : kind === 'home'
                            ? 'bg-white/10 text-white'
                            : 'bg-amber-400/20 text-amber-300'
                        }`}
                      >
                        {kind === 'world' && <Globe size={11} />}
                        {kind === 'unpinned' && <PinOff size={11} />}
                        {locationLabel}
                      </span>
                      {mission.dueString && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-sky-400/15 text-sky-200">
                          <Calendar size={11} />
                          {mission.dueString}
                        </span>
                      )}
                      {mission.projectName && (
                        <span className="px-2 py-0.5 bg-white/6 text-slate-300">
                          #{mission.projectName}
                        </span>
                      )}
                    </div>

                    {/* Sub-Missions Checklist */}
                    <SubMissionList
                      mission={mission}
                      playerMode={playerMode}
                      busySubMissionId={busySubMissionId}
                      onToggleSubMission={onToggleSubMission}
                      onAddSubMission={onAddSubMission}
                      onDeleteSubMission={onDeleteSubMission}
                    />
                  </div>

                  {/* Card Footer */}
                  <div className="px-4 py-3 bg-[#191f34] border-t border-white/8 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        disabled={isBusy || isLockedBySubs}
                        onClick={() => onComplete(mission)}
                        title={
                          isLockedBySubs
                            ? `Complete ${subStats.remaining} remaining sub-${
                                subStats.remaining === 1 ? 'mission' : 'missions'
                              } first`
                            : 'Complete mission'
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-gta font-extrabold text-[15px] uppercase tracking-wider ${
                          isLockedBySubs
                            ? 'bg-white/6 border border-[#ffbe55]/40 text-[#ffbe55]/90 cursor-not-allowed'
                            : 'bg-[#f46ea7] hover:bg-[#ff7eb6] disabled:opacity-50 text-[#151a2e] cursor-pointer'
                        }`}
                      >
                        {isLockedBySubs ? (
                          <>
                            <Lock size={13} strokeWidth={2.6} />
                            {subStats.remaining} LEFT
                          </>
                        ) : (
                          <>
                            <Check size={14} strokeWidth={3} />
                            {isBusy ? 'SYNC...' : 'COMPLETE'}
                          </>
                        )}
                      </button>

                      {kind !== 'unpinned' ? (
                        <button
                          onClick={() => onLocateOnMap(mission)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white/8 hover:bg-white/15 text-slate-200 font-gta font-bold text-[14px] uppercase tracking-wider cursor-pointer"
                        >
                          {kind === 'world' ? (
                            <Globe size={13} className="text-[#38d9c0]" />
                          ) : (
                            <MapPin size={13} className="text-[#f46ea7]" />
                          )}
                          MAP
                        </button>
                      ) : (
                        !playerMode && (
                          <>
                            <button
                              onClick={() => onPinToHome(mission)}
                              className="inline-flex items-center gap-1 px-2 py-1.5 bg-white/8 hover:bg-white/15 text-pink-200 font-gta font-bold text-[13.5px] uppercase tracking-wider cursor-pointer"
                            >
                              <Home size={12} />
                              HOUSE
                            </button>
                            <button
                              onClick={() => onPinToWorld(mission)}
                              className="inline-flex items-center gap-1 px-2 py-1.5 bg-[#38d9c0]/18 hover:bg-[#38d9c0]/28 text-[#38d9c0] font-gta font-bold text-[13.5px] uppercase tracking-wider cursor-pointer"
                            >
                              <Globe size={12} />
                              OUTSIDE
                            </button>
                          </>
                        )
                      )}
                    </div>

                    {!playerMode && (
                      <div className="flex items-center gap-1">
                        {kind !== 'unpinned' && (
                          <button
                            onClick={() => onUnpin(mission)}
                            title="Unpin mission"
                            className="p-1.5 text-slate-400 hover:text-amber-300 hover:bg-amber-400/15 cursor-pointer"
                          >
                            <PinOff size={14} />
                          </button>
                        )}
                        <button
                          onClick={() => onEdit(mission)}
                          title="Edit mission"
                          className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                        >
                          <Pencil size={14} />
                        </button>
                        {mission.todoistUrl && (
                          <a
                            href={mission.todoistUrl}
                            target="_blank"
                            rel="noreferrer"
                            title="Open in Todoist"
                            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10"
                          >
                            <ExternalLink size={14} />
                          </a>
                        )}
                        <button
                          onClick={() => onDelete(mission)}
                          title="Delete mission"
                          className="p-1.5 text-slate-400 hover:text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

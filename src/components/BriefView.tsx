import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  ExternalLink,
  Heart,
  MapPin,
  Pencil,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { getRoomName, ROOMS, ROOM_BY_ID } from '../data/floorplan';
import { Mission } from '../types/mission';
import { MissionIcon } from './MissionIcon';

interface BriefViewProps {
  missions: Mission[];
  appreciationName: string;
  customRoomNames?: Record<string, string>;
  playerMode: boolean;
  busyMissionId: string | null;
  onLocateOnMap: (mission: Mission) => void;
  onPinUnassigned: (mission: Mission) => void;
  onComplete: (mission: Mission) => void;
  onEdit: (mission: Mission) => void;
  onDelete: (mission: Mission) => void;
  onCreateNew: () => void;
}

type FilterZone = 'all' | 'ground' | 'detached' | 'first' | 'unassigned';

export const BriefView: React.FC<BriefViewProps> = ({
  missions,
  appreciationName,
  customRoomNames,
  playerMode,
  busyMissionId,
  onLocateOnMap,
  onPinUnassigned,
  onComplete,
  onEdit,
  onDelete,
  onCreateNew,
}) => {
  const [query, setQuery] = useState('');
  const [zone, setZone] = useState<FilterZone>('all');

  const activeMissions = useMemo(
    () => missions.filter((m) => !m.isCompleted),
    [missions]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeMissions
      .filter((m) => {
        if (zone === 'unassigned') return !m.roomId;
        if (zone !== 'all') {
          if (!m.roomId) return false;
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
        return (
          m.title.toLowerCase().includes(q) ||
          m.description.toLowerCase().includes(q) ||
          roomName.includes(q) ||
          m.labels.some((l) => l.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => b.priority - a.priority || b.hearts - a.hearts);
  }, [activeMissions, zone, query, customRoomNames]);

  const filterButtons: Array<{ id: FilterZone; label: string }> = [
    { id: 'all', label: 'ALL ZONES' },
    { id: 'ground', label: 'GROUND FLOOR' },
    { id: 'detached', label: 'GARAGE HQ & GARDEN' },
    { id: 'first', label: '1ST FLOOR' },
    { id: 'unassigned', label: 'UNPINNED' },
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
              HOME OBJECTIVES
            </h1>
            <p className="text-sm text-slate-400 mt-1.5">
              {activeMissions.length} active{' '}
              {activeMissions.length === 1 ? 'mission' : 'missions'} across {ROOMS.length} zones.
              Complete them to earn hearts &amp; sync live with Todoist.
            </p>
          </div>

          {/* Search input */}
          <div className="relative w-full md:w-72">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search missions, rooms, @labels..."
              className="w-full pl-9 pr-3 py-2 bg-[#212842] border border-white/12 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-[#f46ea7]"
            />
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
                className={`px-3 py-1.5 font-gta font-extrabold text-[15px] uppercase tracking-wider transition cursor-pointer ${
                  active
                    ? 'bg-[#f46ea7] text-[#151a2e]'
                    : 'bg-white/6 text-slate-300 hover:bg-white/12 hover:text-white'
                }`}
              >
                {btn.label}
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
              No active missions match this filter. Drop a new pin on the floorplan or connect
              Todoist to pull in your tasks.
            </p>
            {!playerMode && (
              <button
                onClick={onCreateNew}
                className="mt-5 px-5 py-2.5 bg-[#f46ea7] hover:bg-[#ff7eb6] text-[#151a2e] font-gta font-extrabold text-lg uppercase tracking-wider cursor-pointer"
              >
                + CREATE MISSION
              </button>
            )}
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4 pb-10">
            {filtered.map((mission) => {
              const room = mission.roomId ? ROOM_BY_ID[mission.roomId] : null;
              const roomName = getRoomName(mission.roomId, customRoomNames);
              const isUrgent = mission.priority === 4;
              const isBusy = busyMissionId === mission.id;

              return (
                <div
                  key={mission.id}
                  className="bg-[#20263f] border border-white/10 shadow-lg overflow-hidden flex flex-col justify-between"
                >
                  <div
                    className="h-[3px] w-full"
                    style={{
                      backgroundColor: !mission.roomId
                        ? '#ffbe55'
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
                          backgroundColor: isUrgent ? '#ffbe55' : '#f46ea7',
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
                            {room ? room.shortCode : 'NEW'}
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
                        className={`px-2 py-0.5 uppercase ${
                          mission.roomId
                            ? 'bg-white/10 text-white'
                            : 'bg-amber-400/20 text-amber-300'
                        }`}
                      >
                        {roomName}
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
                  </div>

                  {/* Card Footer */}
                  <div className="px-4 py-3 bg-[#191f34] border-t border-white/8 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        disabled={isBusy}
                        onClick={() => onComplete(mission)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#f46ea7] hover:bg-[#ff7eb6] disabled:opacity-50 text-[#151a2e] font-gta font-extrabold text-[15px] uppercase tracking-wider cursor-pointer"
                      >
                        <Check size={14} strokeWidth={3} />
                        {isBusy ? 'SYNC...' : 'COMPLETE'}
                      </button>

                      {mission.roomId ? (
                        <button
                          onClick={() => onLocateOnMap(mission)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white/8 hover:bg-white/15 text-slate-200 font-gta font-bold text-[14px] uppercase tracking-wider cursor-pointer"
                        >
                          <MapPin size={13} className="text-[#38d9c0]" />
                          MAP
                        </button>
                      ) : (
                        !playerMode && (
                          <button
                            onClick={() => onPinUnassigned(mission)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#ffbe55]/20 hover:bg-[#ffbe55]/30 text-[#ffbe55] font-gta font-bold text-[14px] uppercase tracking-wider cursor-pointer"
                          >
                            <MapPin size={13} />
                            PIN TO MAP
                          </button>
                        )
                      )}
                    </div>

                    {!playerMode && (
                      <div className="flex items-center gap-1">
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

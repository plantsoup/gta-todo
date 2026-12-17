import React from 'react';
import {
  Calendar,
  Check,
  ExternalLink,
  Globe,
  Heart,
  Lock,
  Move,
  Pencil,
  PinOff,
  Trash2,
  X,
} from 'lucide-react';
import { getRoomName, ROOM_BY_ID } from '../data/floorplan';
import { getOsmExternalUrl } from '../services/osm';
import { getSubMissionStats, Mission } from '../types/mission';
import { SubMissionList } from './SubMissionList';

interface MissionTooltipCardProps {
  mission: Mission;
  appreciationName: string;
  customRoomNames?: Record<string, string>;
  playerMode: boolean;
  isBusy?: boolean;
  busySubMissionId?: string | null;
  fullWidth?: boolean;
  onComplete: (mission: Mission) => void;
  onToggleSubMission: (mission: Mission, subMissionId: string) => void;
  onAddSubMission?: (mission: Mission, title: string) => void | Promise<void>;
  onDeleteSubMission?: (mission: Mission, subMissionId: string) => void;
  onEdit: (mission: Mission) => void;
  onStartMove: (mission: Mission) => void;
  onUnpin: (mission: Mission) => void;
  onDelete: (mission: Mission) => void;
  onClose: () => void;
}

const PRIORITY_META: Record<1 | 2 | 3 | 4, { label: string; color: string }> = {
  4: { label: 'P1 URGENT', color: '#ffbe55' },
  3: { label: 'P2 HIGH', color: '#f46ea7' },
  2: { label: 'P3 MEDIUM', color: '#38d9c0' },
  1: { label: 'P4 CHILL', color: '#94a3b8' },
};

export const MissionTooltipCard: React.FC<MissionTooltipCardProps> = ({
  mission,
  appreciationName,
  customRoomNames,
  playerMode,
  isBusy = false,
  busySubMissionId = null,
  fullWidth = false,
  onComplete,
  onToggleSubMission,
  onAddSubMission,
  onDeleteSubMission,
  onEdit,
  onStartMove,
  onUnpin,
  onDelete,
  onClose,
}) => {
  const isWorld = Boolean(mission.worldLocation);
  const room = mission.roomId ? ROOM_BY_ID[mission.roomId] : undefined;
  const locationLabel = isWorld
    ? mission.worldLocation?.placeName || 'Outside Location'
    : getRoomName(mission.roomId, customRoomNames);
  const badgeCode = isWorld ? 'OSM' : room?.shortCode || 'HQ';
  const priorityInfo = PRIORITY_META[mission.priority];
  const isUrgent = mission.priority === 4;
  const subStats = getSubMissionStats(mission);
  const isLockedBySubs = !subStats.canCompleteMain;

  const appreciationLine =
    mission.appreciationNote?.trim() || `${appreciationName || 'Home HQ'} will appreciate this`;

  return (
    <div
      className={`${
        fullWidth ? 'w-full' : 'w-[372px] max-w-[calc(100vw-24px)]'
      } bg-[#20263f]/97 backdrop-blur-md shadow-[0_22px_50px_rgba(9,13,28,0.68)] border border-white/10 overflow-hidden text-left animate-pin-drop`}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Signature GTA top stripe */}
      <div
        className="h-[3.5px] w-full"
        style={{
          background: isUrgent
            ? 'linear-gradient(90deg, #ffbe55 0%, #f46ea7 100%)'
            : isWorld
            ? 'linear-gradient(90deg, #38d9c0 0%, #f46ea7 100%)'
            : 'linear-gradient(90deg, #f46ea7 0%, #ff8fc1 100%)',
        }}
      />

      <div className="p-4">
        {/* Header row */}
        <div className="flex items-start gap-3">
          <div
            className="w-10 h-10 shrink-0 flex items-center justify-center font-gta font-extrabold text-lg text-[#171c2f] shadow-inner"
            style={{
              backgroundColor: isUrgent ? '#ffbe55' : isWorld ? '#38d9c0' : '#f46ea7',
            }}
          >
            {badgeCode}
          </div>

          <div className="flex-1 min-w-0 pt-0.5">
            <h3 className="font-gta font-extrabold text-[23px] leading-[1.06] uppercase tracking-wide text-white break-words">
              {mission.title}
            </h3>
            <div className="mt-1 flex items-center gap-1.5 text-[12.5px] text-slate-200/95">
              <span className="inline-flex items-center gap-0.5 text-[#f46ea7] font-semibold">
                <span>+</span>
                {Array.from({ length: mission.hearts }).map((_, i) => (
                  <Heart key={i} size={12} className="fill-[#f46ea7] text-[#f46ea7]" />
                ))}
              </span>
              <span className="truncate text-slate-300">{appreciationLine}</span>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close mission card"
            className="p-1 text-slate-400 hover:text-white hover:bg-white/10 rounded transition cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Mission flavor description */}
        {mission.description && (
          <p className="mt-3 text-[13.5px] leading-relaxed text-slate-200/90 border-l-2 border-[#f46ea7]/60 pl-2.5">
            {mission.description}
          </p>
        )}

        {/* Meta tags row */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] font-mono-hud">
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 uppercase tracking-wider ${
              isWorld ? 'bg-[#38d9c0]/18 text-[#38d9c0]' : 'bg-white/10 text-white'
            }`}
          >
            {isWorld && <Globe size={11} />}
            <span className="max-w-[180px] truncate">{locationLabel}</span>
          </span>
          <span
            className="px-2 py-0.5 uppercase font-semibold"
            style={{
              backgroundColor: `${priorityInfo.color}22`,
              color: priorityInfo.color,
            }}
          >
            {priorityInfo.label}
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

        {/* Todoist Labels */}
        {mission.labels.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {mission.labels.slice(0, 5).map((label) => (
              <span
                key={label}
                className="text-[10.5px] text-pink-200/80 bg-[#f46ea7]/12 px-1.5 py-0.5 rounded-xs"
              >
                @{label}
              </span>
            ))}
          </div>
        )}

        {/* Sub-Missions Checklist (must all be completed to close main mission) */}
        <SubMissionList
          mission={mission}
          playerMode={playerMode}
          busySubMissionId={busySubMissionId}
          onToggleSubMission={onToggleSubMission}
          onAddSubMission={onAddSubMission}
          onDeleteSubMission={onDeleteSubMission}
        />

        {/* Primary Action Row */}
        <div className="mt-4 pt-3 border-t border-white/10 flex items-center gap-1.5">
          <button
            disabled={isBusy || isLockedBySubs}
            onClick={() => onComplete(mission)}
            title={
              isLockedBySubs
                ? `Complete ${subStats.remaining} remaining sub-${
                    subStats.remaining === 1 ? 'mission' : 'missions'
                  } before closing`
                : 'Complete mission'
            }
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 font-gta font-extrabold text-[16px] uppercase tracking-wider whitespace-nowrap transition ${
              isLockedBySubs
                ? 'bg-white/6 border border-[#ffbe55]/40 text-[#ffbe55]/90 cursor-not-allowed'
                : 'bg-[#f46ea7] hover:bg-[#ff7eb6] active:scale-[0.98] disabled:opacity-50 text-[#151a2e] cursor-pointer shadow-[0_6px_20px_rgba(244,110,167,0.35)]'
            }`}
          >
            {isLockedBySubs ? (
              <>
                <Lock size={14} strokeWidth={2.6} />
                {subStats.remaining} SUB-{subStats.remaining === 1 ? 'MISSION' : 'MISSIONS'} LEFT
              </>
            ) : (
              <>
                <Check size={16} strokeWidth={3} />
                {isBusy ? 'SYNCING...' : 'MISSION COMPLETE'}
              </>
            )}
          </button>

          {!playerMode && (
            <div className="flex items-center gap-1">
              <button
                title="Move pin on map"
                onClick={() => onStartMove(mission)}
                className="p-2.5 bg-white/8 hover:bg-white/16 text-slate-200 hover:text-white transition cursor-pointer"
              >
                <Move size={14} />
              </button>
              <button
                title="Unpin mission (keep active without map pin)"
                onClick={() => onUnpin(mission)}
                className="p-2.5 bg-white/8 hover:bg-amber-400/25 text-slate-200 hover:text-amber-200 transition cursor-pointer"
              >
                <PinOff size={14} />
              </button>
              <button
                title="Edit mission"
                onClick={() => onEdit(mission)}
                className="p-2.5 bg-white/8 hover:bg-white/16 text-slate-200 hover:text-white transition cursor-pointer"
              >
                <Pencil size={14} />
              </button>
              {isWorld && mission.worldLocation && (
                <a
                  href={getOsmExternalUrl(
                    mission.worldLocation.lat,
                    mission.worldLocation.lng
                  )}
                  target="_blank"
                  rel="noreferrer"
                  title="Open in OpenStreetMap"
                  className="p-2.5 bg-white/8 hover:bg-white/16 text-[#38d9c0] hover:text-white transition"
                >
                  <Globe size={14} />
                </a>
              )}
              {mission.todoistUrl && (
                <a
                  href={mission.todoistUrl}
                  target="_blank"
                  rel="noreferrer"
                  title="Open in Todoist"
                  className="p-2.5 bg-white/8 hover:bg-white/16 text-slate-200 hover:text-white transition"
                >
                  <ExternalLink size={14} />
                </a>
              )}
              <button
                title="Delete mission"
                onClick={() => onDelete(mission)}
                className="p-2.5 bg-white/8 hover:bg-rose-500/30 text-slate-300 hover:text-rose-200 transition cursor-pointer"
              >
                <Trash2 size={14} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

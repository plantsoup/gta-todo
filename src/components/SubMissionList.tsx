import React, { useState } from 'react';
import {
  Check,
  ListChecks,
  Loader2,
  Lock,
  Plus,
  Unlock,
  X,
} from 'lucide-react';
import { getSubMissionStats, Mission } from '../types/mission';

interface SubMissionListProps {
  mission: Mission;
  playerMode: boolean;
  busySubMissionId?: string | null;
  compact?: boolean;
  allowInlineAdd?: boolean;
  onToggleSubMission: (mission: Mission, subMissionId: string) => void;
  onAddSubMission?: (mission: Mission, title: string) => void | Promise<void>;
  onDeleteSubMission?: (mission: Mission, subMissionId: string) => void;
}

export const SubMissionList: React.FC<SubMissionListProps> = ({
  mission,
  playerMode,
  busySubMissionId = null,
  compact = false,
  allowInlineAdd = true,
  onToggleSubMission,
  onAddSubMission,
  onDeleteSubMission,
}) => {
  const [isAdding, setIsAdding] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');

  const subs = mission.subMissions ?? [];
  const stats = getSubMissionStats(mission);
  const isAddingBusy = busySubMissionId === `add-${mission.id}`;
  const canEdit = !playerMode && allowInlineAdd && Boolean(onAddSubMission);

  const handleSubmitNew = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = draftTitle.trim();
    if (!trimmed || !onAddSubMission || isAddingBusy) return;
    setDraftTitle('');
    await onAddSubMission(mission, trimmed);
  };

  if (!stats.hasSubMissions) {
    if (!canEdit) return null;

    if (!isAdding) {
      return (
        <div className={compact ? 'mt-1.5' : 'mt-3'}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsAdding(true);
            }}
            className="inline-flex items-center gap-1 text-[10.5px] font-mono-hud uppercase tracking-wider text-slate-400 hover:text-[#38d9c0] transition cursor-pointer"
          >
            <Plus size={12} />
            ADD SUB-MISSION
          </button>
        </div>
      );
    }

    return (
      <form
        onSubmit={handleSubmitNew}
        onClick={(e) => e.stopPropagation()}
        className={`${compact ? 'mt-1.5' : 'mt-3'} flex items-center gap-1`}
      >
        <input
          type="text"
          autoFocus
          value={draftTitle}
          onChange={(e) => setDraftTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              setIsAdding(false);
              setDraftTitle('');
            }
          }}
          placeholder="Sub-mission objective..."
          className="flex-1 min-w-0 px-2 py-1.5 bg-[#151a2e] border border-white/15 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#38d9c0]"
        />
        <button
          type="submit"
          disabled={!draftTitle.trim() || isAddingBusy}
          className="px-2 py-1.5 bg-[#38d9c0] hover:bg-[#5ce5cf] disabled:opacity-45 text-[#151a2e] font-gta font-extrabold text-[13px] uppercase tracking-wider cursor-pointer shrink-0"
        >
          {isAddingBusy ? '...' : 'ADD'}
        </button>
        <button
          type="button"
          onClick={() => {
            setIsAdding(false);
            setDraftTitle('');
          }}
          className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
          title="Cancel"
        >
          <X size={13} />
        </button>
      </form>
    );
  }

  return (
    <div
      className={`${
        compact ? 'mt-1.5' : 'mt-3'
      } bg-[#151a2e]/90 border ${
        stats.canCompleteMain ? 'border-[#38d9c0]/40' : 'border-white/12'
      } overflow-hidden`}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header Row */}
      <div
        className={`${
          compact ? 'px-2 py-1.5' : 'px-2.5 py-2'
        } flex items-center justify-between gap-2 border-b border-white/8`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <ListChecks
            size={compact ? 12 : 13}
            className={stats.canCompleteMain ? 'text-[#38d9c0]' : 'text-[#ffbe55]'}
          />
          <span className="font-mono-hud text-[10px] font-bold uppercase tracking-wider text-slate-200">
            SUB-MISSIONS
          </span>
          <span
            className={`font-mono-hud text-[10px] font-bold px-1.5 py-0.2 ${
              stats.canCompleteMain
                ? 'bg-[#38d9c0]/20 text-[#38d9c0]'
                : 'bg-[#ffbe55]/18 text-[#ffbe55]'
            }`}
          >
            {stats.completed}/{stats.total}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!compact && (
            <span
              className={`inline-flex items-center gap-1 font-mono-hud text-[9.5px] uppercase tracking-wider ${
                stats.canCompleteMain ? 'text-[#38d9c0]' : 'text-amber-300/90'
              }`}
            >
              {stats.canCompleteMain ? (
                <>
                  <Unlock size={10} />
                  UNLOCKED
                </>
              ) : (
                <>
                  <Lock size={10} />
                  REQUIRED
                </>
              )}
            </span>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={() => setIsAdding((v) => !v)}
              title="Add sub-mission"
              className="p-0.5 text-slate-400 hover:text-[#38d9c0] hover:bg-white/10 transition cursor-pointer"
            >
              <Plus size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-[3px] w-full bg-[#0d1121]">
        <div
          className="h-full transition-all duration-300"
          style={{
            width: `${stats.percent}%`,
            background: stats.canCompleteMain
              ? '#38d9c0'
              : 'linear-gradient(90deg, #ffbe55 0%, #f46ea7 100%)',
          }}
        />
      </div>

      {/* Checklist Items */}
      <div
        className={`divide-y divide-white/6 ${
          compact ? 'max-h-28' : 'max-h-40'
        } overflow-y-auto`}
      >
        {subs.map((sub) => {
          const isRowBusy = busySubMissionId === sub.id;
          return (
            <div
              key={sub.id}
              className={`group flex items-start gap-2 ${
                compact ? 'px-2 py-1.5' : 'px-2.5 py-2'
              } hover:bg-white/4 transition`}
            >
              <button
                type="button"
                disabled={isRowBusy}
                onClick={() => onToggleSubMission(mission, sub.id)}
                className="flex-1 min-w-0 flex items-start gap-2 text-left cursor-pointer disabled:opacity-60"
              >
                <span
                  className={`mt-0.5 w-4 h-4 shrink-0 flex items-center justify-center border transition ${
                    sub.isCompleted
                      ? 'bg-[#38d9c0] border-[#38d9c0] text-[#14192c]'
                      : 'bg-[#101528] border-white/30 hover:border-[#f46ea7]'
                  }`}
                >
                  {isRowBusy ? (
                    <Loader2 size={10} className="animate-spin text-current" />
                  ) : sub.isCompleted ? (
                    <Check size={11} strokeWidth={3.2} />
                  ) : null}
                </span>
                <span
                  className={`${
                    compact ? 'text-[11.5px]' : 'text-[12.5px]'
                  } leading-snug break-words transition ${
                    sub.isCompleted
                      ? 'line-through text-slate-400/80'
                      : 'text-slate-100'
                  }`}
                >
                  {sub.title}
                </span>
              </button>

              {!playerMode && onDeleteSubMission && (
                <button
                  type="button"
                  disabled={isRowBusy}
                  onClick={() => onDeleteSubMission(mission, sub.id)}
                  title="Remove sub-mission"
                  className="p-0.5 text-slate-500 hover:text-rose-300 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition cursor-pointer shrink-0"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Inline Add Input */}
      {isAdding && canEdit && (
        <form
          onSubmit={handleSubmitNew}
          className="p-1.5 border-t border-white/8 bg-[#101527] flex items-center gap-1"
        >
          <input
            type="text"
            autoFocus
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                setIsAdding(false);
                setDraftTitle('');
              }
            }}
            placeholder="New sub-mission..."
            className="flex-1 min-w-0 px-2 py-1 bg-[#181f37] border border-white/15 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#38d9c0]"
          />
          <button
            type="submit"
            disabled={!draftTitle.trim() || isAddingBusy}
            className="px-2 py-1 bg-[#38d9c0] hover:bg-[#5ce5cf] disabled:opacity-45 text-[#151a2e] font-gta font-extrabold text-[12.5px] uppercase tracking-wider cursor-pointer shrink-0"
          >
            {isAddingBusy ? '...' : 'ADD'}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsAdding(false);
              setDraftTitle('');
            }}
            className="p-1 text-slate-400 hover:text-white cursor-pointer"
            title="Cancel"
          >
            <X size={12} />
          </button>
        </form>
      )}

      {/* Unlocked Callout */}
      {!compact && stats.canCompleteMain && (
        <div className="px-2.5 py-1.5 bg-[#38d9c0]/12 border-t border-[#38d9c0]/25 text-[10px] font-mono-hud text-[#38d9c0] uppercase tracking-wider">
          ALL SUB-MISSIONS COMPLETE — READY TO CLOSE MISSION
        </div>
      )}
    </div>
  );
};

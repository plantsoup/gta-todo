import React from 'react';
import {
  Crosshair,
  Heart,
  Link2,
  MapPin,
  RefreshCw,
  Share2,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ActiveTab } from '../types/mission';

interface HudHeaderProps {
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  activeCount: number;
  totalHeartsEarned: number;
  isTodoistConnected: boolean;
  isSyncing: boolean;
  isDropPinMode: boolean;
  playerMode: boolean;
  soundEnabled: boolean;
  onToggleDropPin: () => void;
  onOpenNewMission: () => void;
  onOpenTodoist: () => void;
  onOpenShare: () => void;
  onRefreshTodoist: () => void;
  onToggleSound: () => void;
  onExitPlayerMode: () => void;
}

export const HudHeader: React.FC<HudHeaderProps> = ({
  activeTab,
  onChangeTab,
  activeCount,
  totalHeartsEarned,
  isTodoistConnected,
  isSyncing,
  isDropPinMode,
  playerMode,
  soundEnabled,
  onToggleDropPin,
  onOpenNewMission,
  onOpenTodoist,
  onOpenShare,
  onRefreshTodoist,
  onToggleSound,
  onExitPlayerMode,
}) => {
  const tabs: Array<{ id: ActiveTab; label: string; badge?: number }> = [
    { id: 'map', label: 'MAP' },
    { id: 'brief', label: 'BRIEF', badge: activeCount },
    { id: 'progress', label: 'PROGRESS' },
  ];

  return (
    <header className="relative z-30 h-15 bg-[#151a2e]/95 backdrop-blur-md border-b border-white/10 px-3 sm:px-5 flex items-center justify-between gap-2 shadow-[0_6px_28px_rgba(8,12,24,0.45)]">
      {/* Left Brand Mark */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 bg-gradient-to-br from-[#f46ea7] via-[#ff8b94] to-[#ffbe55] flex items-center justify-center shadow-[0_0_18px_rgba(244,110,167,0.4)] shrink-0">
            <span className="font-gta font-extrabold text-[#14192c] text-[22px] leading-none tracking-tight">
              VI
            </span>
          </div>
          <div className="leading-tight hidden sm:block">
            <div className="flex items-center gap-1.5">
              <span className="font-gta font-extrabold text-[20px] uppercase tracking-wider text-white leading-none">
                HOME MISSIONS
              </span>
              <span className="text-[10px] font-mono-hud px-1.5 py-0.5 bg-[#f46ea7]/20 text-[#f46ea7] border border-[#f46ea7]/35 uppercase">
                TODOIST
              </span>
            </div>
            <p className="text-[10.5px] font-mono-hud text-slate-400 tracking-wide">
              {playerMode ? 'PLAYER MODE · COMPLETE OBJECTIVES' : 'SECTOR 01 · HOME & GARAGE HQ'}
            </p>
          </div>
        </div>
      </div>

      {/* Center GTA Pause-Menu Navigation Tabs */}
      <nav className="flex items-center h-full gap-1 sm:gap-2">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onChangeTab(tab.id)}
              className={`relative h-full px-3 sm:px-5 flex items-center gap-2 font-gta font-extrabold text-[18px] sm:text-[20px] uppercase tracking-wider transition cursor-pointer ${
                isActive
                  ? 'text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span
                  className={`font-mono-hud text-[11px] px-1.5 py-0.2 rounded-xs ${
                    isActive
                      ? 'bg-[#f46ea7] text-[#14192c] font-bold'
                      : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
              {isActive && (
                <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#f46ea7] via-[#ff94be] to-[#ffbe55]" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Right HUD Controls */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {/* Hearts Earned Counter */}
        <div
          title="Total Hearts Earned"
          className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 bg-[#222842] border border-[#f46ea7]/30 text-sm font-mono-hud"
        >
          <Heart size={14} className="fill-[#f46ea7] text-[#f46ea7]" />
          <span className="font-bold text-white">{totalHeartsEarned}</span>
        </div>

        {playerMode ? (
          <button
            onClick={onExitPlayerMode}
            className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white font-gta font-bold text-[15px] uppercase tracking-wider transition cursor-pointer"
          >
            EXIT PLAYER MODE
          </button>
        ) : (
          <>
            {/* Drop Pin Quick Mode (when on map) */}
            {activeTab === 'map' && (
              <button
                onClick={onToggleDropPin}
                title="Click anywhere on a room to drop a new mission pin"
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 font-gta font-extrabold text-[15px] sm:text-[16px] uppercase tracking-wider transition cursor-pointer border ${
                  isDropPinMode
                    ? 'bg-[#ffbe55] text-[#151a2e] border-[#ffbe55] shadow-[0_0_16px_rgba(255,190,85,0.45)]'
                    : 'bg-[#f46ea7] hover:bg-[#ff7eb6] text-[#151a2e] border-[#f46ea7]'
                }`}
              >
                {isDropPinMode ? <Crosshair size={15} strokeWidth={2.6} /> : <MapPin size={15} strokeWidth={2.6} />}
                <span className="hidden sm:inline">{isDropPinMode ? 'CLICK ROOM...' : 'DROP MISSION'}</span>
                <span className="sm:hidden">{isDropPinMode ? 'CANCEL' : 'PIN'}</span>
              </button>
            )}

            {activeTab !== 'map' && (
              <button
                onClick={onOpenNewMission}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#f46ea7] hover:bg-[#ff7eb6] text-[#151a2e] font-gta font-extrabold text-[16px] uppercase tracking-wider transition cursor-pointer"
              >
                <MapPin size={15} strokeWidth={2.6} />
                <span>NEW MISSION</span>
              </button>
            )}

            {/* Share Mission Pack */}
            <button
              onClick={onOpenShare}
              title="Send Home Missions / Share Player Link"
              className="p-2 bg-white/7 hover:bg-white/14 text-slate-200 hover:text-white transition cursor-pointer"
            >
              <Share2 size={16} />
            </button>

            {/* Todoist Connection / Sync */}
            <div className="flex items-center">
              <button
                onClick={onOpenTodoist}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-mono-hud border transition cursor-pointer ${
                  isTodoistConnected
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/25'
                    : 'bg-white/7 border-white/15 text-slate-200 hover:bg-white/14'
                }`}
              >
                {isTodoistConnected ? (
                  <>
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="hidden lg:inline">TODOIST LIVE</span>
                    <SlidersHorizontal size={13} className="lg:hidden" />
                  </>
                ) : (
                  <>
                    <Link2 size={13} className="text-[#f46ea7]" />
                    <span className="hidden md:inline">CONNECT TODOIST</span>
                  </>
                )}
              </button>
              {isTodoistConnected && (
                <button
                  onClick={onRefreshTodoist}
                  disabled={isSyncing}
                  title="Sync now with Todoist"
                  className="p-2 ml-1 bg-white/7 hover:bg-white/14 text-slate-300 hover:text-white transition cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw size={14} className={isSyncing ? 'animate-spin text-[#f46ea7]' : ''} />
                </button>
              )}
            </div>
          </>
        )}

        {/* Sound Toggle */}
        <button
          onClick={onToggleSound}
          title={soundEnabled ? 'Mute sound effects' : 'Enable GTA sound effects'}
          className="p-2 bg-white/7 hover:bg-white/14 text-slate-300 hover:text-white transition cursor-pointer"
        >
          {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} className="text-slate-500" />}
        </button>
      </div>
    </header>
  );
};

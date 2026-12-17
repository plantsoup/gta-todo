import React from 'react';
import {
  ClipboardList,
  Crosshair,
  Heart,
  Link2,
  Map as MapIcon,
  MapPin,
  RefreshCw,
  Share2,
  SlidersHorizontal,
  Trophy,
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
    <header className="safe-area-top relative z-30 w-full max-w-full bg-[#151a2e]/95 backdrop-blur-md border-b border-white/10 shadow-[0_6px_28px_rgba(8,12,24,0.45)] shrink-0">
      <div className="h-14 sm:h-15 w-full px-2.5 sm:px-5 flex items-center justify-between gap-2">
      {/* Left Brand Mark */}
      <div className="flex items-center gap-2 min-w-0">
        <div className="w-8 h-8 sm:w-9 sm:h-9 bg-gradient-to-br from-[#f46ea7] via-[#ff8b94] to-[#ffbe55] flex items-center justify-center shadow-[0_0_18px_rgba(244,110,167,0.4)] shrink-0">
          <span className="font-gta font-extrabold text-[#14192c] text-[20px] sm:text-[22px] leading-none tracking-tight">
            VI
          </span>
        </div>
        <div className="leading-tight min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-gta font-extrabold text-[18px] sm:text-[20px] uppercase tracking-wider text-white leading-none truncate">
              HOME MISSIONS
            </span>
            <span className="hidden xs:inline-block sm:inline-block text-[9.5px] font-mono-hud px-1.5 py-0.5 bg-[#f46ea7]/20 text-[#f46ea7] border border-[#f46ea7]/35 uppercase shrink-0">
              TODOIST
            </span>
          </div>
          <p className="hidden sm:block text-[10.5px] font-mono-hud text-slate-400 tracking-wide">
            {playerMode ? 'PLAYER MODE · COMPLETE OBJECTIVES' : 'SECTOR 01 · HOME & GARAGE HQ'}
          </p>
        </div>
      </div>

      {/* Center GTA Pause-Menu Navigation Tabs (Desktop / Tablet) */}
      <nav className="hidden md:flex items-center h-full gap-1 sm:gap-2">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onChangeTab(tab.id)}
              className={`relative h-full px-4 lg:px-5 flex items-center gap-2 font-gta font-extrabold text-[19px] uppercase tracking-wider transition cursor-pointer ${
                isActive ? 'text-white' : 'text-slate-400 hover:text-slate-200'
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

      {/* Right HUD Controls (compact & zero-overflow on mobile!) */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        {/* Hearts Earned Counter */}
        <div
          title="Total Hearts Earned"
          className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 bg-[#222842] border border-[#f46ea7]/30 text-xs sm:text-sm font-mono-hud"
        >
          <Heart size={13} className="fill-[#f46ea7] text-[#f46ea7]" />
          <span className="font-bold text-white">{totalHeartsEarned}</span>
        </div>

        {playerMode ? (
          <button
            onClick={onExitPlayerMode}
            className="px-2.5 sm:px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white font-gta font-bold text-[14px] sm:text-[15px] uppercase tracking-wider transition cursor-pointer"
          >
            EXIT
          </button>
        ) : (
          <>
            {/* Drop Pin / New Mission CTA */}
            {activeTab === 'map' ? (
              <button
                onClick={onToggleDropPin}
                title="Tap any room to drop a new mission pin"
                className={`inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 font-gta font-extrabold text-[15px] sm:text-[16px] uppercase tracking-wider transition cursor-pointer border ${
                  isDropPinMode
                    ? 'bg-[#ffbe55] text-[#151a2e] border-[#ffbe55] shadow-[0_0_16px_rgba(255,190,85,0.45)]'
                    : 'bg-[#f46ea7] hover:bg-[#ff7eb6] text-[#151a2e] border-[#f46ea7]'
                }`}
              >
                {isDropPinMode ? (
                  <Crosshair size={15} strokeWidth={2.6} />
                ) : (
                  <MapPin size={15} strokeWidth={2.6} />
                )}
                <span className="hidden sm:inline">
                  {isDropPinMode ? 'CLICK ROOM...' : 'DROP MISSION'}
                </span>
                <span className="sm:hidden">{isDropPinMode ? 'TAP ROOM' : 'PIN'}</span>
              </button>
            ) : (
              <button
                onClick={onOpenNewMission}
                className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 bg-[#f46ea7] hover:bg-[#ff7eb6] text-[#151a2e] font-gta font-extrabold text-[15px] sm:text-[16px] uppercase tracking-wider transition cursor-pointer"
              >
                <MapPin size={15} strokeWidth={2.6} />
                <span className="hidden sm:inline">NEW MISSION</span>
                <span className="sm:hidden">NEW</span>
              </button>
            )}

            {/* Share Mission Pack */}
            <button
              onClick={onOpenShare}
              title="Send Home Missions / Share Player Link"
              className="p-2 bg-white/7 hover:bg-white/14 text-slate-200 hover:text-white transition cursor-pointer"
            >
              <Share2 size={15} />
            </button>

            {/* Todoist Connection / Sync */}
            <div className="flex items-center">
              <button
                onClick={onOpenTodoist}
                title={isTodoistConnected ? 'Todoist Settings' : 'Connect Todoist'}
                className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-[12px] font-mono-hud border transition cursor-pointer ${
                  isTodoistConnected
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/25'
                    : 'bg-white/7 border-white/15 text-slate-200 hover:bg-white/14'
                }`}
              >
                {isTodoistConnected ? (
                  <>
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="hidden lg:inline">TODOIST LIVE</span>
                    <SlidersHorizontal size={14} className="lg:hidden" />
                  </>
                ) : (
                  <>
                    <Link2 size={14} className="text-[#f46ea7]" />
                    <span className="hidden lg:inline">CONNECT TODOIST</span>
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

        {/* Sound Toggle (hidden on tiny <360px if cramped, visible sm+ and normal phones) */}
        <button
          onClick={onToggleSound}
          title={soundEnabled ? 'Mute sound effects' : 'Enable GTA sound effects'}
          className="hidden sm:flex p-2 bg-white/7 hover:bg-white/14 text-slate-300 hover:text-white transition cursor-pointer"
        >
          {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} className="text-slate-500" />}
        </button>
      </div>
      </div>
    </header>
  );
};

interface MobileBottomNavProps {
  activeTab: ActiveTab;
  activeCount: number;
  onChangeTab: (tab: ActiveTab) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  activeCount,
  onChangeTab,
}) => {
  const items: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: 'map', label: 'MAP', icon: <MapIcon size={18} /> },
    { id: 'brief', label: 'BRIEF', icon: <ClipboardList size={18} />, badge: activeCount },
    { id: 'progress', label: 'PROGRESS', icon: <Trophy size={18} /> },
  ];

  return (
    <nav className="safe-area-bottom md:hidden relative z-30 shrink-0 bg-[#151a2e]/97 backdrop-blur-md border-t border-white/12 grid grid-cols-3">
      {items.map((item) => {
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            onClick={() => onChangeTab(item.id)}
            className={`relative py-2.5 flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
              isActive ? 'text-white' : 'text-slate-400 active:text-white'
            }`}
          >
            {isActive && (
              <span className="absolute top-0 left-3 right-3 h-[2.5px] bg-gradient-to-r from-[#f46ea7] to-[#ffbe55]" />
            )}
            <div className="relative">
              <span className={isActive ? 'text-[#f46ea7]' : ''}>{item.icon}</span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="absolute -top-1.5 -right-3.5 font-mono-hud text-[10px] font-bold px-1 min-w-[16px] text-center bg-[#f46ea7] text-[#14192c]">
                  {item.badge}
                </span>
              )}
            </div>
            <span className="font-gta font-extrabold text-[13px] tracking-wider uppercase leading-none">
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
};

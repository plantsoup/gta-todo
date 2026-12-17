import React, { useEffect } from 'react';
import { Heart } from 'lucide-react';

export interface PassedBannerData {
  title: string;
  hearts: 1 | 2 | 3;
  appreciationLine: string;
  allCleared?: boolean;
  subMissionCount?: number;
}

interface MissionPassedOverlayProps {
  data: PassedBannerData | null;
  onDismiss: () => void;
}

export const MissionPassedOverlay: React.FC<MissionPassedOverlayProps> = ({
  data,
  onDismiss,
}) => {
  useEffect(() => {
    if (!data) return;
    const t = window.setTimeout(onDismiss, data.allCleared ? 3600 : 2500);
    return () => window.clearTimeout(t);
  }, [data, onDismiss]);

  if (!data) return null;

  return (
    <div
      onClick={onDismiss}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c1020]/78 backdrop-blur-xs cursor-pointer overflow-hidden"
    >
      {/* Sweeping Vice Sunset Light Beam */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="w-1/2 h-full animate-vice-sweep"
          style={{
            background:
              'linear-gradient(90deg, transparent, rgba(244,110,167,0.28), rgba(255,190,85,0.25), transparent)',
          }}
        />
      </div>

      {/* Main Centered GTA Celebration Banner */}
      <div className="relative text-center px-6 py-8 max-w-2xl animate-mission-passed">
        <div className="inline-block px-3 py-1 mb-3 bg-[#f46ea7]/20 border border-[#f46ea7]/50 text-[#f46ea7] font-mono-hud text-xs uppercase tracking-[0.25em]">
          {data.allCleared
            ? '100% HOME SECTOR CLEARED'
            : data.subMissionCount && data.subMissionCount > 0
            ? `ALL ${data.subMissionCount} SUB-MISSIONS CLEARED`
            : 'OBJECTIVE COMPLETE'}
        </div>

        <h2
          className="font-gta font-extrabold text-6xl sm:text-8xl uppercase tracking-wider leading-none drop-shadow-[0_10px_28px_rgba(0,0,0,0.85)]"
          style={{
            backgroundImage: 'linear-gradient(180deg, #fff5d6 0%, #ffbe55 45%, #f46ea7 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          MISSION PASSED!
        </h2>

        <div className="mt-3 font-gta font-bold text-2xl sm:text-3xl uppercase tracking-wider text-white drop-shadow">
          {data.title}
        </div>

        {/* Animated Respect Hearts */}
        <div className="mt-5 flex items-center justify-center gap-3 animate-heart-float">
          <span className="font-gta font-extrabold text-3xl uppercase text-[#ffbe55] tracking-widest">
            RESPECT +
          </span>
          <div className="flex items-center gap-1.5 px-3 py-1 bg-[#1e243d]/90 border border-[#f46ea7]/50">
            {Array.from({ length: data.hearts }).map((_, i) => (
              <Heart
                key={i}
                size={24}
                className="fill-[#f46ea7] text-[#f46ea7] drop-shadow-[0_0_10px_rgba(244,110,167,0.75)]"
              />
            ))}
          </div>
        </div>

        <p className="mt-3 text-sm font-mono-hud text-slate-300">
          {data.appreciationLine}
        </p>

        <p className="mt-6 text-[11px] font-mono-hud text-slate-400/80 uppercase tracking-widest">
          CLICK ANYWHERE TO CONTINUE
        </p>
      </div>
    </div>
  );
};

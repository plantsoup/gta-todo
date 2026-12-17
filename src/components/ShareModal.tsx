import React, { useMemo, useState } from 'react';
import { Check, Copy, Gamepad2, Heart, Share2, X } from 'lucide-react';
import { Mission } from '../types/mission';
import { encodeMissionPack } from '../utils/sharePack';

interface ShareModalProps {
  isOpen: boolean;
  missions: Mission[];
  appreciationName: string;
  onUpdateAppreciationName: (name: string) => void;
  onEnterPlayerMode: () => void;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  isOpen,
  missions,
  appreciationName,
  onUpdateAppreciationName,
  onEnterPlayerMode,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  const activeMissions = useMemo(
    () => missions.filter((m) => !m.isCompleted),
    [missions]
  );

  const activeSubMissionCount = useMemo(
    () => activeMissions.reduce((sum, m) => sum + (m.subMissions?.length ?? 0), 0),
    [activeMissions]
  );

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const encoded = encodeMissionPack(appreciationName, activeMissions);
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}#pack=${encoded}`;
  }, [appreciationName, activeMissions]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0c1020]/75 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#1e243d] border border-white/15 border-t-[4px] border-t-[#f46ea7] shadow-[0_24px_70px_rgba(6,10,24,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-mono-hud text-[#f46ea7] uppercase tracking-widest">
              SEND HOME MISSIONS
            </div>
            <h2 className="font-gta font-extrabold text-3xl uppercase text-white leading-none mt-0.5">
              SHARE MISSION PACK
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-slate-300 leading-relaxed">
            Just like <strong>Send Him GTA Missions</strong> — bundle your{' '}
            <strong className="text-white">
              {activeMissions.length} active home objectives
              {activeSubMissionCount > 0 ? ` (${activeSubMissionCount} sub-missions)` : ''}
            </strong>{' '}
            into a clickable Player Mode link so your partner or housemate can complete them on your
            home map for pink hearts!
          </p>

          <div>
            <label className="block text-[11px] font-mono-hud uppercase text-slate-300 mb-1.5">
              YOUR NAME (SHOWN ON CARDS)
            </label>
            <input
              type="text"
              value={appreciationName}
              onChange={(e) => onUpdateAppreciationName(e.target.value)}
              placeholder="e.g. Gavin"
              className="w-full px-3 py-2 bg-[#151a2e] border border-white/15 text-sm text-white focus:outline-none focus:border-[#f46ea7]"
            />
            <div className="mt-1.5 text-xs text-slate-400 flex items-center gap-1">
              Preview: <span className="text-[#f46ea7] font-bold">+♥♥</span>{' '}
              <span className="text-slate-200">
                {appreciationName || 'Home HQ'} will appreciate this
              </span>
            </div>
          </div>

          {/* Share URL Box */}
          <div>
            <label className="block text-[11px] font-mono-hud uppercase text-slate-300 mb-1.5">
              SHAREABLE PLAYER LINK
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="flex-1 px-3 py-2 bg-[#151a2e] border border-white/12 text-xs font-mono-hud text-slate-300 focus:outline-none"
              />
              <button
                onClick={handleCopy}
                className="px-3.5 py-2 bg-[#f46ea7] hover:bg-[#ff7eb6] text-[#151a2e] font-gta font-extrabold text-base uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {copied ? <Check size={15} strokeWidth={3} /> : <Copy size={15} />}
                {copied ? 'COPIED' : 'COPY'}
              </button>
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              Note: Share links never contain your Todoist API token — only the mission list.
            </p>
          </div>

          {/* Preview Player Mode Button */}
          <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
            <button
              onClick={() => {
                onEnterPlayerMode();
                onClose();
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/8 hover:bg-white/16 text-white font-gta font-extrabold text-base uppercase tracking-wider cursor-pointer"
            >
              <Gamepad2 size={16} className="text-[#38d9c0]" />
              PREVIEW PLAYER MODE
            </button>

            <div className="inline-flex items-center gap-1 text-xs font-mono-hud text-[#f46ea7]">
              <Share2 size={13} />
              <Heart size={13} className="fill-[#f46ea7]" />
              {activeMissions.reduce((s, m) => s + m.hearts, 0)} ♥ TOTAL
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

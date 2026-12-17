import React, { useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { Check, Copy, Gamepad2, Heart, Share2, X } from 'lucide-react';
import { Mission } from '../types/mission';
import { encodeMissionPack } from '../utils/sharePack';

const LS_PUBLIC_WEB_URL = 'homevi_public_web_url_v1';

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
  const isNative = Capacitor.isNativePlatform();
  const [copied, setCopied] = useState(false);
  const [publicWebUrl, setPublicWebUrl] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      const saved = localStorage.getItem(LS_PUBLIC_WEB_URL);
      if (saved) return saved;
    } catch {
      // ignore storage errors
    }
    return (
      (import.meta as unknown as { env?: Record<string, string> }).env
        ?.VITE_PUBLIC_WEB_URL || ''
    );
  });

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
    const trimmedPublic = publicWebUrl.trim().replace(/\/+$/, '');
    const base =
      isNative && trimmedPublic
        ? trimmedPublic
        : `${window.location.origin}${window.location.pathname}`;
    return `${base}#pack=${encoded}`;
  }, [appreciationName, activeMissions, isNative, publicWebUrl]);

  if (!isOpen) return null;

  const handlePublicWebUrlChange = (value: string) => {
    setPublicWebUrl(value);
    try {
      localStorage.setItem(LS_PUBLIC_WEB_URL, value);
    } catch {
      // ignore storage errors
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = shareUrl;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
      } catch {
        // Fallback unavailable
      }
    }
  };

  const handleNativeShare = async () => {
    try {
      if (isNative) {
        await Share.share({
          title: 'HOME VI · Mission Pack',
          text: `${appreciationName || 'Home HQ'} sent you ${activeMissions.length} home mission${activeMissions.length === 1 ? '' : 's'}!`,
          url: shareUrl,
          dialogTitle: 'Send Home Missions',
        });
      } else if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: 'HOME VI · Mission Pack',
          text: `${appreciationName || 'Home HQ'} sent you ${activeMissions.length} home mission${activeMissions.length === 1 ? '' : 's'}!`,
          url: shareUrl,
        });
      }
    } catch {
      // User dismissed share sheet
    }
  };

  const canNativeShare =
    isNative || (typeof navigator !== 'undefined' && typeof navigator.share === 'function');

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

          {/* Public Web App URL override when running inside Android app */}
          {isNative && (
            <div>
              <label className="block text-[11px] font-mono-hud uppercase text-slate-300 mb-1.5">
                PUBLIC WEB APP URL (FOR EXTERNAL LINKS)
              </label>
              <input
                type="url"
                value={publicWebUrl}
                onChange={(e) => handlePublicWebUrlChange(e.target.value)}
                placeholder="https://your-home-missions.example.com"
                className="w-full px-3 py-2 bg-[#151a2e] border border-white/15 text-xs font-mono-hud text-white focus:outline-none focus:border-[#38d9c0]"
              />
              <p className="mt-1 text-[11px] text-slate-400">
                Set your hosted web URL so partners can open shared links from their browser.
              </p>
            </div>
          )}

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
                className="flex-1 min-w-0 px-3 py-2 bg-[#151a2e] border border-white/12 text-xs font-mono-hud text-slate-300 focus:outline-none"
              />
              <button
                onClick={handleCopy}
                className="px-3.5 py-2 bg-[#f46ea7] hover:bg-[#ff7eb6] text-[#151a2e] font-gta font-extrabold text-base uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {copied ? <Check size={15} strokeWidth={3} /> : <Copy size={15} />}
                {copied ? 'COPIED' : 'COPY'}
              </button>
              {canNativeShare && (
                <button
                  onClick={handleNativeShare}
                  className="px-3 py-2 bg-[#38d9c0] hover:bg-[#5ae5cf] text-[#151a2e] font-gta font-extrabold text-base uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Share2 size={15} />
                  SEND
                </button>
              )}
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

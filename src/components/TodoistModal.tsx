import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  KeyRound,
  RefreshCw,
  RotateCcw,
  Unlink,
  X,
} from 'lucide-react';
import { ROOMS } from '../data/floorplan';
import { AppSettings, TodoistProject } from '../types/mission';

interface TodoistModalProps {
  isOpen: boolean;
  settings: AppSettings;
  projects: TodoistProject[];
  isConnected: boolean;
  isSyncing: boolean;
  syncError: string | null;
  syncedCount: number;
  onClose: () => void;
  onConnectAndSync: (
    token: string,
    projectId: string,
    autoTag: boolean,
    appreciationName: string,
    customRoomNames: Record<string, string>
  ) => Promise<void>;
  onSavePreferencesOnly: (
    appreciationName: string,
    autoTag: boolean,
    selectedProjectId: string,
    customRoomNames: Record<string, string>
  ) => void;
  onDisconnect: () => void;
  onResetDemo: () => void;
}

export const TodoistModal: React.FC<TodoistModalProps> = ({
  isOpen,
  settings,
  projects,
  isConnected,
  isSyncing,
  syncError,
  syncedCount,
  onClose,
  onConnectAndSync,
  onSavePreferencesOnly,
  onDisconnect,
  onResetDemo,
}) => {
  const [token, setToken] = useState(settings.todoistToken);
  const [projectId, setProjectId] = useState(settings.selectedProjectId);
  const [autoTag, setAutoTag] = useState(settings.autoTagRoomLabel);
  const [appreciationName, setAppreciationName] = useState(settings.appreciationName);
  const [customNames, setCustomNames] = useState<Record<string, string>>(
    settings.customRoomNames || {}
  );
  const [showRoomEditor, setShowRoomEditor] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setToken(settings.todoistToken);
    setProjectId(settings.selectedProjectId);
    setAutoTag(settings.autoTagRoomLabel);
    setAppreciationName(settings.appreciationName);
    setCustomNames(settings.customRoomNames || {});
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (token.trim()) {
      await onConnectAndSync(
        token.trim(),
        projectId,
        autoTag,
        appreciationName.trim() || 'Home HQ',
        customNames
      );
    } else {
      onSavePreferencesOnly(
        appreciationName.trim() || 'Home HQ',
        autoTag,
        projectId,
        customNames
      );
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0c1020]/75 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-[#1e243d] border border-white/15 border-t-[4px] border-t-[#38d9c0] shadow-[0_24px_70px_rgba(6,10,24,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-mono-hud text-[#38d9c0] uppercase tracking-widest">
              TODOIST API V1 + HOME HQ SETTINGS
            </div>
            <h2 className="font-gta font-extrabold text-3xl uppercase text-white leading-none mt-0.5">
              CONNECT TODOIST &amp; FLOORPLAN
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleConnectSubmit} className="p-5 space-y-5">
          {/* Connection Status Banner */}
          {isConnected ? (
            <div className="p-3.5 bg-emerald-500/12 border border-emerald-400/35 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 size={20} className="text-emerald-400 shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-emerald-200">
                    Connected to Todoist Live
                  </div>
                  <div className="text-xs font-mono-hud text-emerald-300/80">
                    {syncedCount} active tasks synced · {projects.length} projects found
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setToken('');
                  onDisconnect();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white/8 hover:bg-rose-500/25 text-xs font-mono-hud text-slate-200 hover:text-rose-200 cursor-pointer"
              >
                <Unlink size={13} />
                DISCONNECT
              </button>
            </div>
          ) : (
            <div className="p-3.5 bg-[#151a2e] border border-white/10 text-xs text-slate-300 leading-relaxed">
              <div className="font-semibold text-white mb-1 flex items-center gap-1.5">
                <KeyRound size={14} className="text-[#f46ea7]" />
                How to connect your real Todoist account in 10 seconds:
              </div>
              Open{' '}
              <a
                href="https://app.todoist.com/app/settings/integrations/developer"
                target="_blank"
                rel="noreferrer"
                className="text-[#38d9c0] underline inline-flex items-center gap-0.5 hover:text-teal-200"
              >
                Todoist Developer Settings
                <ExternalLink size={11} />
              </a>
              , copy your <strong>API token</strong>, and paste it below. Your token is stored
              locally in your browser only and calls <code>api.todoist.com/api/v1</code> directly.
            </div>
          )}

          {syncError && (
            <div className="p-3 bg-rose-500/15 border border-rose-400/40 text-xs text-rose-200">
              {syncError}
            </div>
          )}

          {/* API Token Field */}
          <div>
            <label className="block text-[11px] font-mono-hud uppercase text-slate-300 mb-1.5">
              TODOIST PERSONAL API TOKEN
            </label>
            <input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste your 40-character Todoist API token..."
              className="w-full px-3 py-2.5 bg-[#151a2e] border border-white/15 text-sm font-mono-hud text-white placeholder-slate-500 focus:outline-none focus:border-[#38d9c0]"
            />
          </div>

          {/* Project Filter (shown once projects loaded) */}
          {projects.length > 0 && (
            <div>
              <label className="block text-[11px] font-mono-hud uppercase text-slate-300 mb-1.5">
                FILTER BY TODOIST PROJECT
              </label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#151a2e] border border-white/15 text-sm text-white focus:outline-none focus:border-[#38d9c0]"
              >
                <option value="">All Projects (Sync Everything)</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    #{p.name}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-400">
                Tip: Tasks with Todoist labels or sections like <code>@kitchen</code>,{' '}
                <code>@garage-office</code>, <code>@utility-room</code>, or{' '}
                <code>@small-bathroom</code> auto-pin straight to that room!
              </p>
            </div>
          )}

          {/* Auto-Tag Checkbox */}
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={autoTag}
              onChange={(e) => setAutoTag(e.target.checked)}
              className="mt-0.5 accent-[#f46ea7]"
            />
            <span className="text-xs text-slate-300 leading-relaxed">
              <strong className="text-white">Auto-tag rooms in Todoist:</strong> Automatically add
              the room label (e.g. <code>@garage-office</code>, <code>@utility-room</code>) when
              dropping new missions on the map so they stay mapped across devices.
            </span>
          </label>

          {/* Appreciation Name */}
          <div className="pt-3 border-t border-white/10">
            <label className="block text-[11px] font-mono-hud uppercase text-slate-300 mb-1.5">
              APPRECIATION NAME (&ldquo;[NAME] WILL APPRECIATE THIS&rdquo;)
            </label>
            <input
              type="text"
              value={appreciationName}
              onChange={(e) => setAppreciationName(e.target.value)}
              placeholder="e.g. Gavin, Sarah, Future You, Home HQ"
              className="w-full px-3 py-2 bg-[#151a2e] border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#f46ea7]"
            />
          </div>

          {/* Collapsible Room Name Customizer */}
          <div className="border border-white/10 bg-[#161c31]">
            <button
              type="button"
              onClick={() => setShowRoomEditor((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-mono-hud uppercase text-slate-200 hover:bg-white/5 cursor-pointer"
            >
              <span>CUSTOMIZE FLOORPLAN ROOM NAMES</span>
              {showRoomEditor ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>

            {showRoomEditor && (
              <div className="p-3.5 pt-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5 border-t border-white/10 max-h-56 overflow-y-auto">
                {ROOMS.map((room) => (
                  <div key={room.id}>
                    <label className="block text-[10px] font-mono-hud text-slate-400 uppercase mb-0.5">
                      {room.defaultName}
                    </label>
                    <input
                      type="text"
                      value={customNames[room.id] ?? ''}
                      onChange={(e) =>
                        setCustomNames((prev) => ({
                          ...prev,
                          [room.id]: e.target.value,
                        }))
                      }
                      placeholder={room.defaultName}
                      className="w-full px-2.5 py-1.5 bg-[#111627] border border-white/12 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#f46ea7]"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer Buttons */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
            {!isConnected ? (
              <button
                type="button"
                onClick={() => {
                  onResetDemo();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-white/6 hover:bg-white/12 text-xs font-mono-hud text-slate-300 cursor-pointer"
              >
                <RotateCcw size={13} />
                RESET DEMO MISSIONS
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 bg-white/8 hover:bg-white/14 text-slate-200 font-gta font-bold text-base uppercase tracking-wider cursor-pointer"
              >
                CLOSE
              </button>
              <button
                type="submit"
                disabled={isSyncing}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#38d9c0] hover:bg-[#5ce5cf] disabled:opacity-50 text-[#13182a] font-gta font-extrabold text-lg uppercase tracking-wider cursor-pointer"
              >
                {isSyncing && <RefreshCw size={15} className="animate-spin" />}
                {token.trim() ? (isConnected ? 'SAVE & RE-SYNC' : 'CONNECT & SYNC') : 'SAVE SETTINGS'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

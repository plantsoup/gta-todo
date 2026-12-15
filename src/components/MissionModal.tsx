import React, { useEffect, useState } from 'react';
import { Heart, Sparkles, X } from 'lucide-react';
import { getRoomName, MISSION_PRESETS, ROOMS } from '../data/floorplan';
import { Mission, MissionIconKey, TodoistProject } from '../types/mission';
import { MISSION_ICON_OPTIONS, MissionIcon } from './MissionIcon';

export interface MissionFormValues {
  title: string;
  description: string;
  roomId: string;
  hearts: 1 | 2 | 3;
  priority: 1 | 2 | 3 | 4;
  dueString: string;
  icon: MissionIconKey;
  projectId?: string;
  appreciationNote: string;
}

interface MissionModalProps {
  isOpen: boolean;
  editingMission: Mission | null;
  initialRoomId?: string;
  projects: TodoistProject[];
  defaultProjectId: string;
  isTodoistConnected: boolean;
  customRoomNames?: Record<string, string>;
  appreciationName: string;
  isSaving?: boolean;
  onClose: () => void;
  onSubmit: (values: MissionFormValues) => void;
}

export const MissionModal: React.FC<MissionModalProps> = ({
  isOpen,
  editingMission,
  initialRoomId,
  projects,
  defaultProjectId,
  isTodoistConnected,
  customRoomNames,
  appreciationName,
  isSaving = false,
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [roomId, setRoomId] = useState('kitchen-diner');
  const [hearts, setHearts] = useState<1 | 2 | 3>(2);
  const [priority, setPriority] = useState<1 | 2 | 3 | 4>(3);
  const [dueString, setDueString] = useState('');
  const [icon, setIcon] = useState<MissionIconKey>('sparkles');
  const [projectId, setProjectId] = useState('');
  const [appreciationNote, setAppreciationNote] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingMission) {
      setTitle(editingMission.title);
      setDescription(editingMission.description);
      setRoomId(editingMission.roomId || 'kitchen-diner');
      setHearts(editingMission.hearts);
      setPriority(editingMission.priority);
      setDueString(editingMission.dueString || '');
      setIcon(editingMission.icon);
      setProjectId(editingMission.projectId || defaultProjectId || '');
      setAppreciationNote(editingMission.appreciationNote || '');
    } else {
      const targetRoom = initialRoomId || 'kitchen-diner';
      const roomObj = ROOMS.find((r) => r.id === targetRoom);
      setTitle('');
      setDescription('');
      setRoomId(targetRoom);
      setHearts(2);
      setPriority(3);
      setDueString('Today');
      setIcon(roomObj?.defaultIcon || 'sparkles');
      setProjectId(defaultProjectId || '');
      setAppreciationNote('');
    }
  }, [isOpen, editingMission, initialRoomId, defaultProjectId]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSubmit({
      title: title.trim(),
      description: description.trim(),
      roomId,
      hearts,
      priority,
      dueString: dueString.trim(),
      icon,
      projectId: projectId || undefined,
      appreciationNote: appreciationNote.trim(),
    });
  };

  const groundRooms = ROOMS.filter((r) => r.floor === 'ground');
  const detachedRooms = ROOMS.filter((r) => r.floor === 'detached' || r.floor === 'exterior');
  const firstRooms = ROOMS.filter((r) => r.floor === 'first');

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0c1020]/75 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#1e243d] border border-white/15 border-t-[4px] border-t-[#f46ea7] shadow-[0_24px_70px_rgba(6,10,24,0.8)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-mono-hud text-[#f46ea7] uppercase tracking-widest">
              {isTodoistConnected ? 'SYNCED TO TODOIST LIVE' : 'LOCAL MISSION BRIEF'}
            </div>
            <h2 className="font-gta font-extrabold text-3xl uppercase text-white leading-none mt-0.5">
              {editingMission ? 'EDIT MISSION' : 'DROP NEW MISSION'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Quick Presets (for new missions only) */}
        {!editingMission && (
          <div className="px-5 pt-4">
            <div className="text-[11px] font-mono-hud text-slate-400 uppercase mb-2 flex items-center gap-1.5">
              <Sparkles size={12} className="text-[#ffbe55]" />
              QUICK HOME TEMPLATES
            </div>
            <div className="flex flex-wrap gap-1.5">
              {MISSION_PRESETS.map((preset) => (
                <button
                  key={preset.title}
                  type="button"
                  onClick={() => {
                    setTitle(preset.title);
                    setDescription(preset.description);
                    setRoomId(preset.roomId);
                    setHearts(preset.hearts);
                    setPriority(preset.priority);
                    setIcon(preset.icon);
                  }}
                  className="text-xs px-2.5 py-1 bg-white/6 hover:bg-[#f46ea7]/20 hover:text-pink-200 border border-white/10 text-slate-200 transition cursor-pointer"
                >
                  {preset.title}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-[11px] font-mono-hud uppercase text-slate-300 mb-1.5">
              MISSION OBJECTIVE *
            </label>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Unload dishwasher, Clean Garage Office desk..."
              className="w-full px-3 py-2.5 bg-[#151a2e] border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#f46ea7]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-mono-hud uppercase text-slate-300 mb-1.5">
              BRIEFING NOTES / DESCRIPTION
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add extra mission intel or checklist notes..."
              className="w-full px-3 py-2 bg-[#151a2e] border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#f46ea7]"
            />
          </div>

          {/* Room & Due Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-mono-hud uppercase text-slate-300 mb-1.5">
                TARGET ROOM / ZONE
              </label>
              <select
                value={roomId}
                onChange={(e) => {
                  const nextRoomId = e.target.value;
                  setRoomId(nextRoomId);
                  if (!editingMission) {
                    const r = ROOMS.find((item) => item.id === nextRoomId);
                    if (r) setIcon(r.defaultIcon);
                  }
                }}
                className="w-full px-3 py-2.5 bg-[#151a2e] border border-white/15 text-sm text-white focus:outline-none focus:border-[#f46ea7]"
              >
                <optgroup label="Ground Floor">
                  {groundRooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {getRoomName(r.id, customRoomNames)}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Detached Garage Office & Garden">
                  {detachedRooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {getRoomName(r.id, customRoomNames)}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="1st Floor">
                  {firstRooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {getRoomName(r.id, customRoomNames)}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-mono-hud uppercase text-slate-300 mb-1.5">
                DUE (NATURAL DATE)
              </label>
              <input
                type="text"
                value={dueString}
                onChange={(e) => setDueString(e.target.value)}
                placeholder="Today, Tomorrow, Sat 10am..."
                className="w-full px-3 py-2.5 bg-[#151a2e] border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#f46ea7]"
              />
            </div>
          </div>

          {/* Hearts Reward & Todoist Priority */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-mono-hud uppercase text-slate-300 mb-1.5">
                HEART REWARD
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {([1, 2, 3] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setHearts(h)}
                    className={`py-2 flex items-center justify-center gap-0.5 border transition cursor-pointer ${
                      hearts === h
                        ? 'bg-[#f46ea7]/20 border-[#f46ea7] text-[#f46ea7]'
                        : 'bg-[#151a2e] border-white/12 text-slate-400 hover:text-white'
                    }`}
                  >
                    {Array.from({ length: h }).map((_, idx) => (
                      <Heart
                        key={idx}
                        size={14}
                        className={hearts === h ? 'fill-[#f46ea7]' : 'fill-slate-500'}
                      />
                    ))}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-mono-hud uppercase text-slate-300 mb-1.5">
                TODOIST PRIORITY
              </label>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    { val: 4, label: 'P1', color: '#ffbe55' },
                    { val: 3, label: 'P2', color: '#f46ea7' },
                    { val: 2, label: 'P3', color: '#38d9c0' },
                    { val: 1, label: 'P4', color: '#94a3b8' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.val}
                    type="button"
                    onClick={() => setPriority(p.val)}
                    className={`py-2 text-xs font-mono-hud font-bold border transition cursor-pointer ${
                      priority === p.val
                        ? 'bg-white/12 text-white'
                        : 'bg-[#151a2e] border-white/12 text-slate-400 hover:text-white'
                    }`}
                    style={
                      priority === p.val
                        ? { borderColor: p.color, color: p.color }
                        : undefined
                    }
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Todoist Project Selector (if connected and creating) */}
          {isTodoistConnected && !editingMission && projects.length > 0 && (
            <div>
              <label className="block text-[11px] font-mono-hud uppercase text-slate-300 mb-1.5">
                TODOIST PROJECT
              </label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full px-3 py-2 bg-[#151a2e] border border-white/15 text-sm text-white focus:outline-none focus:border-[#f46ea7]"
              >
                <option value="">Default (Inbox)</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    #{p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Icon Picker */}
          <div>
            <label className="block text-[11px] font-mono-hud uppercase text-slate-300 mb-1.5">
              PIN ICON
            </label>
            <div className="grid grid-cols-7 gap-1.5">
              {MISSION_ICON_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  title={opt.label}
                  onClick={() => setIcon(opt.key)}
                  className={`p-2 flex items-center justify-center border transition cursor-pointer ${
                    icon === opt.key
                      ? 'bg-[#f46ea7] border-[#f46ea7] text-[#151a2e]'
                      : 'bg-[#151a2e] border-white/12 text-slate-300 hover:text-white hover:border-white/30'
                  }`}
                >
                  <MissionIcon icon={opt.key} size={16} />
                </button>
              ))}
            </div>
          </div>

          {/* Optional custom appreciation flavor line */}
          <div>
            <label className="block text-[11px] font-mono-hud uppercase text-slate-300 mb-1.5">
              CUSTOM FLAVOR LINE (OPTIONAL)
            </label>
            <input
              type="text"
              value={appreciationNote}
              onChange={(e) => setAppreciationNote(e.target.value)}
              placeholder={`${appreciationName || 'Home HQ'} will appreciate this`}
              className="w-full px-3 py-2 bg-[#151a2e] border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#f46ea7]"
            />
          </div>

          {/* Submit */}
          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 bg-white/8 hover:bg-white/14 text-slate-200 font-gta font-bold text-base uppercase tracking-wider cursor-pointer"
            >
              CANCEL
            </button>
            <button
              type="submit"
              disabled={isSaving || !title.trim()}
              className="px-6 py-2.5 bg-[#f46ea7] hover:bg-[#ff7eb6] disabled:opacity-50 text-[#151a2e] font-gta font-extrabold text-lg uppercase tracking-wider cursor-pointer shadow-[0_6px_20px_rgba(244,110,167,0.35)]"
            >
              {isSaving
                ? 'SYNCING...'
                : editingMission
                ? 'SAVE MISSION'
                : 'DROP ON MAP'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

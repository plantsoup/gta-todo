import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Globe,
  Heart,
  Home,
  ListChecks,
  PinOff,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { getRoomName, MISSION_PRESETS, ROOMS } from '../data/floorplan';
import { OsmSearchResult, searchOsmPlaces } from '../services/osm';
import {
  HomeBaseCoords,
  LocationKind,
  Mission,
  MissionIconKey,
  SubMission,
  TodoistProject,
  WorldLocation,
  getMissionLocationKind,
} from '../types/mission';
import { MISSION_ICON_OPTIONS, MissionIcon } from './MissionIcon';

export interface MissionFormValues {
  title: string;
  description: string;
  locationKind: LocationKind;
  roomId: string | null;
  worldLocation: WorldLocation | null;
  hearts: 1 | 2 | 3;
  priority: 1 | 2 | 3 | 4;
  dueString: string;
  icon: MissionIconKey;
  projectId?: string;
  appreciationNote: string;
  subMissions: SubMission[];
}

interface MissionModalProps {
  isOpen: boolean;
  editingMission: Mission | null;
  initialLocationKind?: LocationKind;
  initialRoomId?: string;
  initialWorldLocation?: WorldLocation | null;
  homeCoords: HomeBaseCoords;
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
  initialLocationKind,
  initialRoomId,
  initialWorldLocation,
  homeCoords,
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
  const [locationKind, setLocationKind] = useState<LocationKind>('home');
  const [roomId, setRoomId] = useState('kitchen-diner');
  const [worldLocation, setWorldLocation] = useState<WorldLocation | null>(null);
  const [placeLabelInput, setPlaceLabelInput] = useState('');
  const [osmQuery, setOsmQuery] = useState('');
  const [osmResults, setOsmResults] = useState<OsmSearchResult[]>([]);
  const [isSearchingOsm, setIsSearchingOsm] = useState(false);

  const [hearts, setHearts] = useState<1 | 2 | 3>(2);
  const [priority, setPriority] = useState<1 | 2 | 3 | 4>(3);
  const [dueString, setDueString] = useState('');
  const [icon, setIcon] = useState<MissionIconKey>('sparkles');
  const [projectId, setProjectId] = useState('');
  const [appreciationNote, setAppreciationNote] = useState('');
  const [subMissions, setSubMissions] = useState<SubMission[]>([]);
  const [newSubTitle, setNewSubTitle] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setOsmResults([]);
    setOsmQuery('');
    setNewSubTitle('');

    if (editingMission) {
      const kind = getMissionLocationKind(editingMission);
      setTitle(editingMission.title);
      setDescription(editingMission.description);
      setLocationKind(kind);
      setRoomId(editingMission.roomId || 'kitchen-diner');
      setWorldLocation(editingMission.worldLocation || null);
      setPlaceLabelInput(editingMission.worldLocation?.placeName || '');
      setHearts(editingMission.hearts);
      setPriority(editingMission.priority);
      setDueString(editingMission.dueString || '');
      setIcon(editingMission.icon);
      setProjectId(editingMission.projectId || defaultProjectId || '');
      setAppreciationNote(editingMission.appreciationNote || '');
      setSubMissions((editingMission.subMissions || []).map((s) => ({ ...s })));
    } else {
      const kind =
        initialLocationKind ||
        (initialWorldLocation ? 'world' : initialRoomId ? 'home' : 'home');
      const targetRoom = initialRoomId || 'kitchen-diner';
      const roomObj = ROOMS.find((r) => r.id === targetRoom);
      setTitle('');
      setDescription('');
      setLocationKind(kind);
      setRoomId(targetRoom);
      setWorldLocation(initialWorldLocation || null);
      setPlaceLabelInput(initialWorldLocation?.placeName || '');
      setHearts(2);
      setPriority(3);
      setDueString('Today');
      setIcon(
        kind === 'world'
          ? 'shopping'
          : kind === 'unpinned'
          ? 'sparkles'
          : roomObj?.defaultIcon || 'sparkles'
      );
      setProjectId(defaultProjectId || '');
      setAppreciationNote('');
      setSubMissions([]);
    }
  }, [
    isOpen,
    editingMission,
    initialLocationKind,
    initialRoomId,
    initialWorldLocation,
    defaultProjectId,
  ]);

  if (!isOpen) return null;

  const handleOsmSearch = async () => {
    if (!osmQuery.trim()) return;
    setIsSearchingOsm(true);
    try {
      const results = await searchOsmPlaces(osmQuery, homeCoords);
      setOsmResults(results);
    } catch {
      setOsmResults([]);
    } finally {
      setIsSearchingOsm(false);
    }
  };

  const handleAddDraftSubMission = () => {
    const trimmed = newSubTitle.trim();
    if (!trimmed) return;
    setSubMissions((prev) => [
      ...prev,
      {
        id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: trimmed,
        isCompleted: false,
      },
    ]);
    setNewSubTitle('');
  };

  const handleMoveSubMission = (index: number, direction: -1 | 1) => {
    setSubMissions((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    let finalWorldLoc: WorldLocation | null = null;
    if (locationKind === 'world') {
      const base = worldLocation || { lat: homeCoords.lat, lng: homeCoords.lng };
      finalWorldLoc = {
        lat: base.lat,
        lng: base.lng,
        placeName: placeLabelInput.trim() || base.placeName || 'Outside Location',
      };
    }

    const cleanedSubs = subMissions
      .map((s) => ({ ...s, title: s.title.trim() }))
      .filter((s) => s.title.length > 0);
    if (newSubTitle.trim()) {
      cleanedSubs.push({
        id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: newSubTitle.trim(),
        isCompleted: false,
      });
    }

    onSubmit({
      title: title.trim(),
      description: description.trim(),
      locationKind,
      roomId: locationKind === 'home' ? roomId : null,
      worldLocation: finalWorldLoc,
      hearts,
      priority,
      dueString: dueString.trim(),
      icon,
      projectId: projectId || undefined,
      appreciationNote: appreciationNote.trim(),
      subMissions: cleanedSubs,
    });
  };

  const groundRooms = ROOMS.filter((r) => r.floor === 'ground');
  const detachedRooms = ROOMS.filter((r) => r.floor === 'detached' || r.floor === 'exterior');
  const firstRooms = ROOMS.filter((r) => r.floor === 'first');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c1020]/75 backdrop-blur-xs p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[92dvh] overflow-y-auto bg-[#1e243d] border border-white/15 border-t-[4px] border-t-[#f46ea7] shadow-[0_24px_70px_rgba(6,10,24,0.8)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-mono-hud text-[#f46ea7] uppercase tracking-widest">
              {isTodoistConnected ? 'SYNCED TO TODOIST LIVE' : 'LOCAL MISSION BRIEF'}
            </div>
            <h2 className="font-gta font-extrabold text-3xl uppercase text-white leading-none mt-0.5">
              {editingMission ? 'EDIT MISSION' : 'NEW MISSION'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Quick Presets (for new home missions) */}
        {!editingMission && locationKind === 'home' && (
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
                    setLocationKind('home');
                    setRoomId(preset.roomId);
                    setHearts(preset.hearts);
                    setPriority(preset.priority);
                    setIcon(preset.icon);
                    setSubMissions(
                      (preset.subMissions || []).map((st, idx) => ({
                        id: `sub-preset-${Date.now()}-${idx}`,
                        title: st,
                        isCompleted: false,
                      }))
                    );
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
          {/* 3-Way Location Kind Selector */}
          <div>
            <label className="block text-[11px] font-mono-hud uppercase text-slate-300 mb-1.5">
              MAP PIN / LOCATION
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setLocationKind('home')}
                className={`py-2 px-2 flex items-center justify-center gap-1.5 border font-gta font-extrabold text-[15px] uppercase tracking-wider transition cursor-pointer ${
                  locationKind === 'home'
                    ? 'bg-[#f46ea7] border-[#f46ea7] text-[#151a2e]'
                    : 'bg-[#151a2e] border-white/12 text-slate-300 hover:text-white'
                }`}
              >
                <Home size={14} />
                HOUSE
              </button>
              <button
                type="button"
                onClick={() => {
                  setLocationKind('world');
                  if (!worldLocation) {
                    setWorldLocation({
                      lat: homeCoords.lat,
                      lng: homeCoords.lng,
                      placeName: homeCoords.label,
                    });
                  }
                }}
                className={`py-2 px-2 flex items-center justify-center gap-1.5 border font-gta font-extrabold text-[15px] uppercase tracking-wider transition cursor-pointer ${
                  locationKind === 'world'
                    ? 'bg-[#38d9c0] border-[#38d9c0] text-[#151a2e]'
                    : 'bg-[#151a2e] border-white/12 text-slate-300 hover:text-white'
                }`}
              >
                <Globe size={14} />
                OUTSIDE
              </button>
              <button
                type="button"
                onClick={() => setLocationKind('unpinned')}
                className={`py-2 px-2 flex items-center justify-center gap-1.5 border font-gta font-extrabold text-[15px] uppercase tracking-wider transition cursor-pointer ${
                  locationKind === 'unpinned'
                    ? 'bg-[#ffbe55] border-[#ffbe55] text-[#151a2e]'
                    : 'bg-[#151a2e] border-white/12 text-slate-300 hover:text-white'
                }`}
              >
                <PinOff size={14} />
                UNPINNED
              </button>
            </div>
          </div>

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
              placeholder={
                locationKind === 'world'
                  ? 'e.g. Pick up dry cleaning, Grab coffee, Post parcel...'
                  : locationKind === 'unpinned'
                  ? 'e.g. Call dentist, Renew car insurance...'
                  : 'e.g. Unload dishwasher, Clean Garage Office desk...'
              }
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

          {/* Sub-Missions Editor (all required to close main mission) */}
          <div className="p-3 bg-[#151a2e] border border-white/12 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-[11px] font-mono-hud uppercase text-[#ffbe55]">
                <ListChecks size={13} />
                SUB-MISSIONS ({subMissions.length})
              </label>
              <span className="text-[10px] font-mono-hud text-slate-400">
                REQUIRED TO CLOSE MAIN MISSION
              </span>
            </div>

            {subMissions.length > 0 && (
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
                {subMissions.map((sub, idx) => (
                  <div
                    key={sub.id}
                    className="flex items-center gap-1.5 bg-[#1b223a] border border-white/10 px-2 py-1.5"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setSubMissions((prev) =>
                          prev.map((item) =>
                            item.id === sub.id
                              ? {
                                  ...item,
                                  isCompleted: !item.isCompleted,
                                  completedAt: !item.isCompleted
                                    ? new Date().toISOString()
                                    : undefined,
                                }
                              : item
                          )
                        )
                      }
                      title={sub.isCompleted ? 'Mark incomplete' : 'Mark complete'}
                      className={`w-4 h-4 shrink-0 flex items-center justify-center border transition cursor-pointer ${
                        sub.isCompleted
                          ? 'bg-[#38d9c0] border-[#38d9c0] text-[#14192c]'
                          : 'bg-[#12172a] border-white/30 hover:border-[#f46ea7]'
                      }`}
                    >
                      {sub.isCompleted && <Check size={11} strokeWidth={3.2} />}
                    </button>

                    <input
                      type="text"
                      value={sub.title}
                      onChange={(e) =>
                        setSubMissions((prev) =>
                          prev.map((item) =>
                            item.id === sub.id ? { ...item, title: e.target.value } : item
                          )
                        )
                      }
                      className={`flex-1 min-w-0 bg-transparent text-xs focus:outline-none ${
                        sub.isCompleted ? 'line-through text-slate-400' : 'text-white'
                      }`}
                    />

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveSubMission(idx, -1)}
                        title="Move up"
                        className="p-1 text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowUp size={12} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === subMissions.length - 1}
                        onClick={() => handleMoveSubMission(idx, 1)}
                        title="Move down"
                        className="p-1 text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowDown size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSubMissions((prev) => prev.filter((item) => item.id !== sub.id))
                        }
                        title="Delete sub-mission"
                        className="p-1 text-slate-400 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={newSubTitle}
                onChange={(e) => setNewSubTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddDraftSubMission();
                  }
                }}
                placeholder="Add a sub-mission step and press Enter..."
                className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#1c233b] border border-white/12 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#ffbe55]"
              />
              <button
                type="button"
                onClick={handleAddDraftSubMission}
                disabled={!newSubTitle.trim()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#ffbe55] hover:bg-[#ffd07d] disabled:opacity-40 text-[#151a2e] font-gta font-extrabold text-[14px] uppercase tracking-wider cursor-pointer shrink-0"
              >
                <Plus size={13} strokeWidth={3} />
                ADD
              </button>
            </div>
            {isTodoistConnected && (
              <p className="text-[10.5px] text-slate-400">
                Synced as native Todoist subtasks under this task.
              </p>
            )}
          </div>

          {/* Conditional Location Details */}
          {locationKind === 'home' && (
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
          )}

          {locationKind === 'world' && (
            <div className="p-3 bg-[#151a2e] border border-[#38d9c0]/35 space-y-2.5">
              <div className="text-[11px] font-mono-hud text-[#38d9c0] uppercase">
                OPENSTREETMAP LOCATION
              </div>

              {/* Search OSM right inside modal */}
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={osmQuery}
                  onChange={(e) => setOsmQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleOsmSearch();
                    }
                  }}
                  placeholder="Search shop, cafe, street, postcode..."
                  className="flex-1 px-2.5 py-2 bg-[#1c233b] border border-white/12 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#38d9c0]"
                />
                <button
                  type="button"
                  onClick={handleOsmSearch}
                  disabled={isSearchingOsm}
                  className="px-3 py-2 bg-[#38d9c0] hover:bg-[#5ce5cf] text-[#151a2e] font-gta font-extrabold text-sm uppercase inline-flex items-center gap-1 cursor-pointer"
                >
                  <Search size={13} />
                  {isSearchingOsm ? '...' : 'FIND'}
                </button>
              </div>

              {osmResults.length > 0 && (
                <div className="max-h-36 overflow-y-auto border border-white/10 divide-y divide-white/8 bg-[#121729]">
                  {osmResults.map((res) => (
                    <button
                      key={res.placeId}
                      type="button"
                      onClick={() => {
                        setWorldLocation({
                          lat: res.lat,
                          lng: res.lng,
                          placeName: res.name,
                        });
                        setPlaceLabelInput(res.name);
                        setOsmResults([]);
                      }}
                      className="w-full text-left px-2.5 py-2 hover:bg-white/8 cursor-pointer"
                    >
                      <div className="text-xs font-medium text-white truncate">{res.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">{res.displayName}</div>
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-mono-hud uppercase text-slate-400 mb-1">
                    PLACE LABEL
                  </label>
                  <input
                    type="text"
                    value={placeLabelInput}
                    onChange={(e) => setPlaceLabelInput(e.target.value)}
                    placeholder="e.g. Tesco Express, Post Office"
                    className="w-full px-2.5 py-2 bg-[#1c233b] border border-white/12 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#38d9c0]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono-hud uppercase text-slate-400 mb-1">
                    DUE (NATURAL DATE)
                  </label>
                  <input
                    type="text"
                    value={dueString}
                    onChange={(e) => setDueString(e.target.value)}
                    placeholder="Today, Tomorrow..."
                    className="w-full px-2.5 py-2 bg-[#1c233b] border border-white/12 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#f46ea7]"
                  />
                </div>
              </div>

              {worldLocation && (
                <div className="text-[10px] font-mono-hud text-slate-400">
                  PIN COORDS: {worldLocation.lat.toFixed(5)}, {worldLocation.lng.toFixed(5)}
                </div>
              )}
            </div>
          )}

          {locationKind === 'unpinned' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div className="p-2.5 bg-[#ffbe55]/10 border border-[#ffbe55]/30 text-xs text-amber-200/90 leading-snug">
                No map pin. Shows in <strong>BRIEF</strong> &amp; the <strong>UNPINNED</strong> tray
                until you complete it or pin it later.
              </div>
              <div>
                <label className="block text-[11px] font-mono-hud uppercase text-slate-300 mb-1.5">
                  DUE (NATURAL DATE)
                </label>
                <input
                  type="text"
                  value={dueString}
                  onChange={(e) => setDueString(e.target.value)}
                  placeholder="Today, Tomorrow, This week..."
                  className="w-full px-3 py-2.5 bg-[#151a2e] border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#f46ea7]"
                />
              </div>
            </div>
          )}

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
                : locationKind === 'unpinned'
                ? 'ADD UNPINNED'
                : locationKind === 'world'
                ? 'PIN ON WORLD MAP'
                : 'DROP ON MAP'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

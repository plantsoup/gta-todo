import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { BriefView } from './components/BriefView';
import { HomeMapCanvas } from './components/HomeMapCanvas';
import { HudHeader, MobileBottomNav } from './components/HudHeader';
import { MissionFormValues, MissionModal } from './components/MissionModal';
import {
  MissionPassedOverlay,
  PassedBannerData,
} from './components/MissionPassedOverlay';
import { ProgressView } from './components/ProgressView';
import { ShareModal } from './components/ShareModal';
import { TodoistModal } from './components/TodoistModal';
import { WorldMapCanvas } from './components/WorldMapCanvas';
import { DEFAULT_HOME_COORDS, INITIAL_DEMO_MISSIONS } from './data/demoMissions';
import { getRoomName, ROOM_BY_ID } from './data/floorplan';
import {
  closeTodoistTask,
  createTodoistTask,
  deleteTodoistTask,
  fetchTodoistProjects,
  fetchTodoistSections,
  fetchTodoistTasks,
  reopenTodoistTask,
  updateTodoistTask,
} from './services/todoist';
import {
  ActiveTab,
  AppSettings,
  CameraFocus,
  CompletedLogEntry,
  getSubMissionStats,
  HomeBaseCoords,
  LocalPinOverride,
  LocationKind,
  MapMode,
  Mission,
  SubMission,
  TodoistProject,
  TodoistSection,
  WorldLocation,
} from './types/mission';
import { getNextPinSlot, mapTodoistTasksToMissions } from './utils/roomMatcher';
import { decodeMissionPack } from './utils/sharePack';
import {
  playMissionPassed,
  playPinDrop,
  playSubMissionAllCleared,
  playSubMissionCheck,
  playUiTick,
} from './utils/sound';

const LS_SETTINGS = 'homevi_settings_v1';
const LS_DEMO_MISSIONS = 'homevi_demo_missions_v1';
const LS_PIN_OVERRIDES = 'homevi_pin_overrides_v1';
const LS_COMPLETED_LOG = 'homevi_completed_log_v1';

const DEFAULT_SETTINGS: AppSettings = {
  todoistToken: '',
  selectedProjectId: '',
  autoTagRoomLabel: true,
  appreciationName: 'Home HQ',
  soundEnabled: true,
  playerMode: false,
  customRoomNames: {},
  homeCoords: DEFAULT_HOME_COORDS,
  worldMapStyle: 'vice',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function stripLocationLabels(labels: string[]): string[] {
  return labels.filter((l) => {
    const lower = l.toLowerCase();
    return !ROOM_BY_ID[lower] && lower !== 'outside';
  });
}

export default function App() {
  // Check if opened via a shared Mission Pack URL (#pack=...)
  const initialSharedPack = useMemo(() => {
    if (typeof window === 'undefined') return null;
    const hash = window.location.hash;
    if (hash.startsWith('#pack=')) {
      return decodeMissionPack(hash.slice('#pack='.length));
    }
    return null;
  }, []);

  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = readJson<Partial<AppSettings>>(LS_SETTINGS, {});
    const envToken =
      (import.meta as unknown as { env?: Record<string, string> }).env
        ?.VITE_TODOIST_API_TOKEN || '';
    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      homeCoords: saved.homeCoords || DEFAULT_HOME_COORDS,
      worldMapStyle: saved.worldMapStyle || 'vice',
      todoistToken: saved.todoistToken ?? envToken,
      appreciationName:
        initialSharedPack?.senderName || saved.appreciationName || DEFAULT_SETTINGS.appreciationName,
      playerMode: Boolean(initialSharedPack) || false,
    };
  });

  const [localMissions, setLocalMissions] = useState<Mission[]>(() => {
    if (initialSharedPack) return initialSharedPack.missions;
    const saved = readJson<Mission[] | null>(LS_DEMO_MISSIONS, null);
    return saved && saved.length > 0 ? saved : INITIAL_DEMO_MISSIONS;
  });

  const [todoistMissions, setTodoistMissions] = useState<Mission[]>([]);
  const [projects, setProjects] = useState<TodoistProject[]>([]);
  const [sections, setSections] = useState<TodoistSection[]>([]);

  const [pinOverrides, setPinOverrides] = useState<Record<string, LocalPinOverride>>(() =>
    readJson<Record<string, LocalPinOverride>>(LS_PIN_OVERRIDES, {})
  );

  const [completedLog, setCompletedLog] = useState<CompletedLogEntry[]>(() =>
    readJson<CompletedLogEntry[]>(LS_COMPLETED_LOG, [])
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>('map');
  const [mapMode, setMapMode] = useState<MapMode>('home');
  const [activeFocus, setActiveFocus] = useState<CameraFocus>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'ground' : 'overview'
  );
  const [selectedMissionId, setSelectedMissionId] = useState<string | null>(null);

  // Interactive modes
  const [isDropPinMode, setIsDropPinMode] = useState(false);
  const [movingMission, setMovingMission] = useState<Mission | null>(null);
  const [pendingDropCoords, setPendingDropCoords] = useState<{
    roomId: string;
    x: number;
    y: number;
  } | null>(null);
  const [pendingWorldLoc, setPendingWorldLoc] = useState<WorldLocation | null>(null);
  const [initialModalKind, setInitialModalKind] = useState<LocationKind | undefined>(undefined);

  // Modals
  const [missionModalOpen, setMissionModalOpen] = useState(false);
  const [editingMission, setEditingMission] = useState<Mission | null>(null);
  const [todoistModalOpen, setTodoistModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);

  // Sync / Async UX state
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isTodoistVerified, setIsTodoistVerified] = useState(false);
  const [busyMissionId, setBusyMissionId] = useState<string | null>(null);
  const [busySubMissionId, setBusySubMissionId] = useState<string | null>(null);
  const [isSavingModal, setIsSavingModal] = useState(false);

  // Celebration & Toast
  const [passedBanner, setPassedBanner] = useState<PassedBannerData | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: 'info' | 'success' | 'error' } | null>(
    null
  );
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (message: string, tone: 'info' | 'success' | 'error' = 'info') => {
      setToast({ message, tone });
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
    },
    []
  );

  const isTodoistLive = Boolean(settings.todoistToken.trim() && isTodoistVerified && !initialSharedPack);
  const missions = isTodoistLive ? todoistMissions : localMissions;

  // Persist settings, local missions, overrides, completed log
  useEffect(() => {
    if (!initialSharedPack) {
      localStorage.setItem(LS_SETTINGS, JSON.stringify({ ...settings, playerMode: false }));
    }
  }, [settings, initialSharedPack]);

  useEffect(() => {
    if (!initialSharedPack) {
      localStorage.setItem(LS_DEMO_MISSIONS, JSON.stringify(localMissions));
    }
  }, [localMissions, initialSharedPack]);

  useEffect(() => {
    localStorage.setItem(LS_PIN_OVERRIDES, JSON.stringify(pinOverrides));
  }, [pinOverrides]);

  useEffect(() => {
    localStorage.setItem(LS_COMPLETED_LOG, JSON.stringify(completedLog));
  }, [completedLog]);

  // Core Todoist Sync Function
  const syncFromTodoist = useCallback(
    async (
      token: string,
      projectId: string,
      overridesSnapshot?: Record<string, LocalPinOverride>,
      customRoomNamesSnapshot?: Record<string, string>,
      silent = false
    ): Promise<boolean> => {
      if (!token.trim()) return false;
      setIsSyncing(true);
      setSyncError(null);
      try {
        const [fetchedProjects, fetchedSections, fetchedTasks] = await Promise.all([
          fetchTodoistProjects(token),
          fetchTodoistSections(token, projectId || undefined),
          fetchTodoistTasks(token, projectId || undefined),
        ]);

        setProjects(fetchedProjects);
        setSections(fetchedSections);
        const mapped = mapTodoistTasksToMissions(
          fetchedTasks,
          fetchedProjects,
          fetchedSections,
          overridesSnapshot ?? pinOverrides,
          customRoomNamesSnapshot ?? settings.customRoomNames
        );
        setTodoistMissions(mapped);
        setIsTodoistVerified(true);
        if (!silent) {
          const subCount = mapped.reduce((sum, m) => sum + (m.subMissions?.length ?? 0), 0);
          showToast(
            subCount > 0
              ? `Synced ${mapped.length} Todoist missions (${subCount} sub-missions)`
              : `Synced ${mapped.length} live Todoist missions`,
            'success'
          );
        }
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to sync with Todoist.';
        setSyncError(msg);
        showToast(msg, 'error');
        return false;
      } finally {
        setIsSyncing(false);
      }
    },
    [pinOverrides, settings.customRoomNames, showToast]
  );

  // Auto-sync on mount if token is already saved
  const didInitSyncRef = useRef(false);
  useEffect(() => {
    if (didInitSyncRef.current) return;
    didInitSyncRef.current = true;
    if (settings.todoistToken.trim() && !initialSharedPack) {
      syncFromTodoist(
        settings.todoistToken,
        settings.selectedProjectId,
        pinOverrides,
        settings.customRoomNames,
        true
      );
    }
  }, [
    settings.todoistToken,
    settings.selectedProjectId,
    settings.customRoomNames,
    pinOverrides,
    initialSharedPack,
    syncFromTodoist,
  ]);

  // Escape key cancels targeting / modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isDropPinMode || movingMission) {
          setIsDropPinMode(false);
          setMovingMission(null);
        } else if (missionModalOpen) {
          setMissionModalOpen(false);
          setEditingMission(null);
          setPendingDropCoords(null);
          setPendingWorldLoc(null);
        } else if (todoistModalOpen) {
          setTodoistModalOpen(false);
        } else if (shareModalOpen) {
          setShareModalOpen(false);
        } else if (selectedMissionId) {
          setSelectedMissionId(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isDropPinMode,
    movingMission,
    missionModalOpen,
    todoistModalOpen,
    shareModalOpen,
    selectedMissionId,
  ]);

  // Android hardware / gesture back button support in Capacitor native builds
  const backHandlerRef = useRef<() => void>(() => {});
  backHandlerRef.current = () => {
    if (passedBanner) {
      setPassedBanner(null);
    } else if (isDropPinMode || movingMission) {
      setIsDropPinMode(false);
      setMovingMission(null);
    } else if (missionModalOpen) {
      setMissionModalOpen(false);
      setEditingMission(null);
      setPendingDropCoords(null);
      setPendingWorldLoc(null);
    } else if (todoistModalOpen) {
      setTodoistModalOpen(false);
    } else if (shareModalOpen) {
      setShareModalOpen(false);
    } else if (selectedMissionId) {
      setSelectedMissionId(null);
    } else if (activeTab !== 'map') {
      setActiveTab('map');
    } else if (mapMode === 'world') {
      setMapMode('home');
    } else {
      CapacitorApp.minimizeApp().catch(() => {});
    }
  };

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let active = true;
    const handlePromise = CapacitorApp.addListener('backButton', () => {
      if (active) backHandlerRef.current();
    });
    return () => {
      active = false;
      handlePromise.then((handle) => handle.remove()).catch(() => {});
    };
  }, []);

  const activeMissions = useMemo(
    () => missions.filter((m) => !m.isCompleted),
    [missions]
  );

  const homeMissionCount = useMemo(
    () =>
      activeMissions.filter(
        (m) => !m.worldLocation && m.roomId !== null && m.x !== undefined && m.y !== undefined
      ).length,
    [activeMissions]
  );

  const worldMissionCount = useMemo(
    () => activeMissions.filter((m) => Boolean(m.worldLocation)).length,
    [activeMissions]
  );

  const totalHeartsEarned = useMemo(
    () => completedLog.reduce((sum, item) => sum + item.hearts, 0),
    [completedLog]
  );

  // Drop new pin directly on Home Floorplan
  const handleDropNewPin = (roomId: string, x: number, y: number) => {
    playPinDrop(settings.soundEnabled);
    setIsDropPinMode(false);
    setPendingDropCoords({ roomId, x, y });
    setPendingWorldLoc(null);
    setInitialModalKind('home');
    setEditingMission(null);
    setMissionModalOpen(true);
  };

  // Drop new pin directly on Outside OpenStreetMap
  const handleDropWorldPin = (location: WorldLocation) => {
    playPinDrop(settings.soundEnabled);
    setIsDropPinMode(false);
    setPendingDropCoords(null);
    setPendingWorldLoc(location);
    setInitialModalKind('world');
    setEditingMission(null);
    setMissionModalOpen(true);
  };

  // Open Modal pre-set to Unpinned
  const handleOpenCreateUnpinned = () => {
    playUiTick(settings.soundEnabled);
    setIsDropPinMode(false);
    setMovingMission(null);
    setPendingDropCoords(null);
    setPendingWorldLoc(null);
    setInitialModalKind('unpinned');
    setEditingMission(null);
    setMissionModalOpen(true);
  };

  // Finish moving / pinning an existing mission onto Home Floorplan
  const handleFinishMovePin = async (
    mission: Mission,
    roomId: string,
    x: number,
    y: number
  ) => {
    playPinDrop(settings.soundEnabled);
    setMovingMission(null);

    const nextOverride: LocalPinOverride = {
      ...(pinOverrides[mission.id] || {}),
      mode: 'home',
      roomId,
      x,
      y,
      worldLocation: null,
      hearts: mission.hearts,
      icon: mission.icon,
      appreciationNote: mission.appreciationNote,
    };
    setPinOverrides((prev) => ({ ...prev, [mission.id]: nextOverride }));

    if (isTodoistLive && mission.todoistId) {
      setTodoistMissions((prev) =>
        prev.map((m) =>
          m.id === mission.id ? { ...m, roomId, x, y, worldLocation: null } : m
        )
      );
      setSelectedMissionId(mission.id);
      showToast(`Pinned to ${getRoomName(roomId, settings.customRoomNames)}`, 'success');

      if (settings.autoTagRoomLabel) {
        const nextLabels = Array.from(new Set([...stripLocationLabels(mission.labels), roomId]));
        try {
          await updateTodoistTask(settings.todoistToken, mission.todoistId, {
            labels: nextLabels,
          });
          setTodoistMissions((prev) =>
            prev.map((m) => (m.id === mission.id ? { ...m, labels: nextLabels } : m))
          );
        } catch {
          // keep local override
        }
      }
    } else {
      setLocalMissions((prev) =>
        prev.map((m) =>
          m.id === mission.id
            ? { ...m, roomId, x, y, worldLocation: null, labels: [roomId] }
            : m
        )
      );
      setSelectedMissionId(mission.id);
      showToast(`Pinned to ${getRoomName(roomId, settings.customRoomNames)}`, 'success');
    }
  };

  // Finish moving / pinning an existing mission onto Outside OpenStreetMap
  const handleFinishMoveWorldPin = async (mission: Mission, location: WorldLocation) => {
    playPinDrop(settings.soundEnabled);
    setMovingMission(null);

    const nextOverride: LocalPinOverride = {
      ...(pinOverrides[mission.id] || {}),
      mode: 'world',
      roomId: null,
      x: undefined,
      y: undefined,
      worldLocation: location,
      hearts: mission.hearts,
      icon: mission.icon,
      appreciationNote: mission.appreciationNote,
    };
    setPinOverrides((prev) => ({ ...prev, [mission.id]: nextOverride }));

    if (isTodoistLive && mission.todoistId) {
      setTodoistMissions((prev) =>
        prev.map((m) =>
          m.id === mission.id
            ? { ...m, roomId: null, x: undefined, y: undefined, worldLocation: location }
            : m
        )
      );
      setSelectedMissionId(mission.id);
      showToast(`Pinned outside: ${location.placeName || 'OpenStreetMap'}`, 'success');

      if (settings.autoTagRoomLabel) {
        const nextLabels = Array.from(
          new Set([...stripLocationLabels(mission.labels), 'outside'])
        );
        try {
          await updateTodoistTask(settings.todoistToken, mission.todoistId, {
            labels: nextLabels,
          });
          setTodoistMissions((prev) =>
            prev.map((m) => (m.id === mission.id ? { ...m, labels: nextLabels } : m))
          );
        } catch {
          // keep local override
        }
      }
    } else {
      setLocalMissions((prev) =>
        prev.map((m) =>
          m.id === mission.id
            ? {
                ...m,
                roomId: null,
                x: undefined,
                y: undefined,
                worldLocation: location,
                labels: ['outside'],
              }
            : m
        )
      );
      setSelectedMissionId(mission.id);
      showToast(`Pinned outside: ${location.placeName || 'OpenStreetMap'}`, 'success');
    }
  };

  // Unpin an existing mission (keeps it active in Unpinned tray & Brief)
  const handleUnpinMission = async (mission: Mission) => {
    playUiTick(settings.soundEnabled);
    setSelectedMissionId(null);

    const nextOverride: LocalPinOverride = {
      ...(pinOverrides[mission.id] || {}),
      mode: 'unpinned',
      roomId: null,
      x: undefined,
      y: undefined,
      worldLocation: null,
      hearts: mission.hearts,
      icon: mission.icon,
      appreciationNote: mission.appreciationNote,
    };
    setPinOverrides((prev) => ({ ...prev, [mission.id]: nextOverride }));

    if (isTodoistLive && mission.todoistId) {
      const cleanedLabels = settings.autoTagRoomLabel
        ? stripLocationLabels(mission.labels)
        : mission.labels;

      setTodoistMissions((prev) =>
        prev.map((m) =>
          m.id === mission.id
            ? {
                ...m,
                roomId: null,
                x: undefined,
                y: undefined,
                worldLocation: null,
                labels: cleanedLabels,
              }
            : m
        )
      );
      showToast('Mission unpinned — find it in Unpinned tray or Brief', 'info');

      if (settings.autoTagRoomLabel) {
        try {
          await updateTodoistTask(settings.todoistToken, mission.todoistId, {
            labels: cleanedLabels,
          });
        } catch {
          // keep local unpin override
        }
      }
    } else {
      setLocalMissions((prev) =>
        prev.map((m) =>
          m.id === mission.id
            ? {
                ...m,
                roomId: null,
                x: undefined,
                y: undefined,
                worldLocation: null,
                labels: stripLocationLabels(m.labels),
              }
            : m
        )
      );
      showToast('Mission unpinned — find it in Unpinned tray or Brief', 'info');
    }
  };

  // Submit Create or Edit Mission Modal (supports Home, Outside OSM, and Unpinned!)
  const handleSaveMission = async (values: MissionFormValues) => {
    setIsSavingModal(true);
    try {
      const isHome = values.locationKind === 'home' && values.roomId !== null;
      const isWorld = values.locationKind === 'world' && values.worldLocation !== null;

      let coords: { x?: number; y?: number } = { x: undefined, y: undefined };
      if (isHome && values.roomId) {
        const countInRoom = activeMissions.filter((m) => m.roomId === values.roomId).length;
        if (pendingDropCoords && pendingDropCoords.roomId === values.roomId) {
          coords = { x: pendingDropCoords.x, y: pendingDropCoords.y };
        } else if (
          editingMission &&
          editingMission.roomId === values.roomId &&
          editingMission.x !== undefined &&
          editingMission.y !== undefined
        ) {
          coords = { x: editingMission.x, y: editingMission.y };
        } else {
          coords = getNextPinSlot(values.roomId, countInRoom);
        }
      }

      const locationTag = isHome && values.roomId ? values.roomId : isWorld ? 'outside' : null;

      if (editingMission) {
        // ---- UPDATE EXISTING MISSION ----
        if (isTodoistLive && editingMission.todoistId) {
          const baseLabels = stripLocationLabels(editingMission.labels);
          const nextLabels =
            settings.autoTagRoomLabel && locationTag
              ? Array.from(new Set([...baseLabels, locationTag]))
              : settings.autoTagRoomLabel
              ? baseLabels
              : editingMission.labels;

          await updateTodoistTask(settings.todoistToken, editingMission.todoistId, {
            content: values.title,
            description: values.description,
            priority: values.priority,
            due_string: values.dueString || undefined,
            labels: nextLabels,
          });

          // Sync sub-missions diff with Todoist subtasks
          const prevSubs = editingMission.subMissions ?? [];
          const prevSubById = new Map(prevSubs.map((s) => [s.id, s]));
          const nextIds = new Set(values.subMissions.map((s) => s.id));

          // 1. Delete removed Todoist subtasks
          for (const oldSub of prevSubs) {
            if (!nextIds.has(oldSub.id) && oldSub.todoistId) {
              try {
                await deleteTodoistTask(settings.todoistToken, oldSub.todoistId);
              } catch {
                // Ignore if already deleted on Todoist
              }
            }
          }

          // 2. Update existing subtasks or create newly added subtasks
          const syncedSubs: SubMission[] = [];
          for (const sub of values.subMissions) {
            const existing = prevSubById.get(sub.id);
            if (existing?.todoistId) {
              if (existing.title !== sub.title) {
                await updateTodoistTask(settings.todoistToken, existing.todoistId, {
                  content: sub.title,
                });
              }
              if (existing.isCompleted !== sub.isCompleted) {
                if (sub.isCompleted) {
                  await closeTodoistTask(settings.todoistToken, existing.todoistId);
                } else {
                  await reopenTodoistTask(settings.todoistToken, existing.todoistId);
                }
              }
              syncedSubs.push({
                ...sub,
                todoistId: existing.todoistId,
                completedAt: sub.isCompleted
                  ? sub.completedAt || new Date().toISOString()
                  : undefined,
              });
            } else {
              const createdSub = await createTodoistTask(settings.todoistToken, {
                content: sub.title,
                parent_id: editingMission.todoistId,
              });
              if (sub.isCompleted) {
                await closeTodoistTask(settings.todoistToken, createdSub.id);
              }
              syncedSubs.push({
                id: createdSub.id,
                todoistId: createdSub.id,
                title: createdSub.content,
                isCompleted: sub.isCompleted,
                completedAt: sub.isCompleted ? new Date().toISOString() : undefined,
              });
            }
          }

          const completedSubs = syncedSubs.filter((s) => s.isCompleted);
          const nextOverride: LocalPinOverride = {
            mode: values.locationKind,
            roomId: isHome ? values.roomId : null,
            x: coords.x,
            y: coords.y,
            worldLocation: isWorld ? values.worldLocation : null,
            hearts: values.hearts,
            icon: values.icon,
            appreciationNote: values.appreciationNote || undefined,
            completedSubMissions: completedSubs.length > 0 ? completedSubs : undefined,
          };
          setPinOverrides((prev) => ({ ...prev, [editingMission.id]: nextOverride }));

          setTodoistMissions((prev) =>
            prev.map((m) =>
              m.id === editingMission.id
                ? {
                    ...m,
                    title: values.title,
                    description: values.description,
                    roomId: isHome ? values.roomId : null,
                    x: coords.x,
                    y: coords.y,
                    worldLocation: isWorld ? values.worldLocation : null,
                    hearts: values.hearts,
                    priority: values.priority,
                    icon: values.icon,
                    dueString: values.dueString || m.dueString,
                    labels: nextLabels,
                    appreciationNote: values.appreciationNote || undefined,
                    subMissions: syncedSubs.length > 0 ? syncedSubs : undefined,
                  }
                : m
            )
          );
          showToast('Mission updated in Todoist', 'success');
        } else {
          const nextOverride: LocalPinOverride = {
            mode: values.locationKind,
            roomId: isHome ? values.roomId : null,
            x: coords.x,
            y: coords.y,
            worldLocation: isWorld ? values.worldLocation : null,
            hearts: values.hearts,
            icon: values.icon,
            appreciationNote: values.appreciationNote || undefined,
          };
          setPinOverrides((prev) => ({ ...prev, [editingMission.id]: nextOverride }));

          setLocalMissions((prev) =>
            prev.map((m) =>
              m.id === editingMission.id
                ? {
                    ...m,
                    title: values.title,
                    description: values.description,
                    roomId: isHome ? values.roomId : null,
                    x: coords.x,
                    y: coords.y,
                    worldLocation: isWorld ? values.worldLocation : null,
                    hearts: values.hearts,
                    priority: values.priority,
                    icon: values.icon,
                    dueString: values.dueString || undefined,
                    labels: locationTag ? [locationTag] : [],
                    appreciationNote: values.appreciationNote || undefined,
                    subMissions:
                      values.subMissions.length > 0 ? values.subMissions : undefined,
                  }
                : m
            )
          );
          showToast('Mission updated', 'success');
        }
      } else {
        // ---- CREATE NEW MISSION ----
        if (isTodoistLive) {
          const labels = settings.autoTagRoomLabel && locationTag ? [locationTag] : [];
          const created = await createTodoistTask(settings.todoistToken, {
            content: values.title,
            description: values.description,
            project_id: values.projectId || settings.selectedProjectId || undefined,
            priority: values.priority,
            due_string: values.dueString || undefined,
            labels,
          });

          const createdSubs: SubMission[] = [];
          for (const sub of values.subMissions) {
            const createdSub = await createTodoistTask(settings.todoistToken, {
              content: sub.title,
              parent_id: created.id,
            });
            if (sub.isCompleted) {
              await closeTodoistTask(settings.todoistToken, createdSub.id);
            }
            createdSubs.push({
              id: createdSub.id,
              todoistId: createdSub.id,
              title: createdSub.content,
              isCompleted: sub.isCompleted,
              completedAt: sub.isCompleted ? new Date().toISOString() : undefined,
            });
          }

          const completedSubs = createdSubs.filter((s) => s.isCompleted);
          const nextOverride: LocalPinOverride = {
            mode: values.locationKind,
            roomId: isHome ? values.roomId : null,
            x: coords.x,
            y: coords.y,
            worldLocation: isWorld ? values.worldLocation : null,
            hearts: values.hearts,
            icon: values.icon,
            appreciationNote: values.appreciationNote || undefined,
            completedSubMissions: completedSubs.length > 0 ? completedSubs : undefined,
          };
          setPinOverrides((prev) => ({ ...prev, [created.id]: nextOverride }));

          const projectName = projects.find((p) => p.id === created.project_id)?.name;
          const newMission: Mission = {
            id: created.id,
            todoistId: created.id,
            todoistUrl: created.url || `https://app.todoist.com/app/task/${created.id}`,
            projectId: created.project_id,
            projectName,
            title: created.content,
            description: created.description || values.description,
            roomId: isHome ? values.roomId : null,
            x: coords.x,
            y: coords.y,
            worldLocation: isWorld ? values.worldLocation : null,
            hearts: values.hearts,
            priority: values.priority,
            icon: values.icon,
            labels: created.labels || labels,
            dueString: created.due?.string || values.dueString || undefined,
            dueDate: created.due?.date,
            isCompleted: false,
            createdAt: created.added_at || new Date().toISOString(),
            appreciationNote: values.appreciationNote || undefined,
            subMissions: createdSubs.length > 0 ? createdSubs : undefined,
          };

          setTodoistMissions((prev) => [newMission, ...prev]);
          if (isWorld) setMapMode('world');
          else if (isHome) setMapMode('home');
          setSelectedMissionId(values.locationKind === 'unpinned' ? null : newMission.id);
          playPinDrop(settings.soundEnabled);
          showToast(
            values.locationKind === 'unpinned'
              ? 'Unpinned mission synced to Todoist!'
              : 'Mission created & synced to Todoist!',
            'success'
          );
        } else {
          const id = `local-${Date.now()}`;
          const newMission: Mission = {
            id,
            title: values.title,
            description: values.description,
            roomId: isHome ? values.roomId : null,
            x: coords.x,
            y: coords.y,
            worldLocation: isWorld ? values.worldLocation : null,
            hearts: values.hearts,
            priority: values.priority,
            icon: values.icon,
            labels: locationTag ? [locationTag] : [],
            dueString: values.dueString || undefined,
            isCompleted: false,
            createdAt: new Date().toISOString(),
            appreciationNote: values.appreciationNote || undefined,
            subMissions: values.subMissions.length > 0 ? values.subMissions : undefined,
          };
          setLocalMissions((prev) => [newMission, ...prev]);
          if (isWorld) setMapMode('world');
          else if (isHome) setMapMode('home');
          setSelectedMissionId(values.locationKind === 'unpinned' ? null : id);
          playPinDrop(settings.soundEnabled);
          showToast(
            values.locationKind === 'unpinned'
              ? 'Added unpinned mission'
              : isWorld
              ? `Pinned outside: ${values.worldLocation?.placeName || 'OpenStreetMap'}`
              : `Mission pinned to ${getRoomName(values.roomId, settings.customRoomNames)}`,
            'success'
          );
        }
      }

      setMissionModalOpen(false);
      setEditingMission(null);
      setPendingDropCoords(null);
      setPendingWorldLoc(null);
      setInitialModalKind(undefined);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save mission', 'error');
    } finally {
      setIsSavingModal(false);
    }
  };

  // Toggle a Sub-Mission (all sub-missions must be completed before closing main mission)
  const handleToggleSubMission = async (mission: Mission, subMissionId: string) => {
    const subs = mission.subMissions ?? [];
    const target = subs.find((s) => s.id === subMissionId);
    if (!target) return;

    const nextCompleted = !target.isCompleted;
    const nowIso = new Date().toISOString();
    const nextSubs: SubMission[] = subs.map((s) =>
      s.id === subMissionId
        ? { ...s, isCompleted: nextCompleted, completedAt: nextCompleted ? nowIso : undefined }
        : s
    );
    const allNowDone = nextSubs.length > 0 && nextSubs.every((s) => s.isCompleted);

    setBusySubMissionId(subMissionId);
    try {
      if (isTodoistLive) {
        if (target.todoistId) {
          if (nextCompleted) {
            await closeTodoistTask(settings.todoistToken, target.todoistId);
          } else {
            await reopenTodoistTask(settings.todoistToken, target.todoistId);
          }
        }

        const completedSubs = nextSubs.filter((s) => s.isCompleted);
        setPinOverrides((prev) => ({
          ...prev,
          [mission.id]: {
            ...(prev[mission.id] || {}),
            completedSubMissions: completedSubs.length > 0 ? completedSubs : undefined,
          },
        }));

        setTodoistMissions((prev) =>
          prev.map((m) => (m.id === mission.id ? { ...m, subMissions: nextSubs } : m))
        );
      } else {
        setLocalMissions((prev) =>
          prev.map((m) => (m.id === mission.id ? { ...m, subMissions: nextSubs } : m))
        );
      }

      if (nextCompleted && allNowDone) {
        playSubMissionAllCleared(settings.soundEnabled);
        showToast('All sub-missions complete — ready to close main mission!', 'success');
      } else if (nextCompleted) {
        playSubMissionCheck(settings.soundEnabled);
      } else {
        playUiTick(settings.soundEnabled);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update sub-mission', 'error');
    } finally {
      setBusySubMissionId(null);
    }
  };

  // Add a quick inline Sub-Mission directly from Mission Card / Brief / Unpinned Tray
  const handleAddSubMission = async (mission: Mission, rawTitle: string) => {
    const title = rawTitle.trim();
    if (!title) return;

    setBusySubMissionId(`add-${mission.id}`);
    try {
      if (isTodoistLive) {
        let newSub: SubMission;
        if (mission.todoistId) {
          const created = await createTodoistTask(settings.todoistToken, {
            content: title,
            parent_id: mission.todoistId,
          });
          newSub = {
            id: created.id,
            todoistId: created.id,
            title: created.content,
            isCompleted: false,
          };
        } else {
          newSub = {
            id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title,
            isCompleted: false,
          };
        }
        setTodoistMissions((prev) =>
          prev.map((m) =>
            m.id === mission.id
              ? { ...m, subMissions: [...(m.subMissions ?? []), newSub] }
              : m
          )
        );
        playUiTick(settings.soundEnabled);
        showToast('Sub-mission synced to Todoist', 'success');
      } else {
        const newSub: SubMission = {
          id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          isCompleted: false,
        };
        setLocalMissions((prev) =>
          prev.map((m) =>
            m.id === mission.id
              ? { ...m, subMissions: [...(m.subMissions ?? []), newSub] }
              : m
          )
        );
        playUiTick(settings.soundEnabled);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add sub-mission', 'error');
    } finally {
      setBusySubMissionId(null);
    }
  };

  // Remove a Sub-Mission inline
  const handleDeleteSubMission = async (mission: Mission, subMissionId: string) => {
    const subs = mission.subMissions ?? [];
    const target = subs.find((s) => s.id === subMissionId);
    if (!target) return;

    const nextSubs = subs.filter((s) => s.id !== subMissionId);
    setBusySubMissionId(subMissionId);
    try {
      if (isTodoistLive) {
        if (target.todoistId) {
          try {
            await deleteTodoistTask(settings.todoistToken, target.todoistId);
          } catch {
            // Ignore if already removed on Todoist
          }
        }

        const completedSubs = nextSubs.filter((s) => s.isCompleted);
        setPinOverrides((prev) => ({
          ...prev,
          [mission.id]: {
            ...(prev[mission.id] || {}),
            completedSubMissions: completedSubs.length > 0 ? completedSubs : undefined,
          },
        }));

        setTodoistMissions((prev) =>
          prev.map((m) =>
            m.id === mission.id
              ? { ...m, subMissions: nextSubs.length > 0 ? nextSubs : undefined }
              : m
          )
        );
        showToast('Sub-mission removed from Todoist', 'info');
      } else {
        setLocalMissions((prev) =>
          prev.map((m) =>
            m.id === mission.id
              ? { ...m, subMissions: nextSubs.length > 0 ? nextSubs : undefined }
              : m
          )
        );
        playUiTick(settings.soundEnabled);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to remove sub-mission', 'error');
    } finally {
      setBusySubMissionId(null);
    }
  };

  // Complete Mission -> requires all sub-missions complete, then triggers MISSION PASSED! & closes in Todoist
  const handleCompleteMission = async (mission: Mission) => {
    const subStats = getSubMissionStats(mission);
    if (!subStats.canCompleteMain) {
      playUiTick(settings.soundEnabled);
      showToast(
        `Complete ${subStats.remaining} remaining sub-${
          subStats.remaining === 1 ? 'mission' : 'missions'
        } before closing this mission`,
        'error'
      );
      return;
    }

    setBusyMissionId(mission.id);
    try {
      if (isTodoistLive && mission.todoistId) {
        await closeTodoistTask(settings.todoistToken, mission.todoistId);
        setTodoistMissions((prev) => prev.filter((m) => m.id !== mission.id));
      } else {
        setLocalMissions((prev) =>
          prev.map((m) =>
            m.id === mission.id
              ? { ...m, isCompleted: true, completedAt: new Date().toISOString() }
              : m
          )
        );
      }

      const remainingAfter = activeMissions.filter((m) => m.id !== mission.id).length;

      setCompletedLog((prev) => [
        {
          id: mission.id,
          todoistId: mission.todoistId,
          title: mission.title,
          roomId: mission.roomId,
          placeName: mission.worldLocation?.placeName,
          hearts: mission.hearts,
          completedAt: new Date().toISOString(),
          subMissionCount: subStats.total > 0 ? subStats.total : undefined,
          subMissions:
            mission.subMissions && mission.subMissions.length > 0
              ? mission.subMissions
              : undefined,
        },
        ...prev,
      ]);

      setSelectedMissionId(null);
      playMissionPassed(settings.soundEnabled);
      setPassedBanner({
        title: mission.title,
        hearts: mission.hearts,
        appreciationLine:
          mission.appreciationNote ||
          `${settings.appreciationName || 'Home HQ'} appreciates this!`,
        allCleared: remainingAfter === 0,
        subMissionCount: subStats.total > 0 ? subStats.total : undefined,
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to complete task', 'error');
    } finally {
      setBusyMissionId(null);
    }
  };

  // Reopen / Undo a completed mission from Progress log
  const handleReopenMission = async (entry: CompletedLogEntry) => {
    playUiTick(settings.soundEnabled);
    try {
      if (isTodoistLive && entry.todoistId) {
        await reopenTodoistTask(settings.todoistToken, entry.todoistId);
        setCompletedLog((prev) =>
          prev.filter((e) => !(e.id === entry.id && e.completedAt === entry.completedAt))
        );
        await syncFromTodoist(
          settings.todoistToken,
          settings.selectedProjectId,
          undefined,
          undefined,
          true
        );
        showToast('Reopened task in Todoist', 'success');
      } else {
        setLocalMissions((prev) => {
          const exists = prev.some((m) => m.id === entry.id);
          if (exists) {
            return prev.map((m) =>
              m.id === entry.id ? { ...m, isCompleted: false, completedAt: undefined } : m
            );
          }
          const slot = entry.roomId ? getNextPinSlot(entry.roomId, 0) : undefined;
          return [
            {
              id: entry.id,
              title: entry.title,
              description: '',
              roomId: entry.roomId,
              x: slot?.x,
              y: slot?.y,
              worldLocation: null,
              hearts: entry.hearts,
              priority: 2,
              icon:
                entry.roomId && ROOM_BY_ID[entry.roomId]
                  ? ROOM_BY_ID[entry.roomId].defaultIcon
                  : 'sparkles',
              labels: entry.roomId ? [entry.roomId] : [],
              isCompleted: false,
              createdAt: new Date().toISOString(),
              subMissions: entry.subMissions,
            },
            ...prev,
          ];
        });
        setCompletedLog((prev) =>
          prev.filter((e) => !(e.id === entry.id && e.completedAt === entry.completedAt))
        );
        showToast('Mission restored', 'info');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not reopen task', 'error');
    }
  };

  // Delete Mission
  const handleDeleteMission = async (mission: Mission) => {
    setBusyMissionId(mission.id);
    try {
      if (isTodoistLive && mission.todoistId) {
        await deleteTodoistTask(settings.todoistToken, mission.todoistId);
        setTodoistMissions((prev) => prev.filter((m) => m.id !== mission.id));
        showToast('Deleted task from Todoist', 'info');
      } else {
        setLocalMissions((prev) => prev.filter((m) => m.id !== mission.id));
        showToast('Mission removed', 'info');
      }
      setPinOverrides((prev) => {
        if (!(mission.id in prev)) return prev;
        const next = { ...prev };
        delete next[mission.id];
        return next;
      });
      if (selectedMissionId === mission.id) setSelectedMissionId(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete task', 'error');
    } finally {
      setBusyMissionId(null);
    }
  };

  // Locate a mission from Brief tab directly onto Home Map or OpenStreetMap!
  const handleLocateOnMap = (mission: Mission) => {
    playUiTick(settings.soundEnabled);
    setActiveTab('map');
    setSelectedMissionId(mission.id);
    if (mission.worldLocation) {
      setMapMode('world');
      return;
    }
    setMapMode('home');
    if (mission.roomId && ROOM_BY_ID[mission.roomId]) {
      const floor = ROOM_BY_ID[mission.roomId].floor;
      if (floor === 'detached' || floor === 'exterior') setActiveFocus('garage');
      else if (floor === 'first') setActiveFocus('first');
      else if (floor === 'ground') setActiveFocus('ground');
      else setActiveFocus('overview');
    }
  };

  const handleStartPinToHome = (mission: Mission) => {
    playUiTick(settings.soundEnabled);
    setActiveTab('map');
    setMapMode('home');
    setSelectedMissionId(null);
    setIsDropPinMode(false);
    setMovingMission(mission);
  };

  const handleStartPinToWorld = (mission: Mission) => {
    playUiTick(settings.soundEnabled);
    setActiveTab('map');
    setMapMode('world');
    setSelectedMissionId(null);
    setIsDropPinMode(false);
    setMovingMission(mission);
  };

  const handleUpdateHomeCoords = (coords: HomeBaseCoords) => {
    setSettings((prev) => ({ ...prev, homeCoords: coords }));
    showToast(`Home HQ set to ${coords.label}`, 'success');
  };

  return (
    <div className="w-full max-w-full h-[100dvh] flex flex-col overflow-hidden bg-[#151a2e]">
      <HudHeader
        activeTab={activeTab}
        onChangeTab={(tab) => {
          playUiTick(settings.soundEnabled);
          setActiveTab(tab);
          setIsDropPinMode(false);
          setMovingMission(null);
        }}
        activeCount={activeMissions.length}
        totalHeartsEarned={totalHeartsEarned}
        isTodoistConnected={isTodoistLive}
        isSyncing={isSyncing}
        isDropPinMode={isDropPinMode}
        playerMode={settings.playerMode}
        soundEnabled={settings.soundEnabled}
        onToggleDropPin={() => {
          playUiTick(settings.soundEnabled);
          setMovingMission(null);
          setSelectedMissionId(null);
          setIsDropPinMode((v) => !v);
        }}
        onOpenNewMission={() => {
          playUiTick(settings.soundEnabled);
          setPendingDropCoords(null);
          setPendingWorldLoc(null);
          setInitialModalKind(mapMode === 'world' ? 'world' : 'home');
          setEditingMission(null);
          setMissionModalOpen(true);
        }}
        onOpenTodoist={() => {
          playUiTick(settings.soundEnabled);
          setTodoistModalOpen(true);
        }}
        onOpenShare={() => {
          playUiTick(settings.soundEnabled);
          setShareModalOpen(true);
        }}
        onRefreshTodoist={() => {
          playUiTick(settings.soundEnabled);
          syncFromTodoist(settings.todoistToken, settings.selectedProjectId);
        }}
        onToggleSound={() =>
          setSettings((s) => ({ ...s, soundEnabled: !s.soundEnabled }))
        }
        onExitPlayerMode={() => {
          if (initialSharedPack) {
            window.history.replaceState(null, '', window.location.pathname);
            window.location.reload();
            return;
          }
          setSettings((s) => ({ ...s, playerMode: false }));
        }}
      />

      {/* Main Content Stage */}
      <main className="relative flex-1 min-h-0">
        {activeTab === 'map' && mapMode === 'home' && (
          <HomeMapCanvas
            missions={missions}
            selectedMissionId={selectedMissionId}
            activeFocus={activeFocus}
            isDropPinMode={isDropPinMode}
            movingMission={movingMission}
            appreciationName={settings.appreciationName}
            customRoomNames={settings.customRoomNames}
            playerMode={settings.playerMode}
            busyMissionId={busyMissionId}
            busySubMissionId={busySubMissionId}
            worldMissionCount={worldMissionCount}
            onSwitchToWorld={() => {
              playUiTick(settings.soundEnabled);
              setSelectedMissionId(null);
              setIsDropPinMode(false);
              setMapMode('world');
            }}
            onSelectMission={(id) => {
              if (id) playUiTick(settings.soundEnabled);
              setSelectedMissionId(id);
            }}
            onChangeFocus={(focus) => {
              playUiTick(settings.soundEnabled);
              setActiveFocus(focus);
            }}
            onDropNewPin={handleDropNewPin}
            onFinishMovePin={handleFinishMovePin}
            onCancelTargeting={() => {
              setIsDropPinMode(false);
              setMovingMission(null);
            }}
            onCompleteMission={handleCompleteMission}
            onToggleSubMission={handleToggleSubMission}
            onAddSubMission={handleAddSubMission}
            onDeleteSubMission={handleDeleteSubMission}
            onEditMission={(m) => {
              setEditingMission(m);
              setPendingDropCoords(null);
              setPendingWorldLoc(null);
              setMissionModalOpen(true);
            }}
            onStartMoveMission={handleStartPinToHome}
            onStartMoveToWorld={handleStartPinToWorld}
            onUnpinMission={handleUnpinMission}
            onDeleteMission={handleDeleteMission}
            onCreateUnpinned={handleOpenCreateUnpinned}
          />
        )}

        {activeTab === 'map' && mapMode === 'world' && (
          <WorldMapCanvas
            missions={missions}
            selectedMissionId={selectedMissionId}
            homeCoords={settings.homeCoords}
            worldMapStyle={settings.worldMapStyle}
            isDropPinMode={isDropPinMode}
            movingMission={movingMission}
            appreciationName={settings.appreciationName}
            customRoomNames={settings.customRoomNames}
            playerMode={settings.playerMode}
            busyMissionId={busyMissionId}
            busySubMissionId={busySubMissionId}
            homeMissionCount={homeMissionCount}
            onSwitchToHome={() => {
              playUiTick(settings.soundEnabled);
              setSelectedMissionId(null);
              setIsDropPinMode(false);
              setMapMode('home');
            }}
            onSelectMission={(id) => {
              if (id) playUiTick(settings.soundEnabled);
              setSelectedMissionId(id);
            }}
            onDropWorldPin={handleDropWorldPin}
            onFinishMoveWorldPin={handleFinishMoveWorldPin}
            onCancelTargeting={() => {
              setIsDropPinMode(false);
              setMovingMission(null);
            }}
            onCompleteMission={handleCompleteMission}
            onToggleSubMission={handleToggleSubMission}
            onAddSubMission={handleAddSubMission}
            onDeleteSubMission={handleDeleteSubMission}
            onEditMission={(m) => {
              setEditingMission(m);
              setPendingDropCoords(null);
              setPendingWorldLoc(null);
              setMissionModalOpen(true);
            }}
            onStartMoveToHome={handleStartPinToHome}
            onStartMoveToWorld={handleStartPinToWorld}
            onUnpinMission={handleUnpinMission}
            onDeleteMission={handleDeleteMission}
            onCreateUnpinned={handleOpenCreateUnpinned}
            onUpdateHomeCoords={handleUpdateHomeCoords}
            onToggleWorldMapStyle={() =>
              setSettings((prev) => ({
                ...prev,
                worldMapStyle: prev.worldMapStyle === 'vice' ? 'classic' : 'vice',
              }))
            }
          />
        )}

        {activeTab === 'brief' && (
          <BriefView
            missions={missions}
            appreciationName={settings.appreciationName}
            customRoomNames={settings.customRoomNames}
            playerMode={settings.playerMode}
            busyMissionId={busyMissionId}
            busySubMissionId={busySubMissionId}
            onLocateOnMap={handleLocateOnMap}
            onPinToHome={handleStartPinToHome}
            onPinToWorld={handleStartPinToWorld}
            onUnpin={handleUnpinMission}
            onComplete={handleCompleteMission}
            onToggleSubMission={handleToggleSubMission}
            onAddSubMission={handleAddSubMission}
            onDeleteSubMission={handleDeleteSubMission}
            onEdit={(m) => {
              setEditingMission(m);
              setPendingDropCoords(null);
              setPendingWorldLoc(null);
              setMissionModalOpen(true);
            }}
            onDelete={handleDeleteMission}
            onCreateNew={() => {
              setEditingMission(null);
              setPendingDropCoords(null);
              setPendingWorldLoc(null);
              setInitialModalKind('home');
              setMissionModalOpen(true);
            }}
            onCreateUnpinned={handleOpenCreateUnpinned}
          />
        )}

        {activeTab === 'progress' && (
          <ProgressView
            missions={missions}
            completedLog={completedLog}
            customRoomNames={settings.customRoomNames}
            onReopenMission={handleReopenMission}
            onClearHistory={() => setCompletedLog([])}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <MobileBottomNav
        activeTab={activeTab}
        activeCount={activeMissions.length}
        onChangeTab={(tab) => {
          playUiTick(settings.soundEnabled);
          setActiveTab(tab);
          setIsDropPinMode(false);
          setMovingMission(null);
        }}
      />

      {/* Modals */}
      <MissionModal
        isOpen={missionModalOpen}
        editingMission={editingMission}
        initialLocationKind={initialModalKind}
        initialRoomId={pendingDropCoords?.roomId}
        initialWorldLocation={pendingWorldLoc}
        homeCoords={settings.homeCoords}
        projects={projects}
        defaultProjectId={settings.selectedProjectId}
        isTodoistConnected={isTodoistLive}
        customRoomNames={settings.customRoomNames}
        appreciationName={settings.appreciationName}
        isSaving={isSavingModal}
        onClose={() => {
          setMissionModalOpen(false);
          setEditingMission(null);
          setPendingDropCoords(null);
          setPendingWorldLoc(null);
          setInitialModalKind(undefined);
        }}
        onSubmit={handleSaveMission}
      />

      <TodoistModal
        isOpen={todoistModalOpen}
        settings={settings}
        projects={projects}
        isConnected={isTodoistLive}
        isSyncing={isSyncing}
        syncError={syncError}
        syncedCount={todoistMissions.length}
        onClose={() => setTodoistModalOpen(false)}
        onConnectAndSync={async (
          token,
          projectId,
          autoTag,
          appreciationName,
          customRoomNames
        ) => {
          setSettings((prev) => ({
            ...prev,
            todoistToken: token,
            selectedProjectId: projectId,
            autoTagRoomLabel: autoTag,
            appreciationName,
            customRoomNames,
          }));
          const ok = await syncFromTodoist(token, projectId, pinOverrides, customRoomNames);
          if (ok) setTodoistModalOpen(false);
        }}
        onSavePreferencesOnly={(
          appreciationName,
          autoTag,
          selectedProjectId,
          customRoomNames
        ) => {
          setSettings((prev) => ({
            ...prev,
            appreciationName,
            autoTagRoomLabel: autoTag,
            selectedProjectId,
            customRoomNames,
          }));
          showToast('Settings saved', 'success');
        }}
        onDisconnect={() => {
          setSettings((prev) => ({ ...prev, todoistToken: '', selectedProjectId: '' }));
          setIsTodoistVerified(false);
          setProjects([]);
          setSections([]);
          setTodoistMissions([]);
          setSyncError(null);
          showToast('Disconnected from Todoist — switched to Demo Mode', 'info');
        }}
        onResetDemo={() => {
          setLocalMissions(INITIAL_DEMO_MISSIONS);
          setSelectedMissionId(null);
          showToast('Demo missions restored', 'info');
        }}
      />

      <ShareModal
        isOpen={shareModalOpen}
        missions={missions}
        appreciationName={settings.appreciationName}
        onUpdateAppreciationName={(name) =>
          setSettings((prev) => ({ ...prev, appreciationName: name }))
        }
        onEnterPlayerMode={() => {
          setSettings((prev) => ({ ...prev, playerMode: true }));
          setActiveTab('map');
          showToast('Player Mode active — complete missions on the map!', 'info');
        }}
        onClose={() => setShareModalOpen(false)}
      />

      {/* Full-Screen GTA VI "MISSION PASSED!" Overlay */}
      <MissionPassedOverlay
        data={passedBanner}
        onDismiss={() => setPassedBanner(null)}
      />

      {/* Subtle GTA Toast Notification */}
      {toast && (
        <div className="fixed bottom-16 md:bottom-5 left-1/2 -translate-x-1/2 z-[600] px-4 py-2.5 bg-[#1b2136]/96 border border-white/15 shadow-2xl flex items-center gap-2.5 animate-pin-drop">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{
              backgroundColor:
                toast.tone === 'error'
                  ? '#fb7185'
                  : toast.tone === 'success'
                  ? '#38d9c0'
                  : '#f46ea7',
            }}
          />
          <span className="text-xs font-mono-hud text-white">{toast.message}</span>
        </div>
      )}
    </div>
  );
}

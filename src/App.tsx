import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { INITIAL_DEMO_MISSIONS } from './data/demoMissions';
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
  LocalPinOverride,
  Mission,
  TodoistProject,
  TodoistSection,
} from './types/mission';
import { getNextPinSlot, mapTodoistTasksToMissions } from './utils/roomMatcher';
import { decodeMissionPack } from './utils/sharePack';
import { playMissionPassed, playPinDrop, playUiTick } from './utils/sound';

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
          showToast(`Synced ${mapped.length} live Todoist missions`, 'success');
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

  // Auto-sync on mount if token is already saved (and not in shared pack link)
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

  const activeMissions = useMemo(
    () => missions.filter((m) => !m.isCompleted),
    [missions]
  );

  const totalHeartsEarned = useMemo(
    () => completedLog.reduce((sum, item) => sum + item.hearts, 0),
    [completedLog]
  );

  // Drop new pin directly on map room
  const handleDropNewPin = (roomId: string, x: number, y: number) => {
    playPinDrop(settings.soundEnabled);
    setIsDropPinMode(false);
    setPendingDropCoords({ roomId, x, y });
    setEditingMission(null);
    setMissionModalOpen(true);
  };

  // Finish moving / pinning an existing mission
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
      roomId,
      x,
      y,
      hearts: mission.hearts,
      icon: mission.icon,
      appreciationNote: mission.appreciationNote,
    };

    const updatedOverrides = {
      ...pinOverrides,
      [mission.id]: nextOverride,
    };
    setPinOverrides(updatedOverrides);

    if (isTodoistLive && mission.todoistId) {
      // Optimistically update in UI
      setTodoistMissions((prev) =>
        prev.map((m) => (m.id === mission.id ? { ...m, roomId, x, y } : m))
      );
      setSelectedMissionId(mission.id);
      showToast(
        `Pinned to ${getRoomName(roomId, settings.customRoomNames)}`,
        'success'
      );

      // Optionally update Todoist room label cleanly
      if (settings.autoTagRoomLabel) {
        const otherLabels = mission.labels.filter((l) => !ROOM_BY_ID[l.toLowerCase()]);
        const nextLabels = Array.from(new Set([...otherLabels, roomId]));
        try {
          await updateTodoistTask(settings.todoistToken, mission.todoistId, {
            labels: nextLabels,
          });
          setTodoistMissions((prev) =>
            prev.map((m) => (m.id === mission.id ? { ...m, labels: nextLabels } : m))
          );
        } catch {
          // Local pin still saved even if label update fails
        }
      }
    } else {
      setLocalMissions((prev) =>
        prev.map((m) => (m.id === mission.id ? { ...m, roomId, x, y } : m))
      );
      setSelectedMissionId(mission.id);
      showToast(
        `Moved pin to ${getRoomName(roomId, settings.customRoomNames)}`,
        'success'
      );
    }
  };

  // Submit Create or Edit Mission Modal
  const handleSaveMission = async (values: MissionFormValues) => {
    setIsSavingModal(true);
    try {
      const targetRoomId = values.roomId;
      const countInRoom = activeMissions.filter((m) => m.roomId === targetRoomId).length;
      const coords =
        pendingDropCoords && pendingDropCoords.roomId === targetRoomId
          ? { x: pendingDropCoords.x, y: pendingDropCoords.y }
          : editingMission &&
            editingMission.roomId === targetRoomId &&
            editingMission.x !== undefined &&
            editingMission.y !== undefined
          ? { x: editingMission.x, y: editingMission.y }
          : getNextPinSlot(targetRoomId, countInRoom);

      if (editingMission) {
        // ---- UPDATE EXISTING MISSION ----
        const nextOverride: LocalPinOverride = {
          roomId: targetRoomId,
          x: coords.x,
          y: coords.y,
          hearts: values.hearts,
          icon: values.icon,
          appreciationNote: values.appreciationNote || undefined,
        };
        setPinOverrides((prev) => ({ ...prev, [editingMission.id]: nextOverride }));

        if (isTodoistLive && editingMission.todoistId) {
          const baseLabels = editingMission.labels.filter((l) => !ROOM_BY_ID[l.toLowerCase()]);
          const nextLabels = settings.autoTagRoomLabel
            ? Array.from(new Set([...baseLabels, targetRoomId]))
            : editingMission.labels;

          await updateTodoistTask(settings.todoistToken, editingMission.todoistId, {
            content: values.title,
            description: values.description,
            priority: values.priority,
            due_string: values.dueString || undefined,
            labels: nextLabels,
          });

          setTodoistMissions((prev) =>
            prev.map((m) =>
              m.id === editingMission.id
                ? {
                    ...m,
                    title: values.title,
                    description: values.description,
                    roomId: targetRoomId,
                    x: coords.x,
                    y: coords.y,
                    hearts: values.hearts,
                    priority: values.priority,
                    icon: values.icon,
                    dueString: values.dueString || m.dueString,
                    labels: nextLabels,
                    appreciationNote: values.appreciationNote || undefined,
                  }
                : m
            )
          );
          showToast('Mission updated in Todoist', 'success');
        } else {
          setLocalMissions((prev) =>
            prev.map((m) =>
              m.id === editingMission.id
                ? {
                    ...m,
                    title: values.title,
                    description: values.description,
                    roomId: targetRoomId,
                    x: coords.x,
                    y: coords.y,
                    hearts: values.hearts,
                    priority: values.priority,
                    icon: values.icon,
                    dueString: values.dueString || undefined,
                    labels: [targetRoomId],
                    appreciationNote: values.appreciationNote || undefined,
                  }
                : m
            )
          );
          showToast('Mission updated', 'success');
        }
      } else {
        // ---- CREATE NEW MISSION ----
        if (isTodoistLive) {
          const labels = settings.autoTagRoomLabel ? [targetRoomId] : [];
          const created = await createTodoistTask(settings.todoistToken, {
            content: values.title,
            description: values.description,
            project_id: values.projectId || settings.selectedProjectId || undefined,
            priority: values.priority,
            due_string: values.dueString || undefined,
            labels,
          });

          const nextOverride: LocalPinOverride = {
            roomId: targetRoomId,
            x: coords.x,
            y: coords.y,
            hearts: values.hearts,
            icon: values.icon,
            appreciationNote: values.appreciationNote || undefined,
          };
          const updatedOverrides = { ...pinOverrides, [created.id]: nextOverride };
          setPinOverrides(updatedOverrides);

          const projectName = projects.find((p) => p.id === created.project_id)?.name;
          const newMission: Mission = {
            id: created.id,
            todoistId: created.id,
            todoistUrl: created.url || `https://app.todoist.com/app/task/${created.id}`,
            projectId: created.project_id,
            projectName,
            title: created.content,
            description: created.description || values.description,
            roomId: targetRoomId,
            x: coords.x,
            y: coords.y,
            hearts: values.hearts,
            priority: values.priority,
            icon: values.icon,
            labels: created.labels || labels,
            dueString: created.due?.string || values.dueString || undefined,
            dueDate: created.due?.date,
            isCompleted: false,
            createdAt: created.added_at || new Date().toISOString(),
            appreciationNote: values.appreciationNote || undefined,
          };

          setTodoistMissions((prev) => [newMission, ...prev]);
          setSelectedMissionId(newMission.id);
          playPinDrop(settings.soundEnabled);
          showToast('Mission created & synced to Todoist!', 'success');
        } else {
          const id = `local-${Date.now()}`;
          const newMission: Mission = {
            id,
            title: values.title,
            description: values.description,
            roomId: targetRoomId,
            x: coords.x,
            y: coords.y,
            hearts: values.hearts,
            priority: values.priority,
            icon: values.icon,
            labels: [targetRoomId],
            dueString: values.dueString || undefined,
            isCompleted: false,
            createdAt: new Date().toISOString(),
            appreciationNote: values.appreciationNote || undefined,
          };
          setLocalMissions((prev) => [newMission, ...prev]);
          setSelectedMissionId(id);
          playPinDrop(settings.soundEnabled);
          showToast(
            `Mission pinned to ${getRoomName(targetRoomId, settings.customRoomNames)}`,
            'success'
          );
        }
      }

      setMissionModalOpen(false);
      setEditingMission(null);
      setPendingDropCoords(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save mission', 'error');
    } finally {
      setIsSavingModal(false);
    }
  };

  // Complete Mission -> triggers iconic MISSION PASSED! celebration & closes in Todoist
  const handleCompleteMission = async (mission: Mission) => {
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
          hearts: mission.hearts,
          completedAt: new Date().toISOString(),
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
        await syncFromTodoist(settings.todoistToken, settings.selectedProjectId, undefined, undefined, true);
        showToast('Reopened task in Todoist', 'success');
      } else {
        setLocalMissions((prev) => {
          const exists = prev.some((m) => m.id === entry.id);
          if (exists) {
            return prev.map((m) =>
              m.id === entry.id ? { ...m, isCompleted: false, completedAt: undefined } : m
            );
          }
          const slot = entry.roomId ? getNextPinSlot(entry.roomId, 0) : { x: 350, y: 420 };
          return [
            {
              id: entry.id,
              title: entry.title,
              description: '',
              roomId: entry.roomId,
              x: slot.x,
              y: slot.y,
              hearts: entry.hearts,
              priority: 2,
              icon: entry.roomId && ROOM_BY_ID[entry.roomId] ? ROOM_BY_ID[entry.roomId].defaultIcon : 'sparkles',
              labels: entry.roomId ? [entry.roomId] : [],
              isCompleted: false,
              createdAt: new Date().toISOString(),
            },
            ...prev,
          ];
        });
        setCompletedLog((prev) =>
          prev.filter((e) => !(e.id === entry.id && e.completedAt === entry.completedAt))
        );
        showToast('Mission restored to map', 'info');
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
      if (selectedMissionId === mission.id) setSelectedMissionId(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete task', 'error');
    } finally {
      setBusyMissionId(null);
    }
  };

  // Locate a mission from Brief tab directly onto Map & focus its floor!
  const handleLocateOnMap = (mission: Mission) => {
    playUiTick(settings.soundEnabled);
    setActiveTab('map');
    setSelectedMissionId(mission.id);
    if (mission.roomId && ROOM_BY_ID[mission.roomId]) {
      const floor = ROOM_BY_ID[mission.roomId].floor;
      if (floor === 'detached') setActiveFocus('garage');
      else if (floor === 'first') setActiveFocus('first');
      else if (floor === 'ground') setActiveFocus('ground');
      else setActiveFocus('overview');
    }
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
        {activeTab === 'map' && (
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
            onEditMission={(m) => {
              setEditingMission(m);
              setPendingDropCoords(null);
              setMissionModalOpen(true);
            }}
            onStartMoveMission={(m) => {
              playUiTick(settings.soundEnabled);
              setSelectedMissionId(null);
              setIsDropPinMode(false);
              setMovingMission(m);
            }}
            onDeleteMission={handleDeleteMission}
          />
        )}

        {activeTab === 'brief' && (
          <BriefView
            missions={missions}
            appreciationName={settings.appreciationName}
            customRoomNames={settings.customRoomNames}
            playerMode={settings.playerMode}
            busyMissionId={busyMissionId}
            onLocateOnMap={handleLocateOnMap}
            onPinUnassigned={(m) => {
              setActiveTab('map');
              setSelectedMissionId(null);
              setMovingMission(m);
            }}
            onComplete={handleCompleteMission}
            onEdit={(m) => {
              setEditingMission(m);
              setPendingDropCoords(null);
              setMissionModalOpen(true);
            }}
            onDelete={handleDeleteMission}
            onCreateNew={() => {
              setEditingMission(null);
              setPendingDropCoords(null);
              setMissionModalOpen(true);
            }}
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
        initialRoomId={pendingDropCoords?.roomId}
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
          showToast('Demo home missions restored', 'info');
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
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 bg-[#1b2136]/96 border border-white/15 shadow-2xl flex items-center gap-2.5 animate-pin-drop">
          <span
            className="w-2 h-2 rounded-full"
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

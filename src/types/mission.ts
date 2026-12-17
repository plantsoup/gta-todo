export type FloorLevel = 'ground' | 'first' | 'detached' | 'exterior';

export type CameraFocus = 'overview' | 'ground' | 'first' | 'garage';

export type MapMode = 'home' | 'world';

export type LocationKind = 'home' | 'world' | 'unpinned';

export type ActiveTab = 'map' | 'brief' | 'progress';

export type MissionIconKey =
  | 'sparkles'
  | 'utensils'
  | 'monitor'
  | 'shirt'
  | 'droplets'
  | 'sofa'
  | 'bed'
  | 'wrench'
  | 'leaf'
  | 'shopping'
  | 'coffee'
  | 'package'
  | 'flame'
  | 'heart';

export interface WorldLocation {
  lat: number;
  lng: number;
  placeName?: string;
}

export interface RoomDef {
  id: string;
  defaultName: string;
  shortCode: string;
  floor: FloorLevel;
  subtitle?: string;
  /** Primary SVG bounding box for hit-testing & focus */
  bounds: { x: number; y: number; w: number; h: number };
  /** Default pin anchor & neat spread slots inside this room */
  pinSlots: Array<{ x: number; y: number }>;
  fill: string;
  hoverFill: string;
  accent: string;
  defaultIcon: MissionIconKey;
  /** Labels (lowercase) that map Todoist tasks directly to this room */
  todoistLabelAliases: string[];
  /** Keywords matched in task title/description when no label/section matches */
  keywords: string[];
}

export interface SubMission {
  id: string;
  /** If synced with Todoist, this equals the Todoist subtask ID */
  todoistId?: string;
  title: string;
  isCompleted: boolean;
  completedAt?: string;
}

export interface SubMissionStats {
  total: number;
  completed: number;
  remaining: number;
  hasSubMissions: boolean;
  canCompleteMain: boolean;
  percent: number;
}

export interface Mission {
  id: string;
  /** If synced with Todoist, this equals the Todoist task ID */
  todoistId?: string;
  todoistUrl?: string;
  projectId?: string;
  projectName?: string;
  sectionName?: string;
  title: string;
  description: string;
  /** Room ID on the Home Blueprint, or null if outside/unpinned */
  roomId: string | null;
  /** SVG map coordinates (when placed on the Home Blueprint) */
  x?: number;
  y?: number;
  /** Real-world OpenStreetMap coordinates (when placed on the Outside Map) */
  worldLocation?: WorldLocation | null;
  /** 1..3 pink hearts reward */
  hearts: 1 | 2 | 3;
  /** Todoist API priority: 4 = P1 (urgent), 3 = P2, 2 = P3, 1 = P4 (normal) */
  priority: 1 | 2 | 3 | 4;
  icon: MissionIconKey;
  labels: string[];
  dueString?: string;
  dueDate?: string;
  isRecurring?: boolean;
  isCompleted: boolean;
  completedAt?: string;
  createdAt: string;
  /** Custom flavor override like "Sarah will appreciate this" */
  appreciationNote?: string;
  /** Sub-missions that must all be completed before closing the main mission */
  subMissions?: SubMission[];
}

export interface LocalPinOverride {
  mode?: LocationKind;
  roomId?: string | null;
  x?: number;
  y?: number;
  worldLocation?: WorldLocation | null;
  hearts?: 1 | 2 | 3;
  icon?: MissionIconKey;
  appreciationNote?: string;
  /** Completed Todoist subtasks remembered locally across syncs while parent remains open */
  completedSubMissions?: SubMission[];
}

export interface CompletedLogEntry {
  id: string;
  todoistId?: string;
  title: string;
  roomId: string | null;
  placeName?: string;
  hearts: 1 | 2 | 3;
  completedAt: string;
  subMissionCount?: number;
  subMissions?: SubMission[];
}

export interface TodoistProject {
  id: string;
  name: string;
  color?: string;
  is_inbox_project?: boolean;
}

export interface TodoistSection {
  id: string;
  project_id: string;
  name: string;
}

export interface TodoistLabel {
  id: string;
  name: string;
  color?: string;
}

export interface TodoistTask {
  id: string;
  project_id: string;
  section_id?: string | null;
  parent_id?: string | null;
  child_order?: number;
  order?: number;
  content: string;
  description: string;
  is_completed?: boolean;
  checked?: boolean;
  labels: string[];
  priority: 1 | 2 | 3 | 4;
  due?: {
    date: string;
    string: string;
    is_recurring?: boolean;
    datetime?: string | null;
  } | null;
  url?: string;
  added_at?: string;
  created_at?: string;
}

export interface HomeBaseCoords {
  lat: number;
  lng: number;
  label: string;
}

export interface AppSettings {
  todoistToken: string;
  selectedProjectId: string; // '' = all projects
  autoTagRoomLabel: boolean;
  appreciationName: string; // e.g. "Home HQ" or partner's name
  soundEnabled: boolean;
  playerMode: boolean;
  customRoomNames: Record<string, string>;
  homeCoords: HomeBaseCoords;
  worldMapStyle: 'vice' | 'classic';
}

export function getMissionLocationKind(mission: Mission): LocationKind {
  if (mission.worldLocation) return 'world';
  if (mission.roomId !== null && mission.x !== undefined && mission.y !== undefined) {
    return 'home';
  }
  return 'unpinned';
}

export function getSubMissionStats(mission: Mission): SubMissionStats {
  const subs = mission.subMissions ?? [];
  const total = subs.length;
  const completed = subs.filter((s) => s.isCompleted).length;
  const remaining = total - completed;
  return {
    total,
    completed,
    remaining,
    hasSubMissions: total > 0,
    canCompleteMain: remaining === 0,
    percent: total === 0 ? 100 : Math.round((completed / total) * 100),
  };
}

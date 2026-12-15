export type FloorLevel = 'ground' | 'first' | 'detached' | 'exterior';

export type CameraFocus = 'overview' | 'ground' | 'first' | 'garage';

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
  /** Room ID or null if unassigned in the intel tray */
  roomId: string | null;
  /** SVG map coordinates (when placed on the map) */
  x?: number;
  y?: number;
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
}

export interface LocalPinOverride {
  roomId: string;
  x: number;
  y: number;
  hearts?: 1 | 2 | 3;
  icon?: MissionIconKey;
  appreciationNote?: string;
}

export interface CompletedLogEntry {
  id: string;
  todoistId?: string;
  title: string;
  roomId: string | null;
  hearts: 1 | 2 | 3;
  completedAt: string;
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

export interface AppSettings {
  todoistToken: string;
  selectedProjectId: string; // '' = all projects
  autoTagRoomLabel: boolean;
  appreciationName: string; // e.g. "Home HQ" or partner's name
  soundEnabled: boolean;
  playerMode: boolean;
  customRoomNames: Record<string, string>;
}

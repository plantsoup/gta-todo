import { ROOMS, ROOM_BY_ID } from '../data/floorplan';
import {
  LocalPinOverride,
  Mission,
  MissionIconKey,
  SubMission,
  TodoistProject,
  TodoistSection,
  TodoistTask,
} from '../types/mission';

function normalize(text: string): string {
  return text.toLowerCase().replace(/[_-]+/g, ' ').trim();
}

/**
 * Determine which room a Todoist task belongs to via:
 * 1. Saved local pin override
 * 2. Matching Todoist label
 * 3. Matching Todoist section name
 * 4. Smart keyword scanning on title + description
 */
export function inferRoomForTask(
  task: TodoistTask,
  sectionName?: string,
  customRoomNames?: Record<string, string>
): string | null {
  const lowerLabels = (task.labels || []).map((l) => l.toLowerCase().trim());

  // 1. Direct label match
  for (const room of ROOMS) {
    for (const label of lowerLabels) {
      if (
        label === room.id ||
        room.todoistLabelAliases.includes(label) ||
        normalize(label) === normalize(room.defaultName)
      ) {
        return room.id;
      }
    }
  }

  // 2. Section name match
  if (sectionName) {
    const normSec = normalize(sectionName);
    for (const room of ROOMS) {
      const customName = customRoomNames?.[room.id];
      if (
        normSec === normalize(room.defaultName) ||
        (customName && normSec === normalize(customName)) ||
        room.todoistLabelAliases.some((a) => normalize(a) === normSec) ||
        normSec.includes(normalize(room.defaultName))
      ) {
        return room.id;
      }
    }
  }

  // 3. Keyword match (prioritizing multi-word / specific phrases first)
  const haystack = ` ${normalize(task.content)} ${normalize(task.description || '')} `;

  // Check custom room names first
  if (customRoomNames) {
    for (const [roomId, customName] of Object.entries(customRoomNames)) {
      if (customName?.trim() && haystack.includes(` ${normalize(customName)} `)) {
        return roomId;
      }
    }
  }

  let bestRoom: string | null = null;
  let bestScore = 0;

  for (const room of ROOMS) {
    let score = 0;
    for (const kw of room.keywords) {
      const nkw = normalize(kw);
      if (haystack.includes(nkw)) {
        // Multi-word matches get higher confidence
        score += nkw.includes(' ') ? 3 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestRoom = room.id;
    }
  }

  return bestRoom;
}

export function heartsFromPriority(priority: 1 | 2 | 3 | 4): 1 | 2 | 3 {
  if (priority >= 4) return 3;
  if (priority === 3) return 2;
  return 1;
}

export function iconForMission(roomId: string | null, text: string): MissionIconKey {
  const lower = text.toLowerCase();
  if (lower.includes('coffee') || lower.includes('tea') || lower.includes('brew')) return 'coffee';
  if (lower.includes('shop') || lower.includes('grocer') || lower.includes('buy') || lower.includes('milk'))
    return 'shopping';
  if (lower.includes('fix') || lower.includes('repair') || lower.includes('drill') || lower.includes('tool'))
    return 'wrench';
  if (lower.includes('wash') || lower.includes('laundry') || lower.includes('dryer') || lower.includes('clothes'))
    return 'shirt';
  if (lower.includes('desk') || lower.includes('code') || lower.includes('pc') || lower.includes('email'))
    return 'monitor';
  if (lower.includes('flower') || lower.includes('date') || lower.includes('anniversary') || lower.includes('love'))
    return 'heart';
  if (lower.includes('bin') || lower.includes('lawn') || lower.includes('plant') || lower.includes('garden'))
    return 'leaf';
  if (roomId && ROOM_BY_ID[roomId]) {
    return ROOM_BY_ID[roomId].defaultIcon;
  }
  return 'sparkles';
}

/**
 * Pick a neat, non-overlapping coordinate inside a room based on how many pins are already in it.
 */
export function getNextPinSlot(
  roomId: string,
  existingCountInRoom: number
): { x: number; y: number } {
  const room = ROOM_BY_ID[roomId];
  if (!room) return { x: 350, y: 420 };

  if (existingCountInRoom < room.pinSlots.length) {
    return room.pinSlots[existingCountInRoom];
  }

  // Spread in a tiny spiral around center while staying inside room bounds
  const base = room.pinSlots[0];
  const idx = existingCountInRoom - room.pinSlots.length + 1;
  const angle = idx * 2.39996; // golden angle
  const radius = Math.min(28 + idx * 6, Math.min(room.bounds.w, room.bounds.h) * 0.34);
  const pad = 22;
  const x = Math.max(
    room.bounds.x + pad,
    Math.min(room.bounds.x + room.bounds.w - pad, base.x + Math.cos(angle) * radius)
  );
  const y = Math.max(
    room.bounds.y + pad,
    Math.min(room.bounds.y + room.bounds.h - pad, base.y + Math.sin(angle) * radius)
  );
  return { x: Math.round(x), y: Math.round(y) };
}

/**
 * Find which room contains a given SVG coordinate (x, y).
 * Checks smaller/overlapping rooms first (e.g. under-stairs store before kitchen-diner).
 */
export function findRoomAtPoint(x: number, y: number): string | null {
  // Sort by area ascending so nested/carved-out rooms (like store-ground) win hit-tests
  const sorted = [...ROOMS].sort(
    (a, b) => a.bounds.w * a.bounds.h - b.bounds.w * b.bounds.h
  );
  for (const room of sorted) {
    const b = room.bounds;
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      return room.id;
    }
  }
  return null;
}

/**
 * Convert Todoist tasks into interactive Mission objects with pin positions.
 * Todoist subtasks (tasks whose parent_id resolves to an active fetched task)
 * are attached as SubMissions on their root parent mission.
 */
export function mapTodoistTasksToMissions(
  tasks: TodoistTask[],
  projects: TodoistProject[],
  sections: TodoistSection[],
  overrides: Record<string, LocalPinOverride>,
  customRoomNames?: Record<string, string>
): Mission[] {
  const projectMap = new Map(projects.map((p) => [p.id, p.name]));
  const sectionMap = new Map(sections.map((s) => [s.id, s.name]));
  const roomOccupancy: Record<string, number> = {};

  // Separate top-level tasks from Todoist subtasks (walking up nested parent chains)
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const rootTasks: TodoistTask[] = [];
  const subtasksByRootId = new Map<string, TodoistTask[]>();

  for (const task of tasks) {
    let cursor = task;
    const seen = new Set<string>([task.id]);
    while (cursor.parent_id && taskById.has(cursor.parent_id) && !seen.has(cursor.parent_id)) {
      seen.add(cursor.parent_id);
      cursor = taskById.get(cursor.parent_id)!;
    }

    if (cursor.id !== task.id) {
      const list = subtasksByRootId.get(cursor.id) || [];
      list.push(task);
      subtasksByRootId.set(cursor.id, list);
    } else {
      rootTasks.push(task);
    }
  }

  const buildSubMissions = (parentId: string, override?: LocalPinOverride): SubMission[] | undefined => {
    const activeTodoistSubs = (subtasksByRootId.get(parentId) || [])
      .slice()
      .sort((a, b) => (a.child_order ?? a.order ?? 0) - (b.child_order ?? b.order ?? 0))
      .map<SubMission>((sub) => ({
        id: sub.id,
        todoistId: sub.id,
        title: sub.content,
        isCompleted: Boolean(sub.is_completed || sub.checked),
      }));

    const activeIds = new Set(activeTodoistSubs.map((s) => s.todoistId || s.id));
    const rememberedCompleted = (override?.completedSubMissions || []).filter(
      (s) => s.isCompleted && !activeIds.has(s.todoistId || s.id)
    );

    const combined = [...activeTodoistSubs, ...rememberedCompleted];
    return combined.length > 0 ? combined : undefined;
  };

  return rootTasks.map((task) => {
    const override = overrides[task.id];
    const sectionName = task.section_id ? sectionMap.get(task.section_id) : undefined;
    const priority = (task.priority || 1) as 1 | 2 | 3 | 4;
    const subMissions = buildSubMissions(task.id, override);

    // Respect explicit user overrides: unpinned, outside (world), or pinned room
    if (override?.mode === 'unpinned') {
      return {
        id: task.id,
        todoistId: task.id,
        todoistUrl: task.url || `https://app.todoist.com/app/task/${task.id}`,
        projectId: task.project_id,
        projectName: projectMap.get(task.project_id),
        sectionName,
        title: task.content,
        description: task.description || '',
        roomId: null,
        worldLocation: null,
        hearts: override.hearts ?? heartsFromPriority(priority),
        priority,
        icon: override.icon ?? iconForMission(null, `${task.content} ${task.description || ''}`),
        labels: task.labels || [],
        dueString: task.due?.string,
        dueDate: task.due?.date,
        isRecurring: task.due?.is_recurring,
        isCompleted: Boolean(task.is_completed || task.checked),
        createdAt: task.added_at || task.created_at || new Date().toISOString(),
        appreciationNote: override.appreciationNote,
        subMissions,
      };
    }

    if (override?.mode === 'world' && override.worldLocation) {
      return {
        id: task.id,
        todoistId: task.id,
        todoistUrl: task.url || `https://app.todoist.com/app/task/${task.id}`,
        projectId: task.project_id,
        projectName: projectMap.get(task.project_id),
        sectionName,
        title: task.content,
        description: task.description || '',
        roomId: null,
        worldLocation: override.worldLocation,
        hearts: override.hearts ?? heartsFromPriority(priority),
        priority,
        icon: override.icon ?? iconForMission(null, `${task.content} ${task.description || ''}`),
        labels: task.labels || [],
        dueString: task.due?.string,
        dueDate: task.due?.date,
        isRecurring: task.due?.is_recurring,
        isCompleted: Boolean(task.is_completed || task.checked),
        createdAt: task.added_at || task.created_at || new Date().toISOString(),
        appreciationNote: override.appreciationNote,
        subMissions,
      };
    }

    const roomId = override?.roomId ?? inferRoomForTask(task, sectionName, customRoomNames);

    let x = override?.x;
    let y = override?.y;

    if (roomId && (x === undefined || y === undefined)) {
      const idx = roomOccupancy[roomId] ?? 0;
      roomOccupancy[roomId] = idx + 1;
      const slot = getNextPinSlot(roomId, idx);
      x = slot.x;
      y = slot.y;
    } else if (roomId) {
      roomOccupancy[roomId] = (roomOccupancy[roomId] ?? 0) + 1;
    }

    return {
      id: task.id,
      todoistId: task.id,
      todoistUrl: task.url || `https://app.todoist.com/app/task/${task.id}`,
      projectId: task.project_id,
      projectName: projectMap.get(task.project_id),
      sectionName,
      title: task.content,
      description: task.description || '',
      roomId,
      x,
      y,
      worldLocation: null,
      hearts: override?.hearts ?? heartsFromPriority(priority),
      priority,
      icon: override?.icon ?? iconForMission(roomId, `${task.content} ${task.description || ''}`),
      labels: task.labels || [],
      dueString: task.due?.string,
      dueDate: task.due?.date,
      isRecurring: task.due?.is_recurring,
      isCompleted: Boolean(task.is_completed || task.checked),
      createdAt: task.added_at || task.created_at || new Date().toISOString(),
      appreciationNote: override?.appreciationNote,
      subMissions,
    };
  });
}

import {
  TodoistLabel,
  TodoistProject,
  TodoistSection,
  TodoistTask,
} from '../types/mission';

const TODOIST_API_BASE = 'https://api.todoist.com/api/v1';

interface PaginatedResponse<T> {
  results?: T[];
  next_cursor?: string | null;
}

async function todoistFetch<T>(
  token: string,
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token.trim()}`,
    ...(options.headers as Record<string, string> | undefined),
  };

  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${TODOIST_API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let errDetail = `${res.status} ${res.statusText}`;
    try {
      const text = await res.text();
      if (text) {
        const parsed = JSON.parse(text);
        errDetail = parsed.error || parsed.message || text;
      }
    } catch {
      // ignore parse errors
    }
    if (res.status === 401 || res.status === 403) {
      throw new Error('Invalid Todoist API token. Check Settings → Integrations → Developer.');
    }
    throw new Error(`Todoist API error: ${errDetail}`);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

async function fetchAllPages<T>(
  token: string,
  path: string,
  queryParams: Record<string, string | undefined> = {}
): Promise<T[]> {
  const all: T[] = [];
  let cursor: string | null | undefined = undefined;
  let guard = 0;

  while (guard < 25) {
    guard += 1;
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(queryParams)) {
      if (v) params.set(k, v);
    }
    if (cursor) params.set('cursor', cursor);

    const qs = params.toString();
    const url = qs ? `${path}?${qs}` : path;
    const data = await todoistFetch<PaginatedResponse<T> | T[]>(token, url);

    if (Array.isArray(data)) {
      all.push(...data);
      break;
    }

    if (Array.isArray(data?.results)) {
      all.push(...data.results);
    }

    cursor = data?.next_cursor;
    if (!cursor) break;
  }

  return all;
}

export async function fetchTodoistProjects(token: string): Promise<TodoistProject[]> {
  return fetchAllPages<TodoistProject>(token, '/projects');
}

export async function fetchTodoistSections(
  token: string,
  projectId?: string
): Promise<TodoistSection[]> {
  return fetchAllPages<TodoistSection>(token, '/sections', {
    project_id: projectId || undefined,
  });
}

export async function fetchTodoistLabels(token: string): Promise<TodoistLabel[]> {
  return fetchAllPages<TodoistLabel>(token, '/labels');
}

export async function fetchTodoistTasks(
  token: string,
  projectId?: string
): Promise<TodoistTask[]> {
  const tasks = await fetchAllPages<TodoistTask>(token, '/tasks', {
    project_id: projectId || undefined,
  });
  return tasks.filter((t) => !t.is_completed && !t.checked);
}

export interface CreateTodoistTaskInput {
  content: string;
  description?: string;
  project_id?: string;
  parent_id?: string;
  priority?: 1 | 2 | 3 | 4;
  due_string?: string;
  labels?: string[];
}

export async function createTodoistTask(
  token: string,
  input: CreateTodoistTaskInput
): Promise<TodoistTask> {
  const payload: Record<string, unknown> = {
    content: input.content,
  };
  if (input.description !== undefined) payload.description = input.description;
  if (input.parent_id) {
    payload.parent_id = input.parent_id;
  } else if (input.project_id) {
    payload.project_id = input.project_id;
  }
  if (input.priority) payload.priority = input.priority;
  if (input.due_string?.trim()) payload.due_string = input.due_string.trim();
  if (input.labels && input.labels.length > 0) payload.labels = input.labels;

  return todoistFetch<TodoistTask>(token, '/tasks', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export interface UpdateTodoistTaskInput {
  content?: string;
  description?: string;
  priority?: 1 | 2 | 3 | 4;
  due_string?: string;
  labels?: string[];
}

export async function updateTodoistTask(
  token: string,
  taskId: string,
  input: UpdateTodoistTaskInput
): Promise<TodoistTask> {
  const payload: Record<string, unknown> = {};
  if (input.content !== undefined) payload.content = input.content;
  if (input.description !== undefined) payload.description = input.description;
  if (input.priority !== undefined) payload.priority = input.priority;
  if (input.due_string !== undefined && input.due_string.trim()) {
    payload.due_string = input.due_string.trim();
  }
  if (input.labels !== undefined) payload.labels = input.labels;

  return todoistFetch<TodoistTask>(token, `/tasks/${encodeURIComponent(taskId)}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function closeTodoistTask(token: string, taskId: string): Promise<void> {
  await todoistFetch<void>(token, `/tasks/${encodeURIComponent(taskId)}/close`, {
    method: 'POST',
  });
}

export async function reopenTodoistTask(token: string, taskId: string): Promise<void> {
  await todoistFetch<void>(token, `/tasks/${encodeURIComponent(taskId)}/reopen`, {
    method: 'POST',
  });
}

export async function deleteTodoistTask(token: string, taskId: string): Promise<void> {
  await todoistFetch<void>(token, `/tasks/${encodeURIComponent(taskId)}`, {
    method: 'DELETE',
  });
}

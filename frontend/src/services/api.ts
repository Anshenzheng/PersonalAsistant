const BASE = '/api';

export async function fetchModels() {
  const r = await fetch(`${BASE}/models`);
  return r.json();
}

export async function createModel(data: any) {
  const r = await fetch(`${BASE}/models`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export async function updateModel(id: string, data: any) {
  const r = await fetch(`${BASE}/models/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export async function deleteModel(id: string) {
  const r = await fetch(`${BASE}/models/${id}`, { method: 'DELETE' });
  return r.json();
}

export async function fetchTasks() {
  const r = await fetch(`${BASE}/tasks`);
  return r.json();
}

/** 发送任务数据前，清理空字符串字段为 null */
function cleanTaskData(data: any) {
  return {
    name: data.name,
    query: data.query,
    schedule_type: data.schedule_type || 'daily',
    schedule_expr: data.schedule_expr || '09:00',
    status: data.status || 'active',
    model_id: data.model_id || null,
  };
}

export async function createTask(data: any) {
  const r = await fetch(`${BASE}/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cleanTaskData(data)),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export async function updateTask(id: string, data: any) {
  const r = await fetch(`${BASE}/tasks/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cleanTaskData(data)),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export async function deleteTask(id: string) {
  const r = await fetch(`${BASE}/tasks/${id}`, { method: 'DELETE' });
  return r.json();
}

export async function setTaskStatus(id: string, status: string) {
  const r = await fetch(`${BASE}/tasks/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export async function runTaskNow(id: string) {
  const r = await fetch(`${BASE}/tasks/${id}/run`, { method: 'POST' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export async function fetchResults(limit = 50) {
  const r = await fetch(`${BASE}/results?limit=${limit}`);
  return r.json();
}

export async function sendChat(messages: { role: string; content: string }[], modelId?: string) {
  const body: any = {
    messages: messages.map(m => ({ role: m.role, content: m.content })),
  };
  if (modelId) body.model_id = modelId;
  const r = await fetch(`${BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

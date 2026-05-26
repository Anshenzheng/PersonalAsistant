import type { ModelConfig, TaskConfig, ChatMessage } from '../types';

const BASE = '/api';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${url}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || 'Request failed');
  }
  return res.json();
}

// Models
export const getModels = () => request<ModelConfig[]>('/models');
export const createModel = (m: Partial<ModelConfig>) =>
  request<ModelConfig>('/models', { method: 'POST', body: JSON.stringify(m) });
export const updateModel = (id: string, m: Partial<ModelConfig>) =>
  request<ModelConfig>(`/models/${id}`, { method: 'PUT', body: JSON.stringify(m) });
export const deleteModel = (id: string) =>
  request<{ ok: boolean }>(`/models/${id}`, { method: 'DELETE' });

// Tasks
export const getTasks = () => request<TaskConfig[]>('/tasks');
export const createTask = (t: Partial<TaskConfig>) =>
  request<TaskConfig>('/tasks', { method: 'POST', body: JSON.stringify(t) });
export const updateTask = (id: string, t: Partial<TaskConfig>) =>
  request<TaskConfig>(`/tasks/${id}`, { method: 'PUT', body: JSON.stringify(t) });
export const deleteTask = (id: string) =>
  request<{ ok: boolean }>(`/tasks/${id}`, { method: 'DELETE' });
export const executeTask = (id: string) =>
  request<{ ok: boolean; message: string }>(`/tasks/${id}/execute`, { method: 'POST' });
export const pauseTask = (id: string) =>
  request<{ ok: boolean }>(`/tasks/${id}/pause`, { method: 'POST' });
export const resumeTask = (id: string) =>
  request<{ ok: boolean }>(`/tasks/${id}/resume`, { method: 'POST' });

// Chat
export const getMessages = (limit = 100) =>
  request<ChatMessage[]>(`/chat/messages?limit=${limit}`);
export const clearMessages = () =>
  request<{ ok: boolean }>('/chat/messages', { method: 'DELETE' });

export async function sendMessage(
  message: string,
  modelId: string | null,
  onChunk: (text: string) => void,
  onDone: () => void,
  onError: (err: string) => void,
) {
  try {
    const res = await fetch(`${BASE}/chat/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, model_id: modelId }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      onError(err.detail || 'Request failed');
      return;
    }
    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = JSON.parse(line.slice(6));
          if (data.content) onChunk(data.content);
          if (data.done) onDone();
        }
      }
    }
  } catch (e: any) {
    onError(e.message || 'Network error');
  }
}

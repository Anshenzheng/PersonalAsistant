import axios from 'axios';

const api = axios.create({ baseURL: '/api', timeout: 120000 });

// ---------- 模型 ----------
export const getModels = () => api.get('/models').then(r => r.data);
export const addModel = (data) => api.post('/models', data).then(r => r.data);
export const updateModel = (id, data) => api.put(`/models/${id}`, data).then(r => r.data);
export const deleteModel = (id) => api.delete(`/models/${id}`).then(r => r.data);
export const setDefaultModel = (id) => api.post(`/models/${id}/default`).then(r => r.data);

// ---------- 任务 ----------
export const getTasks = () => api.get('/tasks').then(r => r.data);
export const addTask = (data) => api.post('/tasks', data).then(r => r.data);
export const updateTask = (id, data) => api.put(`/tasks/${id}`, data).then(r => r.data);
export const deleteTask = (id) => api.delete(`/tasks/${id}`).then(r => r.data);
export const executeTask = (id) => api.post(`/tasks/${id}/execute`).then(r => r.data);
export const pauseTask = (id) => api.post(`/tasks/${id}/pause`).then(r => r.data);
export const resumeTask = (id) => api.post(`/tasks/${id}/resume`).then(r => r.data);

// ---------- 聊天 ----------
export const chat = (message, modelId) =>
  api.post('/chat', { message, model_id: modelId }).then(r => r.data);

// ---------- 结果 ----------
export const getResults = () => api.get('/results').then(r => r.data);
export const getResult = (taskId) => api.get(`/results/${taskId}`).then(r => r.data);

// ---------- 搜索 ----------
export const searchWeb = (keyword) => api.post('/search', { keyword }).then(r => r.data);

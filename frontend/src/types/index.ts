export interface ModelConfig {
  id: string;
  name: string;
  provider: string;
  model: string;
  api_key: string;
  base_url: string;
  temperature: number;
  max_tokens: number;
  is_default: boolean;
}

export interface TaskConfig {
  id: string;
  name: string;
  keyword: string;
  cron_hour: number;
  cron_minute: number;
  cron_days: string;
  model_id: string | null;
  status: 'active' | 'paused';
  prompt_template: string;
  created_at: number;
  last_run: number | null;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system' | 'task';
  content: string;
  timestamp: number;
  task_id?: string;
  task_name?: string;
}

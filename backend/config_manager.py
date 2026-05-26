"""Configuration manager for models and tasks.
Stores and loads local JSON config files."""

import json
import os
from dataclasses import dataclass, field, asdict

CONFIG_DIR = os.path.join(os.path.dirname(__file__), "config")
MODELS_FILE = os.path.join(CONFIG_DIR, "models.json")
TASKS_FILE = os.path.join(CONFIG_DIR, "tasks.json")


@dataclass
class ModelConfig:
    model_id: str
    name: str
    api_key: str
    base_url: str = "https://api.deepseek.com"
    model_name: str = "deepseek-chat"
    system_prompt: str = "你是一个有用的AI助手，擅长回答问题和整理信息。"
    temperature: float = 0.7
    max_tokens: int = 4096
    active: bool = False


@dataclass
class TaskConfig:
    task_id: str
    name: str
    search_keywords: list
    model_id: str | None = None
    schedule_type: str = "daily"
    cron_hour: int = 9
    cron_minute: int = 0
    cron_weekday: int = 0
    system_prompt: str = "请帮我整理以下主题的最新资讯，要求条理清晰，使用markdown格式。"
    active: bool = True
    last_run: str | None = None
    last_result: str | None = None
    histories: list = field(default_factory=list)


class ConfigManager:
    def __init__(self):
        os.makedirs(CONFIG_DIR, exist_ok=True)
        if not os.path.exists(MODELS_FILE):
            self._write(MODELS_FILE, {"models": [], "active_model_id": None})
        if not os.path.exists(TASKS_FILE):
            self._write(TASKS_FILE, {"tasks": []})

    # ── file I/O ──────────────────────────────────────────────────────────────

    @staticmethod
    def _read(path):
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)

    @staticmethod
    def _write(path, data):
        with open(path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)

    # ── models ────────────────────────────────────────────────────────────────

    def list_models(self):
        return self._read(MODELS_FILE).get("models", [])

    def get_model(self, model_id):
        return next((m for m in self.list_models() if m["model_id"] == model_id), None)

    def get_active_model(self):
        data = self._read(MODELS_FILE)
        if data.get("active_model_id"):
            m = self.get_model(data["active_model_id"])
            if m:
                return m
        models = data.get("models", [])
        return models[0] if models else None

    def create_model(self, params: dict):
        model = asdict(ModelConfig(**params))
        data = self._read(MODELS_FILE)
        data["models"].append(model)
        if model["active"] or not data.get("active_model_id"):
            data["active_model_id"] = model["model_id"]
        self._write(MODELS_FILE, data)
        return model

    def update_model(self, model_id, params: dict):
        data = self._read(MODELS_FILE)
        for i, m in enumerate(data["models"]):
            if m["model_id"] == model_id:
                data["models"][i] = {**m, **params}
                if params.get("active"):
                    for other in data["models"]:
                        if other["model_id"] != model_id:
                            other["active"] = False
                    data["active_model_id"] = model_id
                self._write(MODELS_FILE, data)
                return data["models"][i]
        return None

    def delete_model(self, model_id):
        data = self._read(MODELS_FILE)
        data["models"] = [m for m in data["models"] if m["model_id"] != model_id]
        if data.get("active_model_id") == model_id:
            data["active_model_id"] = data["models"][0]["model_id"] if data["models"] else None
        self._write(MODELS_FILE, data)

    def set_active_model(self, model_id):
        data = self._read(MODELS_FILE)
        for m in data["models"]:
            m["active"] = m["model_id"] == model_id
        data["active_model_id"] = model_id
        self._write(MODELS_FILE, data)

    # ── tasks ─────────────────────────────────────────────────────────────────

    def list_tasks(self):
        return self._read(TASKS_FILE).get("tasks", [])

    def get_task(self, task_id):
        return next((t for t in self.list_tasks() if t["task_id"] == task_id), None)

    def create_task(self, params: dict):
        task = asdict(TaskConfig(**params))
        data = self._read(TASKS_FILE)
        data["tasks"].append(task)
        self._write(TASKS_FILE, data)
        return task

    def update_task(self, task_id, params: dict):
        data = self._read(TASKS_FILE)
        for i, t in enumerate(data["tasks"]):
            if t["task_id"] == task_id:
                data["tasks"][i] = {**t, **params}
                self._write(TASKS_FILE, data)
                return data["tasks"][i]
        return None

    def delete_task(self, task_id):
        data = self._read(TASKS_FILE)
        data["tasks"] = [t for t in data["tasks"] if t["task_id"] != task_id]
        self._write(TASKS_FILE, data)

    def pause_task(self, task_id):
        return self.update_task(task_id, {"active": False})

    def resume_task(self, task_id):
        return self.update_task(task_id, {"active": True})

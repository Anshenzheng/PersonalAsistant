"""配置管理服务 - 基于本地 JSON 文件的增删改查"""

import json
import os
import uuid
from typing import Dict, List, Optional

DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data")
CONFIG_FILE = os.path.join(DATA_DIR, "config.json")

DEFAULT_CONFIG = {
    "models": [],
    "tasks": [],
    "default_model_id": None,
}


class ConfigManager:
    def __init__(self):
        os.makedirs(DATA_DIR, exist_ok=True)
        self.config = self._load()

    # ---------- 持久化 ----------
    def _load(self) -> dict:
        if os.path.exists(CONFIG_FILE):
            try:
                with open(CONFIG_FILE, "r", encoding="utf-8") as f:
                    return json.load(f)
            except (json.JSONDecodeError, IOError):
                return DEFAULT_CONFIG.copy()
        return DEFAULT_CONFIG.copy()

    def _save(self):
        with open(CONFIG_FILE, "w", encoding="utf-8") as f:
            json.dump(self.config, f, ensure_ascii=False, indent=2)

    # ---------- 模型 CRUD ----------
    def get_models(self) -> List[Dict]:
        return self.config.get("models", [])

    def get_model(self, model_id: str) -> Optional[Dict]:
        for m in self.get_models():
            if m["id"] == model_id:
                return m
        return None

    def add_model(self, model: Dict) -> Dict:
        model["id"] = str(uuid.uuid4())
        if "is_default" not in model:
            model["is_default"] = False
        models = self.get_models()
        if model.get("is_default") or len(models) == 0:
            for m in models:
                m["is_default"] = False
            model["is_default"] = True
            self.config["default_model_id"] = model["id"]
        models.append(model)
        self._save()
        return model

    def update_model(self, model_id: str, updates: Dict) -> Optional[Dict]:
        models = self.get_models()
        for i, m in enumerate(models):
            if m["id"] == model_id:
                updates_copy = updates.copy()
                updates_copy.pop("id", None)
                models[i].update(updates_copy)
                self._save()
                return models[i]
        return None

    def delete_model(self, model_id: str) -> bool:
        models = self.get_models()
        original = len(models)
        self.config["models"] = [m for m in models if m["id"] != model_id]
        if self.config.get("default_model_id") == model_id:
            self.config["default_model_id"] = None
        changed = len(self.config["models"]) < original
        if changed:
            self._save()
        return changed

    def set_default_model(self, model_id: str) -> bool:
        for m in self.get_models():
            m["is_default"] = m["id"] == model_id
        self.config["default_model_id"] = model_id
        self._save()
        return True

    def get_default_model(self) -> Optional[Dict]:
        mid = self.config.get("default_model_id")
        if mid:
            return self.get_model(mid)
        models = self.get_models()
        return models[0] if models else None

    # ---------- 任务 CRUD ----------
    def get_tasks(self) -> List[Dict]:
        return self.config.get("tasks", [])

    def get_task(self, task_id: str) -> Optional[Dict]:
        for t in self.get_tasks():
            if t["id"] == task_id:
                return t
        return None

    def add_task(self, task: Dict) -> Dict:
        task["id"] = str(uuid.uuid4())
        task.setdefault("enabled", True)
        task.setdefault("last_run", None)
        task.setdefault("last_result", None)
        self.get_tasks().append(task)
        self._save()
        return task

    def update_task(self, task_id: str, updates: Dict) -> Optional[Dict]:
        tasks = self.get_tasks()
        for i, t in enumerate(tasks):
            if t["id"] == task_id:
                updates_copy = updates.copy()
                updates_copy.pop("id", None)
                tasks[i].update(updates_copy)
                self._save()
                return tasks[i]
        return None

    def delete_task(self, task_id: str) -> bool:
        tasks = self.get_tasks()
        original = len(tasks)
        self.config["tasks"] = [t for t in tasks if t["id"] != task_id]
        changed = len(self.config["tasks"]) < original
        if changed:
            self._save()
        return changed

    def set_task_enabled(self, task_id: str, enabled: bool) -> Optional[Dict]:
        return self.update_task(task_id, {"enabled": enabled})

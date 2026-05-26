import json
import os
import uuid
from datetime import datetime
from pathlib import Path
from typing import Optional
from models import ModelConfig, TaskConfig, TaskStatus

DATA_DIR = Path(__file__).parent / "data"
MODELS_FILE = DATA_DIR / "models.json"
TASKS_FILE = DATA_DIR / "tasks.json"
RESULTS_FILE = DATA_DIR / "results.json"


def _ensure_data_dir():
    DATA_DIR.mkdir(parents=True, exist_ok=True)


def _load_json(path: Path) -> list:
    if not path.exists():
        return []
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def _save_json(path: Path, data: list):
    _ensure_data_dir()
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


# ── Model Config ──────────────────────────────────────────

def get_models() -> list[dict]:
    return _load_json(MODELS_FILE)


def add_model(cfg: ModelConfig) -> dict:
    models = get_models()
    cfg.id = uuid.uuid4().hex[:8]
    if cfg.is_default:
        for m in models:
            m["is_default"] = False
    models.append(cfg.model_dump())
    _save_json(MODELS_FILE, models)
    return cfg.model_dump()


def update_model(id: str, cfg: ModelConfig) -> Optional[dict]:
    models = get_models()
    for i, m in enumerate(models):
        if m["id"] == id:
            cfg.id = id
            if cfg.is_default:
                for m2 in models:
                    m2["is_default"] = False
            models[i] = cfg.model_dump()
            _save_json(MODELS_FILE, models)
            return cfg.model_dump()
    return None


def delete_model(id: str) -> bool:
    models = get_models()
    models = [m for m in models if m["id"] != id]
    _save_json(MODELS_FILE, models)
    return True


def get_default_model() -> Optional[dict]:
    models = get_models()
    for m in models:
        if m.get("is_default"):
            return m
    return models[0] if models else None


# ── Task Config ────────────────────────────────────────────

def get_tasks() -> list[dict]:
    return _load_json(TASKS_FILE)


def add_task(cfg: TaskConfig) -> dict:
    tasks = get_tasks()
    cfg.id = uuid.uuid4().hex[:8]
    cfg.created_at = datetime.now().isoformat()
    tasks.append(cfg.model_dump())
    _save_json(TASKS_FILE, tasks)
    return cfg.model_dump()


def update_task(id: str, cfg: TaskConfig) -> Optional[dict]:
    tasks = get_tasks()
    for i, t in enumerate(tasks):
        if t["id"] == id:
            cfg.id = id
            cfg.created_at = t.get("created_at")
            tasks[i] = cfg.model_dump()
            _save_json(TASKS_FILE, tasks)
            return cfg.model_dump()
    return None


def delete_task(id: str) -> bool:
    tasks = get_tasks()
    tasks = [t for t in tasks if t["id"] != id]
    _save_json(TASKS_FILE, tasks)
    return True


def set_task_status(id: str, status: TaskStatus) -> Optional[dict]:
    tasks = get_tasks()
    for t in tasks:
        if t["id"] == id:
            t["status"] = status.value if isinstance(status, TaskStatus) else status
            _save_json(TASKS_FILE, tasks)
            return t
    return None


def update_task_last_run(id: str) -> Optional[dict]:
    tasks = get_tasks()
    for t in tasks:
        if t["id"] == id:
            t["last_run"] = datetime.now().isoformat()
            _save_json(TASKS_FILE, tasks)
            return t
    return None


# ── Task Results ───────────────────────────────────────────

def get_results(limit: int = 50) -> list[dict]:
    results = _load_json(RESULTS_FILE)
    return results[-limit:]


def add_result(result: dict) -> dict:
    results = _load_json(RESULTS_FILE)
    results.append(result)
    _save_json(RESULTS_FILE, results)
    return result
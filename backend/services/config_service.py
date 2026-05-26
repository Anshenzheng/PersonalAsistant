import json
import os
from typing import Optional
from models.schemas import ModelConfig, TaskConfig, ChatMessage

CONFIG_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "config")


def _read_json(filename: str) -> dict:
    filepath = os.path.join(CONFIG_DIR, filename)
    if not os.path.exists(filepath):
        return {}
    with open(filepath, "r", encoding="utf-8") as f:
        return json.load(f)


def _write_json(filename: str, data: dict):
    filepath = os.path.join(CONFIG_DIR, filename)
    with open(filepath, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


# ---- Model Config ----

def get_all_models() -> list[ModelConfig]:
    data = _read_json("models.json")
    return [ModelConfig(**m) for m in data.get("models", [])]


def get_model(model_id: str) -> Optional[ModelConfig]:
    for m in get_all_models():
        if m.id == model_id:
            return m
    return None


def get_default_model() -> Optional[ModelConfig]:
    for m in get_all_models():
        if m.is_default:
            return m
    models = get_all_models()
    return models[0] if models else None


def save_model(model: ModelConfig) -> ModelConfig:
    data = _read_json("models.json")
    models = data.get("models", [])
    if model.is_default:
        for m in models:
            m["is_default"] = False
    existing = next((i for i, m in enumerate(models) if m["id"] == model.id), None)
    if existing is not None:
        models[existing] = model.model_dump()
    else:
        models.append(model.model_dump())
    data["models"] = models
    _write_json("models.json", data)
    return model


def delete_model(model_id: str) -> bool:
    data = _read_json("models.json")
    models = data.get("models", [])
    new_models = [m for m in models if m["id"] != model_id]
    if len(new_models) == len(models):
        return False
    data["models"] = new_models
    _write_json("models.json", data)
    return True


# ---- Task Config ----

def get_all_tasks() -> list[TaskConfig]:
    data = _read_json("tasks.json")
    return [TaskConfig(**t) for t in data.get("tasks", [])]


def get_task(task_id: str) -> Optional[TaskConfig]:
    for t in get_all_tasks():
        if t.id == task_id:
            return t
    return None


def save_task(task: TaskConfig) -> TaskConfig:
    data = _read_json("tasks.json")
    tasks = data.get("tasks", [])
    existing = next((i for i, t in enumerate(tasks) if t["id"] == task.id), None)
    if existing is not None:
        tasks[existing] = task.model_dump()
    else:
        tasks.append(task.model_dump())
    data["tasks"] = tasks
    _write_json("tasks.json", data)
    return task


def delete_task(task_id: str) -> bool:
    data = _read_json("tasks.json")
    tasks = data.get("tasks", [])
    new_tasks = [t for t in tasks if t["id"] != task_id]
    if len(new_tasks) == len(tasks):
        return False
    data["tasks"] = new_tasks
    _write_json("tasks.json", data)
    return True


# ---- Messages ----

def get_messages(limit: int = 100) -> list[ChatMessage]:
    data = _read_json("messages.json")
    msgs = [ChatMessage(**m) for m in data.get("messages", [])]
    return msgs[-limit:]


def save_message(msg: ChatMessage) -> ChatMessage:
    data = _read_json("messages.json")
    messages = data.get("messages", [])
    messages.append(msg.model_dump())
    if len(messages) > 500:
        messages = messages[-500:]
    data["messages"] = messages
    _write_json("messages.json", data)
    return msg

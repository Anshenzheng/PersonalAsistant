from pydantic import BaseModel, ConfigDict
from typing import Optional
from enum import Enum


class ModelConfig(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: Optional[str] = None
    name: str
    provider: str = "deepseek"
    api_key: str
    api_base: str = "https://api.deepseek.com"
    model_name: str = "deepseek-chat"
    is_default: bool = False
    max_tokens: int = 4096
    temperature: float = 0.7


class TaskStatus(str, Enum):
    active = "active"
    paused = "paused"


class ScheduleType(str, Enum):
    daily = "daily"
    interval = "interval"
    weekly = "weekly"
    once = "once"


class TaskConfig(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: Optional[str] = None
    name: str
    query: str
    schedule_type: ScheduleType = ScheduleType.daily
    schedule_expr: str = "09:00"
    status: TaskStatus = TaskStatus.active
    model_id: Optional[str] = None
    created_at: Optional[str] = None
    last_run: Optional[str] = None


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    messages: list[ChatMessage]
    model_id: Optional[str] = None


class TaskStatusUpdate(BaseModel):
    status: TaskStatus

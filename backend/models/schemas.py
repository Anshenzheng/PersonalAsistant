from pydantic import BaseModel, Field
from typing import Optional
from enum import Enum
import uuid
import time


class ModelConfig(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4())[:8])
    name: str = "DeepSeek Chat"
    provider: str = "deepseek"
    model: str = "deepseek-chat"
    api_key: str = ""
    base_url: str = "https://api.deepseek.com"
    temperature: float = 0.7
    max_tokens: int = 4096
    is_default: bool = False


class ModelConfigUpdate(BaseModel):
    name: Optional[str] = None
    provider: Optional[str] = None
    model: Optional[str] = None
    api_key: Optional[str] = None
    base_url: Optional[str] = None
    temperature: Optional[float] = None
    max_tokens: Optional[int] = None
    is_default: Optional[bool] = None


class TaskStatus(str, Enum):
    ACTIVE = "active"
    PAUSED = "paused"


class TaskConfig(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4())[:8])
    name: str
    keyword: str
    cron_hour: int = 9
    cron_minute: int = 0
    cron_days: str = "mon-sun"
    model_id: Optional[str] = None
    status: TaskStatus = TaskStatus.ACTIVE
    prompt_template: str = (
        "请根据以下搜索结果，整理出一份简洁的资讯摘要。"
        "要求：使用 Markdown 格式，按重要性排序，每条包含标题、摘要和来源链接。\n\n"
        "搜索结果：\n{search_results}"
    )
    created_at: float = Field(default_factory=time.time)
    last_run: Optional[float] = None


class TaskConfigUpdate(BaseModel):
    name: Optional[str] = None
    keyword: Optional[str] = None
    cron_hour: Optional[int] = None
    cron_minute: Optional[int] = None
    cron_days: Optional[str] = None
    model_id: Optional[str] = None
    status: Optional[TaskStatus] = None
    prompt_template: Optional[str] = None


class ChatMessage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4())[:8])
    role: str  # "user" | "assistant" | "system" | "task"
    content: str
    timestamp: float = Field(default_factory=time.time)
    task_id: Optional[str] = None
    task_name: Optional[str] = None


class ChatRequest(BaseModel):
    message: str
    model_id: Optional[str] = None

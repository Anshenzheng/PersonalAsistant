"""Main FastAPI application."""

import json
import uuid
from typing import Optional

import httpx
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from config_manager import ConfigManager
import scheduler

cm = ConfigManager()
app = FastAPI(title="Personal AI Assistant", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def on_startup():
    scheduler.init_scheduler(cm)


@app.on_event("shutdown")
async def on_shutdown():
    scheduler.shutdown_scheduler()


# ── schemas ───────────────────────────────────────────────────────────────────────

class ModelCreate(BaseModel):
    name: str
    api_key: str
    base_url: str = "https://api.deepseek.com"
    model_name: str = "deepseek-chat"
    system_prompt: str = "你是一个有用的AI助手，擅长回答问题和整理信息。"
    temperature: float = 0.7
    max_tokens: int = 4096
    active: bool = False


class ModelUpdate(BaseModel):
    name: Optional[str] = None
    api_key: Optional[str] = None
    base_url: Optional[str] = None
    model_name: Optional[str] = None
    system_prompt: Optional[str] = None
    temperature: Optional[float] = None
    max_tokens: Optional[int] = None
    active: Optional[bool] = None


class TaskCreate(BaseModel):
    name: str
    search_keywords: list
    model_id: Optional[str] = None
    schedule_type: str = "daily"
    cron_hour: int = 9
    cron_minute: int = 0
    cron_weekday: int = 0
    system_prompt: str = "请帮我整理以下主题的最新资讯，要求条理清晰，使用markdown格式。"
    active: bool = True


class TaskUpdate(BaseModel):
    name: Optional[str] = None
    search_keywords: Optional[list] = None
    model_id: Optional[str] = None
    schedule_type: Optional[str] = None
    cron_hour: Optional[int] = None
    cron_minute: Optional[int] = None
    cron_weekday: Optional[int] = None
    system_prompt: Optional[str] = None
    active: Optional[bool] = None


class ChatRequest(BaseModel):
    messages: list
    model_id: Optional[str] = None
    stream: bool = True


# ── model endpoints ───────────────────────────────────────────────────────────────

@app.get("/api/models")
async def list_models():
    active = cm.get_active_model()
    aid = active["model_id"] if active else None
    return {"models": cm.list_models(), "active_model_id": aid}


@app.post("/api/models")
async def create_model(req: ModelCreate):
    mid = f"model_{uuid.uuid4().hex[:8]}"
    params = {**req.model_dump(), "model_id": mid}
    return cm.create_model(params)


@app.get("/api/models/{model_id}")
async def get_model(model_id: str):
    m = cm.get_model(model_id)
    if not m:
        raise HTTPException(404, "Model not found")
    return m


@app.put("/api/models/{model_id}")
async def update_model(model_id: str, req: ModelUpdate):
    params = {k: v for k, v in req.model_dump().items() if v is not None}
    m = cm.update_model(model_id, params)
    if not m:
        raise HTTPException(404, "Model not found")
    return m


@app.delete("/api/models/{model_id}")
async def delete_model(model_id: str):
    cm.delete_model(model_id)
    return {"ok": True}


@app.post("/api/models/{model_id}/activate")
async def activate_model(model_id: str):
    cm.set_active_model(model_id)
    return {"ok": True}


@app.post("/api/models/test")
async def test_model(req: ModelCreate):
    try:
        url = f"{req.base_url.rstrip('/')}/v1/chat/completions"
        async with httpx.AsyncClient(timeout=30) as client:
            r = await client.post(
                url,
                json={
                    "model": req.model_name,
                    "messages": [{"role": "user", "content": "Hello"}],
                    "max_tokens": 16,
                },
                headers={"Authorization": f"Bearer {req.api_key}"},
            )
            r.raise_for_status()
            return {"success": True, "message": "连接成功！"}
    except Exception as e:
        return {"success": False, "error": str(e)}


# ── task endpoints ────────────────────────────────────────────────────────────────

@app.get("/api/tasks")
async def list_tasks():
    return {"tasks": cm.list_tasks()}


@app.post("/api/tasks")
async def create_task(req: TaskCreate):
    tid = f"task_{uuid.uuid4().hex[:8]}"
    params = {**req.model_dump(), "task_id": tid}
    t = cm.create_task(params)
    if t.get("active"):
        scheduler.refresh_job(tid)
    return t


@app.get("/api/tasks/{task_id}")
async def get_task(task_id: str):
    t = cm.get_task(task_id)
    if not t:
        raise HTTPException(404, "Task not found")
    return t


@app.put("/api/tasks/{task_id}")
async def update_task(task_id: str, req: TaskUpdate):
    params = {k: v for k, v in req.model_dump().items() if v is not None}
    t = cm.update_task(task_id, params)
    if not t:
        raise HTTPException(404, "Task not found")
    scheduler.refresh_job(task_id)
    return t


@app.delete("/api/tasks/{task_id}")
async def delete_task(task_id: str):
    cm.delete_task(task_id)
    scheduler.remove_job(task_id)
    return {"ok": True}


@app.post("/api/tasks/{task_id}/pause")
async def pause_task(task_id: str):
    cm.pause_task(task_id)
    scheduler.remove_job(task_id)
    return {"ok": True}


@app.post("/api/tasks/{task_id}/resume")
async def resume_task(task_id: str):
    cm.resume_task(task_id)
    scheduler.refresh_job(task_id)
    return {"ok": True}


@app.post("/api/tasks/{task_id}/execute")
async def execute_task_now(task_id: str):
    t = cm.get_task(task_id)
    if not t:
        raise HTTPException(404, "Task not found")
    result = await scheduler.run_task(task_id)
    return {"result": result, "task_id": task_id}


@app.get("/api/tasks/running")
async def get_running_jobs():
    return {"jobs": scheduler.list_jobs()}


@app.get("/api/tasks/{task_id}/history")
async def get_task_history(task_id: str):
    t = cm.get_task(task_id)
    if not t:
        raise HTTPException(404, "Task not found")
    return {"history": t.get("histories", [])}


# ── chat endpoint (SSE streaming) ─────────────────────────────────────────────────

async def _sse_generator(client, url, payload, headers):
    """Yield SSE-formatted strings as the LLM streams tokens."""
    async with client.stream("POST", url, json=payload, headers=headers) as resp:
        if resp.status_code != 200:
            err_body = await resp.aread()
            yield f"data: {json.dumps({'error': err_body.decode()})}\n\n"
            yield "data: [DONE]\n\n"
            return

        buffer = ""
        async for chunk in resp.aiter_text():
            buffer += chunk
            while "\n" in buffer:
                line, buffer = buffer.split("\n", 1)
                line = line.strip()
                if line.startswith("data: "):
                    data = line[6:]
                    if data == "[DONE]":
                        yield "data: [DONE]\n\n"
                        return
                    try:
                        j = json.loads(data)
                        delta = j.get("choices", [{}])[0].get("delta", {})
                        if "content" in delta:
                            yield f"data: {json.dumps({'content': delta['content']})}\n\n"
                    except Exception:
                        pass

        yield "data: [DONE]\n\n"


@app.post("/api/chat")
async def chat(req: ChatRequest):
    model = cm.get_model(req.model_id) if req.model_id else cm.get_active_model()
    if not model:
        raise HTTPException(400, "未找到可用的模型配置，请先在模型配置中心添加模型")

    url = f"{model['base_url'].rstrip('/')}/v1/chat/completions"
    sys_prompt = model.get("system_prompt", "你是一个有用的AI助手。")
    messages = [{"role": "system", "content": sys_prompt}] + req.messages

    payload = {
        "model": model["model_name"],
        "messages": messages,
        "temperature": model.get("temperature", 0.7),
        "max_tokens": model.get("max_tokens", 4096),
        "stream": True,
    }
    headers = {
        "Authorization": f"Bearer {model['api_key']}",
        "Content-Type": "application/json",
    }

    if req.stream:
        client = httpx.AsyncClient(timeout=httpx.Timeout(120, connect=15))
        return StreamingResponse(
            _sse_generator(client, url, payload, headers),
            media_type="text/event-stream",
        )

    async with httpx.AsyncClient(timeout=httpx.Timeout(120, connect=15)) as client:
        r = await client.post(url, json=payload, headers=headers)
        r.raise_for_status()
        data = r.json()
        return {"content": data["choices"][0]["message"]["content"]}

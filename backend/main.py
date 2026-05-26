import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from models import ModelConfig, TaskConfig, TaskStatus, ChatRequest, TaskStatusUpdate
import config
import llm_service
import task_scheduler


@asynccontextmanager
async def lifespan(app: FastAPI):
    task_scheduler.start_scheduler(asyncio.get_running_loop())
    yield
    task_scheduler.stop_scheduler()


app = FastAPI(title="Personal Assistant", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Model Config API ───────────────────────────────────────

@app.get("/api/models")
def list_models():
    return config.get_models()


@app.post("/api/models")
def create_model(cfg: ModelConfig):
    return config.add_model(cfg)


@app.put("/api/models/{id}")
def modify_model(id: str, cfg: ModelConfig):
    result = config.update_model(id, cfg)
    if result is None:
        raise HTTPException(status_code=404, detail="模型不存在")
    return result


@app.delete("/api/models/{id}")
def remove_model(id: str):
    config.delete_model(id)
    return {"ok": True}


# ── Task Config API ────────────────────────────────────────

@app.get("/api/tasks")
def list_tasks():
    return config.get_tasks()


@app.post("/api/tasks")
def create_task(cfg: TaskConfig):
    result = config.add_task(cfg)
    task_scheduler.reload_schedule()
    return result


@app.put("/api/tasks/{id}")
def modify_task(id: str, cfg: TaskConfig):
    result = config.update_task(id, cfg)
    if result is None:
        raise HTTPException(status_code=404, detail="任务不存在")
    task_scheduler.reload_schedule()
    return result


@app.delete("/api/tasks/{id}")
def remove_task(id: str):
    config.delete_task(id)
    task_scheduler.reload_schedule()
    return {"ok": True}


@app.patch("/api/tasks/{id}/status")
def change_task_status(id: str, body: TaskStatusUpdate):
    result = config.set_task_status(id, body.status)
    if result is None:
        raise HTTPException(status_code=404, detail="任务不存在")
    task_scheduler.reload_schedule()
    return result


@app.post("/api/tasks/{id}/run")
async def run_task_now(id: str):
    tasks = config.get_tasks()
    for t in tasks:
        if t["id"] == id:
            asyncio.create_task(task_scheduler.execute_task(t))
            return {"ok": True, "message": "任务已触发"}
    raise HTTPException(status_code=404, detail="任务不存在")


# ── Task Results ───────────────────────────────────────────

@app.get("/api/results")
def list_results(limit: int = 50):
    return config.get_results(limit)


# ── Chat ──────────────────────────────────────────────────

@app.post("/api/chat")
async def chat(req: ChatRequest):
    messages = [{"role": m.role, "content": m.content} for m in req.messages]
    model_id = req.model_id if req.model_id else None
    reply = await llm_service.call_llm(messages, model_id)
    return {"reply": reply}


# ── WebSocket for real-time push ──────────────────────────

@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()
    task_scheduler.register_ws(ws)
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        task_scheduler.unregister_ws(ws)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)

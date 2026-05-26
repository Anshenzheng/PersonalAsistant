"""FastAPI 主入口 - 所有 REST API 端点"""

import asyncio
import os
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel

from services.config_service import ConfigManager
from services.scheduler_service import SchedulerService
from services.web_search import search_web
from services.llm_service import call_llm, summarize_with_llm

# ---------- 全局实例 ----------
config_mgr = ConfigManager()
scheduler_svc: Optional[SchedulerService] = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global scheduler_svc
    scheduler_svc = SchedulerService(config_mgr)
    scheduler_svc.set_event_loop(asyncio.get_event_loop())
    scheduler_svc.start()
    yield
    scheduler_svc.shutdown()


app = FastAPI(title="个人智能助理", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------- Pydantic 模型 ----------
class ModelCreate(BaseModel):
    name: str
    provider: str = "deepseek"
    api_base: str
    api_key: str
    model_name: str
    is_default: bool = False


class ModelUpdate(BaseModel):
    name: Optional[str] = None
    provider: Optional[str] = None
    api_base: Optional[str] = None
    api_key: Optional[str] = None
    model_name: Optional[str] = None
    is_default: Optional[bool] = None


class TaskCreate(BaseModel):
    name: str
    keyword: str
    cron: str
    model_id: Optional[str] = None
    enabled: bool = True
    prompt: Optional[str] = None


class TaskUpdate(BaseModel):
    name: Optional[str] = None
    keyword: Optional[str] = None
    cron: Optional[str] = None
    model_id: Optional[str] = None
    enabled: Optional[bool] = None
    prompt: Optional[str] = None


class ChatRequest(BaseModel):
    message: str
    model_id: Optional[str] = None


# ==================== 健康检查 ====================
@app.get("/api/health")
async def health():
    return {"status": "ok", "message": "个人智能助理运行中"}


# ==================== 模型配置 CRUD ====================
@app.get("/api/models")
async def list_models():
    return config_mgr.get_models()


@app.post("/api/models")
async def create_model(model: ModelCreate):
    result = config_mgr.add_model(model.model_dump())
    return {"id": result["id"], "message": "模型添加成功"}


@app.get("/api/models/{model_id}")
async def get_model(model_id: str):
    m = config_mgr.get_model(model_id)
    if not m:
        raise HTTPException(404, "模型不存在")
    return m


@app.put("/api/models/{model_id}")
async def update_model(model_id: str, model: ModelUpdate):
    updates = {k: v for k, v in model.model_dump().items() if v is not None}
    result = config_mgr.update_model(model_id, updates)
    if not result:
        raise HTTPException(404, "模型不存在")
    if model.is_default:
        config_mgr.set_default_model(model_id)
    return {"message": "模型更新成功"}


@app.delete("/api/models/{model_id}")
async def delete_model(model_id: str):
    if config_mgr.delete_model(model_id):
        return {"message": "模型已删除"}
    raise HTTPException(404, "模型不存在")


@app.post("/api/models/{model_id}/default")
async def set_default(model_id: str):
    if not config_mgr.get_model(model_id):
        raise HTTPException(404, "模型不存在")
    config_mgr.set_default_model(model_id)
    return {"message": "已设为默认模型"}


# ==================== 任务配置 CRUD ====================
@app.get("/api/tasks")
async def list_tasks():
    return config_mgr.get_tasks()


@app.post("/api/tasks")
async def create_task(task: TaskCreate):
    result = config_mgr.add_task(task.model_dump())
    if scheduler_svc:
        scheduler_svc.add_task(result)
    return {"id": result["id"], "message": "任务添加成功"}


@app.get("/api/tasks/{task_id}")
async def get_task(task_id: str):
    t = config_mgr.get_task(task_id)
    if not t:
        raise HTTPException(404, "任务不存在")
    return t


@app.put("/api/tasks/{task_id}")
async def update_task(task_id: str, task: TaskUpdate):
    old_task = config_mgr.get_task(task_id)
    if not old_task:
        raise HTTPException(404, "任务不存在")
    updates = {k: v for k, v in task.model_dump().items() if v is not None}
    result = config_mgr.update_task(task_id, updates)
    if scheduler_svc:
        scheduler_svc.update_task_schedule(result)
    return {"message": "任务更新成功"}


@app.delete("/api/tasks/{task_id}")
async def delete_task(task_id: str):
    if not config_mgr.get_task(task_id):
        raise HTTPException(404, "任务不存在")
    if scheduler_svc:
        scheduler_svc.remove_task(task_id)
    config_mgr.delete_task(task_id)
    return {"message": "任务已删除"}


@app.post("/api/tasks/{task_id}/execute")
async def execute_task(task_id: str):
    task = config_mgr.get_task(task_id)
    if not task:
        raise HTTPException(404, "任务不存在")
    if not scheduler_svc:
        raise HTTPException(500, "调度器未启动")
    result = await scheduler_svc.execute_now(task)
    return {"message": "任务执行完成", "result": result}


@app.post("/api/tasks/{task_id}/pause")
async def pause_task(task_id: str):
    task = config_mgr.get_task(task_id)
    if not task:
        raise HTTPException(404, "任务不存在")
    config_mgr.set_task_enabled(task_id, False)
    if scheduler_svc:
        scheduler_svc.pause_task(task_id)
    return {"message": "任务已暂停"}


@app.post("/api/tasks/{task_id}/resume")
async def resume_task(task_id: str):
    task = config_mgr.get_task(task_id)
    if not task:
        raise HTTPException(404, "任务不存在")
    config_mgr.set_task_enabled(task_id, True)
    if scheduler_svc:
        scheduler_svc.resume_task(task_id)
    return {"message": "任务已恢复"}


# ==================== 聊天 ====================
@app.post("/api/chat")
async def chat(req: ChatRequest):
    model_config = None
    if req.model_id:
        model_config = config_mgr.get_model(req.model_id)
    if not model_config:
        model_config = config_mgr.get_default_model()
    if not model_config:
        raise HTTPException(400, "未配置任何模型，请先在模型配置中心添加模型")

    messages = [
        {"role": "system", "content": "你是一个智能助手，负责回答问题和帮助用户。请用 Markdown 格式回复。"},
        {"role": "user", "content": req.message},
    ]
    response = await call_llm(model_config, messages)
    return {"response": response, "model": model_config.get("name", "未知")}


# ==================== 搜索（手动触发） ====================
@app.post("/api/search")
async def search(req: dict):
    keyword = req.get("keyword", "")
    if not keyword:
        raise HTTPException(400, "关键词不能为空")
    results = await search_web(keyword)
    return {"keyword": keyword, "results": results}


# ==================== 任务结果 ====================
@app.get("/api/results")
async def list_results():
    all_results = scheduler_svc.get_all_results() if scheduler_svc else {}
    tasks = config_mgr.get_tasks()
    response = []
    for task_id, data in all_results.items():
        task = config_mgr.get_task(task_id)
        response.append(
            {
                "task_id": task_id,
                "task_name": task.get("name", "已删除任务") if task else "已删除任务",
                "keyword": task.get("keyword", "") if task else "",
                "result": data.get("result", ""),
                "timestamp": data.get("timestamp", ""),
            }
        )
    response.sort(key=lambda x: x.get("timestamp", ""), reverse=True)
    return response


@app.get("/api/results/{task_id}")
async def get_result(task_id: str):
    if not scheduler_svc:
        raise HTTPException(500, "调度器未启动")
    result = scheduler_svc.get_result(task_id)
    if not result:
        raise HTTPException(404, "暂无结果")
    task = config_mgr.get_task(task_id)
    return {
        "task_id": task_id,
        "task_name": task.get("name", "") if task else "",
        "keyword": task.get("keyword", "") if task else "",
        "result": result.get("result", ""),
        "timestamp": result.get("timestamp", ""),
    }


# ==================== 静态文件服务（前端） ====================
FRONTEND_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "frontend", "dist")

if os.path.isdir(FRONTEND_DIR):
    app.mount("/assets", StaticFiles(directory=os.path.join(FRONTEND_DIR, "assets")), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        """SPA 回退：所有非 API 路由返回 index.html"""
        file_path = os.path.join(FRONTEND_DIR, full_path)
        if full_path and os.path.isfile(file_path):
            return FileResponse(file_path)
        return FileResponse(os.path.join(FRONTEND_DIR, "index.html"))


# ==================== 启动 ====================
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)

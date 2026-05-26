from fastapi import APIRouter, HTTPException, BackgroundTasks
from models.schemas import TaskConfig, TaskConfigUpdate, TaskStatus
from services import config_service, scheduler_service

router = APIRouter(prefix="/api/tasks", tags=["tasks"])


@router.get("", response_model=list[TaskConfig])
def list_tasks():
    return config_service.get_all_tasks()


@router.get("/{task_id}", response_model=TaskConfig)
def get_task(task_id: str):
    task = config_service.get_task(task_id)
    if not task:
        raise HTTPException(404, "Task not found")
    return task


@router.post("", response_model=TaskConfig)
def create_task(task: TaskConfig):
    saved = config_service.save_task(task)
    if saved.status == TaskStatus.ACTIVE:
        scheduler_service.schedule_task(saved)
    return saved


@router.put("/{task_id}", response_model=TaskConfig)
def update_task(task_id: str, update: TaskConfigUpdate):
    task = config_service.get_task(task_id)
    if not task:
        raise HTTPException(404, "Task not found")
    update_data = update.model_dump(exclude_none=True)
    for key, value in update_data.items():
        setattr(task, key, value)
    saved = config_service.save_task(task)
    if saved.status == TaskStatus.ACTIVE:
        scheduler_service.schedule_task(saved)
    else:
        scheduler_service.unschedule_task(saved.id)
    return saved


@router.delete("/{task_id}")
def delete_task(task_id: str):
    scheduler_service.unschedule_task(task_id)
    if not config_service.delete_task(task_id):
        raise HTTPException(404, "Task not found")
    return {"ok": True}


@router.post("/{task_id}/execute")
def execute_task_now(task_id: str, background_tasks: BackgroundTasks):
    task = config_service.get_task(task_id)
    if not task:
        raise HTTPException(404, "Task not found")
    background_tasks.add_task(scheduler_service.execute_task, task_id)
    return {"ok": True, "message": f"Task '{task.name}' is running in background"}


@router.post("/{task_id}/pause")
def pause_task(task_id: str):
    task = config_service.get_task(task_id)
    if not task:
        raise HTTPException(404, "Task not found")
    task.status = TaskStatus.PAUSED
    config_service.save_task(task)
    scheduler_service.unschedule_task(task_id)
    return {"ok": True, "message": f"Task '{task.name}' paused"}


@router.post("/{task_id}/resume")
def resume_task(task_id: str):
    task = config_service.get_task(task_id)
    if not task:
        raise HTTPException(404, "Task not found")
    task.status = TaskStatus.ACTIVE
    config_service.save_task(task)
    scheduler_service.schedule_task(task)
    return {"ok": True, "message": f"Task '{task.name}' resumed"}

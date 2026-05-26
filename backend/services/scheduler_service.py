import time
import logging
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
from models.schemas import TaskConfig, TaskStatus, ChatMessage
from services import config_service, search_service, llm_service

logger = logging.getLogger(__name__)
scheduler = BackgroundScheduler()

DAYS_MAP = {
    "mon-sun": "*",
    "mon-fri": "mon-fri",
    "sat-sun": "sat,sun",
    "mon": "mon", "tue": "tue", "wed": "wed",
    "thu": "thu", "fri": "fri", "sat": "sat", "sun": "sun",
}


def _build_trigger(task: TaskConfig) -> CronTrigger:
    day_of_week = DAYS_MAP.get(task.cron_days, task.cron_days)
    return CronTrigger(hour=task.cron_hour, minute=task.cron_minute, day_of_week=day_of_week)


def execute_task(task_id: str):
    task = config_service.get_task(task_id)
    if not task:
        logger.warning(f"Task {task_id} not found")
        return

    logger.info(f"Executing task: {task.name} (keyword: {task.keyword})")

    search_results = search_service.search_web(task.keyword)

    model = None
    if task.model_id:
        model = config_service.get_model(task.model_id)
    if not model:
        model = config_service.get_default_model()
    if not model or not model.api_key:
        content = f"## 📋 定时任务: {task.name}\n\n> 搜索关键词: {task.keyword}\n\n**⚠️ 未配置模型 API Key，以下为原始搜索结果：**\n\n{search_results}"
        msg = ChatMessage(role="task", content=content, task_id=task.id, task_name=task.name)
        config_service.save_message(msg)
        task.last_run = time.time()
        config_service.save_task(task)
        return

    prompt = task.prompt_template.format(search_results=search_results)
    messages = [
        {"role": "system", "content": "你是一个专业的资讯整理助手，擅长将搜索结果整理成结构化的 Markdown 摘要。"},
        {"role": "user", "content": prompt},
    ]

    try:
        summary = llm_service.chat_completion(messages, model)
        content = f"## 📋 定时任务: {task.name}\n\n> 🔍 搜索关键词: {task.keyword}\n\n{summary}"
    except Exception as e:
        content = f"## 📋 定时任务: {task.name}\n\n> 🔍 搜索关键词: {task.keyword}\n\n**❌ LLM 调用失败:** {str(e)}\n\n**原始搜索结果：**\n\n{search_results}"

    msg = ChatMessage(role="task", content=content, task_id=task.id, task_name=task.name)
    config_service.save_message(msg)
    task.last_run = time.time()
    config_service.save_task(task)
    logger.info(f"Task {task.name} completed")


def schedule_task(task: TaskConfig):
    job_id = f"task_{task.id}"
    if scheduler.get_job(job_id):
        scheduler.remove_job(job_id)
    if task.status == TaskStatus.ACTIVE:
        trigger = _build_trigger(task)
        scheduler.add_job(execute_task, trigger, args=[task.id], id=job_id, replace_existing=True)
        logger.info(f"Scheduled task: {task.name} at {task.cron_hour:02d}:{task.cron_minute:02d} ({task.cron_days})")


def unschedule_task(task_id: str):
    job_id = f"task_{task_id}"
    if scheduler.get_job(job_id):
        scheduler.remove_job(job_id)
        logger.info(f"Unscheduled task: {task_id}")


def init_scheduler():
    tasks = config_service.get_all_tasks()
    for task in tasks:
        if task.status == TaskStatus.ACTIVE:
            schedule_task(task)
    scheduler.start()
    logger.info(f"Scheduler started with {len(tasks)} tasks")


def shutdown_scheduler():
    scheduler.shutdown(wait=False)

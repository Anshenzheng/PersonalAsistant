"""Task scheduler service using APScheduler."""

from datetime import datetime
import asyncio

import httpx
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
from apscheduler.triggers.interval import IntervalTrigger

from config_manager import ConfigManager

_scheduler: BackgroundScheduler | None = None
_cm: ConfigManager | None = None


# ── task execution ─────────────────────────────────────────────────────────────

async def run_task(task_id: str) -> str:
    """Execute a task: send query to DeepSeek and return formatted markdown."""
    task = _cm.get_task(task_id)
    if not task or not task.get("active"):
        return "任务不存在或已暂停"

    model = _cm.get_active_model()
    if not model:
        return "未配置模型，请在模型配置中心先添加模型"

    query = "、".join(task.get("search_keywords", []))
    prompt = (
        f"{task.get('system_prompt', '')}\n\n"
        f"主题：{query}\n\n"
        f"请从最新的网络资源中搜集该主题的相关资讯，"
        f"整理成条理清晰的报告，使用markdown格式（包含标题、列表、重点加粗等）。"
    )

    messages = [{"role": "user", "content": prompt}]
    result = await _call_deepseek(model, messages, stream=False)

    # record history
    run_time = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    histories = task.get("histories", [])
    histories.insert(0, {"time": run_time, "result": result})
    histories = histories[:20]
    _cm.update_task(task_id, {
        "last_run": run_time,
        "last_result": result,
        "histories": histories,
    })
    return result


async def _call_deepseek(model: dict, messages: list, stream: bool = False):
    """Call DeepSeek (OpenAI-compatible) API without streaming."""
    url = f"{model['base_url'].rstrip('/')}/v1/chat/completions"
    payload = {
        "model": model["model_name"],
        "messages": messages,
        "temperature": model.get("temperature", 0.7),
        "max_tokens": model.get("max_tokens", 4096),
        "stream": stream,
    }
    headers = {
        "Authorization": f"Bearer {model['api_key']}",
        "Content-Type": "application/json",
    }
    async with httpx.AsyncClient(timeout=httpx.Timeout(120, connect=15)) as client:
        resp = await client.post(url, json=payload, headers=headers)
        resp.raise_for_status()
        data = resp.json()
        return data["choices"][0]["message"]["content"]


def _handle_task(task_id: str):
    """Synchronous wrapper run by APScheduler in a dedicated event loop."""
    loop = asyncio.new_event_loop()
    try:
        loop.run_until_complete(run_task(task_id))
        print(f"[{datetime.now():%Y-%m-%d %H:%M:%S}] Task {task_id} completed")
    except Exception as e:
        print(f"[{datetime.now():%Y-%m-%d %H:%M:%S}] Task {task_id} failed: {e}")
        if _cm:
            run_time = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            task = _cm.get_task(task_id)
            if task:
                histories = task.get("histories", [])
                histories.insert(0, {"time": run_time, "result": f"执行失败: {e}"})
                _cm.update_task(task_id, {
                    "last_run": run_time,
                    "last_result": str(e),
                    "histories": histories[:20],
                })
    finally:
        loop.close()


# ── scheduler lifecycle ────────────────────────────────────────────────────────

def init_scheduler(cm: ConfigManager):
    global _scheduler, _cm
    _cm = cm
    _scheduler = BackgroundScheduler(timezone="Asia/Shanghai")

    for task in cm.list_tasks():
        if task.get("active"):
            _add_job(task)

    _scheduler.start()
    print("Scheduler started")


def _make_job_func(task_id: str):
    """Each task gets a uniquely-named callback so APScheduler can distinguish them."""
    def job_func(**kwargs):
        tid = kwargs.get("task_id", task_id)
        _handle_task(tid)
    job_func.__name__ = f"_job_{task_id.replace('-', '_')}"
    return job_func


def _build_trigger(schedule_type: str, hour: int = 9, minute: int = 0, weekday: int = 0):
    if schedule_type == "daily":
        return CronTrigger(hour=hour, minute=minute, second=0)
    elif schedule_type == "weekly":
        return CronTrigger(day_of_week=weekday, hour=hour, minute=minute, second=0)
    elif schedule_type == "interval_minutes":
        return IntervalTrigger(minutes=hour)
    elif schedule_type == "interval_hours":
        return IntervalTrigger(hours=max(1, hour))
    return CronTrigger(hour=hour, minute=minute, second=0)


def _add_job(task):
    if not _scheduler:
        return
    trigger = _build_trigger(
        task.get("schedule_type", "daily"),
        task.get("cron_hour", 9),
        task.get("cron_minute", 0),
        task.get("cron_weekday", 0),
    )
    _scheduler.add_job(
        _make_job_func(task["task_id"]),
        trigger=trigger,
        id=task["task_id"],
        replace_existing=True,
        kwargs={"task_id": task["task_id"]},
    )


def refresh_job(task_id: str):
    if not _scheduler or not _cm:
        return
    try:
        _scheduler.remove_job(task_id)
    except Exception:
        pass
    task = _cm.get_task(task_id)
    if task and task.get("active"):
        _add_job(task)


def remove_job(task_id: str):
    if _scheduler:
        try:
            _scheduler.remove_job(task_id)
        except Exception:
            pass


def list_jobs():
    if not _scheduler:
        return []
    return [
        {"job_id": j.id, "next_run": str(j.next_run_time) if j.next_run_time else None}
        for j in _scheduler.get_jobs()
    ]


def shutdown_scheduler():
    if _scheduler:
        _scheduler.shutdown(wait=False)

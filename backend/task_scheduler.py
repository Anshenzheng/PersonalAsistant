import schedule
import threading
import time
import asyncio
import logging
from datetime import datetime
import config
import search_service
import llm_service

logger = logging.getLogger(__name__)

_scheduler_thread = None
_running = False
_loop: asyncio.AbstractEventLoop | None = None


async def execute_task(task: dict):
    query = task["query"]
    model_id = task.get("model_id") or None

    logger.info(f"执行任务 [{task.get('name')}] query={query}")

    # 1. 搜索
    search_results = search_service.search_web(query)
    raw_text = search_service.format_search_results(query, search_results)

    # 2. 用 LLM 整理
    prompt = (
        f"你是一位智能助理。请根据以下搜索结果，整理一份关于「{query}」的简洁、专业、信息丰富的摘要报告。"
        "使用 Markdown 格式，包含标题、要点列表、关键数据等。请用中文输出。\n\n"
        f"搜索结果：\n{raw_text}"
    )
    messages = [{"role": "user", "content": prompt}]
    summary = await llm_service.call_llm(messages, model_id)

    # 3. 保存结果
    result = {
        "task_id": task["id"],
        "task_name": task["name"],
        "query": query,
        "raw_search": raw_text,
        "summary": summary,
        "run_at": datetime.now().isoformat(),
    }
    config.add_result(result)
    config.update_task_last_run(task["id"])
    logger.info(f"任务 [{task.get('name')}] 执行完成")

    # 4. 推送通知（通过 WebSocket）
    if _loop and _loop.is_running():
        for ws in list(_active_websockets):
            try:
                asyncio.run_coroutine_threadsafe(
                    ws.send_json({"type": "task_result", "data": result}), _loop
                )
            except Exception:
                pass


def _schedule_one_task(task: dict):
    if task.get("status") != "active":
        return
    stype = task.get("schedule_type", "daily")
    expr = task.get("schedule_expr", "09:00")

    job_tag = f"task_{task['id']}"

    if stype == "daily":
        schedule.every().day.at(expr).do(
            _run_sync, task=task
        ).tag(job_tag)
    elif stype == "interval":
        minutes = int(expr)
        schedule.every(minutes).minutes.do(
            _run_sync, task=task
        ).tag(job_tag)
    elif stype == "weekly":
        parts = expr.strip().split()
        weekday = parts[0].lower()
        time_str = parts[1] if len(parts) > 1 else "09:00"
        day_map = {
            "monday": schedule.every().monday,
            "tuesday": schedule.every().tuesday,
            "wednesday": schedule.every().wednesday,
            "thursday": schedule.every().thursday,
            "friday": schedule.every().friday,
            "saturday": schedule.every().saturday,
            "sunday": schedule.every().sunday,
        }
        day_schedule = day_map.get(weekday, schedule.every().monday)
        day_schedule.at(time_str).do(
            _run_sync, task=task
        ).tag(job_tag)

    logger.info(f"已注册调度: [{task.get('name')}] type={stype} expr={expr}")


def _run_sync(task: dict):
    if _loop and _loop.is_running():
        asyncio.run_coroutine_threadsafe(execute_task(task), _loop)
    else:
        logger.warning(f"事件循环未运行，跳过任务 [{task.get('name')}]")


def reload_schedule():
    schedule.clear()
    tasks = config.get_tasks()
    for t in tasks:
        _schedule_one_task(t)


def _scheduler_loop():
    while _running:
        schedule.run_pending()
        time.sleep(1)


def start_scheduler(loop: asyncio.AbstractEventLoop):
    global _scheduler_thread, _running, _loop
    _loop = loop
    _running = True
    reload_schedule()
    _scheduler_thread = threading.Thread(target=_scheduler_loop, daemon=True)
    _scheduler_thread.start()
    logger.info("调度器已启动")


def stop_scheduler():
    global _running
    _running = False


_active_websockets: list = []


def register_ws(ws):
    _active_websockets.append(ws)


def unregister_ws(ws):
    if ws in _active_websockets:
        _active_websockets.remove(ws)

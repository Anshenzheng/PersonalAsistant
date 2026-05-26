"""定时任务调度服务 - 基于 APScheduler"""

import asyncio
import json
import os
from datetime import datetime
from typing import Optional

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger

from services.web_search import search_web
from services.llm_service import summarize_with_llm

RESULTS_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "results")


class SchedulerService:
    def __init__(self, config_manager):
        self.config = config_manager
        self.scheduler = BackgroundScheduler()
        self._running = False
        self._loop: Optional[asyncio.AbstractEventLoop] = None

    # ---------- 生命周期 ----------
    def set_event_loop(self, loop: asyncio.AbstractEventLoop):
        """保存 FastAPI 的事件循环引用，用于跨线程提交协程"""
        self._loop = loop

    def start(self):
        if not self._running:
            self.scheduler.start()
            self._running = True
            self._load_all_tasks()
            print(f"[调度器] 已启动，当前 {len(self.scheduler.get_jobs())} 个任务")

    def shutdown(self):
        if self._running:
            self.scheduler.shutdown(wait=False)
            self._running = False
            print("[调度器] 已停止")

    def _load_all_tasks(self):
        """启动时从配置加载所有已启用的任务"""
        for task in self.config.get_tasks():
            if task.get("enabled", True):
                self._add_job(task)

    # ---------- 任务操作 ----------
    def add_task(self, task: dict):
        if task.get("enabled", True):
            self._add_job(task)

    def remove_task(self, task_id: str):
        job_id = f"task_{task_id}"
        if self.scheduler.get_job(job_id):
            self.scheduler.remove_job(job_id)

    def pause_task(self, task_id: str):
        job_id = f"task_{task_id}"
        job = self.scheduler.get_job(job_id)
        if job:
            job.pause()

    def resume_task(self, task_id: str):
        job_id = f"task_{task_id}"
        job = self.scheduler.get_job(job_id)
        if job:
            job.resume()

    def update_task_schedule(self, task: dict):
        self.remove_task(task["id"])
        if task.get("enabled", True):
            self._add_job(task)

    async def execute_now(self, task: dict) -> str:
        """立即执行一次任务（异步，供 API 端点直接 await）"""
        return await self._execute_task(task)

    # ---------- 内部方法 ----------
    def _add_job(self, task: dict):
        try:
            cron_parts = task["cron"].split()
            if len(cron_parts) != 5:
                print(f"[调度器] 无效的 cron 表达式: {task['cron']}")
                return
            minute, hour, day, month, day_of_week = cron_parts
            trigger = CronTrigger(
                minute=minute,
                hour=hour,
                day=day,
                month=month,
                day_of_week=day_of_week,
            )
            # 注意：APScheduler 是同步调度器，用 _job_callback 桥接到异步事件循环
            self.scheduler.add_job(
                self._job_callback,
                trigger,
                args=[task],
                id=f"task_{task['id']}",
                replace_existing=True,
                misfire_grace_time=300,
            )
            print(f"[调度器] 添加任务: {task.get('name', task['id'])} | cron={task['cron']}")
        except Exception as e:
            print(f"[调度器] 添加任务失败 ({task.get('name', '?')}): {e}")

    def _job_callback(self, task: dict):
        """APScheduler 的同步回调 —— 将协程桥接到 FastAPI 事件循环执行"""
        if self._loop and not self._loop.is_closed():
            future = asyncio.run_coroutine_threadsafe(
                self._execute_task(task), self._loop
            )
            # 等待完成并捕获异常，避免静默失败
            try:
                future.result(timeout=300)
            except Exception as e:
                print(f"[调度器] 任务执行异常 ({task.get('name', '?')}): {e}")
        else:
            print(f"[调度器] 无法执行任务 {task.get('name', '?')}: 事件循环不可用")

    async def _execute_task(self, task: dict) -> str:
        """核心执行流程：搜索 -> LLM 整理 -> 保存结果"""
        task_id = task["id"]
        task_name = task.get("name", "未命名")
        keyword = task.get("keyword", "")
        model_id = task.get("model_id", "")
        result = ""

        print(f"[任务执行] 开始: {task_name} | 关键词: {keyword}")

        # 1. 获取模型配置
        model_config = self.config.get_model(model_id)
        if not model_config:
            model_config = self.config.get_default_model()
        if not model_config:
            result = "## 执行失败\n\n未配置任何模型，请先在「模型配置中心」添加模型。"
            self._save_result(task_id, result)
            print(f"[任务执行] 失败: 未配置模型")
            return result

        # 2. 搜索
        search_results = []
        try:
            search_results = await search_web(keyword)
            print(f"[任务执行] 搜索完成，获取 {len(search_results)} 条结果")
        except Exception as e:
            print(f"[任务执行] 搜索失败: {e}")

        # 3. LLM 整理
        try:
            result = await summarize_with_llm(model_config, keyword, search_results)
        except Exception as e:
            result = f"## 执行异常\n\nLLM 整理失败: {str(e)}"
            print(f"[任务执行] LLM 调用失败: {e}")

        # 4. 保存结果
        self._save_result(task_id, result)

        # 5. 更新最后执行时间
        self.config.update_task(task_id, {"last_run": datetime.now().isoformat()})
        print(f"[任务执行] 完成: {task_name}")
        return result

    def _save_result(self, task_id: str, result: str):
        os.makedirs(RESULTS_DIR, exist_ok=True)
        filepath = os.path.join(RESULTS_DIR, f"{task_id}.json")
        data = {
            "task_id": task_id,
            "result": result,
            "timestamp": datetime.now().isoformat(),
        }
        with open(filepath, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)

    def get_result(self, task_id: str) -> Optional[dict]:
        filepath = os.path.join(RESULTS_DIR, f"{task_id}.json")
        if os.path.exists(filepath):
            with open(filepath, "r", encoding="utf-8") as f:
                return json.load(f)
        return None

    def get_all_results(self) -> dict:
        results = {}
        if not os.path.exists(RESULTS_DIR):
            return results
        for fname in os.listdir(RESULTS_DIR):
            if fname.endswith(".json"):
                task_id = fname[:-5]
                try:
                    with open(os.path.join(RESULTS_DIR, fname), "r", encoding="utf-8") as f:
                        results[task_id] = json.load(f)
                except (json.JSONDecodeError, IOError):
                    pass
        return results

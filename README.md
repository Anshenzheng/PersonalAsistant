# AI 智能助理

基于 Python (FastAPI) + React + DeepSeek 的个人智能助理。

- **对话窗口**：支持 SSE 流式输出，回复内容支持 Markdown 格式化渲染（标题、列表、表格、代码块等）
- **模型配置中心**：配置 DeepSeek（或任意 OpenAI 兼容）模型，支持多个模型切换、API Key、Base URL、温度等参数，测试连接
- **任务配置中心**：添加定时搜集任务（每天/每周/每隔N小时/分钟），到期自动运行 DeepSeek 整理资料并推送；支持暂停、恢复、立即执行、查看历史

---

## 项目结构

```
PersonalAsistant/
├── backend/
│   ├── main.py              # FastAPI 主程序
│   ├── config_manager.py    # 本地 JSON 配置管理
│   ├── scheduler.py         # APScheduler 定时任务调度
│   ├── requirements.txt
│   └── config/
│       ├── models.json      # 模型配置（含 API Key）
│       └── tasks.json       # 任务配置
├── frontend/
│   ├── src/pages/
│   │   ├── ChatPage.jsx     # 聊天窗口（SSE + Markdown）
│   │   ├── ModelConfig.jsx  # 模型配置中心
│   │   └── TaskConfig.jsx   # 任务配置中心
│   ├── vite.config.js       # Vite（代理 /api → :8000）
│   └── package.json
├── start.sh                 # Git Bash / WSL 一键启动
└── start.bat                # Windows CMD 一键启动
```

---

## 启动方式

### 方式一（推荐）

```bash
bash start.sh       # Git Bash / WSL / Linux
start.bat           # Windows CMD
```

### 方式二（手动）

```bash
# 终端 1：启动后端（端口 8000）
cd backend
uvicorn main:app --reload --port 8000

# 终端 2：启动前端（端口 3000）
cd frontend
npm run dev
```

| 服务       | 地址                      |
|------------|---------------------------|
| 前端界面   | http://localhost:3000     |
| 后端 Swagger | http://localhost:8000/docs |

---

## 验证步骤

### 1. 配置模型

1. 访问 **http://localhost:3000** → 左侧点击「**模型配置**」
2. 点击「**添加模型**」，填写：
   - 名称：`DeepSeek V3`
   - 模型名称：`deepseek-chat`
   - API Key：你的 DeepSeek API Key（[获取地址](https://platform.deepseek.com)）
3. 点击「**测试连接**」确认成功 → 打开「设为默认模型」→ 保存

### 2. 聊天测试

1. 切换到「**对话**」，在底部输入框输入问题，按 Enter 发送
2. 观察流式 Markdown 回复（标题、列表、代码块等均会格式化渲染）

### 3. 定时任务

1. 切换到「**任务配置**」→ 点击「**添加定时任务**」
2. 示例：名称 `每日AI新闻`，关键词 `AI最新进展`（回车添加），调度 `每天 09:00`
3. 保存后点击 ⚡ **立即执行** 查看报告；⏸ 暂停 / ▶ 恢复；🕘 查看历史

---

## ⚠️ 安全提醒

`backend/config/models.json` 明文保存 API Key。该文件已加入 `.gitignore`，请勿手动提交到公开仓库。

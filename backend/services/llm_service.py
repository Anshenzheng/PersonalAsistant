"""大模型调用服务 - 兼容 OpenAI 协议的 Chat Completions API"""

import httpx
from typing import Dict, List, Optional


async def call_llm(model_config: Dict, messages: List[Dict]) -> str:
    """
    调用 LLM 并返回文本。
    model_config 需要: api_base, api_key, model_name
    messages: OpenAI 格式的对话列表
    """
    api_base = model_config.get("api_base", "").rstrip("/")
    api_key = model_config.get("api_key", "")
    model_name = model_config.get("model_name", "deepseek-chat")

    url = f"{api_base}/chat/completions"
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {api_key}",
    }
    payload = {"model": model_name, "messages": messages, "temperature": 0.7}

    async with httpx.AsyncClient(timeout=120.0) as client:
        try:
            resp = await client.post(url, json=payload, headers=headers)
            resp.raise_for_status()
            data = resp.json()
            return data["choices"][0]["message"]["content"]
        except httpx.ConnectError:
            return f"❌ 无法连接到模型服务: {url}"
        except httpx.TimeoutException:
            return "❌ 请求超时，请检查模型服务是否正常响应"
        except httpx.HTTPStatusError as e:
            return f"❌ 模型服务返回错误: HTTP {e.response.status_code} - {e.response.text[:300]}"
        except (KeyError, IndexError):
            return f"❌ 模型响应格式异常: {resp.text[:500]}"
        except Exception as e:
            return f"❌ 调用模型失败: {str(e)}"


async def summarize_with_llm(model_config: Dict, keyword: str, search_results: List[Dict]) -> str:
    """用 LLM 将搜索结果整理成 Markdown 格式的报告"""
    if not search_results:
        return f"# 🔍 搜索结果：{keyword}\n\n> 未找到相关搜索结果，请检查网络连接或尝试其他关键词。"

    context_parts = []
    for i, r in enumerate(search_results, 1):
        context_parts.append(
            f"[{i}] {r.get('title', '无标题')}\n"
            f"链接: {r.get('url', '')}\n"
            f"摘要: {r.get('snippet', '无摘要')}\n"
        )
    context = "\n".join(context_parts)

    messages = [
        {
            "role": "system",
            "content": (
                "你是一个专业的信息整理助手。请根据提供的搜索结果，整理成一份结构清晰、"
                "信息丰富的 Markdown 格式报告。要求：\n"
                "1. 使用合适的标题层级（##、###）\n"
                "2. 包含要点列表\n"
                "3. 对重要信息使用**加粗**\n"
                "4. 在末尾列出参考来源链接\n"
                "5. 内容要准确、有深度、易读"
            ),
        },
        {
            "role": "user",
            "content": f"请根据以下关于「{keyword}」的搜索结果，整理成一份 Markdown 格式的信息摘要报告：\n\n{context}",
        },
    ]
    return await call_llm(model_config, messages)

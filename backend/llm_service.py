import httpx
import config


async def call_llm(messages: list[dict], model_id: str | None = None) -> str:
    model_cfg = None
    if model_id:
        for m in config.get_models():
            if m["id"] == model_id:
                model_cfg = m
                break
    if not model_cfg:
        model_cfg = config.get_default_model()
    if not model_cfg:
        return "未配置模型，请先在配置中心添加模型。"

    headers = {
        "Authorization": f"Bearer {model_cfg['api_key']}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": model_cfg["model_name"],
        "messages": messages,
        "max_tokens": model_cfg.get("max_tokens", 4096),
        "temperature": model_cfg.get("temperature", 0.7),
    }

    try:
        resp = await httpx.AsyncClient(timeout=60).post(
            f"{model_cfg['api_base']}/chat/completions",
            headers=headers,
            json=payload,
        )
        resp.raise_for_status()
        data = resp.json()
        return data["choices"][0]["message"]["content"]
    except httpx.HTTPStatusError as e:
        return f"模型调用失败 (HTTP {e.response.status_code}): {e.response.text[:200]}"
    except Exception as e:
        return f"模型调用异常: {str(e)}"
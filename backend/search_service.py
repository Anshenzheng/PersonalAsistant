from duckduckgo_search import DDGS


def search_web(query: str, max_results: int = 8) -> list[dict]:
    try:
        with DDGS() as ddgs:
            results = list(ddgs.text(query, max_results=max_results))
        return results
    except Exception as e:
        return [{"title": "搜索失败", "body": str(e), "href": ""}]


def format_search_results(query: str, results: list[dict]) -> str:
    if not results:
        return f"未找到与「{query}」相关的结果。"
    text = f"## 🔍 搜索: {query}\n\n"
    for i, r in enumerate(results, 1):
        title = r.get("title", "无标题")
        body = r.get("body", "无摘要")
        href = r.get("href", "")
        text += f"### {i}. {title}\n{body}\n"
        if href:
            text += f"[查看原文]({href})\n"
        text += "\n"
    return text
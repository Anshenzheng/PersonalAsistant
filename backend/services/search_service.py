from duckduckgo_search import DDGS


def search_web(keyword: str, max_results: int = 10) -> str:
    try:
        with DDGS() as ddgs:
            results = list(ddgs.text(keyword, max_results=max_results))
        if not results:
            return f"未找到与「{keyword}」相关的搜索结果。"
        formatted = []
        for i, r in enumerate(results, 1):
            title = r.get("title", "无标题")
            body = r.get("body", "无摘要")
            href = r.get("href", "")
            formatted.append(f"{i}. **{title}**\n   {body}\n   链接: {href}")
        return "\n\n".join(formatted)
    except Exception as e:
        return f"搜索出错: {str(e)}"

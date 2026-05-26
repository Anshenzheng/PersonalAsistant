"""网络搜索服务 - 使用 Bing 搜索引擎"""

import asyncio
from typing import List, Dict

import httpx
from lxml import html as lxml_html

BING_SEARCH_URL = "https://www.bing.com/search"
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/120.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
}


async def search_web(keyword: str, max_results: int = 10) -> List[Dict[str, str]]:
    """异步搜索 Bing，返回 [{title, url, snippet}, ...]"""

    def _do_search():
        params = {"q": keyword, "count": str(max_results)}
        try:
            r = httpx.get(
                BING_SEARCH_URL,
                params=params,
                headers=HEADERS,
                timeout=20,
                follow_redirects=True,
            )
            r.raise_for_status()
        except Exception as e:
            print(f"[搜索] 请求失败: {e}")
            return []

        results = []
        try:
            tree = lxml_html.fromstring(r.text)
            items = tree.cssselect("li.b_algo")
            for item in items:
                title_el = item.cssselect("h2 a")
                if not title_el:
                    continue
                title = title_el[0].text_content().strip()
                href = title_el[0].get("href", "").strip()
                if not href or not href.startswith("http"):
                    continue
                snippet_el = item.cssselect(".b_caption p")
                snippet = snippet_el[0].text_content().strip() if snippet_el else ""
                results.append({
                    "title": title,
                    "url": href,
                    "snippet": snippet,
                })
        except Exception as e:
            print(f"[搜索] 解析失败: {e}")
        return results

    results = await asyncio.to_thread(_do_search)
    print(f"[搜索] '{keyword}' -> {len(results)} 条结果")
    return results

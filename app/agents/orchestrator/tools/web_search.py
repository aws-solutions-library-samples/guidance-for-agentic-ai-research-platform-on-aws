import json

from ddgs import DDGS
from strands import tool


@tool(
    name="web-search",
    context=True,
    inputSchema={
        "json": {
            "type": "object",
            "properties": {
                "query": {
                    "type": "string",
                    "description": "The search query to look up",
                },
                "timelimit": {
                    "type": "string",
                    "description": "Time limit for results: d (day), w (week), m (month), y (year). Optional",
                    "enum": ["d", "w", "m", "y"],
                },
            },
            "required": ["query"],
        }
    },
)
def web_search(
    query: str,
    timelimit: str | None = None,
):
    """Search the web for information on any topic.
    This tool uses DuckDuckGo to search the web and returns relevant results.
    Use this when you need to find current information, articles, or general web content.
    """
    try:
        results = DDGS().text(
            query=query,
            region="us-en",
            safesearch="moderate",
            timelimit=timelimit,
            max_results=6,
            backend="auto",
        )
        return json.dumps(results)
    except Exception as e:
        return {"error": f"Web search failed: {str(e)}"}


@tool(
    name="news-search",
    context=True,
    inputSchema={
        "json": {
            "type": "object",
            "properties": {
                "query": {
                    "type": "string",
                    "description": "The news search query",
                },
                "region": {
                    "type": "string",
                    "description": "Region code (e.g., us-en, uk-en, ru-ru). Defaults to us-en",
                    "default": "us-en",
                },
                "timelimit": {
                    "type": "string",
                    "description": "Time limit for news: d (day), w (week), m (month). Optional",
                    "enum": ["d", "w", "m"],
                },
            },
            "required": ["query"],
        }
    },
)
def news_search(
    query: str,
    region: str = "us-en",
    timelimit: str | None = None,
):
    """Search for recent news articles on any topic.
    This tool uses DuckDuckGo to search for news and returns recent articles with dates, titles, and sources.
    Use this when you need current news, recent events, or time-sensitive information.
    """
    try:
        results = DDGS().news(
            query=query,
            region=region,
            safesearch="moderate",
            timelimit=timelimit,
            max_results=6,
            backend="auto",
        )
        return json.dumps(results)
    except Exception as e:
        return {"error": f"News search failed: {str(e)}"}

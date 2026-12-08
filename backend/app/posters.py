"""Optional TMDB artwork lookup with an in-memory cache.

Set TMDB_API_KEY (v3 key) or TMDB_READ_TOKEN (v4 read access token).
Without either, poster fields are null and the UI draws its own poster art.
"""
from __future__ import annotations

import asyncio
import os

import httpx

TMDB_API_KEY = os.getenv("TMDB_API_KEY", "").strip()
TMDB_READ_TOKEN = os.getenv("TMDB_READ_TOKEN", "").strip()
ENABLED = bool(TMDB_API_KEY or TMDB_READ_TOKEN)
IMG = "https://image.tmdb.org/t/p/"

_cache: dict[int, dict] = {}
_sem = asyncio.Semaphore(8)
_client: httpx.AsyncClient | None = None
EMPTY = {"poster_url": None, "backdrop_url": None, "overview": None}


def _http() -> httpx.AsyncClient:
    global _client
    if _client is None:
        headers = {"Authorization": f"Bearer {TMDB_READ_TOKEN}"} if TMDB_READ_TOKEN else {}
        _client = httpx.AsyncClient(base_url="https://api.themoviedb.org/3", timeout=4.0, headers=headers)
    return _client


async def _search(title: str, year: int | None) -> dict | None:
    params = {"query": title, "include_adult": "false"}
    if TMDB_API_KEY:
        params["api_key"] = TMDB_API_KEY
    if year:
        params["year"] = str(year)
    r = await _http().get("/search/movie", params=params)
    r.raise_for_status()
    results = r.json().get("results") or []
    return results[0] if results else None


async def lookup(movie_id: int, title: str, alt_title: str | None, year: int | None) -> dict:
    if not ENABLED:
        return EMPTY
    if movie_id in _cache:
        return _cache[movie_id]
    async with _sem:
        hit = None
        try:
            for q, y in ((title, year), (alt_title, year), (title, None)):
                if q:
                    hit = await _search(q, y)
                    if hit:
                        break
        except Exception:
            return EMPTY  # network hiccup: do not cache, try again next time
    data = dict(EMPTY)
    if hit:
        if hit.get("poster_path"):
            data["poster_url"] = IMG + "w500" + hit["poster_path"]
        if hit.get("backdrop_path"):
            data["backdrop_url"] = IMG + "w1280" + hit["backdrop_path"]
        data["overview"] = hit.get("overview") or None
    _cache[movie_id] = data
    return data


async def enrich(items: list[dict]) -> list[dict]:
    if not ENABLED or not items:
        for it in items:
            it.update(EMPTY)
        return items
    found = await asyncio.gather(*(lookup(i["movie_id"], i["title"], i.get("alt_title"), i.get("year")) for i in items))
    for it, art in zip(items, found):
        it.update(art)
    return items


async def close() -> None:
    if _client is not None:
        await _client.aclose()

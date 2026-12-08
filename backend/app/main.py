import os
from contextlib import asynccontextmanager

from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI, HTTPException, Query  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402
from fastapi.middleware.gzip import GZipMiddleware  # noqa: E402

from . import posters  # noqa: E402
from .recommender import engine  # noqa: E402


@asynccontextmanager
async def lifespan(_app: FastAPI):
    yield
    await posters.close()


app = FastAPI(
    title="CineMatch Recommendation API",
    version="2.0.0",
    description="Item-based and user-based collaborative filtering on MovieLens 100K.",
    lifespan=lifespan,
)

# ALLOWED_ORIGINS: comma-separated list, e.g. "https://cinematch.vercel.app".
# "*" (default) allows any site. Vercel preview URLs are allowed by regex.
origins = [o.strip().rstrip("/") for o in os.getenv("ALLOWED_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=os.getenv("ALLOWED_ORIGIN_REGEX", r"https://.*\.vercel\.app"),
    allow_credentials=False,
    allow_methods=["GET", "OPTIONS"],
    allow_headers=["*"],
)
app.add_middleware(GZipMiddleware, minimum_size=1000)


def _bad(e: ValueError):
    raise HTTPException(status_code=404, detail=str(e))


@app.get("/", include_in_schema=False)
def root():
    return {"name": "CineMatch API", "docs": "/docs", "health": "/api/health"}


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "model_loaded": True,
        "movies": engine.movie_count,
        "users": engine.user_count,
        "ratings": engine.rating_count,
        "user_id_range": [int(engine.user_ids.min()), int(engine.user_ids.max())],
        "posters": posters.ENABLED,
    }


@app.get("/api/genres")
def genres():
    return engine.genres


@app.get("/api/movies")
async def movies(
    q: str = Query("", max_length=100),
    genre: str | None = Query(None, max_length=40),
    sort: str = Query("popular", pattern="^(popular|rating|newest|title)$"),
    limit: int = Query(24, ge=1, le=60),
    offset: int = Query(0, ge=0),
    art: bool = Query(True, description="Include TMDB poster URLs"),
):
    items = [engine.to_dict(m) for m in engine.search(q, limit, offset, genre, sort)]
    if art:
        await posters.enrich(items)
    return {"total": engine.count(q, genre), "offset": offset, "items": items}


@app.get("/api/movies/{movie_id}")
async def movie(movie_id: int):
    try:
        m = engine.get(movie_id)
    except ValueError as e:
        _bad(e)
    return (await posters.enrich([engine.to_dict(m)]))[0]


@app.get("/api/recommend/movie")
async def recommend_movie(
    movie_id: int | None = None,
    movie_name: str | None = Query(None, max_length=120),
    top_n: int = Query(12, ge=1, le=40),
    min_ratings: int = Query(5, ge=1, le=200),
):
    try:
        if movie_id is not None:
            seed = engine.get(movie_id)
        elif movie_name:
            seed = engine.find(movie_name)
        else:
            raise ValueError("Provide movie_id or movie_name.")
        recs = engine.similar(seed.movie_id, top_n, min_ratings)
    except ValueError as e:
        _bad(e)
    items = [engine.to_dict(m, score=round(s, 4)) for m, s in recs]
    seed_d = engine.to_dict(seed)
    await posters.enrich(items + [seed_d])
    return {"mode": "item-based", "seed": seed_d, "recommendations": items}


@app.get("/api/recommend/user")
async def recommend_user(
    user_id: int,
    top_n: int = Query(12, ge=1, le=40),
    k_neighbors: int = Query(5, ge=1, le=100),
):
    try:
        profile = engine.user_profile(user_id)
        recs = engine.for_user(user_id, top_n, k_neighbors)
    except ValueError as e:
        _bad(e)
    items = [engine.to_dict(m, score=round(s, 4), predicted_rating=p) for m, s, p in recs]
    await posters.enrich(items + profile["favorites"])
    return {"mode": "user-based", "profile": profile, "recommendations": items}

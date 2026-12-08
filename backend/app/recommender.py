"""Collaborative-filtering engine (same maths as the notebook, numpy only).

* Item-based: cosine similarity between movie rating vectors
  (== cosine_similarity(user_item.T) in the notebook).
* User-based: cosine similarity between users, top-k neighbours,
  weighted average of their ratings, already-seen movies removed.

Both matrices are rebuilt from data/ratings.csv at startup, which takes well
under a second for MovieLens-100K and keeps the deploy free of pickles.
"""
from __future__ import annotations

import csv
import re
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

DATA_DIR = Path(__file__).resolve().parents[1] / "data"
ARTICLES = r"(The|A|An|Les|La|Le|L'|Il|Das|Die|Der|El|Los|Las|Lo|Les)"


def _fold(s: str) -> str:
    s = unicodedata.normalize("NFKD", s)
    return "".join(c for c in s if not unicodedata.combining(c)).lower()


def clean_title(raw: str) -> tuple[str, str | None, int | None]:
    """'Godfather: Part II, The (1974)' -> ('The Godfather: Part II', None, 1974)."""
    t = raw.strip()
    year = None
    m = re.search(r"\s*\((\d{4})\)\s*$", t)
    if m:
        year, t = int(m.group(1)), t[: m.start()].strip()
    alt = None
    m = re.search(r"\s*\(([^()]+)\)\s*$", t)
    if m and m.start() > 0:
        alt, t = m.group(1).strip(), t[: m.start()].strip()
    m = re.match(rf"^(.*),\s*{ARTICLES}$", t)
    if m:
        art = m.group(2)
        t = f"{art}{'' if art.endswith(chr(39)) else ' '}{m.group(1)}"
    if alt:
        m = re.match(rf"^(.*),\s*{ARTICLES}$", alt)
        if m:
            alt = f"{m.group(2)} {m.group(1)}"
    return t, alt, year


@dataclass
class Movie:
    movie_id: int
    raw_title: str
    title: str
    alt_title: str | None
    year: int | None
    genres: list[str]
    rating_count: int = 0
    rating_avg: float | None = None
    popularity: float = 0.0
    search_key: str = field(default="", repr=False)


class RecommenderEngine:
    def __init__(self, data_dir: Path = DATA_DIR, prior_votes: int = 25):
        self.data_dir = Path(data_dir)
        self.prior_votes = prior_votes
        self.load()

    # ------------------------------------------------------------------ load
    def load(self) -> None:
        movies: dict[int, Movie] = {}
        with open(self.data_dir / "movies.csv", encoding="utf-8") as f:
            for r in csv.DictReader(f):
                mid = int(r["movie_id"])
                title, alt, year = clean_title(r["title"])
                if year is None and r.get("release_date"):
                    m = re.search(r"(\d{2,4})$", r["release_date"])
                    if m:
                        y = int(m.group(1))
                        year = y if y > 999 else (1900 + y if y > 25 else 2000 + y)
                genres = [g for g in (r.get("genres") or "").split("|") if g]
                movies[mid] = Movie(mid, r["title"], title, alt, year, genres)
                movies[mid].search_key = _fold(f"{title} {alt or ''} {r['title']}")

        users, items, vals = [], [], []
        with open(self.data_dir / "ratings.csv", encoding="utf-8") as f:
            for r in csv.DictReader(f):
                users.append(int(r["user_id"]))
                items.append(int(r["movie_id"]))
                vals.append(float(r["rating"]))

        self.user_ids = np.array(sorted(set(users)))
        self.movie_ids = np.array(sorted(movies))
        self.u_index = {int(u): i for i, u in enumerate(self.user_ids)}
        self.m_index = {int(m): i for i, m in enumerate(self.movie_ids)}

        R = np.zeros((len(self.user_ids), len(self.movie_ids)), dtype=np.float32)
        for u, m, v in zip(users, items, vals):
            if m in self.m_index:
                R[self.u_index[u], self.m_index[m]] = v
        self.R = R

        # item-item cosine similarity (identical to sklearn cosine_similarity(R.T))
        norms = np.linalg.norm(R, axis=0)
        norms[norms == 0] = 1.0
        Rn = R / norms
        self.item_sim = (Rn.T @ Rn).astype(np.float32)

        # user vectors normalised once for user-user cosine
        un = np.linalg.norm(R, axis=1, keepdims=True)
        un[un == 0] = 1.0
        self.R_user_norm = R / un

        # popularity stats (Bayesian average so 1-vote 5-star films do not dominate)
        counts = (R > 0).sum(axis=0)
        sums = R.sum(axis=0)
        global_mean = float(sums.sum() / max(counts.sum(), 1))
        self.global_mean = global_mean
        for mid, i in self.m_index.items():
            mv = movies[mid]
            mv.rating_count = int(counts[i])
            mv.rating_avg = round(float(sums[i] / counts[i]), 2) if counts[i] else None
            mv.popularity = float(
                (sums[i] + self.prior_votes * global_mean) / (counts[i] + self.prior_votes)
            )
        self.counts = counts
        # MovieLens ships one placeholder row titled "unknown"; hide it
        self.movies = {k: v for k, v in movies.items() if v.title.lower() != "unknown"}
        self.genres = sorted({g for m in self.movies.values() for g in m.genres})

    # --------------------------------------------------------------- helpers
    @property
    def movie_count(self) -> int:
        return len(self.movies)

    @property
    def user_count(self) -> int:
        return len(self.user_ids)

    @property
    def rating_count(self) -> int:
        return int((self.R > 0).sum())

    def to_dict(self, m: Movie, **extra) -> dict:
        d = {
            "movie_id": m.movie_id,
            "title": m.title,
            "original_title": m.raw_title,
            "alt_title": m.alt_title,
            "year": m.year,
            "genres": m.genres,
            "rating_avg": m.rating_avg,
            "rating_count": m.rating_count,
        }
        d.update(extra)
        return d

    def get(self, movie_id: int) -> Movie:
        if movie_id not in self.movies:
            raise ValueError(f"Movie {movie_id} was not found.")
        return self.movies[movie_id]

    def find(self, name: str) -> Movie:
        q = _fold(name.strip())
        q_noyear = re.sub(r"\s*\(\d{4}\)\s*$", "", q)
        if not q_noyear:
            raise ValueError("Please enter a movie title.")
        exact = [m for m in self.movies.values()
                 if _fold(m.title) == q_noyear or _fold(m.raw_title) == q]
        if exact:
            return max(exact, key=lambda m: m.rating_count)
        hits = self.search(name, limit=1)
        if not hits:
            raise ValueError(f"Movie not found: {name}")
        return hits[0]

    # ---------------------------------------------------------------- browse
    def search(self, q: str = "", limit: int = 24, offset: int = 0, genre: str | None = None,
               sort: str = "popular") -> list[Movie]:
        items = list(self.movies.values())
        if genre:
            g = genre.lower()
            items = [m for m in items if any(x.lower() == g for x in m.genres)]
        qf = _fold(q.strip())
        if qf:
            terms = qf.split()
            items = [m for m in items if all(t in m.search_key for t in terms)]

            def rank(m: Movie):
                t = _fold(m.title)
                return (0 if t == qf else 1 if t.startswith(qf) else 2, -m.rating_count)
            items.sort(key=rank)
        else:
            keys = {
                "popular": lambda m: -m.rating_count,
                "rating": lambda m: -m.popularity,
                "newest": lambda m: -(m.year or 0),
                "title": lambda m: m.title.lower(),
            }
            items.sort(key=keys.get(sort, keys["popular"]))
        return items[offset: offset + limit]

    def count(self, q: str = "", genre: str | None = None) -> int:
        return len(self.search(q, limit=10**9, genre=genre))

    # ------------------------------------------------------- recommendations
    def similar(self, movie_id: int, top_n: int = 12, min_ratings: int = 5) -> list[tuple[Movie, float]]:
        self.get(movie_id)
        i = self.m_index[movie_id]
        sims = self.item_sim[i].copy()
        sims[i] = -np.inf
        sims[self.counts < min_ratings] = -np.inf
        out = []
        for j in np.argsort(-sims):
            if not np.isfinite(sims[j]):
                break
            mid = int(self.movie_ids[j])
            if mid in self.movies:
                out.append((self.movies[mid], float(sims[j])))
            if len(out) >= top_n:
                break
        return out

    def user_profile(self, user_id: int, top: int = 6) -> dict:
        if user_id not in self.u_index:
            raise ValueError(
                f"User {user_id} was not found. Valid IDs are {self.user_ids.min()}-{self.user_ids.max()}."
            )
        row = self.R[self.u_index[user_id]]
        rated = np.nonzero(row)[0]
        order = sorted(rated, key=lambda j: (-row[j], -self.counts[j]))
        fav = [self.movies[int(self.movie_ids[j])] for j in order
               if int(self.movie_ids[j]) in self.movies][:top]
        return {
            "user_id": user_id,
            "ratings": int(len(rated)),
            "average": round(float(row[rated].mean()), 2) if len(rated) else None,
            "favorites": [self.to_dict(m, user_rating=float(row[self.m_index[m.movie_id]])) for m in fav],
        }

    def for_user(self, user_id: int, top_n: int = 12, k_neighbors: int = 5) -> list[tuple[Movie, float, float | None]]:
        if user_id not in self.u_index:
            raise ValueError(
                f"User {user_id} was not found. Valid IDs are {self.user_ids.min()}-{self.user_ids.max()}."
            )
        u = self.u_index[user_id]
        sims = self.R_user_norm @ self.R_user_norm[u]
        sims[u] = -np.inf
        nb = np.argsort(-sims)[:k_neighbors]
        w = sims[nb]
        ratings = self.R[nb]
        denom = np.abs(w).sum()
        scores = (w @ ratings) / denom if denom else np.zeros(self.R.shape[1])
        # predicted rating among neighbours that actually rated each movie
        rated_w = (ratings > 0).T @ w
        predicted = np.divide(w @ ratings, rated_w, out=np.zeros_like(scores), where=rated_w > 0)
        scores = scores.astype(np.float64)
        scores[self.R[u] > 0] = -np.inf
        out = []
        for j in np.argsort(-scores):
            if not np.isfinite(scores[j]) or scores[j] <= 0:
                break
            mid = int(self.movie_ids[j])
            if mid in self.movies:
                out.append((self.movies[mid], float(scores[j]), round(float(predicted[j]), 2)))
            if len(out) >= top_n:
                break
        return out


engine = RecommenderEngine()

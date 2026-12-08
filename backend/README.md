---
title: CineMatch API
emoji: 🎬
colorFrom: red
colorTo: gray
sdk: docker
app_port: 7860
pinned: false
short_description: Movie recommendation API (collaborative filtering)
---

# CineMatch API

FastAPI service for the MovieLens-100K collaborative-filtering model.
This folder is self-contained: push it as a Hugging Face **Docker Space**
or deploy it on **Render** (see the main README).

| Endpoint | What it does |
|---|---|
| `GET /api/health` | Status, counts, valid user-ID range |
| `GET /api/movies?q=&genre=&sort=popular\|rating\|newest\|title&limit=&offset=` | Browse / search |
| `GET /api/movies/{id}` | One movie |
| `GET /api/genres` | Genre list |
| `GET /api/recommend/movie?movie_id=` (or `movie_name=`) `&top_n=` | Item-based CF |
| `GET /api/recommend/user?user_id=&top_n=&k_neighbors=` | User-based CF |

Interactive docs: `/docs`

## Run locally

```bash
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## Data

`data/movies.csv` and `data/ratings.csv` were exported from the notebook's
`movie_info.pkl` and `user_item_matrix.pkl` with `scripts/export_from_pkl.py`.
At startup the API rebuilds the user-item matrix and the cosine item-similarity
matrix from them (identical to `item_similarity.pkl`, < 1 s).

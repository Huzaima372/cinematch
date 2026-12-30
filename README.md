# 🎬 CineMatch: Movie Recommendation System

A full-stack movie recommender built from `docs/02_Movie_Recommendation_System.ipynb`
(MovieLens 100K: 943 users, 1,682 movies, 100,000 ratings).

- **Backend:** FastAPI + NumPy. It serves item-based and user-based collaborative filtering → deploy to **Render** or **Hugging Face Spaces**
- **Frontend:** React + Vite. The UI is dark and fully responsive → deploy to **Vercel**

```
cinematch/
├── backend/                 ← API (self-contained; this folder is the HF Space)
│   ├── app/                 main.py · recommender.py · posters.py
│   ├── data/                movies.csv · ratings.csv  (the trained model's data)
│   ├── scripts/             export_from_pkl.py
│   ├── Dockerfile           used by Hugging Face (and optional on Render)
│   ├── requirements.txt
│   └── README.md            includes the Hugging Face Space config header
├── frontend/                ← React app (deploy to Vercel)
│   ├── src/ …
│   ├── vercel.json
│   └── .env.example         VITE_API_URL=
├── render.yaml              ← Render Blueprint (one-click backend)
└── docs/                    the original notebook
```

### What changed from the original project
- **The pickles became CSV.** The `.pkl` files were 35 MB, and they only load with the exact pandas version that created them. The same data now lives in `backend/data/*.csv` (1.1 MB). On startup the API rebuilds the user-item matrix and the item-similarity matrix from these files in under a second. I checked the rebuilt matrices against the original PKLs: the max difference is about 1e-6. There are no binary files left, so you don't need Git LFS.
- The backend runs on **NumPy alone**. pandas and scikit-learn are no longer needed, so builds are faster and the API fits easily in Render's free 512 MB.
- MovieLens titles are cleaned up for display (`"Godfather: Part II, The (1974)"` → *The Godfather: Part II*). Real years and genres are shown, plus average rating and rating count.
- **CORS** is configurable, and calls from `*.vercel.app` are allowed automatically.
- The frontend reads the backend address from `VITE_API_URL`. If a free-tier server is asleep, the UI shows a "waking up the server" banner.
- Item-based recommendations skip movies with fewer than 5 ratings (`min_ratings`). Movies rated by only one or two people otherwise produce noisy 100% matches.

---

## 1 · Put the project on GitHub

```bash
cd cinematch
git init
git add .
git commit -m "CineMatch"
git branch -M main
git remote add origin https://github.com/<you>/cinematch.git
git push -u origin main
```

---

## 2 · Deploy the backend (choose **one**)

### Option A: Render
1. Go to <https://dashboard.render.com> → **New +** → **Blueprint** → select your repo.
   Render reads `render.yaml` and creates **cinematch-api** on the free plan.
2. *(Optional)* For real posters, set `TMDB_API_KEY` under **Environment**.
3. Wait until the deploy shows "Live", then open `https://cinematch-api.onrender.com/api/health`.

<details><summary>Manual setup, without the Blueprint</summary>

New + → **Web Service** → repo →
- Root Directory: `backend`
- Runtime: `Python 3`
- Build Command: `pip install -r requirements.txt`
- Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Environment: `PYTHON_VERSION=3.11.9`
</details>

> A free Render service goes to sleep after 15 minutes without traffic. The first request after that takes about 30–60 seconds. The frontend waits and retries automatically.

### Option B: Hugging Face Spaces (Docker)
1. Go to <https://huggingface.co/new-space> → name it `cinematch-api` → SDK **Docker** → *Blank* → **Create**.
2. Upload the **contents of `backend/`** (not the folder itself) to the Space root. You can do this either way:
   - **Web:** *Files* → *Add file* → *Upload files* → drag in `app/`, `data/`, `Dockerfile`, `requirements.txt`, `README.md`.
   - **Git:**
     ```bash
     git clone https://huggingface.co/spaces/<hf-user>/cinematch-api hf-space
     cp -r backend/* backend/.dockerignore hf-space/
     cd hf-space && git add . && git commit -m "deploy" && git push
     ```
     (Hugging Face asks for an access token with *write* permission as the password.)
3. *(Optional)* Settings → **Variables and secrets** → add the secret `TMDB_API_KEY`.
4. Once the Space shows *Running*, the API is at `https://<hf-user>-cinematch-api.hf.space/api/health`.

> The Space must be **public**. A private Space can't be called from the Vercel site.

---

## 3 · Deploy the frontend to Vercel
1. Go to <https://vercel.com/new> → import the GitHub repo.
2. **Root Directory:** `frontend` (click *Edit*). Vercel detects Vite automatically.
3. **Environment Variables:** add
   `VITE_API_URL` = your backend URL with **no trailing slash**, for example
   `https://cinematch-api.onrender.com` or `https://<hf-user>-cinematch-api.hf.space`
4. **Deploy.** If you change `VITE_API_URL` later, redeploy, because it is baked in at build time.

### Lock down CORS (optional)
Once you know your Vercel URL, set this on the backend (Render env var or HF secret):
`ALLOWED_ORIGINS=https://your-app.vercel.app`
`*.vercel.app` preview URLs stay allowed through `ALLOWED_ORIGIN_REGEX`.

---

## Environment variables

| Where | Name | Required | Purpose |
|---|---|---|---|
| Vercel | `VITE_API_URL` | **yes** | Backend base URL |
| Backend | `TMDB_API_KEY` *or* `TMDB_READ_TOKEN` | no | Real posters, backdrops and plot summaries from TMDB (free key: themoviedb.org → Settings → API). Without it, the UI draws its own posters. |
| Backend | `ALLOWED_ORIGINS` | no | Comma-separated frontend URLs. Default `*` |
| Backend | `ALLOWED_ORIGIN_REGEX` | no | Default `https://.*\.vercel\.app` |

---

## Run locally

```bash
# terminal 1 – API on :8000
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# terminal 2 – UI on :5173 (proxies /api → :8000)
cd frontend
npm install
npm run dev
```
Windows users can double-click `run_backend.bat` and `run_frontend.bat` instead.
Swagger docs: <http://localhost:8000/docs>

## API

| Endpoint | Description |
|---|---|
| `GET /api/health` | Status, counts, valid user-ID range |
| `GET /api/movies?q=&genre=&sort=&limit=&offset=` | Search and browse (`sort`: popular, rating, newest, title) |
| `GET /api/movies/{id}` | Movie details |
| `GET /api/genres` | Genres |
| `GET /api/recommend/movie?movie_id=1&top_n=12` | Item-based CF (`movie_name=` also works) |
| `GET /api/recommend/user?user_id=42&top_n=12&k_neighbors=10` | User-based CF with the viewer's profile |

### Compare the two recommendation modes

Use the same list length for both requests. First call
`/api/recommend/movie?movie_id=1&top_n=5` and note the seed film.
Then call `/api/recommend/user?user_id=42&top_n=5&k_neighbors=10` and inspect
the viewer profile. Count how many titles appear in both lists.

A small overlap is possible even when both endpoints work correctly. One ranks
films against a single title, while the other uses a viewer’s rating history.
See the [CineMatch project walkthrough](https://aneeqorax.site/work/cinematch/)
for how these choices appear in the interface.

## Retraining / new data
- **From the notebook's PKLs:** `python backend/scripts/export_from_pkl.py --pkl-dir path/to/pkls`
- **From any ratings data:** write `backend/data/ratings.csv` (`user_id,movie_id,rating`) and
  `backend/data/movies.csv` (`movie_id,title,release_date,genres` with genres separated by `|`), then redeploy.

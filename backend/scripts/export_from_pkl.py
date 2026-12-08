"""Convert the notebook's PKL artifacts into small, portable CSV files.

Pickled pandas objects break when the pandas version on the server differs
from the one that created them, and Hugging Face rejects binary pushes
without Git LFS/Xet. CSV avoids both problems. The API rebuilds the exact
same user-item matrix and item-similarity matrix from these files at startup.

Usage (from backend/):
    python scripts/export_from_pkl.py --pkl-dir path/to/model_artifacts
"""
import argparse
import csv
import pickle
from pathlib import Path

GENRES = ["unknown", "Action", "Adventure", "Animation", "Children's", "Comedy", "Crime",
          "Documentary", "Drama", "Fantasy", "Film-Noir", "Horror", "Musical", "Mystery",
          "Romance", "Sci-Fi", "Thriller", "War", "Western"]


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--pkl-dir", required=True)
    p.add_argument("--out", default=str(Path(__file__).resolve().parents[1] / "data"))
    a = p.parse_args()
    src, out = Path(a.pkl_dir), Path(a.out)
    out.mkdir(parents=True, exist_ok=True)

    with open(src / "movie_info.pkl", "rb") as f:
        movies = pickle.load(f)
    with open(src / "user_item_matrix.pkl", "rb") as f:
        ui = pickle.load(f)
    if "movie id" in movies.columns:
        movies = movies.rename(columns={"movie id": "movie_id"})

    with open(out / "movies.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["movie_id", "title", "release_date", "genres"])
        for _, r in movies.iterrows():
            genres = [g for g in GENRES if g in movies.columns and g != "unknown" and int(r[g]) == 1]
            if "genres" in movies.columns and not genres:
                genres = [g.strip() for g in str(r["genres"]).replace("|", ",").split(",") if g.strip()]
            rd = r.get("release date", r.get("release_date", ""))
            w.writerow([int(r["movie_id"]), str(r["movie title"]).strip(),
                        "" if rd != rd or rd is None else str(rd), "|".join(genres)])

    n = 0
    with open(out / "ratings.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["user_id", "movie_id", "rating"])
        cols = [int(c) for c in ui.columns]
        for uid, row in zip(ui.index, ui.to_numpy()):
            for mid, val in zip(cols, row):
                if val > 0:
                    w.writerow([int(uid), mid, f"{val:g}"])
                    n += 1
    print(f"Wrote {len(movies)} movies and {n} ratings to {out.resolve()}")


if __name__ == "__main__":
    main()

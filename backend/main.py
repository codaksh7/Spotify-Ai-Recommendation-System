import json
import numpy as np
from pathlib import Path
from typing import Optional, List
from contextlib import asynccontextmanager
from sklearn.metrics.pairwise import cosine_similarity
from collections import Counter

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel
import sqlite3

# ── CONFIG ────────────────────────────────────────────────────────────────────
PROJECT_ROOT    = Path(__file__).resolve().parent.parent
SONGS_DB_PATH   = PROJECT_ROOT / "data" / "features" / "songs_db.json"
EMBEDDINGS_PATH = PROJECT_ROOT / "data" / "models" / "embeddings" / "embeddings_scaled.npy"
SQLITE_PATH     = PROJECT_ROOT / "backend" / "userdata.db"
WAVEFORMS_PATH  = PROJECT_ROOT / "data" / "features" / "waveforms.json"
TASTE_WINDOW    = 50   # only look at last 50 plays for taste profile
# ──────────────────────────────────────────────────────────────────────────────

songs_db      = []
embeddings    = None
song_index    = {}
waveforms_db   = {}
cluster_ids   = []      # list of cluster id per song (index = embedding_idx)
cluster_centroids = {}  # cluster_id -> mean embedding vector

@asynccontextmanager
async def lifespan(app: FastAPI):
    global songs_db, embeddings, song_index, cluster_ids, cluster_centroids, waveforms_db

    print("🚀 Loading songs database...")
    with open(SONGS_DB_PATH, "r", encoding="utf-8") as f:
        songs_db = json.load(f)
    song_index = {s["id"]: s for s in songs_db}

    print("🧠 Loading embeddings...")
    embeddings = np.load(EMBEDDINGS_PATH)

    print("🌊 Loading waveforms...")
    if WAVEFORMS_PATH.exists():
        with open(WAVEFORMS_PATH) as f:
            waveforms_db = json.load(f)
        print(f"✅ Waveforms loaded: {len(waveforms_db)} songs")

    # Pre-compute cluster centroids for adjacency scoring
    print("📐 Computing cluster centroids...")
    cluster_map = {}
    for song in songs_db:
        c   = song["cluster"]
        idx = song["embedding_idx"]
        if c not in cluster_map:
            cluster_map[c] = []
        cluster_map[c].append(embeddings[idx])

    for c, vecs in cluster_map.items():
        cluster_centroids[c] = np.mean(vecs, axis=0)

    cluster_ids = [song_index[i]["cluster"] if i in song_index else -1
                   for i in range(len(embeddings))]

    print(f"✅ Ready! {len(songs_db)} songs | {len(cluster_centroids)} clusters")
    init_db()
    yield

app = FastAPI(title="Spotify AI Backend", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"],
)

# ── SQLite ────────────────────────────────────────────────────────────────────
def init_db():
    conn = sqlite3.connect(SQLITE_PATH)
    c = conn.cursor()
    c.execute("""CREATE TABLE IF NOT EXISTS listening_history (
        id        INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id   TEXT NOT NULL,
        song_id   INTEGER NOT NULL,
        played_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""")
    c.execute("""CREATE TABLE IF NOT EXISTS users (
        user_id   TEXT PRIMARY KEY,
        username  TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""")
    c.execute("INSERT OR IGNORE INTO users VALUES ('user1','Alex',CURRENT_TIMESTAMP)")
    c.execute("INSERT OR IGNORE INTO users VALUES ('user2','Jordan',CURRENT_TIMESTAMP)")
    conn.commit()
    conn.close()
    print("✅ SQLite ready — Alex, Jordan")

def get_db():
    return sqlite3.connect(SQLITE_PATH)

# ── Taste Profile (last 50 plays only) ───────────────────────────────────────
def build_taste_profile(user_id: str) -> dict:
    conn = get_db()
    c    = conn.cursor()
    c.execute("""
        SELECT song_id FROM listening_history
        WHERE user_id = ? ORDER BY played_at DESC LIMIT ?
    """, (user_id, TASTE_WINDOW))
    rows = c.fetchall()
    conn.close()

    if not rows:
        return {
            "cluster_weights": {}, "genre_weights": {},
            "top_cluster": None,   "top_genre": None,
            "total_plays": 0,      "genre_counts": {},
            "cluster_counts": {}
        }

    genres, clusters = [], []
    for (sid,) in rows:
        song = song_index.get(sid)
        if song:
            genres.append(song["genre"])
            clusters.append(song["cluster"])

    genre_counts   = dict(Counter(genres))
    cluster_counts = dict(Counter(clusters))
    total          = len(rows)

    return {
        "cluster_weights": {cl: n/total for cl, n in cluster_counts.items()},
        "genre_weights":   {g:  n/total for g,  n in genre_counts.items()},
        "top_cluster":     max(cluster_counts, key=cluster_counts.get) if cluster_counts else None,
        "top_genre":       max(genre_counts,   key=genre_counts.get)   if genre_counts   else None,
        "total_plays":     total,
        "genre_counts":    genre_counts,
        "cluster_counts":  {str(k): v for k, v in cluster_counts.items()},
    }

# ── Cluster adjacency (which clusters are sonically close?) ──────────────────
def get_adjacent_clusters(seed_cluster: int, n: int = 2) -> list[int]:
    """Returns n cluster ids most similar to seed_cluster by centroid distance."""
    if seed_cluster not in cluster_centroids:
        return []
    seed_vec = cluster_centroids[seed_cluster].reshape(1, -1)
    others   = {c: v for c, v in cluster_centroids.items() if c != seed_cluster}
    if not others:
        return []
    ids   = list(others.keys())
    vecs  = np.array([others[i] for i in ids])
    sims  = cosine_similarity(seed_vec, vecs)[0]
    order = np.argsort(sims)[::-1]
    return [ids[i] for i in order[:n]]

# ── Core scorer ───────────────────────────────────────────────────────────────
def score_all(seed_idx: int, user_id: str, exclude_ids: set) -> list[dict]:
    """
    Returns every non-excluded song with scores attached.
    Tiers:
      tier=1  same cluster          (most familiar)
      tier=2  adjacent cluster      (sonic neighbour)
      tier=3  discovery cluster     (intentional exploration)
    """
    seed_vec = embeddings[seed_idx].reshape(1, -1)
    raw_sims = cosine_similarity(seed_vec, embeddings)[0]

    seed_song    = song_index.get(seed_idx, {})
    seed_cluster = seed_song.get("cluster", -1)
    adj_clusters = get_adjacent_clusters(seed_cluster, n=2)
    adj_set      = set(adj_clusters)

    taste = build_taste_profile(user_id)
    cw    = taste["cluster_weights"]
    gw    = taste["genre_weights"]

    scored = []
    for song in songs_db:
        if song["id"] in exclude_ids:
            continue
        idx = song["embedding_idx"]
        if idx in exclude_ids:
            continue

        sim   = float(raw_sims[idx])
        c     = song["cluster"]

        # Taste boosts (last-50 personalisation)
        boost = cw.get(c, 0) * 0.12 + gw.get(song["genre"], 0) * 0.08

        # Tier assignment
        if c == seed_cluster:
            tier = 1
        elif c in adj_set:
            tier = 2
        else:
            tier = 3

        # Discovery score: prefer unexplored clusters that are still close
        exploration = 1.0 - cw.get(c, 0)
        disc_score  = sim * 0.55 + exploration * 0.45

        scored.append({
            **song,
            "similarity":    sim,
            "boosted_score": sim + boost,
            "disc_score":    disc_score,
            "tier":          tier,
            "is_discovery":  False,
        })

    return scored

# ── Pick N songs maintaining 4+1 ratio ───────────────────────────────────────
def pick_songs(scored: list[dict], n: int, existing_queue: list[dict]) -> list[dict]:
    """
    Selects n songs from scored pool.
    Maintains ratio: (n-1) tier-1/2 picks + 1 discovery (tier-3).
    Checks existing_queue to avoid adding a discovery if one already exists.
    """
    # How many discovery picks already in queue?
    existing_discoveries = sum(1 for s in existing_queue if s.get("is_discovery"))

    tier12 = sorted([s for s in scored if s["tier"] in (1, 2)],
                    key=lambda x: x["boosted_score"], reverse=True)
    tier3  = sorted([s for s in scored if s["tier"] == 3],
                    key=lambda x: x["disc_score"],    reverse=True)

    picks = []

    if existing_discoveries == 0 and tier3:
        # Need 1 discovery + (n-1) tier-1/2
        dp = tier3[0].copy()
        dp["is_discovery"] = True
        dp["discovery_reason"] = (
            f"Cluster {dp['cluster']} ({dp['genre']}) — expanding your sonic universe"
        )
        picks = tier12[: n - 1] + [dp]
    else:
        # Queue already has a discovery — fill all with tier-1/2
        picks = tier12[:n]
        # If not enough tier-1/2, backfill with tier-3
        if len(picks) < n:
            needed   = n - len(picks)
            used_ids = {p["id"] for p in picks}
            extras   = [s for s in tier3 if s["id"] not in used_ids][:needed]
            picks   += extras

    return picks[:n]

# ── Public recommendation helper ──────────────────────────────────────────────
def get_recs(seed_song_id: int, user_id: str, n: int,
             exclude_ids: list, existing_queue: list) -> list[dict]:
    if seed_song_id >= len(embeddings):
        raise HTTPException(404, "Song not found")

    conn = get_db()
    c    = conn.cursor()
    c.execute("""SELECT song_id FROM listening_history
                 WHERE user_id=? ORDER BY played_at DESC LIMIT 10""",
              (user_id,))
    recent = {r[0] for r in c.fetchall()}
    conn.close()

    excluded = recent | set(exclude_ids) | {seed_song_id}
    scored   = score_all(seed_song_id, user_id, excluded)
    return pick_songs(scored, n, existing_queue)

# ══════════════════════════════════════════════════════════════════════════════
# ROUTES
# ══════════════════════════════════════════════════════════════════════════════

@app.get("/")
def root():
    return {"status": "ok", "songs": len(songs_db)}

@app.get("/songs")
def get_songs():
    return {"songs": songs_db, "total": len(songs_db)}

@app.get("/songs/{song_id}")
def get_song(song_id: int):
    s = song_index.get(song_id)
    if not s:
        raise HTTPException(404, "Song not found")
    return s

@app.get("/audio/{song_id}")
def serve_audio(song_id: int):
    song  = song_index.get(song_id)
    if not song:
        raise HTTPException(404, "Song not found")
    fpath = Path(song["file_path"])
    if not fpath.exists():
        raise HTTPException(404, f"File not found: {fpath}")
    return FileResponse(
        str(fpath),
        media_type="audio/mpeg" if fpath.suffix == ".mp3" else "audio/wav",
        filename=fpath.name
    )

# ── Pydantic models ───────────────────────────────────────────────────────────
class PlayEvent(BaseModel):
    user_id: str
    song_id: int

class RecommendRequest(BaseModel):
    user_id:        str
    seed_song_id:   int
    n:              Optional[int]       = 5
    exclude_ids:    Optional[List[int]] = []
    existing_queue: Optional[List]      = []

class RefillRequest(BaseModel):
    user_id:        str
    seed_song_id:   int          # currently playing song
    exclude_ids:    List[int]    # all song ids currently in queue + recently played
    existing_queue: List         # current queue snapshot (to check discovery ratio)

# ── Recommend 5 songs (fresh queue) ──────────────────────────────────────────
@app.post("/recommend")
def recommend(req: RecommendRequest):
    recs = get_recs(
        seed_song_id   = req.seed_song_id,
        user_id        = req.user_id,
        n              = req.n,
        exclude_ids    = req.exclude_ids or [],
        existing_queue = req.existing_queue or [],
    )
    return {"seed_song_id": req.seed_song_id, "recommendations": recs}

# ── Refill: get exactly 1 new song to append to queue ────────────────────────
@app.post("/recommend/refill")
def recommend_refill(req: RefillRequest):
    picks = get_recs(
        seed_song_id   = req.seed_song_id,
        user_id        = req.user_id,
        n              = 1,
        exclude_ids    = req.exclude_ids,
        existing_queue = req.existing_queue,
    )
    return {"new_song": picks[0] if picks else None}

# ── Log play ──────────────────────────────────────────────────────────────────
@app.post("/play")
def log_play(event: PlayEvent):
    if event.song_id not in song_index:
        raise HTTPException(404, "Song not found")
    conn = get_db()
    conn.cursor().execute(
        "INSERT INTO listening_history (user_id, song_id) VALUES (?,?)",
        (event.user_id, event.song_id)
    )
    conn.commit()
    conn.close()
    return {"status": "logged"}

# ── History ───────────────────────────────────────────────────────────────────
@app.get("/history/{user_id}")
def get_history(user_id: str, limit: int = 20):
    conn = get_db()
    c    = conn.cursor()
    c.execute("""SELECT song_id, played_at FROM listening_history
                 WHERE user_id=? ORDER BY played_at DESC LIMIT ?""",
              (user_id, limit))
    rows = c.fetchall()
    conn.close()
    return {"user_id": user_id, "history": [
        {**song_index.get(sid, {}), "played_at": ts} for sid, ts in rows
    ]}

# ── Taste profile ─────────────────────────────────────────────────────────────
@app.get("/taste/{user_id}")
def get_taste(user_id: str):
    return {"user_id": user_id, "profile": build_taste_profile(user_id)}

# ── Users ─────────────────────────────────────────────────────────────────────
@app.get("/users")
def get_users():
    conn = get_db()
    c    = conn.cursor()
    c.execute("SELECT user_id, username FROM users")
    users = [{"user_id": r[0], "username": r[1]} for r in c.fetchall()]
    conn.close()
    return {"users": users}

@app.get("/waveform/{song_id}")
def get_waveform(song_id: int):
    data = waveforms_db.get(str(song_id))
    if not data:
        raise HTTPException(404, "Waveform not found")
    return data
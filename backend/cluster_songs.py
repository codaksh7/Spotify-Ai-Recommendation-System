import re

import numpy as np
import pandas as pd
import json
from pathlib import Path
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import silhouette_score
import warnings
warnings.filterwarnings("ignore")

# ── CONFIG ────────────────────────────────────────────────────────────────────
EMBEDDINGS_PATH = Path("D:/spotify_ai_project/models/embeddings/clap_embeddings.npy")
METADATA_PATH   = Path("D:/spotify_ai_project/models/embeddings/embedding_metadata.csv")
OUTPUT_DIR      = Path("D:/spotify_ai_project/data/features")
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

N_CLUSTERS = 15       # 10 genres + some sub-clusters for your custom songs
PCA_DIMS   = 3        # reduce to 3D for the interactive scatter plot
RANDOM_STATE = 42
# ──────────────────────────────────────────────────────────────────────────────

print("=" * 60)
print("  Spotify AI — K-Means Clustering + PCA")
print("=" * 60)

# ── Load data ─────────────────────────────────────────────────────────────────
print("\n📂 Loading embeddings...")
embeddings = np.load(EMBEDDINGS_PATH)
metadata   = pd.read_csv(METADATA_PATH)

print(f"✅ Embeddings shape: {embeddings.shape}")
print(f"✅ Songs in metadata: {len(metadata)}")

# ── Normalize embeddings ──────────────────────────────────────────────────────
print("\n⚙  Normalizing embeddings (StandardScaler)...")
scaler     = StandardScaler()
embeddings_scaled = scaler.fit_transform(embeddings)

# ── Find optimal K using Silhouette Score ─────────────────────────────────────
print("\n🔍 Finding optimal number of clusters (K=8 to K=20)...")
sil_scores = {}
for k in range(8, 21):
    km = KMeans(n_clusters=k, random_state=RANDOM_STATE, n_init=10)
    labels = km.fit_predict(embeddings_scaled)
    score  = silhouette_score(embeddings_scaled, labels, sample_size=500)
    sil_scores[k] = score
    print(f"   K={k:2d} → Silhouette Score: {score:.4f}")

best_k = max(sil_scores, key=sil_scores.get)
print(f"\n🏆 Best K = {best_k} (Silhouette Score: {sil_scores[best_k]:.4f})")

# ── Final K-Means with best K ─────────────────────────────────────────────────
print(f"\n🎯 Running final K-Means with K={best_k}...")
kmeans = KMeans(n_clusters=best_k, random_state=RANDOM_STATE, n_init=20)
cluster_labels = kmeans.fit_predict(embeddings_scaled)

print(f"✅ Clustering done!")
print(f"\n── Cluster sizes ───────────────────────────────────────")
unique, counts = np.unique(cluster_labels, return_counts=True)
for c, n in zip(unique, counts):
    print(f"   Cluster {c:2d}: {n} songs")

# ── PCA to 3D ─────────────────────────────────────────────────────────────────
print(f"\n📉 Reducing {embeddings.shape[1]}D → 3D with PCA...")
pca = PCA(n_components=PCA_DIMS, random_state=RANDOM_STATE)
embeddings_3d = pca.fit_transform(embeddings_scaled)

explained = pca.explained_variance_ratio_
print(f"✅ PCA done!")
print(f"   Variance explained: PC1={explained[0]:.2%}, PC2={explained[1]:.2%}, PC3={explained[2]:.2%}")
print(f"   Total variance captured: {sum(explained):.2%}")

# ── Build final song database ─────────────────────────────────────────────────
print("\n📦 Building song database...")

songs_db = []
for i, row in metadata.iterrows():
    # Clean up the song title from filename
    fname     = Path(row["file_path"]).stem          # e.g. "blues.00001"
    title = fname.replace(".", " ").replace("_", " ")
    title = re.sub(r'\(.*?\)', '', title)   # remove anything in brackets
    title = re.sub(r'\s+', ' ', title).strip().title()

    
    song = {
        "id":          i,
        "title":       title,
        "file_name":   row["file_name"],
        "file_path":   row["file_path"],
        "genre":       row["genre"],
        "source":      row["source"],
        "cluster":     int(cluster_labels[i]),
        "x":           float(embeddings_3d[i][0]),   # PCA dim 1
        "y":           float(embeddings_3d[i][1]),   # PCA dim 2
        "z":           float(embeddings_3d[i][2]),   # PCA dim 3
        "embedding_idx": i
    }
    songs_db.append(song)

songs_df = pd.DataFrame(songs_db)

# ── Save everything ───────────────────────────────────────────────────────────
# 1. Full songs database (JSON for FastAPI)
songs_json_path = OUTPUT_DIR / "songs_db.json"
with open(songs_json_path, "w", encoding="utf-8") as f:
    json.dump(songs_db, f, indent=2, ensure_ascii=False)

# 2. CSV version
songs_csv_path = OUTPUT_DIR / "songs_db.csv"
songs_df.to_csv(songs_csv_path, index=False)

# 3. Scaled embeddings for recommendation engine (cosine similarity)
scaled_emb_path = Path("D:/spotify_ai_project/models/embeddings/embeddings_scaled.npy")
np.save(scaled_emb_path, embeddings_scaled)

# 4. PCA coordinates only
pca_path = OUTPUT_DIR / "pca_coords.npy"
np.save(pca_path, embeddings_3d)

print(f"💾 Songs DB JSON     → {songs_json_path}")
print(f"💾 Songs DB CSV      → {songs_csv_path}")
print(f"💾 Scaled embeddings → {scaled_emb_path}")
print(f"💾 PCA coords        → {pca_path}")

# ── Genre vs Cluster analysis ─────────────────────────────────────────────────
print("\n── Genre → Cluster distribution ────────────────────────")
cross = pd.crosstab(songs_df["genre"], songs_df["cluster"])
print(cross.to_string())

print(f"\n📊 Total songs in database: {len(songs_db)}")
print("\n🎉 Clustering + PCA complete! Ready for FastAPI backend.")
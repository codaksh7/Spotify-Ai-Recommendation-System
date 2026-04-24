import os
import json
import numpy as np
import pandas as pd
import torch
from pathlib import Path
from tqdm import tqdm
import warnings
warnings.filterwarnings("ignore")

# ── CONFIG ────────────────────────────────────────────────────────────────────
FEATURES_CSV  = Path("D:/spotify_ai_project/data/features/features.csv")
OUTPUT_DIR    = Path("D:/spotify_ai_project/models/embeddings")
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

BATCH_SIZE    = 8      # process 8 songs at once — fits in 8GB VRAM easily
DEVICE        = "cuda" if torch.cuda.is_available() else "cpu"
# ──────────────────────────────────────────────────────────────────────────────

print("=" * 60)
print("  Spotify AI — CLAP Embedding Generation")
print("=" * 60)
print(f"\n🖥  Device: {DEVICE}")
if DEVICE == "cuda":
    print(f"🎮  GPU: {torch.cuda.get_device_name(0)}")

# ── Load song list ────────────────────────────────────────────────────────────
df = pd.read_csv(FEATURES_CSV)
print(f"\n📊 Songs loaded: {len(df)}")

# ── Load CLAP model ───────────────────────────────────────────────────────────
print("\n⬇  Loading CLAP model (downloads ~900MB on first run)...")
from msclap import CLAP
clap_model = CLAP(version="2023", use_cuda=(DEVICE == "cuda"))
print("✅ CLAP model loaded!")

# ── Generate embeddings ───────────────────────────────────────────────────────
all_embeddings = []
failed_indices = []

file_paths = df["file_path"].tolist()

print(f"\n🎵 Generating embeddings in batches of {BATCH_SIZE}...")

for i in tqdm(range(0, len(file_paths), BATCH_SIZE), desc="Embedding", unit="batch"):
    batch_paths = file_paths[i : i + BATCH_SIZE]

    # Filter to only files that actually exist
    valid_paths = [p for p in batch_paths if Path(p).exists()]
    missing     = [p for p in batch_paths if not Path(p).exists()]

    for m in missing:
        idx = file_paths.index(m)
        failed_indices.append(idx)
        all_embeddings.append(None)

    if not valid_paths:
        continue

    try:
        # CLAP returns shape (n_songs, 512)
        embeddings = clap_model.get_audio_embeddings(
            valid_paths,
            resample=True
        )
        for emb in embeddings:
            all_embeddings.append(emb.cpu().numpy() if torch.is_tensor(emb) else np.array(emb))

    except Exception as e:
        print(f"\n  ⚠ Batch {i//BATCH_SIZE} failed: {e}")
        for _ in valid_paths:
            all_embeddings.append(None)

# ── Clean up failed embeddings ────────────────────────────────────────────────
valid_mask   = [e is not None for e in all_embeddings]
valid_embeddings = np.array([e for e in all_embeddings if e is not None])
valid_df     = df[valid_mask].reset_index(drop=True)

print(f"\n✅ Embeddings generated: {len(valid_embeddings)}")
print(f"❌ Failed:               {sum(1 for v in valid_mask if not v)}")
print(f"📐 Embedding shape:      {valid_embeddings.shape}  (songs × 512 dims)")

# ── Save embeddings ───────────────────────────────────────────────────────────
embeddings_path = OUTPUT_DIR / "clap_embeddings.npy"
metadata_path   = OUTPUT_DIR / "embedding_metadata.csv"

np.save(embeddings_path, valid_embeddings)
valid_df.to_csv(metadata_path, index=False)

print(f"\n💾 Embeddings saved → {embeddings_path}")
print(f"💾 Metadata saved   → {metadata_path}")

# ── Quick sanity check ────────────────────────────────────────────────────────
print("\n── Embedding stats ─────────────────────────────────────")
print(f"   Shape:  {valid_embeddings.shape}")
print(f"   Mean:   {valid_embeddings.mean():.4f}")
print(f"   Std:    {valid_embeddings.std():.4f}")
print(f"   Min:    {valid_embeddings.min():.4f}")
print(f"   Max:    {valid_embeddings.max():.4f}")

print("\n🎉 Embedding generation complete!")
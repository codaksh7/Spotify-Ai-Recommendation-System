import numpy as np
import librosa
import json
from pathlib import Path
from tqdm import tqdm
import warnings
warnings.filterwarnings("ignore")

# ── CONFIG ────────────────────────────────────────────────────────────────────
SONGS_DB_PATH  = Path("D:/spotify_ai_project/data/features/songs_db.json")
OUTPUT_PATH    = Path("D:/spotify_ai_project/data/features/waveforms.json")
N_BARS         = 200     # number of amplitude bars per song
SAMPLE_RATE    = 22050
DURATION       = 30      # seconds to analyse
# ──────────────────────────────────────────────────────────────────────────────

print("=" * 60)
print("  Spotify AI — Waveform Precomputation")
print("=" * 60)

with open(SONGS_DB_PATH) as f:
    songs_db = json.load(f)

print(f"\n🎵 Songs to process: {len(songs_db)}")

waveforms  = {}
failed     = 0

for song in tqdm(songs_db, desc="Computing waveforms", unit="song"):
    try:
        fpath = Path(song["file_path"])
        if not fpath.exists():
            failed += 1
            continue

        # Load audio
        y, sr = librosa.load(str(fpath), sr=SAMPLE_RATE,
                             duration=DURATION, mono=True)

        # Split into N_BARS chunks and compute RMS per chunk
        chunk_size = len(y) // N_BARS
        bars = []
        for i in range(N_BARS):
            chunk = y[i * chunk_size : (i + 1) * chunk_size]
            if len(chunk) == 0:
                bars.append(0.0)
            else:
                rms = float(np.sqrt(np.mean(chunk ** 2)))
                bars.append(rms)

        # Normalize to 0-1 range
        max_val = max(bars) if max(bars) > 0 else 1.0
        bars    = [round(b / max_val, 4) for b in bars]

        # Also compute frequency profile for color tinting
        # High spectral centroid = bright/trebly = warmer color
        spec_centroid = librosa.feature.spectral_centroid(y=y, sr=sr)[0]
        avg_centroid  = float(np.mean(spec_centroid))
        # Normalize centroid to 0-1 (typical range 500-4000 Hz)
        brightness = float(np.clip((avg_centroid - 500) / 3500, 0, 1))

        waveforms[str(song["id"])] = {
            "bars":       bars,
            "brightness": round(brightness, 3),
            "duration":   round(len(y) / sr, 2),
        }

    except Exception as e:
        failed += 1

print(f"\n✅ Waveforms computed: {len(waveforms)}")
print(f"❌ Failed:            {failed}")

with open(OUTPUT_PATH, "w") as f:
    json.dump(waveforms, f, separators=(",", ":"))  # compact JSON

size_mb = OUTPUT_PATH.stat().st_size / (1024 * 1024)
print(f"💾 Saved → {OUTPUT_PATH}  ({size_mb:.1f} MB)")
print("\n🎉 Waveform precomputation complete!")
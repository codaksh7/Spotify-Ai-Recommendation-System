import os
import json
import numpy as np
import librosa
import librosa.display
from pathlib import Path
from tqdm import tqdm
import warnings
warnings.filterwarnings("ignore")

# ── CONFIG ────────────────────────────────────────────────────────────────────
GTZAN_DIR   = Path("D:/spotify_ai_project/data/gtzan/Data/genres_original")
MY_SONGS_DIR = Path("D:/spotify_ai_project/data/my_songs")
OUTPUT_DIR  = Path("D:/spotify_ai_project/data/features")
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

SAMPLE_RATE = 22050
DURATION    = 30       # seconds to analyse per song (GTZAN clips are 30s)
N_MFCC      = 13       # number of MFCC coefficients
HOP_LENGTH  = 512
N_FFT       = 2048
# ──────────────────────────────────────────────────────────────────────────────


def extract_features(file_path: str, duration: float = DURATION) -> dict | None:
    """
    Extract a rich feature vector from one audio file.
    Returns a dict of features, or None if file is unreadable.
    """
    try:
        # Load audio (mono, fixed sample rate, first `duration` seconds)
        y, sr = librosa.load(file_path, sr=SAMPLE_RATE,
                             duration=duration, mono=True)

        if len(y) < sr * 2:          # skip files shorter than 2 seconds
            return None

        features = {}

        # ── 1. MFCCs (mel-frequency cepstral coefficients) ────────────────
        # Captures timbral texture — the "colour" of the sound
        mfcc = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=N_MFCC,
                                    n_fft=N_FFT, hop_length=HOP_LENGTH)
        for i in range(N_MFCC):
            features[f"mfcc_{i}_mean"] = float(np.mean(mfcc[i]))
            features[f"mfcc_{i}_std"]  = float(np.std(mfcc[i]))

        # ── 2. Chroma features ────────────────────────────────────────────
        # Captures harmonic / pitch content (which musical notes dominate)
        chroma = librosa.feature.chroma_stft(y=y, sr=sr,
                                             n_fft=N_FFT, hop_length=HOP_LENGTH)
        features["chroma_mean"] = float(np.mean(chroma))
        features["chroma_std"]  = float(np.std(chroma))
        for i in range(12):          # one value per pitch class (C, C#, D …)
            features[f"chroma_{i}_mean"] = float(np.mean(chroma[i]))

        # ── 3. Spectral Centroid ──────────────────────────────────────────
        # "Centre of mass" of the spectrum — brightness of the sound
        spec_centroid = librosa.feature.spectral_centroid(y=y, sr=sr,
                                                          hop_length=HOP_LENGTH)
        features["spectral_centroid_mean"] = float(np.mean(spec_centroid))
        features["spectral_centroid_std"]  = float(np.std(spec_centroid))

        # ── 4. Spectral Bandwidth ─────────────────────────────────────────
        spec_bw = librosa.feature.spectral_bandwidth(y=y, sr=sr,
                                                     hop_length=HOP_LENGTH)
        features["spectral_bandwidth_mean"] = float(np.mean(spec_bw))
        features["spectral_bandwidth_std"]  = float(np.std(spec_bw))

        # ── 5. Spectral Rolloff ───────────────────────────────────────────
        # Frequency below which 85% of energy is concentrated
        rolloff = librosa.feature.spectral_rolloff(y=y, sr=sr,
                                                   hop_length=HOP_LENGTH)
        features["spectral_rolloff_mean"] = float(np.mean(rolloff))
        features["spectral_rolloff_std"]  = float(np.std(rolloff))

        # ── 6. Zero Crossing Rate ─────────────────────────────────────────
        # How often signal crosses zero — good indicator of percussiveness
        zcr = librosa.feature.zero_crossing_rate(y, hop_length=HOP_LENGTH)
        features["zcr_mean"] = float(np.mean(zcr))
        features["zcr_std"]  = float(np.std(zcr))

        # ── 7. Tempo (BPM) ────────────────────────────────────────────────
        tempo, _ = librosa.beat.beat_track(y=y, sr=sr)
        features["tempo"] = float(tempo) if np.isscalar(tempo) else float(tempo[0])

        # ── 8. RMS Energy ─────────────────────────────────────────────────
        rms = librosa.feature.rms(y=y, hop_length=HOP_LENGTH)
        features["rms_mean"] = float(np.mean(rms))
        features["rms_std"]  = float(np.std(rms))

        # ── 9. Mel Spectrogram (summary stats) ───────────────────────────
        mel = librosa.feature.melspectrogram(y=y, sr=sr, n_mels=128,
                                             n_fft=N_FFT, hop_length=HOP_LENGTH)
        mel_db = librosa.power_to_db(mel, ref=np.max)
        features["mel_mean"] = float(np.mean(mel_db))
        features["mel_std"]  = float(np.std(mel_db))

        # ── 10. Harmonic / Percussive ratio ──────────────────────────────
        y_harm, y_perc = librosa.effects.hpss(y)
        features["harmonic_mean"]   = float(np.mean(np.abs(y_harm)))
        features["percussive_mean"] = float(np.mean(np.abs(y_perc)))

        return features

    except Exception as e:
        print(f"  ⚠ Skipped {file_path}: {e}")
        return None


def scan_songs(base_dir: Path, genre_label: str | None = None) -> list[dict]:
    """
    Walk a directory and return a list of song metadata dicts.
    If genre_label is None, infer genre from parent folder name.
    """
    songs = []
    extensions = {".wav", ".mp3", ".flac", ".ogg"}

    for root, _, files in os.walk(base_dir):
        for fname in files:
            if Path(fname).suffix.lower() in extensions:
                fpath = Path(root) / fname
                genre = genre_label if genre_label else Path(root).name
                songs.append({
                    "file_path": str(fpath),
                    "file_name": fname,
                    "genre": genre,
                    "source": "gtzan" if "gtzan" in str(fpath) else "custom"
                })
    return songs


def run_extraction():
    print("=" * 60)
    print("  Spotify AI — Audio Feature Extraction Pipeline")
    print("=" * 60)

    # ── Collect all songs ─────────────────────────────────────────
    all_songs = []

    if GTZAN_DIR.exists():
        gtzan_songs = scan_songs(GTZAN_DIR)
        print(f"\n📁 GTZAN songs found:   {len(gtzan_songs)}")
        all_songs.extend(gtzan_songs)
    else:
        print(f"\n⚠  GTZAN directory not found at {GTZAN_DIR}")
        print("   Skipping GTZAN — only custom songs will be processed.")

    if MY_SONGS_DIR.exists():
        custom_songs = scan_songs(MY_SONGS_DIR, genre_label="custom")
        print(f"📁 Custom songs found:  {len(custom_songs)}")
        all_songs.extend(custom_songs)

    print(f"\n🎵 Total songs to process: {len(all_songs)}")

    if not all_songs:
        print("❌ No songs found. Check your directory paths.")
        return

    # ── Extract features ──────────────────────────────────────────
    results = []
    failed  = 0

    for song in tqdm(all_songs, desc="Extracting features", unit="song"):
        feats = extract_features(song["file_path"])
        if feats:
            record = {**song, **feats}   # merge metadata + features
            results.append(record)
        else:
            failed += 1

    print(f"\n✅ Successfully processed: {len(results)} songs")
    print(f"❌ Failed / skipped:       {failed} songs")

    # ── Save output ───────────────────────────────────────────────
    import pandas as pd
    df = pd.DataFrame(results)

    csv_path  = OUTPUT_DIR / "features.csv"
    json_path = OUTPUT_DIR / "features.json"

    df.to_csv(csv_path, index=False)
    df.to_json(json_path, orient="records", indent=2)

    print(f"\n💾 Saved features CSV  → {csv_path}")
    print(f"💾 Saved features JSON → {json_path}")
    print(f"\n📊 Feature vector size per song: {len(df.columns)} columns")
    print(f"    Columns: {list(df.columns[:8])} ... and more")

    # ── Quick sanity check ────────────────────────────────────────
    print("\n── Genre distribution ──────────────────────────────────")
    print(df["genre"].value_counts().to_string())
    print("\n── Feature sample (first song) ─────────────────────────")
    numeric_cols = df.select_dtypes(include=np.number).columns[:6]
    print(df[numeric_cols].iloc[0].to_string())
    print("\n🎉 Feature extraction complete!")


if __name__ == "__main__":
    run_extraction()
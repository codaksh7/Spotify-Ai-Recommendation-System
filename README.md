# 🎵 SpotifyAI — Music Intelligence System

> AI-powered music recommendation using Neural Embeddings, K-Means Clustering & Personalization  
> *AI Mini Project — Based on Marr, B. (2019). Artificial Intelligence in Practice. Wiley. Chapter 3: Spotify*

---

## 👥 Team

| Roll No | Name |
|---------|------|
| 10275 | Blaise Rodrigues |
| 10283 | Daksh Thakkar |
| 10287 | Aryan Verma |

---

## 📌 Project Overview

This project implements a **fully local, GPU-accelerated AI music recommendation system** inspired by how Spotify uses audio analysis to power Discover Weekly. Every recommendation is derived purely from the **raw audio signal** — no user ratings, no manual tags, no metadata.

The system covers the complete ML pipeline:

- **Audio feature extraction** (59 features/song via librosa)
- **Neural audio embeddings** (1024-dim via CLAP / LAION 2023)
- **Unsupervised clustering** (K-Means, K=8, Silhouette=0.148)
- **3D dimensionality reduction** (PCA → interactive Vibe Map)
- **Cosine similarity recommendation engine** with three-tier sonic gradient
- **Per-user personalization** from listening history (SQLite)
- **React web app** with waveform player, 3D Vibe Map, and live Taste Profile

---

## 🛠️ Technology Stack

| Layer | Technology |
|-------|------------|
| Deep Learning | PyTorch 2.6.0 + CUDA 12.4 |
| Audio Model | CLAP (LAION 2023) |
| Audio Processing | librosa |
| ML Algorithms | scikit-learn (K-Means, PCA, StandardScaler) |
| Backend | Python 3.11 + FastAPI + SQLite |
| Frontend | React 18 + Vite + Tailwind CSS + Plotly.js |
| Hardware | NVIDIA RTX 4070 (8GB VRAM) + Intel i9-14900HX |

---

## 📁 Project Structure

```
spotify_ai_project/
├── backend/
│   ├── main.py                  # FastAPI server (9 REST endpoints)
│   ├── extract_features.py      # librosa feature extraction
│   ├── generate_embeddings.py   # CLAP neural embedding generation
│   ├── cluster_songs.py         # K-Means clustering + PCA
│   ├── generate_waveforms.py    # Waveform precomputation
│   └── evaluate_clusters.py     # Silhouette, ARI, NMI evaluation
├── data/
│   ├── features/
│   │   ├── features.csv         # 59 features × 1177 songs
│   │   ├── songs_db.json        # Complete song database
│   │   └── waveforms.json       # 200 amplitude bars × 1177 songs
│   ├── gtzan/                   # ⚠️ Not in repo — download separately
│   └── my_songs/                # ⚠️ Not in repo — add your own MP3s
├── frontend/
│   └── src/
│       ├── App.jsx
│       └── components/
│           ├── LoginScreen.jsx
│           ├── MainApp.jsx
│           ├── SongLibrary.jsx
│           ├── VibeMap.jsx       # 3D Plotly scatter plot
│           ├── Player.jsx        # SVG waveform player
│           ├── Queue.jsx         # AI recommendation queue
│           └── TasteProfile.jsx  # Live genre bar chart
└── venv/                        # ⚠️ Not in repo — create locally
```

---

## ⚙️ Setup Instructions

### 1. System Requirements

- Windows 11 with NVIDIA GPU (RTX 4070 or equivalent)
- NVIDIA Driver 595.79+ (CUDA 13.x)
- Python 3.11.x
- Node.js v20+ and npm
- ~10 GB free disk space
- 16 GB RAM recommended

### 2. Clone the Repository

```bash
git clone https://github.com/<your-username>/spotify_ai_project.git
cd spotify_ai_project
```

### 3. Download the GTZAN Dataset

The GTZAN audio files are not included in this repo due to size (~1.2 GB).  
Download from Kaggle: https://www.kaggle.com/datasets/andradaolteanu/gtzan-dataset-music-genre-classification

Place the extracted files at:
```
data/gtzan/Data/genres_original/<genre>/*.wav
```

### 4. Add Your Own Songs (Optional)

Place any personal MP3s in:
```
data/my_songs/
```

### 5. Set Up Python Virtual Environment

```bash
python -m venv venv
.\venv\Scripts\Activate.ps1          # Windows PowerShell
pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu124
pip install fastapi uvicorn librosa scikit-learn numpy pandas msclap
```

### 6. Run One-Time Preprocessing

> Run these once. Each script generates files used by the next.

```bash
# Stage 1: Extract audio features (~20-25 min)
python backend/extract_features.py

# Stage 2: Generate CLAP embeddings (~1-2 min on GPU)
python backend/generate_embeddings.py

# Stage 3: Cluster songs + PCA (~2-3 min)
python backend/cluster_songs.py

# Stage 4: Precompute waveforms (~15-20 min)
python backend/generate_waveforms.py

# Optional: Evaluate clustering quality
python backend/evaluate_clusters.py
```

### 7. Start the Application

**Terminal 1 — Backend:**
```bash
cd spotify_ai_project
.\venv\Scripts\Activate.ps1
uvicorn backend.main:app --reload --port 8000
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm install
npm run dev
```

**Open in browser:**
- App → http://localhost:5173
- API docs (Swagger UI) → http://localhost:8000/docs

---

## 📊 Model Results

| Metric | Score | Interpretation |
|--------|-------|----------------|
| Silhouette Score | 0.150 | Moderate — expected for overlapping genres |
| Adjusted Rand Index | 0.536 | 53.6% better than random |
| Normalized Mutual Information | 0.641 | 64.1% genre predictability from cluster |
| Average Cluster Purity | 72.6% | Without any genre labels during training |

**Standout clusters:** Classical (97% purity), Jazz (93%), Hiphop (88%), Reggae (73%)

---

## 🔗 Connection to Bernard Marr's Spotify Case Study

| Marr's AI Pillar | This Project |
|-----------------|--------------|
| Audio analysis | librosa + CLAP neural embeddings |
| Discover Weekly | Per-user taste profile from last 50 plays |
| Cold start problem | Content-based filtering — works with zero listener data |
| Sonic similarity grouping | K-Means on CLAP embeddings |
| Exploration vs exploitation | 4 familiar + 1 Discovery Pick queue |

---

## 📚 References

- Marr, B. (2019). *Artificial Intelligence in Practice*. Wiley.
- LAION (2023). CLAP: Contrastive Language-Audio Pretraining. https://github.com/LAION-AI/CLAP
- Tzanetakis & Cook (2002). Musical genre classification of audio signals. *IEEE Transactions on Speech and Audio Processing*.
- McFee et al. (2015). librosa: Audio and music signal analysis in Python.
- Rousseeuw (1987). Silhouettes: A graphical aid to cluster validation.
- Paszke et al. (2019). PyTorch: An imperative style deep learning library.

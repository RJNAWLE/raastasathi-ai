# RaastaSathi AI — तुमचा आवाज. तुमची भाषा. तुमचा प्रवास.

**Team Elite Thinkers** | Built for **Scaler × Wispr Flow Build for Bharat Hackathon**

RaastaSathi AI is a **Marathi-first, voice-powered public transport assistant** for Pune, Maharashtra (initially focusing on PMPML bus corridors). Commuters can speak naturally in **Marathi (Devanagari & Romanized)**, **Hindi**, or **English**—via **Wispr Flow dictation** or browser Speech Recognition—to discover bus routes, nearby stops, interactive OpenStreetMap paths, and Marathi voice-guided travel instructions.

> **Data Integrity Guarantee**: RaastaSathi AI **never fabricates** official PMPML bus numbers, ticket fares, live schedules, or real-time bus arrivals. When official GTFS/CSV/GeoJSON datasets are not loaded, the app runs on a clearly labelled **Sample Demonstration Dataset** (`SAMPLE_DEMO`) and marks fares, schedules, and live arrivals as unavailable.

---

## Architecture & Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Leaflet + OpenStreetMap
- **Backend**: Python FastAPI, Pydantic v2, HTTPX, SQLAlchemy
- **AI / NLU**: Google Gemini API (`gemini-3.1-flash-lite-preview` via backend) + built-in deterministic multilingual NLU fallback (supports Devanagari Marathi, Romanized Marathi, Hindi, and English)
- **Voice Input**: Wispr Flow-compatible focused inputs + Web Speech API (`mr-IN`, `hi-IN`, `en-IN`) + optional backend `/api/voice/transcribe`
- **Voice Output**: Web SpeechSynthesis (`mr-IN` / regional fallback) + optional backend `gTTS` (`/api/tts/speak`) with Play / Pause / Resume / Repeat controls
- **Database**: PostgreSQL 16 (Docker/production) with zero-config SQLite fallback (`raastasathi_local.db`) for local development
- **Infrastructure**: Docker, Docker Compose, Nginx reverse proxy

### Implemented Application Screens

1. **Home**: Marathi greeting, large microphone CTA, Wispr Flow-ready query input, quick demo utterances, nearby stops, geolocation + manual stop fallback.
2. **Voice Input**: Listening wave animation, browser Speech Recognition, Wispr Flow editable transcript box, retry/clear/submit controls.
3. **Journey Confirmation**: Extracted origin & destination cards, follow-up prompts & ambiguity resolution, swap button, preference selector (`Simplest`, `Fastest`, `Shorter Walk`, `Lowest Verified Fare`).
4. **Route Results**: Up to 3 direct/connecting bus route alternatives, data-source badges, and interactive Leaflet OpenStreetMap with route & walking polylines.
5. **Journey Guidance**: Step-by-step readable instructions in Marathi/Hindi/English with Play, Pause, Resume, Repeat, Stop audio controls.
6. **Settings**: Language selector, voice input mode, TTS voice & speech rate tester, high-contrast & large-text accessibility toggles, and verified GTFS/CSV/GeoJSON dataset importer.

---

## API Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check, active data source, DB backend, and Gemini status |
| `POST` | `/api/ai/interpret` | Multilingual intent, stop extraction, preferences, and follow-up prompts |
| `POST` | `/api/routes/search` | Direct & connecting bus route discovery (up to 3 alternatives) |
| `GET` | `/api/stops/nearby` | Haversine nearest stops + walking distance/time |
| `GET` | `/api/stops/search` | Autocomplete stop search across Marathi/Hindi/English aliases |
| `POST` | `/api/voice/transcribe` | Optional server audio transcription via Gemini multimodal |
| `POST` | `/api/tts/speak` | Marathi/Hindi/English TTS script & optional MP3 audio generation |
| `GET` | `/api/data/status` | Transparency counts separating verified vs sample demo records |
| `POST` | `/api/data/import` | Runtime upload for verified GTFS `.zip`, `.geojson`, or `.csv` |

---

## Local Setup & Execution

### 1. Prerequisites

Ensure the following tools are installed on your machine:
- **Python 3.11+** (macOS: `xcode-select --install` or `brew install python`)
- **Node.js 20+** and **npm** (macOS: `brew install node`)
- **Docker & Docker Compose** (optional, for containerized Postgres + Nginx deployment)

### 2. Configure Environment Variables

```bash
cp .env.example .env
```

Edit `.env` and optionally add your server-side `GEMINI_API_KEY` (never expose it in `VITE_*` variables). If `GEMINI_API_KEY` is left empty, RaastaSathi AI uses its built-in deterministic multilingual NLU fallback so you can test and demo immediately.

### 3. Run Backend (FastAPI)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Verify backend health at `http://localhost:8000/api/health`.

### 4. Run Frontend (React + Vite)

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

---

## Running with Docker Compose

Build and start **PostgreSQL + FastAPI Backend + Nginx Frontend**:

```bash
cp .env.example .env
docker compose up --build
```

- Frontend & API Proxy: `http://localhost:3000`
- Backend API Docs (Swagger): `http://localhost:8000/docs`

To stop:

```bash
docker compose down
```

---

## Using Verified PMPML Data (GTFS / CSV / GeoJSON)

Verified data is stored separately from `backend/data/sample_pmpml_demo.json`:
1. Place official `stops.txt`, `routes.txt`, `trips.txt`, `stop_times.txt` (GTFS), `stops.csv`/`routes.csv`, or `.geojson` files inside `backend/data/verified/`, **OR**
2. Upload a `.zip` / `.geojson` / `.csv` directly from the **Settings** screen in the UI (`POST /api/data/import`).

When verified records are present, RaastaSathi AI automatically switches its active data source to `VERIFIED_DATASET`.

---

## Automated Tests

### Backend Tests (`pytest`)
```bash
cd backend
pytest -v
```

### Frontend Tests (`vitest`)
```bash
cd frontend
npm test
```

### Production Frontend Build
```bash
cd frontend
npm run build
```

---

## Hackathon Demo Walkthrough (Wispr Flow + Marathi Voice)

1. Open RaastaSathi AI (`mr-IN` Marathi selected by default).
2. Click the input box (`Wispr Flow Ready`) and dictate with **Wispr Flow** or tap the large green microphone button and speak:
   `मला पुणे स्टेशनवरून स्वारगेटला जायचं आहे.`
   *(Also try Romanized Marathi: `mala shivajinagar varun hinjewadi la jaycha aahe`, Hindi, or English.)*
3. Inspect/edit the recognized transcript if needed and submit.
4. Confirm extracted origin (`पुणे स्टेशन`) & destination (`स्वारगेट`) on the Confirmation screen (or test missing-origin follow-up with `मला स्वारगेटला जायचं आहे`).
5. View up to 3 route alternatives alongside the interactive Pune OpenStreetMap.
6. Select a journey and tap **प्रवास सूचना सुरू करा** to hear step-by-step Marathi voice instructions with Play / Pause / Repeat controls.

---

## Deployment Instructions (Public Live Link)

A root single-container `Dockerfile` is included so you can deploy RaastaSathi AI to any container PaaS in minutes:

### Option A: Render / Railway (Recommended for Hackathons)
1. Push this repository to GitHub.
2. Create a new **Web Service** on [Render](https://render.com) or [Railway](https://railway.app) pointing to the repository root (`Dockerfile`).
3. Set environment variables in the dashboard:
   - `GEMINI_API_KEY=<your_key>`
   - `DATABASE_URL=<managed_postgres_url>` (optional; falls back to SQLite if omitted)
   - `ALLOW_SAMPLE_DEMO_DATA=true`
4. Expose port `8000`. FastAPI serves both `/api/*` and the compiled React SPA at `/` on your public `https://...` URL!

### Option B: Fly.io
```bash
fly launch --dockerfile Dockerfile
fly secrets set GEMINI_API_KEY=your_key_here
fly deploy
```

*(Note: Web Speech API and Geolocation require HTTPS in production browsers—all three PaaS providers above terminate TLS automatically.)*

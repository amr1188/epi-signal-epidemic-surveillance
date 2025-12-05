<div align="center">

# 🦠 Epi-Signal

### Epidemic Surveillance & Outbreak Intelligence Dashboard

**Real-time global outbreak tracking · epidemiological risk scoring · 30-day forecasting**

[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Python](https://img.shields.io/badge/Python-3.10+-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![SQLite](https://img.shields.io/badge/SQLite-3-003B57?logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

</div>

---

**Epi-Signal** is a full-stack epidemic surveillance platform that ingests disease-outbreak
data from the **WHO** and public **Kaggle/Johns Hopkins** datasets, applies an
epidemiological model (CFR, R₀, growth velocity), and presents a live dashboard with a
global risk map, analytics, outbreak registry, per-disease analysis, and 30-day case
projections.

> **Note:** this is an educational / research project. It is **not** a medical or public-health
> decision-making tool. See [Disclaimer](#-disclaimer).

---

## 📖 Table of Contents

- [Overview](#-overview)
- [Features](#-features)
- [Architecture](#-architecture)
- [Tech Stack](#-tech-stack)
- [Epidemiological Methodology](#-epidemiological-methodology)
- [API Reference](#-api-reference)
- [Database Schema](#-database-schema)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Configuration](#-configuration)
- [Testing](#-testing)
- [Security](#-security)
- [Data Sources & Attribution](#-data-sources--attribution)
- [Roadmap](#-roadmap)
- [نبذة بالعربية](#-نبذة-بالعربية)
- [License](#-license)

---

## 🔭 Overview

Outbreak data is scattered across agencies, published in inconsistent formats, and rarely
presented with an epidemiological interpretation. **Epi-Signal** closes that gap:

1. **Ingests** outbreak news and indicators from WHO (Disease Outbreak News + Global Health
   Observatory) and historical case data from public Kaggle/Johns Hopkins sources.
2. **Normalises** everything into a single schema with country coordinates and metadata.
3. **Scores** each outbreak with an explainable 0–100 risk model built from case burden,
   case-fatality rate and growth velocity.
4. **Projects** cases 30 days ahead using WHO-referenced R₀ values and observed growth.
5. **Visualises** the result in a responsive dashboard served by a single FastAPI process
   (API + built React SPA on one port).

---

## ✨ Features

| Area | What it does |
|------|--------------|
| **Command Center** | KPI cards for total cases, deaths, recoveries, active outbreaks, affected countries and average risk score |
| **Global Outbreak Map** | Leaflet world map with colour-coded risk markers (critical / high / moderate / low) |
| **Forecast Ticker** | Scrolling feed of the highest-risk outbreaks with R₀ estimates and 30-day projections |
| **Analytics** | Monthly trend chart, disease velocity chart, and disease-distribution donut |
| **Outbreak Registry** | Searchable / filterable table of every outbreak record with risk, CFR, trend and source |
| **Outbreak Analysis** | Per-disease deep dive: methodology narrative, risk-score breakdown, top affected countries, projections |
| **Risk Engine** | Transparent scoring model with per-component point contributions and thresholds |
| **Data Pipeline** | Live pipeline status per source, record counts, durations, errors, and a one-click re-run |
| **Source Filtering** | Filter every view by `WHO`, `Kaggle` or `All sources` |
| **Explainability** | Every prediction ships with the formula, the R₀ source, and a human-readable rationale |
| **Production build** | FastAPI serves the compiled SPA so the whole app runs on a single port |

---

## 🏗 Architecture

```mermaid
flowchart LR
    subgraph Sources["External data sources"]
        WHO_DON["WHO Disease Outbreak News (DON)"]
        WHO_GHO["WHO Global Health Observatory (GHO)"]
        KAGGLE["Kaggle API (optional)"]
        CSV["Public COVID-19 CSV (JHU / GitHub)"]
    end

    subgraph Backend["FastAPI backend (Python)"]
        ING["Ingestion clients<br/>who_client · kaggle_client"]
        EPI["Epi-Math engine<br/>CFR · R₀ · projections · risk score"]
        API["REST API<br/>/api/*"]
        DB[("SQLite<br/>SQLAlchemy ORM")]
        ING --> EPI --> DB
        DB --> API
    end

    subgraph Frontend["React SPA"]
        RQ["TanStack Query hooks"]
        UI["Dashboard components<br/>Map · Charts · Tables · Analysis"]
        RQ --> UI
    end

    WHO_DON --> ING
    WHO_GHO --> ING
    KAGGLE --> ING
    CSV --> ING
    UI -- "fetch /api/*" --> API
```

**Request flow:** the React app calls the FastAPI JSON API through TanStack Query.
In development, Vite proxies `/api` to `http://localhost:8000`. In production,
`npm run build` emits `dist/`, and FastAPI serves both the SPA and the API from one port.

---

## 🧰 Tech Stack

### Frontend

| Technology | Role |
|------------|------|
| **React 18 + TypeScript** | UI and type-safe data contracts |
| **Vite 5** | Dev server, bundling, `/api` proxy |
| **Tailwind CSS + shadcn/ui** | Design system and accessible primitives (Radix UI) |
| **TanStack Query** | Server-state fetching, caching and retries |
| **Recharts / Chart.js** | Trend, velocity and distribution charts |
| **Leaflet + React-Leaflet** | Interactive world outbreak map |
| **Framer Motion** | Page and component transitions |

### Backend

| Technology | Role |
|------------|------|
| **Python 3.10+ / FastAPI** | REST API, SPA hosting, validation |
| **SQLAlchemy 2** | ORM and schema definition |
| **SQLite** | Zero-config local datastore (swap `DATABASE_URL` for PostgreSQL) |
| **Requests + Pandas** | Data ingestion and CSV processing |
| **python-dotenv** | Environment configuration |
| **Pytest** | Unit tests for the epidemiological math |

---

## 🧮 Epidemiological Methodology

### 1. Case Fatality Rate (CFR)

$$
\text{CFR} = \frac{\text{deaths}}{\text{cases}} \times 100
$$

### 2. Basic Reproduction Number (R₀)

A reference table of **WHO / peer-reviewed R₀ ranges** is shipped for ~40 diseases
(measles, COVID-19, cholera, Ebola, MERS, dengue, mpox, …). The engine returns the
*typical* value and nudges it toward the upper/lower bound when the observed growth
rate is strongly positive or negative. Unknown diseases fall back to a growth-rate
heuristic:

```text
R₀ ≈ 1.0 + (growth_rate × 0.02)   [+0.15 if CFR > 1%, +0.30 if CFR > 5%]
```

### 3. 30-Day Case Projection

```text
weekly_multiplier = min(1 + growth_rate / 100, 3.0)
daily_multiplier  = weekly_multiplier ^ (1 / 7)
projected_cases   = cases × daily_multiplier ^ 30
```

If growth data is missing, a conservative weekly growth is derived from the disease's
typical R₀ (`(R₀ − 1) × 15`, capped at 50 %/week). High-fatality outbreaks with no
growth data receive a 5 %/week floor.

### 4. Trend Classification

| Condition | Classification |
|-----------|----------------|
| Growth > +5 % | **Rising** |
| Growth < −5 % | **Declining** |
| Otherwise | Disease-context rule: R₀ > 3 → rising, R₀ > 1 → stable, R₀ < 1 → declining (COVID-19 → declining) |

### 5. Risk Score (0–100)

| Component | Weight | Formula |
|-----------|--------|---------|
| Case scale | 0–45 pts | `min(45, log₁₀(cases) × 6)` |
| CFR impact | 0–35 pts | `min(35, CFR × 3.5)` |
| Growth velocity | 0–20 pts | `min(20, growth_rate × 0.4)` |

| Score | Level |
|-------|-------|
| ≥ 55 | 🔴 Critical |
| ≥ 35 | 🟠 High |
| ≥ 18 | 🟡 Moderate |
| < 18 | 🟢 Low |

The `/api/outbreak-analysis` endpoint returns the full point-by-point breakdown plus a
plain-language explanation of every step, so the model is auditable rather than a
black box.

---

## 🔌 API Reference

Base URL: `http://localhost:8000`

| Method | Endpoint | Description | Key parameters |
|--------|----------|-------------|----------------|
| `GET` | `/` | Serves the SPA (or a health JSON if `dist/` is absent) | — |
| `GET` | `/api/outbreaks` | List outbreak records, sorted by risk | `risk_level`, `disease`, `source`, `limit` |
| `GET` | `/api/stats` | Aggregated global statistics | `source` |
| `GET` | `/api/forecast` | Top-10 highest-risk forecasts with method notes | — |
| `GET` | `/api/trends` | Monthly trend series for charts | — |
| `GET` | `/api/disease-distribution` | Total cases grouped by disease | — |
| `GET` | `/api/velocity` | Per-disease case distribution across countries | — |
| `GET` | `/api/outbreak-analysis` | Per-disease analysis, methodology and risk breakdown | — |
| `GET` | `/api/pipeline` | Last 10 ingestion runs | — |
| `POST` | `/api/pipeline/run` | Trigger WHO + Kaggle ingestion | optional `X-API-Key` header |

Interactive docs are generated automatically at **`/docs`** (Swagger UI) and **`/redoc`**.

```bash
# Example
curl http://localhost:8000/api/stats?source=who
curl "http://localhost:8000/api/outbreaks?risk_level=critical&limit=5"
```

---

## 🗄 Database Schema

```mermaid
erDiagram
    OUTBREAKS {
        int id PK
        string disease
        string country
        string region
        string iso_code
        float lat
        float lng
        int cases
        int deaths
        int recovered
        float risk_score
        string risk_level
        float growth_rate
        float cfr
        float r0_estimate
        int predicted_cases_30d
        string trend_status
        string source
        date report_date
    }
    TRENDS {
        int id PK
        string date_label
        int cases
        int deaths
        int recovered
        string source
    }
    INGESTION_LOGS {
        int id PK
        string source
        string step_name
        string status
        int records_processed
        float duration_seconds
        datetime started_at
        datetime finished_at
    }
```

- **`outbreaks`** — one row per `(disease, country, report_date)` with all derived metrics.
- **`trends`** — monthly aggregated series used by the trend chart.
- **`ingestion_logs`** — audit trail for every pipeline run (status, counts, duration, errors).

---

## 📁 Project Structure

```text
epi-signal-epidemic-surveillance/
├── src/                          # React + TypeScript frontend
│   ├── components/
│   │   ├── dashboard/            # Map, charts, tables, KPI cards, pipeline UI
│   │   └── ui/                   # shadcn/ui primitives (Radix)
│   ├── contexts/                 # Source filter (WHO / Kaggle / All)
│   ├── hooks/                    # TanStack Query data hooks
│   ├── pages/                    # Dashboard page + 404
│   ├── services/                 # Typed API client
│   └── test/                     # Vitest setup and example test
├── backend/                      # FastAPI backend
│   ├── analysis/
│   │   ├── epimath.py            # CFR, R₀, projections, trend, risk scoring
│   │   └── test_epimath.py       # 25 unit tests
│   ├── ingestion/
│   │   ├── who_client.py         # WHO DON + GHO ingestion
│   │   └── kaggle_client.py      # Kaggle API + public CSV fallback
│   ├── main.py                   # FastAPI app and endpoints
│   ├── models.py                 # SQLAlchemy models
│   ├── database.py               # Engine, session, base
│   ├── init_db.py                # Create tables
│   ├── run_ingestion.py          # CLI ingestion runner
│   ├── requirements.txt
│   └── .env.example
├── public/                       # Static assets
├── .env.example                  # Frontend env template
├── SECURITY.md
├── LICENSE
├── start.sh                      # One-command dev startup
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** ≥ 18 (npm included)
- **Python** ≥ 3.10
- Git Bash / WSL / Linux / macOS for `start.sh` (or follow the manual steps on Windows)

### Quick start (one command)

```bash
git clone https://github.com/amr1188/epi-signal-epidemic-surveillance.git
cd epi-signal-epidemic-surveillance

chmod +x start.sh
./start.sh            # backend :8000 + Vite dev server :8080
# ./start.sh --build  # production build served by FastAPI on :8000
```

Open **http://localhost:8080**. The script creates the virtual environment, installs
dependencies, initialises the database and seeds it on first run.

### Manual setup

**Backend**

```bash
cd backend
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env              # optional: add Kaggle credentials
python init_db.py                 # create tables
python run_ingestion.py           # seed the database

uvicorn main:app --reload --port 8000
```

**Frontend** (in a second terminal)

```bash
npm install
npm run dev                       # http://localhost:8080
```

**Production (single port)**

```bash
npm run build                     # emits dist/
cd backend
uvicorn main:app --host 0.0.0.0 --port 8000
```

---

## ⚙️ Configuration

| Variable | Where | Default | Purpose |
|----------|-------|---------|---------|
| `VITE_API_URL` | frontend `.env` | *(same origin)* | Optional backend base URL; leave empty for same-origin `/api` requests |
| `DATABASE_URL` | `backend/.env` | `sqlite:///…/epidemic.db` | SQLAlchemy connection string |
| `KAGGLE_USERNAME` | `backend/.env` | — | Kaggle API username (optional) |
| `KAGGLE_KEY` | `backend/.env` | — | Kaggle API key (optional) |
| `ALLOWED_ORIGINS` | `backend/.env` | local dev origins | Comma-separated CORS allow-list |
| `PIPELINE_API_KEY` | `backend/.env` | — | If set, `POST /api/pipeline/run` requires `X-API-Key` |
| `PORT` / `FRONTEND_PORT` | shell | `8000` / `8080` | Ports used by `start.sh` |

> Copy the `*.example` templates — never commit a real `.env`.

---

## 🧪 Testing

```bash
# Backend — 25 unit tests covering R₀ lookup, CFR, projections, trends & risk scoring
cd backend
python -m pytest analysis/test_epimath.py -v

# Frontend — Vitest
npm test
```

---

## 🔒 Security

Security-relevant choices in this repository:

- **No secrets committed** — every credential is read from the environment; `.env` files,
  local databases, virtual environments and build output are git-ignored.
- **Explicit CORS allow-list** instead of `*` (`ALLOWED_ORIGINS`).
- **Optional API key** guarding the ingestion trigger (`PIPELINE_API_KEY`).
- **Path-traversal protection** on the SPA catch-all route.
- **Defensive headers** (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).
- **Parameterised queries** via the SQLAlchemy ORM.

See [SECURITY.md](SECURITY.md) for the full policy and reporting instructions.

---

## 📚 Data Sources & Attribution

| Source | Used for |
|--------|----------|
| [WHO Disease Outbreak News (DON)](https://www.who.int/emergencies/disease-outbreak-news) | Real-time outbreak alerts, case/death extraction |
| [WHO Global Health Observatory (GHO)](https://www.who.int/data/gho) | Malaria and tuberculosis indicators |
| [Johns Hopkins / datasets COVID-19 CSV](https://github.com/datasets/covid-19) | Historical global case data (public fallback) |
| [Kaggle](https://www.kaggle.com/) | Optional richer datasets via the Kaggle API |
| WHO fact sheets, Lancet / NEJM / BMJ meta-analyses | Baseline R₀ reference ranges |

All trademarks and datasets belong to their respective owners.

---

## 🗺 Roadmap

- [ ] PostgreSQL support and Alembic migrations
- [ ] Async ingestion workers (Celery / RQ)
- [ ] Time-series forecasting (ARIMA / Prophet) alongside the R₀ model
- [ ] Authentication for admin endpoints
- [ ] Historical snapshots and outbreak timelines
- [ ] Containerised deployment (Docker Compose)
- [ ] Automated CI (lint, tests, build)

---

## 🧭 نبذة بالعربية

<div dir="rtl">

**Epi-Signal** هو نظام متكامل لمراقبة الأوبئة وتحليلها والتنبؤ بها. يجمع البيانات من
منظمة الصحة العالمية (WHO) ومن مصادر بيانات عامة، ثم يطبّق نموذجاً وبائياً يحسب معدل
الوفيات (CFR)، ورقم التكاثر الأساسي (R₀)، وسرعة الانتشار، ويولّد درجة مخاطرة من 0 إلى 100
وتنبؤاً بالحالات لمدة 30 يوماً. تُعرض النتائج في لوحة تحكم تفاعلية تضم خريطة عالمية،
ومخططات بيانية، وسجلاً للأوبئة، وتحليلاً مفصلاً لكل مرض مع شرح كامل لمنهجية الاحتساب.

**التقنيات:** React + TypeScript + Vite + Tailwind للواجهة، وFastAPI + SQLAlchemy + SQLite
للخلفية، مع خط بيانات يجلب من WHO وKaggle.

**التشغيل:** `./start.sh` ثم افتح `http://localhost:8080`.

> المشروع لأغراض تعليمية وبحثية ولا يُعد أداة قرار طبي أو صحي عام.

</div>

---

## 📄 License

Released under the [MIT License](LICENSE) © 2025 Amr (amr1188).

---

<div align="center">

Built as a graduation project · ⭐ Star the repo if you find it useful

</div>

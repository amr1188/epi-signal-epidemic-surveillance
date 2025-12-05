"""
FastAPI application – serves epidemic data AND the React frontend (single port).
Run: uvicorn main:app --reload --port 8000
"""

import os
from pathlib import Path
from datetime import datetime
from fastapi import FastAPI, Depends, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from sqlalchemy import func

from database import get_db, engine, Base
from models import Outbreak, TrendRecord, IngestionLog
from analysis.epimath import explain_prediction, WHO_R0_REFERENCE

# ---------------------------------------------------------------------------
# Create tables on startup (safe – no-op if they already exist)
# ---------------------------------------------------------------------------
Base.metadata.create_all(bind=engine)

# Path to the Vite build output (used to serve the React SPA)
FRONTEND_DIR = Path(__file__).resolve().parent.parent / "dist"

# ---------------------------------------------------------------------------
# App
# ---------------------------------------------------------------------------
app = FastAPI(
    title="Epi-Signal API",
    description="Epidemic Surveillance Backend",
    version="1.0.0",
)

# Allowed browser origins for CORS. Override with a comma-separated list in
# the ALLOWED_ORIGINS environment variable when deploying.
DEFAULT_ALLOWED_ORIGINS = (
    "http://localhost:8080,http://127.0.0.1:8080,"
    "http://localhost:5173,http://127.0.0.1:5173,"
    "http://localhost:8000,http://127.0.0.1:8000"
)


def _allowed_origins() -> list[str]:
    raw = os.getenv("ALLOWED_ORIGINS", DEFAULT_ALLOWED_ORIGINS)
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins(),
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    """Attach a small set of defensive headers to every response."""
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    return response


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@app.get("/")
def root():
    # Serve the frontend SPA if the dist/ folder exists
    index_html = FRONTEND_DIR / "index.html"
    if index_html.exists():
        return FileResponse(str(index_html))
    return {"status": "ok", "service": "Epi-Signal API", "version": "1.0.0"}


@app.get("/api/outbreaks")
def get_outbreaks(
    risk_level: str | None = Query(None, description="Filter by risk level"),
    disease: str | None = Query(None, description="Filter by disease name"),
    source: str | None = Query(None, description="Filter by source: who or kaggle"),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    """Return active outbreak records, optionally filtered."""
    query = db.query(Outbreak)
    if risk_level:
        query = query.filter(Outbreak.risk_level == risk_level)
    if disease:
        query = query.filter(Outbreak.disease.ilike(f"%{disease}%"))
    if source:
        query = query.filter(Outbreak.source == source)
    rows = query.order_by(Outbreak.risk_score.desc()).limit(limit).all()
    return [r.to_dict() for r in rows]


@app.get("/api/stats")
def get_global_stats(
    source: str | None = Query(None, description="Filter by source: who or kaggle"),
    db: Session = Depends(get_db),
):
    """Aggregated global statistics."""
    base = db.query(Outbreak)
    if source:
        base = base.filter(Outbreak.source == source)
    total_cases = base.with_entities(func.sum(Outbreak.cases)).scalar() or 0
    total_deaths = base.with_entities(func.sum(Outbreak.deaths)).scalar() or 0
    total_recovered = base.with_entities(func.sum(Outbreak.recovered)).scalar() or 0
    active_outbreaks = base.count()
    countries = base.with_entities(func.count(func.distinct(Outbreak.country))).scalar() or 0
    avg_risk = base.with_entities(func.avg(Outbreak.risk_score)).scalar() or 0

    return {
        "totalCases": total_cases,
        "totalDeaths": total_deaths,
        "totalRecovered": total_recovered,
        "activeOutbreaks": active_outbreaks,
        "countriesAffected": countries,
        "avgRiskScore": round(float(avg_risk), 1),
    }


@app.get("/api/forecast")
def get_forecast(db: Session = Depends(get_db)):
    """Forecast ticker endpoint: returns highest risk projections with methodology."""
    rows = (
        db.query(Outbreak)
        .order_by(Outbreak.risk_score.desc())
        .limit(10)
        .all()
    )

    forecasts = []
    for r in rows:
        # Build a short methodology note
        r0_ref = WHO_R0_REFERENCE.get(r.disease)
        method_note = (
            f"R₀ from WHO literature ({r0_ref[0]}–{r0_ref[1]})"
            if r0_ref
            else "R₀ from growth-rate heuristic"
        )
        forecasts.append({
            "id": str(r.id),
            "disease": r.disease,
            "country": r.country,
            "cases": r.cases,
            "predictedCases30d": r.predicted_cases_30d,
            "r0Estimate": r.r0_estimate,
            "trendStatus": r.trend_status,
            "methodNote": method_note,
        })
    return forecasts


@app.get("/api/trends")
def get_trends(db: Session = Depends(get_db)):
    """Monthly trend data for charts."""
    rows = db.query(TrendRecord).order_by(TrendRecord.id).all()
    return [r.to_dict() for r in rows]


@app.get("/api/disease-distribution")
def get_disease_distribution(db: Session = Depends(get_db)):
    """Cases grouped by disease for pie/donut charts."""
    rows = (
        db.query(Outbreak.disease, func.sum(Outbreak.cases).label("total"))
        .group_by(Outbreak.disease)
        .order_by(func.sum(Outbreak.cases).desc())
        .all()
    )
    colors = [
        "#ef4444", "#f97316", "#eab308", "#22c55e", "#0ea5e9",
        "#8b5cf6", "#ec4899", "#14b8a6", "#f43f5e", "#6366f1",
    ]
    return [
        {"name": name, "value": int(total), "color": colors[i % len(colors)]}
        for i, (name, total) in enumerate(rows)
    ]


@app.get("/api/velocity")
def get_velocity(db: Session = Depends(get_db)):
    """
    Disease velocity — shows per-disease case distribution across countries.
    Groups actual data by disease, aggregating total cases for the top diseases.
    """
    top_diseases = (
        db.query(Outbreak.disease, func.sum(Outbreak.cases).label("total"))
        .group_by(Outbreak.disease)
        .order_by(func.sum(Outbreak.cases).desc())
        .limit(4)
        .all()
    )
    disease_names = [d[0] for d in top_diseases]

    # For each top disease, get the top 6 countries by case count
    velocity = []
    for disease in disease_names:
        country_rows = (
            db.query(Outbreak.country, func.sum(Outbreak.cases).label("total"))
            .filter(Outbreak.disease == disease)
            .group_by(Outbreak.country)
            .order_by(func.sum(Outbreak.cases).desc())
            .limit(6)
            .all()
        )
        for country, total in country_rows:
            # Find existing entry for this country or create new
            entry = next((e for e in velocity if e["date"] == country), None)
            if not entry:
                entry = {"date": country}
                velocity.append(entry)
            key = disease.split()[0].lower()
            entry[key] = int(total)

    # Cap at 6 entries for chart readability
    return velocity[:6]


@app.get("/api/outbreak-analysis")
def get_outbreak_analysis(db: Session = Depends(get_db)):
    """
    Detailed outbreak analysis with WHO-based prediction methodology.
    Returns per-disease aggregated analysis with full methodology explanations.
    """
    # Aggregate by disease (sum cases/deaths across countries)
    disease_rows = (
        db.query(
            Outbreak.disease,
            func.sum(Outbreak.cases).label("total_cases"),
            func.sum(Outbreak.deaths).label("total_deaths"),
            func.avg(Outbreak.growth_rate).label("avg_growth"),
            func.count(Outbreak.id).label("country_count"),
        )
        .group_by(Outbreak.disease)
        .order_by(func.sum(Outbreak.cases).desc())
        .all()
    )

    analyses = []
    for disease, total_cases, total_deaths, avg_growth, country_count in disease_rows:
        total_cases = int(total_cases or 0)
        total_deaths = int(total_deaths or 0)
        avg_growth = float(avg_growth or 0.0)

        analysis = explain_prediction(
            cases=total_cases,
            deaths=total_deaths,
            growth_rate=avg_growth,
            disease_name=disease,
        )
        analysis["countriesAffected"] = country_count

        # Add top affected countries
        top_countries = (
            db.query(Outbreak.country, Outbreak.cases, Outbreak.deaths)
            .filter(Outbreak.disease == disease)
            .order_by(Outbreak.cases.desc())
            .limit(5)
            .all()
        )
        analysis["topCountries"] = [
            {"country": c, "cases": cs, "deaths": d}
            for c, cs, d in top_countries
        ]

        analyses.append(analysis)

    # Add system methodology summary
    return {
        "analyses": analyses,
        "systemMethodology": {
            "title": "Epi-Signal Prediction Methodology",
            "description": (
                "Epi-Signal uses a multi-layered approach to assess epidemic risk and predict "
                "disease trajectories. The system combines WHO-verified epidemiological parameters "
                "(R₀ values from peer-reviewed literature) with real-time outbreak data to generate "
                "risk scores, trend classifications, and 30-day case projections."
            ),
            "components": [
                {
                    "name": "R₀ Estimation",
                    "description": (
                        "The Basic Reproduction Number (R₀) is sourced from WHO fact sheets "
                        "and peer-reviewed meta-analyses. For known diseases, we use the published "
                        "range and adjust based on observed growth rates. For unknown diseases, "
                        "a growth-rate heuristic is applied."
                    ),
                },
                {
                    "name": "30-Day Projections",
                    "description": (
                        "Cases are projected by converting the weekly growth rate into a daily "
                        "multiplier, then extrapolating over 30 days. When growth data is unavailable, "
                        "the disease's known R₀ is used to derive a conservative growth estimate."
                    ),
                },
                {
                    "name": "Risk Scoring (0–100)",
                    "description": (
                        "A composite score based on three components: Case Scale (0–45 pts, logarithmic), "
                        "CFR Impact (0–35 pts, mortality weighting), and Growth Velocity (0–20 pts). "
                        "Scores ≥55 = Critical, ≥35 = High, ≥18 = Moderate, <18 = Low."
                    ),
                },
                {
                    "name": "Trend Classification",
                    "description": (
                        "Trends are classified as Rising, Stable, or Declining based on observed "
                        "growth rates (>5% = rising, <-5% = declining) and disease-specific R₀ context "
                        "when growth data is unavailable."
                    ),
                },
            ],
            "dataSources": [
                "WHO Disease Outbreak News (DON) — real-time alerts",
                "WHO Global Health Observatory (GHO) — statistical indicators",
                "Johns Hopkins / GitHub COVID-19 dataset (historical)",
                "WHO R₀ references from Lancet, NEJM, BMJ meta-analyses",
            ],
        },
    }


@app.get("/api/pipeline")
def get_pipeline_status(db: Session = Depends(get_db)):
    """Latest ingestion pipeline status."""
    rows = db.query(IngestionLog).order_by(IngestionLog.started_at.desc()).limit(10).all()
    return [r.to_dict() for r in rows]


@app.post("/api/pipeline/run")
def trigger_pipeline(
    x_api_key: str | None = Header(default=None, alias="X-API-Key"),
    db: Session = Depends(get_db),
):
    """
    Trigger a new ingestion run.
    In production this would be async; here we import and run inline.

    Set PIPELINE_API_KEY in the environment to require an X-API-Key header
    (recommended whenever the API is publicly reachable).
    """
    required_key = os.getenv("PIPELINE_API_KEY")
    if required_key and x_api_key != required_key:
        raise HTTPException(status_code=401, detail="Invalid or missing API key")

    from ingestion.who_client import ingest_who_data
    from ingestion.kaggle_client import ingest_kaggle_data

    who_result = ingest_who_data(db)
    kaggle_result = ingest_kaggle_data(db)

    return {
        "who": who_result,
        "kaggle": kaggle_result,
        "message": "Pipeline completed",
        "timestamp": datetime.utcnow().isoformat(),
    }


# ---------------------------------------------------------------------------
# Serve the React frontend (Vite build output)
# ---------------------------------------------------------------------------

if FRONTEND_DIR.exists():
    # Serve static assets (js, css, images, etc.)
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIR / "assets")), name="assets")

    # Catch-all: serve index.html for any non-API route (SPA client-side routing)
    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        # Resolve inside dist/ and reject anything that escapes it
        # (protects against path traversal such as ../../etc/passwd).
        dist_root = FRONTEND_DIR.resolve()
        file_path = (FRONTEND_DIR / full_path).resolve()
        if full_path:
            try:
                file_path.relative_to(dist_root)
            except ValueError:
                raise HTTPException(status_code=404, detail="Not found")
            if file_path.is_file():
                return FileResponse(str(file_path))
        return FileResponse(str(dist_root / "index.html"))

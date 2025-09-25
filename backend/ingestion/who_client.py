"""
WHO Data Ingestion Client
--------------------------
Fetches disease outbreak data from the WHO Global Health Observatory (GHO) OData API
and the WHO Disease Outbreak News (DON) JSON feed.

WHO API docs: https://www.who.int/data/gho/info/gho-odata-api
WHO DON: https://www.who.int/emergencies/disease-outbreak-news
"""

import re
import sys
import os
import time
from datetime import datetime, date, timedelta

import requests
from sqlalchemy.orm import Session

# Add parent dir so we can import models
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from models import Outbreak, TrendRecord, IngestionLog
from analysis.epimath import (
    calculate_cfr,
    estimate_r0_proxy,
    project_30_days,
    determine_trend,
    smart_risk_score,
    get_risk_level,
)

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------
WHO_DON_URL = "https://www.who.int/api/hubs/diseaseoutbreaknews"
WHO_GHO_BASE = "https://ghoapi.azureedge.net/api"

# Region / coordinates lookup for countries
COUNTRY_META = {
    "India": {"region": "South Asia", "lat": 20.5937, "lng": 78.9629, "iso": "IND"},
    "Vietnam": {"region": "Southeast Asia", "lat": 14.0583, "lng": 108.2772, "iso": "VNM"},
    "Democratic Republic of the Congo": {"region": "Central Africa", "lat": -4.0383, "lng": 21.7587, "iso": "COD"},
    "Brazil": {"region": "South America", "lat": -14.235, "lng": -51.9253, "iso": "BRA"},
    "Nigeria": {"region": "West Africa", "lat": 9.082, "lng": 8.6753, "iso": "NGA"},
    "Pakistan": {"region": "South Asia", "lat": 30.3753, "lng": 69.3451, "iso": "PAK"},
    "Uganda": {"region": "East Africa", "lat": 1.3733, "lng": 32.2903, "iso": "UGA"},
    "Tanzania": {"region": "East Africa", "lat": -6.369, "lng": 34.8888, "iso": "TZA"},
    "Sudan": {"region": "North Africa", "lat": 12.8628, "lng": 30.2176, "iso": "SDN"},
    "Colombia": {"region": "South America", "lat": 4.5709, "lng": -74.2973, "iso": "COL"},
    "Sierra Leone": {"region": "West Africa", "lat": 8.4606, "lng": -11.7799, "iso": "SLE"},
    "Indonesia": {"region": "Southeast Asia", "lat": -0.7893, "lng": 113.9213, "iso": "IDN"},
    "South Africa": {"region": "Southern Africa", "lat": -30.5595, "lng": 22.9375, "iso": "ZAF"},
    "Bangladesh": {"region": "South Asia", "lat": 23.685, "lng": 90.3563, "iso": "BGD"},
    "Philippines": {"region": "Southeast Asia", "lat": 12.8797, "lng": 121.774, "iso": "PHL"},
    "China": {"region": "East Asia", "lat": 35.8617, "lng": 104.1954, "iso": "CHN"},
    "Thailand": {"region": "Southeast Asia", "lat": 15.87, "lng": 100.9925, "iso": "THA"},
    "Mexico": {"region": "Central America", "lat": 23.6345, "lng": -102.5528, "iso": "MEX"},
    "Argentina": {"region": "South America", "lat": -38.4161, "lng": -63.6167, "iso": "ARG"},
    "Egypt": {"region": "North Africa", "lat": 26.8206, "lng": 30.8025, "iso": "EGY"},
    "Kenya": {"region": "East Africa", "lat": -0.0236, "lng": 37.9062, "iso": "KEN"},
    "Ethiopia": {"region": "East Africa", "lat": 9.145, "lng": 40.4897, "iso": "ETH"},
    "United States": {"region": "North America", "lat": 37.0902, "lng": -95.7129, "iso": "USA"},
    "United Kingdom": {"region": "Europe", "lat": 55.3781, "lng": -3.436, "iso": "GBR"},
    "France": {"region": "Europe", "lat": 46.2276, "lng": 2.2137, "iso": "FRA"},
    "Germany": {"region": "Europe", "lat": 51.1657, "lng": 10.4515, "iso": "DEU"},
    "Italy": {"region": "Europe", "lat": 41.8719, "lng": 12.5674, "iso": "ITA"},
    "Spain": {"region": "Europe", "lat": 40.4637, "lng": -3.7492, "iso": "ESP"},
    "Japan": {"region": "East Asia", "lat": 36.2048, "lng": 138.2529, "iso": "JPN"},
    "Australia": {"region": "Oceania", "lat": -25.2744, "lng": 133.7751, "iso": "AUS"},
}

DEFAULT_META = {"region": "Unknown", "lat": 0.0, "lng": 0.0, "iso": "UNK"}

# Reverse lookup: ISO3 code → country name (for WHO GHO which returns ISO3 codes)
ISO3_TO_COUNTRY = {v["iso"]: k for k, v in COUNTRY_META.items()}
# Add extra ISO3 codes for countries commonly returned by WHO GHO
ISO3_TO_COUNTRY.update({
    "AFG": "Afghanistan", "AGO": "Angola", "BDI": "Burundi",
    "BEN": "Benin", "BFA": "Burkina Faso", "CAF": "Central African Republic",
    "CIV": "Ivory Coast", "CMR": "Cameroon", "GHA": "Ghana",
    "GIN": "Guinea", "GMB": "Gambia", "GNB": "Guinea-Bissau",
    "HTI": "Haiti", "IRQ": "Iraq", "LBR": "Liberia",
    "MDG": "Madagascar", "MLI": "Mali", "MOZ": "Mozambique",
    "MWI": "Malawi", "MMR": "Myanmar", "NER": "Niger",
    "NPL": "Nepal", "RWA": "Rwanda", "SEN": "Senegal",
    "SOM": "Somalia", "SSD": "South Sudan", "TCD": "Chad",
    "TGO": "Togo", "YEM": "Yemen", "ZMB": "Zambia", "ZWE": "Zimbabwe",
    "PER": "Peru", "BOL": "Bolivia", "VEN": "Venezuela",
    "ECU": "Ecuador", "PRY": "Paraguay", "URY": "Uruguay",
    "CHL": "Chile", "CRI": "Costa Rica", "PAN": "Panama",
    "GTM": "Guatemala", "HND": "Honduras", "SLV": "El Salvador",
    "NIC": "Nicaragua", "DOM": "Dominican Republic", "CUB": "Cuba",
    "JAM": "Jamaica", "TTO": "Trinidad and Tobago",
    "LKA": "Sri Lanka", "KHM": "Cambodia", "LAO": "Laos",
    "MNG": "Mongolia", "TUR": "Turkey", "IRN": "Iran",
    "SAU": "Saudi Arabia", "ARE": "United Arab Emirates",
    "ISR": "Israel", "JOR": "Jordan", "LBN": "Lebanon",
    "KOR": "South Korea", "TWN": "Taiwan", "MYS": "Malaysia",
    "SGP": "Singapore", "NZL": "New Zealand",
    "POL": "Poland", "NLD": "Netherlands", "BEL": "Belgium",
    "SWE": "Sweden", "NOR": "Norway", "DNK": "Denmark",
    "FIN": "Finland", "CHE": "Switzerland", "AUT": "Austria",
    "PRT": "Portugal", "GRC": "Greece", "IRL": "Ireland",
    "ROU": "Romania", "UKR": "Ukraine", "RUS": "Russia",
    "CZE": "Czech Republic", "HUN": "Hungary", "BGR": "Bulgaria",
    "HRV": "Croatia", "SRB": "Serbia",
    "GUY": "Guyana", "SUR": "Suriname", "BLZ": "Belize",
    "CPV": "Cape Verde", "COM": "Comoros", "DJI": "Djibouti",
    "ERI": "Eritrea", "LSO": "Lesotho", "NAM": "Namibia",
    "SWZ": "Eswatini", "BWA": "Botswana", "COG": "Congo",
    "GAB": "Gabon", "GNQ": "Equatorial Guinea", "MRT": "Mauritania",
    "PNG": "Papua New Guinea", "TLS": "Timor-Leste", "SLB": "Solomon Islands",
})

# Extra coordinates for countries not in COUNTRY_META
EXTRA_COORDS = {
    "Afghanistan": {"region": "South Asia", "lat": 33.94, "lng": 67.71},
    "Angola": {"region": "Southern Africa", "lat": -11.20, "lng": 17.87},
    "Burundi": {"region": "East Africa", "lat": -3.37, "lng": 29.92},
    "Benin": {"region": "West Africa", "lat": 9.31, "lng": 2.32},
    "Burkina Faso": {"region": "West Africa", "lat": 12.24, "lng": -1.56},
    "Central African Republic": {"region": "Central Africa", "lat": 6.61, "lng": 20.94},
    "Ivory Coast": {"region": "West Africa", "lat": 7.54, "lng": -5.55},
    "Cameroon": {"region": "Central Africa", "lat": 7.37, "lng": 12.35},
    "Ghana": {"region": "West Africa", "lat": 7.95, "lng": -1.02},
    "Guinea": {"region": "West Africa", "lat": 9.95, "lng": -9.70},
    "Gambia": {"region": "West Africa", "lat": 13.44, "lng": -15.31},
    "Guinea-Bissau": {"region": "West Africa", "lat": 11.80, "lng": -15.18},
    "Haiti": {"region": "Caribbean", "lat": 18.97, "lng": -72.29},
    "Iraq": {"region": "Middle East", "lat": 33.22, "lng": 43.68},
    "Liberia": {"region": "West Africa", "lat": 6.43, "lng": -9.43},
    "Madagascar": {"region": "East Africa", "lat": -18.77, "lng": 46.87},
    "Mali": {"region": "West Africa", "lat": 17.57, "lng": -4.00},
    "Mozambique": {"region": "Southern Africa", "lat": -18.67, "lng": 35.53},
    "Malawi": {"region": "Southern Africa", "lat": -13.25, "lng": 34.30},
    "Myanmar": {"region": "Southeast Asia", "lat": 21.91, "lng": 95.96},
    "Niger": {"region": "West Africa", "lat": 17.61, "lng": 8.08},
    "Nepal": {"region": "South Asia", "lat": 28.39, "lng": 84.12},
    "Rwanda": {"region": "East Africa", "lat": -1.94, "lng": 29.87},
    "Senegal": {"region": "West Africa", "lat": 14.50, "lng": -14.45},
    "Somalia": {"region": "East Africa", "lat": 5.15, "lng": 46.20},
    "South Sudan": {"region": "East Africa", "lat": 6.88, "lng": 31.31},
    "Chad": {"region": "Central Africa", "lat": 15.45, "lng": 18.73},
    "Togo": {"region": "West Africa", "lat": 8.62, "lng": 0.82},
    "Yemen": {"region": "Middle East", "lat": 15.55, "lng": 48.52},
    "Zambia": {"region": "Southern Africa", "lat": -13.13, "lng": 27.85},
    "Zimbabwe": {"region": "Southern Africa", "lat": -19.02, "lng": 29.15},
    "Peru": {"region": "South America", "lat": -9.19, "lng": -75.01},
    "Bolivia": {"region": "South America", "lat": -16.29, "lng": -63.59},
    "Venezuela": {"region": "South America", "lat": 6.42, "lng": -66.59},
    "Turkey": {"region": "Middle East", "lat": 38.96, "lng": 35.24},
    "Iran": {"region": "Middle East", "lat": 32.43, "lng": 53.69},
    "Russia": {"region": "Europe", "lat": 61.52, "lng": 105.32},
    "Ukraine": {"region": "Europe", "lat": 48.38, "lng": 31.17},
    "Guyana": {"region": "South America", "lat": 4.86, "lng": -58.93},
    "Suriname": {"region": "South America", "lat": 3.92, "lng": -56.03},
    "Belize": {"region": "Central America", "lat": 17.19, "lng": -88.50},
    "Papua New Guinea": {"region": "Oceania", "lat": -6.31, "lng": 143.96},
    "Timor-Leste": {"region": "Southeast Asia", "lat": -8.87, "lng": 125.73},
    "Congo": {"region": "Central Africa", "lat": -0.23, "lng": 15.83},
    "Gabon": {"region": "Central Africa", "lat": -0.80, "lng": 11.61},
    "Eswatini": {"region": "Southern Africa", "lat": -26.52, "lng": 31.47},
    "Botswana": {"region": "Southern Africa", "lat": -22.33, "lng": 24.68},
    "Namibia": {"region": "Southern Africa", "lat": -22.96, "lng": 18.49},
    "Lesotho": {"region": "Southern Africa", "lat": -29.61, "lng": 28.23},
    "Eritrea": {"region": "East Africa", "lat": 15.18, "lng": 39.78},
    "Djibouti": {"region": "East Africa", "lat": 11.83, "lng": 42.59},
    "Mauritania": {"region": "West Africa", "lat": 21.01, "lng": -10.94},
    "Cape Verde": {"region": "West Africa", "lat": 16.00, "lng": -24.01},
    "Equatorial Guinea": {"region": "Central Africa", "lat": 1.65, "lng": 10.27},
}


def _resolve_country(spatial_dim: str) -> tuple[str, dict]:
    """Resolve a WHO SpatialDim (ISO3 code or name) to (country_name, metadata)."""
    # First try it as a full country name
    if spatial_dim in COUNTRY_META:
        return spatial_dim, COUNTRY_META[spatial_dim]
    # Try ISO3 reverse lookup
    country_name = ISO3_TO_COUNTRY.get(spatial_dim, spatial_dim)
    # Try full metadata from COUNTRY_META
    if country_name in COUNTRY_META:
        return country_name, COUNTRY_META[country_name]
    # Try extra coordinates
    if country_name in EXTRA_COORDS:
        extra = EXTRA_COORDS[country_name]
        return country_name, {"region": extra["region"], "lat": extra["lat"], "lng": extra["lng"], "iso": spatial_dim}
    # Fallback
    return country_name, {**DEFAULT_META, "iso": spatial_dim}


# We replaced the local _compute_risk with epimath functions.

# ---------------------------------------------------------------------------
# WHO Disease Outbreak News (DON) Feed
# ---------------------------------------------------------------------------

# Patterns to extract disease and country from DON titles
# Typical formats:
#   "Avian influenza A(H5N1) – Egypt"
#   "Mpox – Democratic Republic of the Congo"
#   "Cholera – situation in Haiti"
#   "Dengue – Global situation"
_DON_TITLE_RE = re.compile(
    r"^(.+?)\s*[\u2013\u2014–—-]+\s*(?:situation\s+in\s+)?(.+)$",
    re.IGNORECASE,
)


def _parse_don_title(title: str) -> tuple[str, str]:
    """Extract (disease, country) from a DON title string."""
    m = _DON_TITLE_RE.match(title.strip())
    if m:
        disease = m.group(1).strip()
        country = m.group(2).strip()
        # Normalise "Global situation" → "Global"
        if "global" in country.lower():
            country = "Global"
        return disease, country
    return title.strip(), "Unknown"


def _extract_numbers_from_html(html: str) -> tuple[int, int]:
    """
    Try to extract case and death counts from WHO DON Overview HTML.
    Looks for patterns like "X cases" and "X deaths".
    """
    if not html:
        return 0, 0

    # Remove HTML tags
    text = re.sub(r"<[^>]+>", " ", html)
    text = re.sub(r"\s+", " ", text)

    cases = 0
    deaths = 0

    # Look for "N cases" or "N confirmed cases" patterns
    case_patterns = re.findall(
        r"([\d,.\s]+)\s+(?:confirmed\s+)?(?:cases|infections|infected)",
        text, re.IGNORECASE,
    )
    for match in case_patterns:
        try:
            val = int(match.replace(",", "").replace(" ", "").replace(".", ""))
            if val > cases:
                cases = val
        except ValueError:
            pass

    # Look for "N deaths" or "N fatalities"
    death_patterns = re.findall(
        r"([\d,.\s]+)\s+(?:deaths|fatalities|died|fatal)",
        text, re.IGNORECASE,
    )
    for match in death_patterns:
        try:
            val = int(match.replace(",", "").replace(" ", "").replace(".", ""))
            if val > deaths:
                deaths = val
        except ValueError:
            pass

    return cases, deaths


def _fetch_who_don() -> list[dict]:
    """
    Fetch the WHO Disease Outbreak News JSON feed.
    The DON feed is a list of news articles. We parse the Title to extract
    disease and country, and try to extract case/death numbers from the
    Overview HTML body.
    """
    print("[WHO] Fetching Disease Outbreak News …")
    try:
        resp = requests.get(WHO_DON_URL, timeout=30)
        resp.raise_for_status()
        data = resp.json()
    except requests.RequestException as exc:
        print(f"[WHO] ⚠  DON feed request failed: {exc}")
        return []

    items = data.get("value", data) if isinstance(data, dict) else data
    if not isinstance(items, list):
        print("[WHO] ⚠  Unexpected DON feed format")
        return []

    # Filter to recent items only (last 18 months, dynamically computed)
    filtered = []
    cutoff = (date.today() - timedelta(days=548)).isoformat()  # ~18 months
    for item in items:
        pub_date = item.get("PublicationDate", item.get("DateCreated", ""))
        if pub_date and pub_date >= cutoff:
            filtered.append(item)

    print(f"[WHO] Found {len(filtered)} recent DON items (since {cutoff})")

    results = []
    seen = set()  # Deduplicate by (disease, country)

    for item in filtered[:80]:
        title = item.get("Title", "")
        if not title:
            continue

        disease_name, country_name = _parse_don_title(title)

        # Skip global/multi-country items (no map pin possible)
        if country_name in ("Global", "Unknown", ""):
            continue

        # Deduplicate
        key = (disease_name.lower(), country_name.lower())
        if key in seen:
            continue
        seen.add(key)

        meta = COUNTRY_META.get(country_name)
        if not meta:
            # Try extra coords
            meta = EXTRA_COORDS.get(country_name)
            if meta:
                meta = {**meta, "iso": "UNK"}
            else:
                meta = DEFAULT_META

        # Try to extract numbers from the HTML overview
        overview = item.get("Overview", "") or ""
        cases, deaths = _extract_numbers_from_html(overview)

        # If no numbers found, mark as 1 case (outbreak confirmed by DON)
        if cases == 0:
            cases = 1

        growth = 0.0  # DON feed doesn't easily provide historical growth
        cfr_val = calculate_cfr(cases, deaths)

        # Calculate smart metrics using disease-specific R₀
        risk_score = smart_risk_score(cases, deaths, growth)
        risk_level = get_risk_level(risk_score)

        results.append({
            "disease": disease_name,
            "country": country_name,
            "region": meta.get("region", "Unknown"),
            "iso_code": meta.get("iso", "UNK"),
            "lat": meta.get("lat", 0.0),
            "lng": meta.get("lng", 0.0),
            "cases": cases,
            "deaths": deaths,
            "recovered": 0,
            "risk_score": risk_score,
            "risk_level": risk_level,
            "growth_rate": growth,
            "cfr": cfr_val,
            "r0_estimate": estimate_r0_proxy(growth, cfr=cfr_val, disease_name=disease_name),
            "predicted_cases_30d": project_30_days(cases, growth, cfr=cfr_val, disease_name=disease_name),
            "trend_status": determine_trend(growth, cfr=cfr_val, disease_name=disease_name),
            "source": "who",
            "report_date": date.today(),
        })

    print(f"[WHO] Parsed {len(results)} DON records")
    return results


# ---------------------------------------------------------------------------
# WHO GHO Indicators — only indicators verified to return data
# ---------------------------------------------------------------------------
# Cases indicators
GHO_CASES_INDICATORS = {
    "MALARIA_EST_CASES": "Malaria",
    "MDG_0000000020": "Tuberculosis",
}

# Paired deaths indicators (same disease)
GHO_DEATHS_INDICATORS = {
    "MALARIA_EST_DEATHS": "Malaria",
}


def _fetch_gho_indicator(code: str, disease_name: str, is_deaths: bool = False) -> dict:
    """
    Fetch a single WHO GHO indicator.
    Returns {country_iso: value, ...} dict.
    """
    url = f"{WHO_GHO_BASE}/{code}?$filter=TimeDim ge 2020&$top=300&$orderby=TimeDim desc"
    try:
        resp = requests.get(url, timeout=20)
        resp.raise_for_status()
        data = resp.json()
    except requests.RequestException as exc:
        print(f"[WHO] ⚠  GHO {code} failed: {exc}")
        return {}

    results = {}
    for row in data.get("value", []):
        spatial_dim = row.get("SpatialDim", "")
        if not spatial_dim or len(spatial_dim) != 3:
            continue  # Skip regional aggregates
        val = row.get("NumericValue")
        if val is None:
            continue
        val = int(float(val))
        # Keep only the latest value per country (data is ordered by TimeDim desc)
        if spatial_dim not in results:
            results[spatial_dim] = val

    label = "deaths" if is_deaths else "cases"
    print(f"[WHO] GHO {code} ({disease_name} {label}): {len(results)} countries")
    return results


def _fetch_who_gho() -> list[dict]:
    """
    Fetch specific indicators from the WHO GHO OData API.
    Pairs cases with deaths where both indicators exist.
    """
    print("[WHO] Fetching GHO indicators …")

    # Fetch all cases data
    cases_data: dict[str, dict[str, int]] = {}  # {disease: {iso: cases}}
    for code, disease in GHO_CASES_INDICATORS.items():
        cases_data[disease] = _fetch_gho_indicator(code, disease, is_deaths=False)

    # Fetch all deaths data
    deaths_data: dict[str, dict[str, int]] = {}  # {disease: {iso: deaths}}
    for code, disease in GHO_DEATHS_INDICATORS.items():
        deaths_data[disease] = _fetch_gho_indicator(code, disease, is_deaths=True)

    # Merge cases + deaths per (disease, country)
    results = []
    for disease, country_cases in cases_data.items():
        country_deaths = deaths_data.get(disease, {})
        for iso, cases in country_cases.items():
            country_name, meta = _resolve_country(iso)
            deaths = country_deaths.get(iso, 0)
            growth = 0.0  # GHO single latest datapoint lacks historical context
            cfr_val = calculate_cfr(cases, deaths)

            # Calculate smart metrics using disease-specific R₀
            risk_score = smart_risk_score(cases, deaths, growth)
            risk_level = get_risk_level(risk_score)

            results.append({
                "disease": disease,
                "country": country_name,
                "region": meta.get("region", "Unknown"),
                "iso_code": meta.get("iso", iso),
                "lat": meta.get("lat", 0.0),
                "lng": meta.get("lng", 0.0),
                "cases": cases,
                "deaths": deaths,
                "recovered": 0,
                "risk_score": risk_score,
                "risk_level": risk_level,
                "growth_rate": growth,
                "cfr": cfr_val,
                "r0_estimate": estimate_r0_proxy(growth, cfr=cfr_val, disease_name=disease),
                "predicted_cases_30d": project_30_days(cases, growth, cfr=cfr_val, disease_name=disease),
                "trend_status": determine_trend(growth, cfr=cfr_val, disease_name=disease),
                "source": "who",
                "report_date": date.today(),
            })

    print(f"[WHO] Parsed {len(results)} GHO records total")
    return results


# ---------------------------------------------------------------------------
# Public entry point
# ---------------------------------------------------------------------------
def ingest_who_data(db: Session) -> dict:
    """
    Full WHO ingestion pipeline. Returns summary dict.
    """
    start = time.time()
    log = IngestionLog(source="who", step_name="WHO API Fetch", status="running")
    db.add(log)
    db.commit()

    try:
        records_don = _fetch_who_don()
        records_gho = _fetch_who_gho()
        all_records = records_don + records_gho

        # Upsert logic: delete existing WHO records for today, re-insert
        db.query(Outbreak).filter(
            Outbreak.source == "who",
            Outbreak.report_date == date.today(),
        ).delete()
        db.commit()

        for rec in all_records:
            db.add(Outbreak(**rec))

        db.commit()
        elapsed = round(time.time() - start, 2)

        log.status = "complete"
        log.records_processed = len(all_records)
        log.duration_seconds = elapsed
        log.finished_at = datetime.utcnow()
        db.commit()

        print(f"[WHO] ✓ Ingested {len(all_records)} records in {elapsed}s")
        return {"status": "complete", "records": len(all_records), "duration": elapsed}

    except Exception as exc:
        log.status = "failed"
        log.error_message = str(exc)
        log.finished_at = datetime.utcnow()
        db.commit()
        print(f"[WHO] ✗ Ingestion failed: {exc}")
        return {"status": "failed", "error": str(exc)}

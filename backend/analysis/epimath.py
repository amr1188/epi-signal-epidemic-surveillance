"""
Epidemiological Math Module (Epi-Math)
Provides statistical and mathematical functions for outbreak forecasting,
proxy R0 estimation, Case Fatality Rate (CFR), and risk scoring.

R₀ reference values are sourced from WHO reports and peer-reviewed literature.
"""
import math


# ---------------------------------------------------------------------------
# WHO-Verified R₀ Reference Table
# ---------------------------------------------------------------------------
# Each entry: (r0_low, r0_high, typical)
# Sources:
#   - WHO Global Health Observatory / Disease fact sheets
#   - Peer-reviewed meta-analyses (Lancet, NEJM, BMJ)
#   - CDC reference materials
#
# These are BASELINE R₀ values — the average number of secondary infections
# produced by one case in a fully susceptible population.
WHO_R0_REFERENCE: dict[str, tuple[float, float, float]] = {
    # Respiratory / airborne
    "Measles":                      (12.0, 18.0, 15.0),
    "COVID-19":                     (2.0, 8.0, 3.0),      # wild-type → Omicron range
    "Influenza":                    (1.2, 2.0, 1.5),
    "Avian Influenza A (H5N1)":     (0.5, 1.5, 1.0),     # limited human-to-human
    "Influenza A (H5N1) virus":     (0.5, 1.5, 1.0),
    "SARS":                         (2.0, 5.0, 3.0),
    "MERS":                         (0.3, 1.3, 0.7),
    "Tuberculosis":                 (0.6, 4.3, 1.1),     # slow transmission, long latency
    "Diphtheria":                   (4.0, 8.0, 6.0),
    "Pertussis":                    (12.0, 17.0, 15.0),
    "Mumps":                        (4.0, 7.0, 5.5),
    "Rubella":                      (5.0, 7.0, 6.0),

    # Vector-borne
    "Malaria":                      (1.0, 100.0, 1.5),   # varies extremely by setting
    "Dengue":                       (1.5, 6.0, 3.0),
    "Chikungunya":                  (2.0, 6.5, 4.0),
    "Yellow Fever":                 (1.0, 7.0, 4.0),
    "Zika":                         (1.5, 6.6, 3.0),
    "Rift Valley Fever":            (1.0, 2.5, 1.5),

    # Waterborne / fecal-oral
    "Cholera":                      (1.1, 2.7, 1.6),
    "Typhoid fever":                (1.5, 4.0, 2.5),
    "Poliomyelitis":                (5.0, 7.0, 6.0),

    # Contact / bodily fluids
    "Ebola":                        (1.5, 2.5, 1.8),
    "Ebola virus disease":          (1.5, 2.5, 1.8),
    "Marburg virus disease":        (1.3, 2.5, 1.7),
    "Mpox":                         (1.0, 2.4, 1.5),     # clade-dependent
    "Sudan virus disease":          (1.3, 2.5, 1.7),

    # Zoonotic / emerging
    "Nipah virus infection":        (0.3, 1.0, 0.5),     # limited human-to-human
    "Lassa fever":                  (1.0, 1.7, 1.3),
    "Plague":                       (1.0, 3.0, 1.5),
    "Oropouche":                    (1.0, 2.0, 1.3),

    # Other
    "Hepatitis A":                  (1.0, 3.0, 2.0),
    "Hepatitis E":                  (1.0, 2.0, 1.3),
    "Meningitis":                   (1.0, 3.0, 1.5),
}


def _lookup_r0(disease_name: str) -> tuple[float, float, float] | None:
    """
    Look up the WHO-verified R₀ range for a disease.
    Tries exact match first, then case-insensitive substring matching.
    """
    if disease_name in WHO_R0_REFERENCE:
        return WHO_R0_REFERENCE[disease_name]

    # Case-insensitive lookup
    name_lower = disease_name.lower()
    for key, value in WHO_R0_REFERENCE.items():
        if key.lower() == name_lower:
            return value

    # Substring match (e.g., "Avian influenza A(H5N1)" matches "Avian Influenza A (H5N1)")
    for key, value in WHO_R0_REFERENCE.items():
        key_lower = key.lower()
        # Check if the lookup key is contained in the disease name or vice versa
        if key_lower in name_lower or name_lower in key_lower:
            return value

    return None


def calculate_cfr(cases: int, deaths: int) -> float:
    """
    Calculate the Case Fatality Rate (CFR) as a percentage.
    """
    if cases <= 0:
        return 0.0
    return round((deaths / cases) * 100, 2)


def estimate_r0_proxy(
    growth_rate: float,
    cfr: float = 0.0,
    disease_name: str = "",
) -> float:
    """
    Estimate a proxy for the Basic Reproduction Number (R₀).

    Priority:
    1. If a disease name is given and exists in the WHO reference table,
       return the *typical* R₀ value (most reliable).
    2. Otherwise, fall back to a growth-rate-based heuristic.
    """
    # 1. WHO reference lookup
    if disease_name:
        ref = _lookup_r0(disease_name)
        if ref is not None:
            _, _, typical = ref
            # Adjust slightly based on growth if available
            if growth_rate > 10:
                # outbreak is accelerating — push toward the high end
                r0_low, r0_high, _ = ref
                return round(min(r0_high, typical * 1.2), 2)
            elif growth_rate < -10:
                # declining — push toward the low end
                r0_low, _, _ = ref
                return round(max(r0_low, typical * 0.8), 2)
            return round(typical, 2)

    # 2. Growth-rate heuristic fallback (for unknown diseases)
    base_r0 = 1.0 + (growth_rate * 0.02)
    if cfr > 5:
        base_r0 += 0.3
    elif cfr > 1:
        base_r0 += 0.15
    return round(max(0.5, base_r0), 2)


def project_30_days(
    current_cases: int,
    growth_rate: float,
    cfr: float = 0.0,
    disease_name: str = "",
) -> int:
    """
    Project the number of cases 30 days into the future.
    Uses disease-specific R₀ for a more realistic projection when
    historical growth data is unavailable (growth_rate == 0).
    """
    if current_cases <= 0:
        return 0

    effective_rate = growth_rate

    # When we have no growth data, derive a conservative weekly growth
    # from the disease's known R₀
    if effective_rate == 0.0 and disease_name:
        ref = _lookup_r0(disease_name)
        if ref is not None:
            _, _, typical_r0 = ref
            if typical_r0 > 1.0:
                # Convert R₀ to approximate weekly growth %
                # Assumption: serial interval ~7 days for most diseases
                effective_rate = (typical_r0 - 1.0) * 15.0  # conservative scaling
                effective_rate = min(effective_rate, 50.0)  # cap at 50% weekly

    # For high-fatality diseases with no tracked growth, apply a conservative 5% implicit rate
    if effective_rate <= 0 and cfr > 2.0:
        effective_rate = 5.0
    elif effective_rate <= 0:
        return current_cases

    # Convert weekly % to per-day multiplier
    weekly_multiplier = min(1.0 + (effective_rate / 100.0), 3.0)
    daily_multiplier = weekly_multiplier ** (1 / 7)
    projected = current_cases * (daily_multiplier ** 30)
    return int(projected)


def determine_trend(
    growth_rate: float,
    cfr: float = 0.0,
    disease_name: str = "",
) -> str:
    """
    Classify the trajectory of the outbreak.

    For diseases with no growth data (growth_rate == 0), applies
    epidemiological context:
    - High-R₀ diseases (R₀ > 2) without intervention → 'rising'
    - Endemic diseases with R₀ ~1 → 'stable'
    - Post-epidemic diseases with known declining trends → 'declining'
    """
    # If we have actual growth data, use it directly
    if growth_rate > 5.0:
        return "rising"
    elif growth_rate < -5.0:
        return "declining"

    # When growth_rate is ~0, use disease context
    if abs(growth_rate) <= 5.0 and disease_name:
        ref = _lookup_r0(disease_name)
        if ref is not None:
            _, _, typical_r0 = ref
            # COVID-19 is post-pandemic, generally declining in most areas
            if disease_name.upper() == "COVID-19":
                return "declining"
            # Highly transmissible diseases without containment → rising
            if typical_r0 > 3.0:
                return "rising"
            # Moderately transmissible → stable
            if typical_r0 > 1.0:
                return "stable"
            # R₀ < 1 → declining (disease doesn't sustain in population)
            return "declining"

    return "stable"


def smart_risk_score(cases: int, deaths: int, growth_rate: float) -> float:
    """
    A robust risk scoring algorithm (0-100).
    Heavily weighted on case burden, CFR, and transmission speed.

    Scoring breakdown:
    - Case scale:  0-45 pts  (log scale, meaningful even for millions of cases)
    - CFR impact:  0-35 pts  (caps at ~14% CFR for max points)
    - Growth rate: 0-20 pts  (rewards fast-spreading outbreaks)
    """
    score = 0.0

    # 1. Case scale factor (logarithmic)
    # 1 case → ~0 pts | 1000 → 18 pts | 100K → 30 pts | 1M → 36 pts | 10M → 42 pts | 30M → 45 pts
    if cases > 0:
        case_factor = min(45.0, math.log10(cases) * 6.0)
        score += case_factor

    # 2. CFR impact (high weight: a lethal disease must score high)
    # 0% CFR → 0 pts | 2% → 14 pts | 5% → 23 pts | 10%+ → 35 pts
    cfr = calculate_cfr(cases, deaths)
    cfr_factor = min(35.0, cfr * 3.5)
    score += cfr_factor

    # 3. Growth / Velocity impact
    if growth_rate > 0:
        growth_factor = min(20.0, growth_rate * 0.4)
        score += growth_factor

    return round(min(100.0, score), 1)


def get_risk_level(score: float) -> str:
    """Map the 0-100 score to a categorical level."""
    if score >= 55:
        return "critical"
    elif score >= 35:
        return "high"
    elif score >= 18:
        return "moderate"
    else:
        return "low"


def explain_risk_score(cases: int, deaths: int, growth_rate: float) -> dict:
    """
    Break down the risk score into its component parts for transparency.
    Returns a dict with each scoring factor and its contribution.
    """
    case_points = 0.0
    if cases > 0:
        case_points = round(min(45.0, math.log10(cases) * 6.0), 1)

    cfr = calculate_cfr(cases, deaths)
    cfr_points = round(min(35.0, cfr * 3.5), 1)

    growth_points = 0.0
    if growth_rate > 0:
        growth_points = round(min(20.0, growth_rate * 0.4), 1)

    total = round(min(100.0, case_points + cfr_points + growth_points), 1)

    return {
        "total": total,
        "breakdown": {
            "caseScale": {
                "points": case_points,
                "maxPoints": 45.0,
                "method": "Logarithmic scale: log₁₀(cases) × 6",
                "description": f"{cases:,} cases → {case_points} pts (log scale reduces bias toward large numbers)",
            },
            "cfrImpact": {
                "points": cfr_points,
                "maxPoints": 35.0,
                "method": "CFR × 3.5 (capped at 35)",
                "description": f"CFR = {cfr:.2f}% ({deaths:,} deaths / {cases:,} cases) → {cfr_points} pts",
            },
            "growthVelocity": {
                "points": growth_points,
                "maxPoints": 20.0,
                "method": "Growth rate × 0.4 (capped at 20)",
                "description": f"Growth rate = {growth_rate:.1f}% → {growth_points} pts",
            },
        },
        "level": get_risk_level(total),
        "levelThresholds": {
            "critical": "≥ 55",
            "high": "≥ 35",
            "moderate": "≥ 18",
            "low": "< 18",
        },
    }


def explain_prediction(
    cases: int,
    deaths: int,
    growth_rate: float,
    disease_name: str = "",
) -> dict:
    """
    Generate a comprehensive, human-readable explanation of the prediction
    methodology for a specific outbreak. Designed to answer "how does this
    system predict disease trends?" scientifically.
    """
    cfr = calculate_cfr(cases, deaths)
    r0_ref = _lookup_r0(disease_name) if disease_name else None
    r0_estimate = estimate_r0_proxy(growth_rate, cfr=cfr, disease_name=disease_name)
    projected = project_30_days(cases, growth_rate, cfr=cfr, disease_name=disease_name)
    trend = determine_trend(growth_rate, cfr=cfr, disease_name=disease_name)

    # Build methodology explanation
    methodology = []
    r0_source = "Growth-rate heuristic (no WHO reference available)"
    r0_range_str = None

    if r0_ref:
        r0_low, r0_high, r0_typical = r0_ref
        r0_source = f"WHO/peer-reviewed literature (range: {r0_low}–{r0_high}, typical: {r0_typical})"
        r0_range_str = f"{r0_low}–{r0_high}"
        methodology.append(
            f"R₀ estimation: Using WHO-verified reference value for {disease_name}. "
            f"The Basic Reproduction Number (R₀) represents the average number of "
            f"secondary infections from one case in a fully susceptible population. "
            f"WHO literature reports R₀ = {r0_low}–{r0_high} (typical: {r0_typical})."
        )
        if growth_rate > 10:
            methodology.append(
                f"Growth adjustment: Current growth rate ({growth_rate:.1f}%) suggests accelerating "
                f"transmission → R₀ adjusted toward upper bound ({r0_high})."
            )
        elif growth_rate < -10:
            methodology.append(
                f"Growth adjustment: Current growth rate ({growth_rate:.1f}%) indicates declining "
                f"transmission → R₀ adjusted toward lower bound ({r0_low})."
            )
    else:
        methodology.append(
            f"R₀ estimation: No WHO reference available for '{disease_name}'. "
            f"Using growth-rate-based heuristic: R₀ ≈ 1.0 + (growth_rate × 0.02). "
            f"CFR-based adjustment applied if CFR > 1%."
        )

    # Projection methodology
    if projected != cases:
        methodology.append(
            f"30-day projection: Converting weekly growth rate to daily multiplier, then "
            f"extrapolating over 30 days. Current: {cases:,} → Projected: {projected:,}. "
            f"Formula: cases × (weekly_multiplier^(1/7))^30."
        )
    else:
        methodology.append(
            f"30-day projection: No significant growth detected. "
            f"Projection remains at current level ({cases:,} cases)."
        )

    # Trend reasoning
    trend_reason = ""
    if abs(growth_rate) > 5:
        trend_reason = (
            f"Based on observed growth rate of {growth_rate:+.1f}%. "
            f"{'Positive' if growth_rate > 0 else 'Negative'} growth exceeding ±5% threshold."
        )
    elif disease_name and r0_ref:
        _, _, typical_r0 = r0_ref
        if disease_name.upper() == "COVID-19":
            trend_reason = "COVID-19 is in a post-pandemic phase with generally declining trends globally (WHO assessment)."
        elif typical_r0 > 3.0:
            trend_reason = f"R₀ = {typical_r0} (>3.0) indicates highly transmissible disease without full containment → classified as rising."
        elif typical_r0 > 1.0:
            trend_reason = f"R₀ = {typical_r0} (1.0–3.0) indicates sustained but moderate transmission → classified as stable."
        else:
            trend_reason = f"R₀ = {typical_r0} (<1.0) — disease does not sustain in population → classified as declining."
    else:
        trend_reason = "Insufficient growth data; defaulting to stable."

    methodology.append(f"Trend classification: '{trend}' — {trend_reason}")

    return {
        "disease": disease_name,
        "currentCases": cases,
        "currentDeaths": deaths,
        "cfr": cfr,
        "r0Estimate": r0_estimate,
        "r0Source": r0_source,
        "r0Range": r0_range_str,
        "predictedCases30d": projected,
        "trendStatus": trend,
        "trendReason": trend_reason,
        "methodology": methodology,
        "riskBreakdown": explain_risk_score(cases, deaths, growth_rate),
        "dataSources": [
            "WHO Global Health Observatory (GHO) OData API",
            "WHO Disease Outbreak News (DON) feed",
            "Peer-reviewed meta-analyses (Lancet, NEJM, BMJ)",
            "CDC reference materials",
        ],
    }

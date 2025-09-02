"""
Tests for the Epidemiological Math Module.
Validates WHO-verified R₀ reference data and epimath functions.

Run: python3 -m pytest analysis/test_epimath.py -v
"""
import sys
import os

# Ensure the backend directory is in path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from analysis.epimath import (
    WHO_R0_REFERENCE,
    _lookup_r0,
    calculate_cfr,
    estimate_r0_proxy,
    project_30_days,
    determine_trend,
    smart_risk_score,
    get_risk_level,
)


class TestWHOR0Reference:
    """Validate the WHO R₀ reference table is well-formed."""

    def test_all_entries_have_three_values(self):
        for disease, values in WHO_R0_REFERENCE.items():
            assert len(values) == 3, f"{disease} should have (low, high, typical)"

    def test_low_less_than_high(self):
        for disease, (low, high, typical) in WHO_R0_REFERENCE.items():
            assert low <= high, f"{disease}: low ({low}) should be <= high ({high})"

    def test_typical_within_range(self):
        for disease, (low, high, typical) in WHO_R0_REFERENCE.items():
            assert low <= typical <= high, (
                f"{disease}: typical ({typical}) should be between low ({low}) and high ({high})"
            )

    def test_key_diseases_present(self):
        """Ensure major WHO-tracked diseases are in the reference."""
        required = [
            "Measles", "COVID-19", "Malaria", "Tuberculosis",
            "Cholera", "Dengue", "Ebola", "Mpox",
        ]
        for disease in required:
            assert disease in WHO_R0_REFERENCE, f"{disease} missing from R₀ reference"


class TestLookupR0:
    """Test the disease name lookup function."""

    def test_exact_match(self):
        result = _lookup_r0("COVID-19")
        assert result is not None
        assert result == (2.0, 8.0, 3.0)

    def test_case_insensitive(self):
        result = _lookup_r0("covid-19")
        assert result is not None
        assert result[2] == 3.0  # typical R₀

    def test_substring_match(self):
        # "Ebola virus disease" in reference should be found when querying "Ebola virus"
        result = _lookup_r0("Ebola virus disease")
        assert result is not None
        assert result[2] == 1.8  # typical R₀ for Ebola

    def test_unknown_disease_returns_none(self):
        result = _lookup_r0("Completely Unknown Disease XYZ")
        assert result is None


class TestEstimateR0Proxy:
    """Test that R₀ estimation uses WHO data correctly."""

    def test_covid19_returns_known_r0(self):
        r0 = estimate_r0_proxy(0.0, disease_name="COVID-19")
        assert 2.0 <= r0 <= 8.0, f"COVID-19 R₀ should be 2-8, got {r0}"

    def test_measles_returns_high_r0(self):
        r0 = estimate_r0_proxy(0.0, disease_name="Measles")
        assert r0 >= 12.0, f"Measles R₀ should be >= 12, got {r0}"

    def test_cholera_returns_moderate_r0(self):
        r0 = estimate_r0_proxy(0.0, disease_name="Cholera")
        assert 1.0 <= r0 <= 3.0, f"Cholera R₀ should be 1-3, got {r0}"

    def test_unknown_disease_uses_growth_rate(self):
        """Unknown disease should fall back to growth-based heuristic."""
        r0 = estimate_r0_proxy(0.0, disease_name="Unknown Disease")
        assert r0 == 1.0, f"Unknown disease with 0 growth should give R₀=1.0, got {r0}"

    def test_no_disease_name_fallback(self):
        """No disease name should use the legacy growth-based formula."""
        r0 = estimate_r0_proxy(10.0, cfr=3.0)
        assert r0 > 1.0, f"Should be > 1.0 with positive growth, got {r0}"


class TestProjections:
    """Test 30-day projections with disease context."""

    def test_covid19_projects_growth_without_growth_data(self):
        """COVID-19 with many cases and no growth data should still project growth."""
        projected = project_30_days(100000, 0.0, disease_name="COVID-19")
        assert projected > 100000, f"COVID-19 projection should exceed current cases, got {projected}"

    def test_unknown_low_cfr_returns_same(self):
        """Unknown disease with no growth and low CFR should return same count."""
        projected = project_30_days(1000, 0.0, cfr=0.5, disease_name="")
        assert projected == 1000

    def test_zero_cases_returns_zero(self):
        projected = project_30_days(0, 0.0, disease_name="COVID-19")
        assert projected == 0


class TestDetermineTrend:
    """Test trend classification with disease context."""

    def test_high_growth_is_rising(self):
        assert determine_trend(10.0) == "rising"

    def test_negative_growth_is_declining(self):
        assert determine_trend(-10.0) == "declining"

    def test_covid19_zero_growth_is_declining(self):
        """COVID-19 is post-pandemic and should show declining."""
        assert determine_trend(0.0, disease_name="COVID-19") == "declining"

    def test_cholera_zero_growth_is_stable(self):
        """Cholera (R₀ ~1.6) with no growth data should be stable."""
        assert determine_trend(0.0, disease_name="Cholera") == "stable"

    def test_measles_zero_growth_is_rising(self):
        """Measles (R₀ ~15) with no containment data is effectively rising."""
        assert determine_trend(0.0, disease_name="Measles") == "rising"


class TestRiskScoring:
    """Test risk scoring consistency."""

    def test_high_case_high_cfr_is_critical(self):
        score = smart_risk_score(1000000, 100000, 0.0)
        level = get_risk_level(score)
        assert level == "critical", f"1M cases + 10% CFR should be critical, got {level}"

    def test_low_cases_no_deaths_is_low(self):
        score = smart_risk_score(5, 0, 0.0)
        level = get_risk_level(score)
        assert level == "low", f"5 cases, 0 deaths should be low, got {level}"

    def test_cfr_calculation(self):
        cfr = calculate_cfr(1000, 50)
        assert cfr == 5.0, f"50/1000 should be 5.0%, got {cfr}"

    def test_cfr_zero_cases(self):
        cfr = calculate_cfr(0, 10)
        assert cfr == 0.0

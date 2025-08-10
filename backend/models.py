"""
SQLAlchemy ORM models for the Epidemic Surveillance database.
"""

from datetime import datetime, date
from sqlalchemy import (
    Column,
    Integer,
    String,
    Float,
    Date,
    DateTime,
    Enum as SAEnum,
    Text,
)
from database import Base


class Outbreak(Base):
    """
    Represents a single outbreak record – the central table.
    Each row is a unique (disease, country, report_date) combination.
    """

    __tablename__ = "outbreaks"

    id = Column(Integer, primary_key=True, autoincrement=True)
    disease = Column(String(120), nullable=False, index=True)
    country = Column(String(100), nullable=False, index=True)
    region = Column(String(100), nullable=False)
    iso_code = Column(String(3), nullable=True)
    lat = Column(Float, nullable=False)
    lng = Column(Float, nullable=False)
    cases = Column(Integer, nullable=False, default=0)
    deaths = Column(Integer, nullable=False, default=0)
    recovered = Column(Integer, nullable=False, default=0)
    risk_score = Column(Float, nullable=False, default=0.0)
    risk_level = Column(
        SAEnum("critical", "high", "moderate", "low", name="risk_level_enum"),
        nullable=False,
        default="low",
    )
    growth_rate = Column(Float, nullable=False, default=0.0)
    source = Column(String(50), nullable=False, default="manual")  # who / kaggle / manual
    report_date = Column(Date, nullable=False, default=date.today)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(
        DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    # New mathematical projection fields
    cfr = Column(Float, nullable=False, default=0.0)
    r0_estimate = Column(Float, nullable=False, default=1.0)
    predicted_cases_30d = Column(Integer, nullable=False, default=0)
    trend_status = Column(String(20), nullable=False, default="stable")

    def to_dict(self):
        return {
            "id": str(self.id),
            "disease": self.disease,
            "country": self.country,
            "region": self.region,
            "iso_code": self.iso_code,
            "lat": self.lat,
            "lng": self.lng,
            "cases": self.cases,
            "deaths": self.deaths,
            "recovered": self.recovered,
            "riskScore": self.risk_score,
            "riskLevel": self.risk_level,
            "growthRate": self.growth_rate,
            "source": self.source,
            "cfr": self.cfr,
            "r0Estimate": self.r0_estimate,
            "predictedCases30d": self.predicted_cases_30d,
            "trendStatus": self.trend_status,
            "lastUpdated": self.report_date.isoformat() if self.report_date else None,
        }


class TrendRecord(Base):
    """
    Monthly aggregated trend data for global charts.
    """

    __tablename__ = "trends"

    id = Column(Integer, primary_key=True, autoincrement=True)
    date_label = Column(String(20), nullable=False)  # e.g. "Feb 2026"
    cases = Column(Integer, nullable=False, default=0)
    deaths = Column(Integer, nullable=False, default=0)
    recovered = Column(Integer, nullable=False, default=0)
    source = Column(String(50), nullable=False, default="aggregated")
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    def to_dict(self):
        return {
            "date": self.date_label,
            "cases": self.cases,
            "deaths": self.deaths,
            "recovered": self.recovered,
        }


class IngestionLog(Base):
    """
    Tracks every data-ingestion run so the frontend can show pipeline status.
    """

    __tablename__ = "ingestion_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    source = Column(String(50), nullable=False)  # who / kaggle
    step_name = Column(String(100), nullable=False)
    status = Column(
        SAEnum("complete", "running", "failed", "pending", name="step_status_enum"),
        nullable=False,
        default="pending",
    )
    records_processed = Column(Integer, nullable=False, default=0)
    duration_seconds = Column(Float, nullable=True)
    error_message = Column(Text, nullable=True)
    started_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    finished_at = Column(DateTime, nullable=True)

    def to_dict(self):
        return {
            "id": self.id,
            "source": self.source,
            "stepName": self.step_name,
            "status": self.status,
            "recordsProcessed": self.records_processed,
            "durationSeconds": self.duration_seconds,
            "error": self.error_message,
            "startedAt": self.started_at.isoformat() if self.started_at else None,
            "finishedAt": self.finished_at.isoformat() if self.finished_at else None,
        }

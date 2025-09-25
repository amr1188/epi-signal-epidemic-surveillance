"""
Run data ingestion from WHO and Kaggle.
Usage: python run_ingestion.py
"""

from database import SessionLocal, engine, Base
from models import Outbreak, TrendRecord, IngestionLog
from ingestion.who_client import ingest_who_data
from ingestion.kaggle_client import ingest_kaggle_data

# Ensure tables exist
Base.metadata.create_all(bind=engine)


def main():
    print("=" * 60)
    print("  Epi-Signal Data Ingestion Pipeline")
    print("=" * 60)

    db = SessionLocal()

    try:
        print("\n--- Step 1/2: WHO Data ---")
        who_result = ingest_who_data(db)
        print(f"WHO result: {who_result}")

        print("\n--- Step 2/2: Kaggle Data ---")
        kaggle_result = ingest_kaggle_data(db)
        print(f"Kaggle result: {kaggle_result}")

        # Summary
        total_outbreaks = db.query(Outbreak).count()
        total_trends = db.query(TrendRecord).count()
        print("\n" + "=" * 60)
        print(f"  ✓ Total outbreaks in DB: {total_outbreaks}")
        print(f"  ✓ Total trend records:   {total_trends}")
        print("=" * 60)

    finally:
        db.close()


if __name__ == "__main__":
    main()

"""
Initialise the database – creates all tables if they do not exist.
Run once: python init_db.py
"""

from database import engine, Base
from models import Outbreak, TrendRecord, IngestionLog  # noqa: F401 – registers tables


def init():
    print("Creating database tables …")
    Base.metadata.create_all(bind=engine)
    print("Done ✓  Tables created successfully.")


if __name__ == "__main__":
    init()

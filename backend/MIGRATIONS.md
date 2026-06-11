"""
Run alembic migrations:

    alembic init alembic
    # Edit alembic/env.py to import your Base and set target_metadata
    alembic revision --autogenerate -m "initial"
    alembic upgrade head

Or, since we use Base.metadata.create_all on startup, Alembic is optional for development.
"""

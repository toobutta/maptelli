---
name: db-migrate
description: Alembic migration workflow for Maptelli — generate, review, apply, and verify schema changes
---

# DB Migrate — Alembic Workflow

All schema changes go through Alembic. Never apply raw SQL directly to a managed database.

## Prerequisites

```bash
cd backend
# Ensure DATABASE_URL is set (postgresql+asyncpg://user:pass@host/dbname)
echo $DATABASE_URL

# Confirm current migration state
alembic current
alembic history --verbose
```

## Workflow

### Step 1 — Make the Model Change

Edit the relevant SQLAlchemy model in `backend/app/models/`. Example: adding a column to `Property`.

```python
# app/models/property.py
lot_size_sqft: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
```

Ensure the model is imported in `app/models/__init__.py` so Alembic's autogenerate can detect it.

### Step 2 — Generate the Migration

```bash
cd backend
alembic revision --autogenerate -m "add_lot_size_sqft_to_property"
```

The generated file will be in `alembic/versions/`. Always review it before applying.

### Step 3 — Review the Migration File

Open the generated file and verify:
- [ ] `upgrade()` contains only the intended changes (no extra tables/columns from unrelated model drift)
- [ ] `downgrade()` is correctly implemented and reverses the upgrade exactly
- [ ] PostGIS geometry columns use `geoalchemy2` types, not plain `String`
- [ ] Indexes are present for new foreign keys and frequently-queried columns
- [ ] Column defaults match the application-level defaults in the Pydantic schema
- [ ] No destructive operations (`DROP COLUMN`, `DROP TABLE`) without explicit sign-off

If autogenerate missed something (common with PostGIS custom types), add it manually.

### Step 4 — Apply to Development

```bash
alembic upgrade head
```

Verify the schema:
```bash
# Connect and inspect the table
psql $DATABASE_URL -c "\d property"
```

### Step 5 — Run Tests

```bash
pytest tests/ -x
```

Confirm no tests break due to the schema change. If you added a non-nullable column without a default, seed fixtures will need updating.

### Step 6 — Apply to Staging / Production

```bash
# Staging
DATABASE_URL=<staging_url> alembic upgrade head

# Production (run as part of CI/CD deploy step)
DATABASE_URL=<prod_url> alembic upgrade head
```

Never run production migrations interactively without a backup confirmed.

## Rollback

```bash
# Roll back the last migration
alembic downgrade -1

# Roll back to a specific revision
alembic downgrade <revision_id>

# Show current state after rollback
alembic current
```

## Common Patterns

### Adding a PostGIS geometry column

```python
from geoalchemy2 import Geometry
boundary: Mapped[Optional[Any]] = mapped_column(
    Geometry(geometry_type="POLYGON", srid=4326), nullable=True
)
```

Autogenerate may not detect PostGIS type changes correctly — always review the generated file.

### Adding an index

```python
from sqlalchemy import Index
# In the model class:
__table_args__ = (
    Index("ix_property_zip_code", "zip_code"),
    Index("ix_property_status", "status"),
)
```

Or in the migration directly:
```python
op.create_index("ix_property_zip_code", "property", ["zip_code"])
```

### Renaming a column (two-phase for zero-downtime)

Phase 1 (add new column, dual-write in app):
```python
op.add_column("property", sa.Column("new_name", sa.String()))
```

Phase 2 (backfill, remove old column after deploy):
```python
op.execute("UPDATE property SET new_name = old_name WHERE new_name IS NULL")
op.drop_column("property", "old_name")
```

## Rules

- Never edit a migration file that has already been applied to any shared environment.
- Always include a `downgrade()` implementation — empty downgrade functions are not acceptable.
- Migration file names must be descriptive: `add_lot_size_to_property`, not `update_models`.
- Squash migrations only when resetting a development branch, never on main.
- The `alembic_migration_indexes.sql` file in `backend/` documents manually applied index changes — update it if you add indexes outside of Alembic.

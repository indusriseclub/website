"""Read-only PostgreSQL/Neon schema diagnostic script (never exposes credentials)."""

import json
import sys
from pathlib import Path

from sqlalchemy import inspect, text

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app import models  # noqa: E402
from app.database import create_db_engine  # noqa: E402

EXPECTED_TABLES = (
    models.AdminUser.__table__,
    models.Event.__table__,
    models.TeamMember.__table__,
    models.ContactSubmission.__table__,
    models.EventPhoto.__table__,
    models.MembershipApplication.__table__,
    models.ApplicationStatusHistory.__table__,
)


def inspect_postgres_schema(database_url: str | None = None) -> dict:
    """Safely inspect connected PostgreSQL database, schemas, alembic_version, and expected tables."""
    engine = create_db_engine(database_url)
    try:
        if engine.dialect.name != "postgresql":
            return {
                "dialect": engine.dialect.name,
                "status": "NON_POSTGRES_TARGET",
                "detail": "Set DATABASE_URL to your PostgreSQL connection string before running this check.",
            }

        with engine.connect() as conn:
            ctx = conn.execute(
                text(
                    "SELECT current_database() AS db, "
                    "current_schema() AS schema, "
                    "current_setting('search_path') AS search_path"
                )
            ).mappings().one()

            inspector = inspect(conn)
            all_schemas = [
                s for s in inspector.get_schema_names() if s not in {"information_schema", "pg_catalog"} and not s.startswith("pg_")
            ]

            schema_tables: dict[str, list[str]] = {}
            alembic_revisions: dict[str, list[str]] = {}
            for schema_name in all_schemas:
                tables = sorted(inspector.get_table_names(schema=schema_name))
                schema_tables[schema_name] = tables
                if "alembic_version" in tables:
                    revs = conn.execute(
                        text(f'SELECT version_num FROM "{schema_name}".alembic_version')
                    ).scalars().all()
                    alembic_revisions[schema_name] = list(revs)

            active_schema = ctx["schema"]
            active_tables = set(schema_tables.get(active_schema, []))
            expected_names = {t.name for t in EXPECTED_TABLES}

            table_report = {}
            mismatched_columns = {}
            for table in EXPECTED_TABLES:
                exists_in_active = table.name in active_tables
                row_count = None
                if exists_in_active:
                    row_count = int(
                        conn.execute(text(f'SELECT COUNT(*) FROM "{active_schema}"."{table.name}"')).scalar_one()
                    )
                    actual_cols = {c["name"] for c in inspector.get_columns(table.name, schema=active_schema)}
                    expected_cols = {c.name for c in table.columns}
                    missing_cols = sorted(expected_cols - actual_cols)
                    extra_cols = sorted(actual_cols - expected_cols)
                    if missing_cols or extra_cols:
                        mismatched_columns[table.name] = {
                            "missing": missing_cols,
                            "extra": extra_cols,
                        }
                table_report[table.name] = {
                    "exists_in_active_schema": exists_in_active,
                    "row_count": row_count,
                }

            missing_in_active = sorted(expected_names - active_tables)
            other_schemas_with_tables = {
                s: sorted(expected_names & set(tlist))
                for s, tlist in schema_tables.items()
                if s != active_schema and (expected_names & set(tlist))
            }

            if not missing_in_active and not mismatched_columns and alembic_revisions.get(active_schema) == ["0001_initial"]:
                verdict = "UP_TO_DATE"
            elif other_schemas_with_tables and missing_in_active:
                verdict = "TABLES_FOUND_IN_OTHER_SCHEMA"
            elif len(missing_in_active) == len(expected_names) and not alembic_revisions.get(active_schema):
                verdict = "UNAPPLIED_EMPTY"
            else:
                verdict = "PARTIAL_OR_AMBIGUOUS"

            return {
                "host": engine.url.host,
                "database": ctx["db"],
                "active_schema": active_schema,
                "search_path": ctx["search_path"],
                "alembic_revisions_by_schema": alembic_revisions,
                "missing_in_active_schema": missing_in_active,
                "other_schemas_with_expected_tables": other_schemas_with_tables,
                "mismatched_columns": mismatched_columns,
                "tables": table_report,
                "verdict": verdict,
            }
    finally:
        engine.dispose()


if __name__ == "__main__":
    print(json.dumps(inspect_postgres_schema(), indent=2))

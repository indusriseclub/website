"""Explicit, repeatable migration of all application tables to PostgreSQL."""

import argparse
from datetime import datetime, timezone
import sqlite3
import sys
from pathlib import Path
from typing import Any

from sqlalchemy import (
    MetaData,
    UniqueConstraint,
    create_engine,
    func,
    inspect,
    select,
    text,
    tuple_,
)
from sqlalchemy.dialects.postgresql import insert as postgresql_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.engine import Engine, make_url
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.pool import NullPool

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app import models  # noqa: E402
from app.config import get_settings  # noqa: E402
from app.database import create_db_engine  # noqa: E402

BATCH_SIZE = 500
MODEL_TABLES = tuple(
    model.__table__
    for model in (
        models.AdminUser,
        models.MembershipApplication,
        models.ApplicationStatusHistory,
        models.Event,
        models.TeamMember,
        models.ContactSubmission,
        models.EventPhoto,
    )
)


class MigrationError(RuntimeError):
    """Raised when a safe full-table migration cannot be completed."""


def create_readonly_sqlite_engine(source_path: Path) -> Engine:
    """Open a SQLite file using a read-only URI and a non-pooled connection."""
    resolved_path = source_path.resolve()
    if not resolved_path.is_file():
        raise MigrationError("The source SQLite database file does not exist.")

    sqlite_uri = f"{resolved_path.as_uri()}?mode=ro"
    return _create_db_engine_for_source(sqlite_uri)


def _create_db_engine_for_source(sqlite_uri: str) -> Engine:
    """Create SQLAlchemy access around SQLite's read-only URI connection."""
    return create_engine(
        "sqlite+pysqlite://",
        creator=lambda: sqlite3.connect(
            sqlite_uri,
            uri=True,
            check_same_thread=False,
        ),
        poolclass=NullPool,
    )


def _source_metadata(connection: Any) -> MetaData:
    metadata = MetaData()
    metadata.reflect(bind=connection)
    return metadata


def _unique_constraints(table: Any) -> set[tuple[str, ...]]:
    return {
        tuple(sorted(column.name for column in constraint.columns))
        for constraint in table.constraints
        if isinstance(constraint, UniqueConstraint)
    }


def _foreign_keys(table: Any) -> set[tuple[str, str, str, str]]:
    return {
        (
            foreign_key.parent.name,
            foreign_key.column.table.name,
            foreign_key.column.name,
            (foreign_key.ondelete or "").upper(),
        )
        for foreign_key in table.foreign_keys
    }


def _validate_source_schema(metadata: MetaData, dialect: Any) -> None:
    expected_names = {table.name for table in MODEL_TABLES}
    actual_names = set(metadata.tables)
    if expected_names != actual_names:
        raise MigrationError(
            "The source schema does not match the application models; migration stopped."
        )
    for model_table in MODEL_TABLES:
        source_table = metadata.tables[model_table.name]
        expected_columns = {column.name for column in model_table.columns}
        source_columns = {column.name for column in source_table.columns}
        if expected_columns != source_columns:
            raise MigrationError(
                "The source columns do not match the application models; migration stopped."
            )
        expected_primary_key = [column.name for column in model_table.primary_key.columns]
        source_primary_key = [
            column.name for column in source_table.primary_key.columns
        ]
        if expected_primary_key != source_primary_key:
            raise MigrationError(
                "The source primary keys do not match the application models; migration stopped."
            )
        if _unique_constraints(source_table) != _unique_constraints(model_table):
            raise MigrationError(
                "The source unique constraints do not match the application models; migration stopped."
            )
        if _foreign_keys(source_table) != _foreign_keys(model_table):
            raise MigrationError(
                "The source foreign keys do not match the application models; migration stopped."
            )
        for model_column in model_table.columns:
            source_column = source_table.c[model_column.name]
            if (
                model_column.type.compile(dialect=dialect)
                != source_column.type.compile(dialect=dialect)
                or model_column.nullable != source_column.nullable
            ):
                raise MigrationError(
                    "The source column types do not match the application models; migration stopped."
                )


def _validate_existing_target_schema(
    metadata: MetaData,
    dialect: Any,
    *,
    require_all_tables: bool = False,
) -> None:
    for model_table in MODEL_TABLES:
        target_table = metadata.tables.get(model_table.name)
        if target_table is None:
            if require_all_tables:
                raise MigrationError(
                    "The PostgreSQL schema is missing an application table; migration stopped."
                )
            continue
        expected_columns = {column.name for column in model_table.columns}
        target_columns = {column.name for column in target_table.columns}
        if expected_columns != target_columns:
            raise MigrationError(
                "An existing target table has incompatible columns; migration stopped."
            )
        expected_primary_key = [
            column.name for column in model_table.primary_key.columns
        ]
        target_primary_key = [
            column.name for column in target_table.primary_key.columns
        ]
        if target_primary_key != expected_primary_key:
            raise MigrationError(
                "An existing target table has an incompatible primary key; migration stopped."
            )
        if _unique_constraints(target_table) != _unique_constraints(model_table):
            raise MigrationError(
                "An existing target table has incompatible unique constraints; migration stopped."
            )
        if _foreign_keys(target_table) != _foreign_keys(model_table):
            raise MigrationError(
                "An existing target table has incompatible foreign keys; migration stopped."
            )
        for model_column in model_table.columns:
            target_column = target_table.c[model_column.name]
            if (
                model_column.type.compile(dialect=dialect)
                != target_column.type.compile(dialect=dialect)
                or model_column.nullable != target_column.nullable
            ):
                raise MigrationError(
                    "An existing target table has incompatible column types; migration stopped."
                )


def _count_rows(connection: Any, table: Any) -> int:
    return int(connection.execute(select(func.count()).select_from(table)).scalar_one())


def _source_table_counts(source_path: Path) -> dict[str, int]:
    source_engine = create_readonly_sqlite_engine(source_path)
    try:
        with source_engine.connect() as connection:
            metadata = _source_metadata(connection)
            _validate_source_schema(metadata, connection.dialect)
            if connection.exec_driver_sql("PRAGMA foreign_key_check").first() is not None:
                raise MigrationError(
                    "The source database has invalid foreign-key references; migration stopped."
                )
            return {
                table.name: _count_rows(connection, metadata.tables[table.name])
                for table in MODEL_TABLES
            }
    finally:
        source_engine.dispose()


def _normalise_for_comparison(value: Any) -> Any:
    if isinstance(value, datetime):
        timestamp = value
        if timestamp.tzinfo is None:
            timestamp = timestamp.replace(tzinfo=timezone.utc)
        return timestamp.astimezone(timezone.utc).isoformat(timespec="microseconds")
    return value


def _primary_key_tuples(rows: list[dict[str, Any]], column_names: list[str]) -> list[tuple[Any, ...]]:
    return [tuple(row[name] for name in column_names) for row in rows]


def _verify_rows(
    connection: Any,
    target_table: Any,
    rows: list[dict[str, Any]],
    primary_key_names: list[str],
    column_names: list[str],
) -> None:
    primary_key_columns = [target_table.c[name] for name in primary_key_names]
    primary_key_values = _primary_key_tuples(rows, primary_key_names)
    if len(primary_key_columns) == 1:
        condition = primary_key_columns[0].in_([key[0] for key in primary_key_values])
    else:
        condition = tuple_(*primary_key_columns).in_(primary_key_values)

    target_rows = connection.execute(
        select(target_table).where(condition)
    ).mappings()
    target_by_key = {
        tuple(row[name] for name in primary_key_names): row
        for row in target_rows
    }

    for source_row, key in zip(rows, primary_key_values):
        target_row = target_by_key.get(key)
        if target_row is None:
            raise MigrationError("A source record is missing from the PostgreSQL target.")
        if any(
            _normalise_for_comparison(source_row[name])
            != _normalise_for_comparison(target_row[name])
            for name in column_names
        ):
            raise MigrationError(
                "A target record with the same primary key has different data."
            )


def _insert_statement(connection: Any, table: Any, rows: list[dict[str, Any]]) -> Any:
    if connection.dialect.name == "postgresql":
        return postgresql_insert(table).values(rows).on_conflict_do_nothing()
    if connection.dialect.name == "sqlite":
        return sqlite_insert(table).values(rows).on_conflict_do_nothing()
    raise MigrationError("The migration target must use PostgreSQL.")


def _sync_postgresql_sequences(connection: Any, table: Any) -> None:
    if len(table.primary_key.columns) != 1:
        return

    primary_key = next(iter(table.primary_key.columns))
    if primary_key.name != "id":
        return

    table_name = f"{table.schema}.{table.name}" if table.schema else table.name
    sequence_name = connection.execute(
        text("SELECT pg_get_serial_sequence(:table_name, :column_name)"),
        {"table_name": table_name, "column_name": primary_key.name},
    ).scalar_one_or_none()
    if not sequence_name:
        return

    maximum_id = connection.execute(select(func.max(primary_key))).scalar_one_or_none()
    if maximum_id is not None:
        connection.execute(
            text("SELECT setval(CAST(:sequence_name AS regclass), :maximum_id, true)"),
            {"sequence_name": sequence_name, "maximum_id": maximum_id},
        )


def migrate_sqlite_to_target(source_path: Path, target_engine: Engine) -> dict[str, tuple[int, int]]:
    """Copy all modeled tables transactionally and verify primary keys and values."""
    if target_engine.dialect.name not in {"postgresql", "sqlite"}:
        raise MigrationError("The migration target must use PostgreSQL.")

    source_engine = create_readonly_sqlite_engine(source_path)
    summary: dict[str, tuple[int, int]] = {}
    try:
        with source_engine.connect() as source_connection:
            source_metadata = _source_metadata(source_connection)
            _validate_source_schema(source_metadata, source_connection.dialect)
            if (
                source_connection.exec_driver_sql("PRAGMA foreign_key_check").first()
                is not None
            ):
                raise MigrationError(
                    "The source database has invalid foreign-key references; migration stopped."
                )

            with target_engine.begin() as target_connection:
                target_metadata = MetaData()
                target_metadata.reflect(bind=target_connection)
                _validate_existing_target_schema(
                    target_metadata,
                    target_connection.dialect,
                    require_all_tables=True,
                )

                for model_table in MODEL_TABLES:
                    source_table = source_metadata.tables[model_table.name]
                    target_table = target_metadata.tables[model_table.name]
                    source_columns = [column.name for column in source_table.columns]
                    target_columns = {column.name for column in target_table.columns}
                    if set(source_columns) - target_columns:
                        raise MigrationError(
                            "The PostgreSQL schema is missing source columns; migration stopped."
                        )

                    primary_key_names = [
                        column.name for column in source_table.primary_key.columns
                    ]
                    if not primary_key_names:
                        raise MigrationError(
                            "A source table has no primary key; migration stopped."
                        )

                    source_count = _count_rows(source_connection, source_table)
                    result = source_connection.execute(select(source_table))
                    while rows := [
                        dict(row)
                        for row in result.mappings().fetchmany(BATCH_SIZE)
                    ]:
                        target_connection.execute(
                            _insert_statement(target_connection, target_table, rows)
                        )
                        _verify_rows(
                            target_connection,
                            target_table,
                            rows,
                            primary_key_names,
                            source_columns,
                        )

                    target_count = _count_rows(target_connection, target_table)
                    if target_count < source_count:
                        raise MigrationError(
                            "Post-migration record counts do not match the source."
                        )
                    summary[model_table.name] = (source_count, target_count)

                if target_connection.dialect.name == "postgresql":
                    for table in MODEL_TABLES:
                        _sync_postgresql_sequences(target_connection, table)
    finally:
        source_engine.dispose()

    return summary


def _print_summary(title: str, counts: dict[str, tuple[int, int]]) -> None:
    print(title)
    for table_name, (source_count, target_count) in counts.items():
        print(f"{table_name}: source={source_count}, target={target_count}")


def _run_dry_run(source_path: Path, target_engine: Engine) -> int:
    source_counts = _source_table_counts(source_path)
    inspector = inspect(target_engine)
    target_metadata = MetaData()
    target_metadata.reflect(bind=target_engine)
    _validate_existing_target_schema(target_metadata, target_engine.dialect)
    target_counts: dict[str, int] = {}
    with target_engine.connect() as connection:
        for table in MODEL_TABLES:
            if inspector.has_table(table.name):
                target_counts[table.name] = _count_rows(connection, table)
            else:
                target_counts[table.name] = 0
    counts = {
        table.name: (source_counts.get(table.name, 0), target_counts[table.name])
        for table in MODEL_TABLES
    }
    _print_summary("Dry run only; no data was written.", counts)
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Explicitly migrate all modeled SQLite records to PostgreSQL."
    )
    parser.add_argument("--source", type=Path, required=True, help="Source SQLite database file.")
    confirmation = parser.add_mutually_exclusive_group(required=True)
    confirmation.add_argument("--dry-run", action="store_true", help="Report counts without writing.")
    confirmation.add_argument(
        "--confirm",
        action="store_true",
        help="Confirm that the configured PostgreSQL target may be modified.",
    )
    args = parser.parse_args(argv)

    source_path = args.source.resolve()
    if not source_path.is_file():
        parser.error("The source SQLite database file does not exist.")

    target_engine: Engine | None = None
    try:
        target_url = get_settings().DATABASE_URL
        if make_url(target_url).get_backend_name() not in {
            "postgres",
            "postgresql",
        }:
            parser.error("DATABASE_URL must identify a PostgreSQL target; URL values are not shown.")
        target_engine = create_db_engine(target_url)

        if args.dry_run:
            return _run_dry_run(source_path, target_engine)

        counts = migrate_sqlite_to_target(source_path, target_engine)
        _print_summary("Migration completed and verified.", counts)
        return 0
    except (MigrationError, SQLAlchemyError, sqlite3.Error, OSError, RuntimeError) as exc:
        print(
            f"Migration failed ({type(exc).__name__}); no record contents or connection URLs were printed.",
            file=sys.stderr,
        )
        return 1
    finally:
        if target_engine is not None:
            target_engine.dispose()


if __name__ == "__main__":
    raise SystemExit(main())

from contextlib import contextmanager
from decimal import Decimal
from datetime import date, datetime
from typing import Any, Iterator

import pyodbc

from app.core.config import get_settings
from app.core.errors import translate_db_error

# Enable ODBC driver-level connection pooling for high concurrency
pyodbc.pooling = True


def _serialize_value(value: Any) -> Any:
    if isinstance(value, Decimal):
        return int(value) if value == value.to_integral_value() else float(value)
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, str):
        return value.strip() if len(value) in (10, 16) and value.isdigit() else value
    return value


def rows_to_dicts(cursor: pyodbc.Cursor, rows: list[pyodbc.Row]) -> list[dict[str, Any]]:
    columns = [col[0] for col in cursor.description] if cursor.description else []
    return [
        {col: _serialize_value(val) for col, val in zip(columns, row)}
        for row in rows
    ]


@contextmanager
def get_db_connection(autocommit: bool = False) -> Iterator[pyodbc.Connection]:
    settings = get_settings()
    conn: pyodbc.Connection | None = None
    try:
        conn = pyodbc.connect(
            settings.odbc_connection_string,
            autocommit=autocommit,
            timeout=settings.DB_TIMEOUT_SECONDS,
        )
        yield conn
    except pyodbc.Error as exc:
        if conn and not autocommit:
            try:
                conn.rollback()
            except pyodbc.Error:
                pass
        raise translate_db_error(exc) from exc
    finally:
        if conn is not None:
            try:
                conn.close()
            except pyodbc.Error:
                pass


def fetch_all(sql: str, params: tuple[Any, ...] = ()) -> list[dict[str, Any]]:
    with get_db_connection(autocommit=True) as conn:
        cursor = conn.cursor()
        try:
            cursor.execute(sql, params)
            return rows_to_dicts(cursor, cursor.fetchall())
        finally:
            cursor.close()


def fetch_one(sql: str, params: tuple[Any, ...] = ()) -> dict[str, Any] | None:
    with get_db_connection(autocommit=True) as conn:
        cursor = conn.cursor()
        try:
            cursor.execute(sql, params)
            row = cursor.fetchone()
            if row is None:
                return None
            return rows_to_dicts(cursor, [row])[0]
        finally:
            cursor.close()


def exec_proc(proc_sql: str, params: tuple[Any, ...] = ()) -> list[dict[str, Any]]:
    """
    Calls a SQL Server Stored Procedure that manages its own transaction (BEGIN/COMMIT/ROLLBACK).
    Uses autocommit=True so SQL Server owns the transaction lifecycle cleanly and THROW rolls back properly.
    """
    with get_db_connection(autocommit=True) as conn:
        cursor = conn.cursor()
        try:
            cursor.execute(proc_sql, params)
            # Advance to the final result set if NOCOUNT isn't suppressing intermediate messages
            while cursor.description is None:
                if not cursor.nextset():
                    return []
            return rows_to_dicts(cursor, cursor.fetchall())
        finally:
            cursor.close()


def check_db_health() -> dict[str, Any]:
    row = fetch_one(
        """
        SELECT
            DB_NAME() AS database_name,
            @@VERSION AS sql_version,
            (SELECT COUNT(*) FROM sys.tables WHERE is_ms_shipped = 0 AND name <> 'sysdiagrams') AS table_count,
            (SELECT COUNT(*) FROM Customers) AS customer_count,
            (SELECT COUNT(*) FROM InstallmentContracts) AS contract_count,
            (SELECT COUNT(*) FROM SayadiChecks) AS check_count
        """
    )
    return row or {}
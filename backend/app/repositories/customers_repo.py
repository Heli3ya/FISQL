from typing import Any
from app.db.connection import fetch_all, fetch_one, get_db_connection

_DIGIT_MAP = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "01234567890123456789")
_CHAR_MAP = str.maketrans({"ي": "ی", "ى": "ی", "ك": "ک", "ة": "ه", "\u200c": " "})

def _normalize_search(raw: str) -> str:
    return " ".join(raw.translate(_DIGIT_MAP).translate(_CHAR_MAP).strip().split())

def _sql_norm(col: str) -> str:
    return f"REPLACE(REPLACE(REPLACE({col}, N'ي', N'ی'), N'ك', N'ک'), NCHAR(8204), N' ')"

def list_customers(search: str | None = None, city: str | None = None, active_only: bool | None = None) -> list[dict[str, Any]]:
    conditions: list[str] = []
    params: list[Any] = []
    if search and search.strip():
        normalized = _normalize_search(search)
        like = f"%{normalized}%"
        full_name_expr = _sql_norm("c.FullName")
        city_expr = _sql_norm("c.City")
        guarantor_expr = _sql_norm("COALESCE(g.FullName, N'')")
        conditions.append(
            f"({full_name_expr} LIKE ? OR c.NationalCode LIKE ? OR c.Mobile LIKE ? "
            f"OR {city_expr} LIKE ? OR {guarantor_expr} LIKE ?)"
        )
        params.extend([like, like, like, like, like])
    if city and city.strip():
        conditions.append("c.City = ?")
        params.append(city.strip())
    if active_only is not None:
        conditions.append("c.IsActive = ?")
        params.append(1 if active_only else 0)
    where_sql = ("WHERE " + " AND ".join(conditions)) if conditions else ""
    sql = f"""
        SELECT c.CustomerID, c.FullName, c.NationalCode, c.Mobile, c.City,
               c.CreditLimit, c.IsActive, c.GuarantorID,
               COALESCE(g.FullName, N'') AS GuarantorName,
               COALESCE(g.Mobile, '') AS GuarantorMobile,
               c.CreatedAt, ISNULL(w.Balance, 0) AS WalletBalance, w.WalletID,
               ISNULL(cs.OpenDebt, 0) AS OpenDebt,
               ISNULL(cs.RemainingCredit, c.CreditLimit) AS RemainingCredit,
               dbo.fn_CalculateCreditScore(c.CustomerID) AS CreditScore
        FROM dbo.Customers c
        LEFT JOIN dbo.Customers g ON c.GuarantorID = g.CustomerID
        LEFT JOIN dbo.Wallets w ON c.CustomerID = w.CustomerID
        LEFT JOIN dbo.vw_CustomerCreditSummary cs ON c.CustomerID = cs.CustomerID
        {where_sql}
        ORDER BY c.CustomerID DESC
    """
    return fetch_all(sql, tuple(params))

def get_customer_by_id(customer_id: int) -> dict[str, Any] | None:
    sql = """
        SELECT c.CustomerID, c.FullName, c.NationalCode, c.Mobile, c.City,
               c.CreditLimit, c.IsActive, c.GuarantorID,
               COALESCE(g.FullName, N'') AS GuarantorName,
               COALESCE(g.Mobile, '') AS GuarantorMobile,
               c.CreatedAt, ISNULL(w.Balance, 0) AS WalletBalance, w.WalletID,
               ISNULL(cs.OpenDebt, 0) AS OpenDebt,
               ISNULL(cs.RemainingCredit, c.CreditLimit) AS RemainingCredit,
               dbo.fn_CalculateCreditScore(c.CustomerID) AS CreditScore
        FROM dbo.Customers c
        LEFT JOIN dbo.Customers g ON c.GuarantorID = g.CustomerID
        LEFT JOIN dbo.Wallets w ON c.CustomerID = w.CustomerID
        LEFT JOIN dbo.vw_CustomerCreditSummary cs ON c.CustomerID = cs.CustomerID
        WHERE c.CustomerID = ?
    """
    return fetch_one(sql, (customer_id,))

def get_customer_statement(customer_id: int) -> list[dict[str, Any]]:
    return fetch_all(
        """SELECT ContractID, ContractDate, ContractStatus, FinalTotalAmount,
                  TotalInstallments, PaidInstallmentsCount, TotalPaidAmount,
                  RemainingDebt, TotalLatePenalty
           FROM dbo.fn_GetCustomerStatement(?) ORDER BY ContractDate DESC""",
        (customer_id,),
    )

def create_customer(data: dict[str, Any]) -> dict[str, Any]:
    with get_db_connection(autocommit=False) as conn:
        cursor = conn.cursor()
        try:
            cursor.execute(
                """INSERT INTO dbo.Customers (FullName, NationalCode, Mobile, City, CreditLimit, IsActive, GuarantorID)
                   OUTPUT INSERTED.CustomerID VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (data["full_name"].strip(), data["national_code"].strip(), data["mobile"].strip(),
                 data["city"].strip(), data["credit_limit"], 1 if data["is_active"] else 0, data.get("guarantor_id")),
            )
            new_id = int(cursor.fetchone()[0])
            cursor.execute("INSERT INTO dbo.Wallets (CustomerID, Balance) VALUES (?, 0)", (new_id,))
            conn.commit()
        finally:
            cursor.close()
    return get_customer_by_id(new_id) or {"CustomerID": new_id}

def update_customer(customer_id: int, data: dict[str, Any]) -> dict[str, Any] | None:
    existing = get_customer_by_id(customer_id)
    if existing is None:
        return None
    fields: list[str] = []
    params: list[Any] = []
    for key, col in (("full_name", "FullName"), ("mobile", "Mobile"), ("city", "City"), ("credit_limit", "CreditLimit")):
        if data.get(key) is not None:
            fields.append(f"{col} = ?")
            params.append(data[key].strip() if isinstance(data[key], str) else data[key])
    if data.get("is_active") is not None:
        fields.append("IsActive = ?")
        params.append(1 if data["is_active"] else 0)
    if data.get("clear_guarantor"):
        fields.append("GuarantorID = NULL")
    elif data.get("guarantor_id") is not None:
        fields.append("GuarantorID = ?")
        params.append(data["guarantor_id"])
    if not fields:
        return existing
    params.append(customer_id)
    with get_db_connection(autocommit=False) as conn:
        cursor = conn.cursor()
        try:
            cursor.execute(f"UPDATE dbo.Customers SET {', '.join(fields)} WHERE CustomerID = ?", tuple(params))
            conn.commit()
        finally:
            cursor.close()
    return get_customer_by_id(customer_id)

def list_cities() -> list[str]:
    return [r["City"] for r in fetch_all("SELECT DISTINCT City FROM dbo.Customers ORDER BY City")]
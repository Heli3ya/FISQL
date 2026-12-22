from typing import Any
from app.db.connection import fetch_all, fetch_one, get_db_connection

def list_products(active_only: bool = False) -> list[dict[str, Any]]:
    where = "WHERE IsActive = 1" if active_only else ""
    return fetch_all(f"SELECT ProductID, ProductName, CashPrice, StockQty, IsActive FROM dbo.Products {where} ORDER BY ProductID DESC")

def get_product_by_id(product_id: int) -> dict[str, Any] | None:
    return fetch_one("SELECT ProductID, ProductName, CashPrice, StockQty, IsActive FROM dbo.Products WHERE ProductID = ?", (product_id,))

def create_product(data: dict[str, Any]) -> dict[str, Any]:
    with get_db_connection(autocommit=False) as conn:
        cursor = conn.cursor()
        try:
            cursor.execute(
                "INSERT INTO dbo.Products (ProductName, CashPrice, StockQty, IsActive) OUTPUT INSERTED.ProductID VALUES (?, ?, ?, ?)",
                (data["product_name"].strip(), data["cash_price"], data["stock_qty"], 1 if data["is_active"] else 0),
            )
            new_id = int(cursor.fetchone()[0])
            conn.commit()
        finally:
            cursor.close()
    return get_product_by_id(new_id) or {"ProductID": new_id}

def update_product(product_id: int, data: dict[str, Any]) -> dict[str, Any] | None:
    existing = get_product_by_id(product_id)
    if existing is None:
        return None
    fields: list[str] = []
    params: list[Any] = []
    for key, col in (("product_name", "ProductName"), ("cash_price", "CashPrice"), ("stock_qty", "StockQty")):
        if data.get(key) is not None:
            fields.append(f"{col} = ?")
            params.append(data[key].strip() if isinstance(data[key], str) else data[key])
    if data.get("is_active") is not None:
        fields.append("IsActive = ?")
        params.append(1 if data["is_active"] else 0)
    if not fields:
        return existing
    params.append(product_id)
    with get_db_connection(autocommit=False) as conn:
        cursor = conn.cursor()
        try:
            cursor.execute(f"UPDATE dbo.Products SET {', '.join(fields)} WHERE ProductID = ?", tuple(params))
            conn.commit()
        finally:
            cursor.close()
    return get_product_by_id(product_id)
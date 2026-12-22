from typing import Any
from fastapi import status
from app.core.errors import AppError
from app.db.connection import fetch_all, get_db_connection

def list_wallets() -> list[dict[str, Any]]:
    return fetch_all("""
        SELECT w.WalletID, w.CustomerID, c.FullName AS CustomerName, c.NationalCode,
               c.City, c.IsActive, w.Balance, w.UpdatedAt,
               (SELECT COUNT(*) FROM dbo.WalletTransactions wt WHERE wt.WalletID = w.WalletID) AS TransactionCount
        FROM dbo.Wallets w
        INNER JOIN dbo.Customers c ON w.CustomerID = c.CustomerID
        ORDER BY w.Balance DESC, w.WalletID ASC
    """)

def get_wallet_transactions(customer_id: int | None = None, limit: int = 100) -> list[dict[str, Any]]:
    safe_limit = max(1, min(int(limit), 500))
    where = "WHERE w.CustomerID = ?" if customer_id is not None else ""
    params = (customer_id,) if customer_id is not None else ()
    return fetch_all(f"""
        SELECT TOP ({safe_limit}) wt.TransactionID, wt.WalletID, w.CustomerID, c.FullName AS CustomerName,
               wt.TransactionType, wt.Amount, wt.BalanceAfter, wt.Description, wt.CreatedAt
        FROM dbo.WalletTransactions wt
        INNER JOIN dbo.Wallets w ON wt.WalletID = w.WalletID
        INNER JOIN dbo.Customers c ON w.CustomerID = c.CustomerID
        {where}
        ORDER BY wt.TransactionID DESC
    """, params)

def operate_wallet(customer_id: int, operation: str, amount: int, description: str | None = None) -> dict[str, Any]:
    with get_db_connection(autocommit=False) as conn:
        cursor = conn.cursor()
        try:
            cursor.execute("SELECT WalletID, Balance FROM dbo.Wallets WITH (UPDLOCK, ROWLOCK) WHERE CustomerID = ?", (customer_id,))
            row = cursor.fetchone()
            if row is None:
                raise AppError(status.HTTP_404_NOT_FOUND, "WALLET_NOT_FOUND", "کیف‌پول این مشتری یافت نشد.", "Customer wallet not found.")
            wallet_id, current_balance = int(row[0]), int(row[1])
            if operation == "Withdraw":
                if current_balance < amount:
                    raise AppError(status.HTTP_400_BAD_REQUEST, "INSUFFICIENT_WALLET_BALANCE", "موجودی کیف‌پول برای برداشت کافی نیست. تراکنش لغو شد.", "Insufficient wallet balance for withdrawal.")
                new_balance = current_balance - amount
                default_desc = "برداشت وجه از کیف‌پول"
            else:
                new_balance = current_balance + amount
                default_desc = "شارژ کیف‌پول" if operation == "Deposit" else "بازگشت وجه به کیف‌پول"
            final_desc = (description or "").strip() or default_desc
            cursor.execute("UPDATE dbo.Wallets SET Balance = ?, UpdatedAt = GETDATE() WHERE WalletID = ?", (new_balance, wallet_id))
            cursor.execute(
                """INSERT INTO dbo.WalletTransactions (WalletID, TransactionType, Amount, BalanceAfter, Description)
                   OUTPUT INSERTED.TransactionID VALUES (?, ?, ?, ?, ?)""",
                (wallet_id, operation, amount, new_balance, final_desc),
            )
            tx_id = int(cursor.fetchone()[0])
            conn.commit()
            return {"TransactionID": tx_id, "WalletID": wallet_id, "CustomerID": customer_id,
                    "Operation": operation, "Amount": amount, "BalanceAfter": new_balance, "Description": final_desc}
        finally:
            cursor.close()

def attempt_delete_wallet_transaction(transaction_id: int) -> None:
    with get_db_connection(autocommit=True) as conn:
        cursor = conn.cursor()
        try:
            cursor.execute("DELETE FROM dbo.WalletTransactions WHERE TransactionID = ?", (transaction_id,))
        finally:
            cursor.close()
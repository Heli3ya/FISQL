from datetime import date
from typing import Any
from app.db.connection import exec_proc, fetch_all, fetch_one, get_db_connection

def list_checks(status_filter: str | None = None) -> list[dict[str, Any]]:
    where = "WHERE s.Status = ?" if status_filter else ""
    params = (status_filter,) if status_filter else ()
    return fetch_all(f"""
        SELECT s.CheckID, s.ContractID, s.InstallmentID, s.SayadiCode, s.BankName, s.Amount,
               s.DueDate, s.Status, c.CustomerID, cust.FullName AS CustomerName,
               cust.Mobile AS CustomerMobile, i.InstallmentNumber
        FROM dbo.SayadiChecks s
        INNER JOIN dbo.InstallmentContracts c ON s.ContractID = c.ContractID
        INNER JOIN dbo.Customers cust ON c.CustomerID = cust.CustomerID
        LEFT JOIN dbo.Installments i ON s.InstallmentID = i.InstallmentID
        {where}
        ORDER BY s.DueDate ASC, s.CheckID DESC
    """, params)

def create_check(contract_id: int, installment_id: int | None, sayadi_code: str,
                 bank_name: str, amount: int, due_date: date) -> dict[str, Any]:
    with get_db_connection(autocommit=False) as conn:
        cursor = conn.cursor()
        try:
            cursor.execute(
                """INSERT INTO dbo.SayadiChecks (ContractID, InstallmentID, SayadiCode, BankName, Amount, DueDate, Status)
                   OUTPUT INSERTED.CheckID VALUES (?, ?, ?, ?, ?, ?, 'InProgress')""",
                (contract_id, installment_id, sayadi_code, bank_name.strip(), amount, due_date),
            )
            new_id = int(cursor.fetchone()[0])
            conn.commit()
        finally:
            cursor.close()
    return fetch_one(
        "SELECT CheckID, ContractID, InstallmentID, SayadiCode, BankName, Amount, DueDate, Status FROM dbo.SayadiChecks WHERE CheckID = ?",
        (new_id,),
    ) or {"CheckID": new_id}

def process_check_sp(check_id: int, new_status: str) -> dict[str, Any]:
    rows = exec_proc("EXEC dbo.sp_ProcessSayadiCheck @CheckID=?, @NewStatus=?", (check_id, new_status))
    return rows[0] if rows else {}

def attempt_delete_check(check_id: int) -> None:
    with get_db_connection(autocommit=True) as conn:
        cursor = conn.cursor()
        try:
            cursor.execute("DELETE FROM dbo.SayadiChecks WHERE CheckID = ?", (check_id,))
        finally:
            cursor.close()
from decimal import Decimal
from typing import Any
from app.db.connection import exec_proc, fetch_all, fetch_one, get_db_connection

def list_contracts(status_filter: str | None = None, customer_id: int | None = None) -> list[dict[str, Any]]:
    conditions: list[str] = []
    params: list[Any] = []
    if status_filter:
        conditions.append("c.Status = ?")
        params.append(status_filter)
    if customer_id is not None:
        conditions.append("c.CustomerID = ?")
        params.append(customer_id)
    where_sql = ("WHERE " + " AND ".join(conditions)) if conditions else ""
    sql = f"""
        SELECT c.ContractID, c.CustomerID, cust.FullName AS CustomerName, cust.NationalCode, cust.City,
               c.TotalCashAmount, c.DownPayment, c.MonthlyInterestRate, c.InstallmentCount,
               c.FinalTotalAmount, c.ContractDate, c.Status,
               ISNULL((SELECT STRING_AGG(CONCAT(p.ProductName, N' (×', ci.Quantity, N')'), N'، ')
                       FROM dbo.ContractItems ci INNER JOIN dbo.Products p ON ci.ProductID = p.ProductID
                       WHERE ci.ContractID = c.ContractID), N'') AS ProductSummary,
               (SELECT COUNT(*) FROM dbo.Installments i WHERE i.ContractID = c.ContractID AND i.Status = 'Paid') AS PaidCount,
               (SELECT ISNULL(SUM(i.TotalAmount - i.PaidAmount), 0) FROM dbo.Installments i WHERE i.ContractID = c.ContractID AND i.Status <> 'Paid') AS RemainingDebt
        FROM dbo.InstallmentContracts c
        INNER JOIN dbo.Customers cust ON c.CustomerID = cust.CustomerID
        {where_sql}
        ORDER BY c.ContractID DESC
    """
    return fetch_all(sql, tuple(params))

def get_contract_detail(contract_id: int) -> dict[str, Any] | None:
    contract = fetch_one(
        """SELECT c.ContractID, c.CustomerID, cust.FullName AS CustomerName, cust.NationalCode, cust.Mobile,
                  c.TotalCashAmount, c.DownPayment, c.MonthlyInterestRate, c.InstallmentCount,
                  c.FinalTotalAmount, c.ContractDate, c.Status
           FROM dbo.InstallmentContracts c INNER JOIN dbo.Customers cust ON c.CustomerID = cust.CustomerID
           WHERE c.ContractID = ?""",
        (contract_id,),
    )
    if contract is None:
        return None
    contract["items"] = fetch_all(
        """SELECT ci.ContractItemID, ci.ProductID, p.ProductName, ci.Quantity, ci.UnitPrice
           FROM dbo.ContractItems ci INNER JOIN dbo.Products p ON ci.ProductID = p.ProductID
           WHERE ci.ContractID = ?""",
        (contract_id,),
    )
    contract["installments"] = fetch_all(
        """SELECT i.InstallmentID, i.ContractID, i.InstallmentNumber, i.PrincipalAmount, i.InterestAmount,
                  i.TotalAmount, i.DueDate, i.PaidDate, i.PaidAmount, i.LatePenalty, i.Status,
                  dbo.fn_CalculateLatePenalty(i.DueDate, NULL, i.TotalAmount) AS CurrentCalculatedPenalty
           FROM dbo.Installments i WHERE i.ContractID = ? ORDER BY i.InstallmentNumber ASC""",
        (contract_id,),
    )
    contract["checks"] = fetch_all(
        """SELECT CheckID, ContractID, InstallmentID, SayadiCode, BankName, Amount, DueDate, Status
           FROM dbo.SayadiChecks WHERE ContractID = ? ORDER BY DueDate ASC""",
        (contract_id,),
    )
    return contract

def list_open_installments() -> list[dict[str, Any]]:
    return fetch_all("""
        SELECT i.InstallmentID, i.ContractID, i.InstallmentNumber, c.CustomerID,
               cust.FullName AS CustomerName, cust.Mobile AS CustomerMobile,
               i.PrincipalAmount, i.InterestAmount, i.TotalAmount, i.DueDate,
               i.PaidAmount, i.LatePenalty, i.Status,
               (i.TotalAmount - i.PaidAmount) AS RemainingAmount,
               dbo.fn_CalculateLatePenalty(i.DueDate, NULL, i.TotalAmount) AS CurrentCalculatedPenalty
        FROM dbo.Installments i
        INNER JOIN dbo.InstallmentContracts c ON i.ContractID = c.ContractID
        INNER JOIN dbo.Customers cust ON c.CustomerID = cust.CustomerID
        WHERE i.Status <> 'Paid'
        ORDER BY i.DueDate ASC, i.InstallmentID ASC
    """)

def create_contract_sp(customer_id: int, product_id: int, quantity: int, down_payment: int,
                       monthly_interest_rate: Decimal, installment_count: int,
                       pay_down_payment_from_wallet: bool) -> dict[str, Any]:
    rows = exec_proc(
        """EXEC dbo.sp_CreateInstallmentContract @CustomerID=?, @ProductID=?, @Quantity=?,
           @DownPayment=?, @MonthlyInterestRate=?, @InstallmentCount=?, @PayDownPaymentFromWallet=?""",
        (customer_id, product_id, quantity, down_payment, float(monthly_interest_rate),
         installment_count, 1 if pay_down_payment_from_wallet else 0),
    )
    return rows[0] if rows else {}

def pay_installment_sp(installment_id: int, paid_amount: int, payment_method: str) -> dict[str, Any]:
    rows = exec_proc(
        "EXEC dbo.sp_PayInstallment @InstallmentID=?, @PaidAmount=?, @PaymentMethod=?",
        (installment_id, paid_amount, payment_method),
    )
    return rows[0] if rows else {}

def early_settlement_sp(contract_id: int, interest_discount_percent: Decimal, payment_method: str) -> dict[str, Any]:
    rows = exec_proc(
        "EXEC dbo.sp_EarlySettlement @ContractID=?, @InterestDiscountPercent=?, @PaymentMethod=?",
        (contract_id, float(interest_discount_percent), payment_method),
    )
    return rows[0] if rows else {}

def attempt_delete_contract(contract_id: int) -> None:
    with get_db_connection(autocommit=True) as conn:
        cursor = conn.cursor()
        try:
            cursor.execute("DELETE FROM dbo.InstallmentContracts WHERE ContractID = ?", (contract_id,))
        finally:
            cursor.close()
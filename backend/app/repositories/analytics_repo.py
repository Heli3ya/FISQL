from typing import Any
from app.db.connection import fetch_all, fetch_one

def get_dashboard_overview() -> dict[str, Any]:
    kpis = fetch_one("""
        SELECT
            (SELECT COUNT(*) FROM dbo.Customers) AS TotalCustomers,
            (SELECT COUNT(*) FROM dbo.Customers WHERE IsActive = 1) AS ActiveCustomers,
            (SELECT COUNT(*) FROM dbo.InstallmentContracts WHERE Status = 'Active') AS ActiveContracts,
            (SELECT COUNT(*) FROM dbo.InstallmentContracts WHERE Status = 'Settled') AS SettledContracts,
            (SELECT ISNULL(SUM(TotalAmount - PaidAmount), 0) FROM dbo.Installments WHERE Status <> 'Paid') AS TotalOpenDebt,
            (SELECT ISNULL(SUM(Balance), 0) FROM dbo.Wallets) AS TotalWalletBalance,
            (SELECT COUNT(*) FROM dbo.SayadiChecks WHERE Status = 'InProgress') AS InProgressChecks,
            (SELECT COUNT(*) FROM dbo.SayadiChecks WHERE Status = 'Bounced') AS BouncedChecks,
            (SELECT COUNT(*) FROM dbo.vw_OverdueInstallments) AS OverdueInstallmentsCount,
            (SELECT ISNULL(SUM(RemainingAmount), 0) FROM dbo.vw_OverdueInstallments) AS OverdueAmount,
            (SELECT COUNT(*) FROM dbo.vw_UpcomingChecks) AS UpcomingChecks30Days,
            (SELECT COUNT(*) FROM dbo.FinancialAuditLogs) AS AuditLogsCount
    """) or {}
    return {
        "kpis": kpis,
        "overdue_installments": get_overdue_installments(),
        "upcoming_checks": get_upcoming_checks(),
        "city_risk_ranking": get_city_risk_ranking(),
        "golden_customers": get_golden_customers(),
        "high_risk_customers": get_high_risk_customers(),
        "cash_flow_forecast": get_monthly_cash_flow(),
    }

def get_overdue_installments() -> list[dict[str, Any]]:
    return fetch_all("""
        SELECT InstallmentID, ContractID, CustomerID, CustomerName, CustomerMobile,
               GuarantorName, GuarantorMobile, InstallmentNumber, DueDate,
               DelayDays, RemainingAmount, CurrentPenalty
        FROM dbo.vw_OverdueInstallments
        ORDER BY DelayDays DESC, RemainingAmount DESC
    """)

def get_upcoming_checks() -> list[dict[str, Any]]:
    return fetch_all("""
        SELECT CheckID, SayadiCode, BankName, Amount, DueDate, ContractID,
               CustomerName, CustomerMobile, UrgencyLevel
        FROM dbo.vw_UpcomingChecks ORDER BY DueDate ASC
    """)

def get_city_risk_ranking() -> list[dict[str, Any]]:
    return fetch_all("""
        SELECT City, CustomerID, FullName, OpenDebt, RemainingCredit, CreditLimit, IsActive, CreditScore,
               DENSE_RANK() OVER (PARTITION BY City ORDER BY CreditScore DESC, OpenDebt ASC) AS CityCreditRank
        FROM dbo.vw_CustomerCreditSummary
        ORDER BY City ASC, CityCreditRank ASC
    """)

def get_golden_customers() -> list[dict[str, Any]]:
    return fetch_all("""
        SELECT cust.CustomerID, cust.FullName, cust.City, cust.Mobile,
               dbo.fn_CalculateCreditScore(cust.CustomerID) AS CreditScore,
               (SELECT COUNT(*) FROM dbo.InstallmentContracts c WHERE c.CustomerID = cust.CustomerID) AS ContractCount
        FROM dbo.Customers cust
        WHERE (SELECT COUNT(*) FROM dbo.InstallmentContracts c WHERE c.CustomerID = cust.CustomerID) >= 2
          AND NOT EXISTS (
              SELECT 1 FROM dbo.Installments i INNER JOIN dbo.InstallmentContracts c ON i.ContractID = c.ContractID
              WHERE c.CustomerID = cust.CustomerID
                AND (i.Status = 'Overdue' OR (i.Status <> 'Paid' AND i.DueDate < CAST(GETDATE() AS DATE)))
          )
          AND NOT EXISTS (
              SELECT 1 FROM dbo.SayadiChecks s INNER JOIN dbo.InstallmentContracts c ON s.ContractID = c.ContractID
              WHERE c.CustomerID = cust.CustomerID AND s.Status = 'Bounced'
          )
        ORDER BY CreditScore DESC, ContractCount DESC
    """)

def get_high_risk_customers() -> list[dict[str, Any]]:
    return fetch_all("""
        SELECT v.CustomerID, v.FullName, v.City, v.OpenDebt, v.CreditScore, v.IsActive
        FROM dbo.vw_CustomerCreditSummary v
        WHERE v.OpenDebt > ALL (
            SELECT AVG(v2.OpenDebt) FROM dbo.vw_CustomerCreditSummary v2
            WHERE v2.City <> v.City GROUP BY v2.City
        )
        ORDER BY v.OpenDebt DESC
    """)

def get_monthly_cash_flow() -> list[dict[str, Any]]:
    return fetch_all("""
        SELECT CashYear, CashMonth,
               SUM(CASE WHEN SourceType = 'Installment' THEN ExpectedAmount ELSE 0 END) AS InstallmentInflow,
               SUM(CASE WHEN SourceType = 'Check' THEN ExpectedAmount ELSE 0 END) AS CheckInflow,
               SUM(ExpectedAmount) AS TotalExpectedCashInflow
        FROM (
            SELECT YEAR(DueDate) AS CashYear, MONTH(DueDate) AS CashMonth,
                   (TotalAmount - PaidAmount) AS ExpectedAmount, 'Installment' AS SourceType
            FROM dbo.Installments
            WHERE Status IN ('Pending', 'PartiallyPaid') AND DueDate >= CAST(GETDATE() AS DATE)
            UNION ALL
            SELECT YEAR(DueDate) AS CashYear, MONTH(DueDate) AS CashMonth,
                   Amount AS ExpectedAmount, 'Check' AS SourceType
            FROM dbo.SayadiChecks
            WHERE Status = 'InProgress' AND DueDate >= CAST(GETDATE() AS DATE)
        ) AS CashFlow
        GROUP BY CashYear, CashMonth
        ORDER BY CashYear, CashMonth
    """)

def get_audit_logs(limit: int = 100) -> list[dict[str, Any]]:
    safe_limit = max(1, min(int(limit), 500))
    return fetch_all(f"""
        SELECT TOP ({safe_limit}) LogID, TableName, RecordID, OperationType, OldValue, NewValue, Description, LoggedAt
        FROM dbo.FinancialAuditLogs ORDER BY LogID DESC
    """)

def get_archived_contracts() -> list[dict[str, Any]]:
    return fetch_all("""
        SELECT a.ContractID, a.CustomerID, COALESCE(c.FullName, N'-') AS CustomerName,
               a.TotalCashAmount, a.DownPayment, a.MonthlyInterestRate,
               a.InstallmentCount, a.FinalTotalAmount, a.ContractDate, a.Status
        FROM dbo.InstallmentContractsArchive a
        LEFT JOIN dbo.Customers c ON a.CustomerID = c.CustomerID
        ORDER BY a.ContractDate DESC
    """)
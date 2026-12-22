from datetime import date, timedelta
from decimal import Decimal
from fastapi import APIRouter, Depends
from app.core.errors import AppError
from app.core.security import require_staff
from app.db.connection import fetch_one
from app.repositories import checks_repo, contracts_repo, customers_repo
from app.schemas.defense import DuplicateCheckProbeRequest, SqlInjectionProbeRequest

router = APIRouter(prefix="/defense", tags=["Defense Edge-Case Lab"])

@router.post("/test-sql-injection")
def test_sql_injection(payload: SqlInjectionProbeRequest, _user: dict = Depends(require_staff)) -> dict:
    rows = customers_repo.list_customers(search=payload.payload)
    total_row = fetch_one("SELECT COUNT(*) AS Total FROM dbo.Customers") or {"Total": 0}
    return {
        "scenario": "SQL_INJECTION_PROBE",
        "passed": len(rows) == 0 or payload.payload.strip().isdigit() or all(payload.payload.strip().lower() in (str(r.get("FullName", "")) + str(r.get("NationalCode", "")) + str(r.get("Mobile", ""))).lower() for r in rows),
        "payload_tested": payload.payload,
        "returned_rows": len(rows),
        "total_customers_in_db": total_row["Total"],
        "message_fa": f"کوئری پارامتریک با موفقیت اجرا شد. عبارت مخرب به‌صورت متن ساده جستجو شد و {len(rows)} رکورد از {total_row['Total']} مشتری برگرداند.",
        "message_en": f"Parameterized query executed safely. The payload was treated strictly as literal data, returning {len(rows)} of {total_row['Total']} customers.",
    }

@router.post("/test-prevent-delete")
def test_prevent_delete(_user: dict = Depends(require_staff)) -> dict:
    sample = fetch_one("SELECT TOP 1 ContractID FROM dbo.InstallmentContracts ORDER BY ContractID ASC")
    if not sample:
        return {"passed": False, "message_fa": "قراردادی برای تست یافت نشد.", "message_en": "No contract found to test."}
    cid = int(sample["ContractID"])
    before = (fetch_one("SELECT COUNT(*) AS C FROM dbo.InstallmentContracts") or {"C": 0})["C"]
    try:
        contracts_repo.attempt_delete_contract(cid)
        return {"passed": False, "message_fa": "هشدار: تریگر ضدحذف اجرا نشد!", "message_en": "Warning: anti-delete trigger did not fire!"}
    except AppError as err:
        after = (fetch_one("SELECT COUNT(*) AS C FROM dbo.InstallmentContracts") or {"C": 0})["C"]
        return {
            "scenario": "ANTI_DELETE_TRIGGER",
            "passed": err.sql_error_number == 50001 and before == after,
            "contract_id_tested": cid,
            "sql_error_number": err.sql_error_number,
            "rows_before": before,
            "rows_after": after,
            "message_fa": err.message_fa,
            "message_en": err.message_en,
        }

@router.post("/test-duplicate-check")
def test_duplicate_check(payload: DuplicateCheckProbeRequest, _user: dict = Depends(require_staff)) -> dict:
    existing = fetch_one("SELECT TOP 1 CheckID, ContractID, SayadiCode, BankName, Amount FROM dbo.SayadiChecks ORDER BY CheckID ASC")
    if not existing:
        return {"passed": False, "message_fa": "چک نمونه یافت نشد.", "message_en": "No sample check found."}
    code = payload.sayadi_code or str(existing["SayadiCode"]).strip()
    try:
        checks_repo.create_check(
            contract_id=int(existing["ContractID"]),
            installment_id=None,
            sayadi_code=code,
            bank_name=str(existing["BankName"]),
            amount=int(existing["Amount"]),
            due_date=date.today() + timedelta(days=30),
        )
        return {"passed": False, "message_fa": "هشدار: شناسه صیادی تکراری پذیرفته شد!", "message_en": "Warning: duplicate Sayadi code was accepted!"}
    except AppError as err:
        return {
            "scenario": "DUPLICATE_SAYADI_CODE",
            "passed": err.code == "DUPLICATE_SAYADI_CODE",
            "sayadi_code_tested": code,
            "sql_error_number": err.sql_error_number,
            "message_fa": err.message_fa,
            "message_en": err.message_en,
        }

@router.post("/test-bounced-check-block")
def test_bounced_check_block(_user: dict = Depends(require_staff)) -> dict:
    bounced = fetch_one("""
        SELECT TOP 1 c.CustomerID, cust.FullName
        FROM dbo.SayadiChecks s
        INNER JOIN dbo.InstallmentContracts c ON s.ContractID = c.ContractID
        INNER JOIN dbo.Customers cust ON c.CustomerID = cust.CustomerID
        WHERE s.Status = 'Bounced'
    """)
    product = fetch_one("SELECT TOP 1 ProductID FROM dbo.Products WHERE IsActive = 1 AND StockQty > 0")
    if not bounced or not product:
        return {"passed": False, "message_fa": "مشتری دارای چک برگشتی یا کالای فعال یافت نشد.", "message_en": "No bounced-check customer or active product found."}
    try:
        contracts_repo.create_contract_sp(
            customer_id=int(bounced["CustomerID"]),
            product_id=int(product["ProductID"]),
            quantity=1,
            down_payment=0,
            monthly_interest_rate=Decimal("2.50"),
            installment_count=3,
            pay_down_payment_from_wallet=False,
        )
        return {"passed": False, "message_fa": "هشدار: قرارداد برای مشتری بدحساب ثبت شد!", "message_en": "Warning: contract was created for blocked/bounced customer!"}
    except AppError as err:
        return {
            "scenario": "BOUNCED_CHECK_CREDIT_BLOCK",
            "passed": err.sql_error_number in (51002, 51003, 51007),
            "customer_tested": bounced["FullName"],
            "sql_error_number": err.sql_error_number,
            "message_fa": err.message_fa,
            "message_en": err.message_en,
        }

@router.post("/test-wallet-rollback")
def test_wallet_rollback(_user: dict = Depends(require_staff)) -> dict:
    candidate = fetch_one("""
        SELECT TOP 1 i.InstallmentID, i.TotalAmount, i.PaidAmount, i.Status,
               c.CustomerID, cust.FullName, w.Balance
        FROM dbo.Installments i
        INNER JOIN dbo.InstallmentContracts c ON i.ContractID = c.ContractID
        INNER JOIN dbo.Customers cust ON c.CustomerID = cust.CustomerID
        INNER JOIN dbo.Wallets w ON cust.CustomerID = w.CustomerID
        WHERE i.Status <> 'Paid' AND (i.TotalAmount - i.PaidAmount) > w.Balance
        ORDER BY w.Balance ASC
    """)
    if not candidate:
        return {"passed": False, "message_fa": "قسطی با مبلغ بیشتر از موجودی کیف‌پول یافت نشد.", "message_en": "No open installment exceeding wallet balance found."}
    amount_to_pay = int(candidate["TotalAmount"]) - int(candidate["PaidAmount"])
    before_balance = int(candidate["Balance"])
    before_status = str(candidate["Status"])
    try:
        contracts_repo.pay_installment_sp(int(candidate["InstallmentID"]), amount_to_pay, "Wallet")
        return {"passed": False, "message_fa": "هشدار: پرداخت بدون موجودی کافی انجام شد!", "message_en": "Warning: payment succeeded without sufficient balance!"}
    except AppError as err:
        after_w = fetch_one("SELECT Balance FROM dbo.Wallets WHERE CustomerID = ?", (candidate["CustomerID"],)) or {"Balance": -1}
        after_i = fetch_one("SELECT Status FROM dbo.Installments WHERE InstallmentID = ?", (candidate["InstallmentID"],)) or {"Status": "?"}
        return {
            "scenario": "ACID_WALLET_ROLLBACK",
            "passed": err.sql_error_number == 52004 and int(after_w["Balance"]) == before_balance and str(after_i["Status"]) == before_status,
            "customer_tested": candidate["FullName"],
            "installment_id": candidate["InstallmentID"],
            "sql_error_number": err.sql_error_number,
            "wallet_before": before_balance,
            "wallet_after": int(after_w["Balance"]),
            "status_before": before_status,
            "status_after": str(after_i["Status"]),
            "message_fa": err.message_fa,
            "message_en": err.message_en,
        }
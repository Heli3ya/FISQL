from decimal import Decimal
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.security import require_customer
from app.db.connection import fetch_all, fetch_one
from app.repositories import contracts_repo, customers_repo, products_repo, wallets_repo

router = APIRouter(prefix="/portal", tags=["Customer Portal"])


class PortalDepositRequest(BaseModel):
    amount: int = Field(..., ge=1000, le=500_000_000)
    description: str | None = Field(default=None, max_length=200)


class PortalPayInstallmentRequest(BaseModel):
    paid_amount: int = Field(..., ge=1)
    payment_method: Literal["Cash", "Wallet"] = "Wallet"


@router.get("/overview")
def overview(user: dict = Depends(require_customer)) -> dict:
    cid = int(user["customer_id"])
    profile = customers_repo.get_customer_by_id(cid)
    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message_fa": "پروفایل مشتری یافت نشد.", "message_en": "Customer profile not found."},
        )
    contracts = contracts_repo.list_contracts(customer_id=cid)
    installments = fetch_all(
        """SELECT i.InstallmentID, i.ContractID, i.InstallmentNumber, i.PrincipalAmount, i.InterestAmount,
                  i.TotalAmount, i.DueDate, i.PaidDate, i.PaidAmount, i.LatePenalty, i.Status,
                  (i.TotalAmount - i.PaidAmount) AS RemainingAmount,
                  dbo.fn_CalculateLatePenalty(i.DueDate, NULL, i.TotalAmount) AS CurrentCalculatedPenalty
           FROM dbo.Installments i
           INNER JOIN dbo.InstallmentContracts c ON i.ContractID = c.ContractID
           WHERE c.CustomerID = ?
           ORDER BY i.DueDate ASC, i.InstallmentNumber ASC""",
        (cid,),
    )
    checks = fetch_all(
        """SELECT ch.CheckID, ch.ContractID, ch.InstallmentID, ch.SayadiCode, ch.BankName,
                  ch.Amount, ch.DueDate, ch.Status, i.InstallmentNumber
           FROM dbo.SayadiChecks ch
           INNER JOIN dbo.InstallmentContracts c ON ch.ContractID = c.ContractID
           LEFT JOIN dbo.Installments i ON ch.InstallmentID = i.InstallmentID
           WHERE c.CustomerID = ?
           ORDER BY ch.DueDate ASC""",
        (cid,),
    )
    transactions = wallets_repo.get_wallet_transactions(customer_id=cid, limit=80)
    statement = customers_repo.get_customer_statement(cid)
    return {
        "profile": profile,
        "contracts": contracts,
        "installments": installments,
        "checks": checks,
        "transactions": transactions,
        "statement": statement,
    }


@router.get("/products")
def catalog(_user: dict = Depends(require_customer)) -> list[dict]:
    return products_repo.list_products(active_only=True)


@router.post("/wallet/deposit")
def deposit(payload: PortalDepositRequest, user: dict = Depends(require_customer)) -> dict:
    cid = int(user["customer_id"])
    desc = (payload.description or "").strip() or "شارژ کیف‌پول توسط مشتری"
    return wallets_repo.operate_wallet(cid, "Deposit", payload.amount, desc)


@router.post("/installments/{installment_id}/pay")
def pay_my_installment(
    installment_id: int,
    payload: PortalPayInstallmentRequest,
    user: dict = Depends(require_customer),
) -> dict:
    cid = int(user["customer_id"])
    row = fetch_one(
        """SELECT i.InstallmentID, c.CustomerID, i.Status
           FROM dbo.Installments i
           INNER JOIN dbo.InstallmentContracts c ON i.ContractID = c.ContractID
           WHERE i.InstallmentID = ?""",
        (installment_id,),
    )
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message_fa": "قسط موردنظر یافت نشد.", "message_en": "Installment not found."},
        )
    if int(row["CustomerID"]) != cid:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "FORBIDDEN", "message_fa": "شما فقط مجاز به پرداخت اقساط خودتان هستید.", "message_en": "You can only pay your own installments."},
        )
    return contracts_repo.pay_installment_sp(installment_id, payload.paid_amount, payload.payment_method)

class PortalPurchaseRequest(BaseModel):
    product_id: int = Field(..., ge=1)
    quantity: int = Field(..., ge=1, le=50)
    down_payment: int = Field(..., ge=0)
    installment_count: int = Field(..., ge=1, le=24)
    pay_down_payment_from_wallet: bool = True


# Server-enforced store installment rate (never trust client-supplied interest rates)
CUSTOMER_MONTHLY_INTEREST_RATE = Decimal("2.5")


@router.post("/purchase", status_code=status.HTTP_201_CREATED)
def purchase_product(payload: PortalPurchaseRequest, user: dict = Depends(require_customer)) -> dict:
    cid = int(user["customer_id"])
    product = fetch_one(
        "SELECT ProductID, ProductName, CashPrice, StockQty, IsActive FROM dbo.Products WHERE ProductID = ?",
        (payload.product_id,),
    )
    if product is None or not product["IsActive"]:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "PRODUCT_UNAVAILABLE", "message_fa": "کالای انتخاب‌شده یافت نشد یا غیرفعال است.", "message_en": "Product not found or inactive."},
        )
    if int(product["StockQty"]) < payload.quantity:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "OUT_OF_STOCK", "message_fa": "موجودی انبار برای این تعداد کافی نیست.", "message_en": "Insufficient stock for the requested quantity."},
        )
    total_cash = int(product["CashPrice"]) * payload.quantity
    if payload.down_payment >= total_cash:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_DOWN_PAYMENT", "message_fa": "پیش‌پرداخت باید کمتر از مبلغ کل کالا باشد.", "message_en": "Down payment must be less than the total price."},
        )
    return contracts_repo.create_contract_sp(
        customer_id=cid,
        product_id=payload.product_id,
        quantity=payload.quantity,
        down_payment=payload.down_payment,
        monthly_interest_rate=CUSTOMER_MONTHLY_INTEREST_RATE,
        installment_count=payload.installment_count,
        pay_down_payment_from_wallet=payload.pay_down_payment_from_wallet,
    )

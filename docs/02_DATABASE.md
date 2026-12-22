# ۰۲. مستندات لایه پایگاه داده (`FinancialCreditDB`)

> دیتابیس اصلی پروژه در مسیر `E:\----database---\final-project\FinancialCreditProject` قرار دارد و این نرم‌افزار بدون حذف یا دستکاری ساختار و داده‌های موجود، مستقیماً به آن متصل است.

## جداول و تعداد رکوردهای فعلی

| جدول | تعداد رکورد | نقش |
|---|---|---|
| `Customers` | ۱۵ | اطلاعات مشتریان، کد ملی (`CHAR(10) UNIQUE`)، موبایل (`UNIQUE`)، سقف اعتبار و `GuarantorID` (Self-Join) |
| `Wallets` | ۱۵ | کیف‌پول یک‌به‌یک با مشتری (`UNIQUE CustomerID`)، کنترل `Balance >= 0` |
| `WalletTransactions` | ۱۷ | دفتر کل تغییرناپذیر تراکنش‌های کیف‌پول (`Deposit`, `Withdraw`, `InstallmentPayment`, `Penalty`, `Refund`) |
| `Products` | ۲۰ | کاتالوگ کالاها با قیمت نقدی (`CashPrice > 0`) و موجودی انبار (`StockQty >= 0`) |
| `InstallmentContracts` | ۱۲ | سربرگ قراردادهای فروش اقساطی (`Status`: `Active`/`Settled`/`Defaulted`/`Cancelled`) |
| `ContractItems` | ۱۴ | جدول واسط اقلام قرارداد (پشتیبانی از فروش چندکالایی) |
| `Installments` | ۳۹ | جدول‌بندی اقساط با تفکیک اصل و سود و ستون محاسباتی `TotalAmount PERSISTED` |
| `SayadiChecks` | ۲۲ | چک‌های ۱۶ رقمی صیادی (`CHAR(16) UNIQUE`) متصل به قرارداد و قسط |
| `FinancialAuditLogs` | ۴ | تاریخچه خودکار تغییرات مالی و هشدارهای مسدودسازی امنیتی |
| `InstallmentContractsArchive` | ۳ | آرشیو قراردادهای تسویه‌شده قدیمی‌تر از یک سال |

## رویه‌های ذخیره‌شده (`Stored Procedures`)

1. **`dbo.sp_CreateInstallmentContract`**: اعتبارسنجی فعال بودن مشتری، نبود چک برگشتی (`EXISTS`)، موجودی انبار و سقف اعتبار؛ سپس کسر انبار، ثبت قرارداد، ثبت پیش‌پرداخت و تولید خودکار اقساط با `DATEADD` داخل یک تراکنش اتمی (`TRY...CATCH`). کدهای خطا: `51001` تا `51008`.
2. **`dbo.sp_PayInstallment`**: محاسبه خودکار جریمه دیرکرد با فراخوانی UDF، کسر اتمی از کیف‌پول در صورت انتخاب `Wallet`، به‌روزرسانی قسط (`Paid` / `PartiallyPaid`) و تسویه خودکار کل قرارداد هنگام بسته شدن آخرین قسط. کدهای خطا: `52001` تا `52004`.
3. **`dbo.sp_ProcessSayadiCheck`**: پردازش چک‌های `InProgress`. در حالت `Passed` قسط مرتبط تسویه می‌شود؛ در حالت `Bounced` مشتری به‌صورت خودکار مسدود (`IsActive = 0`) و لاگ `SECURITY_BLOCK` ثبت می‌گردد. کدهای خطا: `53001` تا `53003`.
4. **`dbo.sp_EarlySettlement`**: اعمال درصد تخفیف روی سود باقی‌مانده، تسویه یکباره تمام اقساط باز و تغییر وضعیت قرارداد به `Settled`. کدهای خطا: `54001` تا `54004`.

## توابع (`UDFs`)

- `dbo.fn_CalculateLatePenalty(@DueDate, @PaymentDate, @InstallmentAmount)`: مهلت تنفس ۳ روز؛ سپس `0.2%` به ازای هر روز تاخیر.
- `dbo.fn_CalculateCreditScore(@CustomerID)`: امتیاز پایه ۷۰؛ `+5` به ازای هر قسط به‌موقع، `-10` هر قسط معوق، `-20` هر چک برگشتی؛ محدود در بازه `0` تا `100`.
- `dbo.fn_GetCustomerStatement(@CustomerID)`: تابع جدولی (Inline TVF) صورت‌حساب کامل قراردادها، مبالغ پرداخت‌شده، مانده بدهی و جریمه.

## تریگرهای امنیتی و ممیزی

- **ضدحذف فیزیکی (`INSTEAD OF DELETE`):**
  - `trg_PreventDelete_InstallmentContracts` (خطای `50001`)
  - `trg_PreventDelete_WalletTransactions` (خطای `50002`)
  - `trg_PreventDelete_SayadiChecks` (خطای `50003`)
- **ممیزی خودکار (`AFTER UPDATE`):**
  - `trg_Audit_SayadiChecks`
  - `trg_Audit_Installments`

## نماها (`Views`) و ایندکس‌ها

- **نماها:** `vw_OverdueInstallments` (همراه با Self-Join ضامن و `COALESCE`)، `vw_UpcomingChecks` (چک‌های ۳۰ روز آینده با فوریت `CASE`)، `vw_CustomerCreditSummary`.
- **ایندکس‌های بهینه‌سازی:** `IX_Installments_DueDate_Status`، `IX_SayadiChecks_DueDate_Status` و `IX_Contracts_CustomerID_Status` (همراه با `INCLUDE` برای جلوگیری از Key Lookup).
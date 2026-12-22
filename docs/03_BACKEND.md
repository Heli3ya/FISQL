# ۰۳. مستندات لایه بک‌اند (`FastAPI + pyodbc`)

## ساختار پوشه `backend/`

```text
backend/
  app/
    main.py                 # تعریف FastAPI، CORS، هدرهای امنیتی، Rate Limiter و SPA fallback
    core/
      config.py             # تنظیمات Pydantic Settings از فایل .env
      security.py           # هش scrypt، تولید/بررسی JWT، RBAC و Rate Limiter
      errors.py             # ترجمه کدهای خطای SQL Server به پیام دوزبانه
      logging_config.py     # لاگر ساختاریافته JSON همراه با X-Request-ID
    db/
      connection.py         # Connection Pooling، اجرای کوئری پارامتریک و EXEC SP
    schemas/                # مدل‌های اعتبارسنجی ورودی و خروجی Pydantic v2
    repositories/           # دسترسی مستقیم و پارامتریک به SQL Server
    api/v1/                 # روترهای REST ماژولار
  tests/
    test_api_security.py    # ۹ تست خودکار غیرمخرب روی دیتابیس زنده
  requirements.txt
  .env.example
  .env                      # نگهداری امن کلیدها و هش رمزها (در .gitignore)
  Dockerfile
```

## فهرست Endpointهای API (`/api/v1`)

| گروه | متد و مسیر | توضیح | دسترسی |
|---|---|---|---|
| **Health** | `GET /health` | وضعیت API و آمار اتصال `FinancialCreditDB` | عمومی |
| **Auth** | `POST /auth/login` | دریافت توکن JWT | عمومی (Rate-Limited) |
| **Auth** | `GET /auth/me` | اطلاعات کاربر فعلی | احراز هویت شده |
| **Customers** | `GET /customers` | جستجو و لیست مشتریان همراه با امتیاز اعتباری و ضامن | همه نقش‌ها |
| **Customers** | `GET /customers/{id}/statement` | فراخوانی `fn_GetCustomerStatement` | همه نقش‌ها |
| **Customers** | `POST /customers` | ثبت مشتری + ساخت اتمی کیف‌پول یک‌به‌یک | فقط `admin` |
| **Customers** | `PATCH /customers/{id}` | ویرایش مشتری، ضامن و وضعیت فعال/مسدود | فقط `admin` |
| **Wallets** | `GET /wallets` | لیست کیف‌پول‌ها | همه نقش‌ها |
| **Wallets** | `GET /wallets/transactions` | تاریخچه تراکنش‌ها | همه نقش‌ها |
| **Wallets** | `POST /wallets/{customer_id}/operate` | واریز/برداشت/بازگشت وجه با قفل `UPDLOCK, ROWLOCK` | فقط `admin` |
| **Products** | `GET /products` / `POST` / `PATCH` | مدیریت کاتالوگ و موجودی انبار | نوشتن: `admin` |
| **Contracts** | `GET /contracts` / `GET /contracts/{id}` | لیست و جزئیات کامل قرارداد، اقلام، اقساط و چک‌ها | همه نقش‌ها |
| **Contracts** | `POST /contracts` | اجرای `sp_CreateInstallmentContract` | فقط `admin` |
| **Contracts** | `POST /contracts/installments/{id}/pay` | اجرای `sp_PayInstallment` | فقط `admin` |
| **Contracts** | `POST /contracts/{id}/early-settlement` | اجرای `sp_EarlySettlement` | فقط `admin` |
| **Contracts** | `DELETE /contracts/{id}` | اجرای DELETE عمدی جهت تحریک تریگر ضدحذف (`403`) | فقط `admin` |
| **Checks** | `GET /checks` / `POST /checks` | لیست و ثبت چک صیادی ۱۶ رقمی | نوشتن: `admin` |
| **Checks** | `POST /checks/{id}/process` | اجرای `sp_ProcessSayadiCheck` | فقط `admin` |
| **Analytics** | `GET /analytics/dashboard` | خروجی یکجای KPIها، نمودار نقدینگی، معوقات، رتبه‌بندی و مشتریان طلایی/پرریسک | همه نقش‌ها |
| **Analytics** | `GET /analytics/audit-logs` / `archive` | تاریخچه ممیزی و قراردادهای آرشیو‌شده | همه نقش‌ها |
| **Defense Lab** | `POST /defense/test-*` | اجرای زنده و غیرمخرب ۵ سناریوی دفاع | احراز هویت شده |

## نکته کلیدی مدیریت تراکنش

برای فراخوانی `Stored Procedure`هایی که خودشان `BEGIN TRAN / COMMIT / ROLLBACK` دارند، در `exec_proc` از `autocommit=True` استفاده شده تا SQL Server مالکیت کامل چرخه تراکنش را داشته باشد و خطاهای `THROW` دقیقاً همان‌طور که طراحی شده‌اند `ROLLBACK` شوند.
## بروزرسانی نسخه جدید FiSQL (پورتال مشتری، تاریخچه، اکسل راست‌چین و طراحی برند)

- **پورتال اختصاصی مشتری (/api/v1/portal/*):**
  - GET /api/v1/portal/overview — خلاصه پرونده شخصی، کیف‌پول، قراردادها، اقساط، چک‌ها و صورت‌حساب مشتری لاگین‌شده
  - GET /api/v1/portal/products — کاتالوگ کالاهای فعال
  - POST /api/v1/portal/wallet/deposit — شارژ کیف‌پول شخصی مشتری
  - POST /api/v1/portal/installments/{installment_id}/pay — پرداخت اقساط متعلق به خود مشتری (مسدودسازی 403 برای اقساط دیگران)
  - POST /api/v1/portal/purchase — خرید اقساطی مستقیم از فروشگاه از طریق رویه sp_CreateInstallmentContract (نرخ کارمزد ۲٫۵٪ سمت سرور اعمال می‌شود)
- **سیستم تاریخچه و لاگ فعالیت‌ها (GET /api/v1/analytics/activity-logs):**
  - ذخیره پایدار رویدادهای ورود و عملیات ادمین/بازرس/مشتری در ackend/logs/activity_log.jsonl (بدون ثبت رمز عبور یا داده حساس) با برچسب زمانی تهران (UTC+03:30) و ادغام با رویدادهای dbo.FinancialAuditLogs
- **جستجوی نرمال‌شده مشتریان (customers_repo.py):**
  - نرمال‌سازی حروف عربی/فارسی (ي/ك) و ارقام فارسی/عربی (۰-۹) و جستجو روی نام، کد ملی، موبایل، شهر و ضامن با کوئری ۱۰۰٪ پارامتریک

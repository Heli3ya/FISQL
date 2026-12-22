# ۰۶. مستندات DevOps، اجرا و عیب‌یابی

## پیش‌نیازهای سیستم

- **SQL Server** در حال اجرا همراه با دیتابیس `FinancialCreditDB`
- **ODBC Driver 17 یا 18 for SQL Server**
- **Python 3.13+** (محیط مجازی در `backend/.venv` از قبل ساخته شده)
- **Node.js 20+** (بسته‌های `frontend/node_modules` از قبل نصب شده‌اند)

## روش‌های اجرای محلی

### روش ۱: اجرای یک‌کلیک با PowerShell
```powershell
Set-Location 'E:\----database---\final-project\sql-project-heliya'
.\start.ps1
```

### روش ۲: از طریق VS Code Tasks
`Ctrl + Shift + P` ← `Tasks: Run Task` ← `Run Full Stack (Backend + Frontend)`

### روش ۳: اجرای دستی جداگانه
```powershell
# ترمینال ۱: بک‌اند
Set-Location 'E:\----database---\final-project\sql-project-heliya\backend'
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# ترمینال ۲: فرانت‌اند
Set-Location 'E:\----database---\final-project\sql-project-heliya\frontend'
npm run dev
```

### روش ۴: اجرای تک‌پورت (Production Preview)
چون `frontend/dist` بیلد شده، با اجرای تنها سرور FastAPI می‌توانید هم API و هم وب‌اپلیکیشن را روی `http://127.0.0.1:8000` ببینید.

## اجرای تست‌های خودکار
```powershell
Set-Location 'E:\----database---\final-project\sql-project-heliya\backend'
.\.venv\Scripts\python.exe -m pytest -v
```

## اجرای کانتینری (Docker)
```powershell
docker compose up --build
```

## متغیرهای مهم `backend/.env`

| متغیر | توضیح |
|---|---|
| `DB_DRIVER` / `DB_SERVER` / `DB_NAME` | مشخصات اتصال به SQL Server |
| `DB_TRUSTED_CONNECTION` | `true` برای Windows Auth، `false` برای SQL Auth |
| `JWT_SECRET_KEY` | کلید تصادفی بلند امضای JWT |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD_HASH` | نام کاربری و هش `scrypt` مدیر کل |
| `VIEWER_USERNAME` / `VIEWER_PASSWORD_HASH` | نام کاربری و هش `scrypt` بازرس |
| `CORS_ORIGINS` | آدرس‌های مجاز فرانت‌اند |

## عیب‌یابی سریع

- **خطای اتصال دیتابیس:** بررسی کنید سرویس `MSSQLSERVER` در وضعیت `Running` باشد و آدرس `http://127.0.0.1:8000/health` مقدار `"status": "ok"` برگرداند.
- **خطای `401` در UI:** نشست منقضی شده یا سرور ری‌استارت شده؛ دوباره با `admin` وارد شوید.
- **باز شدن پورت اشغال‌شده:** پورت `8000` (بک‌اند) یا `5173` (فرانت‌اند) را آزاد کرده و دوباره اجرا کنید.
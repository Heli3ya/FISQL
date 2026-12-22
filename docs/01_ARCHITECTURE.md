# ۰۱. معماری کلان و انتخاب فناوری‌ها

## رویکرد معماری: Database-First + Layered API + Glassmorphic SPA

در این پروژه، منطق حساس مالی (تراکنش‌های ACID، جریمه دیرکرد، امتیاز اعتباری، ممیزی خودکار و ممانعت از حذف اسناد) در هسته **SQL Server** پیاده‌سازی شده است. بنابراین لایه بک‌اند به‌جای بازنویسی یا دور زدن منطق با یک ORM سنگین، مستقیماً و به‌صورت کاملاً پارامتریک از رویه‌های ذخیره‌شده (`Stored Procedures`)، توابع (`UDFs`) و نماها (`Views`) استفاده می‌کند.

```mermaid
flowchart LR
    U[کاربر / مرورگر] -->|HTTPS/HTTP| FE["Frontend SPA\nReact 19 + Vite + Tailwind v4\nVazirmatn RTL/LTR"]
    FE -->|REST JSON + JWT| API["Backend API\nFastAPI + Pydantic v2\nRate Limit + Security Headers"]
    API -->|pyodbc Pooling\nParameterized SQL & EXEC SP| DB["SQL Server 2019\nFinancialCreditDB\nSP / UDF / Trigger / View"]
    DB --> AL["FinancialAuditLogs\n& Archive"]
```

## مقایسه و دلیل انتخاب فریم‌ورک‌ها

| لایه | انتخاب نهایی | چرایی فنی |
|---|---|---|
| بک‌اند | **FastAPI (Python 3.13) + pyodbc** | برخلاف Django که ORM آن با تریگرها و ستون‌های `PERSISTED` و SPها اصطکاک دارد، FastAPI کنترل ۱۰۰٪ مستقیم، اعتبارسنجی Pydantic v2، مستندات تعاملی Swagger (`/docs`) و عملکرد بسیار سریع ارائه می‌دهد. |
| فرانت‌اند | **React 19 + TypeScript + Vite + Tailwind CSS v4** | کامپوننت‌محور، تایپ‌سیف، پشتیبانی بی‌نقص از RTL/LTR و سوییچ لحظه‌ای فارسی/انگلیسی، افکت شیشه‌ای واقعی (`backdrop-blur`) و باندل آفلاین فونت `Vazirmatn`. |
| نمودارها | **Recharts** | رندر تمیز و واکنش‌گرای نمودار ستونی انباشته (Stacked Bar) برای پیش‌بینی جریان نقدی ماهانه (`UNION ALL`). |
| دیتابیس | **SQL Server 2019 (`FinancialCreditDB`)** | یکپارچگی مالی کامل، `DECIMAL(18,0)` بدون خطای سرریز برای ارقام ریالی/تومانی، تریگرهای ضدحذف و ممیزی. |

## ساختار پوشه پروژه

```text
sql-project-heliya/
  .vscode/                # تنظیمات tasks.json, launch.json و settings.json
  backend/                # API پایتون (FastAPI + pyodbc + pytest)
  frontend/               # رابط کاربری React + TS + Tailwind v4 + Vazirmatn
  docs/                   # همین مجموعه مستندات جامع Markdown و اسکریپت مرجع SQL
  docker-compose.yml      # اجرای کانتینری بک‌اند
  start.ps1               # راه‌اندازی یک‌کلیک هر دو سرویس در ویندوز
  README.md               # راهنمای سریع شروع کار
```
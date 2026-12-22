# فهرست جامع مستندات پروژه (Documentation Index)

**FiSQL — سامانه هوشمند مدیریت فروش اقساطی، چک صیادی، اعتبارسنجی و کیف‌پول مشتریان**
مسیر پروژه: `E:\----database---\final-project\sql-project-heliya`
دیتابیس متصل: `FinancialCreditDB` (SQL Server 2019)

| شماره | فایل مستند | موضوع |
|---|---|---|
| 01 | [01_ARCHITECTURE.md](./01_ARCHITECTURE.md) | معماری کلان، دلیل انتخاب FastAPI و React، نمودار ارتباطی |
| 02 | [02_DATABASE.md](./02_DATABASE.md) | ساختار کامل `FinancialCreditDB`: جداول، SP، UDF، Trigger، View، ایندکس و بکاپ |
| 03 | [03_BACKEND.md](./03_BACKEND.md) | مستندات بک‌اند پایتون (`FastAPI + pyodbc`) و تمام Endpointهای REST |
| 04 | [04_FRONTEND.md](./04_FRONTEND.md) | مستندات فرانت‌اند (`React 19 + TS + Tailwind v4`)، طراحی شیشه‌ای، فونت وزیرمتن و دوزبانه RTL/LTR |
| 05 | [05_SECURITY.md](./05_SECURITY.md) | چک‌لیست امنیتی، SQL Injection، JWT/RBAC، هش `scrypt` و هدرهای HTTP |
| 06 | [06_DEVOPS_AND_RUN.md](./06_DEVOPS_AND_RUN.md) | راهنمای اجرا در VS Code، Docker، تنظیمات `.env`، لاگینگ و عیب‌یابی |
| 07 | [07_DEFENSE_GUIDE.md](./07_DEFENSE_GUIDE.md) | راهنمای ارائه جلسه دفاع، ۵ سناریوی Edge Case و پرسش‌وپاسخ‌های احتمالی |
| SQL | [db_least_privilege_user.sql](./db_least_privilege_user.sql) | اسکریپت مرجع ساخت کاربر کم‌دسترسی در SQL Server (اجرای خودکار نشده) |
## بروزرسانی نسخه جدید FiSQL (پورتال مشتری، تاریخچه، اکسل راست‌چین و طراحی برند)

مستندات [03_BACKEND.md](./03_BACKEND.md)، [04_FRONTEND.md](./04_FRONTEND.md) و [05_SECURITY.md](./05_SECURITY.md) با قابلیت‌های پورتال مشتری (heliya)، سیستم «تاریخچه»، خروجی اکسل واقعی .xlsx راست‌چین، منطقه زمانی تهران و بازطراحی حالت روشن برند **FiSQL** بروزرسانی شدند.

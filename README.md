<div align="center">
  <img src="frontend/public/favicon.svg" width="76" alt="FiSQL Logo" />
  <h1>FiSQL</h1>
  <p><strong>Database-First Financial Credit, Installment Sales, Sayadi Checks &amp; Digital Wallet Platform</strong></p>
  <p>سامانه هوشمند مدیریت اعتبار، فروش اقساطی، چک صیادی و کیف‌پول — مبتنی بر SQL Server، FastAPI و React 19</p>
</div>

---

## ✨ Features

- **Database-First Core (`FinancialCreditDB` on SQL Server):** 10 normalized tables, 4 transactional stored procedures (`sp_CreateInstallmentContract`, `sp_PayInstallment`, `sp_ProcessSayadiCheck`, `sp_EarlySettlement`), 3 UDFs (`fn_CalculateCreditScore`, `fn_CalculateLatePenalty`, `fn_GetCustomerStatement`), 5 triggers (`INSTEAD OF DELETE` anti-delete guards + `AFTER UPDATE` audit logs), 3 views, and covering indexes.
- **FastAPI + Parameterized `pyodbc` Backend:** Layered architecture (`core`, `db`, `schemas`, `repositories`, `api/v1`), 100% parameterized SQL queries (`?`), `UPDLOCK, ROWLOCK` wallet concurrency, bilingual SQL error translation (`50001`–`54004`), sliding-window rate limiting, structured JSON logs, and hardened HTTP security headers.
- **Two Dedicated Role Portals (Strict Server-Side RBAC):**
  - **Admin (`admin`):** Analytics dashboard with clickable KPIs, customers & statements, wallets & immutable ledger, products & inventory, installment contracts, Sayadi checks, audit & archive, live **Activity History** (`تاریخچه`), and **Defense Lab**.
  - **Customer Portal (`heliya`):** Linked directly to the customer record in SQL Server — personal overview, wallet top-up, installment payments, Sayadi checks, and real installment catalog purchases enforced by server-side pricing.
- **Modern Bilingual UI (`React 19 + TypeScript + Vite + Tailwind CSS v4`):** Frosted glassmorphism in FiSQL brand light mode (`#0f2544` / `#0c4a5e` / `#38bdf8` / `#2dd4bf`) and dark mode, instant `RTL/LTR` Persian/English switching, offline-bundled **Vazirmatn** & **Inter** fonts, global smooth card hover states, Back/Close navigation history stack, and `Asia/Tehran` (`UTC+03:30`) date/time formatting.
- **True RTL Excel Export (`.xlsx`):** Zero-dependency pure-TypeScript OOXML generator with `rightToLeft="1"`, auto-fitted column widths, navy header styling, preserved leading zeros on national codes/mobiles, and formula-injection sanitization (`CWE-1236`).
- **Smart Persian/Arabic Search:** Live debounced search normalizing `ي/ى → ی`, `ك → ک`, zero-width joiners, and Persian/Arabic digits across name, national code, mobile, city, and guarantor.

---

## 🏗️ Architecture

```
React 19 + Vite (RTL/LTR, Glassmorphism, .xlsx Export)
        │  JWT Bearer
        ▼
FastAPI Security Guard (RBAC, Rate Limiter, Activity Log, Headers)
        │  REST / JSON
        ▼
pyodbc Repositories (100% Parameterized Queries, Error Translator)
        │  SP / UDF / Views
        ▼
SQL Server (FinancialCreditDB — Triggers, Atomic Transactions, Locks)
```

---

## 🚀 Quick Start (Local / VS Code)

1. **Prerequisites:** Python 3.11+, Node.js 18+, Microsoft SQL Server with `ODBC Driver 17 for SQL Server` and the `FinancialCreditDB` database.
2. **Environment Configuration:** Copy `backend/.env.example` (if present) to `backend/.env`, set your SQL Server connection details, a strong `JWT_SECRET_KEY`, and `scrypt` password hashes for `ADMIN_PASSWORD_HASH` and `CUSTOMER_PASSWORD_HASH` (never commit `backend/.env`).
3. **One-Command Run (PowerShell):**
   ```powershell
   .\start.ps1
   ```
   - Web App: `http://localhost:5173`
   - Swagger API Docs: `http://127.0.0.1:8000/docs`
4. **Tests:**
   ```powershell
   cd backend
   .\.venv\Scripts\python.exe -m pytest -q
   ```

---

## 📚 Documentation

All documentation lives inside [`docs/`](docs/):

- [`docs/00_INDEX.md`](docs/00_INDEX.md) — Documentation map
- [`docs/01_ARCHITECTURE.md`](docs/01_ARCHITECTURE.md) — High-level architecture
- [`docs/02_DATABASE.md`](docs/02_DATABASE.md) — Tables, SPs, UDFs, triggers, views & indexes
- [`docs/03_BACKEND.md`](docs/03_BACKEND.md) — FastAPI structure & endpoint catalog
- [`docs/04_FRONTEND.md`](docs/04_FRONTEND.md) — React UI, FiSQL branding, RTL/LTR & `.xlsx` export
- [`docs/05_SECURITY.md`](docs/05_SECURITY.md) — Security audit, RBAC, IDOR & SQLi defenses
- [`docs/06_DEVOPS_AND_RUN.md`](docs/06_DEVOPS_AND_RUN.md) — Local, VS Code & Docker setup
- [`docs/07_DEFENSE_GUIDE.md`](docs/07_DEFENSE_GUIDE.md) — Defense presentation checklist
- [`docs/FiSQL_Project_Story_FA.pdf`](docs/FiSQL_Project_Story_FA.pdf) — Complete Persian RTL visual story, algorithm guide & defense Q&A

---

## 🔐 Security Note

- Secrets (`backend/.env`), local activity logs (`backend/logs/`), virtual environments, and `node_modules` are strictly excluded via `.gitignore`.
- See [`docs/db_least_privilege_user.sql`](docs/db_least_privilege_user.sql) for least-privilege SQL Server deployment guidance.
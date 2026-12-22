-- =============================================================================
-- اسکریپت مرجع امنیتی (اجرای خودکار نشده است)
-- ساخت کاربر کم‌دسترسی (Least Privilege) برای اتصال بک‌اند به FinancialCreditDB
-- =============================================================================
USE master;
GO
-- رمز عبور قوی خود را جایگزین کنید
-- CREATE LOGIN FinancialCreditApp WITH PASSWORD = N'REPLACE_WITH_STRONG_PASSWORD_123!';
-- GO

USE FinancialCreditDB;
GO
-- CREATE USER FinancialCreditApp FOR LOGIN FinancialCreditApp;
-- GRANT SELECT, INSERT, UPDATE ON SCHEMA::dbo TO FinancialCreditApp;
-- GRANT EXECUTE ON SCHEMA::dbo TO FinancialCreditApp;
-- -- فقط برای تست دفاع ضدحذف (تریگر جلو آن را می‌گیرد):
-- GRANT DELETE ON dbo.InstallmentContracts TO FinancialCreditApp;
-- GRANT DELETE ON dbo.SayadiChecks TO FinancialCreditApp;
-- GRANT DELETE ON dbo.WalletTransactions TO FinancialCreditApp;
-- -- جلوگیری از DROP/ALTER جداول:
-- DENY ALTER ON SCHEMA::dbo TO FinancialCreditApp;
-- GO
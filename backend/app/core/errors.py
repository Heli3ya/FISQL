import re
from fastapi import status
import pyodbc


class AppError(Exception):
    def __init__(
        self,
        status_code: int,
        code: str,
        message_fa: str,
        message_en: str,
        sql_error_number: int | None = None,
    ):
        super().__init__(message_en)
        self.status_code = status_code
        self.code = code
        self.message_fa = message_fa
        self.message_en = message_en
        self.sql_error_number = sql_error_number


# Mapped directly from SQL Server THROW codes in 03_UDFs_And_Triggers.sql & 04_Stored_Procedures.sql
SQL_CUSTOM_ERRORS: dict[int, tuple[int, str, str, str]] = {
    50001: (
        status.HTTP_403_FORBIDDEN,
        "DELETE_BLOCKED_CONTRACT",
        "خطای امنیتی: حذف فیزیکی قراردادهای مالی مجاز نیست. وضعیت قرارداد را به Cancelled تغییر دهید.",
        "Security block: physical deletion of financial contracts is forbidden. Set status to Cancelled instead.",
    ),
    50002: (
        status.HTTP_403_FORBIDDEN,
        "DELETE_BLOCKED_WALLET_TX",
        "خطای امنیتی: حذف فیزیکی تراکنش‌های کیف‌پول مجاز نیست.",
        "Security block: physical deletion of wallet transactions is forbidden.",
    ),
    50003: (
        status.HTTP_403_FORBIDDEN,
        "DELETE_BLOCKED_CHECK",
        "خطای امنیتی: حذف فیزیکی اسناد چک صیادی مجاز نیست.",
        "Security block: physical deletion of Sayadi check records is forbidden.",
    ),
    51001: (status.HTTP_404_NOT_FOUND, "CUSTOMER_NOT_FOUND", "مشتری مورد نظر در سیستم یافت نشد.", "Customer not found."),
    51002: (status.HTTP_400_BAD_REQUEST, "CUSTOMER_BLOCKED", "حساب این مشتری مسدود است و امکان ثبت قرارداد اعتباری جدید وجود ندارد.", "Customer account is blocked; new credit contracts are not allowed."),
    51003: (status.HTTP_409_CONFLICT, "CUSTOMER_HAS_BOUNCED_CHECK", "این مشتری دارای چک صیادی برگشتی است و خرید اعتباری جدید برای او مجاز نیست.", "Customer has a bounced Sayadi check and cannot open a new credit contract."),
    51004: (status.HTTP_404_NOT_FOUND, "PRODUCT_INVALID", "کالای انتخاب‌شده نامعتبر یا غیرفعال است.", "Selected product is invalid or inactive."),
    51005: (status.HTTP_400_BAD_REQUEST, "INSUFFICIENT_STOCK", "موجودی انبار برای تعداد درخواستی کافی نیست.", "Insufficient warehouse stock for requested quantity."),
    51006: (status.HTTP_400_BAD_REQUEST, "INVALID_DOWN_PAYMENT", "مبلغ پیش‌پرداخت نامعتبر است.", "Invalid down payment amount."),
    51007: (status.HTTP_409_CONFLICT, "CREDIT_LIMIT_EXCEEDED", "مجموع بدهی فعلی و قرارداد جدید از سقف اعتبار مجاز مشتری بیشتر است.", "Total open debt plus new contract exceeds customer's credit limit."),
    51008: (status.HTTP_400_BAD_REQUEST, "INSUFFICIENT_WALLET_FOR_DOWN_PAYMENT", "موجودی کیف‌پول برای پرداخت پیش‌پرداخت کافی نیست.", "Insufficient wallet balance for down payment."),
    52001: (status.HTTP_400_BAD_REQUEST, "INVALID_PAYMENT_AMOUNT", "مبلغ پرداختی باید بزرگ‌تر از صفر باشد.", "Payment amount must be greater than zero."),
    52002: (status.HTTP_404_NOT_FOUND, "INSTALLMENT_NOT_FOUND", "قسط مورد نظر یافت نشد.", "Installment not found."),
    52003: (status.HTTP_409_CONFLICT, "INSTALLMENT_ALREADY_PAID", "این قسط قبلاً به‌طور کامل تسویه شده است.", "This installment is already fully paid."),
    52004: (status.HTTP_400_BAD_REQUEST, "INSUFFICIENT_WALLET_BALANCE", "موجودی کیف‌پول برای پرداخت این مبلغ کافی نیست. تراکنش به‌صورت کامل ROLLBACK شد.", "Insufficient wallet balance. Transaction was fully rolled back."),
    53001: (status.HTTP_400_BAD_REQUEST, "INVALID_CHECK_STATUS", "وضعیت واردشده نامعتبر است. فقط Passed یا Bounced مجاز است.", "Invalid check status. Only Passed or Bounced is allowed."),
    53002: (status.HTTP_404_NOT_FOUND, "CHECK_NOT_FOUND", "چک صیادی مورد نظر یافت نشد.", "Sayadi check not found."),
    53003: (status.HTTP_409_CONFLICT, "CHECK_ALREADY_PROCESSED", "فقط چک‌های در وضعیت InProgress قابل پردازش هستند.", "Only InProgress checks can be processed."),
    54001: (status.HTTP_400_BAD_REQUEST, "INVALID_DISCOUNT_PERCENT", "درصد تخفیف باید بین ۰ تا ۱۰۰ باشد.", "Discount percent must be between 0 and 100."),
    54002: (status.HTTP_404_NOT_FOUND, "CONTRACT_NOT_FOUND", "قرارداد مورد نظر یافت نشد.", "Contract not found."),
    54003: (status.HTTP_409_CONFLICT, "CONTRACT_NOT_ACTIVE", "فقط قراردادهای فعال (Active) قابل تسویه زودهنگام هستند.", "Only Active contracts can be settled early."),
    54004: (status.HTTP_400_BAD_REQUEST, "INSUFFICIENT_WALLET_FOR_SETTLEMENT", "موجودی کیف‌پول برای تسویه زودهنگام کافی نیست.", "Insufficient wallet balance for early settlement."),
}


def translate_db_error(exc: pyodbc.Error) -> AppError:
    raw_msg = " ".join(str(a) for a in exc.args)

    # Extract SQL Server native error number e.g. "(51003)"
    match = re.search(r"\((\d{4,6})\)", raw_msg)
    err_num = int(match.group(1)) if match else None

    if err_num in SQL_CUSTOM_ERRORS:
        http_code, code, msg_fa, msg_en = SQL_CUSTOM_ERRORS[err_num]
        return AppError(http_code, code, msg_fa, msg_en, sql_error_number=err_num)

    # Unique key / Duplicate index violations (2627, 2601)
    if err_num in (2627, 2601) or "UNIQUE KEY" in raw_msg.upper() or "DUPLICATE KEY" in raw_msg.upper():
        if "SayadiCode" in raw_msg or "UQ_SayadiChecks_Code" in raw_msg:
            return AppError(
                status.HTTP_409_CONFLICT,
                "DUPLICATE_SAYADI_CODE",
                "شناسه ۱۶ رقمی صیادی تکراری است و قبلاً در سیستم ثبت شده است.",
                "Duplicate 16-digit Sayadi code. This check is already registered.",
                sql_error_number=err_num,
            )
        if "NationalCode" in raw_msg or "UQ_Customers_NationalCode" in raw_msg:
            return AppError(
                status.HTTP_409_CONFLICT,
                "DUPLICATE_NATIONAL_CODE",
                "کد ملی واردشده قبلاً برای مشتری دیگری ثبت شده است.",
                "A customer with this national code already exists.",
                sql_error_number=err_num,
            )
        if "Mobile" in raw_msg or "UQ_Customers_Mobile" in raw_msg:
            return AppError(
                status.HTTP_409_CONFLICT,
                "DUPLICATE_MOBILE",
                "شماره موبایل واردشده قبلاً برای مشتری دیگری ثبت شده است.",
                "A customer with this mobile number already exists.",
                sql_error_number=err_num,
            )
        return AppError(
            status.HTTP_409_CONFLICT,
            "DUPLICATE_RECORD",
            "رکورد تکراری با کلید یکتا در پایگاه داده رد شد.",
            "Duplicate record rejected by database unique constraint.",
            sql_error_number=err_num,
        )

    # CHECK / FK constraint violations (547)
    if err_num == 547 or "CHECK constraint" in raw_msg or "FOREIGN KEY constraint" in raw_msg:
        if "CK_Customers_NoSelfGuarantor" in raw_msg:
            return AppError(
                status.HTTP_400_BAD_REQUEST,
                "SELF_GUARANTOR_NOT_ALLOWED",
                "مشتری نمی‌تواند ضامن خودش باشد.",
                "A customer cannot act as their own guarantor.",
                sql_error_number=err_num,
            )
        if "CK_SayadiChecks_Code_Format" in raw_msg:
            return AppError(
                status.HTTP_400_BAD_REQUEST,
                "INVALID_SAYADI_CODE",
                "شناسه صیادی باید دقیقاً ۱۶ رقم عددی باشد.",
                "Sayadi code must be exactly 16 numeric digits.",
                sql_error_number=err_num,
            )
        if "CK_Customers_NationalCode_Format" in raw_msg:
            return AppError(
                status.HTTP_400_BAD_REQUEST,
                "INVALID_NATIONAL_CODE",
                "کد ملی باید دقیقاً ۱۰ رقم عددی باشد.",
                "National code must be exactly 10 numeric digits.",
                sql_error_number=err_num,
            )
        if "REFERENCE constraint" in raw_msg or "FOREIGN KEY" in raw_msg:
            return AppError(
                status.HTTP_409_CONFLICT,
                "FOREIGN_KEY_VIOLATION",
                "ارتباط کلید خارجی نامعتبر است یا رکورد مرتبط وجود ندارد/دارای وابستگی مالی است.",
                "Foreign key constraint violation: related record missing or referenced by financial records.",
                sql_error_number=err_num,
            )
        return AppError(
            status.HTTP_400_BAD_REQUEST,
            "CONSTRAINT_VIOLATION",
            "مقادیر واردشده با قوانین یکپارچگی پایگاه داده سازگار نیست.",
            "Values violate database integrity constraints.",
            sql_error_number=err_num,
        )

    # Never leak raw DB internals to client
    return AppError(
        status.HTTP_500_INTERNAL_SERVER_ERROR,
        "DATABASE_ERROR",
        "خطای داخلی در ارتباط با پایگاه داده رخ داد. لطفاً وضعیت سرویس SQL Server را بررسی کنید.",
        "An internal database error occurred. Please verify SQL Server availability.",
        sql_error_number=err_num,
    )
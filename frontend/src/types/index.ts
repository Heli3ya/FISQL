export type Lang = 'fa' | 'en';
export type Theme = 'dark' | 'light';
export type PageKey =
  | 'dashboard'
  | 'customers'
  | 'wallets'
  | 'products'
  | 'contracts'
  | 'checks'
  | 'audit'
  | 'history'
  | 'defense';

export interface AuthUser {
  username: string;
  role: 'admin' | 'auditor' | 'customer';
  customer_id?: number | null;
  display_name?: string | null;
  token: string;
}

export interface Customer {
  CustomerID: number;
  FullName: string;
  NationalCode: string;
  Mobile: string;
  City: string;
  CreditLimit: number;
  IsActive: boolean;
  GuarantorID: number | null;
  GuarantorName: string;
  GuarantorMobile: string;
  CreatedAt: string;
  WalletBalance: number;
  WalletID: number | null;
  OpenDebt: number;
  RemainingCredit: number;
  CreditScore: number;
}

export interface CustomerStatementRow {
  ContractID: number;
  ContractDate: string;
  ContractStatus: string;
  FinalTotalAmount: number;
  TotalInstallments: number;
  PaidInstallmentsCount: number;
  TotalPaidAmount: number;
  RemainingDebt: number;
  TotalLatePenalty: number;
}

export interface Wallet {
  WalletID: number;
  CustomerID: number;
  CustomerName: string;
  NationalCode: string;
  City: string;
  IsActive: boolean;
  Balance: number;
  UpdatedAt: string;
  TransactionCount: number;
}

export interface WalletTransaction {
  TransactionID: number;
  WalletID: number;
  CustomerID: number;
  CustomerName: string;
  TransactionType: string;
  Amount: number;
  BalanceAfter: number;
  Description: string;
  CreatedAt: string;
}

export interface Product {
  ProductID: number;
  ProductName: string;
  CashPrice: number;
  StockQty: number;
  IsActive: boolean;
}

export interface Contract {
  ContractID: number;
  CustomerID: number;
  CustomerName: string;
  NationalCode: string;
  City: string;
  TotalCashAmount: number;
  DownPayment: number;
  MonthlyInterestRate: number;
  InstallmentCount: number;
  FinalTotalAmount: number;
  ContractDate: string;
  Status: string;
  ProductSummary: string;
  PaidCount: number;
  RemainingDebt: number;
}

export interface Installment {
  InstallmentID: number;
  ContractID: number;
  InstallmentNumber: number;
  CustomerID?: number;
  CustomerName?: string;
  CustomerMobile?: string;
  PrincipalAmount: number;
  InterestAmount: number;
  TotalAmount: number;
  DueDate: string;
  PaidDate?: string | null;
  PaidAmount: number;
  LatePenalty: number;
  Status: string;
  RemainingAmount?: number;
  CurrentCalculatedPenalty?: number;
}

export interface SayadiCheck {
  CheckID: number;
  ContractID: number;
  InstallmentID: number | null;
  SayadiCode: string;
  BankName: string;
  Amount: number;
  DueDate: string;
  Status: string;
  CustomerID?: number;
  CustomerName?: string;
  CustomerMobile?: string;
  InstallmentNumber?: number | null;
}

export interface ContractDetail extends Contract {
  Mobile?: string;
  items: { ContractItemID: number; ProductID: number; ProductName: string; Quantity: number; UnitPrice: number }[];
  installments: Installment[];
  checks: SayadiCheck[];
}

export interface DashboardData {
  kpis: {
    TotalCustomers: number;
    ActiveCustomers: number;
    ActiveContracts: number;
    SettledContracts: number;
    TotalOpenDebt: number;
    TotalWalletBalance: number;
    InProgressChecks: number;
    BouncedChecks: number;
    OverdueInstallmentsCount: number;
    OverdueAmount: number;
    UpcomingChecks30Days: number;
    AuditLogsCount: number;
  };
  overdue_installments: {
    InstallmentID: number;
    ContractID: number;
    CustomerID: number;
    CustomerName: string;
    CustomerMobile: string;
    GuarantorName: string;
    GuarantorMobile: string;
    InstallmentNumber: number;
    DueDate: string;
    DelayDays: number;
    RemainingAmount: number;
    CurrentPenalty: number;
  }[];
  upcoming_checks: {
    CheckID: number;
    SayadiCode: string;
    BankName: string;
    Amount: number;
    DueDate: string;
    ContractID: number;
    CustomerName: string;
    CustomerMobile: string;
    UrgencyLevel: string;
  }[];
  city_risk_ranking: {
    City: string;
    CustomerID: number;
    FullName: string;
    OpenDebt: number;
    RemainingCredit: number;
    CreditLimit: number;
    IsActive: boolean;
    CreditScore: number;
    CityCreditRank: number;
  }[];
  golden_customers: {
    CustomerID: number;
    FullName: string;
    City: string;
    Mobile: string;
    CreditScore: number;
    ContractCount: number;
  }[];
  high_risk_customers: {
    CustomerID: number;
    FullName: string;
    City: string;
    OpenDebt: number;
    CreditScore: number;
    IsActive: boolean;
  }[];
  cash_flow_forecast: {
    CashYear: number;
    CashMonth: number;
    InstallmentInflow: number;
    CheckInflow: number;
    TotalExpectedCashInflow: number;
  }[];
}

export interface AuditLog {
  LogID: number;
  TableName: string;
  RecordID: number;
  OperationType: string;
  OldValue: string | null;
  NewValue: string | null;
  Description: string | null;
  LoggedAt: string;
}

export interface DefenseResult {
  scenario?: string;
  passed: boolean;
  sql_error_number?: number | null;
  message_fa: string;
  message_en: string;
  [key: string]: unknown;
}
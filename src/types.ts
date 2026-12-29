export type TransactionType = "income" | "expense" | "transfer";

export type WalletType = "cash" | "bank" | "ewallet" | "savings";

export type ThemeMode = "auto" | "dark" | "light";

export type LangCode = "id" | "en";

export type ActiveTab =
  | "home"
  | "dompet"
  | "catat"
  | "tagihan"
  | "nabung"
  | "piutang"
  | "settings";

export interface ReceiptItem {
  name: string;
  qty: number;
  price: number;
}

export interface Wallet {
  id: string;
  name: string;
  type: WalletType;
  initialBalance: number;
  adjustment?: number;
  color: string;
  accountHint?: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  title: string;
  category: string;
  walletId: string;
  toWalletId?: string;
  paymentMethod?: string; // QRIS, GoPay, ShopeePay, Transfer Bank, Tunai, etc.
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  notes?: string;
  tag?: "piutang" | "utang" | "tagihan" | "nabung";
  receiptItems?: ReceiptItem[];
  source?: "manual" | "receipt_scan" | "quick" | "recurring";
  createdAt: string;
}

export interface QuickPreset {
  id: string;
  label: string;
  amount: number;
  category: string;
  paymentMethod: string;
  walletId: string;
}

export interface RecurringTx {
  id: string;
  title: string;
  type: "income" | "expense";
  amount: number;
  category: string;
  paymentMethod: string;
  walletId: string;
  dayOfMonth: number;
  active: boolean;
}

export interface BillItem {
  id: string;
  title: string;
  kind: "Utang" | "Tagihan" | "Cicilan";
  amount: number;
  dueDate: string; // YYYY-MM-DD
  paid: boolean;
  paidDate?: string;
  walletId?: string;
  notes?: string;
}

export interface SavingsHistoryEntry {
  id: string;
  type: "deposit" | "withdraw";
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
}

export interface SavingsAccount {
  id: string;
  name: string;
  walletId: string;
  targetAmount?: number;
  currentAmount: number;
  history: SavingsHistoryEntry[];
}

export interface ReceivableRepayment {
  id: string;
  amount: number;
  date: string;
  note?: string;
}

export interface ReceivableItem {
  id: string;
  person: string;
  totalAmount: number;
  paidAmount: number;
  lentDate: string; // YYYY-MM-DD
  dueDate?: string; // YYYY-MM-DD
  walletId?: string;
  notes?: string;
  repayments: ReceivableRepayment[];
}

export interface CategoryLimit {
  id: string;
  category: string;
  monthlyLimit: number;
}

export interface SecuritySettings {
  pinEnabled: boolean;
  pinHash: string;
  pinSalt: string;
  passkeyEnabled: boolean;
  passkeyCredentialId?: string;
  autoLockMinutes: number; // 0 = Mati, 5, 30, 60, 120, 1440
  autoLogoutAction: "lock" | "signout";
}

export interface UserPreferences {
  displayName: string;
  hideBalances: boolean;
  theme: ThemeMode;
  language: LangCode;
  periodStartDay: number; // default 25 (25 Des - 24 Jan)
  lastBackupDate?: string;
}

export interface WangiData {
  version: number;
  wallets: Wallet[];
  transactions: Transaction[];
  quickPresets: QuickPreset[];
  recurring: RecurringTx[];
  bills: BillItem[];
  savings: SavingsAccount[];
  receivables: ReceivableItem[];
  limits: CategoryLimit[];
  security: SecuritySettings;
  preferences: UserPreferences;
}

export interface ScannedReceiptResult {
  merchant: string;
  date: string;
  total: number;
  subtotal: number;
  tax: number;
  discount: number;
  currency: string;
  category: string;
  paymentMethod: string;
  notes: string;
  confidence: number;
  items: ReceiptItem[];
}

export const EXPENSE_CATEGORIES = [
  "Makan & Ngopi",
  "Minum",
  "Es batu",
  "Transport",
  "Belanja",
  "Tagihan",
  "Hutang",
  "Kesehatan",
  "Healing",
  "Lainnya",
] as const;

export const INCOME_CATEGORIES = [
  "Gaji",
  "Piutang",
  "Freelance",
  "Bonus",
  "Hadiah",
  "Cashback",
  "Lainnya",
] as const;

export const PAYMENT_METHODS = [
  "Belum dipilih",
  "QRIS",
  "ShopeePay",
  "GoPay",
  "OVO",
  "Transfer Bank",
  "Tunai",
  "Debit",
  "Kartu Kredit",
] as const;

export const WALLET_TYPE_LABELS: Record<WalletType, string> = {
  cash: "Tunai",
  bank: "Bank",
  ewallet: "E-Wallet",
  savings: "Tabungan",
};

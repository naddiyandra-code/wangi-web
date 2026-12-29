import type { BillItem, Transaction, Wallet, WangiData } from "../types";
import type { PeriodRange } from "./format";
import { createDefaultData } from "./seedData";

const STORAGE_KEY = "wangi_web_data_v2";

export function loadWangiData(): WangiData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createDefaultData();
      saveWangiData(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<WangiData>;
    const fallback = createDefaultData();
    return {
      version: 2,
      wallets: Array.isArray(parsed.wallets) && parsed.wallets.length > 0 ? parsed.wallets : fallback.wallets,
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : fallback.transactions,
      quickPresets: Array.isArray(parsed.quickPresets) ? parsed.quickPresets : fallback.quickPresets,
      recurring: Array.isArray(parsed.recurring) ? parsed.recurring : [],
      bills: Array.isArray(parsed.bills) ? parsed.bills : fallback.bills,
      savings: Array.isArray(parsed.savings) ? parsed.savings : fallback.savings,
      receivables: Array.isArray(parsed.receivables) ? parsed.receivables : fallback.receivables,
      limits: Array.isArray(parsed.limits) ? parsed.limits : [],
      security: {
        ...fallback.security,
        ...(parsed.security || {}),
      },
      preferences: {
        ...fallback.preferences,
        ...(parsed.preferences || {}),
      },
    };
  } catch {
    return createDefaultData();
  }
}

export function saveWangiData(data: WangiData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors gracefully
  }
}

export interface WalletPeriodSummary {
  currentBalance: number;
  openingBalance: number;
  income: number;
  expense: number;
  transferNet: number;
  savedAmount: number;
}

export function computeWalletPeriodStats(
  data: WangiData,
  range: PeriodRange
): Record<string, WalletPeriodSummary> {
  const result: Record<string, WalletPeriodSummary> = {};
  for (const w of data.wallets) {
    result[w.id] = {
      currentBalance: w.initialBalance + (w.adjustment || 0),
      openingBalance: w.initialBalance + (w.adjustment || 0),
      income: 0,
      expense: 0,
      transferNet: 0,
      savedAmount: 0,
    };
  }

  for (const s of data.savings) {
    if (s.walletId in result) {
      result[s.walletId].savedAmount += s.currentAmount;
    }
  }

  for (const tx of data.transactions) {
    const beforePeriod = tx.date < range.startDate;
    const inPeriod = tx.date >= range.startDate && tx.date <= range.endDate;

    if (tx.type === "income" && tx.walletId in result) {
      result[tx.walletId].currentBalance += tx.amount;
      if (beforePeriod) result[tx.walletId].openingBalance += tx.amount;
      if (inPeriod) result[tx.walletId].income += tx.amount;
    } else if (tx.type === "expense" && tx.walletId in result) {
      result[tx.walletId].currentBalance -= tx.amount;
      if (beforePeriod) result[tx.walletId].openingBalance -= tx.amount;
      if (inPeriod) result[tx.walletId].expense += tx.amount;
    } else if (tx.type === "transfer") {
      if (tx.walletId in result) {
        result[tx.walletId].currentBalance -= tx.amount;
        if (beforePeriod) result[tx.walletId].openingBalance -= tx.amount;
        if (inPeriod) result[tx.walletId].transferNet -= tx.amount;
      }
      if (tx.toWalletId && tx.toWalletId in result) {
        result[tx.toWalletId].currentBalance += tx.amount;
        if (beforePeriod) result[tx.toWalletId].openingBalance += tx.amount;
        if (inPeriod) result[tx.toWalletId].transferNet += tx.amount;
      }
    }
  }

  return result;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportTransactionsCsv(
  transactions: Transaction[],
  wallets: Wallet[],
  filenamePrefix = "wangi-transaksi"
): void {
  const walletMap = new Map(wallets.map((w) => [w.id, w.name]));
  const esc = (val: string | number | undefined) => {
    const str = String(val ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headers = [
    "Tanggal",
    "Jam",
    "Tipe",
    "Judul",
    "Kategori",
    "Via",
    "Dompet",
    "Nominal",
    "Catatan",
  ];
  const rows = transactions.map((tx) => [
    esc(tx.date),
    esc(tx.time || ""),
    esc(tx.type === "income" ? "Masuk" : tx.type === "expense" ? "Keluar" : "Transfer"),
    esc(tx.title),
    esc(tx.category),
    esc(tx.paymentMethod || ""),
    esc(walletMap.get(tx.walletId) || "-"),
    esc(tx.amount),
    esc(tx.notes || ""),
  ]);
  const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  downloadBlob(
    new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }),
    `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.csv`
  );
}

export function exportBackupJson(data: WangiData): void {
  downloadBlob(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    `wangi-backup-${new Date().toISOString().slice(0, 10)}.json`
  );
}

export function exportBillsIcs(bills: BillItem[]): void {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//WangI Web//Tagihan//ID",
    "CALSCALE:GREGORIAN",
  ];
  for (const bill of bills) {
    const dateCompact = bill.dueDate.replace(/-/g, "");
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${bill.id}@wangi.web`);
    lines.push(`DTSTART;VALUE=DATE:${dateCompact}`);
    lines.push(`SUMMARY:[${bill.kind}] ${bill.title} - Rp${bill.amount}`);
    lines.push(`DESCRIPTION:Status: ${bill.paid ? "Lunas" : "Belum lunas"}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  downloadBlob(
    new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" }),
    `wangi-tagihan-${new Date().toISOString().slice(0, 10)}.ics`
  );
}

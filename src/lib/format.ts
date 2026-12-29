export function formatRupiah(amount: number, hide = false): string {
  if (hide) return "Rp••••";
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded);
  const formatted = new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 0,
  }).format(abs);
  return rounded < 0 ? `-Rp${formatted}` : `Rp${formatted}`;
}

export function formatRupiahSigned(
  amount: number,
  type: "income" | "expense" | "transfer",
  hide = false
): string {
  if (hide) {
    if (type === "income") return "+Rp••••";
    if (type === "expense") return "-Rp••••";
    return "Rp••••";
  }
  const abs = Math.abs(Math.round(amount));
  const formatted = new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 0,
  }).format(abs);
  if (type === "income") return `+Rp${formatted}`;
  if (type === "expense") return `-Rp${formatted}`;
  return `Rp${formatted}`;
}

export function formatCompactRupiah(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toFixed(1).replace(".0", "")}M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(1).replace(".0", "")}jt`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)}rb`;
  }
  return `${sign}${Math.round(abs)}`;
}

export function formatDateShort(isoDate: string): string {
  if (!isoDate) return "-";
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatMonthYear(year: number, monthIndex: number): string {
  const date = new Date(year, monthIndex, 1);
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
  }).format(date);
}

export function formatShortMonth(isoYearMonth: string): string {
  const [y, m] = isoYearMonth.split("-").map(Number);
  if (!y || !m) return isoYearMonth;
  return new Intl.DateTimeFormat("id-ID", { month: "short" }).format(
    new Date(y, m - 1, 1)
  );
}

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getTodayIso(): string {
  return toIsoDate(new Date());
}

export function getNowTime(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes()
  ).padStart(2, "0")}`;
}

export interface PeriodRange {
  startDate: string; // YYYY-MM-DD inclusive
  endDate: string; // YYYY-MM-DD inclusive
  label: string;
  daysTotal: number;
  daysRemaining: number;
  anchorYear: number;
  anchorMonth: number; // 0-indexed month of start date
}

export function getPeriodRange(
  startDay: number,
  offset = 0
): PeriodRange {
  const clampedStart = Math.min(28, Math.max(1, startDay || 25));
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let anchorYear = today.getFullYear();
  let anchorMonth = today.getMonth();
  if (today.getDate() < clampedStart) {
    anchorMonth -= 1;
    if (anchorMonth < 0) {
      anchorMonth = 11;
      anchorYear -= 1;
    }
  }

  const shifted = new Date(anchorYear, anchorMonth + offset, 1);
  const start = new Date(shifted.getFullYear(), shifted.getMonth(), clampedStart);
  const end = new Date(shifted.getFullYear(), shifted.getMonth() + 1, clampedStart - 1);

  const msPerDay = 86400000;
  const daysTotal = Math.max(1, Math.round((end.getTime() - start.getTime()) / msPerDay) + 1);
  let daysRemaining = 0;
  if (today <= end) {
    const base = today < start ? start : today;
    daysRemaining = Math.max(1, Math.round((end.getTime() - base.getTime()) / msPerDay) + 1);
  }

  return {
    startDate: toIsoDate(start),
    endDate: toIsoDate(end),
    label: `${formatDateShort(toIsoDate(start))} – ${formatDateShort(toIsoDate(end))}`,
    daysTotal,
    daysRemaining,
    anchorYear: start.getFullYear(),
    anchorMonth: start.getMonth(),
  };
}

export function daysBetweenFromToday(isoDate: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return 999;
  const target = new Date(y, m - 1, d);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export function isDateInPeriod(isoDate: string, range: PeriodRange): boolean {
  return isoDate >= range.startDate && isoDate <= range.endDate;
}

export function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 10)}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function parseRupiahInput(raw: string): number {
  const digits = raw.replace(/[^\d]/g, "");
  return digits ? Number(digits) : 0;
}

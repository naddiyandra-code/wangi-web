import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Plus } from "lucide-react";
import { IconBell, IconTrash } from "./WangiIcons";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  EXPENSE_CATEGORIES,
  type ActiveTab,
  type CategoryLimit,
  type WangiData,
} from "../types";
import {
  createId,
  daysBetweenFromToday,
  formatCompactRupiah,
  formatDateShort,
  formatRupiah,
  formatShortMonth,
  isDateInPeriod,
  parseRupiahInput,
  toIsoDate,
  type PeriodRange,
} from "../lib/format";
import { computeWalletPeriodStats } from "../lib/storage";

interface HomeViewProps {
  data: WangiData;
  period: PeriodRange;
  hideBalances: boolean;
  onNavigate: (tab: ActiveTab) => void;
  onSaveLimit: (limit: CategoryLimit) => void;
  onDeleteLimit: (id: string) => void;
}

export function HomeView({
  data,
  period,
  hideBalances,
  onNavigate,
  onSaveLimit,
  onDeleteLimit,
}: HomeViewProps) {
  const [showRealBreakdown, setShowRealBreakdown] = useState(false);
  const [showPattern, setShowPattern] = useState(true);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [showLimits, setShowLimits] = useState(false);
  const [showTrend, setShowTrend] = useState(false);

  const [newLimitCat, setNewLimitCat] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [newLimitInput, setNewLimitInput] = useState("");

  const stats = useMemo(() => {
    const walletStats = computeWalletPeriodStats(data, period);
    const totalWalletBalance = Object.values(walletStats).reduce(
      (sum, w) => sum + w.currentBalance,
      0
    );
    const totalSavings = data.savings.reduce((sum, s) => sum + s.currentAmount, 0);

    const periodBills = data.bills.filter((b) => isDateInPeriod(b.dueDate, period));
    const unpaidBills = periodBills
      .filter((b) => !b.paid)
      .reduce((sum, b) => sum + b.amount, 0);

    const safeMoney = totalWalletBalance - totalSavings - unpaidBills;
    const safePerDay =
      period.daysRemaining > 0 ? Math.max(0, safeMoney / period.daysRemaining) : 0;

    let periodIncome = 0;
    let periodExpense = 0;
    const catTotals: Record<string, number> = {};
    const dailyTotals: Record<string, number> = {};

    for (const tx of data.transactions) {
      if (!isDateInPeriod(tx.date, period)) continue;
      if (tx.type === "income") periodIncome += tx.amount;
      if (tx.type === "expense") {
        periodExpense += tx.amount;
        catTotals[tx.category] = (catTotals[tx.category] || 0) + tx.amount;
        dailyTotals[tx.date] = (dailyTotals[tx.date] || 0) + tx.amount;
      }
    }

    // Heads up: unpaid bills due in next 7 days (including overdue within 3 days)
    const upcomingBills = data.bills
      .filter((b) => !b.paid)
      .map((b) => ({ ...b, daysLeft: daysBetweenFromToday(b.dueDate) }))
      .filter((b) => b.daysLeft >= -3 && b.daysLeft <= 7)
      .sort((a, b) => a.daysLeft - b.daysLeft);

    // Last 7 days vs previous 7 days
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const last7Start = new Date(today);
    last7Start.setDate(last7Start.getDate() - 6);
    const prev7End = new Date(last7Start);
    prev7End.setDate(prev7End.getDate() - 1);
    const prev7Start = new Date(prev7End);
    prev7Start.setDate(prev7Start.getDate() - 6);

    const l7StartIso = toIsoDate(last7Start);
    const todayIso = toIsoDate(today);
    const p7StartIso = toIsoDate(prev7Start);
    const p7EndIso = toIsoDate(prev7End);

    let last7Total = 0;
    let prev7Total = 0;
    for (const tx of data.transactions) {
      if (tx.type !== "expense") continue;
      if (tx.date >= l7StartIso && tx.date <= todayIso) last7Total += tx.amount;
      if (tx.date >= p7StartIso && tx.date <= p7EndIso) prev7Total += tx.amount;
    }

    const diff7 = last7Total - prev7Total;
    const diff7Pct =
      prev7Total > 0 ? Math.round((Math.abs(diff7) / prev7Total) * 100) : last7Total > 0 ? 100 : 0;

    // Daily bars for first 11+ days of period (showing active spending window clearly)
    const dayBars: Array<{ date: string; dayNum: number; amount: number }> = [];
    const startDt = new Date(period.startDate + "T00:00:00");
    for (let i = 0; i < 11; i++) {
      const d = new Date(startDt);
      d.setDate(startDt.getDate() + i);
      const iso = toIsoDate(d);
      dayBars.push({
        date: iso,
        dayNum: i + 1,
        amount: dailyTotals[iso] || 0,
      });
    }
    const maxBar = Math.max(1, ...dayBars.map((b) => b.amount));

    // Top spend dates chips
    const topDates = Object.entries(dailyTotals)
      .map(([date, amount]) => ({
        date,
        dayLabel: `Tgl ${Number(date.slice(8, 10))}`,
        amount,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 4);

    // 6-month trend
    const trendData: Array<{ month: string; masuk: number; keluar: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      let masuk = 0;
      let keluar = 0;
      for (const tx of data.transactions) {
        if (!tx.date.startsWith(ym)) continue;
        if (tx.type === "income") masuk += tx.amount;
        if (tx.type === "expense") keluar += tx.amount;
      }
      trendData.push({ month: formatShortMonth(ym), masuk, keluar });
    }

    // Detail breakdown
    const makanTotal =
      (catTotals["Makan & Ngopi"] || 0) +
      (catTotals["Minum"] || 0) +
      (catTotals["Es batu"] || 0);
    const healingTotal = (catTotals["Healing"] || 0) + (catTotals["Belanja"] || 0);
    const cicilanTotal = periodBills
      .filter((b) => b.kind === "Cicilan" || b.kind === "Utang")
      .reduce((s, b) => s + b.amount, 0);
    const cicilanRatio =
      periodIncome > 0 ? Math.round((cicilanTotal / periodIncome) * 100) : 0;

    return {
      totalWalletBalance,
      totalSavings,
      unpaidBills,
      safeMoney,
      safePerDay,
      periodIncome,
      periodExpense,
      catTotals,
      upcomingBills,
      l7StartIso,
      todayIso,
      last7Total,
      prev7Total,
      diff7,
      diff7Pct,
      dayBars,
      maxBar,
      topDates,
      trendData,
      makanTotal,
      healingTotal,
      cicilanRatio,
    };
  }, [data, period]);

  const selectedDayTxs = useMemo(() => {
    if (!selectedDay) return [];
    return data.transactions.filter(
      (tx) => tx.date === selectedDay && tx.type === "expense"
    );
  }, [data.transactions, selectedDay]);

  const handleAddLimit = (e: React.FormEvent) => {
    e.preventDefault();
    const limit = parseRupiahInput(newLimitInput);
    if (!limit || limit <= 0) return;
    const existing = data.limits.find((l) => l.category === newLimitCat);
    onSaveLimit({
      id: existing?.id || createId("lim"),
      category: newLimitCat,
      monthlyLimit: limit,
    });
    setNewLimitInput("");
  };

  return (
    <div className="space-y-3.5 pb-4">
      {/* Heads up! 7 hari ke depan */}
      {stats.upcomingBills.length > 0 && (
        <button
          type="button"
          onClick={() => onNavigate("tagihan")}
          className="block w-full rounded-[20px] border border-[var(--w-amber-border)] bg-[var(--w-amber-bg)] p-4 text-left transition-opacity hover:opacity-95"
        >
          <div className="mb-3 flex items-center gap-2 text-sm font-medium text-[var(--w-amber)]">
            <IconBell className="h-4.5 w-4.5" />
            <span>Heads up! 7 hari ke depan</span>
          </div>
          <div className="space-y-2.5">
            {stats.upcomingBills.slice(0, 4).map((bill) => (
              <div
                key={bill.id}
                className="flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-[14px] font-medium text-[var(--w-text)]">
                      {bill.title}
                    </span>
                    <span className="rounded-md border border-[var(--w-amber-border)] bg-black/15 px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--w-amber)]">
                      {bill.kind}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--w-muted)]">
                    {bill.daysLeft === 0
                      ? "Hari ini"
                      : bill.daysLeft < 0
                        ? `Lewat ${Math.abs(bill.daysLeft)} hr`
                        : `${bill.daysLeft} hr lagi`}{" "}
                    · {formatDateShort(bill.dueDate)}
                  </p>
                </div>
                <span className="font-mono text-sm font-medium tabular-nums text-[var(--w-rose)] whitespace-nowrap shrink-0">
                  {formatRupiah(bill.amount, hideBalances)}
                </span>
              </div>
            ))}
          </div>
        </button>
      )}

      {/* Hero Card: Sisa duit aman buat dipakai */}
      <div className="rounded-[22px] border border-[var(--w-border)] bg-[var(--w-surface)] p-5">
        <p className="text-sm text-[var(--w-muted)]">Sisa duit aman buat dipakai</p>
        <p className="mt-2 font-display text-[32px] font-semibold tracking-tight tabular-nums text-[var(--w-text)] leading-none">
          {formatRupiah(stats.safeMoney, hideBalances)}
        </p>

        <div className="mt-3.5">
          <span className="inline-flex items-center rounded-full bg-[var(--w-mint-soft)] px-3.5 py-1.5 text-xs font-medium tabular-nums text-[var(--w-mint)]">
            Jatah aman/hr: {formatRupiah(stats.safePerDay, hideBalances)} (
            {period.daysRemaining} hr lagi)
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowRealBreakdown((v) => !v)}
          className="mt-5 flex w-full items-center justify-between pt-1 text-xs text-[var(--w-muted)] transition-colors hover:text-[var(--w-text)]"
        >
          <span>Kepoin rincian saldo real</span>
          {showRealBreakdown ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>

        {showRealBreakdown && (
          <div className="mt-3 space-y-2 border-t border-[var(--w-border-soft)] pt-3 text-xs">
            <div className="flex justify-between">
              <span className="text-[var(--w-muted)]">Total saldo semua dompet</span>
              <span className="font-mono tabular-nums text-[var(--w-text)]">
                {formatRupiah(stats.totalWalletBalance, hideBalances)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--w-muted)]">Diparkir di tabungan</span>
              <span className="font-mono tabular-nums text-[var(--w-mint)]">
                -{formatRupiah(stats.totalSavings, hideBalances)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--w-muted)]">Tagihan belum lunas</span>
              <span className="font-mono tabular-nums text-[var(--w-amber)]">
                -{formatRupiah(stats.unpaidBills, hideBalances)}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* 3 Mini Stat Boxes: Masuk | Keluar | Belum lunas */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-[18px] border border-[var(--w-border)] bg-[var(--w-surface)] px-3.5 py-3.5">
          <p className="text-xs text-[var(--w-muted)]">Masuk</p>
          <p className="mt-1.5 truncate font-mono text-sm font-medium tabular-nums text-[var(--w-mint)] sm:text-[15px]">
            {formatRupiah(stats.periodIncome, hideBalances)}
          </p>
        </div>
        <div className="rounded-[18px] border border-[var(--w-border)] bg-[var(--w-surface)] px-3.5 py-3.5">
          <p className="text-xs text-[var(--w-muted)]">Keluar</p>
          <p className="mt-1.5 truncate font-mono text-sm font-medium tabular-nums text-[var(--w-rose)] sm:text-[15px]">
            {formatRupiah(stats.periodExpense, hideBalances)}
          </p>
        </div>
        <div className="rounded-[18px] border border-[var(--w-border)] bg-[var(--w-surface)] px-3.5 py-3.5">
          <p className="text-xs text-[var(--w-muted)]">Belum lunas</p>
          <p className="mt-1.5 truncate font-mono text-sm font-medium tabular-nums text-[var(--w-amber)] sm:text-[15px]">
            {formatRupiah(stats.unpaidBills, hideBalances)}
          </p>
        </div>
      </div>

      {/* Jajan 7 hari terakhir */}
      <div className="rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[15px] font-medium text-[var(--w-text)]">
              Jajan 7 hari terakhir
            </p>
            <p className="mt-0.5 text-xs text-[var(--w-muted)]">
              {formatDateShort(stats.l7StartIso)} – {formatDateShort(stats.todayIso)}
            </p>
          </div>
          <span className="font-mono text-base font-medium tabular-nums text-[var(--w-rose)] whitespace-nowrap">
            {formatRupiah(stats.last7Total, hideBalances)}
          </span>
        </div>
        <p
          className={`mt-2.5 text-xs ${
            stats.diff7 > 0 ? "text-[var(--w-rose)]" : "text-[var(--w-mint)]"
          }`}
        >
          {stats.diff7 >= 0 ? "Naik" : "Turun"}{" "}
          {formatRupiah(Math.abs(stats.diff7), hideBalances)} ({stats.diff7Pct}%)
          dibanding minggu lalu ({formatRupiah(stats.prev7Total, hideBalances)})
        </p>
      </div>

      {/* Pola jajan per tanggal */}
      <div className="rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-4">
        <button
          type="button"
          onClick={() => setShowPattern((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <div>
            <p className="text-[15px] font-medium text-[var(--w-text)]">
              Pola jajan per tanggal
            </p>
            <p className="mt-0.5 text-xs text-[var(--w-muted)]">
              Tap batang atau chip buat intip detailnya
            </p>
          </div>
          {showPattern ? (
            <ChevronUp className="h-4.5 w-4.5 text-[var(--w-muted)]" />
          ) : (
            <ChevronDown className="h-4.5 w-4.5 text-[var(--w-muted)]" />
          )}
        </button>

        {showPattern && (
          <div className="mt-4">
            <div className="grid grid-cols-11 items-end gap-1.5 px-1">
              {stats.dayBars.map((bar) => {
                const heightPct = bar.amount > 0 ? Math.max(12, Math.round((bar.amount / stats.maxBar) * 100)) : 0;
                const isSelected = selectedDay === bar.date;
                return (
                  <button
                    key={bar.date}
                    type="button"
                    onClick={() =>
                      setSelectedDay((prev) => (prev === bar.date ? null : bar.date))
                    }
                    className="group flex flex-col items-center gap-1.5"
                    title={`${formatDateShort(bar.date)}: ${formatRupiah(bar.amount, hideBalances)}`}
                  >
                    <div
                      className={`relative flex h-24 w-full items-end overflow-hidden rounded-md transition-colors ${
                        isSelected
                          ? "bg-[var(--w-mint-soft)] ring-1 ring-[var(--w-mint)]"
                          : "bg-[var(--w-surface-2)] group-hover:bg-[var(--w-border)]"
                      }`}
                    >
                      {bar.amount > 0 && (
                        <div
                          className="w-full rounded-t-sm bg-[var(--w-rose)]/80 transition-all"
                          style={{ height: `${heightPct}%` }}
                        />
                      )}
                    </div>
                    <span className="text-[11px] tabular-nums text-[var(--w-muted)]">
                      {bar.dayNum}
                    </span>
                  </button>
                );
              })}
            </div>

            {stats.topDates.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-xs text-[var(--w-muted)]">
                  Tanggal paling boros:
                </p>
                <div className="flex flex-wrap gap-2">
                  {stats.topDates.map((d) => {
                    const active = selectedDay === d.date;
                    return (
                      <button
                        key={d.date}
                        type="button"
                        onClick={() =>
                          setSelectedDay((prev) => (prev === d.date ? null : d.date))
                        }
                        className={`rounded-xl border px-3 py-1.5 text-xs tabular-nums transition-colors ${
                          active
                            ? "border-[var(--w-mint)] bg-[var(--w-mint-soft)] text-[var(--w-mint)]"
                            : "border-[var(--w-border)] bg-transparent text-[var(--w-text)] hover:bg-[var(--w-surface-2)]"
                        }`}
                      >
                        {d.dayLabel} ·{" "}
                        {hideBalances ? "••••" : formatCompactRupiah(d.amount)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {selectedDay && (
              <div className="mt-4 rounded-xl border border-[var(--w-border-soft)] bg-[var(--w-bg)]/60 p-3">
                <p className="mb-2 text-xs font-medium text-[var(--w-text)]">
                  Pengeluaran {formatDateShort(selectedDay)}
                </p>
                {selectedDayTxs.length === 0 ? (
                  <p className="text-xs text-[var(--w-muted)]">
                    Tidak ada pengeluaran di tanggal ini.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {selectedDayTxs.map((tx) => (
                      <li
                        key={tx.id}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="text-[var(--w-text)]">
                          {tx.title}{" "}
                          <span className="text-[var(--w-muted)]">· {tx.category}</span>
                        </span>
                        <span className="font-mono tabular-nums text-[var(--w-rose)]">
                          {formatRupiah(tx.amount, hideBalances)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Collapsible: Intip detailnya */}
      <div className="rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-4">
        <button
          type="button"
          onClick={() => setShowDetail((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <div>
            <p className="text-[15px] font-medium text-[var(--w-text)]">
              Intip detailnya
            </p>
            <p className="mt-0.5 text-xs text-[var(--w-muted)]">
              Jatah makan, healing, darurat & rasio cicilan
            </p>
          </div>
          {showDetail ? (
            <ChevronUp className="h-4.5 w-4.5 text-[var(--w-muted)]" />
          ) : (
            <ChevronDown className="h-4.5 w-4.5 text-[var(--w-muted)]" />
          )}
        </button>

        {showDetail && (
          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[var(--w-border-soft)] pt-4">
            <div className="rounded-xl bg-[var(--w-surface-2)] p-3">
              <p className="text-[11px] text-[var(--w-muted)]">Makan & Minum</p>
              <p className="mt-1 font-mono text-sm font-medium tabular-nums text-[var(--w-text)]">
                {formatRupiah(stats.makanTotal, hideBalances)}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--w-surface-2)] p-3">
              <p className="text-[11px] text-[var(--w-muted)]">Healing & Belanja</p>
              <p className="mt-1 font-mono text-sm font-medium tabular-nums text-[var(--w-text)]">
                {formatRupiah(stats.healingTotal, hideBalances)}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--w-surface-2)] p-3">
              <p className="text-[11px] text-[var(--w-muted)]">Dana Darurat / Tabungan</p>
              <p className="mt-1 font-mono text-sm font-medium tabular-nums text-[var(--w-mint)]">
                {formatRupiah(stats.totalSavings, hideBalances)}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--w-surface-2)] p-3">
              <p className="text-[11px] text-[var(--w-muted)]">Rasio Cicilan & Utang</p>
              <p
                className={`mt-1 font-mono text-sm font-medium tabular-nums ${
                  stats.cicilanRatio > 30 ? "text-[var(--w-amber)]" : "text-[var(--w-mint)]"
                }`}
              >
                {stats.cicilanRatio}% dari masuk
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Collapsible: Limit jajan per kategori */}
      <div className="rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-4">
        <button
          type="button"
          onClick={() => setShowLimits((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <div>
            <p className="text-[15px] font-medium text-[var(--w-text)]">
              Limit jajan per kategori
            </p>
            <p className="mt-0.5 text-xs text-[var(--w-muted)]">
              {data.limits.length} limit lagi aktif
            </p>
          </div>
          {showLimits ? (
            <ChevronUp className="h-4.5 w-4.5 text-[var(--w-muted)]" />
          ) : (
            <ChevronDown className="h-4.5 w-4.5 text-[var(--w-muted)]" />
          )}
        </button>

        {showLimits && (
          <div className="mt-4 space-y-3 border-t border-[var(--w-border-soft)] pt-4">
            {data.limits.map((lim) => {
              const spent = stats.catTotals[lim.category] || 0;
              const pct = lim.monthlyLimit > 0 ? Math.round((spent / lim.monthlyLimit) * 100) : 0;
              return (
                <div key={lim.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--w-text)]">{lim.category}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono tabular-nums text-[var(--w-muted)]">
                        {formatRupiah(spent, hideBalances)} /{" "}
                        {formatRupiah(lim.monthlyLimit, hideBalances)} ({pct}%)
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteLimit(lim.id)}
                        aria-label={`Hapus limit ${lim.category}`}
                        className="text-[var(--w-rose)] hover:opacity-80"
                      >
                        <IconTrash className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--w-surface-2)]">
                    <div
                      className={`h-full rounded-full ${
                        pct > 100
                          ? "bg-[var(--w-rose)]"
                          : pct >= 80
                            ? "bg-[var(--w-amber)]"
                            : "bg-[var(--w-mint)]"
                      }`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}

            <form onSubmit={handleAddLimit} className="flex flex-wrap gap-2 pt-2">
              <select
                value={newLimitCat}
                onChange={(e) => setNewLimitCat(e.target.value)}
                className="flex-1 rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3 py-2 text-xs text-[var(--w-text)] outline-none"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                inputMode="numeric"
                value={
                  newLimitInput
                    ? new Intl.NumberFormat("id-ID").format(parseRupiahInput(newLimitInput))
                    : ""
                }
                onChange={(e) => setNewLimitInput(e.target.value)}
                placeholder="Batas Rp"
                className="w-32 rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3 py-2 font-mono text-xs tabular-nums text-[var(--w-text)] outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-[var(--w-mint-btn)] px-3 py-2 text-xs font-medium text-[var(--w-mint-btn-text)]"
              >
                <Plus className="h-3.5 w-3.5" />
                Simpan
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Collapsible: Cek tren 6 bulan */}
      <div className="rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-4">
        <button
          type="button"
          onClick={() => setShowTrend((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <div>
            <p className="text-[15px] font-medium text-[var(--w-text)]">
              Cek tren 6 bulan
            </p>
            <p className="mt-0.5 text-xs text-[var(--w-muted)]">
              Masuk vs keluar selama 6 bulan terakhir
            </p>
          </div>
          {showTrend ? (
            <ChevronUp className="h-4.5 w-4.5 text-[var(--w-muted)]" />
          ) : (
            <ChevronDown className="h-4.5 w-4.5 text-[var(--w-muted)]" />
          )}
        </button>

        {showTrend && (
          <div className="mt-4 h-52 w-full border-t border-[var(--w-border-soft)] pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--w-border-soft)" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 11, fill: "var(--w-muted)" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "var(--w-muted)" }}
                  axisLine={false}
                  tickLine={false}
                  width={44}
                  tickFormatter={(v) => (hideBalances ? "•" : formatCompactRupiah(Number(v)))}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--w-surface)",
                    borderColor: "var(--w-border)",
                    borderRadius: "12px",
                    fontSize: "12px",
                  }}
                  formatter={(v: unknown, name: unknown) => [
                    formatRupiah(Number(v) || 0, hideBalances),
                    name === "masuk" ? "Masuk" : "Keluar",
                  ]}
                />
                <Bar dataKey="masuk" fill="#8DCBA3" radius={[4, 4, 0, 0]} maxBarSize={20} />
                <Bar dataKey="keluar" fill="#E3829A" radius={[4, 4, 0, 0]} maxBarSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}

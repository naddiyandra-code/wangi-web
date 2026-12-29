import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Search,
} from "lucide-react";
import { IconBolt, IconPencil, IconTrash } from "./WangiIcons";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  type QuickPreset,
  type RecurringTx,
  type Transaction,
  type WangiData,
} from "../types";
import {
  createId,
  formatDateShort,
  formatRupiah,
  formatRupiahSigned,
  getNowTime,
  getTodayIso,
  isDateInPeriod,
  parseRupiahInput,
  type PeriodRange,
} from "../lib/format";

interface CatatViewProps {
  data: WangiData;
  period: PeriodRange;
  hideBalances: boolean;
  onQuickLog: (preset: QuickPreset) => void;
  onEditTx: (tx: Transaction) => void;
  onDeleteTx: (id: string) => void;
  onSaveRecurring: (item: RecurringTx) => void;
  onDeleteRecurring: (id: string) => void;
  onRunRecurring: (item: RecurringTx) => void;
}

export function CatatView({
  data,
  period,
  hideBalances,
  onQuickLog,
  onEditTx,
  onDeleteTx,
  onSaveRecurring,
  onDeleteRecurring,
  onRunRecurring,
}: CatatViewProps) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "expense" | "income">("all");
  const [categoryFilter, setCategoryFilter] = useState("Semua");
  const [viaFilter, setViaFilter] = useState("Semua");
  const [walletFilter, setWalletFilter] = useState("Semua");
  const [showRecurring, setShowRecurring] = useState(false);

  const [recTitle, setRecTitle] = useState("");
  const [recAmount, setRecAmount] = useState("");
  const [recType, setRecType] = useState<"expense" | "income">("expense");

  const walletMap = useMemo(
    () => new Map(data.wallets.map((w) => [w.id, w.name])),
    [data.wallets]
  );

  const categories = useMemo(() => {
    const set = new Set<string>([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]);
    for (const tx of data.transactions) if (tx.category) set.add(tx.category);
    return Array.from(set);
  }, [data.transactions]);

  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = data.transactions
      .filter((tx) => {
        if (!isDateInPeriod(tx.date, period)) return false;
        if (typeFilter !== "all" && tx.type !== typeFilter) return false;
        if (categoryFilter !== "Semua" && tx.category !== categoryFilter) return false;
        if (viaFilter !== "Semua" && (tx.paymentMethod || "") !== viaFilter) return false;
        if (walletFilter !== "Semua" && tx.walletId !== walletFilter) return false;
        if (q) {
          const hay = `${tx.title} ${tx.category} ${tx.paymentMethod || ""} ${
            walletMap.get(tx.walletId) || ""
          } ${tx.notes || ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          b.date.localeCompare(a.date) ||
          (b.time || "").localeCompare(a.time || "") ||
          b.createdAt.localeCompare(a.createdAt)
      );

    const map = new Map<string, { date: string; totalOut: number; items: Transaction[] }>();
    for (const tx of list) {
      if (!map.has(tx.date)) {
        map.set(tx.date, { date: tx.date, totalOut: 0, items: [] });
      }
      const entry = map.get(tx.date)!;
      entry.items.push(tx);
      if (tx.type === "expense") entry.totalOut += tx.amount;
    }
    return Array.from(map.values());
  }, [data.transactions, period, search, typeFilter, categoryFilter, viaFilter, walletFilter, walletMap]);

  const handleAddRecurring = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseRupiahInput(recAmount);
    if (!recTitle.trim() || !amt) return;
    onSaveRecurring({
      id: createId("recx"),
      title: recTitle.trim(),
      amount: amt,
      type: recType,
      category: recType === "income" ? "Gaji" : "Tagihan",
      paymentMethod: "Transfer Bank",
      walletId: data.wallets[0]?.id || "",
      dayOfMonth: Number(getTodayIso().slice(8, 10)),
      active: true,
    });
    setRecTitle("");
    setRecAmount("");
  };

  return (
    <div className="space-y-3.5 pb-4">
      {/* Catat kilat */}
      {data.quickPresets.length > 0 && (
        <div className="rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-4">
          <div className="mb-3 flex items-center gap-2 text-sm text-[var(--w-text)]">
            <IconBolt className="h-4 w-4 text-[var(--w-mint)]" />
            <span>Catat kilat</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {data.quickPresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onQuickLog(preset)}
                className="inline-flex items-center gap-1.5 rounded-2xl border border-[var(--w-border)] bg-[var(--w-bg)]/50 px-3.5 py-2.5 text-xs font-medium text-[var(--w-text)] transition-colors hover:border-[var(--w-mint)] active:scale-95"
              >
                <span>{preset.label}</span>
                <span className="font-mono tabular-nums text-[var(--w-rose)]">
                  {formatRupiah(preset.amount, hideBalances)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Transaksi rutin */}
      <div className="rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-4">
        <button
          type="button"
          onClick={() => setShowRecurring((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <div>
            <p className="text-[15px] font-medium text-[var(--w-text)]">
              Transaksi rutin ({data.recurring.length})
            </p>
            <p className="mt-0.5 text-xs text-[var(--w-muted)]">
              Auto-catat tiap bulan (gaji, uang saku, langganan)
            </p>
          </div>
          {showRecurring ? (
            <ChevronUp className="h-4.5 w-4.5 text-[var(--w-muted)]" />
          ) : (
            <ChevronDown className="h-4.5 w-4.5 text-[var(--w-muted)]" />
          )}
        </button>

        {showRecurring && (
          <div className="mt-4 space-y-3 border-t border-[var(--w-border-soft)] pt-4">
            {data.recurring.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-[var(--w-bg)] px-3 py-2.5 text-xs"
              >
                <div>
                  <p className="font-medium text-[var(--w-text)]">{r.title}</p>
                  <p className="text-[var(--w-muted)]">
                    {r.type === "income" ? "Masuk" : "Keluar"} ·{" "}
                    {formatRupiah(r.amount, hideBalances)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onRunRecurring(r)}
                    className="rounded-full bg-[var(--w-mint-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--w-mint)]"
                  >
                    Catat ({getNowTime()})
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteRecurring(r.id)}
                    className="text-[var(--w-rose)]"
                  >
                    <IconTrash className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}

            <form onSubmit={handleAddRecurring} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                type="text"
                value={recTitle}
                onChange={(e) => setRecTitle(e.target.value)}
                placeholder="Nama rutin (misal: Netflix)"
                className="rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3 py-2 text-xs text-[var(--w-text)] outline-none"
              />
              <input
                type="text"
                inputMode="numeric"
                value={
                  recAmount
                    ? new Intl.NumberFormat("id-ID").format(parseRupiahInput(recAmount))
                    : ""
                }
                onChange={(e) => setRecAmount(e.target.value)}
                placeholder="Nominal Rp"
                className="rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3 py-2 font-mono text-xs tabular-nums text-[var(--w-text)] outline-none"
              />
              <div className="flex gap-2">
                <select
                  value={recType}
                  onChange={(e) => setRecType(e.target.value as "expense" | "income")}
                  className="flex-1 rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-2 py-2 text-xs text-[var(--w-text)]"
                >
                  <option value="expense">Keluar</option>
                  <option value="income">Masuk</option>
                </select>
                <button
                  type="submit"
                  className="rounded-xl bg-[var(--w-mint-btn)] px-3 py-2 text-xs font-medium text-[var(--w-mint-btn-text)]"
                >
                  Tambah
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Filter Card */}
      <div className="space-y-3 rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-[var(--w-muted)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari jajan, kategori, metode..."
            className="w-full rounded-2xl border border-[var(--w-border)] bg-transparent py-2.5 pl-10 pr-4 text-sm text-[var(--w-text)] placeholder:text-[var(--w-muted)] outline-none focus:border-[var(--w-mint)]"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "all", label: "Semua" },
              { id: "expense", label: "Keluar" },
              { id: "income", label: "Masuk" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTypeFilter(opt.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                typeFilter === opt.id
                  ? "bg-[var(--w-mint-soft)] text-[var(--w-mint)]"
                  : "border border-[var(--w-border)] text-[var(--w-muted)] hover:text-[var(--w-text)]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="relative">
            <span className="pointer-events-none absolute -top-2 left-3 bg-[var(--w-surface)] px-1 text-[10.5px] text-[var(--w-muted)]">
              Kategori
            </span>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full rounded-xl border border-[var(--w-border)] bg-transparent px-3 py-2.5 text-sm text-[var(--w-text)] outline-none"
            >
              <option value="Semua" className="bg-[var(--w-surface)]">Semua</option>
              {categories.map((c) => (
                <option key={c} value={c} className="bg-[var(--w-surface)]">
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="relative">
            <span className="pointer-events-none absolute -top-2 left-3 bg-[var(--w-surface)] px-1 text-[10.5px] text-[var(--w-muted)]">
              Via
            </span>
            <select
              value={viaFilter}
              onChange={(e) => setViaFilter(e.target.value)}
              className="w-full rounded-xl border border-[var(--w-border)] bg-transparent px-3 py-2.5 text-sm text-[var(--w-text)] outline-none"
            >
              <option value="Semua" className="bg-[var(--w-surface)]">Semua</option>
              {PAYMENT_METHODS.filter((m) => m !== "Belum dipilih").map((m) => (
                <option key={m} value={m} className="bg-[var(--w-surface)]">
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="relative pt-1">
          <span className="pointer-events-none absolute -top-1 left-3 bg-[var(--w-surface)] px-1 text-[10.5px] text-[var(--w-muted)]">
            Dompet
          </span>
          <select
            value={walletFilter}
            onChange={(e) => setWalletFilter(e.target.value)}
            className="w-full rounded-xl border border-[var(--w-border)] bg-transparent px-3 py-2.5 text-sm text-[var(--w-text)] outline-none"
          >
            <option value="Semua" className="bg-[var(--w-surface)]">Semua</option>
            {data.wallets.map((w) => (
              <option key={w.id} value={w.id} className="bg-[var(--w-surface)]">
                {w.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Grouped Transaction List */}
      {grouped.length === 0 ? (
        <div className="rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] px-5 py-12 text-center">
          <p className="text-sm font-medium text-[var(--w-text)]">
            Belum ada catatan di periode ini
          </p>
          <p className="mt-1 text-xs text-[var(--w-muted)]">
            Tap tombol + di kanan bawah atau Catat kilat di atas.
          </p>
        </div>
      ) : (
        <div className="space-y-4 pt-1">
          {grouped.map((group) => (
            <div key={group.date} className="space-y-2.5">
              <div className="flex items-center justify-between px-1 text-xs">
                <span className="font-medium text-[var(--w-text)]">
                  {formatDateShort(group.date)}
                </span>
                <span className="font-mono tabular-nums text-[var(--w-rose)]">
                  Keluar: {formatRupiah(group.totalOut, hideBalances)}
                </span>
              </div>

              {group.items.map((tx) => {
                const walletName = walletMap.get(tx.walletId) || "-";
                const meta = [
                  tx.category,
                  tx.paymentMethod && tx.paymentMethod !== "Belum dipilih"
                    ? tx.paymentMethod
                    : null,
                  walletName,
                  tx.time || null,
                ]
                  .filter(Boolean)
                  .join(" · ");

                return (
                  <div
                    key={tx.id}
                    className="rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[15px] font-medium text-[var(--w-text)]">
                            {tx.title}
                          </span>
                          {tx.tag && (
                            <span className="rounded-md bg-[var(--w-mint-soft)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--w-mint)]">
                              {tx.tag}
                            </span>
                          )}
                          {tx.source === "receipt_scan" && (
                            <span className="rounded-md bg-[var(--w-mint-soft)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--w-mint)]">
                              struk
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-[var(--w-muted)]">{meta}</p>
                        {tx.notes && (
                          <p className="mt-1 text-xs text-[var(--w-muted)]/80">
                            {tx.notes}
                          </p>
                        )}
                      </div>
                      <span
                        className={`font-mono text-sm font-medium tabular-nums whitespace-nowrap shrink-0 ${
                          tx.type === "income"
                            ? "text-[var(--w-mint)]"
                            : tx.type === "expense"
                              ? "text-[var(--w-rose)]"
                              : "text-[var(--w-text)]"
                        }`}
                      >
                        {formatRupiahSigned(tx.amount, tx.type, hideBalances)}
                      </span>
                    </div>

                    <div className="mt-3 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => onEditTx(tx)}
                        aria-label={`Edit ${tx.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--w-muted)] hover:bg-[var(--w-surface-2)] hover:text-[var(--w-text)]"
                      >
                        <IconPencil className="h-4.5 w-4.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTx(tx.id)}
                        aria-label={`Hapus ${tx.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--w-rose)] hover:bg-[var(--w-rose-bg)]"
                      >
                        <IconTrash className="h-4.5 w-4.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Search,
  Undo2,
} from "lucide-react";
import { IconCalendar, IconTrash } from "./WangiIcons";
import type { BillItem, WangiData } from "../types";
import {
  createId,
  formatDateShort,
  formatRupiah,
  getTodayIso,
  isDateInPeriod,
  parseRupiahInput,
  type PeriodRange,
} from "../lib/format";
import { exportBillsIcs } from "../lib/storage";

interface TagihanViewProps {
  data: WangiData;
  period: PeriodRange;
  hideBalances: boolean;
  onSaveBill: (bill: BillItem) => void;
  onDeleteBill: (id: string) => void;
  onTogglePaid: (bill: BillItem) => void;
}

export function TagihanView({
  data,
  period,
  hideBalances,
  onSaveBill,
  onDeleteBill,
  onTogglePaid,
}: TagihanViewProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "unpaid" | "paid">("all");

  // Add bill form
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<"Tagihan" | "Utang" | "Cicilan">("Tagihan");
  const [amountInput, setAmountInput] = useState("");
  const [dueDate, setDueDate] = useState(getTodayIso());

  // Calculator state
  const [calcPrincipal, setCalcPrincipal] = useState("5000000");
  const [calcRate, setCalcRate] = useState("12");
  const [calcTenor, setCalcTenor] = useState("12");
  const [calcMethod, setCalcMethod] = useState<"flat" | "anuitas">("flat");

  const periodBills = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.bills
      .filter((b) => {
        if (!isDateInPeriod(b.dueDate, period)) return false;
        if (statusFilter === "unpaid" && b.paid) return false;
        if (statusFilter === "paid" && !b.paid) return false;
        if (q && !`${b.title} ${b.kind}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => Number(a.paid) - Number(b.paid) || a.dueDate.localeCompare(b.dueDate));
  }, [data.bills, period, search, statusFilter]);

  const totals = useMemo(() => {
    const allInPeriod = data.bills.filter((b) => isDateInPeriod(b.dueDate, period));
    const unpaid = allInPeriod.filter((b) => !b.paid).reduce((s, b) => s + b.amount, 0);
    const paid = allInPeriod.filter((b) => b.paid).reduce((s, b) => s + b.amount, 0);
    return { unpaid, paid, allInPeriod };
  }, [data.bills, period]);

  const calcResult = useMemo(() => {
    const p = parseRupiahInput(calcPrincipal);
    const annualRate = Math.max(0, Number(calcRate) || 0) / 100;
    const n = Math.max(1, Math.round(Number(calcTenor) || 1));

    if (calcMethod === "flat") {
      const totalInterest = p * annualRate * (n / 12);
      const totalPay = p + totalInterest;
      return {
        monthly: totalPay / n,
        totalInterest,
        totalPay,
      };
    }

    const r = annualRate / 12;
    if (r === 0) {
      return { monthly: p / n, totalInterest: 0, totalPay: p };
    }
    const monthly = (p * r) / (1 - Math.pow(1 + r, -n));
    const totalPay = monthly * n;
    return {
      monthly,
      totalInterest: totalPay - p,
      totalPay,
    };
  }, [calcPrincipal, calcRate, calcTenor, calcMethod]);

  const handleAddBill = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseRupiahInput(amountInput);
    if (!title.trim() || !amt) return;
    onSaveBill({
      id: createId("bill"),
      title: title.trim(),
      kind,
      amount: amt,
      dueDate: dueDate || getTodayIso(),
      paid: false,
    });
    setTitle("");
    setAmountInput("");
    setAddOpen(false);
  };

  return (
    <div className="space-y-3.5 pb-4">
      {/* Summary Header Card with .ics Export */}
      <div className="flex items-center justify-between gap-3 rounded-[22px] border border-[var(--w-border)] bg-[var(--w-surface)] p-5">
        <div className="min-w-0">
          <h2 className="text-[15px] font-medium text-[var(--w-text)]">
            Tagihan & cicilan periode ini
          </h2>
          <p className="mt-1 text-xs tabular-nums text-[var(--w-muted)]">
            Belum lunas: {formatRupiah(totals.unpaid, hideBalances)} · Lunas:{" "}
            {formatRupiah(totals.paid, hideBalances)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => exportBillsIcs(totals.allInPeriod)}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--w-border)] bg-transparent px-4 py-2 text-xs font-medium text-[var(--w-mint)] transition-colors hover:bg-[var(--w-surface-2)] whitespace-nowrap shrink-0"
        >
          <IconCalendar className="h-4 w-4" />
          .ics
        </button>
      </div>

      {/* Collapsible Tambah tagihan / cicilan */}
      <div className="rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-4">
        <button
          type="button"
          onClick={() => setAddOpen((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <div>
            <p className="text-[15px] font-medium text-[var(--w-text)]">
              Tambah tagihan / cicilan
            </p>
            <p className="mt-0.5 text-xs text-[var(--w-muted)]">
              Tagihan bulanan, cicilan, atau utang biar gak kelewat
            </p>
          </div>
          {addOpen ? (
            <ChevronUp className="h-4.5 w-4.5 text-[var(--w-muted)]" />
          ) : (
            <ChevronDown className="h-4.5 w-4.5 text-[var(--w-muted)]" />
          )}
        </button>

        {addOpen && (
          <form
            onSubmit={handleAddBill}
            className="mt-4 space-y-3 border-t border-[var(--w-border-soft)] pt-4"
          >
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Nama tagihan / cicilan / utang"
              className="w-full rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3.5 py-2.5 text-sm text-[var(--w-text)] outline-none"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as "Tagihan" | "Utang" | "Cicilan")}
                className="rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-2.5 py-2.5 text-xs text-[var(--w-text)] outline-none"
              >
                <option value="Tagihan">Tagihan</option>
                <option value="Utang">Utang</option>
                <option value="Cicilan">Cicilan</option>
              </select>
              <input
                type="text"
                inputMode="numeric"
                value={
                  amountInput
                    ? new Intl.NumberFormat("id-ID").format(parseRupiahInput(amountInput))
                    : ""
                }
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="Nominal"
                className="rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3 py-2.5 font-mono text-xs tabular-nums text-[var(--w-text)] outline-none"
              />
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-2 py-2.5 text-xs tabular-nums text-[var(--w-text)] outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-full bg-[var(--w-mint-btn)] py-2.5 text-sm font-medium text-[var(--w-mint-btn-text)]"
            >
              Simpan tagihan
            </button>
          </form>
        )}
      </div>

      {/* Collapsible Kalkulator cicilan */}
      <div className="rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-4">
        <button
          type="button"
          onClick={() => setCalcOpen((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <div>
            <p className="text-[15px] font-medium text-[var(--w-text)]">
              Kalkulator cicilan
            </p>
            <p className="mt-0.5 text-xs text-[var(--w-muted)]">
              Cek dulu bunga flat atau anuitas sebelum checkout
            </p>
          </div>
          {calcOpen ? (
            <ChevronUp className="h-4.5 w-4.5 text-[var(--w-muted)]" />
          ) : (
            <ChevronDown className="h-4.5 w-4.5 text-[var(--w-muted)]" />
          )}
        </button>

        {calcOpen && (
          <div className="mt-4 space-y-3 border-t border-[var(--w-border-soft)] pt-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCalcMethod("flat")}
                className={`rounded-full py-1.5 text-xs font-medium ${
                  calcMethod === "flat"
                    ? "bg-[var(--w-mint-soft)] text-[var(--w-mint)]"
                    : "border border-[var(--w-border)] text-[var(--w-muted)]"
                }`}
              >
                Bunga Flat
              </button>
              <button
                type="button"
                onClick={() => setCalcMethod("anuitas")}
                className={`rounded-full py-1.5 text-xs font-medium ${
                  calcMethod === "anuitas"
                    ? "bg-[var(--w-mint-soft)] text-[var(--w-mint)]"
                    : "border border-[var(--w-border)] text-[var(--w-muted)]"
                }`}
              >
                Bunga Anuitas
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[10.5px] text-[var(--w-muted)]">
                  Pokok (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={new Intl.NumberFormat("id-ID").format(parseRupiahInput(calcPrincipal))}
                  onChange={(e) => setCalcPrincipal(e.target.value)}
                  className="w-full rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-2.5 py-2 font-mono text-xs tabular-nums text-[var(--w-text)] outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10.5px] text-[var(--w-muted)]">
                  Bunga (%/thn)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={calcRate}
                  onChange={(e) => setCalcRate(e.target.value)}
                  className="w-full rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-2.5 py-2 font-mono text-xs tabular-nums text-[var(--w-text)] outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10.5px] text-[var(--w-muted)]">
                  Tenor (bln)
                </label>
                <input
                  type="number"
                  min="1"
                  value={calcTenor}
                  onChange={(e) => setCalcTenor(e.target.value)}
                  className="w-full rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-2.5 py-2 font-mono text-xs tabular-nums text-[var(--w-text)] outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-[var(--w-bg)] p-3 text-xs">
              <div>
                <p className="text-[10.5px] text-[var(--w-muted)]">Cicilan/bln</p>
                <p className="mt-0.5 font-mono font-semibold tabular-nums text-[var(--w-mint)]">
                  {formatRupiah(calcResult.monthly)}
                </p>
              </div>
              <div>
                <p className="text-[10.5px] text-[var(--w-muted)]">Total bunga</p>
                <p className="mt-0.5 font-mono font-semibold tabular-nums text-[var(--w-amber)]">
                  {formatRupiah(calcResult.totalInterest)}
                </p>
              </div>
              <div>
                <p className="text-[10.5px] text-[var(--w-muted)]">Total bayar</p>
                <p className="mt-0.5 font-mono font-semibold tabular-nums text-[var(--w-text)]">
                  {formatRupiah(calcResult.totalPay)}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Search & Status Filters */}
      <div className="space-y-3 rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-[var(--w-muted)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari tagihan, cicilan, utang..."
            className="w-full rounded-2xl border border-[var(--w-border)] bg-transparent py-2.5 pl-10 pr-4 text-sm text-[var(--w-text)] placeholder:text-[var(--w-muted)] outline-none focus:border-[var(--w-mint)]"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "all", label: "Semua" },
              { id: "unpaid", label: "Belum lunas" },
              { id: "paid", label: "Lunas" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStatusFilter(opt.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === opt.id
                  ? "bg-[var(--w-mint-soft)] text-[var(--w-mint)]"
                  : "border border-[var(--w-border)] text-[var(--w-muted)]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Bill Cards */}
      {periodBills.length === 0 ? (
        <div className="rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] px-5 py-12 text-center text-sm text-[var(--w-muted)]">
          Tidak ada tagihan atau cicilan di periode ini.
        </div>
      ) : (
        <div className="space-y-3">
          {periodBills.map((bill) => {
            const isExpanded = expandedId === bill.id;
            return (
              <div
                key={bill.id}
                className="rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[15px] font-medium text-[var(--w-text)]">
                        {bill.title}
                      </span>
                      <span className="rounded-md bg-[var(--w-surface-2)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--w-muted)]">
                        {bill.kind}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--w-muted)]">
                      Jatuh tempo: {formatDateShort(bill.dueDate)}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span className="font-mono text-sm font-medium tabular-nums text-[var(--w-mint)]">
                      {formatRupiah(bill.amount, hideBalances)}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10.5px] font-medium ${
                        bill.paid
                          ? "bg-[var(--w-mint-soft)] text-[var(--w-mint)]"
                          : "bg-[var(--w-amber-bg)] text-[var(--w-amber)]"
                      }`}
                    >
                      {bill.paid ? "Lunas!" : "Belum lunas"}
                    </span>
                  </div>
                </div>

                {/* Collapsible Atur bulan ini */}
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : bill.id)}
                  className="mt-3.5 flex w-full items-center justify-between rounded-xl bg-[var(--w-bg)]/50 px-3.5 py-2.5 text-xs text-[var(--w-text)]"
                >
                  <span>Atur bulan ini</span>
                  {isExpanded ? (
                    <ChevronUp className="h-4 w-4 text-[var(--w-muted)]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-[var(--w-muted)]" />
                  )}
                </button>

                {isExpanded && (
                  <div className="mt-2.5 grid grid-cols-1 gap-2 rounded-xl border border-[var(--w-border-soft)] bg-[var(--w-bg)]/40 p-3 sm:grid-cols-3">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={new Intl.NumberFormat("id-ID").format(bill.amount)}
                      onChange={(e) =>
                        onSaveBill({ ...bill, amount: parseRupiahInput(e.target.value) })
                      }
                      aria-label="Ubah nominal tagihan"
                      className="rounded-lg border border-[var(--w-border)] bg-[var(--w-surface)] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[var(--w-text)] outline-none"
                    />
                    <input
                      type="date"
                      value={bill.dueDate}
                      onChange={(e) => onSaveBill({ ...bill, dueDate: e.target.value })}
                      aria-label="Ubah tanggal jatuh tempo"
                      className="rounded-lg border border-[var(--w-border)] bg-[var(--w-surface)] px-2.5 py-1.5 text-xs tabular-nums text-[var(--w-text)] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => onDeleteBill(bill.id)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--w-rose)]/40 px-2.5 py-1.5 text-xs font-medium text-[var(--w-rose)] hover:bg-[var(--w-rose-bg)]"
                    >
                      <IconTrash className="h-4 w-4" />
                      Hapus
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onTogglePaid(bill)}
                  className={`mt-3 flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-sm font-medium transition-colors ${
                    bill.paid
                      ? "border border-[var(--w-border)] bg-transparent text-[var(--w-text)] hover:bg-[var(--w-surface-2)]"
                      : "bg-[var(--w-mint-btn)] text-[var(--w-mint-btn-text)] hover:opacity-95"
                  }`}
                >
                  {bill.paid ? (
                    <>
                      <Undo2 className="h-4 w-4" />
                      Batalin lunas
                    </>
                  ) : (
                    "Tandai lunas"
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

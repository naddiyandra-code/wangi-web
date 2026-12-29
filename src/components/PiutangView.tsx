import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Undo2,
  X,
} from "lucide-react";
import { IconHandshake, IconPencil, IconTrash } from "./WangiIcons";
import type { ReceivableItem, WangiData } from "../types";
import {
  createId,
  formatDateShort,
  formatMonthYear,
  formatRupiah,
  getTodayIso,
  parseRupiahInput,
} from "../lib/format";

interface PiutangViewProps {
  data: WangiData;
  hideBalances: boolean;
  onSaveReceivable: (item: ReceivableItem) => void;
  onDeleteReceivable: (id: string) => void;
}

export function PiutangView({
  data,
  hideBalances,
  onSaveReceivable,
  onDeleteReceivable,
}: PiutangViewProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [person, setPerson] = useState("");
  const [totalInput, setTotalInput] = useState("");
  const [lentDate, setLentDate] = useState(getTodayIso());
  const [dueDate, setDueDate] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [repayItem, setRepayItem] = useState<ReceivableItem | null>(null);
  const [repayInput, setRepayInput] = useState("");

  const [editItem, setEditItem] = useState<ReceivableItem | null>(null);
  const [editPerson, setEditPerson] = useState("");
  const [editTotal, setEditTotal] = useState("");
  const [editDue, setEditDue] = useState("");

  const totals = useMemo(() => {
    const remaining = data.receivables.reduce(
      (sum, r) => sum + Math.max(0, r.totalAmount - r.paidAmount),
      0
    );
    const returned = data.receivables.reduce((sum, r) => sum + r.paidAmount, 0);
    return { remaining, returned };
  }, [data.receivables]);

  const estimatePayoff = (r: ReceivableItem): string | null => {
    const remaining = r.totalAmount - r.paidAmount;
    if (remaining <= 0 || r.paidAmount <= 0 || r.repayments.length === 0) return null;
    const avg = r.paidAmount / r.repayments.length;
    const monthsLeft = Math.max(1, Math.ceil(remaining / avg));
    const est = new Date();
    est.setMonth(est.getMonth() + monthsLeft);
    return `${formatMonthYear(est.getFullYear(), est.getMonth())} (${monthsLeft} bln)`;
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const total = parseRupiahInput(totalInput);
    if (!person.trim() || !total) return;
    onSaveReceivable({
      id: createId("rec"),
      person: person.trim(),
      totalAmount: total,
      paidAmount: 0,
      lentDate: lentDate || getTodayIso(),
      dueDate: dueDate || undefined,
      repayments: [],
    });
    setPerson("");
    setTotalInput("");
    setDueDate("");
    setAddOpen(false);
  };

  const handleRepay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!repayItem) return;
    const amt = parseRupiahInput(repayInput);
    if (!amt || amt <= 0) return;
    const nextPaid = Math.min(repayItem.totalAmount, repayItem.paidAmount + amt);
    const actualAdded = nextPaid - repayItem.paidAmount;
    if (actualAdded <= 0) {
      setRepayItem(null);
      return;
    }
    onSaveReceivable({
      ...repayItem,
      paidAmount: nextPaid,
      repayments: [
        ...repayItem.repayments,
        { id: createId("rp"), amount: actualAdded, date: getTodayIso() },
      ],
    });
    setRepayItem(null);
    setRepayInput("");
  };

  const handleUndoLast = (item: ReceivableItem) => {
    if (item.repayments.length === 0) return;
    const last = item.repayments[item.repayments.length - 1];
    onSaveReceivable({
      ...item,
      paidAmount: Math.max(0, item.paidAmount - last.amount),
      repayments: item.repayments.slice(0, -1),
    });
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItem || !editPerson.trim()) return;
    onSaveReceivable({
      ...editItem,
      person: editPerson.trim(),
      totalAmount: parseRupiahInput(editTotal) || editItem.totalAmount,
      dueDate: editDue || undefined,
    });
    setEditItem(null);
  };

  return (
    <div className="space-y-3.5 pb-4">
      {/* Summary Card */}
      <div className="rounded-[22px] border border-[var(--w-border)] bg-[var(--w-surface)] p-5">
        <div className="flex items-center gap-2.5 text-sm text-[var(--w-muted)]">
          <IconHandshake className="h-5 w-5 text-[var(--w-mint)]" />
          <span>Piutang yang masih jalan</span>
        </div>
        <p className="mt-2 font-display text-[32px] font-semibold tracking-tight tabular-nums text-[var(--w-text)] leading-none">
          {formatRupiah(totals.remaining, hideBalances)}
        </p>
        <div className="mt-3.5 flex items-center justify-between text-xs">
          <span className="text-[var(--w-muted)]">Udah balik</span>
          <span className="font-mono tabular-nums text-[var(--w-mint)]">
            {formatRupiah(totals.returned, hideBalances)}
          </span>
        </div>
      </div>

      {/* Collapsible Catat piutang baru */}
      <div className="rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-4">
        <button
          type="button"
          onClick={() => setAddOpen((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <p className="text-[15px] font-medium text-[var(--w-text)]">
            Catat piutang baru
          </p>
          {addOpen ? (
            <ChevronUp className="h-4.5 w-4.5 text-[var(--w-muted)]" />
          ) : (
            <ChevronDown className="h-4.5 w-4.5 text-[var(--w-muted)]" />
          )}
        </button>

        {addOpen && (
          <form
            onSubmit={handleCreate}
            className="mt-4 space-y-3 border-t border-[var(--w-border-soft)] pt-4"
          >
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={person}
                onChange={(e) => setPerson(e.target.value)}
                placeholder="Nama peminjam"
                className="rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3.5 py-2.5 text-sm text-[var(--w-text)] outline-none"
              />
              <input
                type="text"
                inputMode="numeric"
                value={
                  totalInput
                    ? new Intl.NumberFormat("id-ID").format(parseRupiahInput(totalInput))
                    : ""
                }
                onChange={(e) => setTotalInput(e.target.value)}
                placeholder="Nominal Rp"
                className="rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3.5 py-2.5 font-mono text-sm tabular-nums text-[var(--w-text)] outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[10.5px] text-[var(--w-muted)]">
                  Dipinjam
                </label>
                <input
                  type="date"
                  value={lentDate}
                  onChange={(e) => setLentDate(e.target.value)}
                  className="w-full rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3 py-2 text-xs tabular-nums text-[var(--w-text)] outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10.5px] text-[var(--w-muted)]">
                  Tempo (opsional)
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3 py-2 text-xs tabular-nums text-[var(--w-text)] outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full rounded-full bg-[var(--w-mint-btn)] py-2.5 text-sm font-medium text-[var(--w-mint-btn-text)]"
            >
              Simpan piutang
            </button>
          </form>
        )}
      </div>

      {/* Receivable Cards */}
      <div className="space-y-3.5">
        {data.receivables.map((r) => {
          const remaining = Math.max(0, r.totalAmount - r.paidAmount);
          const pct =
            r.totalAmount > 0 ? Math.min(100, Math.round((r.paidAmount / r.totalAmount) * 100)) : 0;
          const isPaidOff = remaining === 0;
          const est = estimatePayoff(r);
          const isExpanded = expandedId === r.id;

          return (
            <div
              key={r.id}
              className="rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-[16px] font-medium text-[var(--w-text)]">
                    {r.person}
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--w-muted)]">
                    Dipinjam: {formatDateShort(r.lentDate)}
                    {r.dueDate ? ` · Tempo: ${formatDateShort(r.dueDate)}` : ""}
                  </p>
                </div>
                <span
                  className={`rounded-md px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                    isPaidOff
                      ? "bg-[var(--w-mint-soft)] text-[var(--w-mint)]"
                      : "bg-[var(--w-amber-bg)] text-[var(--w-amber)]"
                  }`}
                >
                  {isPaidOff ? "Lunas!" : "Masih jalan"}
                </span>
              </div>

              <div className="mt-3.5 flex items-center justify-between text-xs">
                <span className="text-[var(--w-muted)]">Sisa belum balik</span>
                <span className="font-mono font-medium tabular-nums text-[var(--w-text)]">
                  {formatRupiah(remaining, hideBalances)}
                </span>
              </div>

              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--w-surface-2)]">
                <div
                  className="h-full rounded-full bg-[var(--w-mint)] transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>

              <p className="mt-1.5 font-mono text-[11px] tabular-nums text-[var(--w-muted)]">
                {formatRupiah(r.paidAmount, hideBalances)} /{" "}
                {formatRupiah(r.totalAmount, hideBalances)} ({pct}%)
              </p>

              {est && (
                <p className="mt-1 text-[11px] text-[var(--w-muted)]">
                  Estimasi lunas: {est}
                </p>
              )}

              <div className="mt-3.5 flex items-center gap-2">
                {!isPaidOff && (
                  <button
                    type="button"
                    onClick={() => {
                      setRepayItem(r);
                      setRepayInput(String(remaining));
                    }}
                    className="flex-1 rounded-full bg-[var(--w-mint-btn)] px-4 py-2.5 text-sm font-medium text-[var(--w-mint-btn-text)] transition-opacity hover:opacity-95"
                  >
                    Terima cuan
                  </button>
                )}

                {r.repayments.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleUndoLast(r)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--w-border)] px-4 py-2.5 text-sm font-medium text-[var(--w-text)] hover:bg-[var(--w-surface-2)] ${
                      isPaidOff ? "flex-1" : ""
                    }`}
                  >
                    <Undo2 className="h-4 w-4" />
                    Batalin
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setEditItem(r);
                    setEditPerson(r.person);
                    setEditTotal(String(r.totalAmount));
                    setEditDue(r.dueDate || "");
                  }}
                  aria-label={`Edit ${r.person}`}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--w-muted)] hover:bg-[var(--w-surface-2)]"
                >
                  <IconPencil className="h-4.5 w-4.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteReceivable(r.id)}
                  aria-label={`Hapus ${r.person}`}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--w-rose)] hover:bg-[var(--w-rose-bg)]"
                >
                  <IconTrash className="h-4.5 w-4.5" />
                </button>
              </div>

              {r.repayments.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : r.id)}
                    className="mt-3 flex w-full items-center justify-between rounded-xl bg-[var(--w-bg)]/50 px-3.5 py-2.5 text-xs text-[var(--w-text)]"
                  >
                    <span>Riwayat duit balik ({r.repayments.length})</span>
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4 text-[var(--w-muted)]" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[var(--w-muted)]" />
                    )}
                  </button>
                  {isExpanded && (
                    <div className="mt-2 space-y-1.5 border-t border-[var(--w-border-soft)] pt-2 text-xs">
                      {r.repayments.map((rp) => (
                        <div key={rp.id} className="flex justify-between">
                          <span className="text-[var(--w-muted)]">
                            {formatDateShort(rp.date)}
                          </span>
                          <span className="font-mono tabular-nums text-[var(--w-mint)]">
                            +{formatRupiah(rp.amount, hideBalances)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Terima cuan Modal */}
      {repayItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-[22px] border border-[var(--w-border)] bg-[var(--w-surface)] p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-medium text-[var(--w-text)]">
                Terima cuan dari {repayItem.person}
              </h2>
              <button
                type="button"
                onClick={() => setRepayItem(null)}
                className="rounded-lg p-1 text-[var(--w-muted)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleRepay} className="space-y-3">
              <input
                type="text"
                inputMode="numeric"
                autoFocus
                value={
                  repayInput
                    ? new Intl.NumberFormat("id-ID").format(parseRupiahInput(repayInput))
                    : ""
                }
                onChange={(e) => setRepayInput(e.target.value)}
                className="w-full rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3.5 py-2.5 font-mono text-base tabular-nums text-[var(--w-text)] outline-none focus:border-[var(--w-mint)]"
              />
              <button
                type="submit"
                className="w-full rounded-full bg-[var(--w-mint-btn)] py-2.5 text-sm font-medium text-[var(--w-mint-btn-text)]"
              >
                Simpan pembayaran
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-[22px] border border-[var(--w-border)] bg-[var(--w-surface)] p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-medium text-[var(--w-text)]">Edit piutang</h2>
              <button
                type="button"
                onClick={() => setEditItem(null)}
                className="rounded-lg p-1 text-[var(--w-muted)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="space-y-3">
              <input
                type="text"
                value={editPerson}
                onChange={(e) => setEditPerson(e.target.value)}
                className="w-full rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3.5 py-2.5 text-sm text-[var(--w-text)] outline-none"
              />
              <input
                type="text"
                inputMode="numeric"
                value={
                  editTotal
                    ? new Intl.NumberFormat("id-ID").format(parseRupiahInput(editTotal))
                    : ""
                }
                onChange={(e) => setEditTotal(e.target.value)}
                className="w-full rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3.5 py-2.5 font-mono text-sm tabular-nums text-[var(--w-text)] outline-none"
              />
              <input
                type="date"
                value={editDue}
                onChange={(e) => setEditDue(e.target.value)}
                className="w-full rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3.5 py-2.5 text-xs tabular-nums text-[var(--w-text)] outline-none"
              />
              <button
                type="submit"
                className="w-full rounded-full bg-[var(--w-mint-btn)] py-2.5 text-sm font-medium text-[var(--w-mint-btn-text)]"
              >
                Simpan perubahan
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

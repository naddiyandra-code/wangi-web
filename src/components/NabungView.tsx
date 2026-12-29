import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  X,
} from "lucide-react";
import { IconPencil, IconPiggy, IconTrash } from "./WangiIcons";
import type { SavingsAccount, WangiData } from "../types";
import {
  createId,
  formatDateShort,
  formatRupiah,
  getTodayIso,
  parseRupiahInput,
} from "../lib/format";

interface NabungViewProps {
  data: WangiData;
  hideBalances: boolean;
  onSaveSavings: (account: SavingsAccount) => void;
  onDeleteSavings: (id: string) => void;
}

export function NabungView({
  data,
  hideBalances,
  onSaveSavings,
  onDeleteSavings,
}: NabungViewProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState("");
  const [walletId, setWalletId] = useState(data.wallets[0]?.id || "");
  const [initialInput, setInitialInput] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [actionAccount, setActionAccount] = useState<SavingsAccount | null>(null);
  const [actionType, setActionType] = useState<"deposit" | "withdraw">("deposit");
  const [actionAmount, setActionAmount] = useState("");
  const [actionNote, setActionNote] = useState("");

  const [editAccount, setEditAccount] = useState<SavingsAccount | null>(null);
  const [editName, setEditName] = useState("");
  const [editWalletId, setEditWalletId] = useState("");

  const walletMap = useMemo(
    () => new Map(data.wallets.map((w) => [w.id, w.name])),
    [data.wallets]
  );

  const totalSavings = useMemo(
    () => data.savings.reduce((sum, s) => sum + s.currentAmount, 0),
    [data.savings]
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const init = parseRupiahInput(initialInput);
    onSaveSavings({
      id: createId("sav"),
      name: name.trim(),
      walletId: walletId || data.wallets[0]?.id || "",
      currentAmount: init,
      history:
        init > 0
          ? [{ id: createId("sh"), type: "deposit", amount: init, date: getTodayIso(), note: "Saldo awal" }]
          : [],
    });
    setName("");
    setInitialInput("");
    setAddOpen(false);
  };

  const handleActionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionAccount) return;
    const amt = parseRupiahInput(actionAmount);
    if (!amt || amt <= 0) return;

    const nextAmount =
      actionType === "deposit"
        ? actionAccount.currentAmount + amt
        : Math.max(0, actionAccount.currentAmount - amt);

    onSaveSavings({
      ...actionAccount,
      currentAmount: nextAmount,
      history: [
        {
          id: createId("sh"),
          type: actionType,
          amount: amt,
          date: getTodayIso(),
          note: actionNote.trim() || undefined,
        },
        ...actionAccount.history,
      ],
    });
    setActionAccount(null);
    setActionAmount("");
    setActionNote("");
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editAccount || !editName.trim()) return;
    onSaveSavings({
      ...editAccount,
      name: editName.trim(),
      walletId: editWalletId,
    });
    setEditAccount(null);
  };

  return (
    <div className="space-y-3.5 pb-4">
      {/* Total Summary Card */}
      <div className="rounded-[22px] border border-[var(--w-border)] bg-[var(--w-surface)] p-5">
        <div className="flex items-center gap-2.5 text-sm text-[var(--w-muted)]">
          <IconPiggy className="h-5 w-5 text-[var(--w-mint)]" />
          <span>Total tabungan kamu</span>
        </div>
        <p className="mt-2 font-display text-[32px] font-semibold tracking-tight tabular-nums text-[var(--w-mint)] leading-none">
          {formatRupiah(totalSavings, hideBalances)}
        </p>
      </div>

      {/* Collapsible Tambah target tabungan */}
      <div className="rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-4">
        <button
          type="button"
          onClick={() => setAddOpen((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <p className="text-[15px] font-medium text-[var(--w-text)]">
            Tambah target tabungan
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
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama tabungan (misal: Dana darurat, Uang logam)"
              className="w-full rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3.5 py-2.5 text-sm text-[var(--w-text)] outline-none"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                className="rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3 py-2.5 text-sm text-[var(--w-text)] outline-none"
              >
                {data.wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                inputMode="numeric"
                value={
                  initialInput
                    ? new Intl.NumberFormat("id-ID").format(parseRupiahInput(initialInput))
                    : ""
                }
                onChange={(e) => setInitialInput(e.target.value)}
                placeholder="Saldo awal Rp"
                className="rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3 py-2.5 font-mono text-sm tabular-nums text-[var(--w-text)] outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-full bg-[var(--w-mint-btn)] py-2.5 text-sm font-medium text-[var(--w-mint-btn-text)]"
            >
              Simpan tabungan
            </button>
          </form>
        )}
      </div>

      {/* Savings Account Cards */}
      <div className="space-y-3.5">
        {data.savings.map((acc) => {
          const isExpanded = expandedId === acc.id;
          return (
            <div
              key={acc.id}
              className="rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-[16px] font-medium text-[var(--w-text)]">
                    {acc.name}
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--w-muted)]">
                    {walletMap.get(acc.walletId) || "Dompet"}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditAccount(acc);
                      setEditName(acc.name);
                      setEditWalletId(acc.walletId);
                    }}
                    aria-label={`Edit ${acc.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--w-muted)] hover:bg-[var(--w-surface-2)]"
                  >
                    <IconPencil className="h-4.5 w-4.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSavings(acc.id)}
                    aria-label={`Hapus ${acc.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--w-rose)] hover:bg-[var(--w-rose-bg)]"
                  >
                    <IconTrash className="h-4.5 w-4.5" />
                  </button>
                </div>
              </div>

              <p className="mt-3 font-mono text-lg font-medium tabular-nums text-[var(--w-mint)]">
                {formatRupiah(acc.currentAmount, hideBalances)}
              </p>

              <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setActionAccount(acc);
                    setActionType("deposit");
                    setActionAmount("");
                    setActionNote("");
                  }}
                  className="rounded-full bg-[var(--w-mint-btn)] py-2.5 text-sm font-medium text-[var(--w-mint-btn-text)] transition-opacity hover:opacity-95"
                >
                  Nabung
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActionAccount(acc);
                    setActionType("withdraw");
                    setActionAmount("");
                    setActionNote("");
                  }}
                  className="rounded-full border border-[var(--w-border)] bg-transparent py-2.5 text-sm font-medium text-[var(--w-text)] transition-colors hover:bg-[var(--w-surface-2)]"
                >
                  Tarik
                </button>
              </div>

              <button
                type="button"
                onClick={() => setExpandedId(isExpanded ? null : acc.id)}
                className="mt-3 flex w-full items-center justify-between rounded-xl bg-[var(--w-bg)]/50 px-3.5 py-2.5 text-xs text-[var(--w-text)]"
              >
                <span>Riwayat ({acc.history.length})</span>
                {isExpanded ? (
                  <ChevronUp className="h-4 w-4 text-[var(--w-muted)]" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-[var(--w-muted)]" />
                )}
              </button>

              {isExpanded && (
                <div className="mt-2.5 space-y-2 border-t border-[var(--w-border-soft)] pt-2.5 text-xs">
                  {acc.history.length === 0 ? (
                    <p className="text-[var(--w-muted)]">Belum ada riwayat.</p>
                  ) : (
                    acc.history.map((h) => (
                      <div key={h.id} className="flex items-center justify-between">
                        <span className="text-[var(--w-muted)]">
                          {formatDateShort(h.date)}
                          {h.note ? ` · ${h.note}` : ""}
                        </span>
                        <span
                          className={`font-mono tabular-nums ${
                            h.type === "deposit" ? "text-[var(--w-mint)]" : "text-[var(--w-rose)]"
                          }`}
                        >
                          {h.type === "deposit" ? "+" : "-"}
                          {formatRupiah(h.amount, hideBalances)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Nabung / Tarik Modal */}
      {actionAccount && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-[22px] border border-[var(--w-border)] bg-[var(--w-surface)] p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-medium text-[var(--w-text)]">
                {actionType === "deposit" ? "Nabung ke" : "Tarik dari"}{" "}
                {actionAccount.name}
              </h2>
              <button
                type="button"
                onClick={() => setActionAccount(null)}
                className="rounded-lg p-1 text-[var(--w-muted)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleActionSubmit} className="space-y-3">
              <input
                type="text"
                inputMode="numeric"
                autoFocus
                value={
                  actionAmount
                    ? new Intl.NumberFormat("id-ID").format(parseRupiahInput(actionAmount))
                    : ""
                }
                onChange={(e) => setActionAmount(e.target.value)}
                placeholder="Nominal (Rp)"
                className="w-full rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3.5 py-2.5 font-mono text-base tabular-nums text-[var(--w-text)] outline-none focus:border-[var(--w-mint)]"
              />
              <input
                type="text"
                value={actionNote}
                onChange={(e) => setActionNote(e.target.value)}
                placeholder="Catatan (opsional)"
                className="w-full rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3.5 py-2.5 text-sm text-[var(--w-text)] outline-none"
              />
              <button
                type="submit"
                className="w-full rounded-full bg-[var(--w-mint-btn)] py-2.5 text-sm font-medium text-[var(--w-mint-btn-text)]"
              >
                {actionType === "deposit" ? "Simpan setoran" : "Konfirmasi tarik"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editAccount && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-[22px] border border-[var(--w-border)] bg-[var(--w-surface)] p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-medium text-[var(--w-text)]">Edit tabungan</h2>
              <button
                type="button"
                onClick={() => setEditAccount(null)}
                className="rounded-lg p-1 text-[var(--w-muted)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="space-y-3">
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3.5 py-2.5 text-sm text-[var(--w-text)] outline-none"
              />
              <select
                value={editWalletId}
                onChange={(e) => setEditWalletId(e.target.value)}
                className="w-full rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3.5 py-2.5 text-sm text-[var(--w-text)] outline-none"
              >
                {data.wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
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

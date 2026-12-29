import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  X,
} from "lucide-react";
import { IconPencil, IconTrash, IconTune, IconWallet } from "./WangiIcons";
import {
  WALLET_TYPE_LABELS,
  type Wallet,
  type WalletType,
  type WangiData,
} from "../types";
import {
  createId,
  formatRupiah,
  parseRupiahInput,
  type PeriodRange,
} from "../lib/format";
import { computeWalletPeriodStats } from "../lib/storage";

interface DompetViewProps {
  data: WangiData;
  period: PeriodRange;
  hideBalances: boolean;
  onSaveWallet: (wallet: Wallet) => void;
  onDeleteWallet: (id: string) => void;
  onTransfer: (fromId: string, toId: string, amount: number) => void;
}

export function DompetView({
  data,
  period,
  hideBalances,
  onSaveWallet,
  onDeleteWallet,
  onTransfer,
}: DompetViewProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState<WalletType>("bank");
  const [initialInput, setInitialInput] = useState("");

  const [adjustWallet, setAdjustWallet] = useState<Wallet | null>(null);
  const [adjustMode, setAdjustMode] = useState<"adjust" | "transfer">("adjust");
  const [adjustInput, setAdjustInput] = useState("");
  const [transferToId, setTransferToId] = useState("");

  const [editWallet, setEditWallet] = useState<Wallet | null>(null);
  const [editName, setEditName] = useState("");
  const [editType, setEditType] = useState<WalletType>("bank");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const statsMap = useMemo(() => computeWalletPeriodStats(data, period), [data, period]);

  const totals = useMemo(() => {
    const totalAll = Object.values(statsMap).reduce(
      (sum, s) => sum + s.currentBalance,
      0
    );
    const totalSaved = data.savings.reduce((sum, s) => sum + s.currentAmount, 0);
    return {
      totalAll,
      totalSaved,
      freeToUse: totalAll - totalSaved,
    };
  }, [statsMap, data.savings]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSaveWallet({
      id: createId("wal"),
      name: name.trim(),
      type,
      initialBalance: parseRupiahInput(initialInput),
      color: "#8DCBA3",
    });
    setName("");
    setInitialInput("");
    setAddOpen(false);
  };

  const openAdjust = (w: Wallet) => {
    const current = statsMap[w.id]?.currentBalance ?? w.initialBalance;
    setAdjustWallet(w);
    setAdjustMode("adjust");
    setAdjustInput(String(Math.max(0, Math.round(current))));
    const other = data.wallets.find((x) => x.id !== w.id);
    setTransferToId(other?.id || "");
  };

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustWallet) return;
    const targetVal = parseRupiahInput(adjustInput);
    if (adjustMode === "transfer") {
      if (targetVal > 0 && transferToId && transferToId !== adjustWallet.id) {
        onTransfer(adjustWallet.id, transferToId, targetVal);
      }
    } else {
      const currentVal = statsMap[adjustWallet.id]?.currentBalance ?? 0;
      const diff = targetVal - currentVal;
      onSaveWallet({
        ...adjustWallet,
        adjustment: (adjustWallet.adjustment || 0) + diff,
      });
    }
    setAdjustWallet(null);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editWallet || !editName.trim()) return;
    onSaveWallet({
      ...editWallet,
      name: editName.trim(),
      type: editType,
    });
    setEditWallet(null);
  };

  return (
    <div className="space-y-3.5 pb-4">
      {/* Total Summary Card */}
      <div className="rounded-[22px] border border-[var(--w-border)] bg-[var(--w-surface)] p-5">
        <div className="flex items-center gap-2.5 text-sm text-[var(--w-muted)]">
          <IconWallet className="h-5 w-5 text-[var(--w-mint)]" />
          <span>Total duit di semua dompet</span>
        </div>
        <p className="mt-2 font-display text-[32px] font-semibold tracking-tight tabular-nums text-[var(--w-text)] leading-none">
          {formatRupiah(totals.totalAll, hideBalances)}
        </p>
        <div className="mt-4 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[var(--w-muted)]">Saldo bebas dipakai</span>
            <span className="font-mono tabular-nums text-[var(--w-text)]">
              {formatRupiah(totals.freeToUse, hideBalances)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[var(--w-muted)]">Diparkir di tabungan</span>
            <span className="font-mono tabular-nums text-[var(--w-mint)]">
              {formatRupiah(totals.totalSaved, hideBalances)}
            </span>
          </div>
        </div>
      </div>

      {/* Collapsible Tambah dompet baru */}
      <div className="rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-4">
        <button
          type="button"
          onClick={() => setAddOpen((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <div>
            <p className="text-[15px] font-medium text-[var(--w-text)]">
              Tambah dompet baru
            </p>
            <p className="mt-0.5 text-xs text-[var(--w-muted)]">
              Rekening bank, e-wallet, atau uang cash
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
            onSubmit={handleCreate}
            className="mt-4 space-y-3 border-t border-[var(--w-border-soft)] pt-4"
          >
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama dompet (misal: SeaBank, DANA)"
              className="w-full rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3.5 py-2.5 text-sm text-[var(--w-text)] outline-none focus:border-[var(--w-mint)]"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={type}
                onChange={(e) => setType(e.target.value as WalletType)}
                className="rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3 py-2.5 text-sm text-[var(--w-text)] outline-none"
              >
                <option value="bank">Bank</option>
                <option value="ewallet">E-Wallet</option>
                <option value="cash">Tunai</option>
                <option value="savings">Tabungan</option>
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
              className="w-full rounded-full bg-[var(--w-mint-btn)] py-2.5 text-sm font-medium text-[var(--w-mint-btn-text)] transition-opacity hover:opacity-95"
            >
              Simpan dompet
            </button>
          </form>
        )}
      </div>

      {/* Wallet Cards */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {data.wallets.map((w) => {
          const st = statsMap[w.id] || {
            currentBalance: w.initialBalance,
            openingBalance: w.initialBalance,
            income: 0,
            expense: 0,
            transferNet: 0,
            savedAmount: 0,
          };
          const isConfirming = confirmDeleteId === w.id;

          return (
            <div
              key={w.id}
              className="rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-[16px] font-medium text-[var(--w-text)]">
                    {w.name}
                  </h2>
                  <p className="mt-0.5 font-mono text-base font-medium tabular-nums text-[var(--w-mint)]">
                    {formatRupiah(st.currentBalance, hideBalances)}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openAdjust(w)}
                    title="Koreksi saldo / pindah saldo"
                    aria-label={`Koreksi atau pindah saldo ${w.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--w-muted)] hover:bg-[var(--w-surface-2)] hover:text-[var(--w-text)]"
                  >
                    <IconTune className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditWallet(w);
                      setEditName(w.name);
                      setEditType(w.type);
                    }}
                    aria-label={`Edit ${w.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--w-muted)] hover:bg-[var(--w-surface-2)] hover:text-[var(--w-text)]"
                  >
                    <IconPencil className="h-4.5 w-4.5" />
                  </button>
                  {data.wallets.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(w.id)}
                      aria-label={`Hapus ${w.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--w-rose)] hover:bg-[var(--w-rose-bg)]"
                    >
                      <IconTrash className="h-4.5 w-4.5" />
                    </button>
                  )}
                </div>
              </div>

              {isConfirming && (
                <div className="mt-3 flex items-center justify-between rounded-xl border border-[var(--w-rose)]/40 bg-[var(--w-rose-bg)] px-3 py-2 text-xs">
                  <span className="text-[var(--w-rose)]">Hapus dompet ini?</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteWallet(w.id);
                        setConfirmDeleteId(null);
                      }}
                      className="font-semibold text-[var(--w-rose)] underline"
                    >
                      Hapus
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="text-[var(--w-text)]"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-3.5 space-y-1.5 border-t border-[var(--w-border-soft)] pt-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-[var(--w-muted)]">Saldo awal periode</span>
                  <span className="font-mono tabular-nums text-[var(--w-text)]">
                    {formatRupiah(st.openingBalance, hideBalances)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--w-muted)]">Uang masuk</span>
                  <span className="font-mono tabular-nums text-[var(--w-mint)]">
                    {formatRupiah(st.income, hideBalances)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--w-muted)]">Uang keluar</span>
                  <span className="font-mono tabular-nums text-[var(--w-rose)]">
                    {formatRupiah(st.expense, hideBalances)}
                  </span>
                </div>
                {st.transferNet !== 0 && (
                  <div className="flex justify-between">
                    <span className="text-[var(--w-muted)]">Pindah saldo</span>
                    <span className="font-mono tabular-nums text-[var(--w-text)]">
                      {formatRupiah(st.transferNet, hideBalances)}
                    </span>
                  </div>
                )}
                {st.savedAmount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[var(--w-muted)]">Di tabungan</span>
                    <span className="font-mono tabular-nums text-[var(--w-mint)]">
                      {formatRupiah(st.savedAmount, hideBalances)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Adjust / Transfer Modal */}
      {adjustWallet && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-[22px] border border-[var(--w-border)] bg-[var(--w-surface)] p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-medium text-[var(--w-text)]">
                Atur {adjustWallet.name}
              </h2>
              <button
                type="button"
                onClick={() => setAdjustWallet(null)}
                className="rounded-lg p-1 text-[var(--w-muted)] hover:bg-[var(--w-surface-2)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setAdjustMode("adjust");
                  setAdjustInput(
                    String(Math.max(0, Math.round(statsMap[adjustWallet.id]?.currentBalance || 0)))
                  );
                }}
                className={`rounded-full py-2 text-xs font-medium ${
                  adjustMode === "adjust"
                    ? "bg-[var(--w-mint-soft)] text-[var(--w-mint)]"
                    : "border border-[var(--w-border)] text-[var(--w-muted)]"
                }`}
              >
                Koreksi saldo
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdjustMode("transfer");
                  setAdjustInput("");
                }}
                disabled={data.wallets.length < 2}
                className={`rounded-full py-2 text-xs font-medium disabled:opacity-40 ${
                  adjustMode === "transfer"
                    ? "bg-[var(--w-mint-soft)] text-[var(--w-mint)]"
                    : "border border-[var(--w-border)] text-[var(--w-muted)]"
                }`}
              >
                Pindah saldo
              </button>
            </div>

            <form onSubmit={handleAdjustSubmit} className="space-y-3">
              {adjustMode === "transfer" && (
                <div>
                  <label className="mb-1 block text-xs text-[var(--w-muted)]">
                    Ke dompet
                  </label>
                  <select
                    value={transferToId}
                    onChange={(e) => setTransferToId(e.target.value)}
                    className="w-full rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3 py-2.5 text-sm text-[var(--w-text)] outline-none"
                  >
                    {data.wallets
                      .filter((x) => x.id !== adjustWallet.id)
                      .map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs text-[var(--w-muted)]">
                  {adjustMode === "adjust" ? "Saldo aktual sekarang (Rp)" : "Nominal transfer (Rp)"}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoFocus
                  value={
                    adjustInput
                      ? new Intl.NumberFormat("id-ID").format(parseRupiahInput(adjustInput))
                      : ""
                  }
                  onChange={(e) => setAdjustInput(e.target.value)}
                  className="w-full rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3.5 py-2.5 font-mono text-base tabular-nums text-[var(--w-text)] outline-none focus:border-[var(--w-mint)]"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-full bg-[var(--w-mint-btn)] py-2.5 text-sm font-medium text-[var(--w-mint-btn-text)]"
              >
                {adjustMode === "adjust" ? "Simpan koreksi" : "Kirim saldo"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Wallet Modal */}
      {editWallet && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-[22px] border border-[var(--w-border)] bg-[var(--w-surface)] p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-medium text-[var(--w-text)]">
                Edit dompet ({WALLET_TYPE_LABELS[editWallet.type]})
              </h2>
              <button
                type="button"
                onClick={() => setEditWallet(null)}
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
                value={editType}
                onChange={(e) => setEditType(e.target.value as WalletType)}
                className="w-full rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-3.5 py-2.5 text-sm text-[var(--w-text)] outline-none"
              >
                <option value="bank">Bank</option>
                <option value="ewallet">E-Wallet</option>
                <option value="cash">Tunai</option>
                <option value="savings">Tabungan</option>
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

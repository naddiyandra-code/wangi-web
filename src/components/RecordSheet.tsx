import { useEffect, useRef, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import {
  IconCalendar,
  IconCamera,
  IconClock,
  IconGallery,
  IconScanner,
} from "./WangiIcons";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  type ScannedReceiptResult,
  type Transaction,
  type Wallet,
} from "../types";
import {
  createId,
  getNowTime,
  getTodayIso,
  parseRupiahInput,
} from "../lib/format";

interface RecordSheetProps {
  open: boolean;
  wallets: Wallet[];
  editing?: Transaction | null;
  onClose: () => void;
  onSave: (tx: Transaction) => void;
}

async function compressImage(
  file: File
): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.onload = () => {
      const result = String(reader.result || "");
      const img = new Image();
      img.onerror = () => {
        const base64 = result.includes(",") ? result.split(",")[1] || "" : result;
        resolve({ base64, mimeType: file.type || "image/jpeg" });
      };
      img.onload = () => {
        const maxDim = 1600;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          const base64 = result.includes(",") ? result.split(",")[1] || "" : result;
          resolve({ base64, mimeType: file.type || "image/jpeg" });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
        resolve({ base64: dataUrl.split(",")[1] || "", mimeType: "image/jpeg" });
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export function RecordSheet({
  open,
  wallets,
  editing,
  onClose,
  onSave,
}: RecordSheetProps) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const [type, setType] = useState<"expense" | "income">("expense");
  const [amountInput, setAmountInput] = useState("");
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [date, setDate] = useState(getTodayIso());
  const [time, setTime] = useState(getNowTime());
  const [paymentMethod, setPaymentMethod] = useState<string>("Belum dipilih");
  const [walletId, setWalletId] = useState<string>(wallets[0]?.id || "");
  const [notes, setNotes] = useState("");
  const [merchantTitle, setMerchantTitle] = useState("");
  const [source, setSource] = useState<Transaction["source"]>("manual");
  const [receiptItems, setReceiptItems] = useState<Transaction["receiptItems"]>(undefined);

  const [scanning, setScanning] = useState(false);
  const [scanMessage, setScanMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    setScanMessage("");
    if (editing) {
      setType(editing.type === "income" ? "income" : "expense");
      setAmountInput(String(editing.amount));
      setCategory(editing.category);
      setDate(editing.date);
      setTime(editing.time || getNowTime());
      setPaymentMethod(editing.paymentMethod || "Belum dipilih");
      setWalletId(editing.walletId || wallets[0]?.id || "");
      setNotes(editing.notes || "");
      setMerchantTitle(editing.title);
      setSource(editing.source || "manual");
      setReceiptItems(editing.receiptItems);
    } else {
      setType("expense");
      setAmountInput("");
      setCategory(EXPENSE_CATEGORIES[0]);
      setDate(getTodayIso());
      setTime(getNowTime());
      setPaymentMethod("Belum dipilih");
      setWalletId(wallets[0]?.id || "");
      setNotes("");
      setMerchantTitle("");
      setSource("manual");
      setReceiptItems(undefined);
    }
  }, [open, editing, wallets]);

  if (!open) return null;

  const categories = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleScanFile = async (file: File | undefined) => {
    if (!file) return;
    setScanning(true);
    setError("");
    setScanMessage("");
    try {
      const { base64, mimeType } = await compressImage(file);
      const res = await fetch("/api/scan-receipt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: base64, mimeType }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.error || "Gagal membaca struk.");
      }
      const data = payload as ScannedReceiptResult;
      setType("expense");
      if (data.total > 0) setAmountInput(String(data.total));
      if (data.date) setDate(data.date);
      if (
        data.category &&
        EXPENSE_CATEGORIES.includes(data.category as (typeof EXPENSE_CATEGORIES)[number])
      ) {
        setCategory(data.category);
      }
      if (data.merchant) {
        setMerchantTitle(data.merchant);
        setNotes(data.notes ? `${data.merchant} · ${data.notes}` : data.merchant);
      } else if (data.notes) {
        setNotes(data.notes);
      }
      if (
        data.paymentMethod &&
        PAYMENT_METHODS.some((m) =>
          m.toLowerCase().includes(data.paymentMethod.toLowerCase())
        )
      ) {
        const matched = PAYMENT_METHODS.find((m) =>
          m.toLowerCase().includes(data.paymentMethod.toLowerCase())
        );
        if (matched) setPaymentMethod(matched);
      }
      if (Array.isArray(data.items) && data.items.length > 0) {
        setReceiptItems(data.items);
      }
      setSource("receipt_scan");
      setScanMessage(`Struk terbaca: ${data.merchant || "Transaksi"}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memindai struk. Coba ulangi."
      );
    } finally {
      setScanning(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = parseRupiahInput(amountInput);
    if (!numeric || numeric <= 0) {
      setError("Nominal wajib diisi.");
      return;
    }
    const cleanTitle =
      notes.trim().split("·")[0]?.trim() ||
      merchantTitle.trim() ||
      category;

    onSave({
      id: editing?.id || createId("tx"),
      type,
      amount: numeric,
      title: cleanTitle,
      category,
      walletId: walletId || wallets[0]?.id || "",
      paymentMethod: paymentMethod !== "Belum dipilih" ? paymentMethod : undefined,
      date: date || getTodayIso(),
      time: time || getNowTime(),
      notes: notes.trim() || undefined,
      source,
      receiptItems,
      createdAt: editing?.createdAt || new Date().toISOString(),
    });
    onClose();
  };

  const formattedNominal = amountInput
    ? new Intl.NumberFormat("id-ID").format(parseRupiahInput(amountInput))
    : "";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-sheet-title"
    >
      <div
        className="max-h-[92vh] w-full max-w-[520px] overflow-y-auto rounded-t-[28px] border border-[var(--w-border)] bg-[var(--w-bg)] px-5 pb-6 pt-3 shadow-2xl sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle */}
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[var(--w-muted)]/60" />

        <h2
          id="record-sheet-title"
          className="mb-4 text-lg font-medium text-[var(--w-text)]"
        >
          {editing ? "Edit transaksi" : "Catat transaksi baru"}
        </h2>

        {/* Hidden file inputs */}
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => void handleScanFile(e.target.files?.[0])}
        />
        <input
          ref={galleryRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => void handleScanFile(e.target.files?.[0])}
        />

        {/* Scan Struk Box matching Screenshot 8 */}
        <div className="mb-4 rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 text-[var(--w-mint)]">
              {scanning ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <IconScanner className="h-5 w-5" />
              )}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-[var(--w-text)]">
                {scanning ? "Lagi baca struk..." : "Scan Struk"}
              </p>
              <p className="mt-0.5 text-xs text-[var(--w-muted)]">
                {scanMessage || "Auto-isi nominal, tanggal, toko & kategori"}
              </p>
            </div>
          </div>

          <div className="mt-3.5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={scanning}
              onClick={() => cameraRef.current?.click()}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--w-border)] bg-transparent py-2.5 text-sm font-medium text-[var(--w-text)] transition-colors hover:bg-[var(--w-surface-2)] disabled:opacity-50"
            >
              <IconCamera className="h-4.5 w-4.5 text-[var(--w-muted)]" />
              Kamera
            </button>
            <button
              type="button"
              disabled={scanning}
              onClick={() => galleryRef.current?.click()}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--w-border)] bg-transparent py-2.5 text-sm font-medium text-[var(--w-text)] transition-colors hover:bg-[var(--w-surface-2)] disabled:opacity-50"
            >
              <IconGallery className="h-4.5 w-4.5 text-[var(--w-muted)]" />
              Galeri
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Keluar | Masuk Toggle */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setType("expense");
                if (!EXPENSE_CATEGORIES.includes(category as (typeof EXPENSE_CATEGORIES)[number])) {
                  setCategory(EXPENSE_CATEGORIES[0]);
                }
              }}
              className={`rounded-xl py-2.5 text-sm font-medium transition-colors ${
                type === "expense"
                  ? "bg-[var(--w-rose-bg)] text-[var(--w-rose)]"
                  : "border border-[var(--w-border)] text-[var(--w-muted)]"
              }`}
            >
              Keluar
            </button>
            <button
              type="button"
              onClick={() => {
                setType("income");
                if (!INCOME_CATEGORIES.includes(category as (typeof INCOME_CATEGORIES)[number])) {
                  setCategory(INCOME_CATEGORIES[0]);
                }
              }}
              className={`rounded-xl py-2.5 text-sm font-medium transition-colors ${
                type === "income"
                  ? "bg-[var(--w-mint-soft)] text-[var(--w-mint)]"
                  : "border border-[var(--w-border)] text-[var(--w-muted)]"
              }`}
            >
              Masuk
            </button>
          </div>

          {/* Nominal */}
          <div className="relative">
            <input
              type="text"
              inputMode="numeric"
              value={formattedNominal}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="Nominal"
              className="w-full rounded-2xl border border-[var(--w-border)] bg-transparent px-4 py-3.5 font-mono text-base tabular-nums text-[var(--w-text)] placeholder:font-sans placeholder:text-[var(--w-muted)] outline-none focus:border-[var(--w-mint)]"
            />
          </div>

          {/* Kategori */}
          <div className="relative">
            <span className="pointer-events-none absolute -top-2 left-3.5 bg-[var(--w-bg)] px-1 text-[11px] text-[var(--w-muted)]">
              Kategori
            </span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-2xl border border-[var(--w-border)] bg-transparent px-4 py-3.5 text-sm text-[var(--w-text)] outline-none focus:border-[var(--w-mint)]"
            >
              {categories.map((c) => (
                <option key={c} value={c} className="bg-[var(--w-surface)]">
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Tanggal & Jam */}
          <div className="grid grid-cols-2 gap-3">
            <div className="relative">
              <span className="pointer-events-none absolute -top-2 left-3.5 z-10 bg-[var(--w-bg)] px-1 text-[11px] text-[var(--w-muted)]">
                Tanggal
              </span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-2xl border border-[var(--w-border)] bg-transparent py-3.5 pl-3.5 pr-10 text-sm tabular-nums text-[var(--w-text)] outline-none focus:border-[var(--w-mint)] [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-3 [&::-webkit-calendar-picker-indicator]:w-6 [&::-webkit-calendar-picker-indicator]:h-6 [&::-webkit-calendar-picker-indicator]:cursor-pointer"
              />
              <IconCalendar className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--w-mint)]" />
            </div>
            <div className="relative">
              <span className="pointer-events-none absolute -top-2 left-3.5 z-10 bg-[var(--w-bg)] px-1 text-[11px] text-[var(--w-muted)]">
                Jam
              </span>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full rounded-2xl border border-[var(--w-border)] bg-transparent py-3.5 pl-3.5 pr-10 text-sm tabular-nums text-[var(--w-text)] outline-none focus:border-[var(--w-mint)] [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-3 [&::-webkit-calendar-picker-indicator]:w-6 [&::-webkit-calendar-picker-indicator]:h-6 [&::-webkit-calendar-picker-indicator]:cursor-pointer"
              />
              <IconClock className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--w-mint)]" />
            </div>
          </div>

          {/* Metode bayar (Via) */}
          <div className="relative">
            <span className="pointer-events-none absolute -top-2 left-3.5 bg-[var(--w-bg)] px-1 text-[11px] text-[var(--w-muted)]">
              Metode bayar (Via)
            </span>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full rounded-2xl border border-[var(--w-border)] bg-transparent px-4 py-3.5 text-sm text-[var(--w-text)] outline-none focus:border-[var(--w-mint)]"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m} className="bg-[var(--w-surface)]">
                  {m}
                </option>
              ))}
            </select>
          </div>

          {/* Dompet */}
          <div className="relative">
            <span className="pointer-events-none absolute -top-2 left-3.5 bg-[var(--w-bg)] px-1 text-[11px] text-[var(--w-muted)]">
              Dompet
            </span>
            <select
              value={walletId}
              onChange={(e) => setWalletId(e.target.value)}
              className="w-full rounded-2xl border border-[var(--w-border)] bg-transparent px-4 py-3.5 text-sm text-[var(--w-text)] outline-none focus:border-[var(--w-mint)]"
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id} className="bg-[var(--w-surface)]">
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          {/* Catatan */}
          <div>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan (opsional)"
              className="w-full rounded-2xl border border-[var(--w-border)] bg-transparent px-4 py-3.5 text-sm text-[var(--w-text)] placeholder:text-[var(--w-muted)] outline-none focus:border-[var(--w-mint)]"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-[var(--w-rose)]/40 bg-[var(--w-rose-bg)] px-3.5 py-2 text-xs text-[var(--w-rose)]">
              {error}
            </p>
          )}

          {/* Full-width mint pill CTA: Gas simpan */}
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[var(--w-mint-btn)] py-3.5 text-sm font-medium text-[var(--w-mint-btn-text)] transition-opacity hover:opacity-95"
          >
            <Plus className="h-4.5 w-4.5" strokeWidth={2.3} />
            {editing ? "Simpan perubahan" : "Gas simpan"}
          </button>
        </form>
      </div>
    </div>
  );
}

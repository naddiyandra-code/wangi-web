import { useRef, useState } from "react";
import type { User } from "firebase/auth";
import {
  Code2,
  Download,
  Fingerprint,
  LogIn,
  LogOut,
  RotateCcw,
  RefreshCw,
  X,
} from "lucide-react";
import {
  IconBrushClean,
  IconCloudDone,
  IconCloudUpload,
  IconFileDoc,
  IconTimer,
} from "./WangiIcons";
import type { SecuritySettings, UserPreferences, WangiData } from "../types";
import { formatDateShort, getTodayIso, type PeriodRange } from "../lib/format";
import {
  generateSalt,
  hashPin,
  isPasskeySupported,
  registerPasskey,
} from "../lib/security";
import { exportBackupJson, exportTransactionsCsv } from "../lib/storage";
import { firebaseProjectId } from "../lib/firebase";

interface SettingsViewProps {
  data: WangiData;
  period: PeriodRange;
  authUser: User | null;
  cloudSyncing: boolean;
  onGoogleSignIn: () => Promise<void>;
  onGoogleSignOut: () => Promise<void>;
  onSyncLocalToCloud: () => Promise<void>;
  onRefreshFromCloud: () => Promise<void>;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onUpdateSecurity: (patch: Partial<SecuritySettings>) => void;
  onImportData: (next: WangiData) => void;
  onCleanPeriodTx: () => void;
  onCleanBeforePeriod: () => void;
  onResetAdjustments: () => void;
  onResetAllAdjustmentsAndInitial: () => void;
  onLockNow: () => void;
}

const AUTO_LOGOUT_OPTIONS = [
  { minutes: 30, label: "30 mnt" },
  { minutes: 60, label: "1 jam" },
  { minutes: 120, label: "2 jam" },
  { minutes: 1440, label: "24 jam" },
  { minutes: 0, label: "Mati" },
];

export function SettingsView({
  data,
  period,
  authUser,
  cloudSyncing,
  onGoogleSignIn,
  onGoogleSignOut,
  onSyncLocalToCloud,
  onRefreshFromCloud,
  onUpdatePreferences,
  onUpdateSecurity,
  onImportData,
  onCleanPeriodTx,
  onCleanBeforePeriod,
  onResetAdjustments,
  onResetAllAdjustmentsAndInitial,
  onLockNow,
}: SettingsViewProps) {
  const restoreInputRef = useRef<HTMLInputElement>(null);

  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");

  const [peekJsonOpen, setPeekJsonOpen] = useState(false);
  const [pasteJsonOpen, setPasteJsonOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");

  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [pendingClean, setPendingClean] = useState<
    "period" | "before" | "adj_period" | "adj_all" | null
  >(null);

  const flash = (msg: string) => {
    setError("");
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  const handleToggleLock = () => {
    if (data.security.pinEnabled || data.security.passkeyEnabled) {
      onUpdateSecurity({
        pinEnabled: false,
        pinHash: "",
        pinSalt: "",
        passkeyEnabled: false,
        passkeyCredentialId: undefined,
      });
      flash("Kunci layar dinonaktifkan.");
    } else {
      setPinModalOpen(true);
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(newPin)) {
      setError("PIN harus tepat 6 angka.");
      return;
    }
    if (newPin !== confirmPin) {
      setError("Konfirmasi PIN tidak sama.");
      return;
    }
    const salt = generateSalt();
    const hash = await hashPin(newPin, salt);
    onUpdateSecurity({ pinEnabled: true, pinHash: hash, pinSalt: salt });
    setNewPin("");
    setConfirmPin("");
    setPinModalOpen(false);
    flash("Kunci PIN 6 digit berhasil diaktifkan.");
  };

  const handleEnablePasskey = async () => {
    try {
      const credId = await registerPasskey(data.preferences.displayName);
      onUpdateSecurity({ passkeyEnabled: true, passkeyCredentialId: credId });
      flash("Passkey perangkat aktif.");
    } catch (err) {
      setError(
        err instanceof Error
          ? `Passkey belum didukung di jendela ini. Gunakan PIN 6 digit.`
          : "Passkey gagal didaftarkan."
      );
    }
  };

  const handleBackup = () => {
    exportBackupJson(data);
    onUpdatePreferences({ lastBackupDate: getTodayIso() });
    flash("File backup JSON diunduh.");
  };

  const parseAndImport = (raw: string) => {
    try {
      const parsed = JSON.parse(raw) as Partial<WangiData>;
      if (!Array.isArray(parsed.wallets) || !Array.isArray(parsed.transactions)) {
        throw new Error("Format JSON backup tidak sesuai WangI.");
      }
      onImportData({
        ...data,
        ...parsed,
        version: 2,
        quickPresets: Array.isArray(parsed.quickPresets) ? parsed.quickPresets : data.quickPresets,
        recurring: Array.isArray(parsed.recurring) ? parsed.recurring : [],
        bills: Array.isArray(parsed.bills) ? parsed.bills : [],
        savings: Array.isArray(parsed.savings) ? parsed.savings : [],
        receivables: Array.isArray(parsed.receivables) ? parsed.receivables : [],
        limits: Array.isArray(parsed.limits) ? parsed.limits : [],
        security: { ...data.security, ...(parsed.security || {}) },
        preferences: { ...data.preferences, ...(parsed.preferences || {}) },
      });
      setPasteJsonOpen(false);
      setPasteText("");
      flash("Backup berhasil dipulihkan!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membaca JSON.");
    }
  };

  const handleRestoreFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => parseAndImport(String(reader.result || ""));
    reader.readAsText(file);
  };

  const lockActive = data.security.pinEnabled || data.security.passkeyEnabled;

  const periodTxs = data.transactions.filter(
    (t) => t.date >= period.startDate && t.date <= period.endDate
  );

  return (
    <div className="space-y-3.5 pb-6">
      {notice && (
        <div className="rounded-2xl border border-[var(--w-mint)]/40 bg-[var(--w-mint-soft)] px-4 py-3 text-xs font-medium text-[var(--w-mint)]">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-2xl border border-[var(--w-rose)]/40 bg-[var(--w-rose-bg)] px-4 py-3 text-xs font-medium text-[var(--w-rose)]">
          {error}
        </div>
      )}

      {/* Auto-sync / Firebase Cloud status card */}
      <div className="rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 text-[15px] font-medium text-[var(--w-text)]">
            <IconCloudDone className="h-5 w-5 text-[var(--w-mint)]" />
            <span>{authUser ? "Auto-sync cloud aktif" : "Sinkronisasi Firebase"}</span>
          </div>
          {authUser && (
            <button
              type="button"
              disabled={cloudSyncing}
              onClick={async () => {
                try {
                  await onGoogleSignOut();
                  flash("Berhasil keluar dari akun Google.");
                } catch {
                  setError("Gagal keluar dari akun Google.");
                }
              }}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--w-border)] px-2.5 py-1 text-[11px] font-medium text-[var(--w-muted)] hover:text-[var(--w-text)]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Keluar
            </button>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex rounded-full px-3 py-1 text-[11px] font-medium ${
              authUser
                ? "bg-[var(--w-mint-soft)] text-[var(--w-mint)]"
                : "border border-[var(--w-border)] bg-[var(--w-surface-2)] text-[var(--w-muted)]"
            }`}
          >
            {cloudSyncing
              ? "Menyinkronkan ke cloud..."
              : authUser
                ? "Otomatis ke-sync ke cloud"
                : "Mode lokal (belum login Google)"}
          </span>
        </div>

        <div className="mt-3.5 space-y-1.5 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-[var(--w-muted)]">Project Firebase</span>
            <span className="truncate font-mono text-[11px] text-[var(--w-mint)]">
              {firebaseProjectId}
            </span>
          </div>
          {authUser && (
            <div className="flex justify-between gap-2">
              <span className="text-[var(--w-muted)]">Akun Google</span>
              <span className="truncate text-[var(--w-text)]">
                {authUser.email || authUser.displayName}
              </span>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <span className="text-[var(--w-muted)]">Tgl mulai periode</span>
            <select
              value={data.preferences.periodStartDay}
              onChange={(e) =>
                onUpdatePreferences({ periodStartDay: Number(e.target.value) })
              }
              className="rounded-lg border border-[var(--w-border)] bg-[var(--w-bg)] px-2 py-0.5 text-xs text-[var(--w-text)] outline-none"
            >
              {[1, 5, 10, 15, 20, 25, 28].map((d) => (
                <option key={d} value={d}>
                  Tgl {d}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[var(--w-muted)]">Backup JSON terakhir</span>
            <span className="tabular-nums text-[var(--w-text)]">
              {data.preferences.lastBackupDate
                ? formatDateShort(data.preferences.lastBackupDate)
                : "Belum pernah"}
            </span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {!authUser ? (
            <button
              type="button"
              disabled={cloudSyncing}
              onClick={async () => {
                try {
                  await onGoogleSignIn();
                  flash("Berhasil terhubung dengan Google & Firebase!");
                } catch {
                  setError("Login Google dibatalkan atau gagal.");
                }
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--w-mint-btn)] py-2.5 text-sm font-medium text-[var(--w-mint-btn-text)] transition-opacity hover:opacity-95 disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              Masuk dengan Google (Sync Cloud)
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={cloudSyncing}
                onClick={async () => {
                  try {
                    await onSyncLocalToCloud();
                    flash("Semua data lokal berhasil diupload ke Firebase!");
                  } catch {
                    setError("Gagal mengupload data ke cloud.");
                  }
                }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--w-mint-btn)] px-3 py-2 text-xs font-medium text-[var(--w-mint-btn-text)] disabled:opacity-60"
              >
                <IconCloudUpload className="h-4 w-4" />
                Upload lokal ke cloud
              </button>
              <button
                type="button"
                disabled={cloudSyncing}
                onClick={async () => {
                  try {
                    await onRefreshFromCloud();
                    flash("Data terbaru dimuat dari Firebase.");
                  } catch {
                    setError("Gagal memuat data dari cloud.");
                  }
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--w-border)] px-3.5 py-2 text-xs font-medium text-[var(--w-text)] hover:bg-[var(--w-surface-2)] disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${cloudSyncing ? "animate-spin" : ""}`} />
                Muat ulang
              </button>
            </>
          )}
        </div>
      </div>

      {/* Kunci Biometrik / PIN & Auto Logout card */}
      <div className="rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <Fingerprint className="mt-0.5 h-5 w-5 shrink-0 text-[var(--w-mint)]" />
            <div>
              <p className="text-[15px] font-medium text-[var(--w-text)]">
                Kunci PIN & Passkey
              </p>
              <p className="mt-0.5 text-xs text-[var(--w-muted)]">
                Pengganti Kunci Biometrik HP: buka WangI pakai PIN 6 digit atau Passkey browser.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={lockActive}
            aria-label="Aktifkan atau nonaktifkan kunci layar"
            onClick={handleToggleLock}
            className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${
              lockActive ? "bg-[var(--w-mint-btn)]" : "border border-[var(--w-border)] bg-[var(--w-surface-2)]"
            }`}
          >
            <span
              className={`absolute top-1 h-6 w-6 rounded-full transition-transform ${
                lockActive
                  ? "left-7 bg-[#14221B]"
                  : "left-1 bg-[var(--w-muted)]"
              }`}
            />
          </button>
        </div>

        {lockActive && (
          <div className="mt-3 flex flex-wrap gap-2 pl-8">
            <button
              type="button"
              onClick={() => setPinModalOpen(true)}
              className="rounded-full border border-[var(--w-border)] px-3 py-1 text-xs text-[var(--w-text)] hover:bg-[var(--w-surface-2)]"
            >
              Ubah PIN
            </button>
            {isPasskeySupported() && !data.security.passkeyEnabled && (
              <button
                type="button"
                onClick={() => void handleEnablePasskey()}
                className="rounded-full border border-[var(--w-border)] px-3 py-1 text-xs text-[var(--w-mint)] hover:bg-[var(--w-surface-2)]"
              >
                + Passkey
              </button>
            )}
            <button
              type="button"
              onClick={onLockNow}
              className="rounded-full border border-[var(--w-border)] px-3 py-1 text-xs text-[var(--w-text)] hover:bg-[var(--w-surface-2)]"
            >
              Kunci sekarang
            </button>
          </div>
        )}

        <div className="mt-5 flex items-start gap-3 border-t border-[var(--w-border-soft)] pt-4">
          <IconTimer className="mt-0.5 h-5 w-5 shrink-0 text-[var(--w-mint)]" />
          <div className="w-full">
            <p className="text-[15px] font-medium text-[var(--w-text)]">
              Auto Logout
            </p>
            <p className="mt-0.5 text-xs text-[var(--w-muted)]">
              {data.security.autoLockMinutes > 0
                ? `Otomatis kunci/keluar kalau tidak dibuka selama ${
                    AUTO_LOGOUT_OPTIONS.find((o) => o.minutes === data.security.autoLockMinutes)
                      ?.label || `${data.security.autoLockMinutes} mnt`
                  }.`
                : "Auto logout sedang nonaktif."}
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              {AUTO_LOGOUT_OPTIONS.map((opt) => {
                const active = data.security.autoLockMinutes === opt.minutes;
                return (
                  <button
                    key={opt.minutes}
                    type="button"
                    onClick={() =>
                      onUpdateSecurity({ autoLockMinutes: opt.minutes })
                    }
                    className={`rounded-xl px-3.5 py-2 text-xs font-medium transition-colors ${
                      active
                        ? "bg-[var(--w-mint-soft)] text-[var(--w-mint)] ring-1 ring-[var(--w-mint)]/50"
                        : "border border-[var(--w-border)] text-[var(--w-muted)] hover:text-[var(--w-text)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {data.security.autoLockMinutes > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[var(--w-muted)]">Saat timeout:</span>
                <button
                  type="button"
                  onClick={() => onUpdateSecurity({ autoLogoutAction: "lock" })}
                  className={`rounded-full px-3 py-1 font-medium ${
                    data.security.autoLogoutAction === "lock"
                      ? "bg-[var(--w-mint-soft)] text-[var(--w-mint)] ring-1 ring-[var(--w-mint)]/50"
                      : "border border-[var(--w-border)] text-[var(--w-muted)]"
                  }`}
                >
                  Kunci layar
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSecurity({ autoLogoutAction: "signout" })}
                  className={`rounded-full px-3 py-1 font-medium ${
                    data.security.autoLogoutAction === "signout"
                      ? "bg-[var(--w-mint-soft)] text-[var(--w-mint)] ring-1 ring-[var(--w-mint)]/50"
                      : "border border-[var(--w-border)] text-[var(--w-muted)]"
                  }`}
                >
                  Logout akun
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Backup & Restore (JSON) */}
      <div className="rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-5">
        <div className="flex items-center gap-2.5 text-[15px] font-medium text-[var(--w-text)]">
          <IconCloudUpload className="h-5 w-5 text-[var(--w-mint)]" />
          <span>Backup & Restore (JSON)</span>
        </div>
        <p className="mt-1 text-xs text-[var(--w-muted)]">
          Cocok sama file backup WangI versi web.
        </p>

        <input
          ref={restoreInputRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={(e) => handleRestoreFile(e.target.files?.[0])}
        />

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleBackup}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--w-mint-btn)] py-3 text-sm font-medium text-[var(--w-mint-btn-text)] transition-opacity hover:opacity-95"
          >
            <Download className="h-4 w-4" />
            Backup
          </button>
          <button
            type="button"
            onClick={() => restoreInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--w-border)] bg-transparent py-3 text-sm font-medium text-[var(--w-text)] transition-colors hover:bg-[var(--w-surface-2)]"
          >
            <RotateCcw className="h-4 w-4" />
            Restore
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 text-center text-xs font-medium text-[var(--w-mint)]">
          <button
            type="button"
            onClick={() => setPeekJsonOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl py-2 hover:bg-[var(--w-surface-2)]"
          >
            <Code2 className="h-4 w-4" />
            Intip JSON
          </button>
          <button
            type="button"
            onClick={() => setPasteJsonOpen(true)}
            className="inline-flex items-center justify-center rounded-xl py-2 hover:bg-[var(--w-surface-2)]"
          >
            Tempel JSON
          </button>
        </div>
      </div>

      {/* Export laporan */}
      <div className="rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-5">
        <div className="mb-3.5 flex items-center gap-2.5 text-[15px] font-medium text-[var(--w-text)]">
          <IconFileDoc className="h-5 w-5 text-[var(--w-mint)]" />
          <span>Export laporan</span>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => exportTransactionsCsv(data.transactions, data.wallets, "wangi-semua-data")}
            className="w-full rounded-full border border-[var(--w-border)] py-3 text-sm font-medium text-[var(--w-text)] transition-colors hover:bg-[var(--w-surface-2)]"
          >
            Export semua data (.csv / Excel)
          </button>
          <button
            type="button"
            onClick={() => exportTransactionsCsv(periodTxs, data.wallets, "wangi-rekening-koran")}
            className="w-full rounded-full border border-[var(--w-border)] py-3 text-sm font-medium text-[var(--w-text)] transition-colors hover:bg-[var(--w-surface-2)]"
          >
            Rekening koran periode ini (.csv)
          </button>
          <button
            type="button"
            onClick={() => exportTransactionsCsv(data.transactions, data.wallets, "wangi-transaksi")}
            className="w-full rounded-full border border-[var(--w-border)] py-3 text-sm font-medium text-[var(--w-text)] transition-colors hover:bg-[var(--w-surface-2)]"
          >
            Export transaksi (CSV)
          </button>
        </div>
      </div>

      {/* Bersihin data */}
      <div className="rounded-[20px] border border-[var(--w-border)] bg-[var(--w-surface)] p-5">
        <div className="mb-3 flex items-center gap-2.5 text-[15px] font-medium text-[var(--w-text)]">
          <IconBrushClean className="h-5 w-5 text-[var(--w-amber)]" />
          <span>Bersihin data</span>
        </div>

        <div className="flex flex-col items-center divide-y divide-[var(--w-border-soft)] text-sm font-medium">
          <button
            type="button"
            onClick={() => setPendingClean("period")}
            className="w-full py-3.5 text-center text-[var(--w-amber)] hover:opacity-80"
          >
            Hapus riwayat transaksi periode ini
          </button>
          <button
            type="button"
            onClick={() => setPendingClean("before")}
            className="w-full py-3.5 text-center text-[var(--w-amber)] hover:opacity-80"
          >
            Bersihin data sebelum periode ini
          </button>
          <button
            type="button"
            onClick={() => setPendingClean("adj_period")}
            className="w-full py-3.5 text-center text-[var(--w-amber)] hover:opacity-80"
          >
            Hapus koreksi saldo periode ini
          </button>
          <button
            type="button"
            onClick={() => setPendingClean("adj_all")}
            className="w-full py-3.5 text-center text-[var(--w-rose)] hover:opacity-80"
          >
            Reset semua koreksi & saldo awal
          </button>
        </div>

        {pendingClean && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--w-amber-border)] bg-[var(--w-amber-bg)] p-3 text-xs text-[var(--w-amber)]">
            <span>Yakin mau menjalankan aksi bersih-bersih ini?</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  if (pendingClean === "period") {
                    onCleanPeriodTx();
                    flash("Transaksi periode ini dihapus.");
                  } else if (pendingClean === "before") {
                    onCleanBeforePeriod();
                    flash("Data sebelum periode ini dibersihkan.");
                  } else if (pendingClean === "adj_period") {
                    onResetAdjustments();
                    flash("Koreksi saldo dihapus.");
                  } else {
                    onResetAllAdjustmentsAndInitial();
                    flash("Semua koreksi & saldo awal direset.");
                  }
                  setPendingClean(null);
                }}
                className="rounded-lg bg-[var(--w-rose)] px-3 py-1 font-semibold text-white"
              >
                Ya, lanjut
              </button>
              <button
                type="button"
                onClick={() => setPendingClean(null)}
                className="rounded-lg border border-[var(--w-border)] bg-[var(--w-surface)] px-3 py-1 text-[var(--w-text)]"
              >
                Batal
              </button>
            </div>
          </div>
        )}
      </div>

      {/* PIN Setup Modal */}
      {pinModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-[22px] border border-[var(--w-border)] bg-[var(--w-surface)] p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-medium text-[var(--w-text)]">
                Atur PIN 6 Digit
              </h2>
              <button
                type="button"
                onClick={() => setPinModalOpen(false)}
                className="p-1 text-[var(--w-muted)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSavePin(e)} className="space-y-3">
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                autoFocus
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/[^\d]/g, ""))}
                placeholder="PIN baru (6 angka)"
                className="w-full rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-4 py-3 text-center font-mono text-lg tracking-widest text-[var(--w-text)] outline-none"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/[^\d]/g, ""))}
                placeholder="Ulangi PIN"
                className="w-full rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] px-4 py-3 text-center font-mono text-lg tracking-widest text-[var(--w-text)] outline-none"
              />
              <button
                type="submit"
                className="w-full rounded-full bg-[var(--w-mint-btn)] py-2.5 text-sm font-medium text-[var(--w-mint-btn-text)]"
              >
                Simpan PIN
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Intip JSON Modal */}
      {peekJsonOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[82vh] w-full max-w-lg flex-col rounded-[22px] border border-[var(--w-border)] bg-[var(--w-surface)] p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-medium text-[var(--w-text)]">Intip JSON</h2>
              <button
                type="button"
                onClick={() => setPeekJsonOpen(false)}
                className="p-1 text-[var(--w-muted)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <pre className="flex-1 overflow-auto rounded-xl bg-[var(--w-bg)] p-3 font-mono text-[11px] text-[var(--w-mint)]">
              {JSON.stringify(data, null, 2)}
            </pre>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(JSON.stringify(data, null, 2));
                flash("JSON disalin ke clipboard.");
              }}
              className="mt-3 w-full rounded-full bg-[var(--w-mint-btn)] py-2.5 text-sm font-medium text-[var(--w-mint-btn-text)]"
            >
              Salin JSON
            </button>
          </div>
        </div>
      )}

      {/* Tempel JSON Modal */}
      {pasteJsonOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-[22px] border border-[var(--w-border)] bg-[var(--w-surface)] p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-medium text-[var(--w-text)]">Tempel JSON</h2>
              <button
                type="button"
                onClick={() => setPasteJsonOpen(false)}
                className="p-1 text-[var(--w-muted)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <textarea
              rows={8}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder='Tempel isi file JSON backup WangI di sini...'
              className="w-full rounded-xl border border-[var(--w-border)] bg-[var(--w-bg)] p-3 font-mono text-xs text-[var(--w-text)] outline-none"
            />
            <button
              type="button"
              onClick={() => parseAndImport(pasteText)}
              className="mt-3 w-full rounded-full bg-[var(--w-mint-btn)] py-2.5 text-sm font-medium text-[var(--w-mint-btn-text)]"
            >
              Pulihkan Data
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

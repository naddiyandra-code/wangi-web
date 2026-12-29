import { useCallback, useEffect, useState } from "react";
import { Delete, KeyRound, Lock, LogIn } from "lucide-react";
import type { SecuritySettings } from "../types";
import { authenticatePasskey, verifyPin } from "../lib/security";
import { WangiLoginLogo } from "./WangiLogo";

interface LockScreenProps {
  mode: "locked" | "signed_out";
  reason?: string;
  displayName: string;
  security: SecuritySettings;
  onUnlock: () => void;
  onGoogleSignIn?: () => Promise<void>;
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "back"];

export function LockScreen({
  mode,
  reason,
  displayName,
  security,
  onUnlock,
  onGoogleSignIn,
}: LockScreenProps) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);

  const attemptVerify = useCallback(
    async (value: string) => {
      if (value.length !== 6) return;
      setChecking(true);
      setError("");
      try {
        const ok = await verifyPin(value, security.pinSalt, security.pinHash);
        if (ok) {
          setPin("");
          onUnlock();
        } else {
          setError("PIN salah, coba lagi ya.");
          setPin("");
        }
      } catch {
        setError("Gagal verifikasi PIN.");
        setPin("");
      } finally {
        setChecking(false);
      }
    },
    [security.pinHash, security.pinSalt, onUnlock]
  );

  const handleDigit = useCallback(
    (key: string) => {
      if (checking) return;
      setError("");
      if (key === "clear") {
        setPin("");
        return;
      }
      if (key === "back") {
        setPin((prev) => prev.slice(0, -1));
        return;
      }
      if (pin.length >= 6) return;
      const next = pin + key;
      setPin(next);
      if (next.length === 6) {
        void attemptVerify(next);
      }
    },
    [checking, pin, attemptVerify]
  );

  useEffect(() => {
    if (!security.pinEnabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= "0" && e.key <= "9") handleDigit(e.key);
      else if (e.key === "Backspace") handleDigit("back");
      else if (e.key === "Escape") handleDigit("clear");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [security.pinEnabled, handleDigit]);

  const handlePasskeyUnlock = async () => {
    if (!security.passkeyCredentialId) return;
    setError("");
    setChecking(true);
    try {
      const ok = await authenticatePasskey(security.passkeyCredentialId);
      if (ok) onUnlock();
      else setError("Passkey gagal diverifikasi.");
    } catch {
      setError("Passkey tidak tersedia di browser ini. Pakai PIN ya.");
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--w-bg)] p-6">
      <div className="w-full max-w-sm rounded-[24px] border border-[var(--w-border)] bg-[var(--w-surface)] p-7 shadow-xl">
        <div className="mb-6 flex flex-col items-center text-center">
          <WangiLoginLogo className="mb-4 h-24 w-24" />
          <div className="mb-2 flex items-center gap-1.5 text-[var(--w-mint)]">
            {mode === "signed_out" ? (
              <LogIn className="h-4 w-4" />
            ) : (
              <Lock className="h-4 w-4" />
            )}
            <h1 className="text-lg font-medium text-[var(--w-text)]">
              {mode === "signed_out" ? "Sesi Berakhir" : "WangI Terkunci"}
            </h1>
          </div>
          <p className="text-xs text-[var(--w-muted)]">
            {reason ||
              (security.pinEnabled
                ? `Masukkan PIN 6 digit buat buka ${displayName}.`
                : `Tekan tombol di bawah buat lanjut ke WangI.`)}
          </p>
        </div>

        {security.pinEnabled ? (
          <>
            <div className="mb-6 flex items-center justify-center gap-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className={`h-3.5 w-3.5 rounded-full border transition-all ${
                    idx < pin.length
                      ? "scale-110 border-[var(--w-mint)] bg-[var(--w-mint)]"
                      : "border-[var(--w-border)] bg-transparent"
                  }`}
                />
              ))}
            </div>

            {error && (
              <p className="mb-4 rounded-xl border border-[var(--w-rose)]/40 bg-[var(--w-rose-bg)] px-3 py-2 text-center text-xs text-[var(--w-rose)]">
                {error}
              </p>
            )}

            <div className="grid grid-cols-3 gap-2.5">
              {KEYS.map((key) => {
                if (key === "clear") {
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleDigit("clear")}
                      className="flex h-13 items-center justify-center rounded-2xl text-xs font-medium text-[var(--w-muted)] hover:bg-[var(--w-surface-2)]"
                    >
                      Hapus
                    </button>
                  );
                }
                if (key === "back") {
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleDigit("back")}
                      className="flex h-13 items-center justify-center rounded-2xl text-[var(--w-text)] hover:bg-[var(--w-surface-2)]"
                    >
                      <Delete className="h-5 w-5" />
                    </button>
                  );
                }
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleDigit(key)}
                    className="flex h-13 items-center justify-center rounded-2xl border border-[var(--w-border)] bg-[var(--w-bg)] font-mono text-lg text-[var(--w-text)] transition-colors hover:bg-[var(--w-surface-2)] active:scale-95"
                  >
                    {key}
                  </button>
                );
              })}
            </div>

            {security.passkeyEnabled && security.passkeyCredentialId && (
              <button
                type="button"
                onClick={() => void handlePasskeyUnlock()}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-[var(--w-border)] py-2.5 text-sm font-medium text-[var(--w-mint)] hover:bg-[var(--w-surface-2)]"
              >
                <KeyRound className="h-4 w-4" />
                Buka dengan Passkey
              </button>
            )}
          </>
        ) : (
          <div className="space-y-2.5">
            {mode === "signed_out" && onGoogleSignIn && (
              <button
                type="button"
                disabled={checking}
                onClick={async () => {
                  setError("");
                  setChecking(true);
                  try {
                    await onGoogleSignIn();
                    onUnlock();
                  } catch {
                    setError("Gagal masuk dengan Google. Coba lagi.");
                  } finally {
                    setChecking(false);
                  }
                }}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[var(--w-mint-btn)] py-3 text-sm font-medium text-[var(--w-mint-btn-text)]"
              >
                <LogIn className="h-4 w-4" />
                {checking ? "Menghubungkan..." : "Masuk dengan Google"}
              </button>
            )}
            <button
              type="button"
              onClick={onUnlock}
              className={`flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-medium ${
                mode === "signed_out" && onGoogleSignIn
                  ? "border border-[var(--w-border)] text-[var(--w-text)] hover:bg-[var(--w-surface-2)]"
                  : "bg-[var(--w-mint-btn)] text-[var(--w-mint-btn-text)]"
              }`}
            >
              <LogIn className="h-4 w-4" />
              {mode === "signed_out" && onGoogleSignIn
                ? "Lanjut mode lokal"
                : "Masuk lagi ke WangI"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import type {
  ActiveTab,
  BillItem,
  CategoryLimit,
  QuickPreset,
  ReceivableItem,
  RecurringTx,
  SavingsAccount,
  SecuritySettings,
  Transaction,
  UserPreferences,
  Wallet,
  WangiData,
} from "./types";
import {
  createId,
  getNowTime,
  getPeriodRange,
  getTodayIso,
} from "./lib/format";
import { loadWangiData, saveWangiData } from "./lib/storage";
import { auth, signInWithGoogle, signOutUser } from "./lib/firebase";
import {
  deleteBillFromCloud,
  deleteLimitFromCloud,
  deleteReceivableFromCloud,
  deleteRecurringFromCloud,
  deleteSavingsFromCloud,
  deleteTransactionFromCloud,
  deleteWalletFromCloud,
  loadUserDataFromCloud,
  saveBillToCloud,
  saveLimitToCloud,
  saveReceivableToCloud,
  saveRecurringToCloud,
  saveSavingsToCloud,
  saveTransactionToCloud,
  saveUserMetaToCloud,
  saveWalletToCloud,
  uploadAllDataToCloud,
} from "./lib/firestoreSync";
import { HeaderBar } from "./components/HeaderBar";
import { BottomNav } from "./components/BottomNav";
import { HomeView } from "./components/HomeView";
import { DompetView } from "./components/DompetView";
import { CatatView } from "./components/CatatView";
import { TagihanView } from "./components/TagihanView";
import { NabungView } from "./components/NabungView";
import { PiutangView } from "./components/PiutangView";
import { SettingsView } from "./components/SettingsView";
import { RecordSheet } from "./components/RecordSheet";
import { LockScreen } from "./components/LockScreen";

export default function App() {
  const [data, setData] = useState<WangiData>(() => loadWangiData());
  const [activeTab, setActiveTab] = useState<ActiveTab>("home");
  const [prevTab, setPrevTab] = useState<ActiveTab>("home");
  const [periodOffset, setPeriodOffset] = useState(0);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const [sessionState, setSessionState] = useState<"active" | "locked" | "signed_out">(() =>
    loadWangiData().security.pinEnabled ? "locked" : "active"
  );
  const [lockReason, setLockReason] = useState<string | undefined>(undefined);
  const [idleWarningSec, setIdleWarningSec] = useState<number | null>(null);
  const [toast, setToast] = useState("");
  const lastActivityRef = useRef(Date.now());
  const dataRef = useRef(data);

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2400);
  }, []);

  // Save to localStorage cache
  useEffect(() => {
    saveWangiData(data);
  }, [data]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const pullFromCloud = useCallback(
    async (user: User, uploadIfMissing = false) => {
      setCloudSyncing(true);
      try {
        const res = await loadUserDataFromCloud(user);
        if (res.exists && res.data) {
          setData(res.data);
          showToast("Data cloud dimuat");
        } else if (uploadIfMissing) {
          await uploadAllDataToCloud(user, dataRef.current);
          showToast("Data awal diupload ke Firebase");
        }
      } catch (err) {
        console.error("Cloud sync load error:", err);
        showToast("Gagal sinkronisasi cloud");
      } finally {
        setCloudSyncing(false);
      }
    },
    [showToast]
  );

  // Pull existing cloud data once auth state is ready and user is signed in
  useEffect(() => {
    if (!authReady || !authUser) return;
    void pullFromCloud(authUser, false);
  }, [authReady, authUser, pullFromCloud]);

  const handleGoogleSignIn = useCallback(async () => {
    const user = await signInWithGoogle();
    await pullFromCloud(user, true);
  }, [pullFromCloud]);

  const handleGoogleSignOut = useCallback(async () => {
    await signOutUser();
    setAuthUser(null);
  }, []);

  const handleSyncLocalToCloud = useCallback(async () => {
    if (!authUser) return;
    setCloudSyncing(true);
    try {
      await uploadAllDataToCloud(authUser, dataRef.current);
    } finally {
      setCloudSyncing(false);
    }
  }, [authUser]);

  const handleRefreshFromCloud = useCallback(async () => {
    if (!authUser) return;
    await pullFromCloud(authUser, false);
  }, [authUser, pullFromCloud]);

  const runCloudTask = useCallback(
    (task: Promise<void>) => {
      task.catch((err) => {
        console.error("Cloud write failed:", err);
        showToast("Gagal menyimpan perubahan ke cloud");
      });
    },
    [showToast]
  );

  // Apply theme (auto / dark / light)
  useEffect(() => {
    const apply = () => {
      const root = document.documentElement;
      const mode = data.preferences.theme;
      const prefersDark =
        window.matchMedia &&
        window.matchMedia("(prefers-color-scheme: dark)").matches;
      const isDark = mode === "dark" || (mode === "auto" && prefersDark);
      if (isDark) root.classList.add("dark");
      else root.classList.remove("dark");
    };
    apply();
    if (data.preferences.theme === "auto" && window.matchMedia) {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener("change", apply);
      return () => mq.removeEventListener("change", apply);
    }
  }, [data.preferences.theme]);

  // Auto Logout idle timer
  useEffect(() => {
    const minutes = data.security.autoLockMinutes;
    if (sessionState !== "active" || !minutes || minutes <= 0) {
      setIdleWarningSec(null);
      return;
    }

    const timeoutMs = minutes * 60 * 1000;
    const warnMs = 15 * 1000;
    lastActivityRef.current = Date.now();

    let lastReset = Date.now();
    const mark = () => {
      const now = Date.now();
      if (now - lastReset > 500) {
        lastReset = now;
        lastActivityRef.current = now;
        setIdleWarningSec(null);
      }
    };

    const events = ["pointerdown", "keydown", "mousemove", "scroll", "touchstart"];
    events.forEach((ev) => window.addEventListener(ev, mark, { passive: true }));

    const timer = window.setInterval(() => {
      const remain = timeoutMs - (Date.now() - lastActivityRef.current);
      if (remain <= 0) {
        setIdleWarningSec(null);
        if (data.security.autoLogoutAction === "signout") {
          if (authUser) {
            void signOutUser().catch(() => {});
          }
          setSessionState("signed_out");
          setLockReason(`Sesi berakhir otomatis setelah tidak aktif ${minutes} menit.`);
        } else {
          setSessionState("locked");
          setLockReason(`Otomatis terkunci setelah tidak aktif ${minutes} menit.`);
        }
      } else if (remain <= warnMs) {
        setIdleWarningSec(Math.ceil(remain / 1000));
      } else {
        setIdleWarningSec(null);
      }
    }, 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, mark));
      window.clearInterval(timer);
    };
  }, [sessionState, data.security.autoLockMinutes, data.security.autoLogoutAction, authUser]);

  const period = useMemo(
    () => getPeriodRange(data.preferences.periodStartDay, periodOffset),
    [data.preferences.periodStartDay, periodOffset]
  );

  const navigate = (tab: ActiveTab) => {
    if (tab === "settings" && activeTab !== "settings") {
      setPrevTab(activeTab);
    }
    setActiveTab(tab);
  };

  const handleSaveTx = (tx: Transaction) => {
    setData((prev) => {
      const exists = prev.transactions.some((t) => t.id === tx.id);
      return {
        ...prev,
        transactions: exists
          ? prev.transactions.map((t) => (t.id === tx.id ? tx : t))
          : [tx, ...prev.transactions],
      };
    });
    if (authUser) runCloudTask(saveTransactionToCloud(authUser.uid, tx));
    showToast(editingTx ? "Catatan diperbarui" : "Berhasil dicatat!");
  };

  const handleDeleteTx = (id: string) => {
    setData((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }));
    if (authUser) runCloudTask(deleteTransactionFromCloud(authUser.uid, id));
    showToast("Catatan dihapus");
  };

  const handleQuickLog = (preset: QuickPreset) => {
    const tx: Transaction = {
      id: createId("tx"),
      type: "expense",
      amount: preset.amount,
      title: preset.label,
      category: preset.category,
      walletId: data.wallets.some((w) => w.id === preset.walletId)
        ? preset.walletId
        : data.wallets[0]?.id || "",
      paymentMethod: preset.paymentMethod,
      date: getTodayIso(),
      time: getNowTime(),
      source: "quick",
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({ ...prev, transactions: [tx, ...prev.transactions] }));
    if (authUser) runCloudTask(saveTransactionToCloud(authUser.uid, tx));
    showToast(`Catat kilat: ${preset.label}`);
  };

  const handleSaveWallet = (wallet: Wallet) => {
    setData((prev) => {
      const exists = prev.wallets.some((w) => w.id === wallet.id);
      return {
        ...prev,
        wallets: exists
          ? prev.wallets.map((w) => (w.id === wallet.id ? wallet : w))
          : [...prev.wallets, wallet],
      };
    });
    if (authUser) runCloudTask(saveWalletToCloud(authUser.uid, wallet));
  };

  const handleDeleteWallet = (id: string) => {
    const removedTxs = data.transactions.filter(
      (t) => t.walletId === id || t.toWalletId === id
    );
    setData((prev) => {
      if (prev.wallets.length <= 1) return prev;
      return {
        ...prev,
        wallets: prev.wallets.filter((w) => w.id !== id),
        transactions: prev.transactions.filter(
          (t) => t.walletId !== id && t.toWalletId !== id
        ),
      };
    });
    if (authUser && data.wallets.length > 1) {
      runCloudTask(
        Promise.all([
          deleteWalletFromCloud(authUser.uid, id),
          ...removedTxs.map((t) => deleteTransactionFromCloud(authUser.uid, t.id)),
        ]).then(() => undefined)
      );
    }
  };

  const handleTransfer = (fromId: string, toId: string, amount: number) => {
    const fromName = data.wallets.find((w) => w.id === fromId)?.name || "";
    const toName = data.wallets.find((w) => w.id === toId)?.name || "";
    const tx: Transaction = {
      id: createId("tx"),
      type: "transfer",
      amount,
      title: `Pindah saldo ${fromName} → ${toName}`,
      category: "Transfer",
      walletId: fromId,
      toWalletId: toId,
      date: getTodayIso(),
      time: getNowTime(),
      source: "manual",
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({ ...prev, transactions: [tx, ...prev.transactions] }));
    if (authUser) runCloudTask(saveTransactionToCloud(authUser.uid, tx));
    showToast("Saldo berhasil dipindahkan");
  };

  const handleSaveBill = (bill: BillItem) => {
    setData((prev) => {
      const exists = prev.bills.some((b) => b.id === bill.id);
      return {
        ...prev,
        bills: exists
          ? prev.bills.map((b) => (b.id === bill.id ? bill : b))
          : [...prev.bills, bill],
      };
    });
    if (authUser) runCloudTask(saveBillToCloud(authUser.uid, bill));
  };

  const handleToggleBillPaid = (bill: BillItem) => {
    const updated: BillItem = {
      ...bill,
      paid: !bill.paid,
      paidDate: !bill.paid ? getTodayIso() : undefined,
    };
    setData((prev) => ({
      ...prev,
      bills: prev.bills.map((b) => (b.id === bill.id ? updated : b)),
    }));
    if (authUser) runCloudTask(saveBillToCloud(authUser.uid, updated));
    showToast(bill.paid ? "Status lunas dibatalkan" : "Ditandai lunas!");
  };

  const handleSaveSavings = (acc: SavingsAccount) => {
    setData((prev) => {
      const exists = prev.savings.some((s) => s.id === acc.id);
      return {
        ...prev,
        savings: exists
          ? prev.savings.map((s) => (s.id === acc.id ? acc : s))
          : [...prev.savings, acc],
      };
    });
    if (authUser) runCloudTask(saveSavingsToCloud(authUser.uid, acc));
  };

  const handleSaveReceivable = (item: ReceivableItem) => {
    setData((prev) => {
      const exists = prev.receivables.some((r) => r.id === item.id);
      return {
        ...prev,
        receivables: exists
          ? prev.receivables.map((r) => (r.id === item.id ? item : r))
          : [item, ...prev.receivables],
      };
    });
    if (authUser) runCloudTask(saveReceivableToCloud(authUser.uid, item));
  };

  const handleSaveLimit = (lim: CategoryLimit) => {
    setData((prev) => {
      const exists = prev.limits.some((l) => l.id === lim.id);
      return {
        ...prev,
        limits: exists
          ? prev.limits.map((l) => (l.id === lim.id ? lim : l))
          : [...prev.limits, lim],
      };
    });
    if (authUser) runCloudTask(saveLimitToCloud(authUser.uid, lim));
  };

  const handleUpdatePrefs = (patch: Partial<UserPreferences>) => {
    const nextPrefs = { ...dataRef.current.preferences, ...patch };
    setData((prev) => ({ ...prev, preferences: { ...prev.preferences, ...patch } }));
    if (authUser) {
      runCloudTask(saveUserMetaToCloud(authUser, nextPrefs, dataRef.current.security));
    }
  };

  const handleUpdateSecurity = (patch: Partial<SecuritySettings>) => {
    const nextSec = { ...dataRef.current.security, ...patch };
    setData((prev) => ({ ...prev, security: { ...prev.security, ...patch } }));
    if (authUser) {
      runCloudTask(saveUserMetaToCloud(authUser, dataRef.current.preferences, nextSec));
    }
  };

  if (sessionState !== "active") {
    return (
      <LockScreen
        mode={sessionState}
        reason={lockReason}
        displayName={data.preferences.displayName}
        security={data.security}
        onGoogleSignIn={sessionState === "signed_out" ? handleGoogleSignIn : undefined}
        onUnlock={() => {
          lastActivityRef.current = Date.now();
          setLockReason(undefined);
          setSessionState("active");
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[var(--w-bg)] text-[var(--w-text)]">
      <HeaderBar
        activeTab={activeTab}
        language={data.preferences.language}
        hideBalances={data.preferences.hideBalances}
        theme={data.preferences.theme}
        period={period}
        showPeriodBar={activeTab !== "settings"}
        onToggleLang={() =>
          handleUpdatePrefs({
            language: data.preferences.language === "id" ? "en" : "id",
          })
        }
        onToggleHide={() =>
          handleUpdatePrefs({ hideBalances: !data.preferences.hideBalances })
        }
        onCycleTheme={() =>
          handleUpdatePrefs({
            theme:
              data.preferences.theme === "dark"
                ? "light"
                : data.preferences.theme === "light"
                  ? "auto"
                  : "dark",
          })
        }
        onOpenSettings={() => navigate("settings")}
        onBackFromSettings={() => setActiveTab(prevTab === "settings" ? "home" : prevTab)}
        onHome={() => navigate("home")}
        onPrevPeriod={() => setPeriodOffset((p) => p - 1)}
        onNextPeriod={() => setPeriodOffset((p) => p + 1)}
        onResetPeriod={() => setPeriodOffset(0)}
      />

      {idleWarningSec !== null && (
        <div className="border-b border-[var(--w-amber-border)] bg-[var(--w-amber-bg)] px-4 py-2 text-center text-xs text-[var(--w-amber)]">
          Layar akan terkunci otomatis dalam {idleWarningSec} detik.
        </div>
      )}

      <main className="mx-auto max-w-[760px] px-4 pb-28 pt-3.5">
        {activeTab === "home" && (
          <HomeView
            data={data}
            period={period}
            hideBalances={data.preferences.hideBalances}
            onNavigate={navigate}
            onSaveLimit={handleSaveLimit}
            onDeleteLimit={(id) => {
              setData((prev) => ({
                ...prev,
                limits: prev.limits.filter((l) => l.id !== id),
              }));
              if (authUser) runCloudTask(deleteLimitFromCloud(authUser.uid, id));
            }}
          />
        )}

        {activeTab === "dompet" && (
          <DompetView
            data={data}
            period={period}
            hideBalances={data.preferences.hideBalances}
            onSaveWallet={handleSaveWallet}
            onDeleteWallet={handleDeleteWallet}
            onTransfer={handleTransfer}
          />
        )}

        {activeTab === "catat" && (
          <CatatView
            data={data}
            period={period}
            hideBalances={data.preferences.hideBalances}
            onQuickLog={handleQuickLog}
            onEditTx={(tx) => {
              setEditingTx(tx);
              setSheetOpen(true);
            }}
            onDeleteTx={handleDeleteTx}
            onSaveRecurring={(item: RecurringTx) => {
              setData((prev) => ({ ...prev, recurring: [...prev.recurring, item] }));
              if (authUser) runCloudTask(saveRecurringToCloud(authUser.uid, item));
            }}
            onDeleteRecurring={(id) => {
              setData((prev) => ({
                ...prev,
                recurring: prev.recurring.filter((r) => r.id !== id),
              }));
              if (authUser) runCloudTask(deleteRecurringFromCloud(authUser.uid, id));
            }}
            onRunRecurring={(item) => {
              const tx: Transaction = {
                id: createId("tx"),
                type: item.type,
                amount: item.amount,
                title: item.title,
                category: item.category,
                walletId: data.wallets.some((w) => w.id === item.walletId)
                  ? item.walletId
                  : data.wallets[0]?.id || "",
                paymentMethod: item.paymentMethod,
                date: getTodayIso(),
                time: getNowTime(),
                source: "recurring",
                createdAt: new Date().toISOString(),
              };
              setData((prev) => ({ ...prev, transactions: [tx, ...prev.transactions] }));
              if (authUser) runCloudTask(saveTransactionToCloud(authUser.uid, tx));
              showToast(`Dicatat: ${item.title}`);
            }}
          />
        )}

        {activeTab === "tagihan" && (
          <TagihanView
            data={data}
            period={period}
            hideBalances={data.preferences.hideBalances}
            onSaveBill={handleSaveBill}
            onDeleteBill={(id) => {
              setData((prev) => ({
                ...prev,
                bills: prev.bills.filter((b) => b.id !== id),
              }));
              if (authUser) runCloudTask(deleteBillFromCloud(authUser.uid, id));
            }}
            onTogglePaid={handleToggleBillPaid}
          />
        )}

        {activeTab === "nabung" && (
          <NabungView
            data={data}
            hideBalances={data.preferences.hideBalances}
            onSaveSavings={handleSaveSavings}
            onDeleteSavings={(id) => {
              setData((prev) => ({
                ...prev,
                savings: prev.savings.filter((s) => s.id !== id),
              }));
              if (authUser) runCloudTask(deleteSavingsFromCloud(authUser.uid, id));
            }}
          />
        )}

        {activeTab === "piutang" && (
          <PiutangView
            data={data}
            hideBalances={data.preferences.hideBalances}
            onSaveReceivable={handleSaveReceivable}
            onDeleteReceivable={(id) => {
              setData((prev) => ({
                ...prev,
                receivables: prev.receivables.filter((r) => r.id !== id),
              }));
              if (authUser) runCloudTask(deleteReceivableFromCloud(authUser.uid, id));
            }}
          />
        )}

        {activeTab === "settings" && (
          <SettingsView
            data={data}
            period={period}
            authUser={authUser}
            cloudSyncing={cloudSyncing}
            onGoogleSignIn={handleGoogleSignIn}
            onGoogleSignOut={handleGoogleSignOut}
            onSyncLocalToCloud={handleSyncLocalToCloud}
            onRefreshFromCloud={handleRefreshFromCloud}
            onUpdatePreferences={handleUpdatePrefs}
            onUpdateSecurity={handleUpdateSecurity}
            onImportData={(next) => {
              setData(next);
              if (authUser) {
                runCloudTask(uploadAllDataToCloud(authUser, next));
              }
            }}
            onCleanPeriodTx={() => {
              const toDelete = data.transactions.filter(
                (t) => t.date >= period.startDate && t.date <= period.endDate
              );
              setData((prev) => ({
                ...prev,
                transactions: prev.transactions.filter(
                  (t) => t.date < period.startDate || t.date > period.endDate
                ),
              }));
              if (authUser && toDelete.length > 0) {
                runCloudTask(
                  Promise.all(
                    toDelete.map((t) => deleteTransactionFromCloud(authUser.uid, t.id))
                  ).then(() => undefined)
                );
              }
            }}
            onCleanBeforePeriod={() => {
              const toDelete = data.transactions.filter(
                (t) => t.date < period.startDate
              );
              setData((prev) => ({
                ...prev,
                transactions: prev.transactions.filter(
                  (t) => t.date >= period.startDate
                ),
              }));
              if (authUser && toDelete.length > 0) {
                runCloudTask(
                  Promise.all(
                    toDelete.map((t) => deleteTransactionFromCloud(authUser.uid, t.id))
                  ).then(() => undefined)
                );
              }
            }}
            onResetAdjustments={() => {
              const updated = data.wallets.map((w) => ({ ...w, adjustment: 0 }));
              setData((prev) => ({ ...prev, wallets: updated }));
              if (authUser) {
                runCloudTask(
                  Promise.all(
                    updated.map((w) => saveWalletToCloud(authUser.uid, w))
                  ).then(() => undefined)
                );
              }
            }}
            onResetAllAdjustmentsAndInitial={() => {
              const updated = data.wallets.map((w) => ({
                ...w,
                initialBalance: 0,
                adjustment: 0,
              }));
              setData((prev) => ({ ...prev, wallets: updated }));
              if (authUser) {
                runCloudTask(
                  Promise.all(
                    updated.map((w) => saveWalletToCloud(authUser.uid, w))
                  ).then(() => undefined)
                );
              }
            }}
            onLockNow={() => {
              setLockReason("WangI dikunci secara manual.");
              setSessionState("locked");
            }}
          />
        )}
      </main>

      {activeTab !== "settings" && (
        <BottomNav
          activeTab={activeTab}
          language={data.preferences.language}
          showFab={true}
          onNavigate={navigate}
          onOpenRecordSheet={() => {
            setEditingTx(null);
            setSheetOpen(true);
          }}
        />
      )}

      <RecordSheet
        open={sheetOpen}
        wallets={data.wallets}
        editing={editingTx}
        onClose={() => {
          setSheetOpen(false);
          setEditingTx(null);
        }}
        onSave={handleSaveTx}
      />

      {toast && (
        <div className="pointer-events-none fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-full border border-[var(--w-border)] bg-[var(--w-surface)] px-4 py-2 text-xs font-medium text-[var(--w-mint)] shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}

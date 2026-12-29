import type { User } from "firebase/auth";
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type FieldValue,
} from "firebase/firestore";
import type {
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
} from "../types";
import { createDefaultData } from "./seedData";
import { db, handleFirestoreError, OperationType } from "./firebase";
import { getTodayIso } from "./format";

function safeId(id: string, fallbackPrefix = "item"): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 128);
  return cleaned.length > 0 ? cleaned : `${fallbackPrefix}_${Date.now()}`;
}

function clampStr(value: string | undefined, max: number): string {
  return (value || "").slice(0, max);
}

function clampNum(value: number | undefined, min: number, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(max, Math.max(min, n));
}

function safeDateStr(value: string | undefined): string {
  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return getTodayIso();
}

function sanitizePreferences(prefs: UserPreferences) {
  const out: Record<string, string | number | boolean> = {
    displayName: clampStr(prefs.displayName || "WangI", 100),
    hideBalances: Boolean(prefs.hideBalances),
    theme: ["auto", "dark", "light"].includes(prefs.theme) ? prefs.theme : "dark",
    language: prefs.language === "en" ? "en" : "id",
    periodStartDay: Math.min(28, Math.max(1, Math.round(prefs.periodStartDay || 25))),
  };
  if (prefs.lastBackupDate && /^\d{4}-\d{2}-\d{2}$/.test(prefs.lastBackupDate)) {
    out.lastBackupDate = prefs.lastBackupDate;
  }
  return out;
}

function sanitizeSecurity(sec: SecuritySettings) {
  const out: Record<string, string | number | boolean> = {
    pinEnabled: Boolean(sec.pinEnabled),
    pinHash: clampStr(sec.pinHash, 256),
    pinSalt: clampStr(sec.pinSalt, 128),
    passkeyEnabled: Boolean(sec.passkeyEnabled),
    autoLockMinutes: clampNum(sec.autoLockMinutes, 0, 10080),
    autoLogoutAction: sec.autoLogoutAction === "signout" ? "signout" : "lock",
  };
  if (sec.passkeyCredentialId) {
    out.passkeyCredentialId = clampStr(sec.passkeyCredentialId, 512);
  }
  return out;
}

function buildWalletPayload(w: Wallet, uid: string, isCreate: boolean) {
  const id = safeId(w.id, "w");
  const payload: Record<string, string | number | FieldValue> = {
    id,
    ownerId: uid,
    name: clampStr(w.name.trim() || "Dompet", 80),
    type: ["cash", "bank", "ewallet", "savings"].includes(w.type) ? w.type : "bank",
    initialBalance: clampNum(w.initialBalance, -1e12, 1e12),
    color: clampStr(w.color || "#8DCBA3", 32),
    updatedAt: serverTimestamp(),
  };
  if (w.adjustment !== undefined) {
    payload.adjustment = clampNum(w.adjustment, -1e12, 1e12);
  }
  if (w.accountHint) {
    payload.accountHint = clampStr(w.accountHint, 80);
  }
  if (isCreate) payload.createdAt = serverTimestamp();
  return { id, payload };
}

function buildTxPayload(tx: Transaction, uid: string, isCreate: boolean) {
  const id = safeId(tx.id, "tx");
  const payload: Record<string, string | number | FieldValue | Array<Record<string, string | number>>> = {
    id,
    ownerId: uid,
    type: ["income", "expense", "transfer"].includes(tx.type) ? tx.type : "expense",
    amount: clampNum(tx.amount, 0, 1e12),
    title: clampStr(tx.title.trim() || "Transaksi", 160),
    category: clampStr(tx.category.trim() || "Lainnya", 64),
    walletId: safeId(tx.walletId || "w_default", "w"),
    date: safeDateStr(tx.date),
    updatedAt: serverTimestamp(),
  };
  if (tx.toWalletId) payload.toWalletId = safeId(tx.toWalletId, "w");
  if (tx.paymentMethod) payload.paymentMethod = clampStr(tx.paymentMethod, 64);
  if (tx.time) payload.time = clampStr(tx.time, 8);
  if (tx.notes !== undefined && tx.notes !== "") payload.notes = clampStr(tx.notes, 1000);
  if (tx.tag && ["piutang", "utang", "tagihan", "nabung"].includes(tx.tag)) {
    payload.tag = tx.tag;
  }
  if (Array.isArray(tx.receiptItems) && tx.receiptItems.length > 0) {
    payload.receiptItems = tx.receiptItems.slice(0, 50).map((it) => ({
      name: clampStr(it.name, 100),
      qty: clampNum(it.qty, 0, 10000),
      price: clampNum(it.price, 0, 1e12),
    }));
  }
  if (tx.source && ["manual", "receipt_scan", "quick", "recurring"].includes(tx.source)) {
    payload.source = tx.source;
  }
  if (tx.createdAt) payload.clientCreatedAt = clampStr(tx.createdAt, 64);
  if (isCreate) payload.createdAt = serverTimestamp();
  return { id, payload };
}

function buildQuickPresetPayload(p: QuickPreset, uid: string, isCreate: boolean) {
  const id = safeId(p.id, "qp");
  const payload: Record<string, string | number | FieldValue> = {
    id,
    ownerId: uid,
    label: clampStr(p.label.trim() || "Catat kilat", 80),
    amount: clampNum(p.amount, 0, 1e12),
    category: clampStr(p.category.trim() || "Lainnya", 64),
    paymentMethod: clampStr(p.paymentMethod || "", 64),
    walletId: safeId(p.walletId || "w_default", "w"),
    updatedAt: serverTimestamp(),
  };
  if (isCreate) payload.createdAt = serverTimestamp();
  return { id, payload };
}

function buildRecurringPayload(r: RecurringTx, uid: string, isCreate: boolean) {
  const id = safeId(r.id, "rec");
  const payload: Record<string, string | number | boolean | FieldValue> = {
    id,
    ownerId: uid,
    title: clampStr(r.title.trim() || "Rutin", 120),
    type: r.type === "income" ? "income" : "expense",
    amount: clampNum(r.amount, 0, 1e12),
    category: clampStr(r.category.trim() || "Lainnya", 64),
    paymentMethod: clampStr(r.paymentMethod || "", 64),
    walletId: safeId(r.walletId || "w_default", "w"),
    dayOfMonth: Math.min(31, Math.max(1, Math.round(r.dayOfMonth || 1))),
    active: Boolean(r.active),
    updatedAt: serverTimestamp(),
  };
  if (isCreate) payload.createdAt = serverTimestamp();
  return { id, payload };
}

function buildBillPayload(b: BillItem, uid: string, isCreate: boolean) {
  const id = safeId(b.id, "bill");
  const payload: Record<string, string | number | boolean | FieldValue> = {
    id,
    ownerId: uid,
    title: clampStr(b.title.trim() || "Tagihan", 140),
    kind: ["Utang", "Tagihan", "Cicilan"].includes(b.kind) ? b.kind : "Tagihan",
    amount: clampNum(b.amount, 0, 1e12),
    dueDate: safeDateStr(b.dueDate),
    paid: Boolean(b.paid),
    updatedAt: serverTimestamp(),
  };
  if (b.paid && b.paidDate && /^\d{4}-\d{2}-\d{2}$/.test(b.paidDate)) {
    payload.paidDate = b.paidDate;
  } else if (!isCreate) {
    payload.paidDate = deleteField();
  }
  if (b.walletId) payload.walletId = safeId(b.walletId, "w");
  if (b.notes) payload.notes = clampStr(b.notes, 600);
  if (isCreate) payload.createdAt = serverTimestamp();
  return { id, payload };
}

function buildSavingsPayload(s: SavingsAccount, uid: string, isCreate: boolean) {
  const id = safeId(s.id, "sav");
  const payload: Record<string, string | number | FieldValue | Array<Record<string, string | number>>> = {
    id,
    ownerId: uid,
    name: clampStr(s.name.trim() || "Tabungan", 120),
    walletId: safeId(s.walletId || "w_default", "w"),
    currentAmount: clampNum(s.currentAmount, 0, 1e12),
    history: (Array.isArray(s.history) ? s.history : []).slice(0, 100).map((h) => ({
      id: safeId(h.id, "sh"),
      type: h.type === "withdraw" ? "withdraw" : "deposit",
      amount: clampNum(h.amount, 0, 1e12),
      date: safeDateStr(h.date),
      note: clampStr(h.note, 200),
    })),
    updatedAt: serverTimestamp(),
  };
  if (s.targetAmount !== undefined) {
    payload.targetAmount = clampNum(s.targetAmount, 0, 1e12);
  }
  if (isCreate) payload.createdAt = serverTimestamp();
  return { id, payload };
}

function buildReceivablePayload(r: ReceivableItem, uid: string, isCreate: boolean) {
  const id = safeId(r.id, "rcv");
  const payload: Record<string, string | number | FieldValue | Array<Record<string, string | number>>> = {
    id,
    ownerId: uid,
    person: clampStr(r.person.trim() || "Teman", 100),
    totalAmount: clampNum(r.totalAmount, 0, 1e12),
    paidAmount: clampNum(r.paidAmount, 0, 1e12),
    lentDate: safeDateStr(r.lentDate),
    repayments: (Array.isArray(r.repayments) ? r.repayments : []).slice(0, 100).map((rep) => ({
      id: safeId(rep.id, "rp"),
      amount: clampNum(rep.amount, 0, 1e12),
      date: safeDateStr(rep.date),
      note: clampStr(rep.note, 200),
    })),
    updatedAt: serverTimestamp(),
  };
  if (r.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(r.dueDate)) {
    payload.dueDate = r.dueDate;
  } else if (!isCreate) {
    payload.dueDate = deleteField();
  }
  if (r.walletId) payload.walletId = safeId(r.walletId, "w");
  if (r.notes) payload.notes = clampStr(r.notes, 600);
  if (isCreate) payload.createdAt = serverTimestamp();
  return { id, payload };
}

function buildLimitPayload(l: CategoryLimit, uid: string, isCreate: boolean) {
  const id = safeId(l.id, "lim");
  const payload: Record<string, string | number | FieldValue> = {
    id,
    ownerId: uid,
    category: clampStr(l.category.trim() || "Lainnya", 64),
    monthlyLimit: clampNum(l.monthlyLimit, 0, 1e12),
    updatedAt: serverTimestamp(),
  };
  if (isCreate) payload.createdAt = serverTimestamp();
  return { id, payload };
}

export interface CloudLoadResult {
  exists: boolean;
  data: WangiData | null;
}

async function listOwnedSubcollection<T>(
  uid: string,
  subName: string,
  maxDocs = 500
): Promise<T[]> {
  const path = `users/${uid}/${subName}`;
  try {
    const q = query(
      collection(db, path),
      where("ownerId", "==", uid),
      limit(maxDocs)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as T);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadUserDataFromCloud(user: User): Promise<CloudLoadResult> {
  const uid = user.uid;
  const profilePath = `users/${uid}`;
  let profileSnap;
  try {
    profileSnap = await getDoc(doc(db, profilePath));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  if (!profileSnap.exists()) {
    return { exists: false, data: null };
  }

  const profile = profileSnap.data() as {
    displayName?: string;
    version?: number;
    preferences?: Partial<UserPreferences>;
    security?: Partial<SecuritySettings>;
  };

  const [
    wallets,
    transactions,
    quickPresets,
    recurring,
    bills,
    savings,
    receivables,
    limits,
  ] = await Promise.all([
    listOwnedSubcollection<Wallet>(uid, "wallets", 100),
    listOwnedSubcollection<Transaction>(uid, "transactions", 1000),
    listOwnedSubcollection<QuickPreset>(uid, "quickPresets", 100),
    listOwnedSubcollection<RecurringTx>(uid, "recurring", 100),
    listOwnedSubcollection<BillItem>(uid, "bills", 300),
    listOwnedSubcollection<SavingsAccount>(uid, "savings", 100),
    listOwnedSubcollection<ReceivableItem>(uid, "receivables", 200),
    listOwnedSubcollection<CategoryLimit>(uid, "limits", 100),
  ]);

  const fallback = createDefaultData();
  const normalizedTxs = transactions
    .map((tx) => ({
      ...tx,
      createdAt:
        typeof (tx as unknown as { clientCreatedAt?: string }).clientCreatedAt === "string"
          ? (tx as unknown as { clientCreatedAt: string }).clientCreatedAt
          : typeof tx.createdAt === "string"
            ? tx.createdAt
            : new Date().toISOString(),
    }))
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return (b.time || "").localeCompare(a.time || "");
    });

  return {
    exists: true,
    data: {
      version: 2,
      wallets: wallets.length > 0 ? wallets : fallback.wallets,
      transactions: normalizedTxs,
      quickPresets,
      recurring,
      bills,
      savings,
      receivables,
      limits,
      preferences: {
        ...fallback.preferences,
        ...(profile.preferences || {}),
        displayName:
          profile.preferences?.displayName ||
          profile.displayName ||
          user.displayName ||
          "WangI",
      },
      security: {
        ...fallback.security,
        ...(profile.security || {}),
      },
    },
  };
}

async function listOwnedDocIds(uid: string, subName: string, maxDocs = 2000): Promise<Set<string>> {
  const path = `users/${uid}/${subName}`;
  try {
    const q = query(collection(db, path), where("ownerId", "==", uid), limit(maxDocs));
    const snap = await getDocs(q);
    return new Set(snap.docs.map((d) => d.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function uploadAllDataToCloud(user: User, data: WangiData): Promise<void> {
  const uid = user.uid;
  const profilePath = `users/${uid}`;

  const existingProfile = await getDoc(doc(db, profilePath)).catch((error) => {
    handleFirestoreError(error, OperationType.GET, profilePath);
  });

  const profileExists = existingProfile.exists();

  // Collect existing IDs so we never overwrite immutable createdAt on existing docs
  const [
    existingWallets,
    existingTxs,
    existingPresets,
    existingRecurring,
    existingBills,
    existingSavings,
    existingReceivables,
    existingLimits,
  ] = profileExists
    ? await Promise.all([
        listOwnedDocIds(uid, "wallets", 200),
        listOwnedDocIds(uid, "transactions", 2000),
        listOwnedDocIds(uid, "quickPresets", 200),
        listOwnedDocIds(uid, "recurring", 200),
        listOwnedDocIds(uid, "bills", 500),
        listOwnedDocIds(uid, "savings", 200),
        listOwnedDocIds(uid, "receivables", 300),
        listOwnedDocIds(uid, "limits", 200),
      ])
    : [
        new Set<string>(),
        new Set<string>(),
        new Set<string>(),
        new Set<string>(),
        new Set<string>(),
        new Set<string>(),
        new Set<string>(),
        new Set<string>(),
      ];

  type BatchOp = {
    path: string;
    payload: Record<string, unknown>;
    mode: "set" | "update";
  };

  const ops: BatchOp[] = [];

  if (!profileExists) {
    ops.push({
      path: profilePath,
      mode: "set",
      payload: {
        ownerId: uid,
        email: clampStr(user.email || "", 254),
        displayName: clampStr(user.displayName || data.preferences.displayName || "WangI", 100),
        version: 2,
        preferences: sanitizePreferences({
          ...data.preferences,
          displayName: data.preferences.displayName || user.displayName || "WangI",
        }),
        security: sanitizeSecurity(data.security),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
  } else {
    ops.push({
      path: profilePath,
      mode: "update",
      payload: {
        displayName: clampStr(user.displayName || data.preferences.displayName || "WangI", 100),
        version: 2,
        preferences: sanitizePreferences(data.preferences),
        security: sanitizeSecurity(data.security),
        updatedAt: serverTimestamp(),
      },
    });
  }

  for (const w of data.wallets) {
    const id = safeId(w.id, "w");
    const isCreate = !existingWallets.has(id);
    const built = buildWalletPayload(w, uid, isCreate);
    ops.push({
      path: `users/${uid}/wallets/${built.id}`,
      mode: isCreate ? "set" : "update",
      payload: built.payload,
    });
  }
  for (const tx of data.transactions.slice(0, 2000)) {
    const id = safeId(tx.id, "tx");
    const isCreate = !existingTxs.has(id);
    const built = buildTxPayload(tx, uid, isCreate);
    ops.push({
      path: `users/${uid}/transactions/${built.id}`,
      mode: isCreate ? "set" : "update",
      payload: built.payload,
    });
  }
  for (const p of data.quickPresets) {
    const id = safeId(p.id, "qp");
    const isCreate = !existingPresets.has(id);
    const built = buildQuickPresetPayload(p, uid, isCreate);
    ops.push({
      path: `users/${uid}/quickPresets/${built.id}`,
      mode: isCreate ? "set" : "update",
      payload: built.payload,
    });
  }
  for (const r of data.recurring) {
    const id = safeId(r.id, "rec");
    const isCreate = !existingRecurring.has(id);
    const built = buildRecurringPayload(r, uid, isCreate);
    ops.push({
      path: `users/${uid}/recurring/${built.id}`,
      mode: isCreate ? "set" : "update",
      payload: built.payload,
    });
  }
  for (const b of data.bills) {
    const id = safeId(b.id, "bill");
    const isCreate = !existingBills.has(id);
    const built = buildBillPayload(b, uid, isCreate);
    ops.push({
      path: `users/${uid}/bills/${built.id}`,
      mode: isCreate ? "set" : "update",
      payload: built.payload,
    });
  }
  for (const s of data.savings) {
    const id = safeId(s.id, "sav");
    const isCreate = !existingSavings.has(id);
    const built = buildSavingsPayload(s, uid, isCreate);
    ops.push({
      path: `users/${uid}/savings/${built.id}`,
      mode: isCreate ? "set" : "update",
      payload: built.payload,
    });
  }
  for (const rcv of data.receivables) {
    const id = safeId(rcv.id, "rcv");
    const isCreate = !existingReceivables.has(id);
    const built = buildReceivablePayload(rcv, uid, isCreate);
    ops.push({
      path: `users/${uid}/receivables/${built.id}`,
      mode: isCreate ? "set" : "update",
      payload: built.payload,
    });
  }
  for (const lim of data.limits) {
    const id = safeId(lim.id, "lim");
    const isCreate = !existingLimits.has(id);
    const built = buildLimitPayload(lim, uid, isCreate);
    ops.push({
      path: `users/${uid}/limits/${built.id}`,
      mode: isCreate ? "set" : "update",
      payload: built.payload,
    });
  }

  const CHUNK_SIZE = 350;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    for (const op of chunk) {
      const ref = doc(db, op.path);
      if (op.mode === "update") batch.update(ref, op.payload);
      else batch.set(ref, op.payload);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, chunk[0]?.path || profilePath);
    }
  }
}

async function upsertDoc(
  path: string,
  createPayload: Record<string, unknown>,
  updatePayload: Record<string, unknown>
): Promise<void> {
  const ref = doc(db, path);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, updatePayload);
    } else {
      await setDoc(ref, createPayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

async function removeDoc(path: string): Promise<void> {
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveUserMetaToCloud(
  user: User,
  preferences: UserPreferences,
  security: SecuritySettings
): Promise<void> {
  const uid = user.uid;
  const path = `users/${uid}`;
  await upsertDoc(
    path,
    {
      ownerId: uid,
      email: clampStr(user.email || "", 254),
      displayName: clampStr(user.displayName || preferences.displayName || "WangI", 100),
      version: 2,
      preferences: sanitizePreferences(preferences),
      security: sanitizeSecurity(security),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    {
      displayName: clampStr(user.displayName || preferences.displayName || "WangI", 100),
      version: 2,
      preferences: sanitizePreferences(preferences),
      security: sanitizeSecurity(security),
      updatedAt: serverTimestamp(),
    }
  );
}

export async function saveWalletToCloud(uid: string, w: Wallet): Promise<void> {
  const c = buildWalletPayload(w, uid, true);
  const u = buildWalletPayload(w, uid, false);
  await upsertDoc(`users/${uid}/wallets/${c.id}`, c.payload, u.payload);
}

export async function deleteWalletFromCloud(uid: string, walletId: string): Promise<void> {
  await removeDoc(`users/${uid}/wallets/${safeId(walletId, "w")}`);
}

export async function saveTransactionToCloud(uid: string, tx: Transaction): Promise<void> {
  const c = buildTxPayload(tx, uid, true);
  const u = buildTxPayload(tx, uid, false);
  await upsertDoc(`users/${uid}/transactions/${c.id}`, c.payload, u.payload);
}

export async function deleteTransactionFromCloud(uid: string, txId: string): Promise<void> {
  await removeDoc(`users/${uid}/transactions/${safeId(txId, "tx")}`);
}

export async function saveRecurringToCloud(uid: string, r: RecurringTx): Promise<void> {
  const c = buildRecurringPayload(r, uid, true);
  const u = buildRecurringPayload(r, uid, false);
  await upsertDoc(`users/${uid}/recurring/${c.id}`, c.payload, u.payload);
}

export async function deleteRecurringFromCloud(uid: string, id: string): Promise<void> {
  await removeDoc(`users/${uid}/recurring/${safeId(id, "rec")}`);
}

export async function saveBillToCloud(uid: string, b: BillItem): Promise<void> {
  const c = buildBillPayload(b, uid, true);
  const u = buildBillPayload(b, uid, false);
  await upsertDoc(`users/${uid}/bills/${c.id}`, c.payload, u.payload);
}

export async function deleteBillFromCloud(uid: string, id: string): Promise<void> {
  await removeDoc(`users/${uid}/bills/${safeId(id, "bill")}`);
}

export async function saveSavingsToCloud(uid: string, s: SavingsAccount): Promise<void> {
  const c = buildSavingsPayload(s, uid, true);
  const u = buildSavingsPayload(s, uid, false);
  await upsertDoc(`users/${uid}/savings/${c.id}`, c.payload, u.payload);
}

export async function deleteSavingsFromCloud(uid: string, id: string): Promise<void> {
  await removeDoc(`users/${uid}/savings/${safeId(id, "sav")}`);
}

export async function saveReceivableToCloud(uid: string, r: ReceivableItem): Promise<void> {
  const c = buildReceivablePayload(r, uid, true);
  const u = buildReceivablePayload(r, uid, false);
  await upsertDoc(`users/${uid}/receivables/${c.id}`, c.payload, u.payload);
}

export async function deleteReceivableFromCloud(uid: string, id: string): Promise<void> {
  await removeDoc(`users/${uid}/receivables/${safeId(id, "rcv")}`);
}

export async function saveLimitToCloud(uid: string, l: CategoryLimit): Promise<void> {
  const c = buildLimitPayload(l, uid, true);
  const u = buildLimitPayload(l, uid, false);
  await upsertDoc(`users/${uid}/limits/${c.id}`, c.payload, u.payload);
}

export async function deleteLimitFromCloud(uid: string, id: string): Promise<void> {
  await removeDoc(`users/${uid}/limits/${safeId(id, "lim")}`);
}

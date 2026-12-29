import type {
  BillItem,
  CategoryLimit,
  QuickPreset,
  ReceivableItem,
  RecurringTx,
  SavingsAccount,
  Transaction,
  Wallet,
  WalletType,
  WangiData,
} from "../types";
import { createId, getTodayIso } from "./format";

const WALLET_PALETTE = [
  "#8DCBA3",
  "#6FA3FF",
  "#E3829A",
  "#E2BC67",
  "#A98CFF",
  "#5CC8BE",
  "#F29B7B",
];

function inferWalletType(name: string): WalletType {
  const lower = name.toLowerCase();
  if (lower.includes("tunai") || lower.includes("cash") || lower.includes("dompet")) {
    return "cash";
  }
  if (
    lower.includes("gopay") ||
    lower.includes("ovo") ||
    lower.includes("dana") ||
    lower.includes("shopee") ||
    lower.includes("sakuku") ||
    lower.includes("linkaja") ||
    lower.includes("pay")
  ) {
    return "ewallet";
  }
  if (lower.includes("tabung") || lower.includes("simpan") || lower.includes("deposito")) {
    return "savings";
  }
  return "bank";
}

function sumAdjustments(raw: unknown): number {
  if (!Array.isArray(raw)) return 0;
  let total = 0;
  for (const item of raw) {
    if (typeof item === "number" && Number.isFinite(item)) {
      total += item;
    } else if (item && typeof item === "object") {
      const obj = item as Record<string, unknown>;
      const val = Number(obj.a ?? obj.amount ?? obj.delta ?? obj.val ?? obj.v ?? 0);
      if (Number.isFinite(val)) total += val;
    }
  }
  return Math.round(total);
}

function safeDate(val: unknown): string {
  if (typeof val === "string" && /^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
  return getTodayIso();
}

function str(val: unknown, fallback = ""): string {
  return typeof val === "string" ? val : val == null ? fallback : String(val);
}

function num(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function mapMobileKind(val: unknown): "Utang" | "Tagihan" | "Cicilan" {
  const lower = str(val).toLowerCase();
  if (lower.includes("utang") || lower.includes("hutang")) return "Utang";
  if (lower.includes("cicil") || lower.includes("kredit") || lower.includes("paylater")) {
    return "Cicilan";
  }
  return "Tagihan";
}

export interface ParsedBackupResult {
  source: "wangi_mobile" | "wangi_web";
  data: WangiData;
  summary: string;
}

/**
 * Parses either a WangI Web JSON backup (`wallets`, `transactions`, ...)
 * or a WangI Mobile JSON backup (`ac`, `tx`, `pd`, `bk`, `ob`, `sv`, `pi`, ...).
 */
export function parseWangiBackup(rawJson: string, current: WangiData): ParsedBackupResult {
  const trimmed = rawJson.replace(/^\uFEFF/, "").trim();
  if (!trimmed) {
    throw new Error("Isi JSON kosong.");
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(trimmed) as Record<string, unknown>;
  } catch (err) {
    // Try extracting outermost {...} in case user pasted text with header/footer
    const firstBrace = trimmed.indexOf("{");
    const lastBrace = trimmed.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace && (firstBrace > 0 || lastBrace < trimmed.length - 1)) {
      try {
        parsed = JSON.parse(trimmed.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
      } catch {
        const msg = err instanceof Error ? err.message : "";
        if (!trimmed.endsWith("}") || /end of json/i.test(msg)) {
          throw new Error(
            "JSON terpotong di bagian akhir (belum sampai tanda '}' penutup). Gunakan tombol Backup (.json) lalu Restore file, jangan copy-paste sebagian."
          );
        }
        throw new Error(`Format JSON tidak valid: ${msg || "periksa tanda koma/kutip."}`);
      }
    } else {
      const msg = err instanceof Error ? err.message : "";
      if (!trimmed.endsWith("}") || /end of json/i.test(msg)) {
        throw new Error(
          "JSON terpotong di bagian akhir (belum sampai tanda '}' penutup). Gunakan tombol Backup (.json) lalu Restore file, jangan copy-paste sebagian."
        );
      }
      throw new Error(`Format JSON tidak valid: ${msg || "periksa tanda koma/kutip."}`);
    }
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Format JSON backup tidak sesuai WangI.");
  }

  // 1) WangI Web format
  if (Array.isArray(parsed.wallets) && Array.isArray(parsed.transactions)) {
    const webParsed = parsed as Partial<WangiData>;
    const next: WangiData = {
      ...current,
      ...webParsed,
      version: 2,
      wallets: webParsed.wallets!,
      transactions: webParsed.transactions!,
      quickPresets: Array.isArray(webParsed.quickPresets)
        ? webParsed.quickPresets
        : current.quickPresets,
      recurring: Array.isArray(webParsed.recurring) ? webParsed.recurring : [],
      bills: Array.isArray(webParsed.bills) ? webParsed.bills : [],
      savings: Array.isArray(webParsed.savings) ? webParsed.savings : [],
      receivables: Array.isArray(webParsed.receivables) ? webParsed.receivables : [],
      limits: Array.isArray(webParsed.limits) ? webParsed.limits : [],
      security: { ...current.security, ...(webParsed.security || {}) },
      preferences: { ...current.preferences, ...(webParsed.preferences || {}) },
    };
    return {
      source: "wangi_web",
      data: next,
      summary: `${next.wallets.length} dompet, ${next.transactions.length} transaksi`,
    };
  }

  // 2) WangI Mobile format (`ac`, `tx`, `pd`, `bk`, optional `ob`, `sv`, `pi`, etc.)
  const isMobile = Array.isArray(parsed.ac) || Array.isArray(parsed.tx);
  if (!isMobile) {
    throw new Error("Format JSON backup tidak sesuai WangI.");
  }

  const rawWallets = Array.isArray(parsed.ac) ? (parsed.ac as Record<string, unknown>[]) : [];
  const wallets: Wallet[] = rawWallets.map((w, idx) => {
    const name = str(w.n ?? w.name, `Dompet ${idx + 1}`).trim() || `Dompet ${idx + 1}`;
    const adj = sumAdjustments(w.adjs ?? w.adj ?? w.adjustment);
    return {
      id: str(w.id, createId("w")),
      name,
      type: inferWalletType(name),
      initialBalance: Math.round(num(w.s0 ?? w.initialBalance, 0)),
      adjustment: adj || undefined,
      color: WALLET_PALETTE[idx % WALLET_PALETTE.length],
    };
  });

  const finalWallets = wallets.length > 0 ? wallets : current.wallets;
  const fallbackWalletId = finalWallets[0]?.id || "w_default";

  const rawTxs = Array.isArray(parsed.tx) ? (parsed.tx as Record<string, unknown>[]) : [];
  const transactions: Transaction[] = rawTxs
    .map((t) => {
      const rawType = str(t.t ?? t.type, "out").toLowerCase();
      const type: Transaction["type"] =
        rawType === "in" || rawType === "income"
          ? "income"
          : rawType === "tr" || rawType === "tf" || rawType === "transfer" || rawType === "move"
            ? "transfer"
            : "expense";
      const category = str(t.c ?? t.category, "Lainnya").trim() || "Lainnya";
      const note = str(t.n ?? t.title ?? t.note).trim();
      const title =
        note ||
        category ||
        (type === "income" ? "Pemasukan" : type === "transfer" ? "Transfer" : "Pengeluaran");
      const date = safeDate(t.d ?? t.date);
      const time = str(t.h ?? t.time).slice(0, 5);
      const toWalletId = str(t.to ?? t.toAc ?? t.toWalletId ?? t.target).trim() || undefined;
      const tag: Transaction["tag"] = t.pi
        ? "piutang"
        : t.sv
          ? "nabung"
          : t.ob
            ? "tagihan"
            : category.toLowerCase().includes("hutang") || category.toLowerCase().includes("utang")
              ? "utang"
              : undefined;

      return {
        id: str(t.id, createId("tx")),
        type,
        amount: Math.max(0, Math.round(num(t.a ?? t.amount, 0))),
        title,
        category,
        walletId: str(t.ac ?? t.walletId, fallbackWalletId) || fallbackWalletId,
        toWalletId: type === "transfer" ? toWalletId : undefined,
        paymentMethod: str(t.via ?? t.paymentMethod).trim() || undefined,
        date,
        time: time || undefined,
        notes: note || undefined,
        tag,
        source: "manual" as const,
        createdAt: `${date}T${time || "00:00"}:00.000Z`,
      };
    })
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return (b.time || "").localeCompare(a.time || "");
    });

function resolvePaidStatus(raw: Record<string, unknown>, dueDate: string, refPeriodYm: string): boolean {
  const val = raw.paid ?? raw.lunas ?? raw.done ?? raw.status;
  if (val === undefined || val === null) return false;
  if (typeof val === "boolean") return val;
  if (typeof val === "number") return val === 1;
  if (typeof val === "string") {
    const lower = val.trim().toLowerCase();
    return lower === "true" || lower === "1" || lower === "paid" || lower === "lunas" || lower === "done" || lower === "yes";
  }
  if (Array.isArray(val)) {
    const dueYm = dueDate.slice(0, 7);
    return val.some((item) => {
      const s = String(item);
      return s === dueYm || s === refPeriodYm;
    });
  }
  if (typeof val === "object") {
    const map = val as Record<string, unknown>;
    const dueYm = dueDate.slice(0, 7);
    const hit = map[dueYm] ?? map[refPeriodYm];
    return hit === true || hit === 1 || hit === "paid" || hit === "lunas";
  }
  return false;
}

  const refPeriodYm =
    typeof parsed.bk === "string" && /^\d{4}-\d{2}/.test(parsed.bk)
      ? parsed.bk.slice(0, 7)
      : getTodayIso().slice(0, 7);

  // Optional bills (`ob` / `obligations` / `bills`)
  const rawBills = Array.isArray(parsed.ob)
    ? (parsed.ob as Record<string, unknown>[])
    : Array.isArray(parsed.obligations)
      ? (parsed.obligations as Record<string, unknown>[])
      : null;
  const bills: BillItem[] = rawBills
    ? rawBills.map((b) => {
        const dueDate = safeDate(b.due ?? b.d ?? b.dueDate);
        const isPaid = resolvePaidStatus(b, dueDate, refPeriodYm);
        return {
          id: str(b.id, createId("bill")),
          title: str(b.n ?? b.title ?? b.name, "Tagihan").trim() || "Tagihan",
          kind: mapMobileKind(b.k ?? b.kind ?? b.t ?? b.type ?? b.c),
          amount: Math.max(0, Math.round(num(b.a ?? b.amount, 0))),
          dueDate,
          paid: isPaid,
          paidDate: isPaid && b.paidDate ? safeDate(b.paidDate) : undefined,
          walletId: str(b.ac ?? b.walletId).trim() || undefined,
          notes: str(b.note ?? b.notes ?? b.ket).trim() || undefined,
        };
      })
    : current.bills;

  // Optional savings (`sv` / `savings` / `tabungan`)
  const rawSavings = Array.isArray(parsed.sv)
    ? (parsed.sv as Record<string, unknown>[])
    : Array.isArray(parsed.savings)
      ? (parsed.savings as Record<string, unknown>[])
      : null;
  const savings: SavingsAccount[] = rawSavings
    ? rawSavings.map((s) => {
        const rawHist = Array.isArray(s.h ?? s.hist ?? s.history ?? s.log)
          ? ((s.h ?? s.hist ?? s.history ?? s.log) as Record<string, unknown>[])
          : [];
        const history = rawHist.slice(0, 100).map((h) => ({
          id: str(h.id, createId("sh")),
          type: (str(h.t ?? h.type).toLowerCase() === "out" ||
          str(h.t ?? h.type).toLowerCase() === "withdraw"
            ? "withdraw"
            : "deposit") as "deposit" | "withdraw",
          amount: Math.max(0, Math.round(num(h.a ?? h.amount, 0))),
          date: safeDate(h.d ?? h.date),
          note: str(h.n ?? h.note).trim() || undefined,
        }));
        const computedFromHist = history.reduce(
          (sum, h) => sum + (h.type === "withdraw" ? -h.amount : h.amount),
          0
        );
        const explicitBal = s.a ?? s.cur ?? s.current ?? s.currentAmount ?? s.bal;
        return {
          id: str(s.id, createId("sav")),
          name: str(s.n ?? s.name, "Tabungan").trim() || "Tabungan",
          walletId: str(s.ac ?? s.walletId, fallbackWalletId) || fallbackWalletId,
          targetAmount:
            s.target !== undefined || s.tg !== undefined || s.targetAmount !== undefined
              ? Math.max(0, Math.round(num(s.target ?? s.tg ?? s.targetAmount, 0)))
              : undefined,
          currentAmount: Math.max(
            0,
            Math.round(explicitBal !== undefined ? num(explicitBal, 0) : computedFromHist)
          ),
          history,
        };
      })
    : current.savings;

  // Optional receivables (`pi` / `piutang` / `receivables`)
  const rawRec = Array.isArray(parsed.pi)
    ? (parsed.pi as Record<string, unknown>[])
    : Array.isArray(parsed.receivables)
      ? (parsed.receivables as Record<string, unknown>[])
      : null;
  const receivables: ReceivableItem[] = rawRec
    ? rawRec.map((r) => {
        const rawPays = Array.isArray(r.p ?? r.pays ?? r.repayments ?? r.hist ?? r.history)
          ? ((r.p ?? r.pays ?? r.repayments ?? r.hist ?? r.history) as Record<string, unknown>[])
          : [];
        const repayments = rawPays.slice(0, 100).map((rep) => ({
          id: str(rep.id, createId("rp")),
          amount: Math.max(0, Math.round(num(rep.a ?? rep.amount, 0))),
          date: safeDate(rep.d ?? rep.date),
          note: str(rep.n ?? rep.note).trim() || undefined,
        }));
        const sumPaid = repayments.reduce((acc, rep) => acc + rep.amount, 0);
        const explicitPaid = r.paid ?? r.paidAmount ?? r.bayar;
        return {
          id: str(r.id, createId("rcv")),
          person: str(r.n ?? r.person ?? r.name ?? r.who, "Teman").trim() || "Teman",
          totalAmount: Math.max(0, Math.round(num(r.a ?? r.total ?? r.totalAmount, 0))),
          paidAmount: Math.max(
            0,
            Math.round(explicitPaid !== undefined ? num(explicitPaid, 0) : sumPaid)
          ),
          lentDate: safeDate(r.d ?? r.lentDate ?? r.date),
          dueDate: r.due || r.dueDate ? safeDate(r.due ?? r.dueDate) : undefined,
          walletId: str(r.ac ?? r.walletId).trim() || undefined,
          notes: str(r.note ?? r.notes ?? r.ket).trim() || undefined,
          repayments,
        };
      })
    : current.receivables;

  // Optional quick presets
  const rawQp = Array.isArray(parsed.qp) ? (parsed.qp as Record<string, unknown>[]) : null;
  const quickPresets: QuickPreset[] = rawQp
    ? rawQp.map((q) => ({
        id: str(q.id, createId("qp")),
        label: str(q.l ?? q.n ?? q.label, "Cepat").trim() || "Cepat",
        amount: Math.max(0, Math.round(num(q.a ?? q.amount, 0))),
        category: str(q.c ?? q.category, "Lainnya").trim() || "Lainnya",
        paymentMethod: str(q.via ?? q.paymentMethod).trim(),
        walletId: str(q.ac ?? q.walletId, fallbackWalletId) || fallbackWalletId,
      }))
    : current.quickPresets;

  // Optional recurring
  const rawRecurring = Array.isArray(parsed.rec) ? (parsed.rec as Record<string, unknown>[]) : null;
  const recurring: RecurringTx[] = rawRecurring
    ? rawRecurring.map((rec) => ({
        id: str(rec.id, createId("rec")),
        title: str(rec.n ?? rec.title, "Rutin").trim() || "Rutin",
        type: str(rec.t ?? rec.type).toLowerCase() === "in" ? "income" : "expense",
        amount: Math.max(0, Math.round(num(rec.a ?? rec.amount, 0))),
        category: str(rec.c ?? rec.category, "Lainnya").trim() || "Lainnya",
        paymentMethod: str(rec.via ?? rec.paymentMethod).trim(),
        walletId: str(rec.ac ?? rec.walletId, fallbackWalletId) || fallbackWalletId,
        dayOfMonth: Math.min(31, Math.max(1, Math.round(num(rec.day ?? rec.d ?? rec.dayOfMonth, 1)))),
        active: rec.active !== false,
      }))
    : current.recurring;

  // Optional limits
  const rawLimits = Array.isArray(parsed.lim) ? (parsed.lim as Record<string, unknown>[]) : null;
  const limits: CategoryLimit[] = rawLimits
    ? rawLimits.map((l) => ({
        id: str(l.id, createId("lim")),
        category: str(l.c ?? l.category, "Lainnya").trim() || "Lainnya",
        monthlyLimit: Math.max(0, Math.round(num(l.a ?? l.limit ?? l.monthlyLimit, 0))),
      }))
    : current.limits;

  const periodStartDay =
    typeof parsed.pd === "number" && parsed.pd >= 1 && parsed.pd <= 28
      ? Math.round(parsed.pd)
      : current.preferences.periodStartDay;

  const next: WangiData = {
    version: 2,
    wallets: finalWallets,
    transactions,
    quickPresets,
    recurring,
    bills,
    savings,
    receivables,
    limits,
    security: current.security,
    preferences: {
      ...current.preferences,
      periodStartDay,
      lastBackupDate:
        typeof parsed.bk === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.bk)
          ? parsed.bk
          : getTodayIso(),
    },
  };

  return {
    source: "wangi_mobile",
    data: next,
    summary: `${next.wallets.length} dompet, ${next.transactions.length} transaksi`,
  };
}

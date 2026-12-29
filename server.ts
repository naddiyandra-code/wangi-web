import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

const VALID_CATEGORIES = [
  "Makan & Ngopi",
  "Minum",
  "Es batu",
  "Transport",
  "Belanja",
  "Tagihan",
  "Kesehatan",
  "Healing",
  "Lainnya",
];

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === "production";

  app.use(express.json({ limit: "15mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", aiConfigured: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post("/api/scan-receipt", async (req, res) => {
    try {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(500).json({
          error: "Layanan pemindai AI belum aktif. Pastikan kunci layanan sudah dikonfigurasi di Settings > Secrets.",
        });
        return;
      }

      const rawBase64 = typeof req.body?.imageBase64 === "string" ? req.body.imageBase64.trim() : "";
      const rawMime = typeof req.body?.mimeType === "string" ? req.body.mimeType.trim().toLowerCase() : "image/jpeg";

      if (!rawBase64) {
        res.status(400).json({ error: "Gambar struk tidak ditemukan." });
        return;
      }

      // Strip data URL prefix if client sent one
      const base64Data = rawBase64.includes(",") ? rawBase64.split(",")[1] || "" : rawBase64;
      if (!base64Data || base64Data.length < 100) {
        res.status(400).json({ error: "Data gambar struk tidak valid atau terlalu kecil." });
        return;
      }

      // Cap approximate decoded size (~10MB)
      if (base64Data.length > 14_000_000) {
        res.status(413).json({ error: "Ukuran gambar terlalu besar. Maksimal sekitar 10 MB." });
        return;
      }

      const mimeType = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        res.status(400).json({ error: "Format gambar tidak didukung. Gunakan JPG, PNG, WebP, atau HEIC." });
        return;
      }

      const todayIso = new Date().toISOString().slice(0, 10);

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        store: false,
        system_instruction:
          "Kamu adalah asisten OCR keuangan pribadi untuk aplikasi WangI. Tugasmu mengekstrak informasi dari foto struk belanja, nota restoran, e-receipt, atau bukti pembayaran Indonesia/internasional secara akurat. " +
          "Gunakan angka bulat dalam satuan mata uang (misal Rp 45.000 menjadi 45000, bukan 45). " +
          "Format tanggal wajib YYYY-MM-DD (jika tanggal tidak terbaca, gunakan " + todayIso + "). " +
          "Pilih tepat satu kategori terbaik dari daftar berikut: " + VALID_CATEGORIES.join(", ") + ". " +
          "Jika ada daftar item, tulis nama barang singkat, qty, dan harga satuan atau subtotal baris tersebut.",
        generation_config: {
          thinking_level: "low",
        },
        input: [
          {
            type: "image",
            mime_type: mimeType,
            data: base64Data,
          },
          {
            type: "text",
            text: "Ekstrak data struk ini menjadi JSON terstruktur sesuai skema.",
          },
        ],
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              merchant: {
                type: "string",
                description: "Nama toko, restoran, atau penerima pembayaran",
              },
              date: {
                type: "string",
                description: "Tanggal transaksi format YYYY-MM-DD",
              },
              total: {
                type: "number",
                description: "Total akhir yang dibayarkan (angka bulat tanpa simbol mata uang)",
              },
              subtotal: {
                type: "number",
                description: "Subtotal sebelum pajak/diskon (0 jika tidak tertera)",
              },
              tax: {
                type: "number",
                description: "Pajak/PPN/biaya layanan (0 jika tidak tertera)",
              },
              discount: {
                type: "number",
                description: "Total diskon atau potongan (0 jika tidak tertera)",
              },
              currency: {
                type: "string",
                description: "Kode mata uang, default IDR",
              },
              category: {
                type: "string",
                description: "Salah satu dari: " + VALID_CATEGORIES.join(", "),
              },
              paymentMethod: {
                type: "string",
                description: "Metode pembayaran yang tertera (misal QRIS, Tunai, Debit BCA, GoPay)",
              },
              notes: {
                type: "string",
                description: "Ringkasan singkat isi transaksi dalam bahasa Indonesia",
              },
              confidence: {
                type: "number",
                description: "Tingkat keyakinan pembacaan antara 0 sampai 1",
              },
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    name: { type: "string" },
                    qty: { type: "number" },
                    price: { type: "number" },
                  },
                  required: ["name", "qty", "price"],
                },
              },
            },
            required: ["merchant", "date", "total", "category", "items"],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: "Tidak ada hasil pembacaan dari AI. Coba foto ulang struk dengan pencahayaan lebih jelas." });
        return;
      }

      const parsed = JSON.parse(rawJson);
      const safeCategory = VALID_CATEGORIES.includes(parsed.category)
        ? parsed.category
        : "Lainnya";
      const safeDate =
        typeof parsed.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date)
          ? parsed.date
          : todayIso;

      const safeItems = Array.isArray(parsed.items)
        ? parsed.items.slice(0, 50).map((item: { name?: unknown; qty?: unknown; price?: unknown }) => ({
            name: String(item?.name ?? "").trim().slice(0, 120) || "Item",
            qty: Math.max(0.01, Number(item?.qty) || 1),
            price: Math.max(0, Math.round(Number(item?.price) || 0)),
          }))
        : [];

      res.json({
        merchant: String(parsed.merchant || "Transaksi Struk").trim().slice(0, 120),
        date: safeDate,
        total: Math.max(0, Math.round(Number(parsed.total) || 0)),
        subtotal: Math.max(0, Math.round(Number(parsed.subtotal) || 0)),
        tax: Math.max(0, Math.round(Number(parsed.tax) || 0)),
        discount: Math.max(0, Math.round(Number(parsed.discount) || 0)),
        currency: String(parsed.currency || "IDR").toUpperCase().slice(0, 6),
        category: safeCategory,
        paymentMethod: String(parsed.paymentMethod || "").trim().slice(0, 60),
        notes: String(parsed.notes || "").trim().slice(0, 240),
        confidence: Math.min(1, Math.max(0, Number(parsed.confidence) || 0.8)),
        items: safeItems,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal memindai struk.";
      console.error("Error in /api/scan-receipt:", message);

      if (message.includes("PERMISSION_DENIED") || message.includes("API_KEY_INVALID") || message.includes("403")) {
        res.status(403).json({
          error: "Akses layanan AI ditolak. Silakan periksa kunci layanan di Settings > Secrets.",
        });
        return;
      }
      if (message.includes("RESOURCE_EXHAUSTED") || message.includes("429")) {
        res.status(429).json({
          error: "Batas pemakaian AI sementara tercapai. Silakan coba lagi beberapa saat lagi.",
        });
        return;
      }

      res.status(500).json({ error: "Gagal membaca struk. Pastikan gambar jelas dan coba lagi." });
    }
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (req, res, next) => {
        if (req.path.startsWith("/api/")) {
          next();
          return;
        }
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(port, "0.0.0.0", () => {
    console.log(`WangI Web server running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});

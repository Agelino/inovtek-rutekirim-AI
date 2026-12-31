import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface InventoryInput {
  id: string;
  sku: string;
  name: string;
  unit: string;
  stock: number;
  reserved: number;
  minStock: number;
}

interface SopInput {
  id: string;
  code: string;
  title: string;
  rule: string;
}

interface ExtractedRawOrder {
  customerName: string;
  customerType: "Penyedia Dapur" | "Distributor Pangan" | "Ritel";
  destination: string;
  deadline: string;
  priority: "Tinggi" | "Sedang" | "Normal";
  proposedSlot: string;
  proposedCourier: string;
  missingFields: string[];
  clarificationQuestion: string;
  items: Array<{
    requestedName: string;
    matchedSku: string;
    quantity: number;
    unit: string;
  }>;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, service: "rutekirim-api" });
  });

  app.post("/api/extract-order", async (req, res) => {
    const { rawChat, inventory, sops } = req.body as {
      rawChat?: string;
      inventory?: InventoryInput[];
      sops?: SopInput[];
    };

    if (!rawChat || typeof rawChat !== "string" || !rawChat.trim()) {
      return res.status(400).json({
        error: "Pesan chat pesanan tidak boleh kosong.",
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        error:
          "GEMINI_API_KEY belum terkonfigurasi di environment server. Tambahkan secret GEMINI_API_KEY di panel Settings > Secrets.",
      });
    }

    const catalogList = Array.isArray(inventory) ? inventory : [];
    const sopList = Array.isArray(sops) ? sops : [];

    const catalogSummary = catalogList
      .map(
        (item) =>
          `- SKU: ${item.sku} | Nama: ${item.name} | Satuan: ${item.unit}`
      )
      .join("\n");

    const sopSummary = sopList
      .map((s) => `- [${s.code}] ${s.title}: ${s.rule}`)
      .join("\n");

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const systemInstruction = `Anda adalah modul ekstraksi AI untuk RuteKirim (sistem manajemen gudang & logistik).
Tugas Anda HANYA mengekstrak informasi terstruktur dari pesan chat pelanggan dan mencocokkan nama barang dengan katalog SKU yang tersedia serta memilih kode SOP yang relevan.
ATURAN ANTI-HALUSINASI:
1. Jangan pernah menebak atau mengarang angka stok. Anda tidak tahu jumlah stok di gudang; stok akan dicek secara deterministik oleh database setelah ekstraksi Anda.
2. Jika tujuan pengiriman, tenggat waktu, atau jumlah barang tidak disebutkan secara jelas di chat, cantumkan field yang kurang di "missingFields" dan buat pertanyaan klarifikasi singkat di "clarificationQuestion".
3. Cocokkan barang ke "matchedSku" dari katalog jika cocok, atau isi "" jika tidak ditemukan di katalog.
4. Gunakan Bahasa Indonesia yang ringkas dan profesional.`;

      const prompt = `KATALOG BARANG GUDANG:
${catalogSummary || "(Kosong)"}

SOP OPERASIONAL GUDANG:
${sopSummary || "(Standar pengiriman reguler)"}

PESAN CHAT PELANGGAN:
"""
${rawChat.trim()}
"""

Ekstrak menjadi JSON terstruktur.`;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              customerName: {
                type: Type.STRING,
                description: "Nama pelanggan, toko, dapur, atau katering.",
              },
              customerType: {
                type: Type.STRING,
                description:
                  "Kategori pelanggan: 'Penyedia Dapur', 'Distributor Pangan', atau 'Ritel'.",
              },
              destination: {
                type: Type.STRING,
                description: "Alamat atau area tujuan pengiriman.",
              },
              deadline: {
                type: Type.STRING,
                description:
                  "Tenggat waktu pengiriman yang diminta (misal: 'Hari ini, 16:00 WIB' atau 'Besok pagi').",
              },
              priority: {
                type: Type.STRING,
                description: "Prioritas usulan: 'Tinggi', 'Sedang', atau 'Normal'.",
              },
              proposedSlot: {
                type: Type.STRING,
                description:
                  "Usulan kloter jadwal pengiriman berdasarkan SOP (misal: 'Kloter 1 · 13:30 WIB').",
              },
              proposedCourier: {
                type: Type.STRING,
                description:
                  "Usulan armada/kurir (misal: 'Armada Box 01 - Budi' atau 'Van Kurir 02 - Rian').",
              },
              missingFields: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  "Daftar field wajib yang belum jelas di chat (misal: ['tujuan', 'tenggat']).",
              },
              clarificationQuestion: {
                type: Type.STRING,
                description:
                  "Pertanyaan singkat untuk dikirim ke pelanggan jika ada data kurang/konflik, atau string kosong jika lengkap.",
              },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    requestedName: { type: Type.STRING },
                    matchedSku: { type: Type.STRING },
                    quantity: { type: Type.INTEGER },
                    unit: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const rawJson = (response.text ?? "{}").trim();
      const parsed = JSON.parse(rawJson) as ExtractedRawOrder;

      // Deterministic Database Validation (Anti-Halusinasi Layer)
      const validatedItems = (parsed.items || []).map((extItem) => {
        const dbMatch =
          catalogList.find(
            (c) =>
              c.sku.toLowerCase() === (extItem.matchedSku || "").toLowerCase()
          ) ||
          catalogList.find((c) =>
            c.name
              .toLowerCase()
              .includes((extItem.requestedName || "").toLowerCase())
          );

        const availableStock = dbMatch
          ? Math.max(0, dbMatch.stock - dbMatch.reserved)
          : 0;
        const qty = Math.max(1, Number(extItem.quantity) || 1);
        const stockSufficient = dbMatch ? availableStock >= qty : false;

        return {
          requestedName: extItem.requestedName,
          matchedItemId: dbMatch?.id || null,
          matchedName: dbMatch?.name || extItem.requestedName,
          matchedSku: dbMatch?.sku || "TIDAK_DITEMUKAN",
          quantity: qty,
          unit: dbMatch?.unit || extItem.unit || "unit",
          dbStockTotal: dbMatch?.stock ?? 0,
          dbStockReserved: dbMatch?.reserved ?? 0,
          dbStockAvailable: availableStock,
          stockSufficient,
          conflictReason: !dbMatch
            ? "Item belum terdaftar di katalog gudang"
            : !stockSufficient
            ? `Stok tersedia (${availableStock}) kurang dari permintaan (${qty})`
            : null,
        };
      });

      const hasStockConflict = validatedItems.some((i) => !i.stockSufficient);
      const hasMissingFields =
        Array.isArray(parsed.missingFields) && parsed.missingFields.length > 0;

      const matchedSop =
        sopList.find((s) =>
          parsed.customerType === "Penyedia Dapur"
            ? s.code === "SOP-01"
            : hasStockConflict
            ? s.code === "SOP-02"
            : s.code === "SOP-03"
        ) || sopList[0] || null;

      return res.json({
        extraction: {
          customerName: parsed.customerName || "Pelanggan Baru",
          customerType: parsed.customerType || "Distributor Pangan",
          destination: parsed.destination || "Belum disebutkan",
          deadline: parsed.deadline || "Hari ini, 17:00 WIB",
          priority: parsed.priority || "Sedang",
          proposedSlot: parsed.proposedSlot || "Kloter 2 · 15:00 WIB",
          proposedCourier: parsed.proposedCourier || "Armada Box 01 - Budi",
          missingFields: parsed.missingFields || [],
          clarificationQuestion: parsed.clarificationQuestion || "",
          items: validatedItems,
          hasStockConflict,
          hasMissingFields,
          matchedSop,
          validationSummary: hasStockConflict
            ? "Konflik stok terdeteksi dari database aktual. Perlu review admin."
            : hasMissingFields
            ? "Beberapa field wajib belum lengkap. Disarankan minta klarifikasi."
            : "Seluruh item tervalidasi aman terhadap stok aktual. Menunggu persetujuan admin.",
        },
      });
    } catch (err: unknown) {
      console.error("Gemini extraction error:", err);
      const message =
        err instanceof Error ? err.message : "Gagal memproses ekstraksi AI.";
      return res.status(500).json({
        error: `Ekstraksi AI gagal: ${message}`,
      });
    }
  });

  if (process.env.NODE_ENV === "production") {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*path}", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`RuteKirim server running at http://localhost:${PORT}`);
  });
}

createServer();

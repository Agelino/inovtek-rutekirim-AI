import { COURIER_FLEET, DELIVERY_SLOTS } from "../src/data/initialData";
import { ExtractionResult, InventoryItem, SopRule } from "../src/types";
import { NOT_MENTIONED, UNNAMED } from "../src/lib/orders";

const ZAI_URL = "https://api.z.ai/api/paas/v4/chat/completions";
// Paid per token: https://docs.z.ai/guides/overview/pricing
const ZAI_MODEL = "glm-5.3-flash";
const RETRY_WAITS_MS = [0, 1000, 2000, 4000, 8000];
// What the model writes when the chat has no name.
const GENERIC_NAMES = ["", "pelanggan", "pelanggan baru", "belum disebutkan", "customer", "ritel", "penyedia dapur", "distributor pangan", "admin"];
const BUSY_CODES = ["1302", "1305"];

type CatalogItem = Pick<
  InventoryItem,
  "id" | "sku" | "name" | "unit" | "stock" | "reserved"
>;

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

async function callZai(
  apiKey: string,
  messages: Array<{ role: string; content: string }>
): Promise<string> {
  let busyError = new Error("Z.ai tidak merespons.");
  for (const wait of RETRY_WAITS_MS) {
    await new Promise((resolve) => setTimeout(resolve, wait));
    const response = await fetch(ZAI_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: ZAI_MODEL,
        messages,
        response_format: { type: "json_object" },
        thinking: { type: "enabled" }, // this model cannot turn thinking off
        reasoning_effort: "low",
        temperature: 0.1,
      }),
      signal: AbortSignal.timeout(60_000),
    });
    const data = await response.json().catch(() => null);
    if (response.ok) return data?.choices?.[0]?.message?.content ?? "";

    const { code, message } = data?.error ?? {};
    const error = new Error(
      `Z.ai ${code ?? response.status}: ${message ?? response.statusText}`
    );
    if (!BUSY_CODES.includes(String(code))) throw error;
    busyError = error;
  }
  throw busyError;
}

export async function extractOrder(
  rawChat: string,
  catalogList: CatalogItem[],
  sopList: SopRule[]
): Promise<ExtractionResult> {
  const apiKey = process.env.ZAI_API_KEY;
  if (!apiKey) {
    throw new Error("ZAI_API_KEY belum terkonfigurasi. Isi di file .env lalu jalankan ulang server.");
  }

  const catalogSummary = catalogList
    .map(
      (item) =>
        `- SKU: ${item.sku} | Nama: ${item.name} | Satuan: ${item.unit}`
    )
    .join("\n");

  const sopSummary = sopList
    .map((s) => `- [${s.code}] ${s.title}: ${s.rule}`)
    .join("\n");

  const systemInstruction = `Anda adalah modul ekstraksi AI untuk RuteKirim (sistem manajemen gudang & logistik).
Tugas Anda HANYA mengekstrak informasi terstruktur dari pesan chat pelanggan dan mencocokkan nama barang dengan katalog SKU yang tersedia serta memilih kode SOP yang relevan.
ATURAN ANTI-HALUSINASI:
1. Jangan pernah menebak atau mengarang angka stok. Anda tidak tahu jumlah stok di gudang, jadi jangan menulis bahwa barang tersedia, ada, atau habis, termasuk di "clarificationQuestion"; stok akan dicek secara deterministik oleh database setelah ekstraksi Anda.
2. Jika tujuan pengiriman, tenggat waktu, atau jumlah barang tidak disebutkan secara jelas di chat, cantumkan field yang kurang di "missingFields" dan buat pertanyaan klarifikasi singkat di "clarificationQuestion".
3. Cocokkan barang ke "matchedSku" dari katalog jika cocok, atau isi "" jika tidak ditemukan di katalog.
4. Gunakan Bahasa Indonesia yang ringkas dan profesional.
5. Jika chat berisi baris "Admin:" dan "Pelanggan:", baca sebagai satu percakapan. Jawaban terbaru pelanggan melengkapi atau mengoreksi pesan sebelumnya. Catat hanya barang yang diminta Pelanggan, bukan yang hanya disebut Admin.
6. Balas HANYA dengan satu objek JSON valid tanpa teks lain, dengan field berikut:
{
  "customerName": string, nama pelanggan, toko, dapur, atau katering, "" jika tidak disebut di chat,
  "customerType": "Penyedia Dapur" | "Distributor Pangan" | "Ritel",
  "destination": string, alamat atau area tujuan, "Belum disebutkan" jika tidak ada di chat,
  "deadline": string, tenggat yang diminta (misal "Hari ini, 16:00 WIB"), "Belum disebutkan" jika tidak ada di chat,
  "priority": "Tinggi" | "Sedang" | "Normal",
  "proposedSlot": ${DELIVERY_SLOTS.map((s) => `"${s}"`).join(" | ")}, pilih berdasarkan SOP,
  "proposedCourier": ${COURIER_FLEET.map((c) => `"${c}"`).join(" | ")},
  "missingFields": ("tujuan" | "tenggat" | "jumlah")[], hanya yang belum jelas di chat, [] jika lengkap,
  "clarificationQuestion": string, pertanyaan singkat untuk pelanggan jika ada data kurang, "" jika lengkap,
  "items": [{ "requestedName": string, "matchedSku": string, "quantity": integer, "unit": string }]
}`;

  const prompt = `KATALOG BARANG GUDANG:
${catalogSummary || "(Kosong)"}

SOP OPERASIONAL GUDANG:
${sopSummary || "(Standar pengiriman reguler)"}

PESAN CHAT PELANGGAN:
"""
${rawChat.trim()}
"""

Ekstrak menjadi JSON terstruktur.`;

  const text = await callZai(apiKey, [
    { role: "system", content: systemInstruction },
    { role: "user", content: prompt },
  ]);
  // JSON mode is not guaranteed on these models, so drop any text or fence around the object.
  const parsed = JSON.parse(
    text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)
  ) as ExtractedRawOrder;

  // Deterministic Database Validation (Anti-Halusinasi Layer)
  const validatedItems = (parsed.items || []).map((extItem) => {
    const requestedName = (extItem.requestedName || "").trim().toLowerCase();
    const dbMatch =
      catalogList.find(
        (c) =>
          c.sku.toLowerCase() === (extItem.matchedSku || "").toLowerCase()
      ) ||
      (requestedName &&
        catalogList.find((c) => c.name.toLowerCase().includes(requestedName))) ||
      undefined;

    const availableStock = dbMatch
      ? Math.max(0, dbMatch.stock - dbMatch.reserved)
      : 0;
    const qty = Math.max(1, Number(extItem.quantity) || 1);
    const stockSufficient = dbMatch ? availableStock >= qty : false;

    return {
      requestedName: extItem.requestedName,
      matchedItemId: dbMatch?.id || null,
      matchedName: dbMatch?.name || extItem.requestedName || "Item tanpa nama",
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
  const destination = parsed.destination || NOT_MENTIONED;
  const deadline = parsed.deadline || NOT_MENTIONED;
  // The model also lists details nobody needs, so only these count. What the data shows wins over its list.
  const reported = Array.isArray(parsed.missingFields) ? parsed.missingFields.map(String) : [];
  const isMissing: Record<string, boolean> = {
    jumlah: (parsed.items || []).some((i) => !(Number(i.quantity) > 0)),
    tujuan: destination === NOT_MENTIONED,
    tenggat: deadline === NOT_MENTIONED,
  };
  const missingFields = Object.keys(isMissing).filter(
    (field) => isMissing[field] || reported.some((f) => f.toLowerCase().includes(field))
  );
  const hasMissingFields = missingFields.length > 0;

  // The model does not know the stock but sometimes claims it, so drop those sentences from the draft.
  const clarificationQuestion =
    String(parsed.clarificationQuestion || "")
      .split(/(?<=[.!?])\s+/)
      .filter((sentence) => !/\b(tersedia|ready|habis|kosong)\b/i.test(sentence))
      .join(" ") || (hasMissingFields ? `Mohon info ${missingFields.join(", ")} pesanan Anda.` : "");

  const matchedSop =
    sopList.find((s) =>
      parsed.customerType === "Penyedia Dapur"
        ? s.code === "SOP-01"
        : hasStockConflict
        ? s.code === "SOP-02"
        : s.code === "SOP-03"
    ) || sopList[0] || null;

  return {
    customerName: GENERIC_NAMES.includes((parsed.customerName || "").trim().toLowerCase())
      ? UNNAMED
      : parsed.customerName.trim(),
    customerType: parsed.customerType || "Distributor Pangan",
    destination,
    deadline,
    priority: parsed.priority || "Sedang",
    proposedSlot: parsed.proposedSlot || DELIVERY_SLOTS[1],
    proposedCourier: parsed.proposedCourier || COURIER_FLEET[0],
    missingFields,
    clarificationQuestion,
    items: validatedItems,
    hasStockConflict,
    hasMissingFields,
    matchedSop,
    validationSummary: hasStockConflict
      ? "Konflik stok terdeteksi dari database aktual. Perlu review admin."
      : hasMissingFields
      ? `Belum disebutkan pelanggan: ${missingFields.join(", ")}. Disarankan minta klarifikasi.`
      : "Seluruh item tervalidasi aman terhadap stok aktual. Menunggu persetujuan admin.",
  };
}

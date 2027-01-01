import { ExtractionResult, Order } from "../types";
import { COURIER_FLEET } from "../data/initialData";

// What the AI writes for a detail the customer did not give.
export const NOT_MENTIONED = "Belum disebutkan";
export const UNNAMED = "Pelanggan Baru";

export function formatNowShort(): string {
  const now = new Date();
  const date = now.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  return `${date}, ${hh}:${mm}`;
}

// One order per extracted item. Used by the dashboard and by the WhatsApp webhook.
export function buildOrders(
  rawChat: string,
  extraction: ExtractionResult,
  makeId: (index: number) => string,
  extra: Partial<Order> = {}
): Order[] {
  const items =
    extraction.items.length > 0
      ? extraction.items
      : [
          {
            requestedName: "Item Belum Teridentifikasi",
            matchedItemId: null,
            matchedName: "Item Belum Teridentifikasi",
            matchedSku: "PERLU-CEK",
            quantity: 1,
            unit: "unit",
            dbStockTotal: 0,
            dbStockReserved: 0,
            dbStockAvailable: 0,
            stockSufficient: false,
            conflictReason: "Item tidak ditemukan di katalog",
          },
        ];

  return items.map((extItem, idx) => {
    const needsCheck = !extItem.stockSufficient || extraction.hasMissingFields;
    return {
      id: makeId(idx),
      customer: extraction.customerName,
      customerType: extraction.customerType,
      destination: extraction.destination,
      itemId: extItem.matchedItemId || "",
      itemName: extItem.matchedName,
      sku: extItem.matchedSku,
      quantity: extItem.quantity,
      unit: extItem.unit,
      status: needsCheck ? "Stok perlu dicek" : "Menunggu approval",
      priority: extraction.priority,
      deadline: extraction.deadline,
      proposedSlot: needsCheck ? "Menunggu konfirmasi" : extraction.proposedSlot,
      proposedCourier: extraction.proposedCourier || COURIER_FLEET[0],
      rawChat,
      aiConfidenceNote: extItem.conflictReason || extraction.validationSummary,
      sopReference: extraction.matchedSop
        ? `${extraction.matchedSop.code} · ${extraction.matchedSop.title}`
        : "SOP-03 · Pengiriman Reguler",
      source: "AI Chat",
      createdAt: formatNowShort(),
      clarificationNote: extraction.clarificationQuestion || undefined,
      ...extra,
    };
  });
}

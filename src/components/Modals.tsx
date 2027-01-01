import React, { useEffect, useState } from "react";
import {
  X,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  MessageSquareText,
  Database,
  BookOpen,
  Sparkles,
  Loader2,
} from "lucide-react";
import {
  CustomerType,
  ExtractionResult,
  InventoryItem,
  Order,
  PriorityLevel,
  SopRule,
} from "../types";
import { COURIER_FLEET, DELIVERY_SLOTS } from "../data/initialData";
import { NOT_MENTIONED } from "../lib/orders";
import { StatusIndicator } from "./StatusIndicator";

// A <select> shows its first option when the value is not listed, which would hide the real proposal.
const withCurrent = (options: string[], current: string) =>
  !current || options.includes(current) ? options : [current, ...options];

interface OrderApprovalModalProps {
  order: Order | null;
  inventory: InventoryItem[];
  onClose: () => void;
  onApprove: (
    orderId: string,
    updates: {
      quantity: number;
      destination: string;
      proposedSlot: string;
      proposedCourier: string;
    }
  ) => void;
  onRequestClarification: (orderId: string, note: string) => void;
  onReject: (orderId: string) => void;
}

export const OrderApprovalModal: React.FC<OrderApprovalModalProps> = ({
  order,
  inventory,
  onClose,
  onApprove,
  onRequestClarification,
  onReject,
}) => {
  const [editQty, setEditQty] = useState(1);
  const [editDestination, setEditDestination] = useState("");
  const [editSlot, setEditSlot] = useState("");
  const [editCourier, setEditCourier] = useState("");
  const [clarificationText, setClarificationText] = useState("");

  useEffect(() => {
    if (order) {
      setEditQty(order.quantity);
      setEditDestination(order.destination === NOT_MENTIONED ? "" : order.destination);
      setEditSlot(
        order.proposedSlot.includes("Menunggu")
          ? DELIVERY_SLOTS[0]
          : order.proposedSlot
      );
      setEditCourier(order.proposedCourier || COURIER_FLEET[0]);
      setClarificationText(
        order.clarificationNote ||
          "Mohon konfirmasi apakah pengiriman parsial sesuai stok tersedia dapat diproses hari ini?"
      );
    }
  }, [order]);

  if (!order) return null;

  const invItem = inventory.find(
    (i) => i.id === order.itemId || i.sku === order.sku
  );
  const availableStock = invItem
    ? Math.max(0, invItem.stock - invItem.reserved)
    : 0;
  const isAlreadyProcessed =
    order.status === "Diproses" ||
    order.status === "Siap dikirim" ||
    order.status === "Dikirim" ||
    order.status === "Ditolak";
  const stockEnoughForEdit = invItem ? availableStock >= editQty : false;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/[0.1] bg-[#121816] p-6 shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.07] pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-sm font-bold text-emerald-300">
                {order.id}
              </span>
              <StatusIndicator status={order.status} />
            </div>
            <h2 className="mt-1.5 font-display text-xl font-bold text-white">
              {order.customer}
            </h2>
            <p className="text-xs text-[#8D9C94]">
              {order.customerType} · {order.destination} · Tenggat:{" "}
              {order.deadline}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="mt-5 space-y-4">
          {/* Raw Chat */}
          <div className="rounded-xl border border-white/[0.06] bg-[#0D1311] p-3.5">
            <div className="mb-1.5 flex items-center gap-2 text-xs font-medium text-[#8C9A93]">
              <MessageSquareText className="h-3.5 w-3.5 text-emerald-400" />
              <span>Pesan Asli Pelanggan ({order.source})</span>
            </div>
            <p className="whitespace-pre-line text-xs leading-relaxed text-zinc-200 italic">
              "{order.rawChat}"
            </p>
          </div>

          {/* Real-time DB Stock Check */}
          <div
            className={`rounded-xl border p-4 ${
              stockEnoughForEdit || isAlreadyProcessed
                ? "border-emerald-500/25 bg-emerald-500/[0.05]"
                : "border-rose-500/35 bg-rose-500/[0.07]"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Database className="h-4 w-4 text-emerald-400" />
                <span>Verifikasi Stok Database Aktual</span>
              </div>
              <span className="font-mono text-xs text-[#9AA8A1]">
                {order.sku} · {invItem?.warehouseRack || "Gudang Utama"}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-3 text-xs">
              <div>
                <p className="text-[#829189]">Diminta</p>
                <p className="mt-0.5 font-mono text-sm font-bold text-white">
                  {editQty} {order.unit}
                </p>
              </div>
              <div>
                <p className="text-[#829189]">Stok Bebas DB</p>
                <p className="mt-0.5 font-mono text-sm font-bold text-emerald-300">
                  {availableStock} {order.unit}
                </p>
              </div>
              <div>
                <p className="text-[#829189]">Status Kecukupan</p>
                <p className="mt-0.5 flex items-center gap-1 font-medium">
                  {isAlreadyProcessed ? (
                    <span className="text-emerald-300">Teralokasi</span>
                  ) : stockEnoughForEdit ? (
                    <span className="inline-flex items-center gap-1 text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Mencukupi
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-rose-300">
                      <AlertTriangle className="h-3.5 w-3.5" /> Kurang{" "}
                      {editQty - availableStock} {order.unit}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <p className="mt-2.5 text-xs text-[#A3B1AA]">
              {order.aiConfidenceNote}
            </p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-amber-300">
              <BookOpen className="h-3 w-3" />
              <span>{order.sopReference}</span>
            </p>
          </div>

          {/* Editable Admin Decision Form */}
          {!isAlreadyProcessed && (
            <div className="space-y-3 rounded-xl border border-white/[0.07] bg-[#0D1311] p-4">
              <p className="text-xs font-semibold text-white">
                Penyesuaian & Persetujuan Admin Gudang
              </p>

              <div>
                <label htmlFor="edit-destination" className="mb-1 block text-[11px] text-[#8A9891]">
                  Alamat Tujuan
                </label>
                <input
                  id="edit-destination"
                  type="text"
                  value={editDestination}
                  onChange={(e) => setEditDestination(e.target.value)}
                  placeholder="Belum disebutkan pelanggan"
                  className="h-9 w-full rounded-lg border border-white/[0.1] bg-[#121816] px-3 text-xs text-white focus:border-emerald-500/50 focus:outline-none"
                />
                {!editDestination.trim() && (
                  <p className="mt-1 text-[11px] text-amber-300">
                    Isi alamat atau kirim klarifikasi sebelum menyetujui.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] text-[#8A9891]">
                    Jumlah Disetujui ({order.unit})
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={editQty}
                    onChange={(e) =>
                      setEditQty(Math.max(1, parseInt(e.target.value, 10) || 1))
                    }
                    className="h-9 w-full rounded-lg border border-white/[0.1] bg-[#121816] px-3 font-mono text-xs text-white focus:border-emerald-500/50 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] text-[#8A9891]">
                    Kloter Jadwal Kirim
                  </label>
                  <select
                    value={editSlot}
                    onChange={(e) => setEditSlot(e.target.value)}
                    className="h-9 w-full rounded-lg border border-white/[0.1] bg-[#121816] px-2.5 text-xs text-white focus:border-emerald-500/50 focus:outline-none"
                  >
                    {withCurrent(DELIVERY_SLOTS, editSlot).map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] text-[#8A9891]">
                    Armada / Kurir
                  </label>
                  <select
                    value={editCourier}
                    onChange={(e) => setEditCourier(e.target.value)}
                    className="h-9 w-full rounded-lg border border-white/[0.1] bg-[#121816] px-2.5 text-xs text-white focus:border-emerald-500/50 focus:outline-none"
                  >
                    {withCurrent(COURIER_FLEET, editCourier).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {(!stockEnoughForEdit || order.status === "Stok perlu dicek") && (
                <div className="pt-1">
                  <label className="mb-1 block text-[11px] text-amber-300">
                    {order.waUser
                      ? "Klarifikasi ke Pelanggan (dikirim lewat WhatsApp)"
                      : "Catatan Klarifikasi (hubungi pelanggan manual)"}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={clarificationText}
                      onChange={(e) => setClarificationText(e.target.value)}
                      className="h-9 flex-1 rounded-lg border border-white/[0.1] bg-[#121816] px-3 text-xs text-white focus:border-amber-500/50 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onRequestClarification(order.id, clarificationText);
                        onClose();
                      }}
                      className="rounded-lg border border-amber-500/35 bg-amber-500/15 px-3 text-xs font-medium text-amber-200 hover:bg-amber-500/25 whitespace-nowrap"
                    >
                      {order.waUser ? "Kirim Klarifikasi" : "Catat Klarifikasi"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-4">
          <p className="text-[11px] text-[#83928A]">
            AI memberi usulan · Admin memegang keputusan akhir
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            {!isAlreadyProcessed && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onReject(order.id);
                    onClose();
                  }}
                  className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
                >
                  Tolak
                </button>
                <button
                  type="button"
                  disabled={!stockEnoughForEdit || !editDestination.trim()}
                  onClick={() => {
                    onApprove(order.id, {
                      quantity: editQty,
                      destination: editDestination.trim(),
                      proposedSlot: editSlot,
                      proposedCourier: editCourier,
                    });
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2DD481] px-4 py-2 text-xs font-semibold text-[#062516] hover:bg-[#24BE72] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Setujui & Jadwalkan Kirim</span>
                </button>
              </>
            )}

            {isAlreadyProcessed && (
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/[0.12] bg-white/[0.06] px-4 py-2 text-xs font-medium text-white hover:bg-white/[0.12]"
              >
                Tutup
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface NewOrderModalProps {
  open: boolean;
  inventory: InventoryItem[];
  sops: SopRule[];
  onClose: () => void;
  onCreateManualOrder: (payload: {
    customer: string;
    customerType: CustomerType;
    destination: string;
    itemId: string;
    quantity: number;
    deadline: string;
    priority: PriorityLevel;
  }) => void;
  onQueueExtractedOrder: (
    rawChat: string,
    extraction: ExtractionResult
  ) => void;
}

export const NewOrderModal: React.FC<NewOrderModalProps> = ({
  open,
  inventory,
  sops,
  onClose,
  onCreateManualOrder,
  onQueueExtractedOrder,
}) => {
  const [mode, setMode] = useState<"ai" | "manual">("ai");

  // AI state
  const [chatText, setChatText] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Manual state
  const [customer, setCustomer] = useState("");
  const [customerType, setCustomerType] =
    useState<CustomerType>("Penyedia Dapur");
  const [destination, setDestination] = useState("");
  const [itemId, setItemId] = useState(inventory[0]?.id || "");
  const [quantity, setQuantity] = useState("15");
  const [deadline, setDeadline] = useState("Hari ini, 17:00 WIB");
  const [priority, setPriority] = useState<PriorityLevel>("Sedang");

  if (!open) return null;

  const handleAiSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    setAiLoading(true);
    setAiError(null);

    try {
      const response = await fetch("/api/extract-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawChat: chatText,
          inventory,
          sops: sops.filter((s) => s.active),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setAiError(data.error || "Gagal mengekstrak chat.");
        return;
      }
      onQueueExtractedOrder(chatText, data.extraction as ExtractionResult);
      setChatText("");
      onClose();
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : "Gagal terhubung ke server AI."
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer.trim() || !itemId) return;
    onCreateManualOrder({
      customer: customer.trim(),
      customerType,
      destination: destination.trim() || "Jakarta",
      itemId,
      quantity: Math.max(1, parseInt(quantity, 10) || 1),
      deadline,
      priority,
    });
    setCustomer("");
    setDestination("");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-white/[0.1] bg-[#121816] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.07] pb-4">
          <h2 className="font-display text-lg font-bold text-white">
            Tambah Pesanan Baru
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switch */}
        <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl border border-white/[0.08] bg-[#0D1311] p-1">
          <button
            type="button"
            onClick={() => setMode("ai")}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors ${
              mode === "ai"
                ? "bg-[#173626] text-emerald-300 border border-emerald-500/35"
                : "text-[#8F9E96] hover:text-white border border-transparent"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Ekstrak Chat AI</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("manual")}
            className={`rounded-lg py-2 text-xs font-medium transition-colors ${
              mode === "manual"
                ? "bg-[#173626] text-emerald-300 border border-emerald-500/35"
                : "text-[#8F9E96] hover:text-white border border-transparent"
            }`}
          >
            Input Terstruktur
          </button>
        </div>

        {mode === "ai" ? (
          <form onSubmit={handleAiSubmit} className="mt-4 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs text-zinc-300">
                Tempel Chat Pesanan Pelanggan
              </label>
              <textarea
                rows={4}
                required
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Contoh: Halo min, Warung Sari pesan Minyak Goreng 2L sebanyak 12 pouch ke Jl. Tebet Timur No. 28 sebelum jam 5 sore."
                className="w-full rounded-xl border border-white/[0.1] bg-[#0D1311] p-3 text-xs leading-relaxed text-white placeholder-[#68776F] focus:border-emerald-500/45 focus:outline-none"
              />
            </div>

            {aiError && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200">
                {aiError}
              </div>
            )}

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/[0.1] px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-white/[0.05]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={aiLoading || !chatText.trim()}
                className="inline-flex items-center gap-2 rounded-xl bg-[#2DD481] px-4 py-2 text-xs font-semibold text-[#062516] hover:bg-[#24BE72] disabled:opacity-50"
              >
                {aiLoading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Memproses...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Ekstrak & Validasi</span>
                  </>
                )}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleManualSubmit} className="mt-4 space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-zinc-300">
                  Nama Pelanggan
                </label>
                <input
                  type="text"
                  required
                  value={customer}
                  onChange={(e) => setCustomer(e.target.value)}
                  placeholder="mis. Dapur Sejahtera"
                  className="h-9 w-full rounded-xl border border-white/[0.1] bg-[#0D1311] px-3 text-xs text-white focus:border-emerald-500/45 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-300">
                  Segmen
                </label>
                <select
                  value={customerType}
                  onChange={(e) =>
                    setCustomerType(e.target.value as CustomerType)
                  }
                  className="h-9 w-full rounded-xl border border-white/[0.1] bg-[#0D1311] px-2.5 text-xs text-white focus:border-emerald-500/45 focus:outline-none"
                >
                  <option value="Penyedia Dapur">Penyedia Dapur</option>
                  <option value="Distributor Pangan">Distributor Pangan</option>
                  <option value="Ritel">Ritel</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-zinc-300">
                  Alamat / Tujuan
                </label>
                <input
                  type="text"
                  required
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="mis. Jl. Kemang Selatan No. 12"
                  className="h-9 w-full rounded-xl border border-white/[0.1] bg-[#0D1311] px-3 text-xs text-white focus:border-emerald-500/45 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-300">
                  Item Barang
                </label>
                <select
                  value={itemId}
                  onChange={(e) => setItemId(e.target.value)}
                  className="h-9 w-full rounded-xl border border-white/[0.1] bg-[#0D1311] px-2.5 text-xs text-white focus:border-emerald-500/45 focus:outline-none"
                >
                  {inventory.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} (sisa {Math.max(0, i.stock - i.reserved)}{" "}
                      {i.unit})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-300">
                  Jumlah
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="h-9 w-full rounded-xl border border-white/[0.1] bg-[#0D1311] px-3 font-mono text-xs text-white focus:border-emerald-500/45 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-300">
                  Tenggat Kirim
                </label>
                <input
                  type="text"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="h-9 w-full rounded-xl border border-white/[0.1] bg-[#0D1311] px-3 text-xs text-white focus:border-emerald-500/45 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-300">
                  Prioritas
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                  className="h-9 w-full rounded-xl border border-white/[0.1] bg-[#0D1311] px-2.5 text-xs text-white focus:border-emerald-500/45 focus:outline-none"
                >
                  <option value="Tinggi">Tinggi</option>
                  <option value="Sedang">Sedang</option>
                  <option value="Normal">Normal</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/[0.1] px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-white/[0.05]"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#2DD481] px-4 py-2 text-xs font-semibold text-[#062516] hover:bg-[#24BE72]"
              >
                Simpan ke Antrian
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

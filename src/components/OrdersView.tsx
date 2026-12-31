import React, { useMemo, useState } from "react";
import {
  Plus,
  Search,
  Sparkles,
  Filter,
  ClipboardList,
} from "lucide-react";
import { CustomerType, Order, OrderStatus } from "../types";
import { StatusIndicator } from "./StatusIndicator";

interface OrdersViewProps {
  orders: Order[];
  onInspectOrder: (order: Order) => void;
  onOpenNewOrderModal: () => void;
  onGoToAiAssistant: () => void;
}

const STATUS_TABS: Array<"Semua" | OrderStatus> = [
  "Semua",
  "Menunggu approval",
  "Stok perlu dicek",
  "Diproses",
  "Siap dikirim",
  "Dikirim",
];

export const OrdersView: React.FC<OrdersViewProps> = ({
  orders,
  onInspectOrder,
  onOpenNewOrderModal,
  onGoToAiAssistant,
}) => {
  const [statusFilter, setStatusFilter] = useState<"Semua" | OrderStatus>(
    "Semua"
  );
  const [segmentFilter, setSegmentFilter] = useState<"Semua" | CustomerType>(
    "Semua"
  );
  const [searchTerm, setSearchTerm] = useState("");

  const filteredOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== "Semua" && order.status !== statusFilter) {
        return false;
      }
      if (segmentFilter !== "Semua" && order.customerType !== segmentFilter) {
        return false;
      }
      if (q) {
        return (
          order.id.toLowerCase().includes(q) ||
          order.customer.toLowerCase().includes(q) ||
          order.itemName.toLowerCase().includes(q) ||
          order.destination.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orders, statusFilter, segmentFilter, searchTerm]);

  const countsByStatus = useMemo(() => {
    const map: Record<string, number> = { Semua: orders.length };
    for (const o of orders) {
      map[o.status] = (map[o.status] || 0) + 1;
    }
    return map;
  }, [orders]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">
            Manajemen Pesanan
          </h1>
          <p className="mt-1 text-sm text-[#95A39C]">
            Tinjau hasil ekstraksi AI, cek kecukupan stok aktual, dan setujui
            jadwal pengiriman.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onGoToAiAssistant}
            className="flex h-10 items-center gap-2 rounded-xl border border-emerald-500/30 bg-[#12221B] px-3.5 text-sm font-medium text-emerald-300 hover:bg-emerald-500/15 transition-colors whitespace-nowrap"
          >
            <Sparkles className="h-4 w-4" />
            <span>Ekstrak Chat AI</span>
          </button>

          <button
            type="button"
            onClick={onOpenNewOrderModal}
            className="flex h-10 items-center gap-2 rounded-xl bg-[#2DD481] px-4 text-sm font-semibold text-[#062516] hover:bg-[#24BE72] transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>Pesanan Baru</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/[0.07] bg-[#121816] p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab;
            const count = countsByStatus[tab] || 0;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "bg-[#173626] text-emerald-300 border border-emerald-500/35"
                    : "text-[#92A199] hover:bg-white/[0.04] hover:text-white border border-transparent"
                }`}
              >
                <span>{tab}</span>
                <span className="font-mono text-[11px] tabular-nums opacity-80">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 border-t border-white/[0.06] pt-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex h-9 w-full max-w-sm items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0D1311] px-3">
            <Search className="h-4 w-4 text-[#6E7D76]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter ID, pelanggan, tujuan, atau item..."
              className="w-full bg-transparent text-xs text-white placeholder-[#6B7A73] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter className="h-3.5 w-3.5 text-[#7F8E87]" />
            <select
              value={segmentFilter}
              onChange={(e) =>
                setSegmentFilter(e.target.value as "Semua" | CustomerType)
              }
              aria-label="Filter segmen pelanggan"
              className="h-9 rounded-xl border border-white/[0.08] bg-[#0D1311] px-3 text-xs text-zinc-200 focus:border-emerald-500/40 focus:outline-none"
            >
              <option value="Semua">Semua Segmen Pelanggan</option>
              <option value="Penyedia Dapur">Penyedia Dapur</option>
              <option value="Distributor Pangan">Distributor Pangan</option>
              <option value="Ritel">Ritel</option>
            </select>
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="rounded-2xl border border-white/[0.07] bg-[#121816] p-5">
        {filteredOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.04] text-[#7B8B83]">
              <ClipboardList className="h-6 w-6" />
            </div>
            <p className="text-sm font-medium text-white">
              Tidak ada pesanan yang cocok
            </p>
            <p className="mt-1 text-xs text-[#899790]">
              Ubah filter status atau tambahkan pesanan baru dari chat
              pelanggan.
            </p>
            <button
              type="button"
              onClick={() => {
                setStatusFilter("Semua");
                setSegmentFilter("Semua");
                setSearchTerm("");
              }}
              className="mt-4 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-b border-white/[0.07] text-xs font-medium text-[#7F8E87]">
                  <th className="pb-3 pr-3">ID Pesanan</th>
                  <th className="pb-3 pr-3">Pelanggan & Segmen</th>
                  <th className="pb-3 pr-3">Item & SKU</th>
                  <th className="pb-3 pr-3 text-right">Jumlah</th>
                  <th className="pb-3 pr-3">Tenggat</th>
                  <th className="pb-3 pr-3">Usulan Jadwal</th>
                  <th className="pb-3 pr-3">Status</th>
                  <th className="pb-3 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-[13px]">
                {filteredOrders.map((order) => {
                  const isProposal = order.status === "Menunggu approval";
                  const isReview = order.status === "Stok perlu dicek";
                  return (
                    <tr
                      key={order.id}
                      className="transition-colors hover:bg-white/[0.025]"
                    >
                      <td className="py-3.5 pr-3 font-mono text-xs font-medium tabular-nums text-zinc-200">
                        {order.id}
                      </td>
                      <td className="py-3.5 pr-3">
                        <div className="font-medium text-white">
                          {order.customer}
                        </div>
                        <div className="text-xs text-[#7E8E87]">
                          {order.customerType} · {order.source}
                        </div>
                      </td>
                      <td className="py-3.5 pr-3">
                        <div className="text-zinc-200">{order.itemName}</div>
                        <div className="font-mono text-[11px] text-[#77877F]">
                          {order.sku}
                        </div>
                      </td>
                      <td className="py-3.5 pr-3 text-right font-mono tabular-nums text-white">
                        {order.quantity}{" "}
                        <span className="text-xs text-[#88968F]">
                          {order.unit}
                        </span>
                      </td>
                      <td className="py-3.5 pr-3 text-xs text-[#B3C0B9]">
                        {order.deadline}
                      </td>
                      <td className="py-3.5 pr-3 text-xs text-[#9AA8A1]">
                        {order.proposedSlot}
                      </td>
                      <td className="py-3.5 pr-3">
                        <StatusIndicator status={order.status} />
                      </td>
                      <td className="py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => onInspectOrder(order)}
                          className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            isProposal
                              ? "border border-emerald-500/40 bg-emerald-500/12 text-emerald-300 hover:bg-emerald-500/20"
                              : isReview
                              ? "border border-rose-500/40 bg-rose-500/12 text-rose-300 hover:bg-rose-500/20"
                              : "border border-white/[0.1] bg-[#18201D] text-zinc-300 hover:border-white/20 hover:text-white"
                          }`}
                        >
                          {isProposal
                            ? "Periksa usulan"
                            : isReview
                            ? "Review konflik"
                            : "Detail"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

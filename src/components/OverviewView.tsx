import React, { useState } from "react";
import {
  Calendar,
  ChevronDown,
  Plus,
  ShoppingCart,
  ShieldCheck,
  AlertTriangle,
  Truck,
  ArrowUp,
  ArrowRight,
  ListChecks,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Lightbulb,
} from "lucide-react";
import { InventoryItem, NavTab, Order } from "../types";
import { OrderActivityChart, OrderStatusDonut } from "./OverviewCharts";
import { StatusIndicator } from "./StatusIndicator";

interface OverviewViewProps {
  orders: Order[];
  inventory: InventoryItem[];
  deliveriesCount: number;
  onSelectTab: (tab: NavTab) => void;
  onInspectOrder: (order: Order) => void;
  onOpenNewOrderModal: () => void;
}

const MiniBars: React.FC<{ tone: "emerald" | "amber" | "rose" }> = ({
  tone,
}) => {
  const heights = [10, 15, 20, 26, 34];
  const colorMap = {
    emerald: ["#143624", "#184E32", "#1D6B42", "#229659", "#2DD481"],
    amber: ["#3B2B10", "#593F14", "#7E5617", "#B47B1B", "#F59E0B"],
    rose: ["#3F161A", "#5F1E24", "#86262F", "#B5303C", "#EF4444"],
  };
  const shades = colorMap[tone];

  return (
    <div className="flex items-end gap-1.5 shrink-0" aria-hidden="true">
      {heights.map((h, i) => (
        <span
          key={i}
          className="w-2 rounded-xs transition-all duration-200"
          style={{ height: `${h}px`, backgroundColor: shades[i] }}
        />
      ))}
    </div>
  );
};

export const OverviewView: React.FC<OverviewViewProps> = ({
  orders,
  inventory,
  deliveriesCount,
  onSelectTab,
  onInspectOrder,
  onOpenNewOrderModal,
}) => {
  const [selectedDate, setSelectedDate] = useState("27 Nov 2026");
  const [dateMenuOpen, setDateMenuOpen] = useState(false);

  // Compute live operational counts anchored to baseline 128/18/42 metrics from workspace history
  const baseHistoricalOrders = 121;
  const totalOrdersCount = baseHistoricalOrders + orders.length;

  const pendingApprovals = orders.filter(
    (o) => o.status === "Menunggu approval"
  );
  const stockConflictOrders = orders.filter(
    (o) => o.status === "Stok perlu dicek"
  );
  const processingOrders = orders.filter(
    (o) => o.status === "Diproses" || o.status === "Siap dikirim"
  );
  const shippedOrders = orders.filter((o) => o.status === "Dikirim");

  // Baseline historical breakdown + live orders so initial render matches 128 (48 / 18 / 42 / 20)
  const donutDiproses = 46 + processingOrders.length;
  const donutMenunggu = 16 + pendingApprovals.length;
  const donutDikirim = 40 + shippedOrders.length;
  const donutReview = 19 + stockConflictOrders.length;

  const lowStockCount = inventory.filter(
    (item) => item.stock - item.reserved <= item.minStock
  ).length;

  const deliveriesTodayCount = 38 + deliveriesCount;

  const aiExtractedOrdersCount = orders.filter(
    (o) => o.source === "AI Chat"
  ).length;
  const adminWaitingCount =
    pendingApprovals.length + stockConflictOrders.length;

  const recentOrders = orders.slice(0, 4);

  const handleReviewNextAiOrder = () => {
    const nextPending =
      pendingApprovals[0] || stockConflictOrders[0] || orders[0];
    if (nextPending) {
      onInspectOrder(nextPending);
    } else {
      onSelectTab("ai-assistant");
    }
  };

  return (
    <div className="space-y-5">
      {/* Greeting Hero Row with subtle warehouse & truck backdrop illustration */}
      <section className="relative overflow-hidden rounded-2xl px-1 py-2">
        {/* Subtle dark emerald radial glow + warehouse silhouette on right */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 right-12 h-48 w-[420px] rounded-full bg-emerald-500/10 blur-3xl"
        />
        <svg
          aria-hidden="true"
          viewBox="0 0 420 120"
          className="pointer-events-none absolute right-24 top-0 hidden h-28 w-[380px] opacity-35 md:block"
        >
          {/* Warehouse roof & building */}
          <path
            d="M170 95 V46 L235 20 L300 46 V95 Z"
            fill="#14221C"
            stroke="#22C55E"
            strokeOpacity="0.2"
          />
          <rect
            x="205"
            y="58"
            width="60"
            height="37"
            fill="#0D1612"
            stroke="#22C55E"
            strokeOpacity="0.18"
          />
          {/* Stacked boxes */}
          <rect x="135" y="74" width="22" height="21" rx="2" fill="#1A2C24" />
          <rect x="148" y="55" width="18" height="19" rx="2" fill="#16261F" />
          {/* Delivery truck */}
          <rect
            x="275"
            y="62"
            width="52"
            height="28"
            rx="3"
            fill="#193326"
            stroke="#22C55E"
            strokeOpacity="0.3"
          />
          <path
            d="M327 70 H346 L354 80 V90 H327 Z"
            fill="#1D3D2D"
            stroke="#22C55E"
            strokeOpacity="0.3"
          />
          <circle cx="290" cy="92" r="5.5" fill="#0B100E" stroke="#34D399" strokeOpacity="0.45" />
          <circle cx="340" cy="92" r="5.5" fill="#0B100E" stroke="#34D399" strokeOpacity="0.45" />
        </svg>

        <div className="relative z-10 flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-[28px]">
              Selamat sore, Admin 👋
            </h1>
            <p className="mt-1 text-sm text-[#95A39C]">
              Pantau pesanan, stok, dan pengiriman dalam satu alur.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {/* Date Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setDateMenuOpen((v) => !v)}
                className="flex h-10 items-center gap-2.5 rounded-xl border border-white/[0.09] bg-[#141B18] px-3.5 text-sm font-medium text-zinc-200 hover:bg-[#19231F] transition-colors whitespace-nowrap"
              >
                <Calendar className="h-4 w-4 text-[#93A39B]" />
                <span className="font-mono text-xs tabular-nums">
                  {selectedDate}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#88968F]" />
              </button>

              {dateMenuOpen && (
                <div className="absolute right-0 top-12 z-40 w-44 rounded-xl border border-white/[0.09] bg-[#121816] p-1.5 shadow-xl">
                  {["27 Nov 2026", "26 Nov 2026", "25 Nov 2026"].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setSelectedDate(d);
                        setDateMenuOpen(false);
                      }}
                      className={`flex w-full items-center rounded-lg px-3 py-2 text-left font-mono text-xs transition-colors ${
                        selectedDate === d
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "text-zinc-300 hover:bg-white/[0.05]"
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Primary CTA */}
            <button
              type="button"
              onClick={onOpenNewOrderModal}
              className="flex h-10 items-center gap-2 rounded-xl bg-[#2DD481] px-4 text-sm font-semibold text-[#062516] shadow-[0_0_24px_rgba(45,212,129,0.25)] hover:bg-[#24BE72] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Pesanan Baru</span>
            </button>
          </div>
        </div>
      </section>

      {/* 4 KPI Cards Row */}
      <section
        aria-label="Ringkasan metrik operasional"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {/* KPI 1: Total Pesanan */}
        <button
          type="button"
          onClick={() => onSelectTab("pesanan")}
          className="group flex items-center justify-between rounded-2xl border border-white/[0.07] bg-[#121816] p-4 text-left transition-colors hover:border-emerald-500/30 hover:bg-[#151D1A]"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
              <ShoppingCart className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-[#92A199]">
                Total Pesanan
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-display text-2xl font-bold tabular-nums text-white">
                  {totalOrdersCount}
                </span>
                <span className="inline-flex items-center gap-0.5 font-mono text-xs font-medium tabular-nums text-emerald-400">
                  <ArrowUp className="h-3 w-3" />
                  +{12 + Math.max(0, orders.length - 7)}
                </span>
              </div>
            </div>
          </div>
          <MiniBars tone="emerald" />
        </button>

        {/* KPI 2: Menunggu Persetujuan */}
        <button
          type="button"
          onClick={() => onSelectTab("pesanan")}
          className="group flex items-center justify-between rounded-2xl border border-white/[0.07] bg-[#121816] p-4 text-left transition-colors hover:border-amber-500/30 hover:bg-[#151D1A]"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-500/20 bg-amber-500/10 text-amber-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-[#92A199]">
                Menunggu Persetujuan
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-display text-2xl font-bold tabular-nums text-white">
                  {donutMenunggu}
                </span>
              </div>
            </div>
          </div>
          <MiniBars tone="amber" />
        </button>

        {/* KPI 3: Stok Menipis */}
        <button
          type="button"
          onClick={() => onSelectTab("inventori")}
          className="group flex items-center justify-between rounded-2xl border border-white/[0.07] bg-[#121816] p-4 text-left transition-colors hover:border-rose-500/30 hover:bg-[#151D1A]"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-400">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-[#92A199]">
                Stok Menipis
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-display text-2xl font-bold tabular-nums text-white">
                  {lowStockCount}
                </span>
              </div>
            </div>
          </div>
          <MiniBars tone="rose" />
        </button>

        {/* KPI 4: Pengiriman Hari Ini */}
        <button
          type="button"
          onClick={() => onSelectTab("pengiriman")}
          className="group flex items-center justify-between rounded-2xl border border-white/[0.07] bg-[#121816] p-4 text-left transition-colors hover:border-emerald-500/30 hover:bg-[#151D1A]"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
              <Truck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-[#92A199]">
                Pengiriman Hari Ini
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-display text-2xl font-bold tabular-nums text-white">
                  {deliveriesTodayCount}
                </span>
                <span className="inline-flex items-center gap-0.5 font-mono text-xs font-medium tabular-nums text-emerald-400">
                  <ArrowUp className="h-3 w-3" />
                  +8
                </span>
              </div>
            </div>
          </div>
          <MiniBars tone="emerald" />
        </button>
      </section>

      {/* Middle Charts Row */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <OrderActivityChart
            extraTodayCount={Math.max(0, orders.length - 7)}
          />
        </div>
        <div className="xl:col-span-4">
          <OrderStatusDonut
            total={totalOrdersCount}
            segments={[
              { label: "Diproses", value: donutDiproses, color: "#2DD481" },
              { label: "Menunggu", value: donutMenunggu, color: "#3B82F6" },
              { label: "Dikirim", value: donutDikirim, color: "#F59E0B" },
              { label: "Perlu Review", value: donutReview, color: "#A855F7" },
            ]}
          />
        </div>
      </section>

      {/* Bottom Row: Pesanan Terbaru + Insight AI */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Recent Orders Table */}
        <div className="flex flex-col rounded-2xl border border-white/[0.07] bg-[#121816] p-5 xl:col-span-8">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/[0.06] text-zinc-300">
                <ListChecks className="h-4 w-4" />
              </div>
              <h2 className="font-display text-base font-semibold text-white">
                Pesanan Terbaru
              </h2>
            </div>

            <button
              type="button"
              onClick={() => onSelectTab("pesanan")}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A5B4AC] hover:text-emerald-300 transition-colors whitespace-nowrap"
            >
              <span>Lihat Semua</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse text-left">
              <thead>
                <tr className="border-b border-white/[0.07] text-xs font-medium text-[#7F8E87]">
                  <th className="pb-2.5 pr-3">ID Pesanan</th>
                  <th className="pb-2.5 pr-3">Pelanggan</th>
                  <th className="pb-2.5 pr-3">Item</th>
                  <th className="pb-2.5 pr-3 text-right">Jumlah</th>
                  <th className="pb-2.5 pr-3">Status</th>
                  <th className="pb-2.5 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-[13px]">
                {recentOrders.map((order) => {
                  const isProposal = order.status === "Menunggu approval";
                  const isReview = order.status === "Stok perlu dicek";

                  return (
                    <tr
                      key={order.id}
                      className="group transition-colors hover:bg-white/[0.025]"
                    >
                      <td className="py-3 pr-3 font-mono text-xs font-medium tabular-nums text-zinc-200">
                        {order.id}
                      </td>
                      <td className="py-3 pr-3 font-medium text-white">
                        {order.customer}
                      </td>
                      <td className="py-3 pr-3 text-[#B6C2BC]">
                        {order.itemName}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono tabular-nums text-zinc-200">
                        {order.quantity}
                      </td>
                      <td className="py-3 pr-3">
                        <StatusIndicator status={order.status} />
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onInspectOrder(order)}
                          className={`rounded-full px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                            isProposal
                              ? "border border-emerald-500/40 bg-emerald-500/12 text-emerald-300 hover:bg-emerald-500/20"
                              : isReview
                              ? "border border-emerald-500/30 bg-[#13201A] text-emerald-200 hover:bg-emerald-500/15"
                              : "border border-white/[0.1] bg-[#18201D] text-zinc-300 hover:border-white/20 hover:text-white"
                          }`}
                        >
                          {isProposal
                            ? "Periksa usulan"
                            : isReview
                            ? "Review"
                            : "Detail"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Insight AI Panel */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-[#121816] p-5 xl:col-span-4">
          <div>
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-400">
                  <Sparkles className="h-4 w-4" />
                </div>
                <h2 className="font-display text-base font-semibold text-white">
                  Insight AI
                </h2>
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                <CheckCircle2 className="h-3 w-3" />
                <span>Aktif</span>
              </span>
            </div>

            <div className="space-y-3.5">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <p className="text-sm leading-snug text-zinc-200">
                  <span className="font-mono font-semibold tabular-nums text-white">
                    {aiExtractedOrdersCount}
                  </span>{" "}
                  pesanan berhasil diekstrak dari chat
                </p>
              </div>

              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-400">
                  <AlertCircle className="h-4 w-4" />
                </div>
                <p className="text-sm leading-snug text-zinc-200">
                  <span className="font-mono font-semibold tabular-nums text-white">
                    {adminWaitingCount}
                  </span>{" "}
                  menunggu persetujuan admin
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={handleReviewNextAiOrder}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2DD481] px-4 text-sm font-semibold text-[#062516] shadow-[0_0_24px_rgba(45,212,129,0.2)] hover:bg-[#24BE72] transition-colors whitespace-nowrap"
            >
              <span>Tinjau pesanan</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <p className="flex items-center justify-center gap-1.5 text-center text-xs text-[#899790]">
              <Lightbulb className="h-3.5 w-3.5 shrink-0 text-amber-400/80" />
              <span>AI memberi usulan · Admin memegang keputusan akhir</span>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

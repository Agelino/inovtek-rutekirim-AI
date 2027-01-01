import React, { useMemo, useState } from "react";
import {
  Truck,
  Clock,
  MapPin,
  CheckCircle2,
  Navigation,
  ShieldCheck,
} from "lucide-react";
import { DeliveryItem, Order } from "../types";
import { COURIER_FLEET } from "../data/initialData";

interface DeliveriesViewProps {
  deliveries: DeliveryItem[];
  pendingOrders: Order[];
  onAdvanceDelivery: (
    deliveryId: string,
    nextStatus: DeliveryItem["status"]
  ) => void;
  onChangeCourier: (deliveryId: string, courier: string) => void;
  onInspectOrder: (order: Order) => void;
}

export const DeliveriesView: React.FC<DeliveriesViewProps> = ({
  deliveries,
  pendingOrders,
  onAdvanceDelivery,
  onChangeCourier,
  onInspectOrder,
}) => {
  const [statusFilter, setStatusFilter] = useState<
    "Semua" | DeliveryItem["status"]
  >("Semua");

  const priorityRank = { Tinggi: 0, Sedang: 1, Normal: 2 };

  const sortedDeliveries = useMemo(() => {
    return [...deliveries]
      .filter((d) =>
        statusFilter === "Semua" ? true : d.status === statusFilter
      )
      .sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority]);
  }, [deliveries, statusFilter]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">
            Jadwal & Prioritas Pengiriman
          </h1>
          <p className="mt-1 text-sm text-[#95A39C]">
            Daftar pengiriman tervalidasi yang sudah disetujui Admin Gudang
            beserta urutan prioritas kloter.
          </p>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#121816] p-1 self-start sm:self-auto">
          {(
            ["Semua", "Siap dikirim", "Dalam perjalanan", "Terkirim"] as const
          ).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === st
                  ? "bg-[#173626] text-emerald-300 border border-emerald-500/35"
                  : "text-[#92A199] hover:text-white border border-transparent"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Pending Human Approval Reminder Strip */}
      {pendingOrders.length > 0 && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/[0.06] px-5 py-3.5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-5 w-5 shrink-0 text-amber-400" />
            <p className="text-xs sm:text-sm text-zinc-200">
              Ada{" "}
              <span className="font-mono font-semibold text-amber-300">
                {pendingOrders.length}
              </span>{" "}
              usulan jadwal kirim dari AI yang belum masuk kloter karena
              menunggu persetujuan admin.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onInspectOrder(pendingOrders[0])}
            className="self-start rounded-lg border border-amber-400/35 bg-amber-400/15 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-400/25 whitespace-nowrap sm:self-auto"
          >
            Tinjau Sekarang
          </button>
        </div>
      )}

      {/* Priority Queue Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {sortedDeliveries.map((dlv) => {
          const isReady = dlv.status === "Siap dikirim";
          const isTransit = dlv.status === "Dalam perjalanan";

          return (
            <div
              key={dlv.id}
              className="flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-[#121816] p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-emerald-300">
                        {dlv.orderId}
                      </span>
                      <span className="text-[#56645D]">·</span>
                      <span className="font-mono text-[#8C9A93]">{dlv.id}</span>
                      <span className="text-[#56645D]">·</span>
                      <span
                        className={`font-medium ${
                          dlv.priority === "Tinggi"
                            ? "text-rose-400"
                            : dlv.priority === "Sedang"
                            ? "text-amber-400"
                            : "text-emerald-400"
                        }`}
                      >
                        Prioritas {dlv.priority}
                      </span>
                    </div>
                    <h3 className="mt-1 font-display text-base font-semibold text-white">
                      {dlv.customer}
                    </h3>
                  </div>

                  {isReady ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300 whitespace-nowrap">
                      <Clock className="h-3.5 w-3.5" />
                      <span>Siap dikirim</span>
                    </span>
                  ) : isTransit ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-xs font-medium text-sky-300 whitespace-nowrap">
                      <Navigation className="h-3.5 w-3.5" />
                      <span>Dalam perjalanan</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-xs font-medium text-zinc-300 whitespace-nowrap">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Terkirim</span>
                    </span>
                  )}
                </div>

                <div className="mt-4 space-y-2 text-xs text-[#A3B1AA]">
                  <div className="flex items-center gap-2">
                    <Truck className="h-3.5 w-3.5 shrink-0 text-[#72827A]" />
                    <span className="text-white font-medium">
                      {dlv.summaryItem}
                    </span>
                    <span className="font-mono text-emerald-300">
                      ({dlv.quantity} {dlv.unit})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#72827A]" />
                    <span>{dlv.destination}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-[#72827A]" />
                    <span>
                      {dlv.scheduledSlot} · Tenggat: {dlv.deadline}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
                <select
                  value={dlv.courier}
                  disabled={dlv.status === "Terkirim"}
                  onChange={(e) => onChangeCourier(dlv.id, e.target.value)}
                  aria-label="Pilih kurir"
                  className="h-9 rounded-xl border border-white/[0.09] bg-[#0D1311] px-3 text-xs text-zinc-200 focus:border-emerald-500/40 focus:outline-none disabled:opacity-60"
                >
                  {(COURIER_FLEET.includes(dlv.courier)
                    ? COURIER_FLEET
                    : [dlv.courier, ...COURIER_FLEET]
                  ).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                {isReady && (
                  <button
                    type="button"
                    onClick={() =>
                      onAdvanceDelivery(dlv.id, "Dalam perjalanan")
                    }
                    className="rounded-xl bg-[#2DD481] px-3.5 py-2 text-xs font-semibold text-[#062516] hover:bg-[#24BE72] transition-colors whitespace-nowrap"
                  >
                    Berangkatkan Armada
                  </button>
                )}

                {isTransit && (
                  <button
                    type="button"
                    onClick={() => onAdvanceDelivery(dlv.id, "Terkirim")}
                    className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 transition-colors whitespace-nowrap"
                  >
                    Konfirmasi Terkirim
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

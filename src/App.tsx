import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import {
  ActivityLogEntry,
  AppData,
  CustomerType,
  DeliveryItem,
  ExtractionResult,
  InventoryItem,
  NavTab,
  Order,
  PriorityLevel,
} from "./types";
import { COURIER_FLEET, INITIAL_ORDERS } from "./data/initialData";
import { buildOrders, formatNowShort } from "./lib/orders";
import { useServerData } from "./useServerData";
import { Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { OverviewView } from "./components/OverviewView";
import { OrdersView } from "./components/OrdersView";
import { InventoryView } from "./components/InventoryView";
import { DeliveriesView } from "./components/DeliveriesView";
import { AiAssistantView } from "./components/AiAssistantView";
import { ActivityHistoryView } from "./components/ActivityHistoryView";
import { SettingsView } from "./components/SettingsView";
import { NewOrderModal, OrderApprovalModal } from "./components/Modals";

export default function App() {
  const { data, error, setters } = useServerData();
  if (!data) {
    return (
      <p role="status" className="p-8 text-sm text-[#95A39C]">
        {error ?? "Memuat data gudang..."}
      </p>
    );
  }
  return <Dashboard data={data} setters={setters} serverError={error} />;
}

interface DashboardProps {
  data: AppData;
  setters: ReturnType<typeof useServerData>["setters"];
  serverError: string | null;
}

function Dashboard({ data, setters, serverError }: DashboardProps) {
  const { orders, inventory, deliveries, logs, sops } = data;
  const {
    orders: setOrders,
    inventory: setInventory,
    deliveries: setDeliveries,
    logs: setLogs,
    sops: setSops,
  } = setters;

  const [activeTab, setActiveTab] = useState<NavTab>("ringkasan");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [inspectedOrder, setInspectedOrder] = useState<Order | null>(null);
  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Problems logged by the server since the admin last opened Riwayat Aktivitas.
  const [seenLogId, setSeenLogId] = useState(() => localStorage.getItem("seenLogId"));
  const newestLogId = logs[0]?.id;
  useEffect(() => {
    if (activeTab !== "riwayat" || !newestLogId) return;
    localStorage.setItem("seenLogId", newestLogId);
    setSeenLogId(newestLogId);
  }, [activeTab, newestLogId]);
  const seenAt = logs.findIndex((l) => l.id === seenLogId);
  const problemCount = (seenAt < 0 ? logs : logs.slice(0, seenAt)).filter(
    (l) => l.type === "warning" && l.actor === "AI Agent"
  ).length;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  const addLog = (entry: Omit<ActivityLogEntry, "id" | "timestamp">) => {
    setLogs((prev) => [
      {
        ...entry,
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: formatNowShort(),
      },
      ...prev,
    ]);
  };

  const replyOnWhatsApp = async (order: Order, text: string) => {
    if (!order.waUser) return;
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const body = await res.json();
      showToast(
        res.ok
          ? `Balasan WhatsApp untuk ${order.id} dikirim.`
          : `Balasan WhatsApp ${order.id} gagal: ${body.error}`
      );
    } catch {
      showToast(`Balasan WhatsApp ${order.id} gagal: server tidak merespons.`);
    }
  };

  const pendingOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === "Menunggu approval" || o.status === "Stok perlu dicek"
      ),
    [orders]
  );

  const lowStockCount = useMemo(
    () =>
      inventory.filter((i) => i.stock - i.reserved <= i.minStock).length,
    [inventory]
  );

  // Admin approves an order -> update status, reserve stock, create delivery schedule
  const handleApproveOrder = (
    orderId: string,
    updates: {
      quantity: number;
      destination: string;
      proposedSlot: string;
      proposedCourier: string;
    }
  ) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    if (inspectedOrder && target.rawChat !== inspectedOrder.rawChat) {
      showToast(`Ada balasan baru dari ${target.customer}. Buka lagi ${orderId} sebelum menyetujui.`);
      return;
    }

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              quantity: updates.quantity,
              destination: updates.destination,
              proposedSlot: updates.proposedSlot,
              proposedCourier: updates.proposedCourier,
              status: "Siap dikirim",
              aiConfidenceNote:
                "Disetujui Admin Gudang. Stok telah dialokasikan dan jadwal kirim dikunci.",
            }
          : o
      )
    );

    setInventory((prev) =>
      prev.map((item) =>
        item.id === target.itemId || item.sku === target.sku
          ? {
              ...item,
              reserved: item.reserved + updates.quantity,
              lastUpdated: formatNowShort(),
            }
          : item
      )
    );

    setDeliveries((prev) => {
      const exists = prev.some((d) => d.orderId === orderId);
      if (exists) return prev;
      return [
        {
          id: `DLV-${400 + prev.length + 1}`,
          orderId,
          customer: target.customer,
          destination: updates.destination,
          summaryItem: target.itemName,
          quantity: updates.quantity,
          unit: target.unit,
          priority: target.priority,
          scheduledSlot: updates.proposedSlot,
          deadline: target.deadline,
          courier: updates.proposedCourier,
          status: "Siap dikirim",
          approvedBy: "Admin Gudang",
        },
        ...prev,
      ];
    });

    addLog({
      actor: "Admin Gudang",
      action: "Persetujuan Jadwal Kirim",
      targetId: orderId,
      detail: `Menyetujui pesanan ${target.customer} (${updates.quantity} ${target.unit} ${target.itemName}) untuk ${updates.proposedSlot}.`,
      type: "approval",
    });

    showToast(`Pesanan ${orderId} disetujui & masuk jadwal pengiriman.`);
    void replyOnWhatsApp(
      target,
      `Halo ${target.customer}, pesanan ${orderId} sudah dikonfirmasi.\n\n${updates.quantity} ${target.unit} ${target.itemName}\nJadwal kirim: ${updates.proposedSlot}\nTujuan: ${updates.destination}\n\nTerima kasih.`
    );
  };

  const handleRequestClarification = (orderId: string, note: string) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;

    // Orders from one WhatsApp conversation share the chat, so all of them get the question.
    const rawChat = target.waUser
      ? `${target.rawChat}\nAdmin: ${note}`
      : target.rawChat;
    const openIds = new Set(pendingOrders.map((o) => o.id));
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id === orderId) {
          return {
            ...o,
            status: "Stok perlu dicek",
            clarificationNote: note,
            clarificationSent: Boolean(o.waUser),
            rawChat,
          };
        }
        const sameChat = o.waThread && o.waThread === target.waThread;
        return sameChat && openIds.has(o.id) ? { ...o, rawChat } : o;
      })
    );

    addLog({
      actor: "Admin Gudang",
      action: "Permintaan Klarifikasi",
      targetId: orderId,
      detail: target.waUser
        ? `Meminta klarifikasi lewat WhatsApp: "${note}"`
        : `Catatan klarifikasi: "${note}". Hubungi pelanggan secara manual.`,
      type: "warning",
    });

    if (target.waUser) {
      void replyOnWhatsApp(target, note);
    } else {
      showToast(`Klarifikasi ${orderId} dicatat. Hubungi pelanggan secara manual.`);
    }
  };

  const handleRejectOrder = (orderId: string) => {
    const target = orders.find((o) => o.id === orderId);
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: "Ditolak" } : o))
    );

    addLog({
      actor: "Admin Gudang",
      action: "Penolakan Pesanan",
      targetId: orderId,
      detail: `Pesanan ${target?.customer || orderId} ditolak oleh Admin Gudang.`,
      type: "warning",
    });

    showToast(`Pesanan ${orderId} ditolak.`);
    if (target) {
      void replyOnWhatsApp(
        target,
        `Halo ${target.customer}, mohon maaf pesanan ${orderId} (${target.quantity} ${target.unit} ${target.itemName}) belum bisa kami proses.`
      );
    }
  };

  // Restock item -> update inventory and automatically re-evaluate conflicted orders
  const handleRestockItem = (itemId: string, addQty: number) => {
    const restocked = inventory.find((item) => item.id === itemId);
    if (!restocked) return;
    const updatedName = restocked.name;
    const newAvailable = Math.max(0, restocked.stock + addQty - restocked.reserved);

    setInventory((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        return {
          ...item,
          stock: item.stock + addQty,
          lastUpdated: formatNowShort(),
        };
      })
    );

    setOrders((prev) =>
      prev.map((order) => {
        if (
          order.itemId === itemId &&
          order.status === "Stok perlu dicek" &&
          newAvailable >= order.quantity
        ) {
          return {
            ...order,
            status: "Menunggu approval",
            proposedSlot: "Kloter 1 · 14:30 WIB",
            aiConfidenceNote: `Stok ${order.itemName} kini mencukupi (${newAvailable} ${order.unit} tersedia bebas). Siap ditinjau admin.`,
          };
        }
        return order;
      })
    );

    addLog({
      actor: "Admin Gudang",
      action: "Penambahan Stok Gudang",
      targetId: updatedName,
      detail: `Menambahkan +${addQty} unit ke basis data stok gudang.`,
      type: "stock",
    });

    showToast(`Stok ${updatedName} berhasil ditambah (+${addQty}).`);
  };

  const handleAddNewInventoryItem = (
    item: Omit<InventoryItem, "id" | "lastUpdated">
  ) => {
    const created: InventoryItem = {
      ...item,
      id: `inv-${Date.now()}`,
      lastUpdated: formatNowShort(),
    };
    setInventory((prev) => [created, ...prev]);

    addLog({
      actor: "Admin Gudang",
      action: "Tambah SKU Baru",
      targetId: created.sku,
      detail: `Mendaftarkan ${created.name} (${created.stock} ${created.unit}) ke katalog gudang.`,
      type: "stock",
    });

    showToast(`SKU ${created.sku} (${created.name}) ditambahkan.`);
  };

  const handleAdvanceDelivery = (
    deliveryId: string,
    nextStatus: DeliveryItem["status"]
  ) => {
    const target = deliveries.find((d) => d.id === deliveryId);
    if (!target) return;

    setDeliveries((prev) =>
      prev.map((d) =>
        d.id === deliveryId ? { ...d, status: nextStatus } : d
      )
    );

    if (nextStatus === "Dalam perjalanan" || nextStatus === "Terkirim") {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === target.orderId ? { ...o, status: "Dikirim" } : o
        )
      );
    }

    if (nextStatus === "Terkirim") {
      setInventory((prev) =>
        prev.map((item) => {
          if (item.name === target.summaryItem) {
            return {
              ...item,
              stock: Math.max(0, item.stock - target.quantity),
              reserved: Math.max(0, item.reserved - target.quantity),
              lastUpdated: formatNowShort(),
            };
          }
          return item;
        })
      );
    }

    addLog({
      actor: "Admin Gudang",
      action:
        nextStatus === "Dalam perjalanan"
          ? "Armada Berangkat"
          : "Pengiriman Selesai",
      targetId: target.orderId,
      detail: `${target.courier} · ${target.customer} (${nextStatus}).`,
      type: "delivery",
    });

    showToast(`${target.orderId}: status diperbarui ke "${nextStatus}".`);
  };

  const handleChangeCourier = (deliveryId: string, courier: string) => {
    setDeliveries((prev) =>
      prev.map((d) => (d.id === deliveryId ? { ...d, courier } : d))
    );
    showToast(`Armada diperbarui ke ${courier}.`);
  };

  const handleQueueExtractedOrder = (
    rawChat: string,
    extraction: ExtractionResult
  ) => {
    const firstItem = extraction.items[0];
    const nextNumber = 1029 + Math.max(0, orders.length - INITIAL_ORDERS.length);
    const createdOrders = buildOrders(
      rawChat,
      extraction,
      (idx) => `#RK-${nextNumber + idx}`
    );

    setOrders((prev) => [...createdOrders, ...prev]);

    addLog({
      actor: "AI Agent",
      action: "Ekstraksi & Validasi Chat",
      targetId: createdOrders.map((c) => c.id).join(", "),
      detail: `Mengekstrak pesanan ${extraction.customerName} (${firstItem ? `${firstItem.quantity} ${firstItem.unit} ${firstItem.matchedName}` : "item"}) dan memvalidasi stok DB.`,
      type: extraction.hasStockConflict ? "warning" : "ai",
    });

    showToast(
      `${createdOrders.length} pesanan dari chat masuk antrian persetujuan admin.`
    );
  };

  const handleCreateManualOrder = (payload: {
    customer: string;
    customerType: CustomerType;
    destination: string;
    itemId: string;
    quantity: number;
    deadline: string;
    priority: PriorityLevel;
  }) => {
    const inv = inventory.find((i) => i.id === payload.itemId);
    if (!inv) return;

    const available = Math.max(0, inv.stock - inv.reserved);
    const sufficient = available >= payload.quantity;
    const nextNumber =
      1029 + Math.max(0, orders.length - INITIAL_ORDERS.length);
    const newId = `#RK-${nextNumber}`;

    const newOrder: Order = {
      id: newId,
      customer: payload.customer,
      customerType: payload.customerType,
      destination: payload.destination,
      itemId: inv.id,
      itemName: inv.name,
      sku: inv.sku,
      quantity: payload.quantity,
      unit: inv.unit,
      status: sufficient ? "Menunggu approval" : "Stok perlu dicek",
      priority: payload.priority,
      deadline: payload.deadline,
      proposedSlot: sufficient
        ? "Kloter 1 · 14:30 WIB"
        : "Menunggu konfirmasi stok",
      proposedCourier: COURIER_FLEET[0],
      rawChat: `Input manual oleh Admin Gudang untuk ${payload.customer}.`,
      aiConfidenceNote: sufficient
        ? `Stok database mencukupi (${available} ${inv.unit} tersedia bebas).`
        : `Permintaan (${payload.quantity}) melebihi stok bebas (${available} ${inv.unit}).`,
      sopReference:
        payload.customerType === "Penyedia Dapur"
          ? "SOP-01 · Prioritas Penyedia Dapur"
          : "SOP-03 · Pengiriman Distributor Rutin",
      source: "Manual",
      createdAt: formatNowShort(),
    };

    setOrders((prev) => [newOrder, ...prev]);

    addLog({
      actor: "Admin Gudang",
      action: "Input Pesanan Manual",
      targetId: newId,
      detail: `${payload.customer} memesan ${payload.quantity} ${inv.unit} ${inv.name}.`,
      type: sufficient ? "stock" : "warning",
    });

    showToast(`Pesanan ${newId} berhasil dibuat.`);
  };

  const handleToggleSop = (id: string) => {
    setSops((prev) =>
      prev.map((s) => (s.id === id ? { ...s, active: !s.active } : s))
    );
  };

  const handleAddSop = (title: string, rule: string) => {
    const code = `SOP-0${sops.length + 1}`;
    setSops((prev) => [
      ...prev,
      { id: `sop-${Date.now()}`, code, title, rule, active: true },
    ]);
    showToast(`${code} berhasil ditambahkan ke konteks RAG AI.`);
  };

  return (
    <div className="flex min-h-screen bg-[#0A0E0D] text-[#F1F5F3]">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        pendingCount={pendingOrders.length}
        problemCount={problemCount}
        lowStockCount={lowStockCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          orders={orders}
          inventory={inventory}
          onInspectOrder={(order) => setInspectedOrder(order)}
        />

        {serverError && (
          <p role="alert" className="border-b border-rose-500/35 bg-rose-500/10 px-6 py-2 text-xs text-rose-200">
            {serverError}
          </p>
        )}

        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {activeTab === "ringkasan" && (
            <OverviewView
              orders={orders}
              inventory={inventory}
              deliveriesCount={deliveries.length}
              onSelectTab={setActiveTab}
              onInspectOrder={(order) => setInspectedOrder(order)}
              onOpenNewOrderModal={() => setNewOrderOpen(true)}
            />
          )}

          {activeTab === "pesanan" && (
            <OrdersView
              orders={orders}
              onInspectOrder={(order) => setInspectedOrder(order)}
              onOpenNewOrderModal={() => setNewOrderOpen(true)}
              onGoToAiAssistant={() => setActiveTab("ai-assistant")}
            />
          )}

          {activeTab === "inventori" && (
            <InventoryView
              inventory={inventory}
              onRestockItem={handleRestockItem}
              onAddNewItem={handleAddNewInventoryItem}
            />
          )}

          {activeTab === "pengiriman" && (
            <DeliveriesView
              deliveries={deliveries}
              pendingOrders={pendingOrders}
              onAdvanceDelivery={handleAdvanceDelivery}
              onChangeCourier={handleChangeCourier}
              onInspectOrder={(order) => setInspectedOrder(order)}
            />
          )}

          {activeTab === "ai-assistant" && (
            <AiAssistantView
              inventory={inventory}
              sops={sops}
              onQueueExtractedOrder={handleQueueExtractedOrder}
            />
          )}

          {activeTab === "riwayat" && <ActivityHistoryView logs={logs} />}

          {activeTab === "pengaturan" && (
            <SettingsView
              sops={sops}
              onToggleSop={handleToggleSop}
              onAddSop={handleAddSop}
            />
          )}
        </main>
      </div>

      {/* Human-in-the-Loop Approval Modal */}
      <OrderApprovalModal
        order={inspectedOrder}
        inventory={inventory}
        onClose={() => setInspectedOrder(null)}
        onApprove={handleApproveOrder}
        onRequestClarification={handleRequestClarification}
        onReject={handleRejectOrder}
      />

      {/* New Order Modal */}
      <NewOrderModal
        open={newOrderOpen}
        inventory={inventory}
        sops={sops}
        onClose={() => setNewOrderOpen(false)}
        onCreateManualOrder={handleCreateManualOrder}
        onQueueExtractedOrder={handleQueueExtractedOrder}
      />

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border border-emerald-500/35 bg-[#12221B] px-4 py-3 text-xs font-medium text-emerald-100 shadow-2xl"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

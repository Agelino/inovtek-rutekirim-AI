import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Home,
  Search,
  Bell,
  ChevronDown,
  Menu,
  AlertTriangle,
  ShieldCheck,
  Package,
  ClipboardList,
} from "lucide-react";
import { InventoryItem, NavTab, Order } from "../types";

interface TopBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenMobileMenu: () => void;
  orders: Order[];
  inventory: InventoryItem[];
  onInspectOrder: (order: Order) => void;
}

const TAB_LABELS: Record<NavTab, string> = {
  ringkasan: "Ringkasan",
  pesanan: "Pesanan",
  inventori: "Inventori",
  pengiriman: "Pengiriman",
  "ai-assistant": "AI Assistant",
  riwayat: "Riwayat Aktivitas",
  pengaturan: "Pengaturan",
};

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  onOpenMobileMenu,
  orders,
  inventory,
  onInspectOrder,
}) => {
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [activeShift, setActiveShift] = useState("Shift Siang · Gudang Pusat");

  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchWrapperRef = useRef<HTMLDivElement>(null);
  const notifWrapperRef = useRef<HTMLDivElement>(null);
  const profileWrapperRef = useRef<HTMLDivElement>(null);

  // Ctrl + K global shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === "Escape") {
        setSearchFocused(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Outside click close
  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchWrapperRef.current && !searchWrapperRef.current.contains(target)) {
        setSearchFocused(false);
      }
      if (notifWrapperRef.current && !notifWrapperRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileWrapperRef.current && !profileWrapperRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, []);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { orders: [], items: [] };
    return {
      orders: orders
        .filter(
          (o) =>
            o.id.toLowerCase().includes(q) ||
            o.customer.toLowerCase().includes(q) ||
            o.itemName.toLowerCase().includes(q)
        )
        .slice(0, 4),
      items: inventory
        .filter(
          (i) =>
            i.name.toLowerCase().includes(q) ||
            i.sku.toLowerCase().includes(q) ||
            i.category.toLowerCase().includes(q)
        )
        .slice(0, 4),
    };
  }, [query, orders, inventory]);

  const pendingApprovals = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === "Menunggu approval" || o.status === "Stok perlu dicek"
      ),
    [orders]
  );

  const lowStockItems = useMemo(
    () => inventory.filter((i) => i.stock - i.reserved <= i.minStock),
    [inventory]
  );

  const totalNotifications = pendingApprovals.length + lowStockItems.length;

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-white/[0.06] bg-[#0B0F0E]/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      {/* Left: Mobile toggle + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka navigasi"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#131917] text-zinc-300 hover:bg-white/10 lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 text-sm whitespace-nowrap"
        >
          <button
            type="button"
            onClick={() => onSelectTab("ringkasan")}
            className="flex h-7 w-7 items-center justify-center rounded-md bg-white/[0.06] text-zinc-300 hover:bg-white/[0.1] hover:text-white transition-colors"
            aria-label="Ke Ringkasan"
          >
            <Home className="h-3.5 w-3.5" />
          </button>
          <span className="text-[#88968F]">Workspace</span>
          <span className="text-[#4F5D56]">/</span>
          <span className="font-medium text-white">{TAB_LABELS[activeTab]}</span>
        </nav>
      </div>

      {/* Center: Global Search */}
      <div
        ref={searchWrapperRef}
        className="relative hidden w-full max-w-md md:block"
      >
        <div className="flex h-10 items-center gap-2.5 rounded-full border border-white/[0.08] bg-[#121816] px-4 transition-colors focus-within:border-emerald-500/40 focus-within:bg-[#141D1A]">
          <Search className="h-4 w-4 shrink-0 text-[#6F7E77]" />
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearchFocused(true);
            }}
            onFocus={() => setSearchFocused(true)}
            placeholder="Cari pesanan, pelanggan, atau item..."
            className="w-full bg-transparent text-sm text-zinc-100 placeholder-[#6B7A73] focus:outline-none"
          />
          <kbd className="shrink-0 rounded-md border border-white/[0.08] bg-[#1A221F] px-2 py-0.5 font-mono text-[11px] text-[#8FA097]">
            Ctrl + K
          </kbd>
        </div>

        {searchFocused && query.trim().length > 0 && (
          <div className="absolute left-0 right-0 top-12 z-50 overflow-hidden rounded-xl border border-white/[0.09] bg-[#121816] shadow-2xl">
            {searchResults.orders.length === 0 &&
            searchResults.items.length === 0 ? (
              <div className="px-4 py-5 text-center text-sm text-[#88968F]">
                Tidak ada pesanan atau item yang cocok untuk "{query}".
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {searchResults.orders.length > 0 && (
                  <div className="p-2">
                    <div className="px-2.5 py-1 text-[11px] font-medium text-[#75857D]">
                      Pesanan
                    </div>
                    {searchResults.orders.map((order) => (
                      <button
                        key={order.id}
                        type="button"
                        onClick={() => {
                          onInspectOrder(order);
                          setSearchFocused(false);
                          setQuery("");
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm hover:bg-white/[0.05] transition-colors"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <ClipboardList className="h-4 w-4 shrink-0 text-emerald-400" />
                          <span className="font-mono text-xs text-emerald-300">
                            {order.id}
                          </span>
                          <span className="truncate text-white">
                            {order.customer}
                          </span>
                          <span className="truncate text-xs text-[#7D8C85]">
                            · {order.itemName}
                          </span>
                        </span>
                        <span className="ml-2 shrink-0 text-xs text-[#8E9C95]">
                          {order.status}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.items.length > 0 && (
                  <div className="p-2">
                    <div className="px-2.5 py-1 text-[11px] font-medium text-[#75857D]">
                      Inventori
                    </div>
                    {searchResults.items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectTab("inventori");
                          setSearchFocused(false);
                          setQuery("");
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm hover:bg-white/[0.05] transition-colors"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Package className="h-4 w-4 shrink-0 text-amber-400" />
                          <span className="font-mono text-xs text-zinc-400">
                            {item.sku}
                          </span>
                          <span className="truncate text-white">
                            {item.name}
                          </span>
                        </span>
                        <span className="ml-2 shrink-0 font-mono text-xs tabular-nums text-emerald-300">
                          {item.stock - item.reserved} {item.unit}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right: Notification Bell + Admin Profile */}
      <div className="flex items-center gap-3 shrink-0">
        {/* Notifications */}
        <div ref={notifWrapperRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v);
              setProfileOpen(false);
            }}
            aria-label="Notifikasi gudang"
            className="relative flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.08] bg-[#131917] text-zinc-300 hover:bg-white/[0.08] hover:text-white transition-colors"
          >
            <Bell className="h-4 w-4" />
            {totalNotifications > 0 && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-[#0B0F0E]" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-12 z-50 w-80 overflow-hidden rounded-xl border border-white/[0.09] bg-[#121816] shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
                <span className="text-sm font-semibold text-white">
                  Perlu Tindakan Admin
                </span>
                <span className="font-mono text-xs tabular-nums text-emerald-400">
                  {totalNotifications} item
                </span>
              </div>
              <div className="max-h-80 divide-y divide-white/[0.05] overflow-y-auto">
                {pendingApprovals.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => {
                      onInspectOrder(o);
                      setNotifOpen(false);
                    }}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-white/[0.04] transition-colors"
                  >
                    {o.status === "Stok perlu dicek" ? (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                    ) : (
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-white truncate">
                        {o.id} · {o.customer}
                      </p>
                      <p className="mt-0.5 text-xs text-[#8A9891] truncate">
                        {o.quantity} {o.unit} {o.itemName} ({o.status})
                      </p>
                    </div>
                  </button>
                ))}
                {lowStockItems.slice(0, 3).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab("inventori");
                      setNotifOpen(false);
                    }}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-white/[0.04] transition-colors"
                  >
                    <Package className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-white truncate">
                        Stok Menipis · {item.name}
                      </p>
                      <p className="mt-0.5 font-mono text-xs tabular-nums text-[#8A9891]">
                        Tersedia {item.stock - item.reserved} {item.unit} (min{" "}
                        {item.minStock})
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* User Profile */}
        <div ref={profileWrapperRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((v) => !v);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2.5 rounded-full border border-white/[0.08] bg-[#131917] py-1 pl-1.5 pr-3 hover:bg-white/[0.07] transition-colors whitespace-nowrap"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-200 text-xs font-bold text-[#0B100E]">
              A
            </div>
            <span className="hidden text-xs font-medium text-zinc-200 sm:inline">
              Admin Gudang
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-[#88968F]" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 top-12 z-50 w-60 overflow-hidden rounded-xl border border-white/[0.09] bg-[#121816] p-2 shadow-2xl">
              <div className="px-3 py-2 border-b border-white/[0.06] mb-1">
                <p className="text-xs font-semibold text-white">Admin Gudang</p>
                <p className="text-[11px] text-[#819089]">{activeShift}</p>
              </div>
              {[
                "Shift Pagi · Gudang Pusat",
                "Shift Siang · Gudang Pusat",
                "Shift Sore · Gudang Selatan",
              ].map((shift) => (
                <button
                  key={shift}
                  type="button"
                  onClick={() => {
                    setActiveShift(shift);
                    setProfileOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                    activeShift === shift
                      ? "bg-emerald-500/15 text-emerald-300"
                      : "text-zinc-300 hover:bg-white/[0.05]"
                  }`}
                >
                  <span>{shift}</span>
                </button>
              ))}
              <div className="my-1 h-px bg-white/[0.06]" />
              <button
                type="button"
                onClick={() => {
                  onSelectTab("pengaturan");
                  setProfileOpen(false);
                }}
                className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs text-zinc-300 hover:bg-white/[0.05]"
              >
                Kelola SOP & Guardrails
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

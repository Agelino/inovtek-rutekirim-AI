import React from "react";
import {
  Home,
  ClipboardList,
  Package,
  Truck,
  Sparkles,
  History,
  Settings,
  X,
} from "lucide-react";
import { NavTab } from "../types";

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  pendingCount: number;
  problemCount: number;
  lowStockCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "ringkasan", label: "Ringkasan", icon: Home },
  { id: "pesanan", label: "Pesanan", icon: ClipboardList },
  { id: "inventori", label: "Inventori", icon: Package },
  { id: "pengiriman", label: "Pengiriman", icon: Truck },
  { id: "ai-assistant", label: "AI Assistant", icon: Sparkles },
  { id: "riwayat", label: "Riwayat Aktivitas", icon: History },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  pendingCount,
  problemCount,
  lowStockCount,
  mobileOpen,
  onCloseMobile,
}) => {
  const handleNav = (id: NavTab) => {
    onSelectTab(id);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[240px] flex-col justify-between border-r border-white/[0.06] bg-[#0B100E] transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Subtle bottom-left emerald wave backdrop matching reference */}
        <svg
          aria-hidden="true"
          viewBox="0 0 240 260"
          className="pointer-events-none absolute bottom-0 left-0 h-64 w-full opacity-55"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="sidebarWave" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#0B100E" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M0 135 C 70 105, 130 190, 240 120 L 240 260 L 0 260 Z"
            fill="url(#sidebarWave)"
          />
          <path
            d="M0 165 C 85 130, 155 215, 240 155"
            fill="none"
            stroke="#22C55E"
            strokeOpacity="0.16"
            strokeWidth="1.2"
          />
          <path
            d="M0 190 C 90 155, 165 230, 240 180"
            fill="none"
            stroke="#22C55E"
            strokeOpacity="0.1"
            strokeWidth="1"
          />
        </svg>

        <div className="relative z-10 flex flex-col px-4 pt-5">
          {/* Brand Header */}
          <div className="mb-7 flex items-center justify-between px-2">
            <button
              type="button"
              onClick={() => handleNav("ringkasan")}
              className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 rounded-lg"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 border border-emerald-400/30 shadow-[0_0_16px_rgba(16,185,129,0.2)]">
                <svg
                  viewBox="0 0 24 24"
                  className="h-5 w-5 text-emerald-400"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
                  <path d="m3.3 7 8.7 5 8.7-5" />
                  <path d="M12 22V12" />
                </svg>
              </div>
              <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
                RuteKirim
              </span>
            </button>

            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Tutup menu"
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/5 hover:text-white lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Primary Navigation */}
          <nav className="flex flex-col gap-1.5" aria-label="Menu utama">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const badgeValue =
                item.id === "pesanan" && pendingCount > 0
                  ? pendingCount
                  : item.id === "inventori" && lowStockCount > 0
                  ? lowStockCount
                  : item.id === "riwayat" && problemCount > 0
                  ? problemCount
                  : null;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`group flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 ${
                    isActive
                      ? "bg-gradient-to-r from-[#173626] via-[#132A1E] to-[#101C16] text-white border border-emerald-500/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                      : "text-[#9AA8A1] hover:bg-white/[0.04] hover:text-white border border-transparent"
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                        isActive
                          ? "text-emerald-400"
                          : "text-[#7A8882] group-hover:text-zinc-200"
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>

                  {badgeValue !== null && (
                    <span
                      className={`ml-2 font-mono text-[11px] tabular-nums ${
                        isActive
                          ? "text-emerald-300"
                          : item.id === "inventori" || item.id === "riwayat"
                          ? "text-rose-400"
                          : "text-amber-400"
                      }`}
                    >
                      {badgeValue}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Settings */}
        <div className="relative z-10 px-4 pb-5 pt-3">
          <div className="mb-3 h-px w-full bg-white/[0.06]" />
          <button
            type="button"
            onClick={() => handleNav("pengaturan")}
            className={`group flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 ${
              activeTab === "pengaturan"
                ? "bg-gradient-to-r from-[#173626] via-[#132A1E] to-[#101C16] text-white border border-emerald-500/25"
                : "text-[#9AA8A1] hover:bg-white/[0.04] hover:text-white border border-transparent"
            }`}
          >
            <Settings
              className={`h-[18px] w-[18px] shrink-0 ${
                activeTab === "pengaturan"
                  ? "text-emerald-400"
                  : "text-[#7A8882] group-hover:text-zinc-200"
              }`}
            />
            <span>Pengaturan</span>
          </button>
        </div>
      </aside>
    </>
  );
};

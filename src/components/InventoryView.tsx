import React, { useMemo, useState } from "react";
import {
  Package,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Search,
  ArrowUpRight,
} from "lucide-react";
import { InventoryItem } from "../types";

interface InventoryViewProps {
  inventory: InventoryItem[];
  onRestockItem: (itemId: string, addQty: number) => void;
  onAddNewItem: (item: Omit<InventoryItem, "id" | "lastUpdated">) => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  inventory,
  onRestockItem,
  onAddNewItem,
}) => {
  const [filterMode, setFilterMode] = useState<"semua" | "menipis" | "aman">(
    "semua"
  );
  const [search, setSearch] = useState("");
  const [restockTarget, setRestockTarget] = useState<InventoryItem | null>(
    null
  );
  const [restockAmount, setRestockAmount] = useState("30");
  const [addModalOpen, setAddModalOpen] = useState(false);

  const [newSku, setNewSku] = useState("");
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("Bahan Pokok");
  const [newUnit, setNewUnit] = useState("pak");
  const [newStock, setNewStock] = useState("50");
  const [newMinStock, setNewMinStock] = useState("20");
  const [newRack, setNewRack] = useState("Rak A-02");

  const lowStockItems = useMemo(
    () => inventory.filter((i) => i.stock - i.reserved <= i.minStock),
    [inventory]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((item) => {
      const available = item.stock - item.reserved;
      const isLow = available <= item.minStock;
      if (filterMode === "menipis" && !isLow) return false;
      if (filterMode === "aman" && isLow) return false;
      if (q) {
        return (
          item.name.toLowerCase().includes(q) ||
          item.sku.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [inventory, filterMode, search]);

  const handleConfirmRestock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockTarget) return;
    const qty = Math.max(1, parseInt(restockAmount, 10) || 0);
    onRestockItem(restockTarget.id, qty);
    setRestockTarget(null);
  };

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSku.trim() || !newName.trim()) return;
    onAddNewItem({
      sku: newSku.trim().toUpperCase(),
      name: newName.trim(),
      category: newCategory,
      unit: newUnit.trim() || "unit",
      stock: Math.max(0, parseInt(newStock, 10) || 0),
      reserved: 0,
      minStock: Math.max(1, parseInt(newMinStock, 10) || 10),
      warehouseRack: newRack.trim() || "Rak A-01",
    });
    setNewSku("");
    setNewName("");
    setAddModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">
            Basis Data Stok & Katalog
          </h1>
          <p className="mt-1 text-sm text-[#95A39C]">
            Sumber kebenaran stok gudang (anti-halusinasi) yang divalidasi AI
            saat menerima pesanan.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAddModalOpen(true)}
          className="flex h-10 items-center gap-2 self-start rounded-xl bg-[#2DD481] px-4 text-sm font-semibold text-[#062516] hover:bg-[#24BE72] transition-colors whitespace-nowrap sm:self-auto"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          <span>Tambah SKU Barang</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/[0.07] bg-[#121816] p-4">
          <p className="text-xs text-[#8D9C94]">Total SKU Aktif</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-white">
            {inventory.length}
          </p>
        </div>
        <div className="rounded-2xl border border-white/[0.07] bg-[#121816] p-4">
          <p className="text-xs text-[#8D9C94]">Stok Menipis (Butuh Restock)</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-rose-400">
            {lowStockItems.length}
          </p>
        </div>
        <div className="rounded-2xl border border-white/[0.07] bg-[#121816] p-4">
          <p className="text-xs text-[#8D9C94]">Total Unit Teralokasi Pesanan</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-400">
            {inventory.reduce((acc, i) => acc + i.reserved, 0)}
          </p>
        </div>
      </div>

      {/* Filter + Table */}
      <div className="rounded-2xl border border-white/[0.07] bg-[#121816] p-5">
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-1.5">
            {[
              { id: "semua", label: "Semua Item", count: inventory.length },
              {
                id: "menipis",
                label: "Stok Menipis",
                count: lowStockItems.length,
              },
              {
                id: "aman",
                label: "Stok Aman",
                count: inventory.length - lowStockItems.length,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  setFilterMode(tab.id as "semua" | "menipis" | "aman")
                }
                className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  filterMode === tab.id
                    ? "bg-[#173626] text-emerald-300 border border-emerald-500/35"
                    : "text-[#92A199] hover:bg-white/[0.04] hover:text-white border border-transparent"
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono text-[11px] tabular-nums opacity-80">
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          <div className="flex h-9 w-full max-w-xs items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0D1311] px-3">
            <Search className="h-4 w-4 text-[#6E7D76]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari SKU atau nama barang..."
              className="w-full bg-transparent text-xs text-white placeholder-[#6B7A73] focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead>
              <tr className="border-b border-white/[0.07] text-xs font-medium text-[#7F8E87]">
                <th className="pb-3 pr-3">SKU</th>
                <th className="pb-3 pr-3">Nama Barang</th>
                <th className="pb-3 pr-3">Lokasi Rak</th>
                <th className="pb-3 pr-3 text-right">Stok Fisik</th>
                <th className="pb-3 pr-3 text-right">Teralokasi</th>
                <th className="pb-3 pr-3 text-right">Tersedia Bebas</th>
                <th className="pb-3 pr-3">Status</th>
                <th className="pb-3 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-[13px]">
              {filteredItems.map((item) => {
                const available = Math.max(0, item.stock - item.reserved);
                const isLow = available <= item.minStock;
                return (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-white/[0.025]"
                  >
                    <td className="py-3.5 pr-3 font-mono text-xs text-emerald-300">
                      {item.sku}
                    </td>
                    <td className="py-3.5 pr-3">
                      <div className="font-medium text-white">{item.name}</div>
                      <div className="text-xs text-[#7D8C85]">
                        {item.category} · Min {item.minStock} {item.unit}
                      </div>
                    </td>
                    <td className="py-3.5 pr-3 font-mono text-xs text-[#A5B4AC]">
                      {item.warehouseRack}
                    </td>
                    <td className="py-3.5 pr-3 text-right font-mono tabular-nums text-zinc-200">
                      {item.stock} {item.unit}
                    </td>
                    <td className="py-3.5 pr-3 text-right font-mono tabular-nums text-amber-300">
                      {item.reserved}
                    </td>
                    <td className="py-3.5 pr-3 text-right font-mono font-semibold tabular-nums text-white">
                      {available} {item.unit}
                    </td>
                    <td className="py-3.5 pr-3">
                      {isLow ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 text-xs font-medium text-rose-300 whitespace-nowrap">
                          <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
                          <span>Stok Menipis</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300 whitespace-nowrap">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                          <span>Aman</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setRestockTarget(item);
                          setRestockAmount("30");
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 transition-colors whitespace-nowrap"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
                        <span>Restock</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Restock Modal */}
      {restockTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleConfirmRestock}
            className="w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#121816] p-6 shadow-2xl"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                <Package className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  Tambah Stok Masuk
                </h3>
                <p className="text-xs text-[#8D9C94]">
                  {restockTarget.sku} · {restockTarget.name}
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              <div className="flex justify-between rounded-xl border border-white/[0.06] bg-[#0D1311] px-3.5 py-2.5 text-xs">
                <span className="text-[#8D9C94]">Stok fisik saat ini</span>
                <span className="font-mono font-semibold text-white">
                  {restockTarget.stock} {restockTarget.unit}
                </span>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Jumlah Penambahan ({restockTarget.unit})
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={restockAmount}
                  onChange={(e) => setRestockAmount(e.target.value)}
                  className="h-10 w-full rounded-xl border border-white/[0.1] bg-[#0D1311] px-3 font-mono text-sm text-white focus:border-emerald-500/50 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setRestockTarget(null)}
                className="rounded-xl border border-white/[0.1] px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-white/[0.05]"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#2DD481] px-4 py-2 text-xs font-semibold text-[#062516] hover:bg-[#24BE72]"
              >
                Simpan Stok
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add SKU Modal */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleCreateItem}
            className="w-full max-w-lg rounded-2xl border border-white/[0.1] bg-[#121816] p-6 shadow-2xl"
          >
            <h3 className="font-display text-lg font-semibold text-white">
              Tambah SKU Barang Baru
            </h3>
            <p className="mt-1 text-xs text-[#8D9C94]">
              Barang baru akan langsung tersedia untuk dicocokkan oleh AI Agent.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-zinc-300">
                  Kode SKU
                </label>
                <input
                  type="text"
                  required
                  placeholder="mis. KEC-500"
                  value={newSku}
                  onChange={(e) => setNewSku(e.target.value)}
                  className="h-10 w-full rounded-xl border border-white/[0.1] bg-[#0D1311] px-3 font-mono text-xs text-white focus:border-emerald-500/50 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-300">
                  Lokasi Rak
                </label>
                <input
                  type="text"
                  value={newRack}
                  onChange={(e) => setNewRack(e.target.value)}
                  className="h-10 w-full rounded-xl border border-white/[0.1] bg-[#0D1311] px-3 font-mono text-xs text-white focus:border-emerald-500/50 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-zinc-300">
                  Nama Barang
                </label>
                <input
                  type="text"
                  required
                  placeholder="mis. Mentega Putih 500g"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="h-10 w-full rounded-xl border border-white/[0.1] bg-[#0D1311] px-3 text-xs text-white focus:border-emerald-500/50 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-300">
                  Kategori
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="h-10 w-full rounded-xl border border-white/[0.1] bg-[#0D1311] px-3 text-xs text-white focus:border-emerald-500/50 focus:outline-none"
                >
                  <option value="Bahan Pokok">Bahan Pokok</option>
                  <option value="Bahan Kue & Dapur">Bahan Kue & Dapur</option>
                  <option value="Bumbu & Saus">Bumbu & Saus</option>
                  <option value="Protein Segar">Protein Segar</option>
                  <option value="Minuman">Minuman</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-300">
                  Satuan
                </label>
                <input
                  type="text"
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value)}
                  className="h-10 w-full rounded-xl border border-white/[0.1] bg-[#0D1311] px-3 text-xs text-white focus:border-emerald-500/50 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-300">
                  Stok Awal
                </label>
                <input
                  type="number"
                  min={0}
                  value={newStock}
                  onChange={(e) => setNewStock(e.target.value)}
                  className="h-10 w-full rounded-xl border border-white/[0.1] bg-[#0D1311] px-3 font-mono text-xs text-white focus:border-emerald-500/50 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-300">
                  Batas Stok Menipis
                </label>
                <input
                  type="number"
                  min={1}
                  value={newMinStock}
                  onChange={(e) => setNewMinStock(e.target.value)}
                  className="h-10 w-full rounded-xl border border-white/[0.1] bg-[#0D1311] px-3 font-mono text-xs text-white focus:border-emerald-500/50 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="rounded-xl border border-white/[0.1] px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-white/[0.05]"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#2DD481] px-4 py-2 text-xs font-semibold text-[#062516] hover:bg-[#24BE72]"
              >
                Simpan Barang
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

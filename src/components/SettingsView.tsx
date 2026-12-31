import React, { useState } from "react";
import { ShieldCheck, BookOpen, Plus, Truck, CheckCircle2 } from "lucide-react";
import { SopRule } from "../types";
import { COURIER_FLEET } from "../data/initialData";

interface SettingsViewProps {
  sops: SopRule[];
  onToggleSop: (id: string) => void;
  onAddSop: (title: string, rule: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  sops,
  onToggleSop,
  onAddSop,
}) => {
  const [title, setTitle] = useState("");
  const [rule, setRule] = useState("");

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !rule.trim()) return;
    onAddSop(title.trim(), rule.trim());
    setTitle("");
    setRule("");
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-white">
          Pengaturan SOP & Guardrails AI
        </h1>
        <p className="mt-1 text-sm text-[#95A39C]">
          Aturan operasional gudang yang dijadikan acuan RAG oleh AI Agent serta
          batasan kendali persetujuan manusia.
        </p>
      </div>

      {/* Anti-Halusinasi Guardrail Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          {
            title: "Stok dari Database Aktual",
            desc: "LLM dilarang mengarang angka stok; setiap jumlah pesanan selalu dicocokkan dengan basis data gudang.",
          },
          {
            title: "Persetujuan Manusia Wajib",
            desc: "Tidak ada jadwal kirim final yang terkirim ke kurir sebelum disetujui oleh Admin Gudang.",
          },
          {
            title: "Klarifikasi Data Tidak Lengkap",
            desc: "Jika pesan chat tidak memuat tujuan atau tenggat jelas, AI menandai untuk klarifikasi.",
          },
        ].map((item) => (
          <div
            key={item.title}
            className="rounded-2xl border border-emerald-500/20 bg-[#121D18] p-4"
          >
            <div className="flex items-center gap-2 text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
              <h3 className="font-display text-sm font-semibold text-white">
                {item.title}
              </h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#98A69F]">
              {item.desc}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* SOP List */}
        <div className="space-y-4 rounded-2xl border border-white/[0.07] bg-[#121816] p-5 xl:col-span-8">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-4 w-4 text-emerald-400" />
            <h2 className="font-display text-base font-semibold text-white">
              Daftar SOP Operasional (RAG Context)
            </h2>
          </div>

          <div className="space-y-3">
            {sops.map((sop) => (
              <div
                key={sop.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#0D1311] p-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-emerald-300">
                      {sop.code}
                    </span>
                    <span className="text-sm font-semibold text-white">
                      {sop.title}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#95A39C]">
                    {sop.rule}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleSop(sop.id)}
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    sop.active
                      ? "border border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                      : "border border-white/10 bg-white/5 text-zinc-400"
                  }`}
                >
                  {sop.active ? "Aktif" : "Nonaktif"}
                </button>
              </div>
            ))}
          </div>

          {/* Add new SOP */}
          <form
            onSubmit={handleCreate}
            className="space-y-3 border-t border-white/[0.06] pt-4"
          >
            <p className="text-xs font-semibold text-white">
              Tambah Aturan SOP Baru
            </p>
            <input
              type="text"
              placeholder="Judul SOP (mis. Prioritas Produk Segar)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0D1311] px-3 text-xs text-white placeholder-[#68776F] focus:border-emerald-500/45 focus:outline-none"
            />
            <textarea
              rows={2}
              placeholder="Deskripsi aturan untuk dijadikan konteks oleh AI Agent..."
              value={rule}
              onChange={(e) => setRule(e.target.value)}
              className="w-full rounded-xl border border-white/[0.09] bg-[#0D1311] p-3 text-xs text-white placeholder-[#68776F] focus:border-emerald-500/45 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2DD481] px-4 py-2 text-xs font-semibold text-[#062516] hover:bg-[#24BE72]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Simpan SOP</span>
            </button>
          </form>
        </div>

        {/* Fleet Status */}
        <div className="rounded-2xl border border-white/[0.07] bg-[#121816] p-5 xl:col-span-4">
          <div className="mb-4 flex items-center gap-2.5">
            <Truck className="h-4 w-4 text-emerald-400" />
            <h2 className="font-display text-base font-semibold text-white">
              Armada Pengiriman
            </h2>
          </div>

          <div className="space-y-2.5">
            {COURIER_FLEET.map((fleet) => (
              <div
                key={fleet}
                className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#0D1311] px-3.5 py-2.5 text-xs"
              >
                <span className="font-medium text-zinc-200">{fleet}</span>
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Siaga</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

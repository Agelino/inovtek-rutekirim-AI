import React, { useState } from "react";
import {
  Sparkles,
  Send,
  Database,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  MessageSquareText,
  ArrowRight,
  Loader2,
  BookOpen,
} from "lucide-react";
import {
  ExtractionResult,
  InventoryItem,
  SopRule,
} from "../types";
import { SAMPLE_CHAT_PRESETS } from "../data/initialData";

interface AiAssistantViewProps {
  inventory: InventoryItem[];
  sops: SopRule[];
  onQueueExtractedOrder: (
    rawChat: string,
    extraction: ExtractionResult
  ) => void;
}

export const AiAssistantView: React.FC<AiAssistantViewProps> = ({
  inventory,
  sops,
  onQueueExtractedOrder,
}) => {
  const [rawChat, setRawChat] = useState(SAMPLE_CHAT_PRESETS[0].chat);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ExtractionResult | null>(null);
  const [queuedNotice, setQueuedNotice] = useState(false);

  const handleExtract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawChat.trim()) return;

    setLoading(true);
    setErrorMsg(null);
    setQueuedNotice(false);

    try {
      const response = await fetch("/api/extract-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawChat,
          inventory: inventory.map((i) => ({
            id: i.id,
            sku: i.sku,
            name: i.name,
            unit: i.unit,
            stock: i.stock,
            reserved: i.reserved,
            minStock: i.minStock,
          })),
          sops: sops.filter((s) => s.active),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setErrorMsg(data.error || "Terjadi kesalahan saat mengekstrak pesan.");
        setResult(null);
        return;
      }

      setResult(data.extraction as ExtractionResult);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Tidak dapat terhubung ke server ekstraksi AI."
      );
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const handleQueue = () => {
    if (!result) return;
    onQueueExtractedOrder(rawChat, result);
    setQueuedNotice(true);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-white">
          AI Assistant · Ekstraksi & Validasi Pesanan
        </h1>
        <p className="mt-1 text-sm text-[#95A39C]">
          Ubah chat pesanan bebas pelanggan menjadi data terstruktur, cek stok
          aktual dari database, dan buat usulan jadwal kirim untuk dikonfirmasi
          admin.
        </p>
      </div>

      {/* 4-Stage Pipeline Strip (Slide 5 Architecture) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            step: "01. Input Data",
            desc: "Chat pesanan + katalog + stok + SOP",
            active: true,
          },
          {
            step: "02. Proses AI",
            desc: "LLM ekstraksi entitas & ambil SOP",
            active: loading || result !== null,
          },
          {
            step: "03. Validasi DB",
            desc: "Cek field wajib & stok aktual tanpa tebakan",
            active: result !== null,
          },
          {
            step: "04. Persetujuan Admin",
            desc: "AI memberi usulan · Admin putuskan akhir",
            active: queuedNotice,
          },
        ].map((stage) => (
          <div
            key={stage.step}
            className={`rounded-xl border p-3.5 transition-colors ${
              stage.active
                ? "border-emerald-500/30 bg-[#122019]"
                : "border-white/[0.07] bg-[#121816]"
            }`}
          >
            <p className="font-display text-xs font-semibold text-emerald-300">
              {stage.step}
            </p>
            <p className="mt-1 text-xs text-[#98A69F]">{stage.desc}</p>
          </div>
        ))}
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Chat Input */}
        <div className="rounded-2xl border border-white/[0.07] bg-[#121816] p-5 xl:col-span-5">
          <div className="mb-3 flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-400">
              <MessageSquareText className="h-4 w-4" />
            </div>
            <h2 className="font-display text-base font-semibold text-white">
              Pesan Masuk Pelanggan
            </h2>
          </div>

          <div className="mb-3 flex flex-wrap gap-1.5">
            {SAMPLE_CHAT_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setRawChat(preset.chat);
                  setQueuedNotice(false);
                }}
                className="rounded-lg border border-white/[0.08] bg-[#0D1311] px-2.5 py-1 text-[11px] font-medium text-[#A9B7AF] hover:border-emerald-500/35 hover:text-emerald-300 transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleExtract} className="space-y-4">
            <textarea
              rows={6}
              value={rawChat}
              onChange={(e) => setRawChat(e.target.value)}
              placeholder="Tempel pesan WhatsApp / chat pelanggan di sini..."
              className="w-full rounded-xl border border-white/[0.09] bg-[#0D1311] p-3.5 text-sm leading-relaxed text-zinc-100 placeholder-[#68776F] focus:border-emerald-500/45 focus:outline-none"
            />

            <button
              type="submit"
              disabled={loading || !rawChat.trim()}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2DD481] px-4 text-sm font-semibold text-[#062516] hover:bg-[#24BE72] disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Mengekstrak & Memvalidasi Stok...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Ekstrak & Validasi dengan AI</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-4 rounded-xl border border-white/[0.06] bg-[#0D1311] p-3.5 text-xs leading-relaxed text-[#8E9C95]">
            <span className="font-semibold text-emerald-300">
              Anti-Halusinasi:
            </span>{" "}
            LLM hanya mengekstrak entitas pesanan dari teks. Ketersediaan stok
            selalu diverifikasi langsung dari basis data gudang.
          </div>
        </div>

        {/* Right: Structured Validation Output */}
        <div className="rounded-2xl border border-white/[0.07] bg-[#121816] p-5 xl:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-400">
                <Database className="h-4 w-4" />
              </div>
              <h2 className="font-display text-base font-semibold text-white">
                Hasil Ekstraksi & Pemeriksaan Stok Aktual
              </h2>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-200">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <div>
                  <p className="font-semibold text-rose-100">
                    Proses Ekstraksi Tidak Dapat Diselesaikan
                  </p>
                  <p className="mt-1 leading-relaxed">{errorMsg}</p>
                </div>
              </div>
            </div>
          )}

          {!errorMsg && !result && !loading && (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <Sparkles className="mb-3 h-8 w-8 text-emerald-400/50" />
              <p className="text-sm font-medium text-white">
                Siap Menganalisis Pesan Pesanan
              </p>
              <p className="mt-1 max-w-md text-xs text-[#899790]">
                Pilih salah satu contoh chat di sebelah kiri atau tempel pesan
                pelanggan, lalu klik tombol ekstraksi untuk melihat pemeriksaan
                stok dan usulan jadwal kirim.
              </p>
            </div>
          )}

          {loading && (
            <div className="space-y-3 py-8">
              <div className="h-12 animate-pulse rounded-xl bg-white/[0.04]" />
              <div className="h-24 animate-pulse rounded-xl bg-white/[0.04]" />
              <div className="h-16 animate-pulse rounded-xl bg-white/[0.04]" />
            </div>
          )}

          {result && !loading && (
            <div className="space-y-4">
              {/* Validation Banner */}
              <div
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-xs ${
                  result.hasStockConflict
                    ? "border-rose-500/35 bg-rose-500/10 text-rose-200"
                    : result.hasMissingFields
                    ? "border-amber-500/35 bg-amber-500/10 text-amber-200"
                    : "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
                }`}
              >
                {result.hasStockConflict || result.hasMissingFields ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <div>
                  <p className="font-semibold">{result.validationSummary}</p>
                  {result.clarificationQuestion && (
                    <p className="mt-1 text-white/90">
                      Saran klarifikasi ke pelanggan: "
                      {result.clarificationQuestion}"
                    </p>
                  )}
                </div>
              </div>

              {/* Extracted Metadata */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-white/[0.06] bg-[#0D1311] p-3">
                  <p className="text-[11px] text-[#7D8C85]">Pelanggan</p>
                  <p className="mt-0.5 text-sm font-semibold text-white">
                    {result.customerName}
                  </p>
                  <p className="text-xs text-emerald-300">
                    {result.customerType}
                  </p>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-[#0D1311] p-3">
                  <p className="text-[11px] text-[#7D8C85]">
                    Tujuan & Tenggat
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-white">
                    {result.destination}
                  </p>
                  <p className="mt-0.5 text-xs text-amber-300">
                    Tenggat: {result.deadline}
                  </p>
                </div>
              </div>

              {/* Deterministic Stock Check Table */}
              <div className="overflow-x-auto rounded-xl border border-white/[0.06] bg-[#0D1311] p-3">
                <p className="mb-2 text-xs font-semibold text-zinc-200">
                  Validasi Item terhadap Stok Database Gudang
                </p>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/[0.06] text-[#7A8982]">
                      <th className="pb-2 pr-2">Item & SKU</th>
                      <th className="pb-2 pr-2 text-right">Diminta</th>
                      <th className="pb-2 pr-2 text-right">Stok Tersedia</th>
                      <th className="pb-2">Hasil Cek DB</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {result.items.map((item, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 pr-2">
                          <div className="font-medium text-white">
                            {item.matchedName}
                          </div>
                          <div className="font-mono text-[11px] text-[#77877F]">
                            {item.matchedSku}
                          </div>
                        </td>
                        <td className="py-2.5 pr-2 text-right font-mono tabular-nums text-white">
                          {item.quantity} {item.unit}
                        </td>
                        <td className="py-2.5 pr-2 text-right font-mono tabular-nums text-zinc-300">
                          {item.dbStockAvailable} {item.unit}
                        </td>
                        <td className="py-2.5">
                          {item.stockSufficient ? (
                            <span className="inline-flex items-center gap-1 text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Cukup</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-rose-400">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              <span>{item.conflictReason}</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Proposed Schedule + RAG SOP */}
              <div className="flex flex-col justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#0D1311] p-3.5 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-white">
                    Usulan Kirim: {result.proposedSlot} ·{" "}
                    <span className="text-emerald-300">
                      Prioritas {result.priority}
                    </span>
                  </p>
                  <p className="text-xs text-[#8D9C94]">
                    Armada: {result.proposedCourier}
                  </p>
                  {result.matchedSop && (
                    <p className="inline-flex items-center gap-1.5 text-[11px] text-amber-300">
                      <BookOpen className="h-3 w-3" />
                      <span>
                        Rujukan {result.matchedSop.code}:{" "}
                        {result.matchedSop.title}
                      </span>
                    </p>
                  )}
                </div>

                {queuedNotice ? (
                  <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300 whitespace-nowrap">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Masuk Antrian Persetujuan</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleQueue}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#2DD481] px-4 py-2.5 text-xs font-semibold text-[#062516] hover:bg-[#24BE72] transition-colors whitespace-nowrap shrink-0"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>Kirim ke Persetujuan Admin</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

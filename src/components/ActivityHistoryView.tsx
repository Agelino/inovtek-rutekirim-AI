import React, { useMemo, useState } from "react";
import {
  Sparkles,
  ShieldCheck,
  AlertTriangle,
  Truck,
  Package,
} from "lucide-react";
import { ActivityLogEntry } from "../types";

interface ActivityHistoryViewProps {
  logs: ActivityLogEntry[];
}

export const ActivityHistoryView: React.FC<ActivityHistoryViewProps> = ({
  logs,
}) => {
  const [actorFilter, setActorFilter] = useState<
    "Semua" | "Masalah" | "Admin Gudang" | "AI Agent"
  >("Semua");

  const filteredLogs = useMemo(() => {
    return logs.filter((l) =>
      actorFilter === "Semua"
        ? true
        : actorFilter === "Masalah"
        ? l.type === "warning"
        : l.actor === actorFilter
    );
  }, [logs, actorFilter]);

  const getIcon = (type: ActivityLogEntry["type"]) => {
    switch (type) {
      case "ai":
        return <Sparkles className="h-4 w-4 text-emerald-400" />;
      case "approval":
        return <ShieldCheck className="h-4 w-4 text-emerald-400" />;
      case "warning":
        return <AlertTriangle className="h-4 w-4 text-rose-400" />;
      case "delivery":
        return <Truck className="h-4 w-4 text-sky-400" />;
      case "stock":
        return <Package className="h-4 w-4 text-amber-400" />;
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">
            Riwayat Aktivitas & Audit
          </h1>
          <p className="mt-1 text-sm text-[#95A39C]">
            Jejak transparan antara usulan AI Agent dan keputusan final Admin
            Gudang.
          </p>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#121816] p-1 self-start sm:self-auto">
          {(["Semua", "Masalah", "Admin Gudang", "AI Agent"] as const).map((actor) => (
            <button
              key={actor}
              type="button"
              onClick={() => setActorFilter(actor)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                actorFilter === actor
                  ? "bg-[#173626] text-emerald-300 border border-emerald-500/35"
                  : "text-[#92A199] hover:text-white border border-transparent"
              }`}
            >
              {actor}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-white/[0.07] bg-[#121816] p-5">
        <div className="divide-y divide-white/[0.06]">
          {filteredLogs.map((log) => (
            <div
              key={log.id}
              className="flex flex-col justify-between gap-3 py-4 first:pt-1 last:pb-1 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-[#0D1311]">
                  {getIcon(log.type)}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-white">
                      {log.action}
                    </span>
                    <span className="font-mono text-xs text-emerald-300">
                      {log.targetId}
                    </span>
                    <span className="text-xs text-[#73827B]">
                      · oleh {log.actor}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#9AA8A1]">
                    {log.detail}
                  </p>
                </div>
              </div>

              <span className="shrink-0 font-mono text-xs tabular-nums text-[#7C8B84]">
                {log.timestamp}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

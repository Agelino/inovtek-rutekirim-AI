import React from "react";
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  Truck,
  XCircle,
} from "lucide-react";
import { OrderStatus } from "../types";

interface StatusIndicatorProps {
  status: OrderStatus;
}

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({ status }) => {
  switch (status) {
    case "Menunggu approval":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-300 whitespace-nowrap">
          <Clock className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span>Menunggu approval</span>
        </span>
      );
    case "Stok perlu dicek":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 text-xs font-medium text-rose-300 whitespace-nowrap">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
          <span>Stok perlu dicek</span>
        </span>
      );
    case "Diproses":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span>Diproses</span>
        </span>
      );
    case "Siap dikirim":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span>Siap dikirim</span>
        </span>
      );
    case "Dikirim":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-xs font-medium text-sky-300 whitespace-nowrap">
          <Truck className="h-3.5 w-3.5 shrink-0 text-sky-400" />
          <span>Dikirim</span>
        </span>
      );
    case "Ditolak":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-600/40 bg-zinc-700/20 px-2.5 py-0.5 text-xs font-medium text-zinc-300 whitespace-nowrap">
          <XCircle className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
          <span>Ditolak</span>
        </span>
      );
  }
};

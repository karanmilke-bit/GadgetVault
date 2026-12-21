"use client";

import {
  AlertTriangle,
  Infinity as InfinityIcon,
  MinusCircle,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { WarrantyStatus } from "@/lib/types";

interface StatusBadgeProps {
  status: WarrantyStatus;
  label: string;
  size?: "sm" | "md";
}

const STYLE_MAP: Record<
  WarrantyStatus,
  { classes: string; Icon: typeof ShieldCheck }
> = {
  active: {
    classes:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
    Icon: ShieldCheck,
  },
  expiring_soon: {
    classes:
      "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
    Icon: AlertTriangle,
  },
  expired: {
    classes:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
    Icon: ShieldAlert,
  },
  lifetime: {
    classes:
      "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30",
    Icon: InfinityIcon,
  },
  none: {
    classes:
      "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700",
    Icon: MinusCircle,
  },
};

export function StatusBadge({ status, label, size = "sm" }: StatusBadgeProps) {
  const { classes, Icon } = STYLE_MAP[status];
  const padding = size === "sm" ? "px-2.5 py-0.5 text-xs" : "px-3 py-1 text-sm";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap ${padding} ${classes}`}
    >
      <Icon className={size === "sm" ? "h-3.5 w-3.5 shrink-0" : "h-4 w-4 shrink-0"} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

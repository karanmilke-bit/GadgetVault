import type { Gadget, WarrantyStatus } from "./types";

export interface WarrantySummary {
  status: WarrantyStatus;
  label: string;
  daysRemaining: number | null;
  progressPercent: number; // 0 to 100 elapsed
}

const MS_PER_DAY = 1000 * 60 * 60 * 24;

function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getWarrantySummary(gadget: Pick<Gadget, "warrantyType" | "purchaseDate" | "warrantyExpiryDate">): WarrantySummary {
  if (gadget.warrantyType === "lifetime") {
    return {
      status: "lifetime",
      label: "Lifetime Warranty",
      daysRemaining: null,
      progressPercent: 100,
    };
  }

  if (gadget.warrantyType === "none" || !gadget.warrantyExpiryDate) {
    return {
      status: "none",
      label: "No Warranty",
      daysRemaining: null,
      progressPercent: 0,
    };
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const expiry = parseLocalDate(gadget.warrantyExpiryDate);
  const daysRemaining = Math.ceil((expiry.getTime() - today.getTime()) / MS_PER_DAY);

  let progressPercent = 0;
  if (gadget.purchaseDate) {
    const purchase = parseLocalDate(gadget.purchaseDate);
    const totalSpan = expiry.getTime() - purchase.getTime();
    const elapsed = today.getTime() - purchase.getTime();
    if (totalSpan > 0) {
      progressPercent = Math.min(100, Math.max(0, Math.round((elapsed / totalSpan) * 100)));
    } else {
      progressPercent = daysRemaining <= 0 ? 100 : 0;
    }
  }

  if (daysRemaining < 0) {
    return {
      status: "expired",
      label: `Expired ${Math.abs(daysRemaining)}d ago`,
      daysRemaining,
      progressPercent: 100,
    };
  }

  if (daysRemaining === 0) {
    return {
      status: "expiring_soon",
      label: "Expires today",
      daysRemaining: 0,
      progressPercent: 100,
    };
  }

  if (daysRemaining <= 30) {
    return {
      status: "expiring_soon",
      label: `${daysRemaining}d left`,
      daysRemaining,
      progressPercent,
    };
  }

  return {
    status: "active",
    label: formatDaysRemaining(daysRemaining),
    daysRemaining,
    progressPercent,
  };
}

function formatDaysRemaining(days: number): string {
  if (days >= 365) {
    const years = Math.floor(days / 365);
    const months = Math.floor((days % 365) / 30);
    return months > 0 ? `${years}y ${months}m left` : `${years}y left`;
  }
  if (days >= 60) {
    const months = Math.floor(days / 30);
    return `${months}m left`;
  }
  return `${days}d left`;
}

export function formatCurrency(amount: number | null, currency = "INR"): string {
  if (amount === null || Number.isNaN(amount)) return "—";
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}

export function formatDate(dateStr: string | null): string {
  if (!dateStr) return "—";
  const date = parseLocalDate(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

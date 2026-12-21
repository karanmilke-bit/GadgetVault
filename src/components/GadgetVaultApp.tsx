"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Cpu,
  Download,
  FileText,
  HardDrive,
  Laptop,
  LayoutGrid,
  List,
  Moon,
  Paperclip,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sun,
  Upload,
  WifiOff,
  Watch,
  Headphones,
  Tv,
  Gamepad2,
  Plug,
  Package,
} from "lucide-react";
import {
  GADGET_CATEGORIES,
  type Gadget,
  type GadgetCategory,
  type WarrantyStatus,
} from "@/lib/types";
import {
  formatCurrency,
  formatDate,
  getWarrantySummary,
} from "@/lib/warranty";
import {
  deleteOfflineGadget,
  exportOfflineBackup,
  getAllOfflineGadgets,
  importOfflineBackup,
} from "@/lib/offline-db";
import { useAttachmentUrl } from "@/lib/use-attachment-url";
import { StatusBadge } from "./StatusBadge";
import { GadgetFormModal } from "./GadgetFormModal";
import { GadgetDetailModal } from "./GadgetDetailModal";

function CardCoverPhoto({ url, alt }: { url: string; alt: string }) {
  const src = useAttachmentUrl(url);
  if (!src) {
    return (
      <div className="h-14 w-14 rounded-xl bg-slate-200 dark:bg-slate-800 shrink-0" />
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <img
      src={src}
      alt={alt}
      className="h-14 w-14 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
    />
  );
}

interface GadgetVaultAppProps {
  initialGadgets: Gadget[];
  storageMode: "local" | "supabase";
}

type SortOption = "expiry_asc" | "purchase_desc" | "value_desc" | "name_asc";
type StatusFilter = "all" | WarrantyStatus;

function CategoryIcon({
  category,
  className = "h-5 w-5",
}: {
  category: GadgetCategory;
  className?: string;
}) {
  switch (category) {
    case "Laptop":
      return <Laptop className={className} />;
    case "Phone":
    case "Tablet":
      return <Smartphone className={className} />;
    case "Audio":
      return <Headphones className={className} />;
    case "Camera":
      return <Camera className={className} />;
    case "Wearable":
      return <Watch className={className} />;
    case "Monitor & TV":
      return <Tv className={className} />;
    case "Gaming":
      return <Gamepad2 className={className} />;
    case "Accessories":
      return <Plug className={className} />;
    case "Appliance":
      return <Cpu className={className} />;
    default:
      return <Package className={className} />;
  }
}

export function GadgetVaultApp({
  initialGadgets,
  storageMode,
}: GadgetVaultAppProps) {
  const [gadgets, setGadgets] = useState<Gadget[]>(initialGadgets);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("expiry_asc");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [darkMode, setDarkMode] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingGadget, setEditingGadget] = useState<Gadget | null>(null);
  const [selectedGadget, setSelectedGadget] = useState<Gadget | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [offlineReady, setOfflineReady] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<{
    prompt: () => Promise<void>;
  } | null>(null);

  useEffect(() => {
    const savedTheme = localStorage.getItem("gv-theme");
    const prefersDark =
      savedTheme === "dark" ||
      (!savedTheme && window.matchMedia("(prefers-color-scheme: dark)").matches);
    setDarkMode(prefersDark);
    document.documentElement.classList.toggle("dark", prefersDark);

    // Register Service Worker for offline PWA support
    if ("serviceWorker" in navigator) {
      const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
      navigator.serviceWorker
        .register(`${basePath}/sw.js`)
        .then(() => setOfflineReady(true))
        .catch(() => {});
    }

    // Track online/offline state
    setIsOnline(navigator.onLine);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    // Capture Android/Chrome install prompt
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as unknown as { prompt: () => Promise<void> });
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    // Load from Mobile Offline Database (IndexedDB)
    getAllOfflineGadgets(initialGadgets)
      .then((offlineItems) => {
        setGadgets(offlineItems);
      })
      .catch(() => {});

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, [initialGadgets]);

  const toggleTheme = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("gv-theme", next ? "dark" : "light");
  };

  // Dashboard stats
  const stats = useMemo(() => {
    let active = 0;
    let expiringSoon = 0;
    let expired = 0;
    let totalValue = 0;
    const expiringItems: Array<{ gadget: Gadget; daysLeft: number }> = [];

    for (const g of gadgets) {
      const s = getWarrantySummary(g);
      if (s.status === "active" || s.status === "lifetime") active++;
      else if (s.status === "expiring_soon") {
        expiringSoon++;
        expiringItems.push({ gadget: g, daysLeft: s.daysRemaining ?? 0 });
      } else if (s.status === "expired") {
        expired++;
      }
      if (g.purchasePrice) totalValue += g.purchasePrice;
    }

    expiringItems.sort((a, b) => a.daysLeft - b.daysLeft);

    return {
      total: gadgets.length,
      active,
      expiringSoon,
      expired,
      totalValue,
      expiringItems,
    };
  }, [gadgets]);

  // Filtered & sorted gadgets
  const filteredGadgets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = gadgets.filter((g) => {
      if (categoryFilter !== "all" && g.category !== categoryFilter) {
        return false;
      }

      if (statusFilter !== "all") {
        const s = getWarrantySummary(g);
        if (s.status !== statusFilter) return false;
      }

      if (q) {
        const hay = [
          g.name,
          g.brand,
          g.model,
          g.category,
          g.serialNumber,
          g.retailer,
          g.notes,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    list.sort((a, b) => {
      if (sortBy === "name_asc") {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === "purchase_desc") {
        return (b.purchaseDate || "").localeCompare(a.purchaseDate || "");
      }
      if (sortBy === "value_desc") {
        return (b.purchasePrice ?? 0) - (a.purchasePrice ?? 0);
      }
      // expiry_asc: expiring soonest / active first, then expired, then none/lifetime
      const sa = getWarrantySummary(a);
      const sb = getWarrantySummary(b);
      const da = sa.daysRemaining ?? 999999;
      const db = sb.daysRemaining ?? 999999;
      return da - db;
    });

    return list;
  }, [gadgets, searchQuery, categoryFilter, statusFilter, sortBy]);

  const handleSaved = (saved: Gadget, isEdit: boolean) => {
    setGadgets((prev) => {
      if (isEdit) {
        return prev.map((g) => (g.id === saved.id ? saved : g));
      }
      return [saved, ...prev];
    });
    if (selectedGadget?.id === saved.id) {
      setSelectedGadget(saved);
    }
  };

  const handleDelete = async (gadget: Gadget) => {
    await deleteOfflineGadget(gadget);
    setGadgets((prev) => prev.filter((g) => g.id !== gadget.id));
    setSelectedGadget(null);
  };

  const handleBackupJson = async () => {
    const json = await exportOfflineBackup();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gadgetvault-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestoreJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importOfflineBackup(text);
      const updated = await getAllOfflineGadgets();
      setGadgets(updated);
    } catch {
      alert("Could not restore backup. Please choose a valid GadgetVault JSON backup.");
    } finally {
      e.target.value = "";
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "Name",
      "Brand",
      "Model",
      "Category",
      "Serial Number",
      "Purchase Date",
      "Warranty Type",
      "Warranty Expiry",
      "Status",
      "Price",
      "Currency",
      "Retailer",
      "Notes",
    ];
    const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const rows = gadgets.map((g) => {
      const s = getWarrantySummary(g);
      return [
        g.name,
        g.brand,
        g.model,
        g.category,
        g.serialNumber,
        g.purchaseDate,
        g.warrantyType,
        g.warrantyExpiryDate ?? "",
        s.label,
        g.purchasePrice !== null ? String(g.purchasePrice) : "",
        g.currency,
        g.retailer,
        g.notes,
      ]
        .map(escape)
        .join(",");
    });

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gadget-vault-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openAddModal = () => {
    setEditingGadget(null);
    setFormOpen(true);
  };

  const openEditModal = (g: Gadget) => {
    setSelectedGadget(null);
    setEditingGadget(g);
    setFormOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col pb-24 sm:pb-12">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-slate-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/20 shrink-0">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold tracking-tight truncate">
                  GadgetVault
                </span>
                <span
                  title="Saved directly in your device's IndexedDB database — works 100% offline"
                  className="hidden sm:inline-flex items-center gap-1 rounded-full border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
                >
                  <HardDrive className="h-3 w-3" />
                  Mobile DB {offlineReady ? "· Offline Ready" : ""}
                </span>
                {!isOnline && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                    <WifiOff className="h-3 w-3" />
                    Offline
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Warranties, receipts & gadget info
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {installPrompt && (
              <button
                type="button"
                onClick={async () => {
                  await installPrompt.prompt();
                  setInstallPrompt(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 dark:border-indigo-500/40 bg-indigo-50 dark:bg-indigo-500/15 px-3 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 transition"
              >
                <Smartphone className="h-4 w-4" />
                <span>Install App</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleBackupJson}
              disabled={gadgets.length === 0}
              title="Download full backup (JSON + photos/files)"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition"
            >
              <Download className="h-4 w-4" />
              <span className="hidden md:inline">Backup</span>
            </button>

            <label
              title="Restore from JSON backup"
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              <Upload className="h-4 w-4" />
              <span className="hidden md:inline">Restore</span>
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleRestoreJson}
                className="sr-only"
              />
            </label>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={gadgets.length === 0}
              title="Export CSV"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition"
            >
              <FileText className="h-4 w-4" />
              <span className="hidden lg:inline">CSV</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={openAddModal}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 transition"
            >
              <Plus className="h-4 w-4" />
              Add Gadget
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 pt-6 space-y-6">
        {/* KPI Dashboard Cards */}
        <section aria-label="Warranty Dashboard Summary">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className={`text-left rounded-2xl border p-4 transition ${
                statusFilter === "all"
                  ? "border-indigo-500 ring-1 ring-indigo-500 bg-white dark:bg-slate-900"
                  : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700"
              }`}
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Gadgets
              </p>
              <p className="mt-1.5 text-2xl font-bold tracking-tight">
                {stats.total}
              </p>
            </button>

            <button
              type="button"
              onClick={() =>
                setStatusFilter(statusFilter === "active" ? "all" : "active")
              }
              className={`text-left rounded-2xl border p-4 transition ${
                statusFilter === "active"
                  ? "border-emerald-500 ring-1 ring-emerald-500 bg-emerald-50/40 dark:bg-emerald-500/10"
                  : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-300"
              }`}
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Active Warranty
                </p>
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              </div>
              <p className="mt-1.5 text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
                {stats.active}
              </p>
            </button>

            <button
              type="button"
              onClick={() =>
                setStatusFilter(
                  statusFilter === "expiring_soon" ? "all" : "expiring_soon"
                )
              }
              className={`text-left rounded-2xl border p-4 transition ${
                statusFilter === "expiring_soon"
                  ? "border-amber-500 ring-1 ring-amber-500 bg-amber-50/40 dark:bg-amber-500/10"
                  : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-amber-300"
              }`}
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Expiring ≤ 30d
                </p>
                <AlertTriangle className="h-4 w-4 text-amber-500" />
              </div>
              <p className="mt-1.5 text-2xl font-bold tracking-tight text-amber-600 dark:text-amber-400">
                {stats.expiringSoon}
              </p>
            </button>

            <button
              type="button"
              onClick={() =>
                setStatusFilter(statusFilter === "expired" ? "all" : "expired")
              }
              className={`text-left rounded-2xl border p-4 transition ${
                statusFilter === "expired"
                  ? "border-rose-500 ring-1 ring-rose-500 bg-rose-50/40 dark:bg-rose-500/10"
                  : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-rose-300"
              }`}
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Expired
                </p>
                <ShieldAlert className="h-4 w-4 text-rose-500" />
              </div>
              <p className="mt-1.5 text-2xl font-bold tracking-tight text-rose-600 dark:text-rose-400">
                {stats.expired}
              </p>
            </button>

            <div className="col-span-2 lg:col-span-1 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Value
              </p>
              <p className="mt-1.5 text-2xl font-bold tracking-tight truncate">
                {formatCurrency(stats.totalValue, gadgets[0]?.currency || "INR")}
              </p>
            </div>
          </div>
        </section>

        {/* Expiring Soon Alert Spotlight */}
        {stats.expiringItems.length > 0 && statusFilter === "all" && (
          <section
            aria-label="Expiring soon alerts"
            className="rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/80 dark:bg-amber-500/10 px-4 py-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>
                  {stats.expiringItems.length}{" "}
                  {stats.expiringItems.length === 1 ? "warranty" : "warranties"}{" "}
                  expiring within 30 days
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {stats.expiringItems.slice(0, 3).map(({ gadget, daysLeft }) => (
                  <button
                    key={gadget.id}
                    type="button"
                    onClick={() => setSelectedGadget(gadget)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-500/40 bg-white/80 dark:bg-slate-900/80 px-2.5 py-1 text-xs font-medium text-amber-900 dark:text-amber-200 hover:bg-white dark:hover:bg-slate-900 transition"
                  >
                    <span className="truncate max-w-[140px]">{gadget.name}</span>
                    <span className="font-bold">
                      {daysLeft === 0 ? "Today" : `${daysLeft}d`}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Search & Filter Toolbar */}
        <search className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4">
          <div className="flex flex-col lg:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search gadgets"
                placeholder="Search by name, brand, serial, store, or notes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-4 py-2.5 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-slate-900 transition"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="all">All Categories</option>
                {GADGET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by warranty status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="expiring_soon">Expiring Soon</option>
                <option value="expired">Expired</option>
                <option value="lifetime">Lifetime</option>
                <option value="none">No Warranty</option>
              </select>

              <select
                aria-label="Sort gadgets"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="expiry_asc">Expiry: Soonest</option>
                <option value="purchase_desc">Purchase: Newest</option>
                <option value="value_desc">Price: Highest</option>
                <option value="name_asc">Name: A → Z</option>
              </select>

              <div className="hidden sm:flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-1">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  aria-label="Grid view"
                  aria-pressed={viewMode === "grid"}
                  className={`rounded-lg p-1.5 transition ${
                    viewMode === "grid"
                      ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs"
                      : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  aria-label="Table view"
                  aria-pressed={viewMode === "table"}
                  className={`rounded-lg p-1.5 transition ${
                    viewMode === "table"
                      ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs"
                      : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                  }`}
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </search>

        {/* Empty State */}
        {filteredGadgets.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-slate-900/40 px-6 py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 mb-3">
              <Package className="h-6 w-6" />
            </div>
            <h2 className="text-base font-semibold">No gadgets found</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              {gadgets.length === 0
                ? "Add your first laptop, phone, or appliance along with its invoice and warranty details."
                : "Try clearing your search or changing the active filters."}
            </p>
            <div className="mt-5 flex justify-center gap-3">
              {gadgets.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setCategoryFilter("all");
                    setStatusFilter("all");
                  }}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  Reset Filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openAddModal}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition"
                >
                  <Plus className="h-4 w-4" />
                  Add First Gadget
                </button>
              )}
            </div>
          </div>
        ) : viewMode === "grid" ? (
          /* Grid View */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredGadgets.map((gadget) => {
              const summary = getWarrantySummary(gadget);
              const coverPhoto = gadget.attachments.find((a) => a.type === "photo");
              const docCount = gadget.attachments.filter(
                (a) => a.type === "document"
              ).length;
              const photoCount = gadget.attachments.filter(
                (a) => a.type === "photo"
              ).length;

              const barColor =
                summary.status === "expired"
                  ? "bg-rose-500"
                  : summary.status === "expiring_soon"
                    ? "bg-amber-500"
                    : "bg-emerald-500";

              return (
                <article
                  key={gadget.id}
                  onClick={() => setSelectedGadget(gadget)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedGadget(gadget);
                    }
                  }}
                  tabIndex={0}
                  role="button"
                  className="group cursor-pointer rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs hover:border-indigo-400 dark:hover:border-indigo-500/60 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 transition flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    {/* Card Header */}
                    <div className="flex items-start gap-3">
                      {coverPhoto ? (
                        <CardCoverPhoto url={coverPhoto.url} alt={gadget.name} />
                      ) : (
                        <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                          <CategoryIcon
                            category={gadget.category}
                            className="h-6 w-6"
                          />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            {gadget.category}
                          </span>
                          <StatusBadge
                            status={summary.status}
                            label={summary.label}
                          />
                        </div>
                        <h2 className="mt-1 text-base font-bold tracking-tight truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">
                          {gadget.name}
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {[gadget.brand, gadget.model].filter(Boolean).join(" · ") ||
                            gadget.retailer ||
                            "No brand info"}
                        </p>
                      </div>
                    </div>

                    {/* Progress bar */}
                    {gadget.warrantyType !== "none" &&
                      gadget.warrantyType !== "lifetime" && (
                        <div className="space-y-1">
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div
                              className={`h-full rounded-full ${barColor}`}
                              style={{ width: `${summary.progressPercent}%` }}
                            />
                          </div>
                        </div>
                      )}
                  </div>

                  {/* Card Footer */}
                  <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-3 text-xs text-slate-500 dark:text-slate-400">
                    <div className="space-y-0.5">
                      <p>
                        Bought:{" "}
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {formatDate(gadget.purchaseDate)}
                        </span>
                      </p>
                      <p>
                        Expires:{" "}
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {gadget.warrantyType === "lifetime"
                            ? "Lifetime"
                            : gadget.warrantyType === "none"
                              ? "None"
                              : formatDate(gadget.warrantyExpiryDate)}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {formatCurrency(gadget.purchasePrice, gadget.currency)}
                      </span>
                      {(photoCount > 0 || docCount > 0) && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[11px] font-medium">
                          <Paperclip className="h-3 w-3" />
                          {photoCount + docCount}
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          /* Table View (Desktop) */
          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Gadget</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Purchase Date</th>
                  <th className="px-4 py-3">Expiry Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Files</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredGadgets.map((gadget) => {
                  const summary = getWarrantySummary(gadget);
                  return (
                    <tr
                      key={gadget.id}
                      onClick={() => setSelectedGadget(gadget)}
                      className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition"
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {gadget.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {[gadget.brand, gadget.model].filter(Boolean).join(" · ")}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        {gadget.category}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {formatDate(gadget.purchaseDate)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {gadget.warrantyType === "lifetime"
                          ? "Lifetime"
                          : gadget.warrantyType === "none"
                            ? "None"
                            : formatDate(gadget.warrantyExpiryDate)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          status={summary.status}
                          label={summary.label}
                        />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-medium">
                        {formatCurrency(gadget.purchasePrice, gadget.currency)}
                      </td>
                      <td className="px-4 py-3">
                        {gadget.attachments.length > 0 ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                            <FileText className="h-3.5 w-3.5" />
                            {gadget.attachments.length}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {/* Mobile Floating Action Button */}
      <button
        type="button"
        onClick={openAddModal}
        aria-label="Add Gadget"
        className="sm:hidden fixed bottom-5 right-5 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 hover:bg-indigo-500 active:scale-95 transition"
      >
        <Plus className="h-6 w-6" />
      </button>

      {/* Add / Edit Modal */}
      <GadgetFormModal
        open={formOpen}
        gadget={editingGadget}
        offlineMobileMode={true}
        onClose={() => setFormOpen(false)}
        onSaved={handleSaved}
      />

      {/* Detail Modal */}
      <GadgetDetailModal
        gadget={selectedGadget}
        onClose={() => setSelectedGadget(null)}
        onEdit={openEditModal}
        onDelete={handleDelete}
      />
    </div>
  );
}

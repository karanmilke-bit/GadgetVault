"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  Calendar,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Pencil,
  Shield,
  Store,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import type { Gadget, GadgetAttachment } from "@/lib/types";
import {
  formatCurrency,
  formatDate,
  formatFileSize,
  getWarrantySummary,
} from "@/lib/warranty";
import { useAttachmentUrl } from "@/lib/use-attachment-url";
import { StatusBadge } from "./StatusBadge";

function ResolvedPhoto({
  url,
  alt,
  className,
}: {
  url: string;
  alt: string;
  className: string;
}) {
  const src = useAttachmentUrl(url);
  if (!src) return <div className={`${className} bg-slate-200 dark:bg-slate-800`} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className={className} />;
}

function ResolvedDocRow({ doc }: { doc: GadgetAttachment }) {
  const href = useAttachmentUrl(doc.url);
  return (
    <li className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5">
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 shrink-0">
          <FileText className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{doc.name}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {formatFileSize(doc.size)}
          </p>
        </div>
      </div>
      {href && (
        <div className="flex items-center gap-1.5 shrink-0">
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open
          </a>
          <a
            href={href}
            download={doc.name}
            aria-label={`Download ${doc.name}`}
            className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <Download className="h-3.5 w-3.5" />
          </a>
        </div>
      )}
    </li>
  );
}

interface GadgetDetailModalProps {
  gadget: Gadget | null;
  onClose: () => void;
  onEdit: (gadget: Gadget) => void;
  onDelete: (gadget: Gadget) => Promise<void>;
}

export function GadgetDetailModal({
  gadget,
  onClose,
  onEdit,
  onDelete,
}: GadgetDetailModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const [copiedSerial, setCopiedSerial] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (gadget) {
      setCopiedSerial(false);
      setConfirmingDelete(false);
      setDeleting(false);
      setLightboxUrl(null);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [gadget]);

  if (!gadget) {
    return (
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onClose={onClose}
        className="hidden"
      />
    );
  }

  const summary = getWarrantySummary(gadget);
  const photos = gadget.attachments.filter((a) => a.type === "photo");
  const documents = gadget.attachments.filter((a) => a.type === "document");

  const handleCopySerial = async () => {
    if (!gadget.serialNumber) return;
    try {
      await navigator.clipboard.writeText(gadget.serialNumber);
      setCopiedSerial(true);
      setTimeout(() => setCopiedSerial(false), 1800);
    } catch {
      // Clipboard may be restricted on insecure origins
    }
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await onDelete(gadget);
    } finally {
      setDeleting(false);
    }
  };

  const progressColor =
    summary.status === "expired"
      ? "bg-rose-500"
      : summary.status === "expiring_soon"
        ? "bg-amber-500"
        : "bg-emerald-500";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-auto w-[calc(100%-1.5rem)] max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-0 text-slate-900 dark:text-slate-100 shadow-2xl max-h-[90dvh] overflow-hidden"
    >
      <div className="flex flex-col max-h-[90dvh]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                <Tag className="h-3 w-3" />
                {gadget.category}
              </span>
              <StatusBadge status={summary.status} label={summary.label} />
            </div>
            <h1 id={titleId} className="text-xl font-bold tracking-tight truncate">
              {gadget.name}
            </h1>
            {(gadget.brand || gadget.model) && (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {[gadget.brand, gadget.model].filter(Boolean).join(" · ")}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto px-5 py-5 space-y-6">
          {/* Lightbox preview if a photo is clicked */}
          {lightboxUrl && (
            <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950">
              <button
                type="button"
                onClick={() => setLightboxUrl(null)}
                aria-label="Close photo preview"
                className="absolute top-2 right-2 z-10 rounded-full bg-black/70 p-1.5 text-white hover:bg-black transition"
              >
                <X className="h-4 w-4" />
              </button>
              <ResolvedPhoto
                url={lightboxUrl}
                alt={gadget.name}
                className="max-h-80 w-full object-contain mx-auto"
              />
            </div>
          )}

          {/* Photo Gallery */}
          {photos.length > 0 && (
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                Photos ({photos.length})
              </h2>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {photos.map((photo) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() =>
                      setLightboxUrl(lightboxUrl === photo.url ? null : photo.url)
                    }
                    className="group relative aspect-square overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <ResolvedPhoto
                      url={photo.url}
                      alt={photo.name}
                      className="h-full w-full object-cover group-hover:scale-105 transition duration-200"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Warranty Progress */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold flex items-center gap-2">
                <Shield className="h-4 w-4 text-indigo-500" />
                Warranty Coverage
              </span>
              <span className="text-xs font-medium capitalize text-slate-500 dark:text-slate-400">
                {gadget.warrantyType === "extended"
                  ? "Extended Warranty"
                  : gadget.warrantyType === "lifetime"
                    ? "Lifetime"
                    : gadget.warrantyType === "none"
                      ? "No Warranty"
                      : "Standard Warranty"}
              </span>
            </div>

            {gadget.warrantyType !== "none" && gadget.warrantyType !== "lifetime" && (
              <div className="space-y-1.5">
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all ${progressColor}`}
                    style={{ width: `${summary.progressPercent}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Purchased {formatDate(gadget.purchaseDate)}</span>
                  <span>
                    {summary.status === "expired" ? "Expired" : "Expires"}{" "}
                    {formatDate(gadget.warrantyExpiryDate)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Key Specs Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                Purchase Date
              </p>
              <p className="text-sm font-semibold">{formatDate(gadget.purchaseDate)}</p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                Warranty Expiry
              </p>
              <p className="text-sm font-semibold">
                {gadget.warrantyType === "lifetime"
                  ? "Lifetime"
                  : gadget.warrantyType === "none"
                    ? "None"
                    : formatDate(gadget.warrantyExpiryDate)}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                Purchase Price
              </p>
              <p className="text-sm font-semibold">
                {formatCurrency(gadget.purchasePrice, gadget.currency)}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1.5">
                <Store className="h-3.5 w-3.5" />
                Retailer / Store
              </p>
              <p className="text-sm font-semibold">{gadget.retailer || "—"}</p>
            </div>

            <div className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                  Serial Number / IMEI
                </p>
                <p className="text-sm font-mono font-semibold truncate">
                  {gadget.serialNumber || "—"}
                </p>
              </div>
              {gadget.serialNumber && (
                <button
                  type="button"
                  onClick={handleCopySerial}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
                >
                  {copiedSerial ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Attached Files / Documents */}
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              Documents & Receipts ({documents.length})
            </h2>
            {documents.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 italic">
                No documents attached yet. Edit this gadget to upload invoices or warranty PDFs.
              </p>
            ) : (
              <ul className="space-y-2">
                {documents.map((doc) => (
                  <ResolvedDocRow key={doc.id} doc={doc} />
                ))}
              </ul>
            )}
          </div>

          {/* Notes */}
          {gadget.notes && (
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Notes
              </h2>
              <p className="whitespace-pre-wrap rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-3.5 text-sm text-slate-700 dark:text-slate-300">
                {gadget.notes}
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 px-5 py-4 bg-slate-50/60 dark:bg-slate-900/40">
          {!confirmingDelete ? (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10 transition"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
                Delete permanently?
              </span>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50 transition"
              >
                {deleting ? "Deleting..." : "Confirm"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                autoFocus
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                Keep
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => onEdit(gadget)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 transition"
            >
              <Pencil className="h-4 w-4" />
              Edit Gadget
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}

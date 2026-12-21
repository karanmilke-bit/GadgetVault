"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  Camera,
  FileText,
  Loader2,
  Paperclip,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  GADGET_CATEGORIES,
  type Gadget,
  type GadgetAttachment,
  type GadgetCategory,
  type GadgetInput,
  type WarrantyType,
} from "@/lib/types";
import { formatFileSize } from "@/lib/warranty";
import { saveOfflineFile, saveOfflineGadget } from "@/lib/offline-db";
import { useAttachmentUrl } from "@/lib/use-attachment-url";

function AttachmentThumb({ url, alt }: { url: string; alt: string }) {
  const src = useAttachmentUrl(url);
  if (!src) {
    return (
      <div className="h-10 w-10 rounded-lg bg-slate-200 dark:bg-slate-800 shrink-0" />
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className="h-10 w-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
    />
  );
}

interface GadgetFormModalProps {
  open: boolean;
  gadget: Gadget | null;
  offlineMobileMode?: boolean;
  onClose: () => void;
  onSaved: (gadget: Gadget, isEdit: boolean) => void;
}

function addYearsToDate(dateStr: string, years: number): string {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y + years, (m || 1) - 1, d || 1);
  return dt.toISOString().slice(0, 10);
}

export function GadgetFormModal({
  open,
  gadget,
  offlineMobileMode = true,
  onClose,
  onSaved,
}: GadgetFormModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const isEdit = Boolean(gadget);

  const todayStr = new Date().toISOString().slice(0, 10);

  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [category, setCategory] = useState<GadgetCategory>("Laptop");
  const [serialNumber, setSerialNumber] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(todayStr);
  const [warrantyType, setWarrantyType] = useState<WarrantyType>("standard");
  const [warrantyExpiryDate, setWarrantyExpiryDate] = useState(
    addYearsToDate(todayStr, 1)
  );
  const [purchasePrice, setPurchasePrice] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [retailer, setRetailer] = useState("");
  const [notes, setNotes] = useState("");
  const [attachments, setAttachments] = useState<GadgetAttachment[]>([]);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (gadget) {
        setName(gadget.name);
        setBrand(gadget.brand);
        setModel(gadget.model);
        setCategory(gadget.category);
        setSerialNumber(gadget.serialNumber);
        setPurchaseDate(gadget.purchaseDate);
        setWarrantyType(gadget.warrantyType);
        setWarrantyExpiryDate(gadget.warrantyExpiryDate ?? "");
        setPurchasePrice(
          gadget.purchasePrice !== null ? String(gadget.purchasePrice) : ""
        );
        setCurrency(gadget.currency || "INR");
        setRetailer(gadget.retailer);
        setNotes(gadget.notes);
        setAttachments(gadget.attachments ?? []);
      } else {
        const now = new Date().toISOString().slice(0, 10);
        setName("");
        setBrand("");
        setModel("");
        setCategory("Laptop");
        setSerialNumber("");
        setPurchaseDate(now);
        setWarrantyType("standard");
        setWarrantyExpiryDate(addYearsToDate(now, 1));
        setPurchasePrice("");
        setCurrency("INR");
        setRetailer("");
        setNotes("");
        setAttachments([]);
      }
      setError(null);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, gadget]);

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    setUploading(true);

    try {
      if (offlineMobileMode) {
        const uploaded = await Promise.all(
          Array.from(files).map((f) => saveOfflineFile(f))
        );
        setAttachments((prev) => [...prev, ...uploaded]);
        return;
      }

      const formData = new FormData();
      Array.from(files).forEach((f) => formData.append("files", f));

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "File upload failed");
      }

      setAttachments((prev) => [...prev, ...(data.attachments ?? [])]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Please enter a gadget name.");
      return;
    }
    if (!purchaseDate) {
      setError("Please select a purchase date.");
      return;
    }
    if (
      (warrantyType === "standard" || warrantyType === "extended") &&
      !warrantyExpiryDate
    ) {
      setError("Please set a warranty expiry date or choose Lifetime / None.");
      return;
    }

    setSaving(true);
    try {
      const payload: GadgetInput = {
        name: name.trim(),
        brand: brand.trim(),
        model: model.trim(),
        category,
        serialNumber: serialNumber.trim(),
        purchaseDate,
        warrantyType,
        warrantyExpiryDate:
          warrantyType === "lifetime" || warrantyType === "none"
            ? null
            : warrantyExpiryDate,
        purchasePrice: purchasePrice.trim() ? Number(purchasePrice) : null,
        currency,
        retailer: retailer.trim(),
        notes: notes.trim(),
        attachments,
      };

      if (offlineMobileMode) {
        const now = new Date().toISOString();
        const saved: Gadget = {
          ...payload,
          id: isEdit ? gadget!.id : crypto.randomUUID(),
          createdAt: isEdit ? gadget!.createdAt : now,
          updatedAt: now,
        };
        await saveOfflineGadget(saved);
        onSaved(saved, isEdit);
        onClose();
        return;
      }

      const url = isEdit ? `/api/gadgets/${gadget!.id}` : "/api/gadgets";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save gadget");
      }

      onSaved(data.gadget, isEdit);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save gadget");
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition";
  const labelClass =
    "block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-auto w-[calc(100%-1.5rem)] max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-0 text-slate-900 dark:text-slate-100 shadow-2xl max-h-[90dvh] overflow-hidden"
    >
      <div className="flex flex-col max-h-[90dvh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <h1 id={titleId} className="text-lg font-bold tracking-tight">
            {isEdit ? "Edit Gadget" : "Add New Gadget"}
          </h1>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-5 space-y-5">
          {error && (
            <div
              role="alert"
              aria-live="polite"
              className="rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"
            >
              {error}
            </div>
          )}

          {/* Core Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="gadget-name" className={labelClass}>
                Gadget Name <span aria-hidden="true" className="text-rose-500">*</span>
              </label>
              <input
                id="gadget-name"
                name="name"
                type="text"
                required
                autoFocus
                placeholder="e.g. MacBook Pro 14 M4, iPhone 16 Pro"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="gadget-brand" className={labelClass}>
                Brand
              </label>
              <input
                id="gadget-brand"
                name="brand"
                type="text"
                placeholder="e.g. Apple, Sony, Samsung"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="gadget-model" className={labelClass}>
                Model Number
              </label>
              <input
                id="gadget-model"
                name="model"
                type="text"
                placeholder="e.g. A3112, WH-1000XM5"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="gadget-category" className={labelClass}>
                Category
              </label>
              <select
                id="gadget-category"
                name="category"
                value={category}
                onChange={(e) => setCategory(e.target.value as GadgetCategory)}
                className={inputClass}
              >
                {GADGET_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="gadget-serial" className={labelClass}>
                Serial Number / IMEI
              </label>
              <input
                id="gadget-serial"
                name="serialNumber"
                type="text"
                placeholder="e.g. C02X94K8Q6L7"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>

          {/* Dates & Warranty */}
          <fieldset className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-4 bg-slate-50/60 dark:bg-slate-900/40">
            <legend className="px-2 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Purchase & Warranty
            </legend>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="gadget-purchase-date" className={labelClass}>
                  Purchase Date <span aria-hidden="true" className="text-rose-500">*</span>
                </label>
                <input
                  id="gadget-purchase-date"
                  name="purchaseDate"
                  type="date"
                  required
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="gadget-warranty-type" className={labelClass}>
                  Warranty Type
                </label>
                <select
                  id="gadget-warranty-type"
                  name="warrantyType"
                  value={warrantyType}
                  onChange={(e) => setWarrantyType(e.target.value as WarrantyType)}
                  className={inputClass}
                >
                  <option value="standard">Standard Warranty</option>
                  <option value="extended">Extended / AppleCare+</option>
                  <option value="lifetime">Lifetime Warranty</option>
                  <option value="none">No Warranty</option>
                </select>
              </div>

              {(warrantyType === "standard" || warrantyType === "extended") && (
                <div className="sm:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <label htmlFor="gadget-expiry-date" className={`${labelClass} mb-0`}>
                      Warranty Expiry Date{" "}
                      <span aria-hidden="true" className="text-rose-500">*</span>
                    </label>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3].map((yrs) => (
                        <button
                          key={yrs}
                          type="button"
                          onClick={() =>
                            setWarrantyExpiryDate(addYearsToDate(purchaseDate, yrs))
                          }
                          className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                        >
                          +{yrs} Yr
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    id="gadget-expiry-date"
                    name="warrantyExpiryDate"
                    type="date"
                    required
                    value={warrantyExpiryDate}
                    onChange={(e) => setWarrantyExpiryDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
              )}

              <div>
                <label htmlFor="gadget-price" className={labelClass}>
                  Purchase Price
                </label>
                <div className="flex gap-2">
                  <select
                    aria-label="Currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-24 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="INR">INR ₹</option>
                    <option value="USD">USD $</option>
                    <option value="EUR">EUR €</option>
                    <option value="GBP">GBP £</option>
                  </select>
                  <input
                    id="gadget-price"
                    name="purchasePrice"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    placeholder="0"
                    value={purchasePrice}
                    onChange={(e) => setPurchasePrice(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="gadget-retailer" className={labelClass}>
                  Store / Retailer
                </label>
                <input
                  id="gadget-retailer"
                  name="retailer"
                  type="text"
                  placeholder="e.g. Amazon, Apple Store, Croma"
                  value={retailer}
                  onChange={(e) => setRetailer(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
          </fieldset>

          {/* Photos & Documents Upload */}
          <div className="space-y-3">
            <span className={labelClass}>Photos & Documents (Receipts, Invoices, Warranty Cards)</span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex cursor-pointer items-center justify-center gap-2.5 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 px-4 py-4 text-sm font-medium text-slate-700 dark:text-slate-300 hover:border-indigo-400 hover:bg-indigo-50/40 dark:hover:bg-indigo-500/10 transition">
                <Camera className="h-5 w-5 text-indigo-500 shrink-0" />
                <span>Add Photos</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={(e) => handleFilesSelected(e.target.files)}
                  disabled={uploading}
                />
              </label>

              <label className="flex cursor-pointer items-center justify-center gap-2.5 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 px-4 py-4 text-sm font-medium text-slate-700 dark:text-slate-300 hover:border-indigo-400 hover:bg-indigo-50/40 dark:hover:bg-indigo-500/10 transition">
                <Upload className="h-5 w-5 text-emerald-500 shrink-0" />
                <span>Add Files / PDF</span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.txt,.csv,image/*"
                  multiple
                  className="sr-only"
                  onChange={(e) => handleFilesSelected(e.target.files)}
                  disabled={uploading}
                />
              </label>
            </div>

            {uploading && (
              <div className="flex items-center gap-2 text-xs text-indigo-600 dark:text-indigo-400">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Uploading files...</span>
              </div>
            )}

            {attachments.length > 0 && (
              <ul className="space-y-2 pt-1">
                {attachments.map((att) => (
                  <li
                    key={att.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 py-2"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {att.type === "photo" ? (
                        <AttachmentThumb url={att.url} alt={att.name} />
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 shrink-0">
                          <FileText className="h-5 w-5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{att.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                          <Paperclip className="h-3 w-3" />
                          {att.type === "photo" ? "Photo" : "Document"} ·{" "}
                          {formatFileSize(att.size)}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveAttachment(att.id)}
                      aria-label={`Remove ${att.name}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400 transition"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Notes */}
          <div>
            <label htmlFor="gadget-notes" className={labelClass}>
              Notes & Extra Details
            </label>
            <textarea
              id="gadget-notes"
              name="notes"
              rows={3}
              placeholder="Warranty claim phone number, specs, accessories included, repair history..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={inputClass}
            />
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:opacity-50 transition"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEdit ? "Save Changes" : "Add Gadget"}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}

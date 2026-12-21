import type { Gadget, GadgetAttachment } from "./types";

const DB_NAME = "gadgetvault_db";
const DB_VERSION = 1;
const GADGETS_STORE = "gadgets";
const FILES_STORE = "files";

interface StoredFileRecord {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  blob: Blob;
  uploadedAt: string;
}

const blobUrlCache = new Map<string, string>();

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(GADGETS_STORE)) {
        db.createObjectStore(GADGETS_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(FILES_STORE)) {
        db.createObjectStore(FILES_STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function getAllOfflineGadgets(
  seedIfEmpty: Gadget[] = []
): Promise<Gadget[]> {
  const db = await openDB();
  const existing = await new Promise<Gadget[]>((resolve, reject) => {
    const tx = db.transaction(GADGETS_STORE, "readonly");
    const store = tx.objectStore(GADGETS_STORE);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as Gadget[]) ?? []);
    req.onerror = () => reject(req.error);
  });

  if (
    existing.length === 0 &&
    seedIfEmpty.length > 0 &&
    localStorage.getItem("gv_offline_seeded") !== "1"
  ) {
    const tx = db.transaction(GADGETS_STORE, "readwrite");
    const store = tx.objectStore(GADGETS_STORE);
    for (const item of seedIfEmpty) {
      store.put(item);
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    localStorage.setItem("gv_offline_seeded", "1");
    return seedIfEmpty;
  }

  return existing.sort((a, b) =>
    (b.createdAt || "").localeCompare(a.createdAt || "")
  );
}

export async function saveOfflineGadget(gadget: Gadget): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(GADGETS_STORE, "readwrite");
  tx.objectStore(GADGETS_STORE).put(gadget);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteOfflineGadget(gadget: Gadget): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([GADGETS_STORE, FILES_STORE], "readwrite");
  tx.objectStore(GADGETS_STORE).delete(gadget.id);
  const fileStore = tx.objectStore(FILES_STORE);
  for (const att of gadget.attachments) {
    if (att.url.startsWith("idb://")) {
      const fileId = att.url.slice("idb://".length);
      fileStore.delete(fileId);
      const cached = blobUrlCache.get(att.url);
      if (cached) {
        URL.revokeObjectURL(cached);
        blobUrlCache.delete(att.url);
      }
    }
  }
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveOfflineFile(file: File): Promise<GadgetAttachment> {
  const id = crypto.randomUUID();
  const uploadedAt = new Date().toISOString();
  const isPhoto = file.type.startsWith("image/");

  const db = await openDB();
  const record: StoredFileRecord = {
    id,
    name: file.name,
    mimeType: file.type || "application/octet-stream",
    size: file.size,
    blob: file,
    uploadedAt,
  };

  const tx = db.transaction(FILES_STORE, "readwrite");
  tx.objectStore(FILES_STORE).put(record);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  const url = `idb://${id}`;
  blobUrlCache.set(url, URL.createObjectURL(file));

  return {
    id,
    name: file.name,
    url,
    type: isPhoto ? "photo" : "document",
    mimeType: record.mimeType,
    size: file.size,
    uploadedAt,
  };
}

export async function resolveAttachmentUrl(url: string): Promise<string> {
  if (!url.startsWith("idb://")) return url;
  const cached = blobUrlCache.get(url);
  if (cached) return cached;

  const id = url.slice("idb://".length);
  const db = await openDB();
  const record = await new Promise<StoredFileRecord | undefined>(
    (resolve, reject) => {
      const tx = db.transaction(FILES_STORE, "readonly");
      const req = tx.objectStore(FILES_STORE).get(id);
      req.onsuccess = () => resolve(req.result as StoredFileRecord | undefined);
      req.onerror = () => reject(req.error);
    }
  );

  if (!record?.blob) return "";
  const objectUrl = URL.createObjectURL(record.blob);
  blobUrlCache.set(url, objectUrl);
  return objectUrl;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function base64ToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

export async function exportOfflineBackup(): Promise<string> {
  const db = await openDB();
  const gadgets = await getAllOfflineGadgets();
  const files = await new Promise<StoredFileRecord[]>((resolve, reject) => {
    const tx = db.transaction(FILES_STORE, "readonly");
    const req = tx.objectStore(FILES_STORE).getAll();
    req.onsuccess = () => resolve((req.result as StoredFileRecord[]) ?? []);
    req.onerror = () => reject(req.error);
  });

  const serializedFiles = await Promise.all(
    files.map(async (f) => ({
      id: f.id,
      name: f.name,
      mimeType: f.mimeType,
      size: f.size,
      uploadedAt: f.uploadedAt,
      dataUrl: await blobToBase64(f.blob),
    }))
  );

  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      gadgets,
      files: serializedFiles,
    },
    null,
    2
  );
}

export async function importOfflineBackup(jsonText: string): Promise<number> {
  const parsed = JSON.parse(jsonText) as {
    gadgets?: Gadget[];
    files?: Array<{
      id: string;
      name: string;
      mimeType: string;
      size: number;
      uploadedAt: string;
      dataUrl: string;
    }>;
  };

  if (!Array.isArray(parsed.gadgets)) {
    throw new Error("Invalid backup file: missing gadgets array.");
  }

  const fileRecords: StoredFileRecord[] = [];
  if (Array.isArray(parsed.files)) {
    for (const f of parsed.files) {
      if (f.id && f.dataUrl) {
        const blob = await base64ToBlob(f.dataUrl);
        fileRecords.push({
          id: f.id,
          name: f.name,
          mimeType: f.mimeType,
          size: f.size,
          blob,
          uploadedAt: f.uploadedAt,
        });
      }
    }
  }

  const db = await openDB();
  const tx = db.transaction([GADGETS_STORE, FILES_STORE], "readwrite");
  const gadgetStore = tx.objectStore(GADGETS_STORE);
  const fileStore = tx.objectStore(FILES_STORE);

  for (const g of parsed.gadgets) {
    gadgetStore.put(g);
  }
  for (const fr of fileRecords) {
    fileStore.put(fr);
  }

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  localStorage.setItem("gv_offline_seeded", "1");
  return parsed.gadgets.length;
}

export type GadgetCategory =
  | "Laptop"
  | "Phone"
  | "Tablet"
  | "Audio"
  | "Camera"
  | "Wearable"
  | "Monitor & TV"
  | "Appliance"
  | "Gaming"
  | "Accessories"
  | "Other";

export const GADGET_CATEGORIES: GadgetCategory[] = [
  "Laptop",
  "Phone",
  "Tablet",
  "Audio",
  "Camera",
  "Wearable",
  "Monitor & TV",
  "Appliance",
  "Gaming",
  "Accessories",
  "Other",
];

export type WarrantyType = "standard" | "extended" | "lifetime" | "none";

export type WarrantyStatus =
  | "active"
  | "expiring_soon"
  | "expired"
  | "lifetime"
  | "none";

export interface GadgetAttachment {
  id: string;
  name: string;
  url: string;
  type: "photo" | "document";
  mimeType: string;
  size: number;
  uploadedAt: string;
}

export interface Gadget {
  id: string;
  name: string;
  brand: string;
  model: string;
  category: GadgetCategory;
  serialNumber: string;
  purchaseDate: string; // YYYY-MM-DD
  warrantyExpiryDate: string | null; // YYYY-MM-DD or null
  warrantyType: WarrantyType;
  purchasePrice: number | null;
  currency: string;
  retailer: string;
  notes: string;
  attachments: GadgetAttachment[];
  createdAt: string;
  updatedAt: string;
}

export type GadgetInput = Omit<Gadget, "id" | "createdAt" | "updatedAt">;

import type { Gadget } from "./types";

function isoOffsetDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function getSeedGadgets(): Gadget[] {
  const now = new Date().toISOString();
  return [
    {
      id: "seed-macbook-pro",
      name: 'MacBook Pro 14" M4',
      brand: "Apple",
      model: "A3112",
      category: "Laptop",
      serialNumber: "C02X94K8Q6L7",
      purchaseDate: isoOffsetDays(-350),
      warrantyExpiryDate: isoOffsetDays(15),
      warrantyType: "standard",
      purchasePrice: 169900,
      currency: "INR",
      retailer: "Apple Store Online",
      notes: "16GB RAM / 512GB SSD. AppleCare+ eligible until expiry.",
      attachments: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "seed-sony-wh1000xm5",
      name: "Sony WH-1000XM5",
      brand: "Sony",
      model: "YY2954",
      category: "Audio",
      serialNumber: "SN-55019284",
      purchaseDate: isoOffsetDays(-120),
      warrantyExpiryDate: isoOffsetDays(245),
      warrantyType: "standard",
      purchasePrice: 26990,
      currency: "INR",
      retailer: "Amazon India",
      notes: "Midnight Blue. Registered on Sony MyProduct.",
      attachments: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "seed-pixel-9-pro",
      name: "Google Pixel 9 Pro",
      brand: "Google",
      model: "GEC77",
      category: "Phone",
      serialNumber: "358910114209871",
      purchaseDate: isoOffsetDays(-420),
      warrantyExpiryDate: isoOffsetDays(-55),
      warrantyType: "standard",
      purchasePrice: 109999,
      currency: "INR",
      retailer: "Flipkart",
      notes: "256GB Obsidian. Screen protector applied day 1.",
      attachments: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "seed-lg-oled-monitor",
      name: 'LG UltraGear 27" OLED',
      brand: "LG",
      model: "27GS95QE",
      category: "Monitor & TV",
      serialNumber: "402NTBK88123",
      purchaseDate: isoOffsetDays(-90),
      warrantyExpiryDate: isoOffsetDays(1005),
      warrantyType: "extended",
      purchasePrice: 74500,
      currency: "INR",
      retailer: "Croma",
      notes: "3-year extended warranty with burn-in coverage.",
      attachments: [],
      createdAt: now,
      updatedAt: now,
    },
  ];
}

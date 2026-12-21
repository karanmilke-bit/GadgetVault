import { getSeedGadgets } from "@/lib/seed-data";
import { GadgetVaultApp } from "@/components/GadgetVaultApp";

export default function HomePage() {
  return <GadgetVaultApp initialGadgets={getSeedGadgets()} storageMode="local" />;
}

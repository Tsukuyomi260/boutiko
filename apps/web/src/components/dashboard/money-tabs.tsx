import { PillNav } from "@/components/ui/pill-nav";

/** Téléphone : un seul onglet « Argent » en bas, donc les deux pages se rejoignent ici. */
export function MoneyTabs({ active }: { active: "solde" | "retraits" }) {
  return (
    <PillNav
      ariaLabel="Argent"
      className="lg:hidden"
      items={[
        { href: "/dashboard/portefeuille", label: "Solde", active: active === "solde" },
        { href: "/dashboard/retraits", label: "Retraits", active: active === "retraits" },
      ]}
    />
  );
}

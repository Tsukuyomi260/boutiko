import { ArrowLeft, X } from "lucide-react";
import Link from "next/link";
import { iconButtonClasses } from "@/components/ui/button";
import { WizardSkeleton } from "@/components/wizard";

/** Création et modification d'un produit : écran d'attente, avec la sortie qui marche déjà. */
export function EditorSkeleton({ title, icon }: { title: string; icon: "close" | "back" }) {
  const Icon = icon === "close" ? X : ArrowLeft;
  return (
    <WizardSkeleton
      title={title}
      lead={
        <Link href="/dashboard/produits" aria-label="Retour aux produits" className={iconButtonClasses("size-[46px] lg:size-12")}>
          <Icon aria-hidden strokeWidth={2} />
        </Link>
      }
    />
  );
}

import { Store } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function StoreNotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas p-3.5">
      <EmptyState
        icon={Store}
        title="Boutique introuvable"
        titleAs="h1"
        action={
          <a href="https://boutiko.site" className={buttonClasses()}>
            Créer ma boutique
          </a>
        }
        className="w-full max-w-[480px]"
      >
        Aucune boutique en ligne à cette adresse. Vérifiez le lien qu&apos;on vous a envoyé.
      </EmptyState>
    </main>
  );
}

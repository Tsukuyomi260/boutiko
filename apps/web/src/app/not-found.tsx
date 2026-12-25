import { SearchX } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

/** Adresse inconnue, partout dans l'application et sur les boutiques. */
export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas p-3.5">
      <EmptyState icon={SearchX} title="Page introuvable" titleAs="h1" action={<ButtonLink href="/">Retour à l&apos;accueil</ButtonLink>} className="w-full max-w-[480px]">
        Cette page n&apos;existe pas ou a changé d&apos;adresse.
      </EmptyState>
    </main>
  );
}

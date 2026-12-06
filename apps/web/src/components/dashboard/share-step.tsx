"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Share2 } from "lucide-react";
import { markLinkShared } from "@/app/dashboard/actions";
import { Button, type ButtonState } from "@/components/ui/button";
import { shareLink } from "@/components/ui/share-buttons";

/**
 * Étape 3 de l'accueil : partage le lien de paiement (WhatsApp ou partage du téléphone),
 * coche l'étape puis laisse la place au tableau de bord.
 */
export function ShareStep({ url, name }: { url: string; name: string }) {
  const router = useRouter();
  const [state, setState] = useState<ButtonState>("idle");

  async function share() {
    const done = await shareLink(url, `${name} : payez ici en Mobile Money ou par carte 👉`);
    if (!done) return;
    setState("loading");
    await markLinkShared().catch(() => {});
    setState("success");
    // Le temps de voir la coche, puis l'accueil se met à jour sans la carte.
    setTimeout(() => router.refresh(), 700);
  }

  return (
    <Button size="sm" variant="accent" state={state} onClick={() => void share()} className="shrink-0">
      <Share2 aria-hidden strokeWidth={2.2} />
      Partager
    </Button>
  );
}

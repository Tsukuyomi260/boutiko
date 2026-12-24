import { Store } from "lucide-react";

export default function StoreNotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-tint text-brand">
        <Store aria-hidden className="size-6" strokeWidth={1.8} />
      </span>
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-bold">Boutique introuvable</h1>
        <p className="max-w-[340px] text-sm text-ink-muted">
          Cette adresse ne correspond à aucune boutique en ligne. Vérifiez le lien qu&apos;on vous a envoyé.
        </p>
      </div>
      <a href="https://boutiko.site" className="text-sm font-semibold text-brand-2 hover:text-brand">
        Créer ma boutique sur Boutiko
      </a>
    </div>
  );
}

/** Badge « vendeur certifié » : rosette à la couleur de la boutique, coche blanche. `--badge` et `--badge-check` les changent sur un fond foncé. */
export function VerifiedBadge({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} role="img" aria-label="Vendeur certifié">
      <title>Vendeur certifié</title>
      <path
        fill="var(--badge, var(--store, #0D6A6A))"
        d="M12 1.5l2.39 1.74 2.95-.03.91 2.8 2.4 1.72-.92 2.8.92 2.82-2.4 1.72-.91 2.8-2.95-.03L12 22.5l-2.39-1.74-2.95.03-.91-2.8-2.4-1.72.92-2.82-.92-2.8 2.4-1.72.91-2.8 2.95.03z"
      />
      <path d="M7.8 12.3l2.7 2.7 5.7-5.9" fill="none" stroke="var(--badge-check, #fff)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

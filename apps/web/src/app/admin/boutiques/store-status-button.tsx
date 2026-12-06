"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { setStoreStatus } from "../actions";

export function StoreStatusButton({ id, slug, status }: { id: string; slug: string; status: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const active = status === "active";

  if (active && confirm) {
    return (
      <span className="flex items-center gap-2">
        <Button
          size="sm"
          variant="danger"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await setStoreStatus(id, slug, "suspended");
            router.refresh();
            setBusy(false);
            setConfirm(false);
          }}
        >
          Confirmer
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
          Non
        </Button>
      </span>
    );
  }
  return (
    <Button
      size="sm"
      variant={active ? "ghost" : "secondary"}
      className={active ? "text-danger hover:bg-danger-bg" : ""}
      disabled={busy}
      onClick={async () => {
        if (active) return setConfirm(true);
        setBusy(true);
        await setStoreStatus(id, slug, "active");
        router.refresh();
        setBusy(false);
      }}
    >
      {active ? "Suspendre" : "Réactiver"}
    </Button>
  );
}

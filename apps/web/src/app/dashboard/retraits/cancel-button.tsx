"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LoadingDots } from "@/components/ui/button";
import { cancelPayout } from "./actions";

export function CancelPayoutButton({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          const res = await cancelPayout(id);
          if (!res.ok) setError(res.error);
          router.refresh();
          setBusy(false);
        }}
        className="text-[13px] font-semibold text-ink-muted hover:text-danger"
      >
        {busy ? <LoadingDots /> : "Annuler"}
      </button>
      {error ? <span className="text-xs text-danger">{error}</span> : null}
    </span>
  );
}

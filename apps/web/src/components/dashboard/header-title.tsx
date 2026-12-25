"use client";

import { usePathname } from "next/navigation";
import { Suspense } from "react";

type Props = { greeting: string; storeName: string; host: string };

/** Accueil : « Bonjour Awa » puis la boutique. Ailleurs : la boutique puis son adresse. */
export function HeaderTitle(props: Props) {
  return (
    <Suspense fallback={<Lines title={props.storeName} note={props.host} />}>
      <Current {...props} />
    </Suspense>
  );
}

function Current({ greeting, storeName, host }: Props) {
  return usePathname() === "/dashboard" ? <Lines title={greeting} note={storeName} /> : <Lines title={storeName} note={host} />;
}

function Lines({ title, note }: { title: string; note: string }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="truncate text-[19px] leading-[1.3] font-semibold tracking-[-0.03em]">{title}</span>
      <span className="truncate text-[13px] leading-[1.35] text-ink-muted">{note}</span>
    </span>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, ExternalLink, Settings } from "lucide-react";
import { MY_STORE_HREF } from "@/components/dashboard/nav";
import { SignOutButton } from "@/components/dashboard/account";
import { Card } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Mon compte" };

async function AccountDetails() {
  const user = await requireUser();
  return (
    <Card className="flex flex-col gap-1">
      <span className="text-[13px] text-ink-muted">Connecté avec</span>
      <strong className="text-[15px] font-semibold break-all">{user.email}</strong>
    </Card>
  );
}

export default function AccountPage() {
  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4 px-4 py-5 sm:px-6 lg:py-8">
      <h1 className="text-[22px] font-bold tracking-[-0.02em]">Mon compte</h1>
      <Suspense fallback={<Card aria-hidden className="h-[74px]" />}>
        <AccountDetails />
      </Suspense>
      <Card className="flex flex-col p-1.5">
        <Link href="/dashboard/parametres" className="pressable flex h-12 items-center gap-3 rounded-field px-2.5 text-[15px] font-medium hover:bg-subtle">
          <Settings aria-hidden className="size-5 text-ink-soft" strokeWidth={1.8} />
          Paramètres de la boutique
          <ChevronRight aria-hidden className="ml-auto size-4 text-ink-muted" />
        </Link>
        <a href={MY_STORE_HREF} target="_blank" className="pressable flex h-12 items-center gap-3 rounded-field px-2.5 text-[15px] font-medium hover:bg-subtle">
          <ExternalLink aria-hidden className="size-5 text-ink-soft" strokeWidth={1.8} />
          Voir ma boutique
          <ChevronRight aria-hidden className="ml-auto size-4 text-ink-muted" />
        </a>
      </Card>
      <Card className="p-1.5">
        <SignOutButton className="h-11 text-danger hover:bg-danger-bg hover:text-danger" />
      </Card>
    </div>
  );
}

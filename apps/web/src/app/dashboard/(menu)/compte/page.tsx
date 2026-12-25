import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, ExternalLink, SlidersVertical, type LucideIcon } from "lucide-react";
import { SignOutButton } from "@/components/dashboard/account";
import { MY_STORE_HREF } from "@/components/dashboard/nav";
import { Page, PageHeader } from "@/components/dashboard/page";
import { Card } from "@/components/ui/card";
import { SkeletonCard } from "@/components/ui/empty-state";
import { requireUser } from "@/lib/auth";
import { initials } from "@/lib/slug";
import { getMyProfile } from "@/lib/store";

export const metadata: Metadata = { title: "Mon compte" };

const row = "pressable flex items-center gap-3.5 rounded-[18px] p-2.5 text-[15.5px] font-semibold tracking-[-0.015em] hover:bg-canvas";

export default function AccountPage() {
  return (
    <Page narrow className="max-w-[680px]">
      <PageHeader title="Mon compte" />
      <Suspense fallback={<SkeletonCard className="h-[100px]" />}>
        <Identity />
      </Suspense>
      <Card className="flex flex-col p-1.5 lg:p-1.5">
        <Link href="/dashboard/parametres" className={row}>
          <RowContent icon={SlidersVertical} label="Paramètres" />
        </Link>
        {/* Redirige vers un autre domaine (la boutique) : lien simple, sans préchargement. */}
        <a href={MY_STORE_HREF} target="_blank" className={row}>
          <RowContent icon={ExternalLink} label="Voir ma boutique" />
        </a>
      </Card>
      <Card className="p-1.5 lg:p-1.5">
        <SignOutButton className="h-[60px] rounded-[18px] px-5" />
      </Card>
    </Page>
  );
}

function RowContent({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <>
      <span className="flex size-11 shrink-0 items-center justify-center rounded-[15px] bg-tint text-brand">
        <Icon aria-hidden className="size-[21px]" strokeWidth={1.8} />
      </span>
      <span className="flex-1">{label}</span>
      <ChevronRight aria-hidden className="mr-1 size-5 shrink-0 text-ink-muted" strokeWidth={2} />
    </>
  );
}

/** Nom et e-mail de connexion. */
async function Identity() {
  const [user, { fullName }] = await Promise.all([requireUser(), getMyProfile()]);
  const name = fullName ?? "Votre compte";
  return (
    <Card className="flex items-center gap-4">
      <span aria-hidden className="flex size-16 shrink-0 items-center justify-center rounded-full bg-tint-strong text-xl font-bold text-brand">
        {initials(name)}
      </span>
      <div className="flex min-w-0 flex-col">
        <strong className="text-lg leading-snug font-semibold tracking-[-0.025em] break-words">{name}</strong>
        <span className="text-[15px] break-all text-ink-muted">{user.email}</span>
      </div>
    </Card>
  );
}

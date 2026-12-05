import type { Metadata } from "next";
import { Suspense } from "react";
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
      <Card className="p-1.5">
        <SignOutButton className="h-11 text-danger hover:bg-danger-bg hover:text-danger" />
      </Card>
    </div>
  );
}

import { ChevronRight, LogOut } from "lucide-react";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { getMyProfile } from "@/lib/store";
import { initials } from "@/lib/slug";

/** Bouton de déconnexion (formulaire POST). */
export function SignOutButton({ className }: { className?: string }) {
  return (
    <form action="/auth/deconnexion" method="post">
      <button
        type="submit"
        className={cn(
          "pressable flex h-12 w-full items-center gap-3 rounded-[15px] px-3.5 text-[15px] font-semibold text-danger hover:bg-danger-bg",
          className,
        )}
      >
        <LogOut aria-hidden className="size-5" strokeWidth={1.8} />
        Se déconnecter
      </button>
    </form>
  );
}

/** Bas du menu latéral : la personne connectée, vers « Mon compte ». À placer dans un <Suspense>. */
export async function SidebarAccount() {
  const [user, { fullName }] = await Promise.all([requireUser(), getMyProfile()]);
  const name = fullName ?? user.email ?? "Mon compte";
  return (
    <Link href="/dashboard/compte" className="pressable flex items-center gap-[11px] rounded-[18px] py-2 pr-3.5 pl-2 hover:bg-tint-strong/60 short:py-1">
      <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-tint-strong text-sm font-bold text-brand">
        {initials(name)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col leading-[1.4]">
        <span className="truncate text-sm font-semibold">{name}</span>
        <span className="text-[12.5px] text-ink-muted">Mon compte</span>
      </span>
      <ChevronRight aria-hidden className="size-[17px] shrink-0 text-ink-muted" strokeWidth={2} />
    </Link>
  );
}

export function SidebarAccountSkeleton() {
  return <div aria-hidden className="h-14 rounded-[18px] short:h-12" />;
}

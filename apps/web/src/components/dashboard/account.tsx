import { LogOut } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { cn } from "@/lib/cn";

/** Bouton de déconnexion (formulaire POST). */
export function SignOutButton({ className }: { className?: string }) {
  return (
    <form action="/auth/deconnexion" method="post">
      <button
        type="submit"
        className={cn(
          "flex h-10 w-full items-center gap-2.5 rounded-[8px] px-2.5 text-sm font-medium text-ink-soft transition-colors hover:bg-subtle hover:text-ink",
          className,
        )}
      >
        <LogOut aria-hidden className="size-[18px]" strokeWidth={1.8} />
        Se déconnecter
      </button>
    </form>
  );
}

/** Bas du menu latéral : compte connecté + déconnexion. À placer dans un <Suspense>. */
export async function SidebarAccount() {
  const user = await requireUser();
  const initial = (user.email ?? "?").charAt(0).toUpperCase();

  return (
    <div className="flex flex-col gap-1 border-t border-line pt-3">
      <div className="flex items-center gap-2.5 px-2.5 py-1">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-tint text-xs font-bold text-brand">
          {initial}
        </span>
        <span className="truncate text-[13px] text-ink-soft">{user.email}</span>
      </div>
      <SignOutButton />
    </div>
  );
}

export function SidebarAccountSkeleton() {
  return <div aria-hidden className="h-[93px] border-t border-line" />;
}

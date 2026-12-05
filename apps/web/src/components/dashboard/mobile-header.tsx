import Link from "next/link";
import { Bell, CircleUser } from "lucide-react";
import { Logo } from "@/components/ui/logo";

/** En-tête compact du téléphone : logo, boutique, notifications. */
export function MobileHeader({ store }: { store: { name: string; url: string } }) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2.5 border-b border-line bg-white/95 px-4 backdrop-blur lg:hidden">
      <Logo size={28} withWordmark={false} />
      <Link href="/dashboard/personnaliser" className="flex min-w-0 flex-col leading-tight">
        <span className="truncate text-[15px] font-bold">{store.name}</span>
        <span className="truncate text-xs text-ink-muted">{store.url}</span>
      </Link>
      <div className="ml-auto flex items-center gap-2">
        <Link
          href="/dashboard/notifications"
          aria-label="Notifications"
          className="flex size-11 items-center justify-center rounded-xl bg-subtle text-ink"
        >
          <Bell aria-hidden className="size-5" strokeWidth={1.8} />
        </Link>
        <Link
          href="/dashboard/compte"
          aria-label="Mon compte"
          className="flex size-11 items-center justify-center rounded-xl bg-subtle text-ink"
        >
          <CircleUser aria-hidden className="size-5" strokeWidth={1.8} />
        </Link>
      </div>
    </header>
  );
}

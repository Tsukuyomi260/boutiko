import type { ReactNode } from "react";
import { NotificationsBell } from "./notifications-bell";

/** En-tête du téléphone : la boutique, les notifications et le menu complet. */
export function MobileHeader({ identity, menu }: { identity: ReactNode; menu: ReactNode }) {
  return (
    <header className="flex items-center gap-2 px-3.5 pt-3 pb-1 sm:px-6 lg:hidden">
      <div className="flex min-w-0 flex-1 pl-1">{identity}</div>
      <NotificationsBell className="size-[46px]" />
      {menu}
    </header>
  );
}

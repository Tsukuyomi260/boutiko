import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpFromLine, Bell, CircleAlert, ShoppingBag, Star, type LucideIcon } from "lucide-react";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { Page, PageHeader } from "@/components/dashboard/page";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, SkeletonCard } from "@/components/ui/empty-state";
import { Stars } from "@/components/ui/stars";
import { cn } from "@/lib/cn";
import { storeDates, timeZoneFor } from "@/lib/dates";
import { formatMoneyShort } from "@/lib/format";
import { listNotices, NOTICE_DAYS, type Notice } from "@/lib/notices";
import { getMyStore } from "@/lib/store";
import { NewDot, SeenMarker } from "./seen-marker";

export const metadata: Metadata = { title: "Notifications" };

export default function NotificationsPage() {
  return (
    <Page narrow>
      <PageHeader title="Notifications" description={`Ventes, échecs, retraits et avis sur ${NOTICE_DAYS} jours.`} aside={<LiveRefresh />} />
      <Suspense fallback={<FeedSkeleton />}>
        <Feed />
      </Suspense>
    </Page>
  );
}

const KIND: Record<Notice["kind"], { icon: LucideIcon; color: string }> = {
  sale: { icon: ShoppingBag, color: "bg-tint text-brand" },
  failed: { icon: CircleAlert, color: "bg-danger-bg text-danger" },
  payout: { icon: ArrowUpFromLine, color: "bg-subtle text-ink-soft" },
  review: { icon: Star, color: "bg-warning-bg text-star [&_svg]:fill-star" },
};

async function Feed() {
  const store = await getMyStore();
  if (!store) return null;
  const notices = await listNotices(store);
  const dates = storeDates(timeZoneFor(store.country));

  if (notices.length === 0) {
    return (
      <EmptyState icon={Bell} title="Rien de neuf pour l'instant" action={<ButtonLink href="/dashboard/produits">Partager un produit</ButtonLink>}>
        Dès qu&apos;un client paie ou essaie de payer, vous le verrez ici.
      </EmptyState>
    );
  }

  const days = new Map<string, Notice[]>();
  for (const n of notices) {
    const day = dates.day(n.at);
    days.set(day, [...(days.get(day) ?? []), n]);
  }

  return (
    <div className="flex flex-col gap-4 lg:gap-5">
      <SeenMarker latest={notices[0].at} />
      {[...days].map(([day, list]) => (
        <section key={day} aria-label={day} className="flex flex-col gap-2">
          <h2 className="px-1.5 text-[13.5px] font-semibold text-ink-soft">{day}</h2>
          <ul className="overflow-hidden rounded-card border border-line-strong bg-white lg:rounded-[26px]">
            {list.map((n) => {
              const { icon: Icon, color } = KIND[n.kind];
              return (
                <li key={n.id} className="group">
                  <Link href={n.href} className="flex min-h-[70px] items-center gap-3 px-4 hover:bg-line/60 active:bg-line lg:px-5">
                    <span className={cn("relative flex size-10 shrink-0 items-center justify-center rounded-[13px]", color)}>
                      <Icon aria-hidden className="size-[18px]" strokeWidth={2} />
                      <NewDot at={n.at} />
                    </span>
                    <span className="flex min-h-[70px] min-w-0 flex-1 items-center gap-3 border-line py-2.5 group-not-first:border-t">
                      <span className="flex min-w-0 flex-1 flex-col leading-[1.4]">
                        <span className="truncate text-[14.5px] font-semibold">{n.title}</span>
                        <span className="truncate text-[13px] text-ink-muted">{n.detail}</span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end leading-[1.4]">
                        {n.kind === "review" ? (
                          <Stars value={n.rating} size={15} className="my-[3px]" />
                        ) : (
                          <strong className={cn("text-[14.5px] font-semibold tabular-nums", n.kind !== "sale" && "text-ink-muted")}>{formatMoneyShort(n.amount, n.currency)}</strong>
                        )}
                        <span className="text-[13px] text-ink-muted">{dates.hour(n.at)}</span>
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <p className="text-center text-[13px] text-ink-muted">
        Tout l&apos;historique est dans{" "}
        <Link href="/dashboard/commandes" className="font-semibold text-brand hover:underline">
          Commandes
        </Link>
        ,{" "}
        <Link href="/dashboard/retraits" className="font-semibold text-brand hover:underline">
          Retraits
        </Link>{" "}
        et{" "}
        <Link href="/dashboard/avis" className="font-semibold text-brand hover:underline">
          Avis
        </Link>
        .
      </p>
    </div>
  );
}

function FeedSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-2">
      <div className="mx-1.5 h-[19px] w-24 rounded-full bg-white" />
      <SkeletonCard className="h-[430px]" />
    </div>
  );
}

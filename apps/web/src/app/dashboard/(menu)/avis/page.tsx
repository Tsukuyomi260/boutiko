import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { EyeOff, Star } from "lucide-react";
import { Page, PageHeader } from "@/components/dashboard/page";
import { RatingSummary, ReviewText } from "@/components/storefront/reviews";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState, SkeletonCard } from "@/components/ui/empty-state";
import { Pager } from "@/components/ui/pager";
import { Stars } from "@/components/ui/stars";
import { storeDates, timeZoneFor } from "@/lib/dates";
import { plural } from "@/lib/format";
import { getSellerReviews, REVIEWS_PER_PAGE, type SellerReview } from "@/lib/seller-reviews";
import { getMyStore } from "@/lib/store";
import { AskReviews, HideButton, ReplyButton } from "./review-actions";

export const metadata: Metadata = { title: "Avis" };

const PATH = "/dashboard/avis";

export default function ReviewsPage(props: PageProps<"/dashboard/avis">) {
  return (
    <Page narrow>
      <PageHeader title="Avis" description="Ce que vos clients pensent de leurs achats." />
      <Suspense fallback={<ReviewsSkeleton />}>
        <SellerReviews {...props} />
      </Suspense>
    </Page>
  );
}

async function SellerReviews({ searchParams }: PageProps<"/dashboard/avis">) {
  const [store, sp] = await Promise.all([getMyStore(), searchParams]);
  if (!store) return null;
  const page = Math.max(1, Math.min(1000, Number(sp.page) || 1));
  const { summary, rows, toAsk } = await getSellerReviews(store, page);
  const dates = storeDates(timeZoneFor(store.country));

  if (summary.count === 0) {
    return (
      <EmptyState icon={Star} title="Pas encore d'avis" action={<AskReviews count={toAsk} storeName={store.name} />}>
        {toAsk > 0
          ? `Vos clients peuvent noter leur achat 24 h après l'avoir payé. ${toAsk > 1 ? `${plural(toAsk, "client")} n'ont` : "Un client n'a"} pas encore reçu l'invitation.`
          : "Vos clients recevront une invitation par e-mail, 24 h après leur achat. Leurs avis s'afficheront sur votre boutique."}
      </EmptyState>
    );
  }

  const pages = Math.ceil(summary.count / REVIEWS_PER_PAGE);
  // Une page qui n'existe pas (adresse tapée à la main) : la dernière.
  if (rows.length === 0) redirect(`${PATH}?page=${pages}`);

  return (
    <>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-4">
        <Card className="@container flex flex-col justify-center">
          <RatingSummary reviews={summary} />
        </Card>
        <Card className="flex flex-col gap-3.5">
          <CardHeader
            title={toAsk > 0 ? "Obtenir plus d'avis" : "Prochains avis"}
            description={
              toAsk > 1
                ? `${plural(toAsk, "client")} n'ont pas encore reçu l'invitation à noter leur achat.`
                : toAsk === 1
                  ? "1 client n'a pas encore reçu l'invitation à noter son achat."
                  : "Vos clients reçoivent une invitation par e-mail, 24 h après leur achat."
            }
          />
          <AskReviews count={toAsk} storeName={store.name} className="mt-auto" />
        </Card>
      </div>

      <ul className="rounded-card border border-line-strong bg-white lg:rounded-[26px]">
        {rows.map((r) => (
          <ReviewItem key={r.id} review={r} day={dates.shortDay(r.at)} />
        ))}
      </ul>
      <Pager page={page} pages={pages} href={(p) => (p > 1 ? `${PATH}?page=${p}` : PATH)} className="px-1.5 pt-1" />
    </>
  );
}

function ReviewItem({ review: r, day }: { review: SellerReview; day: string }) {
  return (
    <li className="flex flex-col gap-2.5 border-t border-line px-[18px] py-[18px] first:border-0 lg:px-6 lg:py-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Stars value={r.rating} size={18} />
        <strong className="text-[14.5px] font-semibold">{r.author}</strong>
        <span className="ml-auto text-[13px] text-ink-muted">{day}</span>
      </div>
      {r.hidden ? (
        <Badge icon={EyeOff} className="self-start">
          Texte masqué
        </Badge>
      ) : null}
      {r.comment ? <ReviewText className={r.hidden ? "text-ink-muted" : undefined}>{r.comment}</ReviewText> : null}
      <p className="flex flex-wrap gap-x-3 text-[13.5px] text-ink-muted">
        {r.product}
        <Link href={`/dashboard/commandes/${r.orderNumber}`} className="font-semibold whitespace-nowrap text-brand hover:underline">
          commande n° {r.orderNumber}
        </Link>
      </p>
      {r.comment && r.reply ? (
        <div className="flex flex-col gap-0.5 rounded-[18px] bg-tint px-4 py-3">
          <strong className="text-[13px] font-semibold">Votre réponse</strong>
          <ReviewText className="text-[14.5px]">{r.reply}</ReviewText>
        </div>
      ) : null}
      {r.comment ? (
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {r.hidden ? null : <ReplyButton id={r.id} author={r.author} comment={r.comment} reply={r.reply} />}
          <HideButton id={r.id} hidden={r.hidden} />
        </div>
      ) : null}
    </li>
  );
}

function ReviewsSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3 lg:gap-4">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-4">
        <SkeletonCard className="h-[196px]" />
        <SkeletonCard className="h-[150px] lg:h-auto" />
      </div>
      <SkeletonCard className="h-[420px]" />
    </div>
  );
}

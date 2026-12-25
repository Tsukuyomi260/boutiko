"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { publishReview } from "@/app/boutique/actions";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { RatingInput } from "@/components/ui/rating-input";
import { Stars } from "@/components/ui/stars";
import { TextArea } from "@/components/ui/textarea";
import { callAction } from "@/lib/call-action";
import { REVIEW_MAX } from "@/lib/reviews";
import { ReviewText, SellerReply } from "./reviews";

/** L'avis de cet acheteur, tel qu'il est publié. */
export type MyReview = { rating: number; comment: string | null; hidden: boolean; reply: string | null };

type ReviewBoxProps = {
  orderId: string;
  token: string;
  productId: string;
  storeName: string;
  /** Nom affiché sous l'avis : « Awa K. ». */
  author: string;
  initial: MyReview | null;
};

/** Page d'achat, 24 h après : donner son avis sur le produit, puis le relire ou le modifier. */
export function ReviewBox({ orderId, token, productId, storeName, author, initial }: ReviewBoxProps) {
  const [review, setReview] = useState(initial);
  const [writing, setWriting] = useState(!initial);
  const [thanks, setThanks] = useState(false);
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [comment, setComment] = useState(initial?.comment ?? "");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const box = useRef<HTMLElement>(null);

  // Le bouton de l'e-mail mène à « …#avis » : la page s'affiche après coup, le navigateur n'y descend pas seul.
  useEffect(() => {
    if (window.location.hash === "#avis") box.current?.scrollIntoView();
  }, []);

  function publish() {
    setError(undefined);
    startTransition(async () => {
      const res = await callAction(publishReview(orderId, token, { productId, rating, comment }));
      if (!res.ok) return setError(res.error);
      setReview({ hidden: false, reply: null, ...review, rating, comment: comment.trim() || null });
      setWriting(false);
      setThanks(true);
    });
  }

  function cancel() {
    setRating(review?.rating ?? 0);
    setComment(review?.comment ?? "");
    setError(undefined);
    setWriting(false);
  }

  return (
    <section ref={box} id="avis" aria-label="Votre avis" className="flex scroll-mt-4 flex-col gap-4 rounded-card border border-line-strong bg-white p-[18px] lg:rounded-panel lg:p-6">
      {writing ? (
        <>
          <div className="flex flex-col items-center gap-1 text-center">
            <h2 className="text-lg font-semibold tracking-[-0.025em]">{review ? "Modifier votre avis" : "Qu'en avez-vous pensé\u00a0?"}</h2>
            <p className="text-[14.5px] text-pretty text-ink-muted">Votre avis aide les prochains acheteurs à choisir.</p>
          </div>
          <RatingInput label="Votre note" value={rating} onChange={setRating} />
          {rating > 0 ? (
            <div className="flex flex-col gap-3.5 motion-safe:animate-fade-in">
              <TextArea
                label="Votre commentaire"
                optional
                value={comment}
                onChange={setComment}
                max={REVIEW_MAX}
                placeholder={"Ce qui vous a plu, ce qui pourrait être mieux…"}
              />
              {error ? <FormAlert>{error}</FormAlert> : null}
              <div className="flex flex-col gap-2.5 sm:flex-row-reverse">
                <Button size="lg" state={pending ? "loading" : "idle"} onClick={publish} className="sm:flex-1">
                  Publier mon avis
                </Button>
                {review ? (
                  <Button size="lg" variant="secondary" disabled={pending} onClick={cancel}>
                    Annuler
                  </Button>
                ) : null}
              </div>
              <p className="text-center text-[13.5px] text-pretty text-ink-muted">
                Publié sur la boutique sous le nom «&nbsp;{author}&nbsp;».
              </p>
            </div>
          ) : null}
        </>
      ) : review ? (
        <div className="flex flex-col gap-3 motion-safe:animate-fade-in">
          <div className="flex min-h-10 items-center justify-between gap-3">
            <h2 role="status" className="text-lg font-semibold tracking-[-0.025em]">
              {thanks ? "Merci pour votre avis\u00a0!" : "Votre avis"}
            </h2>
            <Button size="sm" variant="secondary" onClick={() => setWriting(true)}>
              Modifier
            </Button>
          </div>
          <Stars value={review.rating} size={24} />
          {review.comment ? <ReviewText>{review.comment}</ReviewText> : null}
          <p className="text-[13.5px] text-pretty text-ink-muted">
            {review.hidden && review.comment
              ? `${storeName} a masqué votre commentaire. Votre note compte toujours.`
              : `Publié sur la boutique sous le nom «\u00a0${author}\u00a0».`}
          </p>
          {review.reply ? <SellerReply storeName={storeName}>{review.reply}</SellerReply> : null}
        </div>
      ) : null}
    </section>
  );
}

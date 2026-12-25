import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { iconButtonClasses } from "./button";
import { LinkPending } from "./link-pending";

type PagerProps = { page: number; pages: number; href: (page: number) => string; className?: string };

/** « Page 2 sur 5 » avec les flèches. Rien s'il n'y a qu'une page. */
export function Pager({ page, pages, href, className }: PagerProps) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className={cn("flex items-center justify-between gap-3", className)}>
      <span className="text-sm text-ink-muted">
        Page {page} sur {pages}
      </span>
      <div className="flex gap-2">
        <Arrow icon={ChevronLeft} label="Page précédente" href={page > 1 ? href(page - 1) : null} />
        <Arrow icon={ChevronRight} label="Page suivante" href={page < pages ? href(page + 1) : null} />
      </div>
    </nav>
  );
}

function Arrow({ icon: Icon, label, href }: { icon: LucideIcon; label: string; href: string | null }) {
  const icon = <Icon aria-hidden strokeWidth={2.2} />;
  return href ? (
    <Link href={href} aria-label={label} className={iconButtonClasses("size-11 has-data-pending:border-dark has-data-pending:bg-dark has-data-pending:text-white")}>
      {icon}
      <LinkPending />
    </Link>
  ) : (
    <span aria-hidden className={iconButtonClasses("pointer-events-none size-11 border-transparent bg-subtle text-ink-muted/60")}>
      {icon}
    </span>
  );
}

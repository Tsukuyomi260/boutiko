"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatAxis } from "@/lib/format";

export type PointDetail = { title: string; value: string };

type LineChartProps = {
  /** Une valeur par point, du plus ancien au plus récent. */
  values: number[];
  /** Ce que dit la bulle pour chaque point (même ordre que les valeurs). */
  details: PointDetail[];
  /** Repères de l'axe horizontal. */
  xTicks: { index: number; label: string }[];
  /** Point montré au repos (ex. le meilleur jour). */
  highlight?: number | null;
  /** Devise de l'axe vertical ; absente, ce sont de simples nombres. */
  currency?: string;
  ariaLabel: string;
  className?: string;
};

/** Pas « rond » au-dessus de v : 1, 1,5, 2, 2,5, 3, 4, 5, 6, 8 × 10ⁿ. Jamais moins de 1. */
function niceStep(v: number) {
  if (v <= 1) return 1;
  const pow = 10 ** Math.floor(Math.log10(v));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((m) => m * pow >= v - 1e-9)! * pow;
  return Math.ceil(step);
}

const LINES = 3;

/** Courbe lissée qui passe par tous les points sans jamais dépasser (ni sous zéro). */
function smoothPath(p: [number, number][]) {
  const n = p.length;
  if (n < 2) return "";
  const slope = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0]));
  const m = p.map((_, i) =>
    i === 0 ? slope[0] : i === n - 1 ? slope[n - 2] : slope[i - 1] * slope[i] <= 0 ? 0 : (2 * slope[i - 1] * slope[i]) / (slope[i - 1] + slope[i]),
  );
  const f = (x: number) => x.toFixed(2);
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const h = (p[i + 1][0] - p[i][0]) / 3;
    d += `C${[p[i][0] + h, p[i][1] + m[i] * h, p[i + 1][0] - h, p[i + 1][1] - m[i + 1] * h, p[i + 1][0], p[i + 1][1]].map(f).join(" ")}`;
  }
  return d;
}

/**
 * Courbe en SVG pur (aucune librairie). On la parcourt à la souris, en glissant le doigt,
 * ou avec les flèches du clavier ; la bulle donne la valeur du jour.
 */
export function LineChart({ values, details, xTicks, highlight, currency, ariaLabel, className }: LineChartProps) {
  const n = values.length;
  const step = niceStep(Math.max(...values, 0) / LINES);
  const top = step * LINES;
  const x = (i: number) => (n > 1 ? (i / (n - 1)) * 100 : 50);
  const points = values.map((v, i): [number, number] => [x(i), 100 - (v / top) * 100]);
  const line = smoothPath(points);

  const area = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);

  // Changer de période raccourcit la série : on ne garde pas un index devenu trop grand.
  const shown = active != null && active < n ? active : (highlight ?? null);
  const point = shown != null ? points[shown] : undefined;
  const detail = shown != null ? details[shown] : undefined;

  function indexAt(clientX: number) {
    const box = area.current?.getBoundingClientRect();
    if (!box || box.width === 0) return null;
    return Math.round(Math.min(Math.max((clientX - box.left) / box.width, 0), 1) * (n - 1));
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    // Souris : suit le curseur. Doigt : seulement pendant le glissé.
    if (e.pointerType !== "mouse" && !dragging) return;
    setActive(indexAt(e.clientX));
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const from = shown ?? n - 1;
    const next = e.key === "ArrowLeft" ? from - 1 : e.key === "ArrowRight" ? from + 1 : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : null;
    if (next == null) return;
    e.preventDefault();
    setActive(Math.min(Math.max(next, 0), n - 1));
  }

  return (
    // En haut, la place de la bulle quand le point est au sommet (deux lignes sur téléphone).
    <div className={cn("grid grid-cols-[auto_minmax(0,1fr)] gap-x-2.5 pt-[66px] sm:pt-12", className)}>
      <div aria-hidden className="flex h-[180px] min-w-9 flex-col justify-between text-right text-xs text-ink-muted tabular-nums sm:h-[214px]">
        {Array.from({ length: LINES + 1 }, (_, i) => (
          <span key={i} className="flex h-0 items-center justify-end whitespace-nowrap">
            {formatAxis(step * (LINES - i), currency)}
          </span>
        ))}
      </div>

      <div
        ref={area}
        role="slider"
        tabIndex={0}
        aria-label={`${ariaLabel}. Flèches gauche et droite pour changer de jour.`}
        aria-valuemin={1}
        aria-valuemax={n}
        aria-valuenow={(shown ?? n - 1) + 1}
        aria-valuetext={detail ? `${detail.title} : ${detail.value}` : undefined}
        className="relative h-[180px] cursor-crosshair touch-pan-y select-none sm:h-[214px]"
        onPointerMove={onPointerMove}
        onPointerDown={(e) => {
          setDragging(true);
          setActive(indexAt(e.clientX));
        }}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") setActive(null);
          setDragging(false);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setActive(null)}
      >
        {Array.from({ length: LINES + 1 }, (_, i) => (
          <span key={i} aria-hidden className="absolute inset-x-0 h-px bg-line-strong" style={{ top: `${(i / LINES) * 100}%` }} />
        ))}
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible text-brand">
          <path d={`${line}L100 100L0 100Z`} fill="currentColor" fillOpacity={0.1} />
          <path d={line} fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {point && detail ? (
          <div aria-hidden className="pointer-events-none">
            <span className="absolute bottom-0 w-px bg-brand/40" style={{ left: `${point[0]}%`, top: `${point[1]}%` }} />
            <span
              className="absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-brand"
              style={{ left: `${point[0]}%`, top: `${point[1]}%` }}
            />
            {/* Décalée selon sa position : la bulle ne sort jamais du graphique. */}
            <span
              className="absolute rounded-xl bg-dark px-[13px] py-[7px] text-[13px] leading-[1.4] whitespace-nowrap text-white"
              style={{ left: `${point[0]}%`, top: `${point[1]}%`, transform: `translate(-${point[0]}%, calc(-100% - 13px))` }}
            >
              <span className="max-sm:block max-sm:text-white/75">
                {detail.title}
                <span className="max-sm:hidden"> : </span>
              </span>
              <strong className="font-bold">{detail.value}</strong>
            </span>
          </div>
        ) : null}
      </div>

      <span />
      <div aria-hidden className="relative mt-3 h-[18px] text-xs text-ink-muted">
        {xTicks.map((t) => (
          <span key={t.index} className="absolute whitespace-nowrap" style={{ left: `${x(t.index)}%`, transform: `translateX(-${x(t.index)}%)` }}>
            {t.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Période sans rien à dessiner. */
export function EmptyChart({ title, children, className }: { title: string; children?: ReactNode; className?: string }) {
  return (
    <div className={cn("mt-5 flex h-[236px] flex-col items-center justify-center gap-1 rounded-[20px] bg-canvas px-6 text-center", className)}>
      <span className="text-[15px] font-semibold">{title}</span>
      {children ? <span className="text-sm text-ink-muted">{children}</span> : null}
    </div>
  );
}

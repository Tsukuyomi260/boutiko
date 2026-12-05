import { cn } from "@/lib/cn";

export type LineSeries = {
  label: string;
  /** Classe de couleur du trait, ex. "text-brand". */
  colorClass: string;
  values: number[];
};

type LineChartProps = {
  series: LineSeries[];
  /** Libellés de l'axe horizontal (répartis régulièrement). */
  xLabels: string[];
  /** Index du point mis en évidence (info-bulle). */
  highlight?: { index: number; title: string; lines: string[] };
  ariaLabel: string;
  className?: string;
};

const W = 600;
const H = 220;
const PAD_Y = 16;

/** Chemin lissé (Catmull-Rom → Bézier) à travers les points. */
function smoothPath(points: [number, number][]) {
  if (points.length < 2) return "";
  let d = `M${points[0][0]},${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2[0]},${p2[1].toFixed(1)}`;
  }
  return d;
}

/** Courbe légère en SVG pur (aucune librairie, rendu serveur). */
export function LineChart({ series, xLabels, highlight, ariaLabel, className }: LineChartProps) {
  const toPoints = (values: number[]): [number, number][] => {
    const max = Math.max(...values, 1);
    const step = values.length > 1 ? W / (values.length - 1) : W;
    return values.map((v, i) => [Math.round(i * step), H - PAD_Y - (v / max) * (H - PAD_Y * 2)]);
  };
  const plotted = series.map((s) => ({ ...s, points: toPoints(s.values) }));
  const hl = highlight ? plotted[0]?.points[highlight.index] : undefined;
  const hlLeft = hl ? (hl[0] / W) * 100 : 0;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex justify-end gap-4 text-xs text-ink-muted">
        {series.map((s) => (
          <span key={s.label} className="flex items-center gap-1.5">
            <span aria-hidden className={cn("h-[3px] w-3 rounded-full bg-current", s.colorClass)} />
            {s.label}
          </span>
        ))}
      </div>
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={ariaLabel}
          className="h-[180px] w-full sm:h-[220px]"
        >
          <path d={`M0 ${H * 0.25}H${W}M0 ${H * 0.5}H${W}M0 ${H * 0.75}H${W}`} stroke="var(--color-line)" />
          {hl ? (
            <path d={`M${hl[0]} 8V${H - 4}`} stroke="#a1a1aa" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
          ) : null}
          {plotted.map((s) => (
            <path
              key={s.label}
              d={smoothPath(s.points)}
              fill="none"
              stroke="currentColor"
              strokeWidth={2.5}
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              className={s.colorClass}
            />
          ))}
        </svg>
        {hl && highlight ? (
          <>
            <span
              aria-hidden
              className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-[2.5px] border-brand bg-white"
              style={{ left: `${hlLeft}%`, top: `${(hl[1] / H) * 100}%` }}
            />
            <div
              className="absolute top-2 flex flex-col gap-0.5 rounded-[10px] bg-ink px-3 py-2 text-xs text-white"
              style={hlLeft > 60 ? { right: `${100 - hlLeft + 3}%` } : { left: `${hlLeft + 3}%` }}
            >
              <strong className="text-[13px] font-semibold">{highlight.title}</strong>
              {highlight.lines.map((line) => (
                <span key={line} className="text-[#d4d4d8] first-of-type:text-white">
                  {line}
                </span>
              ))}
            </div>
          </>
        ) : null}
      </div>
      <div className="flex justify-between text-xs text-ink-muted">
        {xLabels.map((l) => (
          <span key={l}>{l}</span>
        ))}
      </div>
    </div>
  );
}

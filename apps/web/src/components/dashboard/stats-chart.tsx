"use client";

import { useState } from "react";
import { EmptyChart, LineChart } from "@/components/charts/line-chart";
import { Card } from "@/components/ui/card";
import { Segmented } from "@/components/ui/segmented";
import type { Series } from "@/lib/stats";

export type StatsCurve = Series & {
  key: string;
  label: string;
  /** Devise de l'axe ; absente, ce sont des nombres. */
  currency?: string;
  /** Titre quand tout est à zéro. */
  empty: string;
};

/** Une seule courbe à la fois : revenus, ventes ou visites. */
export function StatsChart({ title, curves, className }: { title: string; curves: StatsCurve[]; className?: string }) {
  const [key, setKey] = useState(curves[0].key);
  const curve = curves.find((c) => c.key === key) ?? curves[0];

  return (
    <Card as="section" aria-labelledby="courbe" className={className}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h2 id="courbe" className="text-[17px] leading-snug font-semibold tracking-[-0.02em] lg:text-lg">
          {title}
        </h2>
        <Segmented ariaLabel="Courbe affichée" options={curves.map((c) => ({ value: c.key, label: c.label }))} defaultValue={key} onChange={setKey} />
      </div>
      {curve.best != null ? (
        <LineChart
          ariaLabel={`${curve.label}, ${title.toLowerCase()}`}
          values={curve.values}
          details={curve.details}
          xTicks={curve.xTicks}
          highlight={curve.best}
          currency={curve.currency}
        />
      ) : (
        <EmptyChart title={curve.empty} />
      )}
    </Card>
  );
}

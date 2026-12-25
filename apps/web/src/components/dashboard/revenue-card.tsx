"use client";

import { useState } from "react";
import { EmptyChart, LineChart } from "@/components/charts/line-chart";
import { Amount } from "@/components/ui/amount";
import { Card } from "@/components/ui/card";
import { Segmented } from "@/components/ui/segmented";
import { Trend } from "@/components/ui/stat-card";
import type { RevenueRange } from "@/lib/dashboard";

/** Revenus jour par jour, sur 7 ou 30 jours. */
export function RevenueCard({ ranges, currency, note, className }: { ranges: RevenueRange[]; currency: string; note?: string; className?: string }) {
  const [key, setKey] = useState<RevenueRange["key"]>("30");
  const range = ranges.find((r) => r.key === key) ?? ranges[0];

  return (
    <Card as="section" aria-labelledby="revenus" className={className}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="flex flex-col gap-1">
          <h2 id="revenus" className="text-[15px] font-semibold text-ink-soft">
            Revenus
          </h2>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <strong className="text-[38px] leading-[1.15] font-medium tracking-[-0.03em]">
              <Amount value={range.total} currency={currency} short />
            </strong>
            {range.trend != null ? <Trend value={range.trend} /> : null}
          </div>
          {note ? <p className="text-sm text-ink-muted">{note}</p> : null}
        </div>
        <Segmented
          ariaLabel="Période"
          options={[...ranges].reverse().map((r) => ({ value: r.key, label: r.label }))}
          defaultValue={key}
          onChange={setKey}
        />
      </div>
      {range.total > 0 ? (
        <LineChart
          key={range.key}
          ariaLabel={`Revenus par jour sur ${range.label}`}
          values={range.values}
          details={range.details}
          xTicks={range.xTicks}
          highlight={range.best}
          currency={currency}
          className="mt-1"
        />
      ) : (
        <EmptyChart title={`Pas encore de vente sur ${range.label}`}>La courbe se dessine dès la première.</EmptyChart>
      )}
    </Card>
  );
}

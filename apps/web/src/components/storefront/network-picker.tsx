"use client";

import { useId } from "react";
import { Choice, ChoiceMark } from "@/components/ui/choice";
import type { PayNetwork } from "@/lib/payment-networks";
import { NetworkTile } from "./network-logo";

type NetworkPickerProps = {
  label: string;
  networks: PayNetwork[];
  value: string;
  onChange: (code: string) => void;
  error?: string;
};

/** Choix de l'opérateur : les logos du pays sur une seule ligne (deux s'il y en a plus de quatre). */
export function NetworkPicker({ label, networks, value, onChange, error }: NetworkPickerProps) {
  const id = useId();
  return (
    <div role="radiogroup" aria-labelledby={id} aria-describedby={error ? `${id}-error` : undefined} className="flex flex-col gap-2">
      <span id={id} className="text-sm font-semibold">
        {label}
      </span>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${networks.length > 4 ? 3 : networks.length}, minmax(0, 1fr))` }}>
        {networks.map((n) => {
          const checked = n.code === value;
          return (
            <Choice key={n.code} name={id} value={n.code} checked={checked} invalid={Boolean(error)} onChange={() => onChange(n.code)} className="flex-col gap-2 px-1.5 pt-3.5 pb-3">
              <NetworkTile network={n} size={40} />
              <span className="flex min-h-8 items-center text-center text-[13px] leading-4 font-semibold">{n.label}</span>
              {checked ? <ChoiceMark checked className="absolute top-2 right-2 size-5 max-[359px]:hidden" /> : null}
            </Choice>
          );
        })}
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-[13.5px] font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

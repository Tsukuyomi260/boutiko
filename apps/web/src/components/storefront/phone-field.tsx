import type { ReactNode } from "react";
import { Field } from "@/components/ui/field";
import { payCountry } from "@/lib/payment-networks";
import { Flag } from "./flag";

type PhoneFieldProps = { label: string; country: string; value: string; onChange: (value: string) => void; error?: string; hint?: ReactNode };

/** Numéro de téléphone, avec le drapeau et l'indicatif du pays choisi. */
export function PhoneField({ label, country, value, onChange, error, hint }: PhoneFieldProps) {
  const { code, dial, phoneExample } = payCountry(country);
  return (
    <Field
      label={label}
      type="tel"
      inputMode="tel"
      autoComplete="tel-national"
      placeholder={phoneExample}
      prefix={
        <span className="flex items-center gap-2">
          <Flag code={code} />+{dial}
        </span>
      }
      value={value}
      // Chiffres et espaces : on laisse grouper comme on veut.
      onChange={(e) => onChange(e.target.value.replace(/[^\d\s]/g, ""))}
      error={error}
      hint={hint}
    />
  );
}

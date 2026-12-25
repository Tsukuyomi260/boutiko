import { Flag } from "@/components/storefront/flag";
import { NetworkTile } from "@/components/storefront/network-logo";
import { PAY_COUNTRIES } from "@/lib/payment-networks";
import { Section } from "./section";

export function Countries() {
  return (
    <Section
      id="pays"
      title={`Vos clients paient depuis ${PAY_COUNTRIES.length} pays.`}
      intro="Chacun choisit l'opérateur qu'il utilise déjà et valide sur son téléphone. Aucun compte à créer."
    >
      <ul className="grid grid-cols-1 gap-x-12 border-t border-line-strong sm:grid-cols-2 lg:grid-cols-3">
        {PAY_COUNTRIES.map((country) => (
          <li key={country.code} className="flex min-h-[62px] items-center gap-3.5 border-b border-line-strong px-1 py-2.5 lg:min-h-[74px]">
            <Flag code={country.code} className="h-[22px] w-[33px] rounded-[5px]" />
            <span className="min-w-0 flex-1 text-[16.5px] font-semibold tracking-[-0.015em]">{country.name}</span>
            <span className="flex gap-1.5">
              {country.networks.map((network) => (
                <NetworkTile key={network.code} network={network} size={34} />
              ))}
            </span>
            <span className="sr-only">: {country.networks.map((n) => n.label).join(", ")}</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

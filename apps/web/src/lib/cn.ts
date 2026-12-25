import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/** Nos rayons (globals.css) : sans cette liste, « rounded-full rounded-field » garderait les deux. */
const twMerge = extendTailwindMerge({ extend: { theme: { radius: ["field", "card", "panel"] } } });

/** Fusionne des classes Tailwind sans conflits (la dernière gagne). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const DAY = 24 * 60 * 60 * 1000;

/** Pays en UTC+0 ; les autres pays proposés sont en UTC+1. */
const UTC0 = new Set(["CI", "SN", "ML", "BF", "TG", "GN", "GW"]);
export const timeZoneFor = (country: string | null) => (country && UTC0.has(country) ? "Africa/Abidjan" : "Africa/Lagos");

/** Dernière seconde du jour « 2026-12-31 » dans le fuseau de la boutique (jamais d'heure d'été dans ces pays). */
export const endOfDay = (day: string, timeZone: string) => new Date(`${day}T23:59:59${timeZone === "Africa/Abidjan" ? "Z" : "+01:00"}`);

const capitalize = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

/**
 * Dates écrites dans le fuseau de la boutique.
 * À créer après la lecture de la session : « aujourd'hui » dépend de l'heure de la requête.
 */
export function storeDates(timeZone: string, now = Date.now()) {
  const format = (options: Intl.DateTimeFormatOptions, locale = "fr-FR") => {
    const f = new Intl.DateTimeFormat(locale, { timeZone, ...options });
    // L'espace fine d'Intl n'existe pas dans la police : espace insécable classique.
    return (at: string | number) => f.format(new Date(at)).replace(/\u202f/g, "\u00a0");
  };
  // « 2026-12-24 » : sert à comparer deux jours.
  const key = format({ year: "numeric", month: "2-digit", day: "2-digit" }, "en-CA");
  const today = key(now);
  const yesterday = key(now - DAY);

  const hour = format({ hour: "2-digit", minute: "2-digit" });
  const long = format({ weekday: "long", day: "numeric", month: "long" });
  const longYear = format({ day: "numeric", month: "long", year: "numeric" });
  const short = format({ day: "numeric", month: "short" });
  const shortYear = format({ day: "numeric", month: "short", year: "numeric" });

  const sameYear = (iso: string) => key(iso).slice(0, 4) === today.slice(0, 4);
  const near = (iso: string) => (key(iso) === today ? "Aujourd'hui" : key(iso) === yesterday ? "Hier" : null);

  return {
    key,
    /** « 14:32 » */
    hour,
    /** « Aujourd'hui », « Hier », « Mardi 22 décembre » */
    day: (iso: string) => near(iso) ?? (sameYear(iso) ? capitalize(long(iso)) : longYear(iso)),
    /** « Aujourd'hui », « Hier », « 22 déc. » */
    shortDay: (iso: string) => near(iso) ?? (sameYear(iso) ? short(iso) : shortYear(iso)),
    /** « 22 déc. », avec l'année si ce n'est pas la même : au milieu d'une phrase. */
    date: (iso: string) => (sameYear(iso) ? short(iso) : shortYear(iso)),
    /** « 24 décembre 2026 à 14:32 » */
    full: (iso: string) => `${longYear(iso)} à ${hour(iso)}`,
  };
}

export type StoreDates = ReturnType<typeof storeDates>;

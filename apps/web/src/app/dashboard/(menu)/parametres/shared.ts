/** Retour des sous-pages vers la vue d'ensemble des paramètres. */
export const BACK_TO_SETTINGS = { href: "/dashboard/parametres", label: "Retour aux paramètres" };

/* Grilles communes à la page et à son squelette de chargement. */

/** Apparence : réglages à gauche, aperçu à droite. */
export const APPEARANCE_GRID = "grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_370px] lg:items-start lg:gap-4 xl:grid-cols-[minmax(0,1fr)_410px]";
/** Bouton d'achat : une carte par animation. */
export const BUTTON_GRID = "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:gap-4";
/** Meta : identifiants et test à gauche, événements à droite. */
export const META_GRID = "grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start lg:gap-4";
/** Telegram : connexion à gauche, exemple de message à droite. */
export const TELEGRAM_GRID = "grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4";

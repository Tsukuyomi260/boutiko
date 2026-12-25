/** Le navigateur retient ici la date de la dernière notification vue. */
export const NOTICES_SEEN_KEY = "boutiko:notifications:vu";

/** Envoyé dans la page quand cette date change : la cloche et la liste se mettent à jour sans rechargement. */
const SEEN_EVENT = "boutiko:notifications";
export const noticesSeen = () => window.dispatchEvent(new Event(SEEN_EVENT));

/** Prévient aussi quand la date change dans un autre onglet. */
export function onNoticesSeen(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(SEEN_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(SEEN_EVENT, onChange);
  };
}

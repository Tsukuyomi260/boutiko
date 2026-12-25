import { redirect } from "next/navigation";

/** Ancien lien « Personnaliser » : l'apparence est dans Paramètres. */
export default function CustomizeRedirect() {
  redirect("/dashboard/parametres/apparence");
}

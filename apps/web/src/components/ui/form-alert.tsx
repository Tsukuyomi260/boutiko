import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type FormAlertProps = { children: ReactNode; tone?: "danger" | "success"; className?: string };

/** Message qui concerne tout le formulaire : erreur, ou réussite. Pour un seul champ : la propriété `error` du champ. */
export function FormAlert({ children, tone = "danger", className }: FormAlertProps) {
  const danger = tone === "danger";
  return (
    <p
      role={danger ? "alert" : "status"}
      data-form-error={danger || undefined}
      className={cn("rounded-field px-4 py-3 text-[14.5px] font-medium text-pretty motion-safe:animate-fade-in", danger ? "bg-danger-bg text-danger" : "bg-success-bg text-success", className)}
    >
      {children}
    </p>
  );
}

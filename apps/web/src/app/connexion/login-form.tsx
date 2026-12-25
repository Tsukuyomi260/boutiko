"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Mail } from "lucide-react";
import type { AuthError } from "@supabase/supabase-js";
import { Button, buttonClasses, iconButtonClasses } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { LogoMark } from "@/components/ui/logo";
import { OtpInput } from "@/components/ui/otp-input";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/client";

/** Longueur du code reçu par e-mail (réglage Supabase « Email OTP Length »). */
const CODE_LENGTH = Number(process.env.NEXT_PUBLIC_OTP_LENGTH ?? 6);
/** Délai avant de pouvoir redemander un code (secondes). */
const RESEND_DELAY = 60;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Messages d'erreur en français simple : dire quoi faire. */
function messageFor(error: AuthError | Error): string {
  const code = "code" in error ? error.code : undefined;
  switch (code) {
    case "otp_expired":
      return "Ce code a expiré ou n'est pas le bon. Vérifiez-le ou demandez un nouveau code.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Trop de tentatives. Patientez une minute puis réessayez.";
    case "email_address_invalid":
      return "Cette adresse e-mail n'est pas valide. Vérifiez qu'elle est bien écrite.";
    case "signup_disabled":
      return "Les inscriptions sont fermées pour le moment.";
  }
  if (error.message?.toLowerCase().includes("fetch")) {
    return "Connexion internet instable. Vérifiez votre réseau puis réessayez.";
  }
  return "Une erreur est survenue. Réessayez dans un instant.";
}

const titleClass = "text-[25px] leading-tight font-semibold tracking-[-0.03em] lg:text-[32px] lg:leading-[1.15] lg:tracking-[-0.035em]";

/**
 * Connexion et inscription en un seul parcours : e-mail, puis code reçu.
 * Le formulaire est dans la page dès le premier affichage (rien ne dépend de l'adresse
 * pendant le rendu) : `?suite=` n'est lu qu'au moment de changer de page.
 * `intro` : carte de marque montrée au-dessus du premier écran, sur téléphone.
 */
export function LoginForm({ intro }: { intro: ReactNode }) {
  const router = useRouter();

  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [verified, setVerified] = useState(false);
  const [errorCount, setErrorCount] = useState(0);
  const emailInput = useRef<HTMLInputElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const input = emailInput.current;
    if (!input) return;
    // Adresse tapée (ou remplie par le navigateur) avant la fin du chargement de la page.
    if (input.value) setEmail(input.value);
    // Curseur prêt sur ordinateur ; sur téléphone, on n'ouvre pas le clavier d'office.
    if (window.matchMedia("(min-width: 1024px)").matches) input.focus();
  }, []);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  async function sendCode(address: string) {
    setPending(true);
    setError(undefined);
    const { error } = await createClient().auth.signInWithOtp({
      email: address,
      // Un seul parcours : crée le compte s'il n'existe pas encore.
      options: { shouldCreateUser: true },
    });
    setPending(false);
    if (error) {
      setError(messageFor(error));
      return false;
    }
    setResendIn(RESEND_DELAY);
    return true;
  }

  async function onEmailSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    const value = email.trim().toLowerCase();
    if (!EMAIL_RE.test(value)) {
      setError("Entrez une adresse e-mail complète, par exemple awa@gmail.com.");
      emailInput.current?.focus();
      return;
    }
    setEmail(value);
    if (await sendCode(value)) {
      setCode("");
      setStep("code");
      window.scrollTo(0, 0);
      setTimeout(() => codeInput.current?.focus(), 0);
    }
  }

  async function verify(token: string) {
    setPending(true);
    setError(undefined);
    const { error } = await createClient().auth.verifyOtp({ email, token, type: "email" });
    setPending(false);
    if (error) {
      setError(messageFor(error));
      setErrorCount((n) => n + 1);
      setCode("");
      setTimeout(() => codeInput.current?.focus(), 0);
      return;
    }
    setVerified(true);
    // Laisse la vague de validation se jouer avant de changer de page.
    await new Promise((r) => setTimeout(r, 450));
    router.replace(safeNext(new URLSearchParams(window.location.search).get("suite")));
    router.refresh();
  }

  function onCodeChange(digits: string) {
    setCode(digits);
    setError(undefined);
    // Validation automatique dès que le code est complet (collage compris).
    if (digits.length === CODE_LENGTH && !pending) void verify(digits);
  }

  function onCodeSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending || verified) return;
    if (code.length === CODE_LENGTH) return void verify(code);
    setError(`Entrez les ${CODE_LENGTH} chiffres du code reçu par e-mail.`);
    codeInput.current?.focus();
  }

  function changeEmail() {
    setStep("email");
    setError(undefined);
    setTimeout(() => emailInput.current?.focus(), 0);
  }

  if (step === "email") {
    return (
      <>
        {intro}
        <form
          onSubmit={onEmailSubmit}
          noValidate
          className="mx-auto flex w-full max-w-[440px] flex-col gap-[18px] px-2.5 pt-7 sm:my-auto lg:max-w-[420px] lg:gap-6 lg:px-0 lg:py-[clamp(12px,4.4vh,40px)]"
        >
          <div className="flex flex-col gap-2 lg:gap-3">
            <h1 className={titleClass}>Connexion ou inscription</h1>
            <p className="text-[15px] leading-normal text-pretty text-ink-soft lg:text-base">
              Entrez votre e-mail&nbsp;: nous vous envoyons un code à {CODE_LENGTH}&nbsp;chiffres. Pas de mot de passe à retenir.
            </p>
          </div>
          <Field
            ref={emailInput}
            label="Adresse e-mail"
            type="email"
            name="email"
            icon={<Mail strokeWidth={1.8} />}
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="vous@exemple.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(undefined);
            }}
            error={error}
            required
          />
          <Button type="submit" size="lg" state={pending ? "loading" : "idle"}>
            Recevoir mon code
            <ArrowRight aria-hidden className="nudge" strokeWidth={2.2} />
          </Button>
          <p className="text-center text-[13.5px] leading-normal text-ink-muted lg:text-sm">
            Nouveau sur Boutiko&nbsp;?
            <br />
            Votre compte est créé automatiquement.
          </p>
        </form>
      </>
    );
  }

  return (
    <>
      <div className="flex items-center justify-between px-2.5 pt-1 lg:hidden">
        <button type="button" onClick={changeEmail} aria-label="Changer d'e-mail" className={iconButtonClasses("size-[46px]")}>
          <ArrowLeft aria-hidden />
        </button>
        <LogoMark />
        <span className="w-[46px]" />
      </div>

      <form
        onSubmit={onCodeSubmit}
        noValidate
        className="mx-auto flex w-full max-w-[440px] flex-col gap-6 px-2.5 pt-[clamp(20px,6vh,52px)] motion-safe:animate-slide-in sm:my-auto lg:max-w-[420px] lg:px-0 lg:py-[clamp(12px,4.4vh,40px)]"
      >
        <button
          type="button"
          onClick={changeEmail}
          className={buttonClasses({ variant: "secondary", size: "sm", className: "hidden h-11 w-fit border-line-strong pr-[18px] pl-3.5 lg:inline-flex" })}
        >
          <ArrowLeft aria-hidden />
          Changer d&apos;e-mail
        </button>

        <div className="flex flex-col gap-2.5 lg:gap-3">
          <h1 className={`${titleClass} text-[29px]`}>Vérifiez vos e-mails</h1>
          <p className="text-[15.5px] leading-normal text-ink-soft lg:text-base">
            Code envoyé à <strong className="font-semibold break-all text-ink">{email}</strong>.
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <label htmlFor="otp" className="sr-only">
            Code à {CODE_LENGTH} chiffres
          </label>
          <OtpInput
            id="otp"
            inputRef={codeInput}
            length={CODE_LENGTH}
            value={code}
            onChange={onCodeChange}
            status={verified ? "success" : pending ? "pending" : error ? "error" : "idle"}
            errorKey={errorCount}
            describedBy={error ? "otp-error" : undefined}
            disabled={pending || verified}
          />
          {error ? (
            <p id="otp-error" role="alert" className="text-[13.5px] font-medium text-danger">
              {error}
            </p>
          ) : null}
        </div>

        <Button type="submit" size="lg" state={verified ? "success" : pending ? "loading" : "idle"}>
          Se connecter
        </Button>

        <div className="flex h-11 items-center justify-center text-sm text-ink-muted">
          {resendIn > 0 ? (
            <span className="tabular-nums">Nouveau code possible dans {resendIn}&nbsp;s</span>
          ) : (
            <button type="button" onClick={() => void sendCode(email)} disabled={pending} className={buttonClasses({ variant: "ghost", size: "sm", className: "h-11 text-brand" })}>
              Renvoyer le code
            </button>
          )}
        </div>

        <div className="flex flex-col gap-1 rounded-[22px] bg-canvas px-5 py-[18px] lg:[@media(max-height:760px)]:hidden">
          <strong className="text-[14.5px] font-semibold">Vous ne trouvez pas l&apos;e-mail&nbsp;?</strong>
          <span className="text-sm leading-normal text-ink-soft">
            Regardez dans les spams et l&apos;onglet Promotions, puis vérifiez l&apos;adresse ci-dessus.
          </span>
        </div>
      </form>
    </>
  );
}

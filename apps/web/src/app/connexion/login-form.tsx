"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Mail } from "lucide-react";
import type { AuthError } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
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

export function LoginForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("suite"));
  const supabase = useRef(createClient()).current;

  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [verified, setVerified] = useState(false);
  const [errorCount, setErrorCount] = useState(0);
  const codeInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  async function sendCode() {
    setPending(true);
    setError(undefined);
    const { error } = await supabase.auth.signInWithOtp({
      email,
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
    const value = email.trim().toLowerCase();
    if (!EMAIL_RE.test(value)) {
      setError("Entrez une adresse e-mail complète, par exemple awa@gmail.com.");
      return;
    }
    setEmail(value);
    if (await sendCode()) {
      setCode("");
      setStep("code");
      setTimeout(() => codeInput.current?.focus(), 0);
    }
  }

  async function verify(token: string) {
    setPending(true);
    setError(undefined);
    const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
    if (error) {
      setPending(false);
      setError(messageFor(error));
      setErrorCount((n) => n + 1);
      setCode("");
      setTimeout(() => codeInput.current?.focus(), 0);
      return;
    }
    setPending(false);
    setVerified(true);
    // Laisse la vague de validation se jouer avant de changer de page.
    await new Promise((r) => setTimeout(r, 450));
    router.replace(next);
    router.refresh();
  }

  function onCodeChange(digits: string) {
    setCode(digits);
    setError(undefined);
    // Validation automatique dès que le code est complet (collage compris).
    if (digits.length === CODE_LENGTH && !pending) void verify(digits);
  }

  if (step === "email") {
    return (
      <form onSubmit={onEmailSubmit} noValidate className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <h1 className="text-[26px] leading-tight font-bold tracking-[-0.02em]">Connexion ou inscription</h1>
          <p className="text-[15px] leading-relaxed text-ink-soft">
            Entrez votre e-mail : nous vous envoyons un code à {CODE_LENGTH} chiffres. Pas de mot de passe à retenir.
          </p>
        </div>
        <Field
          label="Adresse e-mail"
          type="email"
          name="email"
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
          autoFocus
          required
        />
        <Button type="submit" size="lg" state={pending ? "loading" : "idle"} disabled={email.trim() === ""}>
          Recevoir mon code
          <ArrowRight aria-hidden className="nudge" strokeWidth={2.2} />
        </Button>
        <p className="text-center text-[13px] text-ink-muted">
          Nouveau sur Boutiko ? Votre compte est créé automatiquement.
        </p>
      </form>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (code.length === CODE_LENGTH) void verify(code);
      }}
      className="flex flex-col gap-5"
    >
      <button
        type="button"
        onClick={() => {
          setStep("email");
          setError(undefined);
        }}
        className="pressable -ml-2 flex h-11 w-fit items-center gap-1.5 rounded-field px-2 text-sm font-medium text-ink-soft hover:bg-subtle hover:text-ink"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Changer d&apos;e-mail
      </button>

      <div className="flex flex-col gap-2">
        <span aria-hidden className="flex size-12 items-center justify-center rounded-2xl bg-tint text-brand">
          <Mail className="size-6" strokeWidth={1.8} />
        </span>
        <h1 className="text-[26px] leading-tight font-bold tracking-[-0.02em]">Vérifiez vos e-mails</h1>
        <p className="text-[15px] leading-relaxed text-ink-soft">
          Code envoyé à <strong className="font-semibold break-all text-ink">{email}</strong>. Pensez à regarder dans
          les spams.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="otp" className="text-sm font-medium">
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
          <p id="otp-error" className="text-[13px] text-danger">
            {error}
          </p>
        ) : null}
      </div>

      <Button
        type="submit"
        size="lg"
        state={verified ? "success" : pending ? "loading" : "idle"}
        disabled={code.length !== CODE_LENGTH}
      >
        Se connecter
      </Button>

      <div className="text-center text-sm text-ink-muted">
        {resendIn > 0 ? (
          <span>Nouveau code possible dans {resendIn} s</span>
        ) : (
          <button
            type="button"
            onClick={() => void sendCode()}
            disabled={pending}
            className="pressable h-11 rounded-field px-3 font-semibold text-brand-2 hover:bg-subtle"
          >
            Renvoyer le code
          </button>
        )}
      </div>
    </form>
  );
}

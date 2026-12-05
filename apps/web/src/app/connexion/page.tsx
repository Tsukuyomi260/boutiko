import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/ui/logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Connexion",
  robots: { index: false },
};

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[420px] flex-col px-5 pt-6 pb-8 sm:justify-center sm:pt-0">
      <Link href="/" className="mb-10 w-fit sm:mb-12">
        <Logo />
      </Link>
      <Suspense fallback={<div className="h-[340px]" aria-hidden />}>
        <LoginForm />
      </Suspense>
      <p className="mt-auto pt-10 text-center text-xs leading-relaxed text-ink-muted sm:mt-12">
        En continuant, vous acceptez les conditions d&apos;utilisation de Boutiko.
      </p>
    </main>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { LoginForm } from "./login-form";
import { LoginIntro, LoginPanel } from "./login-panel";

export const metadata: Metadata = {
  title: "Connexion",
  robots: { index: false },
};

export default function LoginPage() {
  return (
    <div className="flex min-h-dvh gap-4 p-3 lg:p-4">
      <main className="flex min-w-0 flex-1 flex-col lg:px-10 lg:pt-6 lg:pb-4">
        <Link href="/" aria-label="Boutiko, accueil" className="hidden w-fit rounded-field lg:block">
          <Logo size={34} />
        </Link>
        <LoginForm intro={<LoginIntro />} />
        <p className="mt-auto px-2.5 pt-8 pb-2 text-center text-[13px] leading-relaxed text-ink-muted lg:mt-0 lg:p-0 lg:text-left">
          En continuant, vous acceptez les conditions d&apos;utilisation.
        </p>
      </main>
      <LoginPanel />
    </div>
  );
}

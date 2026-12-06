import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { requireAdmin } from "@/lib/admin";
import { AdminNav } from "./admin-nav";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin Boutiko" }, robots: { index: false } };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <header className="sticky top-0 z-20 border-b border-line bg-white">
        <div className="mx-auto flex h-14 w-full max-w-[1200px] items-center gap-3 px-4 sm:px-6">
          <Link href="/admin" className="flex items-center gap-2">
            <Logo />
            <span className="rounded-full bg-ink px-2 py-0.5 text-[11px] font-bold tracking-wide text-white uppercase">Admin</span>
          </Link>
          <Link href="/dashboard" className="ml-auto flex items-center gap-1.5 text-[13px] font-semibold text-ink-soft hover:text-ink">
            <ArrowLeft aria-hidden className="size-4" /> Tableau de bord
          </Link>
        </div>
        <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6">
          <Suspense fallback={<div className="h-11" />}>
            <AdminNav />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-5 sm:px-6 lg:py-8">
        <Suspense fallback={<div aria-hidden className="h-[320px] rounded-panel bg-subtle" />}>
          <Gate>{children}</Gate>
        </Suspense>
      </main>
    </div>
  );
}

async function Gate({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <>{children}</>;
}

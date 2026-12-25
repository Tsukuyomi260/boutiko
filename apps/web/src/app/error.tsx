"use client";

import { ErrorScreen } from "@/components/error-screen";

export default function AppError(props: { error: unknown; retry: () => void }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas p-3.5">
      <ErrorScreen {...props} className="w-full max-w-[480px]" />
    </main>
  );
}

"use client";

import { ErrorScreen } from "@/components/error-screen";

/** Le menu reste en place : on peut changer de page ou réessayer. */
export default function DashboardError(props: { error: unknown; retry: () => void }) {
  return (
    <div className="mx-auto w-full max-w-[1360px] px-3.5 pt-3 pb-6 sm:px-6 lg:pt-[22px] lg:pr-7 lg:pl-3">
      <ErrorScreen {...props} />
    </div>
  );
}

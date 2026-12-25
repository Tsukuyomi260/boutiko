import { Bell } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { iconButtonClasses } from "@/components/ui/button";
import { getLatestNoticeAt } from "@/lib/notices";
import { NewNoticeDot } from "./new-notice-dot";

/** Cloche des notifications, avec un point vert quand il y a du nouveau. */
export function NotificationsBell({ className }: { className?: string }) {
  return (
    <Link href="/dashboard/notifications" aria-label="Notifications" className={iconButtonClasses(className)}>
      <Bell aria-hidden strokeWidth={1.8} />
      <Suspense fallback={null}>
        <Dot />
      </Suspense>
    </Link>
  );
}

async function Dot() {
  const latest = await getLatestNoticeAt();
  return latest ? <NewNoticeDot latest={latest} /> : null;
}

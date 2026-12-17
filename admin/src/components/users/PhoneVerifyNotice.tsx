"use client";

import { useAuth } from "@/lib/auth/AuthProvider";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { formatDate, formatTime } from "@/lib/utils";
import { ChevronRight, ShieldAlert } from "lucide-react";
import Link from "next/link";

/** "2026-11-20 19:16" — when an unverified account gets blocked. */
function deadlineText(deadline: string) {
  return `${formatDate(deadline)} ${formatTime(deadline)}`;
}

/**
 * A one-line reminder on the tab pages for a signed-in user whose phone isn't
 * confirmed yet; it links to /profile/edit, where the warning button inside
 * the phone field (PhoneVerifyButton) texts a code and checks it.
 */
export default function PhoneVerifyNotice({
  compact = true,
}: {
  compact?: boolean;
}) {
  const { t } = useLanguage();
  const { user } = useAuth();

  // An older stored session may not carry the flag yet; only `false` reminds.
  if (!compact || !user || user.phoneVerified !== false) return null;

  const deadline = user.phoneVerifyDeadline;
  const message = deadline
    ? t("pv.deadline", { date: deadlineText(deadline) })
    : t("pv.reminder");

  return (
    <Link
      href="/profile/edit"
      className="-mx-4 flex items-center gap-2.5 border-b border-warning/20 bg-warning-soft px-4 py-2.5 text-sm text-warning"
    >
      <ShieldAlert className="size-4 shrink-0" />
      <span className="min-w-0 grow">
        <span className="font-semibold">{t("pv.title")}</span>
        {deadline && <span className="block text-xs">{message}</span>}
      </span>
      <ChevronRight className="size-4 shrink-0" />
    </Link>
  );
}

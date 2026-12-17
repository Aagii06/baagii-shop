"use client";

import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { ConfirmProvider } from "@/components/common/Confirm";
import { ToastProvider } from "@/components/common/Toast";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";
import BrandMark from "./BrandMark";
import NotificationBell from "./NotificationBell";
import { useAuth } from "@/lib/auth/AuthProvider";
import { isActivePath, NAV_ITEMS, navItemsFor } from "./nav";
import PhoneVerifyNotice from "@/components/users/PhoneVerifyNotice";

// Tab pages get the brand header and bottom nav; pages below a tab (product
// edit, order detail, the profile menu's pages) bring their own back-button
// header instead.
const TAB_PATHS = new Set(NAV_ITEMS.map((item) => item.href));

function BottomNav({ pathname }: { pathname: string }) {
  const { role } = useAuth();
  const { t } = useLanguage();
  const items = navItemsFor(role);
  return (
    <nav aria-label={t("nav.main")} className="fixed inset-x-0 bottom-0 z-30">
      <div
        className="mx-auto grid max-w-md border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:border-x"
        style={{
          gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`,
        }}
      >
        {items.map(({ href, labelKey, icon: Icon }) => {
          const active = isActivePath(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex flex-col items-center gap-1 pb-2.5 pt-3 text-xs font-semibold transition-colors",
                active
                  ? "text-foreground"
                  : "text-muted-foreground/80 hover:text-foreground",
              )}
            >
              <Icon className="size-[22px]" strokeWidth={active ? 2.4 : 2} />
              {t(labelKey)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export default function PanelShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const { t } = useLanguage();
  const pathname = usePathname();
  const isTabPage = TAB_PATHS.has(pathname);

  return (
    <ToastProvider>
      <ConfirmProvider>
        {isTabPage && (
          <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-background/95 px-4 py-2.5 backdrop-blur">
            <Link href="/" aria-label={t("nav.dashboardLink")}>
              <BrandMark />
            </Link>
            <NotificationBell />
          </header>
        )}

        <main
          className={cn(
            "min-w-0 px-4",
            isTabPage ? "pb-[calc(6rem+env(safe-area-inset-bottom))]" : "pb-8",
          )}
        >
          {isTabPage && <PhoneVerifyNotice compact />}
          {children}
        </main>

        {isTabPage && <BottomNav pathname={pathname} />}
      </ConfirmProvider>
    </ToastProvider>
  );
}

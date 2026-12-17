"use client";

import { FullScreenLoader } from "@/components/common/States";
import PanelShell from "@/components/layout/PanelShell";
import { useAuth } from "@/lib/auth/AuthProvider";
import { canAccess } from "@/lib/auth/roles";
// Starts counting in-app navigations right away so "back" knows where the user came from.
import "@/lib/nav/goBack";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

// Client-side guard: the token lives in localStorage, so the server can't
// see it. The backend still enforces auth on every request.
export default function PanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { status, role } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "anonymous") {
      const next =
        pathname && pathname !== "/"
          ? `?next=${encodeURIComponent(pathname)}`
          : "";
      router.replace(`/login${next}`);
    }
  }, [status, pathname, router]);

  const allowed = canAccess(role, pathname ?? "/");

  // A shopper opening an admin-only page lands on the products instead.
  useEffect(() => {
    if (status === "authenticated" && !allowed) router.replace("/products");
  }, [status, allowed, router]);

  if (status !== "authenticated" || !allowed) {
    return <FullScreenLoader />;
  }

  return <PanelShell>{children}</PanelShell>;
}

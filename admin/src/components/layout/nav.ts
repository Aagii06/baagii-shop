import {
  ChartNoAxesColumn,
  Eye,
  HandCoins,
  ReceiptText,
  Square,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { canAccess, type Role } from "@/lib/auth/roles";

export interface NavItem {
  href: string;
  /** Key in the translation dictionaries. */
  labelKey: string;
  icon: LucideIcon;
  /** Only for this role (an admin finds store visits on the dashboard instead). */
  only?: Role;
}

/** Bottom tab bar. */
export const NAV_ITEMS: NavItem[] = [
  { href: "/", labelKey: "nav.dashboard", icon: ChartNoAxesColumn },
  { href: "/products", labelKey: "nav.products", icon: Square },
  { href: "/orders", labelKey: "nav.orders", icon: ReceiptText },
  { href: "/store-visits", labelKey: "nav.visits", icon: Eye, only: "shopper" },
  { href: "/store-sales", labelKey: "nav.settlements", icon: HandCoins },
  { href: "/profile", labelKey: "nav.profile", icon: UserRound },
];

/** Tabs a role may see — see `canAccess`. */
export function navItemsFor(role: Role) {
  return NAV_ITEMS.filter(
    (item) => (!item.only || item.only === role) && canAccess(role, item.href),
  );
}

export function isActivePath(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

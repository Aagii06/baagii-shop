import type { LoginUser } from "@/lib/api/auth";

export type Role = "admin" | "shopper";

/**
 * `roleNames` (from `/auth/getUserData`) containing "admin" makes an admin;
 * anyone else is a shopper, who works on their own store's products only.
 * Set `ROLES_ENABLED = false` to treat every signed-in user as an admin.
 */
const ROLES_ENABLED = true;

export function getRole(user: LoginUser | null): Role {
  if (!ROLES_ENABLED) return "admin";
  return /admin/i.test(user?.roleNames ?? "") ? "admin" : "shopper";
}

const SHOPPER_PATHS = [
  "/products",
  "/store-sales",
  "/store-visits",
  "/profile",
  "/notifications",
];

/**
 * Shoppers only get products (add, stock), their own store's settlements
 * (read-only — the backend limits it to their store), their own store's visits, their profile
 * and notifications.
 */
export function canAccess(role: Role, pathname: string) {
  if (role === "admin") return true;
  return SHOPPER_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

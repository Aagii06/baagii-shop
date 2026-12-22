import { byNewest } from "@/lib/utils";
import { apiFetch } from "./client";

/** Store tiers, highest first. Set by the shop admin only. */
export const STORE_TIERS = ["gold", "silver", "bronze", "normal"] as const;
export type StoreTier = (typeof STORE_TIERS)[number];

/** 0 for gold … 3 for normal (unknown tiers count as normal). */
export function tierRank(tier: string | undefined): number {
  const i = STORE_TIERS.indexOf(tier as StoreTier);
  return i === -1 ? STORE_TIERS.length - 1 : i;
}

/** A seller store; `logo` is a file id. */
export interface Store {
  id: number;
  name: string;
  logo: string | null;
  tier: StoreTier;
  /** Published products; stores with none are listed too. */
  productCount: number;
}

interface ApiStoresResponse {
  success: boolean;
  message: string;
  data: Store[];
}

/**
 * A store's own page: only its products. `back` is the page it was opened
 * from (path + query, e.g. "/search?q=цүнх"); its back link returns there.
 */
export function storeHref(id: number, back?: string) {
  return back
    ? `/store?id=${id}&back=${encodeURIComponent(back)}`
    : `/store?id=${id}`;
}

/** One store with its contacts — for its own page. */
export interface StoreDetail extends Store {
  phones: string[];
  emails: string[];
  addresses: string[];
  /** The store's Facebook page (https://facebook.com/…), set by its seller. */
  facebook?: string | null;
}

/**
 * `GET /store/{id}`. Falls back to the list entry (no contacts) if the
 * backend doesn't have the endpoint yet; `null` for an unknown store.
 */
export async function getStore(id: number): Promise<StoreDetail | null> {
  try {
    const res = await apiFetch<{ success: boolean; data: StoreDetail | null }>(
      `/store/${id}`,
      { method: "GET" },
    );
    if (res.data) return res.data;
  } catch {
    // older backend or unknown id — see below
  }
  const store = (await getStores()).find((s) => s.id === id);
  return store ? { ...store, phones: [], emails: [], addresses: [] } : null;
}

/** Every active store of this shop: highest tier, then most products, first. */
export async function getStores(): Promise<Store[]> {
  const res = await apiFetch<ApiStoresResponse>("/store", { method: "GET" });
  return res.data ?? [];
}

/**
 * Gold stores' products first, newest first among them; the rest keep
 * the order of `products`. Matches by store id, falling back to name.
 */
export function goldFirst<
  P extends {
    id: number;
    storeId?: number;
    brand?: string;
    updatedAt?: string;
  },
>(products: P[], stores: Store[]): P[] {
  const gold = stores.filter((s) => s.tier === "gold");
  if (gold.length === 0) return products;
  const ids = new Set(gold.map((s) => s.id));
  const names = new Set(gold.map((s) => s.name));
  const isGold = (p: P) =>
    p.storeId !== undefined
      ? ids.has(p.storeId)
      : !!p.brand && names.has(p.brand);
  const top = products.filter(isGold).sort(byNewest);
  return [...top, ...products.filter((p) => !isGold(p))];
}

/** Discount percent (0 when not on sale). */
function discountPct(p: { price: number; originalPrice?: number }): number {
  return p.originalPrice && p.originalPrice > p.price
    ? (p.originalPrice - p.price) / p.originalPrice
    : 0;
}

/**
 * Home order: on-sale products first; then by store tier (gold, silver,
 * bronze, normal); then bigger discount first; then newest first.
 */
export function saleThenTier<
  P extends {
    id: number;
    price: number;
    originalPrice?: number;
    storeId?: number;
    brand?: string;
    updatedAt?: string;
  },
>(products: P[], stores: Store[]): P[] {
  const byId = new Map(stores.map((s) => [s.id, s.tier]));
  const byName = new Map(stores.map((s) => [s.name, s.tier]));
  const rank = (p: P) =>
    tierRank(
      p.storeId !== undefined
        ? byId.get(p.storeId)
        : p.brand
          ? byName.get(p.brand)
          : undefined,
    );
  return [...products].sort((a, b) => {
    const da = discountPct(a);
    const db = discountPct(b);
    return (
      Number(db > 0) - Number(da > 0) ||
      rank(a) - rank(b) ||
      db - da ||
      byNewest(a, b)
    );
  });
}

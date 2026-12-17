import { create } from "zustand";
import type { Product } from "@/types/product";

const STORAGE_KEY = "recently_viewed";
const MAX_ITEMS = 20;

/** Just enough of a product to render a card and pick recommendations. */
export type ViewedProduct = Pick<
  Product,
  | "id"
  | "name"
  | "price"
  | "originalPrice"
  | "image"
  | "thumbnail"
  | "grid"
  | "category"
  | "categoryId"
  | "brand"
  | "brandLogo"
  | "storeId"
  | "rating"
  | "reviewCount"
  | "soldCount"
>;

interface RecentlyViewedStore {
  items: ViewedProduct[];
  loaded: boolean;
  /** Reads the list from this browser — called once on mount. */
  load: () => void;
  /** Moves the product to the front (newest first), capped at MAX_ITEMS. */
  add: (product: Product) => void;
  clear: () => void;
}

function persist(items: ViewedProduct[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // non-fatal (private mode, quota)
  }
}

// Lives only in this browser (no backend): what this visitor looked at here.
export const useRecentlyViewedStore = create<RecentlyViewedStore>(
  (set, get) => ({
    items: [],
    loaded: false,

    load: () => {
      if (get().loaded) return;
      let items: ViewedProduct[] = [];
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        const parsed = stored ? JSON.parse(stored) : [];
        if (Array.isArray(parsed)) items = parsed;
      } catch {
        // ignore
      }
      set({ items, loaded: true });
    },

    add: (p) => {
      get().load();
      const entry: ViewedProduct = {
        id: p.id,
        name: p.name,
        price: p.price,
        originalPrice: p.originalPrice,
        image: p.image,
        thumbnail: p.thumbnail,
        grid: p.grid,
        category: p.category,
        categoryId: p.categoryId,
        brand: p.brand,
        brandLogo: p.brandLogo,
        storeId: p.storeId,
        rating: p.rating,
        reviewCount: p.reviewCount,
        soldCount: p.soldCount,
      };
      const items = [entry, ...get().items.filter((x) => x.id !== p.id)].slice(
        0,
        MAX_ITEMS,
      );
      set({ items });
      persist(items);
    },

    clear: () => {
      set({ items: [] });
      persist([]);
    },
  }),
);

/**
 * Picks products for this visitor from what they viewed: products in the
 * categories (and stores) they looked at, weighted by how recently, minus the
 * ones already viewed. Falls back to nothing when there's no history.
 */
export function recommendFromHistory(
  products: Product[],
  viewed: ViewedProduct[],
  limit: number,
): Product[] {
  if (viewed.length === 0) return [];
  const viewedIds = new Set(viewed.map((v) => v.id));
  const catScore = new Map<string, number>();
  const storeScore = new Map<number, number>();
  viewed.forEach((v, i) => {
    const w = 1 / (i + 1); // the newest view counts most
    const cat = v.categoryId != null ? String(v.categoryId) : v.category;
    if (cat) catScore.set(cat, (catScore.get(cat) ?? 0) + w);
    if (v.storeId != null)
      storeScore.set(v.storeId, (storeScore.get(v.storeId) ?? 0) + w * 0.5);
  });

  return products
    .filter((p) => !viewedIds.has(p.id))
    .map((p) => {
      const cat = p.categoryId != null ? String(p.categoryId) : p.category;
      const score =
        (cat ? (catScore.get(cat) ?? 0) : 0) +
        (p.storeId != null ? (storeScore.get(p.storeId) ?? 0) : 0);
      return { p, score };
    })
    .filter((x) => x.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score || (b.p.soldCount ?? 0) - (a.p.soldCount ?? 0),
    )
    .slice(0, limit)
    .map((x) => x.p);
}

"use client";

import ProductList from "@/components/home/ProductList";
import ProductListSkeleton from "@/components/home/ProductListSkeleton";
import StoreTiles from "@/components/search/StoreTiles";
import FilterSidebar, {
  type SearchFilters,
} from "@/components/search/FilterSidebar";
import MobileFilterDrawer from "@/components/search/MobileFilterDrawer";
import PopularSearches from "@/components/search/PopularSearches";
import SortTabs, { type SortOption } from "@/components/search/SortTabs";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { useCategories } from "@/lib/categories/CategoriesProvider";
import { findCategory, findCategoryById, subtreeIds } from "@/lib/categories";
import { getProducts } from "@/lib/api/products";
import { logSearch } from "@/lib/api/search";
import { getStores, goldFirst, storeHref, type Store } from "@/lib/api/stores";
import { byNewest } from "@/lib/utils";
import type { Product } from "@/types/product";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import StoreAvatar from "@/components/ui/store-avatar";
import { fileUrl } from "@/lib/api/files";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";

const PAGE_SIZE = 20;
// Scrolling to the end loads the next PAGE_SIZE on its own this many times;
// past that a "Цааш үзэх" button takes over so the footer stays reachable.
const AUTO_PAGES = 3;
const DEFAULT_PRICE_BOUNDS: [number, number] = [0, 10_000_000];

// The product API filters by exact category id, so a category with
// subcategories expands to itself plus every category beneath it.
function resolveCategoryIds(
  list: ReturnType<typeof useCategories>["categories"],
  key: string | null,
): number[] {
  const cat = findCategory(list, key);
  return cat ? subtreeIds(cat) : [];
}

function discountPercent(p: Product): number {
  return p.originalPrice && p.originalPrice > p.price
    ? (p.originalPrice - p.price) / p.originalPrice
    : 0;
}

function computePriceBounds(products: Product[]): [number, number] {
  if (products.length === 0) return DEFAULT_PRICE_BOUNDS;
  const prices = products.map((p) => p.price);
  return [
    Math.floor(Math.min(...prices) / 1000) * 1000,
    Math.ceil(Math.max(...prices) / 1000) * 1000,
  ];
}

function SearchContent() {
  const { t } = useLanguage();
  const { categories } = useCategories();
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialCategory = searchParams.get("category");
  const initialSale = searchParams.get("sale") === "1";
  const initialSort = searchParams.get("sort");
  const query = searchParams.get("q") ?? "";
  const initialStore = searchParams.get("store") ?? "";

  const [filters, setFilters] = useState<SearchFilters>({
    categories: [],
    brands: [],
    priceRange: DEFAULT_PRICE_BOUNDS,
  });
  const [saleOnly, setSaleOnly] = useState(initialSale);
  const [sort, setSort] = useState<SortOption>(
    initialSort === "new" ? "new" : "discount",
  );
  const [page, setPage] = useState(1);

  // The last query reported to the search stats, so filter changes don't count it again.
  const loggedQuery = useRef("");

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  // Every store of the shop, so the store tiles and filter list show stores
  // with no products (or none in these results) too.
  const [allStores, setAllStores] = useState<Store[]>([]);
  const [storesLoaded, setStoresLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getStores()
      .then((rows) => !cancelled && setAllStores(rows))
      .catch(() => {})
      .finally(() => !cancelled && setStoresLoaded(true));
    return () => {
      cancelled = true;
    };
  }, []);

  // A comma-joined, sorted list of the category ids currently in play. A
  // primitive key keeps the fetch effect from re-firing on array identity
  // changes (which would loop: the effect itself calls setFilters).
  const activeCategoryKey = useMemo(
    () =>
      Array.from(new Set(filters.categories))
        .sort((a, b) => a - b)
        .join(","),
    [filters.categories],
  );

  const resolvedInitialKey = resolveCategoryIds(categories, initialCategory)
    .sort((a, b) => a - b)
    .join(",");

  useEffect(() => {
    setFilters((prev) => ({
      ...prev,
      categories: resolvedInitialKey
        ? resolvedInitialKey.split(",").map(Number)
        : [],
      brands: initialStore ? [initialStore] : [],
    }));
    setSaleOnly(initialSale);
    setPage(1);
  }, [resolvedInitialKey, initialSale, query, initialStore]);

  // Category and text search are filtered server-side by the product API;
  // everything else (store, price, sort) is applied client-side
  // below. The API filters by one category at a time, so multiple selected
  // categories mean one request each, merged and de-duplicated.
  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    const ids = activeCategoryKey
      ? activeCategoryKey.split(",").map(Number)
      : [];

    const request =
      ids.length === 0
        ? getProducts({ search: query || undefined })
        : Promise.all(
            ids.map((id) =>
              getProducts({ categoryId: id, search: query || undefined }),
            ),
          ).then((lists) => {
            const seen = new Set<number>();
            return lists.flat().filter((p) => {
              if (seen.has(p.id)) return false;
              seen.add(p.id);
              return true;
            });
          });

    request
      .then((result) => {
        if (cancelled) return;
        if (query.trim() && loggedQuery.current !== query) {
          loggedQuery.current = query;
          logSearch(query, result.length);
        }
        setProducts(result);
        setPage(1);
        setFilters((prev) => ({
          ...prev,
          priceRange: computePriceBounds(result),
        }));
      })
      .catch(() => {
        if (!cancelled) setProducts([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeCategoryKey, query]);

  const priceBounds = useMemo(() => computePriceBounds(products), [products]);

  const storeTiers = useMemo(
    () => Object.fromEntries(allStores.map((s) => [s.name, s.tier])),
    [allStores],
  );

  const counts = useMemo(() => {
    const brand: Record<string, number> = {};
    const brandLogo: Record<string, string | undefined> = {};
    for (const s of allStores) {
      brand[s.name] = 0;
      brandLogo[s.name] = s.logo ?? undefined;
    }
    for (const p of products) {
      if (!p.brand) continue;
      brand[p.brand] = (brand[p.brand] ?? 0) + 1;
      brandLogo[p.brand] ??= p.brandLogo;
    }
    return { brand, brandLogo };
  }, [products, allStores]);

  const filtered = useMemo(() => {
    let result = products.slice();

    if (saleOnly) {
      result = result.filter(
        (p) => p.originalPrice && p.originalPrice > p.price,
      );
    }
    if (filters.brands.length > 0) {
      result = result.filter(
        (p) => p.brand && filters.brands.includes(p.brand),
      );
    }
    result = result.filter(
      (p) =>
        p.price >= filters.priceRange[0] && p.price <= filters.priceRange[1],
    );

    // The picked sort wins; gold stores' products lead only where it leaves
    // a tie (newest/rating, and the not-on-sale rest of the discount sort).
    switch (sort) {
      case "new":
        return goldFirst(result.sort(byNewest), allStores);
      case "price-asc":
        return result.sort((a, b) => a.price - b.price);
      case "rating":
        return goldFirst(
          result.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0)),
          allStores,
        );
      default: {
        const onSale = result
          .filter((p) => discountPercent(p) > 0)
          .sort((a, b) => discountPercent(b) - discountPercent(a));
        const rest = result.filter((p) => discountPercent(p) <= 0);
        return [...onSale, ...goldFirst(rest, allStores)];
      }
    }
  }, [products, saleOnly, filters.brands, filters.priceRange, sort, allStores]);

  // Start over from the first PAGE_SIZE whenever the list itself changes.
  useEffect(() => {
    setPage(1);
  }, [saleOnly, filters.brands, filters.priceRange, sort]);

  const visible = filtered.slice(0, page * PAGE_SIZE);
  const hasMore = visible.length < filtered.length;
  const autoLoad = hasMore && page < AUTO_PAGES;

  // Infinite scroll: a marker under the list loads the next page once it
  // comes within 400px of the viewport.
  const sentinelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || loading || !autoLoad) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setPage((p) => p + 1);
      },
      { rootMargin: "400px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [loading, autoLoad, page]);

  const activeCategory =
    findCategory(categories, initialCategory ?? undefined) ??
    (filters.categories.length === 1
      ? findCategoryById(categories, filters.categories[0])
      : undefined);
  const priceChanged =
    filters.priceRange[0] !== priceBounds[0] ||
    filters.priceRange[1] !== priceBounds[1];

  const chips: { key: string; label: string; onRemove: () => void }[] = [
    ...filters.categories.map((id) => {
      const cat = findCategoryById(categories, id);
      return {
        key: `cat-${id}`,
        label: cat ? cat.name : String(id),
        onRemove: () =>
          setFilters((f) => ({
            ...f,
            categories: f.categories.filter((c) => c !== id),
          })),
      };
    }),
    ...filters.brands.map((brand) => ({
      key: `brand-${brand}`,
      label: brand,
      onRemove: () =>
        setFilters((f) => ({
          ...f,
          brands: f.brands.filter((b) => b !== brand),
        })),
    })),
    ...(priceChanged
      ? [
          {
            key: "price",
            label: `${filters.priceRange[0].toLocaleString(
              "mn-MN",
            )}-${filters.priceRange[1].toLocaleString("mn-MN")}₮`,
            onRemove: () =>
              setFilters((f) => ({ ...f, priceRange: priceBounds })),
          },
        ]
      : []),
  ];

  // A store tile opens that store's own page (`/store?id=`). A store the
  // list doesn't know the id of (or tapping the picked one again) falls back
  // to filtering here: its whole catalog, every other filter cleared.
  const selectStore = (store: string | undefined) => {
    const id = store ? allStores.find((s) => s.name === store)?.id : undefined;
    if (id) {
      router.push(storeHref(id, `/search${window.location.search}`));
      return;
    }
    setFilters({
      categories: [],
      brands: store ? [store] : [],
      priceRange: priceBounds,
    });
    setSaleOnly(false);
    router.push(
      store ? `/search?store=${encodeURIComponent(store)}` : "/search",
      {
        scroll: false,
      },
    );
  };

  const breadcrumbLabel = query
    ? `«${query}»`
    : activeCategory
      ? activeCategory.name
      : saleOnly
        ? t("search.breadcrumb.sale")
        : t("search.breadcrumb.allProducts");

  // Nothing picked yet (e.g. the bottom bar's "Хайх"): offer the popular searches.
  const showPopular =
    !query && !initialCategory && !initialSale && !initialStore;

  return (
    <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      {showPopular && (
        <PopularSearches
          className="mb-6"
          onPick={(term) =>
            router.push(`/search?q=${encodeURIComponent(term)}`)
          }
        />
      )}
      <div className="mb-6">
        <StoreTiles
          counts={counts}
          tiers={storeTiers}
          selected={filters.brands.length === 1 ? filters.brands[0] : undefined}
          onSelect={selectStore}
          loading={!storesLoaded || loading}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            {breadcrumbLabel}{" "}
            <span className="text-base font-normal text-muted-foreground">
              {t("search.resultsCount", { count: filtered.length })}
            </span>
          </h1>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        <FilterSidebar
          filters={filters}
          onChange={setFilters}
          priceBounds={priceBounds}
          counts={counts}
        />

        <div className="flex-1 min-w-0 space-y-5">
          <div className="flex items-center gap-3 justify-end">
            {/* The picked store, left of the sort tabs. */}
            {filters.brands.length === 1 && (
              <div className="mr-auto flex min-w-0 items-center gap-2.5">
                <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-xl border border-border bg-white">
                  <StoreAvatar
                    name={filters.brands[0]}
                    src={fileUrl(counts.brandLogo[filters.brands[0]], "icon")}
                    className="size-full object-contain"
                    initialsClassName="text-sm"
                  />
                </span>
                <h2 className="truncate text-lg font-bold text-foreground">
                  {filters.brands[0]}
                </h2>
              </div>
            )}
            <SortTabs value={sort} onChange={setSort} />
            <MobileFilterDrawer
              filters={filters}
              onChange={setFilters}
              priceBounds={priceBounds}
              counts={counts}
              activeCount={chips.length}
            />
          </div>

          {loading ? (
            <ProductListSkeleton count={PAGE_SIZE} />
          ) : (
            <ProductList products={visible} />
          )}

          {!loading && autoLoad && (
            <div ref={sentinelRef} aria-hidden className="h-px" />
          )}
          {!loading && hasMore && !autoLoad && (
            <div className="flex flex-col items-center gap-2 pt-4">
              <p className="text-sm text-muted-foreground">
                {t("search.shown", {
                  shown: visible.length,
                  total: filtered.length,
                })}
              </p>
              <Button
                variant="outline"
                size="lg"
                className="min-w-48"
                onClick={() => setPage((p) => p + 1)}
              >
                {t("search.loadMore")}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={null}>
      <SearchContent />
    </Suspense>
  );
}

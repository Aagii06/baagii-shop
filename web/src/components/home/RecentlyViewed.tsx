"use client";

import { useLanguage } from "@/lib/i18n/LanguageProvider";
import {
  recommendFromHistory,
  useRecentlyViewedStore,
} from "@/store/recentlyViewedStore";
import type { Product } from "@/types/product";
import { useEffect, useMemo } from "react";
import ProductCard from "./ProductCard";
import ProductList from "./ProductList";

const RECOMMEND_SIZE = 10;
const RECOMMEND_MOBILE_SIZE = 4;

// Home: "recently viewed" row plus "for you" picks from that history.
// Both come from this browser only and stay hidden for a first-time visitor.
export default function RecentlyViewed({ products }: { products: Product[] }) {
  const { t } = useLanguage();
  const viewed = useRecentlyViewedStore((s) => s.items);
  const load = useRecentlyViewedStore((s) => s.load);
  const clear = useRecentlyViewedStore((s) => s.clear);

  useEffect(() => {
    load();
  }, [load]);

  // Prefer the live listing (fresh price), drop products no longer listed.
  const recent = useMemo(() => {
    if (products.length === 0) return viewed;
    const live = new Map(products.map((p) => [p.id, p]));
    return viewed.map((v) => live.get(v.id)).filter((p): p is Product => !!p);
  }, [viewed, products]);

  const forYou = useMemo(
    () => recommendFromHistory(products, viewed, RECOMMEND_SIZE),
    [products, viewed],
  );

  if (recent.length === 0 && forYou.length === 0) return null;

  return (
    <>
      {recent.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {t("home.recentlyViewed.title")}
            </h2>
            <button
              type="button"
              onClick={clear}
              className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
            >
              {t("home.recentlyViewed.clear")}
            </button>
          </div>
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:gap-4 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {recent.map((p) => (
              <div key={p.id} className="w-36 shrink-0 sm:w-44 lg:w-48">
                <ProductCard product={p} />
              </div>
            ))}
          </div>
        </section>
      )}

      {forYou.length > 0 && (
        <section>
          <div className="mb-3">
            <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {t("home.forYou.title")}
            </h2>
          </div>
          <ProductList products={forYou} mobileLimit={RECOMMEND_MOBILE_SIZE} />
        </section>
      )}
    </>
  );
}

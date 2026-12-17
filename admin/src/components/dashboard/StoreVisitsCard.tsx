"use client";

import Thumb from "@/components/common/Thumb";
import { ListRowsSkeleton } from "@/components/dashboard/DashboardSkeleton";
import { Card } from "@/components/ui/card";
import { getStoreVisits, type StoreVisits } from "@/lib/api/analytics";
import type { SalesRange } from "@/lib/api/orders";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { useApi } from "@/lib/useApi";
import { cn, formatQty } from "@/lib/utils";
import { ChevronRight, Store } from "lucide-react";
import Link from "next/link";

const COLLAPSED = 5;

/** One store: logo, name, its store/product views and visitors against the period before. Opens its detail. */
export function StoreVisitRow({
  row,
  range,
  max,
}: {
  row: StoreVisits;
  range: SalesRange;
  max?: number;
}) {
  const { t } = useLanguage();
  const diff = row.visitors - row.previousVisitors;
  return (
    <li>
      <Link
        href={`/store-visits/detail?id=${row.id}&range=${range}`}
        className="block px-4 py-3 transition-colors hover:bg-muted/60"
      >
        <div className="flex items-center gap-3">
          <Thumb
            id={row.logo}
            variant="icon"
            size={36}
            className="shrink-0 rounded-full"
            fallback={
              <span className="grid size-full place-items-center bg-muted text-muted-foreground">
                <Store className="size-4" />
              </span>
            }
          />
          <span className="min-w-0 grow">
            <span className="block truncate text-[15px] font-semibold">
              {row.name}
            </span>
            <span className="block truncate text-xs text-muted-foreground">
              {t("sv.views", {
                store: formatQty(row.storeViews),
                product: formatQty(row.productViews),
              })}
            </span>
          </span>
          <span className="shrink-0 text-right">
            <span className="block font-mono text-sm font-bold">
              {formatQty(row.visitors)}
            </span>
            {diff !== 0 && (
              <span
                className={cn(
                  "block font-mono text-[11px]",
                  diff > 0 ? "text-success" : "text-destructive",
                )}
              >
                {diff > 0 ? "+" : "−"}
                {formatQty(Math.abs(diff))}
              </span>
            )}
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
        </div>
        {max != null && (
          <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-muted">
            <span
              className="block h-full rounded-full bg-primary/60"
              style={{ width: `${(row.visitors / max) * 100}%` }}
            />
          </span>
        )}
      </Link>
    </li>
  );
}

/**
 * Visitors per seller store in the given range (the backend's own count:
 * store page + its product pages, web and app). An admin sees every store,
 * busiest first; a store user sees only theirs. The card shows the top few
 * and links to /store-visits for all of them; `all` lists every store.
 */
export default function StoreVisitsCard({
  range,
  all = false,
}: {
  range: SalesRange;
  all?: boolean;
}) {
  const { t } = useLanguage();
  const { data, error } = useApi(() => getStoreVisits(range), range);
  // While a new range loads, keep showing the last one only if it's the same range.
  const shown = data && data.range === range ? data : undefined;

  if (error && !shown && !all) return null;
  const rows = shown?.rows ?? [];
  const max = Math.max(1, ...rows.map((r) => r.visitors));
  const visible = all ? rows : rows.slice(0, COLLAPSED);

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3.5">
        <h2 className="text-[15px] font-bold">{t("sv.title")}</h2>
        <span className="text-xs text-muted-foreground">{t("sv.unit")}</span>
      </div>
      {error && !shown ? (
        <p className="px-4 py-6 text-center text-sm text-muted-foreground">
          {t("common.error")}
        </p>
      ) : !shown ? (
        <ListRowsSkeleton rows={3} twoLine />
      ) : rows.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-muted-foreground">
          {t("sv.empty")}
        </p>
      ) : (
        <>
          <ul className="divide-y divide-border">
            {visible.map((r) => (
              <StoreVisitRow
                key={r.id}
                row={r}
                range={range}
                max={rows.length > 1 ? max : undefined}
              />
            ))}
          </ul>
          {!all && (
            <Link
              href={`/store-visits?range=${range}`}
              className="flex items-center justify-center gap-1 border-t border-border px-4 py-3 text-sm font-semibold text-primary-ink hover:bg-muted/60"
            >
              {rows.length > COLLAPSED
                ? t("sv.more", { n: rows.length - COLLAPSED })
                : t("sv.open")}
              <ChevronRight className="size-4" />
            </Link>
          )}
        </>
      )}
    </Card>
  );
}

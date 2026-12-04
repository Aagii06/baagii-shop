"use client";

import Thumb from "@/components/common/Thumb";
import { ListRowsSkeleton } from "@/components/dashboard/DashboardSkeleton";
import { Card } from "@/components/ui/card";
import { getStoreVisits } from "@/lib/api/analytics";
import type { SalesRange } from "@/lib/api/orders";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { useApi } from "@/lib/useApi";
import { cn, formatQty } from "@/lib/utils";
import { Store } from "lucide-react";
import { useState } from "react";

const COLLAPSED = 5;

/**
 * Visitors per seller store in the dashboard's range (the backend's own count:
 * store page + its product pages, web and app). An admin sees every store,
 * busiest first; a store user sees only theirs.
 */
export default function StoreVisitsCard({ range }: { range: SalesRange }) {
  const { t } = useLanguage();
  const { data, error } = useApi(() => getStoreVisits(range), range);
  const [expanded, setExpanded] = useState(false);
  // While a new range loads, keep showing the last one only if it's the same range.
  const shown = data && data.range === range ? data : undefined;

  if (error && !shown) return null;
  const rows = shown?.rows ?? [];
  const max = Math.max(1, ...rows.map((r) => r.visitors));
  const visible = expanded ? rows : rows.slice(0, COLLAPSED);

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3.5">
        <h2 className="text-[15px] font-bold">{t("sv.title")}</h2>
        <span className="text-xs text-muted-foreground">{t("sv.unit")}</span>
      </div>
      {!shown ? (
        <ListRowsSkeleton rows={3} twoLine />
      ) : rows.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-muted-foreground">{t("sv.empty")}</p>
      ) : (
        <>
          <ul className="divide-y divide-border">
            {visible.map((r) => {
              const diff = r.visitors - r.previousVisitors;
              return (
                <li key={r.id} className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Thumb
                      id={r.logo}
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
                      <span className="block truncate text-[15px] font-semibold">{r.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {t("sv.views", { store: formatQty(r.storeViews), product: formatQty(r.productViews) })}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block font-mono text-sm font-bold">{formatQty(r.visitors)}</span>
                      {diff !== 0 && (
                        <span
                          className={cn("block font-mono text-[11px]", diff > 0 ? "text-success" : "text-destructive")}
                        >
                          {diff > 0 ? "+" : "−"}
                          {formatQty(Math.abs(diff))}
                        </span>
                      )}
                    </span>
                  </div>
                  {rows.length > 1 && (
                    <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-muted">
                      <span
                        className="block h-full rounded-full bg-primary/60"
                        style={{ width: `${(r.visitors / max) * 100}%` }}
                      />
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          {rows.length > COLLAPSED && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="block w-full border-t border-border px-4 py-3 text-sm font-semibold text-primary-ink hover:bg-muted/60"
            >
              {expanded ? t("sv.less") : t("sv.more", { n: rows.length - COLLAPSED })}
            </button>
          )}
        </>
      )}
    </Card>
  );
}

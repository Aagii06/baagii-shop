"use client";

import StatTile from "@/components/analytics/StatTile";
import ChipTabs from "@/components/common/ChipTabs";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/common/States";
import Thumb from "@/components/common/Thumb";
import {
  ListCardSkeleton,
  SalesSectionSkeleton,
} from "@/components/dashboard/DashboardSkeleton";
import DetailHeader from "@/components/layout/DetailHeader";
import { Card } from "@/components/ui/card";
import {
  VISIT_RANGES as RANGES,
  getStoreVisitDetail,
  readVisitRange,
  type StoreVisitDetail,
} from "@/lib/api/analytics";
import type { SalesRange } from "@/lib/api/orders";
import { useAuth } from "@/lib/auth/AuthProvider";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { useApi } from "@/lib/useApi";
import { cn, formatQty } from "@/lib/utils";
import { Eye, Package, Store, Users } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

const WEEKDAYS = ["Ня", "Да", "Мя", "Лх", "Пү", "Ба", "Бя"];

/** Visitors per day; only for ranges longer than a day. */
function DailyChart({ series }: { series: StoreVisitDetail["series"] }) {
  const { t } = useLanguage();
  const points = series.map((p, i) => {
    const date = new Date(`${p.day}T00:00:00`);
    const label =
      series.length <= 7
        ? WEEKDAYS[date.getDay()]
        : `${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    return {
      ...p,
      label,
      tick: series.length <= 7 || i % 7 === 0 ? label : undefined,
    };
  });
  const max = Math.max(1, ...points.map((p) => p.visitors));
  const gap = points.length > 14 ? "gap-[3px]" : "gap-1.5";

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-bold">{t("sv.daily")}</h2>
        <span className="font-mono text-xs text-muted-foreground">
          {t("dash.unit.day")}
        </span>
      </div>
      <div className="mt-5">
        <div className={cn("flex h-28 items-end", gap)}>
          {points.map((p, i) => (
            <div
              key={p.day}
              title={`${p.day}: ${t("sv.visitorsN", { n: formatQty(p.visitors) })}, ${t("ga.viewsN", { n: formatQty(p.views) })}`}
              className={cn(
                "flex-1 rounded-t-[3px]",
                i === points.length - 1 ? "bg-primary" : "bg-primary/25",
              )}
              style={{ height: `${Math.max(4, (p.visitors / max) * 100)}%` }}
            />
          ))}
        </div>
        <div
          className={cn(
            "mt-2 flex font-mono text-[11px] text-muted-foreground",
            gap,
          )}
        >
          {points.map((p) => (
            <span
              key={p.day}
              className="min-w-0 flex-1 overflow-visible whitespace-nowrap"
            >
              {p.tick}
            </span>
          ))}
        </div>
      </div>
    </Card>
  );
}

/** The store's most viewed products in the range. */
function ProductsCard({
  products,
}: {
  products: StoreVisitDetail["products"];
}) {
  const { t } = useLanguage();
  const max = Math.max(1, ...products.map((p) => p.visitors));
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3.5">
        <h2 className="text-[15px] font-bold">{t("ga.items")}</h2>
        <span className="text-xs text-muted-foreground">{t("sv.unit")}</span>
      </div>
      {products.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-muted-foreground">
          {t("sv.noProducts")}
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {products.map((p) => (
            <li key={p.id} className="px-4 py-3">
              <div className="flex items-center gap-3">
                <Thumb
                  id={p.image}
                  variant="icon"
                  size={44}
                  className="shrink-0 rounded-xl"
                />
                <span className="min-w-0 grow">
                  <span className="block truncate text-[15px] font-semibold">
                    {p.name}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {t("ga.viewsN", { n: formatQty(p.views) })}
                    {p.ordered > 0 &&
                      ` · ${t("sv.orderedN", { n: formatQty(p.ordered) })}`}
                  </span>
                </span>
                <span className="shrink-0 font-mono text-sm font-bold">
                  {formatQty(p.visitors)}
                </span>
              </div>
              {products.length > 1 && (
                <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-primary/60"
                    style={{ width: `${(p.visitors / max) * 100}%` }}
                  />
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function DetailBody({ data }: { data: StoreVisitDetail }) {
  const { t } = useLanguage();
  const { current: cur, previous: prev } = data;
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <StatTile
            tone="brand"
            icon={Users}
            label={t("sv.visitors")}
            value={formatQty(cur.visitors)}
            now={cur.visitors}
            before={prev.visitors}
            footer={t("sv.prev", { n: formatQty(prev.visitors) })}
          />
        </div>
        <StatTile
          tone="blue"
          icon={Store}
          label={t("sv.storeViews")}
          value={formatQty(cur.storeViews)}
          now={cur.storeViews}
          before={prev.storeViews}
        />
        <StatTile
          tone="mint"
          icon={Package}
          label={t("sv.productViews")}
          value={formatQty(cur.productViews)}
          now={cur.productViews}
          before={prev.productViews}
        />
      </div>
      {data.series.length > 1 && <DailyChart series={data.series} />}
      <ProductsCard products={data.products} />
    </>
  );
}

function StoreVisitDetailPage() {
  const { t } = useLanguage();
  const params = useSearchParams();
  const id = Number(params.get("id"));
  const [range, setRange] = useState<SalesRange>(() =>
    readVisitRange(params.get("range")),
  );
  const { data, error, reload } = useApi(
    () => getStoreVisitDetail(id, range),
    `${id}:${range}`,
  );
  const shown =
    data && data.range === range && data.store.id === id ? data : undefined;
  // A shopper only has their own store, so "back" goes to their products.
  const { role } = useAuth();

  return (
    <>
      <DetailHeader
        backHref={
          role === "shopper" ? "/products" : `/store-visits?range=${range}`
        }
        title={shown?.store.name ?? data?.store.name ?? t("sv.title")}
        subtitle={t("sv.title")}
        aside={
          (shown ?? data) && (
            <Thumb
              id={(shown ?? data)!.store.logo}
              variant="icon"
              size={40}
              className="shrink-0 rounded-full"
              fallback={
                <span className="grid size-full place-items-center bg-muted text-muted-foreground">
                  <Store className="size-4" />
                </span>
              }
            />
          )
        }
      />
      <div className="-mx-4 -mt-4 border-b border-border px-4 py-4">
        <ChipTabs
          label={t("dash.range.label")}
          value={range}
          options={RANGES.map((r) => ({
            value: r,
            label: t(`dash.range.${r}`),
          }))}
          onChange={setRange}
        />
      </div>
      <div className="space-y-3 pt-4">
        {!id ? (
          <EmptyState icon={Eye} title={t("sv.notFound")} />
        ) : error && !shown ? (
          <ErrorState error={error} onRetry={reload} />
        ) : !shown ? (
          <>
            <SalesSectionSkeleton />
            <ListCardSkeleton />
          </>
        ) : (
          <DetailBody data={shown} />
        )}
      </div>
    </>
  );
}

export default function StoreVisitDetailRoute() {
  return (
    <Suspense fallback={<LoadingState variant="detail" />}>
      <StoreVisitDetailPage />
    </Suspense>
  );
}

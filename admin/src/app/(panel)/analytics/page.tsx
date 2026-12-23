"use client";

import ChipTabs from "@/components/common/ChipTabs";
import { EmptyState, ErrorState } from "@/components/common/States";
import {
  SalesSectionSkeleton,
  ListCardSkeleton,
} from "@/components/dashboard/DashboardSkeleton";
import StoreVisitsCard from "@/components/dashboard/StoreVisitsCard";
import SearchTermsCard from "@/components/analytics/SearchTermsCard";
import StatTile from "@/components/analytics/StatTile";
import DetailHeader from "@/components/layout/DetailHeader";
import { Card } from "@/components/ui/card";
import {
  getAnalytics,
  type Analytics,
  type NamedValue,
} from "@/lib/api/analytics";
import type { SalesRange } from "@/lib/api/orders";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { useApi } from "@/lib/useApi";
import { cn, formatQty } from "@/lib/utils";
import { Eye, MousePointerClick, UserPlus, Users } from "lucide-react";
import { useState } from "react";

const RANGES: SalesRange[] = ["today", "yesterday", "week", "month"];

/** "2:05" (minutes:seconds) */
function formatDuration(seconds: number) {
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const WEEKDAYS = ["Ня", "Да", "Мя", "Лх", "Пү", "Ба", "Бя"];

function TrafficChart({ data }: { data: Analytics }) {
  const { t } = useLanguage();
  const hourly = data.unit === "hour";
  const points = data.series.map((p, i) => {
    const date = new Date(p.start);
    const label = hourly
      ? `${String(date.getHours()).padStart(2, "0")}:00`
      : data.series.length <= 7
        ? WEEKDAYS[date.getDay()]
        : `${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const every = hourly ? 6 : data.series.length <= 7 ? 1 : 7;
    return { ...p, label, tick: i % every === 0 ? label : undefined };
  });
  const max = Math.max(1, ...points.map((p) => p.users));
  const gap = points.length > 14 ? "gap-[3px]" : "gap-1.5";

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-bold">{t("ga.trend")}</h2>
        <span className="font-mono text-xs text-muted-foreground">
          {t(hourly ? "dash.unit.hour" : "dash.unit.day")}
        </span>
      </div>
      <div
        role="img"
        aria-label={t("ga.trendAria", { max: formatQty(max) })}
        className="mt-5"
      >
        <div className={cn("flex h-28 items-end", gap)}>
          {points.map((p, i) => (
            <div
              key={p.start}
              title={`${p.label}: ${t("ga.usersN", { n: formatQty(p.users) })}, ${t("ga.viewsN", { n: formatQty(p.views) })}`}
              className={cn(
                "flex-1 rounded-t-[3px]",
                i === points.length - 1 ? "bg-primary" : "bg-primary/25",
              )}
              style={{ height: `${Math.max(4, (p.users / max) * 100)}%` }}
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
              key={p.start}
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

/** A ranked list with a bar under each row showing its share of the top one. */
function RankCard({
  title,
  rows,
  unit,
}: {
  title: string;
  rows: {
    key: string;
    label: string;
    sub?: string;
    value: number;
    extra?: string;
  }[];
  unit: string;
}) {
  const { t } = useLanguage();
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3.5">
        <h2 className="text-[15px] font-bold">{title}</h2>
        <span className="text-xs text-muted-foreground">{unit}</span>
      </div>
      {rows.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-muted-foreground">
          {t("ga.noData")}
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((r) => (
            <li key={r.key} className="px-4 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0">
                  <span className="block truncate text-[15px]">{r.label}</span>
                  {r.sub && (
                    <span className="block truncate font-mono text-xs text-muted-foreground">
                      {r.sub}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-mono text-sm font-bold">
                    {formatQty(r.value)}
                  </span>
                  {r.extra && (
                    <span className="block text-[11px] text-muted-foreground">
                      {r.extra}
                    </span>
                  )}
                </span>
              </div>
              <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-muted">
                <span
                  className="block h-full rounded-full bg-primary/60"
                  style={{ width: `${(r.value / max) * 100}%` }}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function AnalyticsBody({ data }: { data: Analytics }) {
  const { t } = useLanguage();
  const { current: cur, previous: prev } = data;
  // GA's own names ("Organic Search", "mobile"); translated when we know them.
  const named = (prefix: string, rows: NamedValue[]) =>
    rows.map((r) => {
      const key = `${prefix}.${r.name}`;
      const label = t(key);
      return {
        key: r.name,
        label: label === key ? r.name : label,
        value: r.value,
      };
    });

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <StatTile
          tone="brand"
          icon={Users}
          label={t("ga.users")}
          value={formatQty(cur.activeUsers)}
          now={cur.activeUsers}
          before={prev.activeUsers}
          footer={t("ga.returning", {
            n: formatQty(Math.max(0, cur.activeUsers - cur.newUsers)),
          })}
        />
        <StatTile
          tone="blue"
          icon={Eye}
          label={t("ga.views")}
          value={formatQty(cur.screenPageViews)}
          now={cur.screenPageViews}
          before={prev.screenPageViews}
        />
        <StatTile
          tone="mint"
          icon={MousePointerClick}
          label={t("ga.sessions")}
          value={formatQty(cur.sessions)}
          now={cur.sessions}
          before={prev.sessions}
          footer={t("ga.avgDuration", {
            d: formatDuration(cur.averageSessionDuration),
          })}
        />
        <StatTile
          tone="peach"
          icon={UserPlus}
          label={t("ga.newUsers")}
          value={formatQty(cur.newUsers)}
          now={cur.newUsers}
          before={prev.newUsers}
          footer={
            cur.activeUsers > 0
              ? t("ga.newShare", {
                  p: String(
                    Math.round(
                      (Math.min(cur.newUsers, cur.activeUsers) /
                        cur.activeUsers) *
                        100,
                    ),
                  ),
                })
              : undefined
          }
        />
      </div>

      <TrafficChart data={data} />

      {data.origin && (
        <RankCard
          title={t("ga.origin")}
          unit={t("ga.unit.users")}
          rows={[
            { key: "uvs", label: t("ga.origin.uvs"), value: data.origin.uvs },
            { key: "ub", label: t("ga.origin.ub"), value: data.origin.ub ?? 0 },
            { key: "ru", label: t("ga.origin.ru"), value: data.origin.ru ?? 0 },
            {
              key: "other",
              label: t("ga.origin.other"),
              value: data.origin.other,
            },
          ]}
        />
      )}

      <RankCard
        title={t("ga.channels")}
        unit={t("ga.unit.sessions")}
        rows={named("ga.ch", data.channels)}
      />
      <RankCard
        title={t("ga.items")}
        unit={t("ga.unit.viewed")}
        rows={data.items.map((i) => ({
          key: i.name,
          label: i.name,
          value: i.viewed,
          extra: t("ga.itemExtra", {
            cart: formatQty(i.addedToCart),
            bought: formatQty(i.purchased),
          }),
        }))}
      />
      <StoreVisitsCard range={data.range} />
      <SearchTermsCard range={data.range} />
      <RankCard
        title={t("ga.devices")}
        unit={t("ga.unit.users")}
        rows={named("ga.dev", data.devices)}
      />
    </>
  );
}

export default function AnalyticsPage() {
  const { t } = useLanguage();
  const [range, setRange] = useState<SalesRange>("today");
  const { data, error, reload } = useApi(() => getAnalytics(range), range);
  // While a new range loads, keep showing the last one only if it's the same range.
  const shown = data && data.range === range ? data : undefined;

  return (
    <>
      <DetailHeader
        backHref="/profile"
        title={t("ga.title")}
        aside={
          shown?.realtime != null && (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-success/10 px-2.5 py-1 text-xs font-semibold text-success">
              <span className="size-2 animate-pulse rounded-full bg-success" />
              {t("ga.realtime", { n: formatQty(shown.realtime) })}
            </span>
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
        {error && !shown ? (
          <ErrorState error={error} onRetry={reload} />
        ) : !shown ? (
          <>
            <SalesSectionSkeleton />
            <ListCardSkeleton />
          </>
        ) : shown.current.activeUsers === 0 &&
          shown.previous.activeUsers === 0 ? (
          <EmptyState
            icon={Users}
            title={t("ga.empty")}
            description={t("ga.emptyDesc")}
          />
        ) : (
          <AnalyticsBody data={shown} />
        )}
      </div>
    </>
  );
}

"use client";

import ChipTabs from "@/components/common/ChipTabs";
import { ListRowsSkeleton } from "@/components/dashboard/DashboardSkeleton";
import { Card } from "@/components/ui/card";
import { getSearchStats, type SearchTerm } from "@/lib/api/analytics";
import type { SalesRange } from "@/lib/api/orders";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { useApi } from "@/lib/useApi";
import { cn, formatQty } from "@/lib/utils";
import { ChevronDown } from "lucide-react";
import { useState } from "react";

const COLLAPSED = 10;

type Tab = "top" | "zero";

/**
 * Search terms in the range (web and app, counted by the backend): the most
 * searched ones, and those that found no product — what shoppers wanted but
 * the shop doesn't have.
 */
export default function SearchTermsCard({ range }: { range: SalesRange }) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<Tab>("top");
  const [expanded, setExpanded] = useState(false);
  const { data, error } = useApi(() => getSearchStats(range), range);
  // While a new range loads, keep showing the last one only if it's the same range.
  const shown = data && data.range === range ? data : undefined;

  if (error && !shown) return null;
  const rows: SearchTerm[] = shown ? shown[tab] : [];
  const visible = expanded ? rows : rows.slice(0, COLLAPSED);
  const max = Math.max(1, ...rows.map((r) => r.searchers));
  const diff = shown ? shown.current.searches - shown.previous.searches : 0;

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3.5">
        <h2 className="text-[15px] font-bold">{t("sq.title")}</h2>
        {shown && (
          <span className="text-right text-xs text-muted-foreground">
            {t("sq.totals", {
              searches: formatQty(shown.current.searches),
              people: formatQty(shown.current.searchers),
            })}
            {diff !== 0 && (
              <span
                className={cn(
                  "ml-1.5 font-mono",
                  diff > 0 ? "text-success" : "text-destructive",
                )}
              >
                {diff > 0 ? "+" : "−"}
                {formatQty(Math.abs(diff))}
              </span>
            )}
          </span>
        )}
      </div>
      <div className="border-b border-border px-4 py-3">
        <ChipTabs
          label={t("sq.title")}
          value={tab}
          options={[
            {
              value: "top",
              label: t("sq.top"),
              count: shown?.top.length,
            },
            {
              value: "zero",
              label: t("sq.zero"),
              count: shown?.zero.length,
              badgeClassName: "bg-destructive text-white",
            },
          ]}
          onChange={(v) => {
            setTab(v);
            setExpanded(false);
          }}
        />
      </div>
      {!shown ? (
        <ListRowsSkeleton rows={3} twoLine />
      ) : rows.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-muted-foreground">
          {t(tab === "top" ? "sq.empty" : "sq.emptyZero")}
        </p>
      ) : (
        <>
          {tab === "zero" && (
            <p className="border-b border-border bg-muted/40 px-4 py-2.5 text-xs text-muted-foreground">
              {t("sq.zeroNote")}
            </p>
          )}
          <ul className="divide-y divide-border">
            {visible.map((r, i) => (
              <li key={r.query} className="px-4 py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="flex min-w-0 items-baseline gap-2.5">
                    <span className="w-5 shrink-0 text-right font-mono text-xs text-muted-foreground">
                      {i + 1}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[15px]">
                        {r.query}
                      </span>
                      <span
                        className={cn(
                          "block truncate text-xs",
                          r.results > 0
                            ? "text-muted-foreground"
                            : "text-destructive",
                        )}
                      >
                        {r.results > 0
                          ? t("sq.found", { n: formatQty(r.results) })
                          : t("sq.notFound")}
                      </span>
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-mono text-sm font-bold">
                      {t("sq.peopleN", { n: formatQty(r.searchers) })}
                    </span>
                    {r.searches > r.searchers && (
                      <span className="block text-[11px] text-muted-foreground">
                        {t("sq.timesN", { n: formatQty(r.searches) })}
                      </span>
                    )}
                  </span>
                </div>
                {rows.length > 1 && (
                  <span className="mt-2 ml-7.5 block h-1.5 overflow-hidden rounded-full bg-muted">
                    <span
                      className={cn(
                        "block h-full rounded-full",
                        tab === "zero" ? "bg-destructive/50" : "bg-primary/60",
                      )}
                      style={{ width: `${(r.searchers / max) * 100}%` }}
                    />
                  </span>
                )}
              </li>
            ))}
          </ul>
          {rows.length > COLLAPSED && (
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              className="flex w-full cursor-pointer items-center justify-center gap-1 border-t border-border px-4 py-3 text-sm font-semibold text-primary-ink hover:bg-muted/60"
            >
              {expanded
                ? t("sv.less")
                : t("sq.more", { n: rows.length - COLLAPSED })}
              <ChevronDown
                className={cn("size-4", expanded && "rotate-180")}
              />
            </button>
          )}
        </>
      )}
    </Card>
  );
}

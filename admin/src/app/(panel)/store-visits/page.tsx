"use client";

import ChipTabs from "@/components/common/ChipTabs";
import { LoadingState } from "@/components/common/States";
import StoreVisitsCard from "@/components/dashboard/StoreVisitsCard";
import DetailHeader from "@/components/layout/DetailHeader";
import { VISIT_RANGES as RANGES, readVisitRange as readRange } from "@/lib/api/analytics";
import type { SalesRange } from "@/lib/api/orders";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

/** Every store's visitors in a range; a store opens its detail. */
function StoreVisitsPage() {
  const { t } = useLanguage();
  const params = useSearchParams();
  const [range, setRange] = useState<SalesRange>(() => readRange(params.get("range")));

  return (
    <>
      <DetailHeader backHref="/" title={t("sv.title")} />
      <div className="-mx-4 -mt-4 border-b border-border px-4 py-4">
        <ChipTabs
          label={t("dash.range.label")}
          value={range}
          options={RANGES.map((r) => ({ value: r, label: t(`dash.range.${r}`) }))}
          onChange={setRange}
        />
      </div>
      <div className="space-y-3 pt-4">
        <StoreVisitsCard range={range} all />
        <p className="px-1 text-xs text-muted-foreground">{t("sv.note")}</p>
      </div>
    </>
  );
}

export default function StoreVisitsRoute() {
  return (
    <Suspense fallback={<LoadingState variant="detail" />}>
      <StoreVisitsPage />
    </Suspense>
  );
}

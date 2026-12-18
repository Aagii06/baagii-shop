"use client";

import { getPopularSearches } from "@/lib/api/search";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { cn } from "@/lib/utils";
import { TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * "Түгээмэл хайлт": the shop's most searched terms (that find products) as
 * chips. Renders nothing until there are some. `onPick` runs the search.
 */
export default function PopularSearches({
  onPick,
  className,
}: {
  onPick: (term: string) => void;
  className?: string;
}) {
  const { t } = useLanguage();
  const [terms, setTerms] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    getPopularSearches().then((rows) => !cancelled && setTerms(rows));
    return () => {
      cancelled = true;
    };
  }, []);

  if (terms.length === 0) return null;

  return (
    <div className={cn("space-y-2", className)}>
      <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
        <TrendingUp className="size-3.5" />
        {t("search.popular")}
      </p>
      <div className="flex flex-wrap gap-2">
        {terms.map((term) => (
          <button
            key={term}
            type="button"
            // Keep the search input focused so its panel doesn't close before the click.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onPick(term)}
            className="cursor-pointer rounded-full border border-border bg-white px-3 py-1.5 text-sm text-foreground transition-colors hover:border-primary hover:text-primary"
          >
            {term}
          </button>
        ))}
      </div>
    </div>
  );
}

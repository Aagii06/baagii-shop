import { cn } from "@/lib/utils";
import { TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";

export type Tone = "brand" | "blue" | "mint" | "peach";

const TONES: Record<Tone, { card: string; icon: string; label: string }> = {
  brand: {
    card: "brand-gradient text-white border-transparent",
    icon: "bg-white/20 text-white",
    label: "text-white/80",
  },
  blue: {
    card: "bg-tint-blue border-tint-blue-ink/15 text-tint-blue-ink",
    icon: "bg-white text-tint-blue-ink",
    label: "text-tint-blue-ink/80",
  },
  mint: {
    card: "bg-tint-mint border-tint-mint-ink/15 text-tint-mint-ink",
    icon: "bg-white text-tint-mint-ink",
    label: "text-tint-mint-ink/80",
  },
  peach: {
    card: "bg-tint-peach border-tint-peach-ink/20 text-tint-peach-ink",
    icon: "bg-white text-tint-peach-ink",
    label: "text-tint-peach-ink/85",
  },
};

/** "+12.5%" against the period before; nothing when it can't be said. */
function percentDelta(now: number, before: number) {
  if (now === before || before === 0) return null;
  const diff = now - before;
  return {
    text: `${diff > 0 ? "+" : "−"}${Math.abs((diff / before) * 100).toFixed(1)}%`,
    positive: diff > 0,
  };
}

export default function StatTile({
  label,
  value,
  icon: Icon,
  tone,
  now,
  before,
  footer,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  tone: Tone;
  now?: number;
  before?: number;
  footer?: string;
}) {
  const c = TONES[tone];
  const delta =
    now != null && before != null ? percentDelta(now, before) : null;
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border p-4 shadow-card",
        c.card,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className={cn("text-sm font-medium", c.label)}>{label}</p>
        <span
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-xl shadow-sm",
            c.icon,
          )}
        >
          <Icon className="size-4" strokeWidth={2.25} />
        </span>
      </div>
      <p className="mt-3 truncate font-mono text-2xl font-bold leading-none tracking-tight">
        {value}
      </p>
      {delta && (
        <span
          className={cn(
            "mt-3 inline-flex max-w-full items-center gap-1 truncate rounded-full px-2 py-0.5 text-[11px] font-semibold",
            tone === "brand"
              ? "bg-white/20 text-white"
              : delta.positive
                ? "bg-white/70 text-success"
                : "bg-white/70 text-destructive",
          )}
        >
          {delta.positive ? (
            <TrendingUp className="size-3" />
          ) : (
            <TrendingDown className="size-3" />
          )}
          {delta.text}
        </span>
      )}
      {footer && (
        <p className={cn("mt-3 truncate text-xs font-semibold", c.label)}>
          {footer}
        </p>
      )}
    </div>
  );
}

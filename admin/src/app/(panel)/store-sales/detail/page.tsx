"use client";

import { useConfirm } from "@/components/common/Confirm";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/common/States";
import StoreLogo from "@/components/common/StoreLogo";
import Thumb from "@/components/common/Thumb";
import OrderBlock from "@/components/stores/OrderBlock";
import { useToast } from "@/components/common/Toast";
import DetailHeader from "@/components/layout/DetailHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  getStoreAccount,
  readPeriod,
  settleStore,
  type StoreSettlement,
  type StoreSoldItem,
} from "@/lib/api/storeReport";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { useApi } from "@/lib/useApi";
import { cn, formatMNT, formatWhen } from "@/lib/utils";
import {
  ChevronRight,
  CircleCheck,
  Copy,
  HandCoins,
  SearchX,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useAuth } from "@/lib/auth/AuthProvider";

/** One product line: image, name, how many orders, units and amount. */
function ItemRow({ item }: { item: StoreSoldItem }) {
  const { t } = useLanguage();
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <Thumb
        id={item.image}
        variant="icon"
        size={44}
        className="shrink-0 rounded-xl"
      />
      <span className="min-w-0 grow">
        <span className="block truncate text-[15px] font-semibold">
          {item.name}
        </span>
        <span className="mt-0.5 block text-xs text-muted-foreground">
          {item.qty < 0
            ? t("ss.returnedAfter")
            : t("ss.inOrders", { orders: item.orders })}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span
          className={cn(
            "block font-mono text-sm font-bold",
            item.qty < 0 && "text-destructive",
          )}
        >
          {t("ss.pcs", { qty: item.qty })}
        </span>
        <span
          className={cn(
            "block font-mono text-xs",
            item.qty < 0 ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {formatMNT(item.amount)}
        </span>
      </span>
    </li>
  );
}

/** One copyable line of the store's payout account. */
function CopyLine({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  const { t } = useLanguage();
  const { show } = useToast();
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      show(t("ss.copied"));
    } catch {
      show(t("common.error"), "error");
    }
  }
  return (
    <div className="flex items-center gap-3">
      <span className="min-w-0 grow">
        <span className="block text-xs text-muted-foreground">{label}</span>
        <span
          className={cn("block truncate font-semibold", mono && "font-mono")}
        >
          {value}
        </span>
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={copy}
        aria-label={`${t("ss.copy")}: ${label}`}
      >
        <Copy />
        {t("ss.copy")}
      </Button>
    </div>
  );
}

/** A past payout; tapping it opens its own page with the orders and items it covered. */
function SettlementRow({ s, href }: { s: StoreSettlement; href: string }) {
  const { t } = useLanguage();
  return (
    <li>
      <Link
        href={href}
        className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/60"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-tint-mint text-tint-mint-ink">
          <HandCoins className="size-5" />
        </span>
        <span className="min-w-0 grow">
          <span className="block text-sm font-semibold">
            {formatWhen(s.createdAt)}
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            {t("ss.historyLine", { orders: s.orders, qty: s.qty })}
            {s.note && ` · ${s.note}`}
          </span>
        </span>
        <span className="shrink-0 font-mono text-sm font-bold">
          {formatMNT(s.amount)}
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}

/**
 * `/store-sales/detail?id=5` — one seller store's account: what it has sold
 * and been paid all time, the delivered items not paid yet (by item or by
 * order) with the button that pays them all, items still on their way, and
 * past payouts. Payouts happen once a week.
 */
function StoreAccountPage() {
  const { t } = useLanguage();
  const params = useSearchParams();
  const id = Number(params.get("id"));
  // A shopper only has their own store (the list redirects here), so "back" goes to their products.
  const { role } = useAuth();
  const isAdmin = role === "admin";
  // Opened from the stores list (`from=stores`) → "back" returns there instead of the sales list.
  const fromStores = params.get("from") === "stores";
  const backHref = !isAdmin
    ? "/products"
    : fromStores
      ? "/stores"
      : `/store-sales?period=${readPeriod(params.get("period"))}`;
  const { data, error, loading, reload } = useApi(
    () => getStoreAccount(id),
    String(id),
  );
  const { run } = useToast();
  const confirm = useConfirm();
  const [view, setView] = useState<"items" | "orders">("items");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  if (!data)
    return (
      <>
        <DetailHeader backHref={backHref} title={t("nav.settlements")} />
        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : loading ? (
          <LoadingState variant="detail" />
        ) : (
          <EmptyState icon={SearchX} title={t("st.notFound")} />
        )}
      </>
    );

  async function onSettle() {
    if (!data || data.balance <= 0) return;
    const ok = await confirm({
      title: t("ss.settleTitle"),
      description: t("ss.settleDesc", {
        amount: formatMNT(data.balance),
        store: data.storeName,
      }),
      confirmLabel: t("ss.settle"),
    });
    if (!ok) return;
    setSaving(true);
    try {
      if (
        await run(
          () => settleStore(data.storeId, data.balance, note),
          t("ss.settled"),
        )
      ) {
        setNote("");
      }
      // Also after a refusal (the amount changed): show the fresh account.
      reload();
    } finally {
      setSaving(false);
    }
  }

  const unsettled = data.unsettled;

  return (
    <>
      <DetailHeader
        backHref={backHref}
        title={
          <span className="flex min-w-0 items-center gap-2">
            <StoreLogo
              id={data.logo}
              name={data.storeName}
              size={28}
              className="rounded-lg"
            />
            <span className="truncate">{data.storeName}</span>
          </span>
        }
        subtitle={t("nav.settlements")}
      />

      {/* All-time account with this store: delivered sales − paid = still owed. */}
      <Card className="p-4">
        <h2 className="text-sm font-bold">{t("ss.account")}</h2>
        <dl className="mt-3 space-y-2 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">{t("ss.totalDelivered")}</dt>
            <dd className="font-mono font-semibold">
              {formatMNT(data.allTime.delivered)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">{t("ss.totalPaid")}</dt>
            <dd className="font-mono font-semibold">
              − {formatMNT(data.settled)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-border pt-2">
            <dt className="font-bold">{t("ss.balance")}</dt>
            <dd
              className={cn(
                "font-mono text-xl font-extrabold",
                data.balance > 0 ? "text-primary-ink" : "text-foreground",
              )}
            >
              {formatMNT(data.balance)}
            </dd>
          </div>
          {data.allTime.pending > 0 && (
            <div className="flex items-center justify-between gap-3 text-xs">
              <dt className="text-muted-foreground">{t("ss.totalPending")}</dt>
              <dd className="font-mono text-muted-foreground">
                {formatMNT(data.allTime.pending)}
              </dd>
            </div>
          )}
        </dl>
      </Card>

      {/* What the next payout covers. */}
      <div className="mt-6 flex items-center justify-between gap-3">
        <h2 className="text-base font-bold">{t("ss.unsettledTitle")}</h2>
        {unsettled.items.length > 0 && (
          <div
            role="group"
            aria-label={t("ss.view")}
            className="flex rounded-full bg-muted p-1 text-sm font-semibold"
          >
            {(["items", "orders"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={cn(
                  "rounded-full px-3 py-1.5",
                  view === v ? "bg-white shadow-sm" : "text-muted-foreground",
                )}
              >
                {v === "items" ? t("ss.byItem") : t("ss.byOrder")}
              </button>
            ))}
          </div>
        )}
      </div>

      {unsettled.items.length === 0 ? (
        <div className="pt-2">
          <EmptyState
            icon={CircleCheck}
            title={t("ss.allSettled")}
            description={t("ss.allSettledHint")}
          />
        </div>
      ) : (
        <>
          <ul className="-mx-4 mt-2 divide-y divide-border border-y border-border bg-white">
            {view === "items"
              ? unsettled.items.map((item) => (
                  <ItemRow key={`${item.variantId}|${item.name}`} item={item} />
                ))
              : unsettled.orders.map((order) => (
                  <li key={order.id}>
                    <OrderBlock order={order} deliveredAt={order.deliveredAt} />
                  </li>
                ))}
            <li className="flex items-center justify-between px-4 py-3 text-sm font-bold">
              <span>{t("ss.itemsTotal")}</span>
              <span className="font-mono">{formatMNT(data.balance)}</span>
            </li>
          </ul>

          {/* Paying out is the admin's; a shopper only sees what they are owed. */}
          {isAdmin && data.balance > 0 && (
            <div className="mt-4 space-y-3">
              {/* The store's account, to copy into the bank app — nothing is sent from here. */}
              <Card className="space-y-3 p-4">
                <h3 className="text-sm font-bold">{t("ss.payTo")}</h3>
                {data.banks?.length ? (
                  <>
                    {data.banks.map((bank, i) => (
                      <div
                        key={bank.id ?? bank.account}
                        className="space-y-2 rounded-xl border border-border p-3"
                      >
                        <span className="block text-xs font-semibold text-muted-foreground">
                          {i === 0
                            ? t("st.bankMain")
                            : t("st.bankN", { n: i + 1 })}
                        </span>
                        {bank.name && (
                          <CopyLine
                            label={t("st.bankName")}
                            value={bank.name}
                          />
                        )}
                        <CopyLine
                          label={t("st.bankAccount")}
                          value={bank.account}
                          mono
                        />
                        {bank.holder && (
                          <CopyLine
                            label={t("st.bankHolder")}
                            value={bank.holder}
                          />
                        )}
                      </div>
                    ))}
                    <CopyLine
                      label={t("ss.amountToPay")}
                      value={String(Math.round(data.balance))}
                      mono
                    />
                  </>
                ) : (
                  <p className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
                    {t("ss.noBank")}
                    <Link
                      href={`/stores/edit?id=${data.storeId}`}
                      className="font-semibold text-primary-ink underline-offset-4 hover:underline"
                    >
                      {t("ss.addBank")}
                    </Link>
                  </p>
                )}
              </Card>
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t("ss.note")}
                aria-label={t("ss.note")}
                maxLength={500}
              />
              <Button
                size="lg"
                className="w-full"
                loading={saving}
                onClick={onSettle}
              >
                <HandCoins />
                {t("ss.settleAmount", { amount: formatMNT(data.balance) })}
              </Button>
            </div>
          )}
        </>
      )}

      {data.pendingItems.length > 0 && (
        <>
          <h2 className="mt-6 text-base font-bold">{t("ss.pendingTitle")}</h2>
          <p className="text-xs text-muted-foreground">{t("ss.pendingHint")}</p>
          <ul className="-mx-4 mt-2 divide-y divide-border border-y border-border bg-white opacity-80">
            {data.pendingItems.map((item) => (
              <ItemRow key={`${item.variantId}|${item.name}`} item={item} />
            ))}
          </ul>
        </>
      )}

      <h2 className="mt-6 text-base font-bold">{t("ss.history")}</h2>
      {data.settlements.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          {t("ss.noHistory")}
        </p>
      ) : (
        <ul className="-mx-4 mt-2 divide-y divide-border border-y border-border bg-white">
          {data.settlements.map((s) => (
            <SettlementRow
              key={s.id}
              s={s}
              href={`/store-sales/settlement?store=${data.storeId}&id=${s.id}&period=${readPeriod(params.get("period"))}${fromStores ? "&from=stores" : ""}`}
            />
          ))}
        </ul>
      )}
    </>
  );
}

export default function StoreAccountRoute() {
  return (
    <Suspense fallback={<LoadingState variant="detail" />}>
      <StoreAccountPage />
    </Suspense>
  );
}

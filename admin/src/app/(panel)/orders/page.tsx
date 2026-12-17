"use client";

import { atLeast, LOAD_MORE_MARGIN } from "@/components/common/LoadMore";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { useConfirm } from "@/components/common/Confirm";
import ChipTabs from "@/components/common/ChipTabs";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/common/States";
import { useToast } from "@/components/common/Toast";
import PageHeader from "@/components/layout/PageHeader";
import OrderListSkeleton from "@/components/orders/OrderListSkeleton";
import OrderStatusBadge from "@/components/orders/OrderStatusBadge";
import OverdueNotice from "@/components/orders/OverdueNotice";
import { ORDER_TONE } from "@/components/orders/orderTone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  canReturnOrder,
  getOrdersPage,
  NEXT_ORDER_ACTION,
  ORDER_STATUS_LABEL,
  orderTotal,
  setOrderStatus,
  type Order,
  type OrderStatus,
} from "@/lib/api/orders";
import { cn, formatMNT, formatPhone, formatWhen } from "@/lib/utils";
import { Phone, Plus, ReceiptText } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";

const TABS: OrderStatus[] = [
  "pending",
  "confirmed",
  "delivered",
  "returned",
  "cancelled",
];
const PAGE_SIZE = 20;

type Page = {
  key: string;
  rows: Order[];
  count: number;
  pending: number;
  error?: Error;
};

export default function OrdersPage() {
  // useSearchParams needs a Suspense boundary for the static export.
  return (
    <Suspense fallback={<LoadingState />}>
      <OrdersList />
    </Suspense>
  );
}

const cleanQuery = (value: string) =>
  value.toUpperCase().replace(/[^0-9A-Z-]/g, "");

function OrdersList() {
  const { t } = useLanguage();
  const router = useRouter();
  // ?phone= — typed in the search box, or opened from a customer's
  // "Захиалга харах" (Худалдан авагчид); any part of the number matches.
  // Letters or "-" make it an order-number search (UVS-261124-K7M3QX).
  const params = useSearchParams();
  const phone = cleanQuery(params.get("phone") ?? "");
  // ?status= — the tab, so a link (the dashboard's "pending" tile) can open
  // the list already filtered; tab clicks write it back to the URL.
  const urlStatus = params.get("status");
  const status: OrderStatus | "all" =
    urlStatus && urlStatus in ORDER_STATUS_LABEL
      ? (urlStatus as OrderStatus)
      : "all";
  const listUrl = (nextPhone: string, nextStatus: OrderStatus | "all") => {
    const qs = new URLSearchParams();
    if (nextStatus !== "all") qs.set("status", nextStatus);
    if (nextPhone) qs.set("phone", nextPhone);
    const s = qs.toString();
    return s ? `/orders?${s}` : "/orders";
  };
  const [query, setQuery] = useState(phone);
  // Follows the URL when it changes from outside (back/forward, a new link).
  const [urlPhone, setUrlPhone] = useState(phone);
  if (urlPhone !== phone) {
    setUrlPhone(phone);
    setQuery(phone);
  }
  // Typing updates the URL (and so the list) once the user pauses.
  useEffect(() => {
    if (query === phone) return;
    const timer = setTimeout(() => router.replace(listUrl(query, status)), 300);
    return () => clearTimeout(timer);
  }, [query, phone, status, router]);
  const { run } = useToast();
  const confirm = useConfirm();
  const setStatus = (next: OrderStatus | "all") =>
    router.replace(listUrl(phone, next));

  // Pages load as the list is scrolled, pending orders first (the backend
  // sorts them). `key` ties the loaded rows to the tab they were fetched
  // for, so a stale page is treated as "loading" until the new one lands.
  const key = `${status}|${phone}`;
  const filter = status === "all" ? undefined : status;
  const [page, setPage] = useState<Page | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    getOrdersPage({
      skip: 0,
      take: PAGE_SIZE,
      status: filter,
      phone: phone || undefined,
    }).then(
      (result) => {
        if (cancelled) return;
        setMoreFailed(false);
        setPage({ key, ...result });
      },
      (error: unknown) => {
        if (cancelled) return;
        setPage({
          key,
          rows: [],
          count: 0,
          pending: 0,
          error: error instanceof Error ? error : new Error(String(error)),
        });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [key, version, filter, phone]);

  const ready = page?.key === key;
  const rows = ready ? page.rows : [];
  const hasMore = ready && !page.error && page.rows.length < page.count;
  const reload = () => setVersion((v) => v + 1);

  const loadMore = useCallback(async () => {
    if (
      !page ||
      page.key !== key ||
      loadingMore ||
      page.rows.length >= page.count
    )
      return;
    setLoadingMore(true);
    setMoreFailed(false);
    try {
      const result = await atLeast(
        getOrdersPage({
          skip: page.rows.length,
          take: PAGE_SIZE,
          status: filter,
          phone: phone || undefined,
        }),
      );
      setPage((prev) =>
        prev && prev.key === key
          ? {
              ...prev,
              count: result.count,
              pending: result.pending,
              rows: [
                ...prev.rows,
                ...result.rows.filter(
                  (r) => !prev.rows.some((o) => o.id === r.id),
                ),
              ],
            }
          : prev,
      );
    } catch {
      setMoreFailed(true);
    } finally {
      setLoadingMore(false);
    }
  }, [page, key, loadingMore, filter, phone]);

  // Loads the next page once the bottom of the list nears the screen. A
  // failed page stops the loop; "try again" retries it.
  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasMore || moreFailed) return;
    const observer = new IntersectionObserver(
      (entries) => entries[0]?.isIntersecting && loadMore(),
      {
        rootMargin: LOAD_MORE_MARGIN,
      },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, moreFailed, loadMore]);

  // The order whose status change is in flight, and to which status — its button spins.
  const [busy, setBusy] = useState<{ id: number; to: OrderStatus } | null>(
    null,
  );

  async function changeStatus(id: number, to: OrderStatus, success: string) {
    setBusy({ id, to });
    try {
      if (await run(() => setOrderStatus(id, to), success)) reload();
    } finally {
      setBusy(null);
    }
  }

  // Every step asks first: confirming / delivering here, returning below.
  async function askStatus(
    order: Order,
    to: "confirmed" | "delivered",
    success: string,
  ) {
    const ok = await confirm({
      title: t(
        to === "confirmed"
          ? "orders.confirmAskTitle"
          : "orders.deliverAskTitle",
        { id: order.orderNumber },
      ),
      description: t(
        to === "confirmed" ? "orders.confirmAskDesc" : "orders.deliverAskDesc",
      ),
      confirmLabel: NEXT_ORDER_ACTION[order.status]?.label,
    });
    if (ok) changeStatus(order.id, to, success);
  }

  async function returnOrder(order: Order) {
    const ok = await confirm({
      title: t("orders.returnTitle", { id: order.orderNumber }),
      description: order.paidAt
        ? t("orders.returnPaidDesc")
        : t("orders.returnDesc"),
      confirmLabel: t("orders.return"),
      tone: "danger",
    });
    if (ok) changeStatus(order.id, "returned", t("orders.returned"));
  }

  return (
    <>
      <PageHeader
        title={t("orders.title")}
        hideTitle
        aside={
          <div className="flex grow items-center justify-between gap-3">
            {ready && !page.error && (
              <span className="shrink-0 text-lg font-bold">
                {t("orders.count", { count: page.count })}
              </span>
            )}
            <Button asChild size="sm" className="ml-auto px-4">
              <Link href="/orders/new">
                <Plus />
                {t("common.add")}
              </Link>
            </Button>
          </div>
        }
      >
        <ChipTabs
          label={t("orders.status")}
          value={status}
          onChange={setStatus}
          options={[
            { value: "all" as const, label: t("common.all") },
            ...TABS.map((s) => ({
              value: s,
              label: ORDER_STATUS_LABEL[s],
              count: s === "pending" ? page?.pending : undefined,
              idleClassName: ORDER_TONE[s].soft,
              activeClassName: ORDER_TONE[s].solid,
              badgeClassName: "bg-warning text-white",
            })),
          ]}
        />
        <div className="relative mt-3">
          <Phone
            className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            maxLength={20}
            className="pl-11 font-mono"
            value={query}
            onChange={(e) => setQuery(cleanQuery(e.target.value))}
            placeholder={t("orders.phoneSearch")}
            aria-label={t("orders.phoneSearch")}
          />
        </div>
      </PageHeader>

      {!ready ? (
        <OrderListSkeleton />
      ) : page.error ? (
        <div className="pt-4">
          <ErrorState error={page.error} onRetry={reload} />
        </div>
      ) : rows.length === 0 ? (
        <div className="pt-4">
          <EmptyState
            icon={ReceiptText}
            title={
              phone
                ? t("orders.noneForPhone", {
                    phone: /^\d+$/.test(phone) ? formatPhone(phone) : phone,
                  })
                : status === "all"
                  ? t("orders.empty")
                  : t("orders.noneInStatus", {
                      status: ORDER_STATUS_LABEL[status],
                    })
            }
          />
        </div>
      ) : (
        <>
          <ul className="-mx-4 divide-y divide-border border-b border-border bg-white">
            {rows.map((order) => (
              <li key={order.id} className="px-4 py-4">
                <Link
                  href={`/orders/${order.id}`}
                  className="flex items-start justify-between gap-3"
                >
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <span className="font-mono text-sm text-muted-foreground">
                        {order.orderNumber}
                      </span>
                      <OrderStatusBadge status={order.status} />
                    </span>
                    <span className="mt-1.5 flex min-w-0 items-baseline gap-2">
                      <span className="truncate text-[15px] font-bold">
                        {order.customer.name}
                      </span>
                      {/* The buyer's number, unless the name already is it. */}
                      {order.customer.phone &&
                        order.customer.phone !== order.customer.name && (
                          <span className="flex shrink-0 items-center gap-1 font-mono text-sm text-muted-foreground">
                            <Phone className="size-3.5" aria-hidden />
                            {formatPhone(order.customer.phone)}
                          </span>
                        )}
                    </span>
                    <span className="mt-0.5 block text-sm text-muted-foreground">
                      {formatWhen(order.createdAt)} ·{" "}
                      {t("orders.itemsCount", { count: order.items.length })}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-[15px] font-bold">
                    {formatMNT(orderTotal(order))}
                  </span>
                </Link>

                <OverdueNotice
                  order={order}
                  onCancelled={reload}
                  className="mt-3"
                />

                {canReturnOrder(order) && (
                  <div
                    className={cn(
                      "mt-3 grid gap-3",
                      order.status !== "delivered" && "grid-cols-2",
                    )}
                  >
                    {order.status === "pending" && (
                      <Button
                        variant="ghost"
                        className={cn("h-10", ORDER_TONE.confirmed.solid)}
                        loading={
                          busy?.id === order.id && busy.to === "confirmed"
                        }
                        disabled={busy?.id === order.id}
                        onClick={() =>
                          askStatus(order, "confirmed", t("orders.confirmed"))
                        }
                      >
                        {t("orders.confirm")}
                      </Button>
                    )}
                    {order.status === "confirmed" && (
                      <Button
                        variant="ghost"
                        className={cn("h-10", ORDER_TONE.delivered.solid)}
                        loading={
                          busy?.id === order.id && busy.to === "delivered"
                        }
                        disabled={busy?.id === order.id}
                        onClick={() =>
                          askStatus(
                            order,
                            "delivered",
                            t("orders.statusUpdated"),
                          )
                        }
                      >
                        {t("orders.deliver")}
                      </Button>
                    )}
                    <Button
                      variant="danger"
                      className="h-10"
                      loading={busy?.id === order.id && busy.to === "returned"}
                      disabled={busy?.id === order.id}
                      onClick={() => returnOrder(order)}
                    >
                      {t("orders.return")}
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>

          {hasMore && (
            <div ref={sentinel}>
              {moreFailed ? (
                <Button
                  variant="outline"
                  className="mt-4 w-full"
                  loading={loadingMore}
                  onClick={loadMore}
                >
                  {t("common.retry")}
                </Button>
              ) : (
                <OrderListSkeleton rows={2} />
              )}
            </div>
          )}
        </>
      )}
    </>
  );
}

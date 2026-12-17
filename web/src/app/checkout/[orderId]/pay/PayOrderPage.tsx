"use client";

import PaymentForm from "@/components/checkout/PaymentForm";
import PayDeadlineNotice from "@/components/orders/PayDeadlineNotice";
import QpayPanel from "@/components/checkout/QpayPanel";
import { getPaymentMethods, type PaymentMethods } from "@/lib/api/payment";
import { Button } from "@/components/ui/button";
import { payOrder } from "@/lib/api/orders";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { formatMNT } from "@/lib/utils";
import { useOrderStore } from "@/store/orderStore";
import PageLoader from "@/components/ui/page-loader";
import type { Order, PaymentMethod } from "@/types/order";
import Link from "next/link";
import { useRouteId } from "@/lib/useRouteId";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

export default function PayOrderPage() {
  const { t } = useLanguage();
  const orderId = useRouteId("orderId", 1);
  const router = useRouter();
  const replaceOrder = useOrderStore((s) => s.replaceOrder);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [methods, setMethods] = useState<PaymentMethods | null>(null);
  const [qpayOpen, setQpayOpen] = useState(false);

  useEffect(() => {
    getPaymentMethods()
      .then(setMethods)
      .catch(() => setMethods({ bank: null, qpay: false }));
  }, []);

  const handleQpayPaid = useCallback(
    (paid: Order) => {
      replaceOrder(paid);
      router.push(`/orders/${paid.id}`);
    },
    [replaceOrder, router],
  );

  const ordersLoaded = useOrderStore((s) => s.loaded);
  const order = useOrderStore((s) =>
    s.orders.find((order) => order.id === orderId),
  );

  const handlePay = async (method: PaymentMethod) => {
    if (!order) return;
    if (method === "qpay") return setQpayOpen(true);

    setIsSubmitting(true);
    setError(null);
    try {
      replaceOrder(await payOrder(order.id, method));
      router.push(`/orders/${order.id}`);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : t("cart.error.generic"),
      );
      setIsSubmitting(false);
    }
  };

  if (!ordersLoaded || (order && !methods)) {
    return <PageLoader />;
  }

  if (!order) {
    return (
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <h1 className="text-2xl font-bold text-foreground mb-2">
          {t("checkout.payment.notFound.title")}
        </h1>
        <Button asChild>
          <Link href="/orders">{t("checkout.payment.notFound.cta")}</Link>
        </Button>
      </div>
    );
  }

  if (order.status === "cancelled" || order.status === "returned") {
    return (
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <h1 className="text-2xl font-bold text-foreground mb-2">
          {t(`checkout.payment.${order.status}.title`)}
        </h1>
        <p className="text-muted-foreground mb-6">
          {t(`checkout.payment.${order.status}.desc`, { id: order.id })}
        </p>
        <Button asChild>
          <Link href={`/orders/${order.id}`}>
            {t("checkout.payment.alreadyPaid.cta")}
          </Link>
        </Button>
      </div>
    );
  }

  if (order.status === "confirmed") {
    return (
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <h1 className="text-2xl font-bold text-foreground mb-2">
          {t("checkout.payment.alreadyPaid.title")}
        </h1>
        <p className="text-muted-foreground mb-6">
          {t("checkout.payment.alreadyPaid.desc", { id: order.id })}
        </p>
        <Button asChild>
          <Link href={`/orders/${order.id}`}>
            {t("checkout.payment.alreadyPaid.cta")}
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="grid lg:grid-cols-3 gap-6 lg:gap-8">
        <div className="lg:col-span-2">
          {/* Warn before paying: unpaid orders are cancelled automatically. */}
          <PayDeadlineNotice
            deadline={order.payDeadline}
            hours={order.unpaidCancelHours}
            className="mb-4"
          />
          {qpayOpen ? (
            <QpayPanel
              orderId={order.id}
              onPaid={handleQpayPaid}
              onBack={() => setQpayOpen(false)}
            />
          ) : (
            <PaymentForm
              total={order.total}
              shippingInfo={order.shippingInfo}
              methods={methods!}
              onSubmit={handlePay}
              isSubmitting={isSubmitting}
            />
          )}
          {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
        </div>

        <div className="lg:col-span-1">
          <div className="lg:sticky lg:top-24 rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4">
            <h2 className="text-lg font-semibold text-foreground">
              {t("checkout.summary.title")}
            </h2>

            <div className="space-y-3">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="flex justify-between gap-3 text-sm"
                >
                  <span className="text-muted-foreground line-clamp-1">
                    {item.name}
                    <span className="text-xs"> × {item.quantity}</span>
                  </span>
                  <span className="font-medium shrink-0">
                    {formatMNT(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2 pt-3 border-t border-border">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">
                  {t("cart.summary.subtotal")}
                </span>
                <span className="font-medium">{formatMNT(order.subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">
                  {t("cart.summary.shipping")}
                </span>
                <span className="font-medium">
                  {order.shipping === 0
                    ? t("cart.summary.free")
                    : formatMNT(order.shipping)}
                </span>
              </div>
              {order.coupon > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">
                    {t("cart.summary.couponGeneric")}
                  </span>
                  <span className="font-medium text-emerald-600">
                    -{formatMNT(order.coupon)}
                  </span>
                </div>
              )}
            </div>

            <div className="flex justify-between items-center pt-3 border-t border-border">
              <span className="font-semibold text-foreground">
                {t("checkout.summary.payable")}
              </span>
              <span className="text-xl font-bold text-primary">
                {formatMNT(order.total)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

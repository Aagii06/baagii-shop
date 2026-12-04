"use client";

import { useToast } from "@/components/common/Toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { sendVerifyPhoneOtp, verifyPhone } from "@/lib/api/auth";
import { useAuth } from "@/lib/auth/AuthProvider";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { formatPhone } from "@/lib/utils";
import { Loader2, ShieldAlert, Smartphone } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

const RESEND_SECONDS = 60;

/**
 * A warning button inside the signed-in user's phone field (the field needs
 * `pr-14`) while their number is unconfirmed. A tap texts a code to it and
 * opens a sheet to type the code in. The sheet is portalled to <body>: its
 * own <form> must not sit inside the profile form.
 */
export default function PhoneVerifyButton() {
  const { t } = useLanguage();
  const { user, setUser } = useAuth();
  const { run } = useToast();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const codeErrorId = useId();
  const [code, setCode] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(
      () => setCooldown((n) => Math.max(0, n - 1)),
      1000,
    );
    return () => clearTimeout(timer);
  }, [cooldown]);

  // An older stored session may not carry the flag yet; only `false` shows it.
  if (!user || user.phoneVerified !== false) return null;

  const phone = user.phone ?? user.userName;
  const codeError =
    submitted && !code.trim() ? t("profile.codeRequired") : undefined;

  async function onSend() {
    // A code sent a moment ago is still good: just reopen the sheet.
    if (cooldown > 0) {
      dialogRef.current?.showModal();
      return requestAnimationFrame(() => codeRef.current?.focus());
    }
    setSending(true);
    const sent = await run(() => sendVerifyPhoneOtp(), t("profile.codeSent"));
    setSending(false);
    if (!sent) return;
    setCooldown(RESEND_SECONDS);
    setCode("");
    setSubmitted(false);
    if (!dialogRef.current?.open) dialogRef.current?.showModal();
    requestAnimationFrame(() => codeRef.current?.focus());
  }

  async function onVerify(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // React events still bubble through the portal into the profile form.
    e.stopPropagation();
    setSubmitted(true);
    if (!code.trim()) return codeRef.current?.focus();
    setVerifying(true);
    const verified = await run(async () => {
      const next = await verifyPhone(code.trim());
      setUser(next);
    }, t("pv.verified"));
    setVerifying(false);
    if (verified) dialogRef.current?.close();
  }

  return (
    <>
      <button
        type="button"
        onClick={onSend}
        disabled={sending}
        aria-label={t("pv.title")}
        title={t("pv.title")}
        className="absolute right-1.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-warning-soft text-warning transition-colors hover:bg-warning/20 disabled:opacity-60"
      >
        {sending ? (
          <Loader2 className="size-5 animate-spin" />
        ) : (
          <ShieldAlert className="size-5" />
        )}
      </button>

      {createPortal(
        <dialog
          ref={dialogRef}
          aria-labelledby={titleId}
          // A tap on the backdrop lands on the dialog itself, not its content.
          onClick={(e) => {
            if (e.target === e.currentTarget) e.currentTarget.close();
          }}
          className="inset-x-0 bottom-0 top-auto mx-auto mb-0 mt-auto w-full max-w-md rounded-t-3xl bg-white p-0 text-foreground shadow-soft outline-none transition duration-200 ease-out backdrop:bg-black/40 starting:open:translate-y-8 starting:open:opacity-0"
        >
          <form
            onSubmit={onVerify}
            noValidate
            className="px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3"
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border" />
            <span className="mx-auto grid size-12 place-items-center rounded-full bg-primary-soft text-primary-ink">
              <Smartphone className="size-5" />
            </span>
            <h2 id={titleId} className="mt-4 text-center text-[17px] font-bold">
              {t("pv.title")}
            </h2>
            <p className="mt-1.5 text-center text-sm text-muted-foreground">
              {t("pv.body", { phone: formatPhone(phone) })}
            </p>
            <div className="mt-5">
              <Input
                ref={codeRef}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                className="text-center font-mono tracking-[0.4em]"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                aria-label={t("profile.code")}
                aria-invalid={Boolean(codeError)}
                aria-describedby={codeError ? codeErrorId : undefined}
              />
              {codeError && (
                <p id={codeErrorId} className="mt-1.5 text-sm text-destructive">
                  {codeError}
                </p>
              )}
            </div>
            <button
              type="button"
              className="mt-3 text-sm font-semibold text-primary-ink hover:underline disabled:opacity-50"
              disabled={sending || cooldown > 0}
              onClick={onSend}
            >
              {t("profile.resendCode")}
              {cooldown > 0 && ` (${cooldown})`}
            </button>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => dialogRef.current?.close()}
              >
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={verifying}>
                {verifying && <Loader2 className="animate-spin" />}
                {t("profile.confirm")}
              </Button>
            </div>
          </form>
        </dialog>,
        document.body,
      )}
    </>
  );
}

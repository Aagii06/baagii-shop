"use client";

import { useId } from "react";
import { ClipboardPaste, ExternalLink, Facebook } from "lucide-react";

import { useLanguage } from "@/lib/i18n/LanguageProvider";
import Field from "@/components/common/Field";
import { useToast } from "@/components/common/Toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cleanFacebook } from "@/lib/api/stores";

/** The problem with a typed Facebook link, if any (empty is fine). */
export function facebookProblem(
  value: string,
  t: (key: string) => string,
): string | undefined {
  return cleanFacebook(value) === undefined
    ? t("st.facebookInvalid")
    : undefined;
}

/**
 * The store's Facebook page link: paste it in (or tap «Paste»), with a link
 * to open it and check it's the right page. Red border while it's invalid.
 */
export default function FacebookField({
  value,
  onChange,
  showError,
}: {
  value: string;
  onChange: (value: string) => void;
  /** Show the error before the field is left, e.g. after a save attempt. */
  showError?: boolean;
}) {
  const { t } = useLanguage();
  const { show } = useToast();
  const errorId = useId();
  const problem = facebookProblem(value, t);
  const error = value.trim() && (showError ?? true) ? problem : undefined;
  const url = cleanFacebook(value);

  async function paste() {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) onChange(text.trim());
    } catch {
      show(t("st.pasteFailed"), "error");
    }
  }

  return (
    <Field
      label={t("st.facebook")}
      hint={t("st.facebookHint")}
      error={error}
      errorId={errorId}
    >
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 grow">
          <Facebook
            aria-hidden
            className="pointer-events-none absolute left-4 top-1/2 size-4.5 -translate-y-1/2 text-[#1877F2]"
          />
          <Input
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={t("st.facebook")}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            className="pl-11"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="shrink-0"
          onClick={paste}
          aria-label={t("st.paste")}
          title={t("st.paste")}
        >
          <ClipboardPaste />
        </Button>
        {url && (
          <Button
            asChild
            variant="outline"
            size="icon"
            className="shrink-0"
          >
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("st.facebookOpen")}
              title={t("st.facebookOpen")}
            >
              <ExternalLink />
            </a>
          </Button>
        )}
      </div>
    </Field>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Facebook } from "lucide-react";

import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { useConfirm } from "@/components/common/Confirm";
import { useToast } from "@/components/common/Toast";
import FacebookField, {
  facebookProblem,
} from "@/components/stores/FacebookField";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cleanFacebook, getStore, saveOwnFacebook } from "@/lib/api/stores";

/**
 * On a shopper's profile: their store's Facebook page link, which the shop's
 * store page shows as a button. Confirm before saving, toast after.
 */
export default function OwnFacebookCard({ storeId }: { storeId: number }) {
  const { t } = useLanguage();
  const { run } = useToast();
  const confirm = useConfirm();
  // The saved link; `undefined` while loading.
  const [saved, setSaved] = useState<string | null | undefined>(undefined);
  const [value, setValue] = useState("");
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let live = true;
    getStore(storeId)
      .then((s) => {
        if (!live) return;
        setSaved(s?.facebook ?? null);
        setValue(s?.facebook ?? "");
      })
      .catch(() => live && setSaved(null));
    return () => {
      live = false;
    };
  }, [storeId]);

  const next = cleanFacebook(value);
  const dirty = saved !== undefined && (next ?? null) !== (saved ?? null);

  async function onSave() {
    setTried(true);
    if (facebookProblem(value, t)) return;
    const removing = next === null;
    const ok = await confirm({
      title: t(removing ? "st.facebookRemoveTitle" : "st.facebookSaveTitle"),
      description: t(
        removing ? "st.facebookRemoveDesc" : "st.facebookSaveDesc",
      ),
      confirmLabel: t("common.save"),
      tone: removing ? "danger" : "default",
    });
    if (!ok) return;
    setSaving(true);
    try {
      const done = await run(
        () => saveOwnFacebook(next ?? null),
        t("common.saved"),
      );
      if (done) {
        setSaved(next ?? null);
        setValue(next ?? "");
        setTried(false);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="space-y-3 p-4">
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#1877F2]/10 text-[#1877F2] ring-1 ring-inset ring-[#1877F2]/20">
          <Facebook className="size-5" />
        </span>
        <span className="min-w-0 grow">
          <span className="block truncate text-[15px] font-bold">
            {t("st.facebook")}
          </span>
          <span className="block truncate text-sm text-muted-foreground">
            {t("st.facebookSaveDesc")}
          </span>
        </span>
      </div>
      {saved === undefined ? (
        <div className="h-12 animate-pulse rounded-full bg-muted" />
      ) : (
        <FacebookField
          value={value}
          onChange={setValue}
          showError={tried || undefined}
        />
      )}
      <Button
        className="w-full"
        disabled={!dirty || saving}
        loading={saving}
        onClick={onSave}
      >
        {t("common.save")}
      </Button>
    </Card>
  );
}

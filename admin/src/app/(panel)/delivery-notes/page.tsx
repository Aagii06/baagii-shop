"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { useAuth } from "@/lib/auth/AuthProvider";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/common/States";
import DetailHeader from "@/components/layout/DetailHeader";
import Field from "@/components/common/Field";
import { useConfirm } from "@/components/common/Confirm";
import { useToast } from "@/components/common/Toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  createDoNote,
  deleteDoNote,
  getDoNotes,
  updateDoNote,
  type DoNote,
} from "@/lib/api/doNotes";
import { useApi } from "@/lib/useApi";
import { formatDate } from "@/lib/utils";

/** `null`: adding a new note. */
type Editing = DoNote | null | undefined;

export default function DeliveryNotesPage() {
  const { t } = useLanguage();
  const { role } = useAuth();
  const canEdit = role === "admin";
  const confirm = useConfirm();
  const toast = useToast();
  const { data, error, reload } = useApi(getDoNotes);
  const [editing, setEditing] = useState<Editing>(undefined);

  async function remove(note: DoNote) {
    const ok = await confirm({
      title: t("notes.deleteTitle"),
      description: `${note.name}. ${t("common.irreversible")}`,
      confirmLabel: t("common.delete"),
      tone: "danger",
    });
    if (!ok) return;
    if (await toast.run(() => deleteDoNote(note.id), t("notes.deleted")))
      reload();
  }

  return (
    <>
      <DetailHeader
        backHref="/profile"
        title={t("profile.notes")}
        aside={
          canEdit ? (
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="flex shrink-0 items-center gap-1 rounded-full bg-primary-soft px-3.5 py-2 text-sm font-bold text-primary-ink transition-colors hover:bg-primary/15"
            >
              <Plus className="size-4" strokeWidth={2.6} />
              {t("common.add")}
            </button>
          ) : (
            data && (
              <span className="shrink-0 font-mono text-sm text-muted-foreground">
                {data.length}
              </span>
            )
          )
        }
      />
      <p className="-mx-4 -mt-4 border-b border-border px-4 py-4 text-sm text-muted-foreground">
        {t("notes.desc")}
      </p>

      {error && !data ? (
        <div className="pt-4">
          <ErrorState error={error} onRetry={reload} />
        </div>
      ) : !data ? (
        <LoadingState />
      ) : data.length === 0 ? (
        <div className="pt-4">
          <EmptyState title={t("notes.empty")} />
        </div>
      ) : (
        <ul className="-mx-4 divide-y divide-border border-b border-border bg-white">
          {data.map((note) => (
            <li key={note.id} className="flex items-start gap-2 px-4 py-3.5">
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="min-w-0 text-[15px] font-semibold">
                    {note.name}
                  </p>
                  <span className="shrink-0 font-mono text-xs text-muted-foreground">
                    {formatDate(note.createdAt)}
                  </span>
                </div>
                {note.description && (
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {note.description}
                  </p>
                )}
              </div>
              {canEdit && (
                <div className="-my-1 -mr-2 flex shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditing(note)}
                    aria-label={`${t("common.edit")}: ${note.name}`}
                    className="grid size-10 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-primary-ink"
                  >
                    <Pencil className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(note)}
                    aria-label={`${t("common.delete")}: ${note.name}`}
                    className="grid size-10 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {editing !== undefined && (
        <NoteSheet
          note={editing}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            reload();
          }}
        />
      )}
    </>
  );
}

/** Bottom sheet that adds a note (`note` null) or edits one. */
function NoteSheet({
  note,
  onClose,
  onSaved,
}: {
  note: DoNote | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useLanguage();
  const toast = useToast();
  const titleId = useId();
  const errorId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(note?.name ?? "");
  const [description, setDescription] = useState(note?.description ?? "");
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const dirty =
    name !== (note?.name ?? "") || description !== (note?.description ?? "");

  useEffect(() => {
    dialogRef.current?.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!dirty || saving) return;
    const input = {
      name: name.trim(),
      description: description.trim() || null,
    };
    if (!input.name) return setError(t("notes.nameRequired"));
    setSaving(true);
    const ok = await toast.run(
      () => (note ? updateDoNote(note.id, input) : createDoNote(input)),
      note ? t("common.saved") : t("notes.added"),
    );
    setSaving(false);
    if (ok) onSaved();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // A tap on the backdrop lands on the dialog itself, not its content.
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="inset-x-0 bottom-0 top-auto mx-auto mb-0 mt-auto max-h-[90dvh] w-full max-w-md overflow-hidden rounded-t-3xl bg-white p-0 text-foreground shadow-soft outline-none transition duration-200 ease-out backdrop:bg-black/40 starting:open:translate-y-8 starting:open:opacity-0"
    >
      <form
        onSubmit={save}
        noValidate
        className="flex max-h-[90dvh] flex-col pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3"
      >
        <div className="mx-auto mb-4 h-1 w-10 shrink-0 rounded-full bg-border" />
        <h2 id={titleId} className="px-5 text-lg font-bold">
          {note ? t("notes.editTitle") : t("notes.addTitle")}
        </h2>

        <div className="mt-4 min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pb-1">
          <Field label={t("notes.name")} error={error} errorId={errorId}>
            <Input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(undefined);
              }}
              placeholder={t("notes.name")}
              maxLength={255}
              autoFocus={!note}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? errorId : undefined}
            />
          </Field>
          <Field label={t("notes.description")}>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t("notes.description")}
              maxLength={255}
            />
          </Field>
        </div>

        <div className="grid shrink-0 grid-cols-2 gap-2 px-5 pt-3">
          <Button
            type="button"
            variant="outline"
            className="h-12"
            onClick={onClose}
          >
            {t("common.cancel")}
          </Button>
          <Button type="submit" className="h-12" disabled={!dirty || saving}>
            {t("common.save")}
          </Button>
        </div>
      </form>
    </dialog>
  );
}

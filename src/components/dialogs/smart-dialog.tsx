"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useLibrary } from "@/hooks/use-library";
import { deleteSmartCollection, describeRules, saveSmartCollection, SMART_PRESETS } from "@/lib/smart";
import type { SmartRules } from "@/lib/types";
import { UNSORTED_ID } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useUI } from "@/state/ui";
import { CollectionGlyph } from "@/components/collections/collection-icon";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/input";
import { Switch } from "@/components/ui/misc";
import { TagInput } from "@/components/ui/tag-input";

const ICONS = ["zap", "star", "book-open", "compass", "sparkles", "target", "lightbulb", "rocket", "flask", "heart"];
const WINDOWS = [
  { value: 0, label: "Any time" },
  { value: 7, label: "Last 7 days" },
  { value: 30, label: "Last 30 days" },
  { value: 90, label: "Last 90 days" },
  { value: 365, label: "Last year" },
];

export function SmartDialog() {
  const state = useUI((s) => s.smartDialog);
  const setState = useUI((s) => s.setSmartDialog);
  const [session, setSession] = useState(0);
  const [wasOpen, setWasOpen] = useState(state.open);
  if (state.open !== wasOpen) {
    setWasOpen(state.open);
    if (state.open) setSession((s) => s + 1);
  }
  return (
    <Dialog open={state.open} onOpenChange={(o) => !o && setState({ open: false })}>
      {state.open && <SmartForm key={session} editId={state.editId} initialRules={state.rules} onDone={() => setState({ open: false })} />}
    </Dialog>
  );
}

function SmartForm({ editId, initialRules, onDone }: { editId?: string; initialRules?: SmartRules; onDone: () => void }) {
  const router = useRouter();
  const { smart, tree, collectionsById } = useLibrary();
  const confirm = useUI((s) => s.confirm);
  const editing = editId ? smart.find((s) => s.id === editId) : undefined;
  const [name, setName] = useState(editing?.name ?? "");
  const [icon, setIcon] = useState(editing?.icon ?? "zap");
  const [rules, setRules] = useState<SmartRules>(editing?.rules ?? initialRules ?? {});
  const [error, setError] = useState<string | null>(null);
  const setRule = (patch: Partial<SmartRules>) => setRules((r) => ({ ...r, ...patch }));
  const showPresets = !editing && !initialRules;

  const save = async () => {
    if (!name.trim()) {
      setError("Give it a name.");
      return;
    }
    const id = await saveSmartCollection({ id: editing?.id, name, icon, rules });
    toast.success(editing ? "Smart collection updated" : `Created "${name.trim()}"`);
    onDone();
    router.push(`/smart?id=${id}`);
  };

  const collectionName =
    rules.collectionId === UNSORTED_ID ? "Unsorted" : rules.collectionId ? collectionsById.get(rules.collectionId)?.name : undefined;

  return (
    <DialogContent
      title={editing ? "Edit smart collection" : "New smart collection"}
      description="A saved filter. It updates itself as you add and use bookmarks."
      size="md"
      footer={
        <>
          {editing && (
            <Button
              variant="danger-ghost"
              className="mr-auto"
              onClick={async () => {
                const ok = await confirm({
                  title: `Delete "${editing.name}"?`,
                  description: "Only the saved filter is removed. Your bookmarks stay where they are.",
                  confirmLabel: "Delete smart collection",
                  tone: "danger",
                });
                if (!ok) return;
                await deleteSmartCollection(editing.id);
                onDone();
                router.push("/");
              }}
            >
              <Trash2 />
              Delete
            </Button>
          )}
          <Button variant="ghost" onClick={onDone}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => void save()}>
            {editing ? "Save changes" : "Create smart collection"}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        {showPresets && (
          <div>
            <p className="mb-1.5 text-sm font-medium text-ink">Start from</p>
            <div className="flex flex-wrap gap-1.5">
              {SMART_PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => {
                    setName(p.name);
                    setIcon(p.icon);
                    setRules(p.rules);
                    setError(null);
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-2.5 text-sm text-ink-2 transition-colors hover:border-soft hover:bg-pale hover:text-deep [&_svg]:size-4"
                >
                  <CollectionGlyph icon={p.icon} />
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <Field label="Name" htmlFor="smart-name" error={error}>
          <div className="flex gap-2">
            <Input
              id="smart-name"
              autoFocus
              value={name}
              maxLength={50}
              placeholder="e.g. Unread AI research"
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
            />
          </div>
        </Field>

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-ink">Icon</legend>
          <div className="flex flex-wrap gap-1">
            {ICONS.map((k) => (
              <button
                key={k}
                type="button"
                aria-label={k}
                aria-pressed={icon === k}
                onClick={() => setIcon(k)}
                className={cn(
                  "grid size-8 place-items-center rounded-lg transition-colors [&_svg]:size-4",
                  icon === k ? "bg-pale text-deep ring-1 ring-soft" : "text-ink-2 hover:bg-hover",
                )}
              >
                <CollectionGlyph icon={k} />
              </button>
            ))}
          </div>
        </fieldset>

        <div className="rounded-xl border border-line bg-surface-2/50 p-4">
          <p className="text-sm font-medium text-ink">Show bookmarks that are…</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Matching text" htmlFor="smart-q" optional>
              <Input id="smart-q" value={rules.q ?? ""} placeholder="Any words" onChange={(e) => setRule({ q: e.target.value })} />
            </Field>
            <Field label="In collection" htmlFor="smart-col" optional>
              <Select id="smart-col" value={rules.collectionId ?? ""} onChange={(e) => setRule({ collectionId: e.target.value || undefined })}>
                <option value="">Any collection</option>
                <option value={UNSORTED_ID}>Unsorted</option>
                {tree.map(({ collection: c, depth }) => (
                  <option key={c.id} value={c.id}>
                    {" ".repeat(depth * 2)}
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="With all these tags" htmlFor="smart-tags" optional className="sm:col-span-2">
              <TagInput id="smart-tags" value={rules.tags ?? []} onChange={(tags) => setRule({ tags })} placeholder="Any tags" />
            </Field>
            <Field label="Added" htmlFor="smart-added">
              <Select id="smart-added" value={rules.addedWithinDays ?? 0} onChange={(e) => setRule({ addedWithinDays: Number(e.target.value) || undefined })}>
                {WINDOWS.map((w) => (
                  <option key={w.value} value={w.value}>
                    {w.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Last opened" htmlFor="smart-opened">
              <Select
                id="smart-opened"
                value={rules.openedWithinDays ?? 0}
                disabled={rules.neverOpened}
                onChange={(e) => setRule({ openedWithinDays: Number(e.target.value) || undefined })}
              >
                {WINDOWS.map((w) => (
                  <option key={w.value} value={w.value}>
                    {w.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="mt-4 flex flex-col gap-2.5">
            <Toggle label="Favorites only" checked={!!rules.favoritesOnly} onChange={(v) => setRule({ favoritesOnly: v || undefined })} />
            <Toggle label="Unread in reading list" checked={!!rules.unreadOnly} onChange={(v) => setRule({ unreadOnly: v || undefined })} />
            <Toggle
              label="Never opened"
              checked={!!rules.neverOpened}
              onChange={(v) => setRule({ neverOpened: v || undefined, openedWithinDays: v ? undefined : rules.openedWithinDays })}
            />
          </div>
          <p className="mt-4 border-t border-line pt-3 text-xs text-ink-3">{describeRules(rules, collectionName)}</p>
        </div>
        <button type="submit" hidden />
      </form>
    </DialogContent>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 text-sm text-ink-2">
      {label}
      <Switch checked={checked} onCheckedChange={onChange} label={label} />
    </label>
  );
}

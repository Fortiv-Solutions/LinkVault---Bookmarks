"use client";

import { BookOpen, CircleAlert, Pin, Plus, Sparkles, Star } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useBookmarkActions } from "@/hooks/use-bookmark-actions";
import { useLibrary } from "@/hooks/use-library";
import { createBookmark, updateBookmark } from "@/lib/repo";
import { suggestCollections, suggestTags } from "@/lib/suggest";
import { shortDate } from "@/lib/time";
import type { Bookmark } from "@/lib/types";
import { looksLikeArticle, normalizeUrl, titleFromUrl, urlKey } from "@/lib/url";
import { cn, isMac, uniqueTags } from "@/lib/utils";
import { usePrefs } from "@/state/prefs";
import { useUI, type BookmarkDraft } from "@/state/ui";
import { CollectionIcon } from "@/components/collections/collection-icon";
import { Favicon } from "@/components/bookmarks/favicon";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Kbd } from "@/components/ui/misc";
import { TagInput } from "@/components/ui/tag-input";

interface FormState {
  url: string;
  title: string;
  collectionId: string;
  tags: string[];
  description: string;
  notes: string;
  isFavorite: boolean;
  isPinned: boolean;
  inReadingList: boolean;
}

const blank = (collectionId = "", url = ""): FormState => ({
  url,
  title: "",
  collectionId,
  tags: [],
  description: "",
  notes: "",
  isFavorite: false,
  isPinned: false,
  inReadingList: false,
});

const fromBookmark = (b: Bookmark): FormState => ({
  url: b.url,
  title: b.title,
  collectionId: b.collectionId ?? "",
  tags: b.tags,
  description: b.description,
  notes: b.notes,
  isFavorite: b.isFavorite,
  isPinned: b.isPinned,
  inReadingList: b.inReadingList,
});

export function BookmarkDialog() {
  const { open, editId, draft } = useUI((s) => s.bookmarkDialog);
  const close = useUI((s) => s.closeBookmarkDialog);
  const { byId } = useLibrary();
  // Re-mount the form each time the dialog opens so state starts fresh.
  const [session, setSession] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setSession((s) => s + 1);
  }
  const editing = editId ? byId.get(editId) : undefined;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      {open && (
        <BookmarkForm
          key={`${session}-${editId ?? "new"}`}
          editing={editing}
          draft={draft ?? {}}
          onDone={() => {
            close();
            if (draft?.fromPopup) setTimeout(() => window.close(), 900);
          }}
        />
      )}
    </Dialog>
  );
}

function BookmarkForm({
  editing,
  draft,
  onDone,
}: {
  editing?: Bookmark;
  draft: BookmarkDraft;
  onDone: () => void;
}) {
  const { tree, bookmarks, collectionsById, suggestions } = useLibrary();
  const initialCollection = draft.collectionId ?? null;
  const lastCollectionId = usePrefs((s) => s.lastCollectionId);
  const autoClassify = usePrefs((s) => s.autoClassify);
  const setPrefs = usePrefs((s) => s.set);
  const openEdit = useUI((s) => s.openEditBookmark);
  const actions = useBookmarkActions();

  const defaultCollection =
    initialCollection ?? (lastCollectionId && collectionsById.has(lastCollectionId) ? lastCollectionId : "");
  const [form, setForm] = useState<FormState>(() =>
    editing
      ? fromBookmark(editing)
      : {
          ...blank(defaultCollection, draft.url ?? ""),
          title: draft.title?.trim() ?? "",
          description: draft.description?.trim().slice(0, 500) ?? "",
        },
  );
  const [titleTouched, setTitleTouched] = useState(!!editing || !!draft.title?.trim());
  const [readingTouched, setReadingTouched] = useState(!!editing);
  const [urlBlurred, setUrlBlurred] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [showNotes, setShowNotes] = useState(() => !!editing?.notes);
  const [saving, setSaving] = useState(false);
  const urlRef = useRef<HTMLInputElement>(null);

  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));

  const check = useMemo(() => normalizeUrl(form.url), [form.url]);
  const duplicate = useMemo(() => {
    if (!check.ok) return undefined;
    const key = urlKey(check.url);
    return bookmarks.find((b) => b.urlKey === key && b.id !== editing?.id);
  }, [check, bookmarks, editing?.id]);

  const suggestedTitle = check.ok ? titleFromUrl(check.url) : "";

  const suggestInput = useMemo(
    () => (check.ok ? { url: check.url, title: titleTouched ? form.title : form.title || suggestedTitle, description: form.description } : null),
    [check, titleTouched, form.title, form.description, suggestedTitle],
  );
  const collectionIdeas = useMemo(
    () => (suggestInput ? suggestCollections(suggestions, suggestInput).filter((s) => s.collectionId !== form.collectionId) : []),
    [suggestInput, suggestions, form.collectionId],
  );
  const tagIdeas = useMemo(
    () => (suggestInput ? suggestTags(suggestions, suggestInput, form.tags) : []),
    [suggestInput, suggestions, form.tags],
  );
  // Show URL problems after the field is left, or after a save attempt (even if empty).
  const urlError = !check.ok && ((form.url && urlBlurred) || attempted) ? check.reason : null;

  const onUrlChange = (url: string) => {
    const c = normalizeUrl(url);
    const patch: Partial<FormState> = { url };
    if (!readingTouched) patch.inReadingList = c.ok && looksLikeArticle(c.url);
    set(patch);
  };

  const save = async (addAnother: boolean) => {
    if (saving) return;
    setUrlBlurred(true);
    setAttempted(true);
    if (!check.ok) {
      urlRef.current?.focus();
      return;
    }
    if (duplicate) {
      document.getElementById("bm-update-existing")?.focus();
      return;
    }
    setSaving(true);
    const payload = {
      url: check.url,
      title: titleTouched ? form.title : form.title || suggestedTitle,
      collectionId: form.collectionId || null,
      tags: form.tags,
      description: form.description,
      notes: form.notes,
      isFavorite: form.isFavorite,
      isPinned: form.isPinned,
      inReadingList: form.inReadingList,
      autoClassify: !editing && autoClassify,
    };
    const result = editing ? await updateBookmark(editing.id, payload) : await createBookmark(payload);
    setSaving(false);

    if (!result.ok) {
      if (result.reason === "invalid") toast.error(result.message);
      return;
    }
    setPrefs({ lastCollectionId: result.bookmark.collectionId ?? payload.collectionId });
    const autoFiledTo = !payload.collectionId && result.bookmark.collectionId ? collectionsById.get(result.bookmark.collectionId)?.name : undefined;
    if (editing) {
      toast.success("Changes saved");
      onDone();
    } else if (addAnother) {
      toast.success(autoFiledTo ? `Saved to ${autoFiledTo}` : `Saved "${result.bookmark.title}"`);
      setForm(blank(form.collectionId));
      setTitleTouched(false);
      setReadingTouched(false);
      setUrlBlurred(false);
      setAttempted(false);
      setShowNotes(false);
      urlRef.current?.focus();
    } else {
      toast.success(autoFiledTo ? `Saved to ${autoFiledTo}` : "Bookmark saved", {
        action: { label: "Open", onClick: () => actions.open(result.bookmark, "new") },
      });
      onDone();
    }
  };

  /** Merge what the user typed into the existing bookmark, then edit it. */
  const updateExisting = async () => {
    if (!duplicate) return;
    await updateBookmark(duplicate.id, {
      tags: uniqueTags([...duplicate.tags, ...form.tags]),
      description: duplicate.description || form.description,
      notes: [duplicate.notes, form.notes].filter(Boolean).join("\n\n"),
      collectionId: form.collectionId ? form.collectionId : duplicate.collectionId,
      isFavorite: duplicate.isFavorite || form.isFavorite,
      isPinned: duplicate.isPinned || form.isPinned,
      isArchived: false,
    });
    openEdit(duplicate.id);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        void save(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const dupCollection = duplicate?.collectionId ? collectionsById.get(duplicate.collectionId)?.name : "Unsorted";

  return (
    <DialogContent
      title={editing ? "Edit bookmark" : "Save a new bookmark"}
      description={editing ? undefined : "Paste a link. LinkVault fills in a title you can change."}
      size="md"
      onOpenAutoFocus={(e) => {
        if (editing) {
          e.preventDefault();
          (document.getElementById("bm-title") as HTMLInputElement | null)?.focus();
        }
      }}
      footer={
        <>
          {editing && (
            <Button
              variant="danger-ghost"
              className="mr-auto"
              onClick={async () => {
                if (await actions.remove([editing])) onDone();
              }}
            >
              Delete
            </Button>
          )}
          {!editing && (
            <p className="mr-auto hidden items-center gap-1.5 text-xs text-ink-3 sm:flex">
              <Kbd>{isMac() ? "⌘" : "Ctrl"}</Kbd>
              <Kbd>Enter</Kbd>
              to save
            </p>
          )}
          <Button variant="ghost" onClick={onDone}>
            Cancel
          </Button>
          {!editing && !draft.fromPopup && (
            <Button onClick={() => void save(true)} disabled={saving} className="hidden sm:inline-flex">
              Save &amp; add another
            </Button>
          )}
          <Button variant="primary" onClick={() => void save(false)} disabled={saving}>
            {saving ? "Saving…" : editing ? "Save changes" : "Save bookmark"}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save(false);
        }}
      >
        <Field label="URL" htmlFor="bm-url" error={urlError}>
          <div className="relative">
            <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2">
              {check.ok ? <Favicon domain={check.domain} size="sm" /> : <span className="block size-5 rounded-[5px] bg-surface-2" />}
            </span>
            <Input
              ref={urlRef}
              id="bm-url"
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              required
              autoFocus={!editing}
              placeholder="https://example.com/article"
              value={form.url}
              aria-invalid={!!urlError}
              onChange={(e) => onUrlChange(e.target.value)}
              onBlur={() => setUrlBlurred(true)}
              onPaste={() => setUrlBlurred(true)}
              className="pl-9"
            />
          </div>
        </Field>

        {duplicate && (
          <div role="status" className="flex gap-3 rounded-xl border border-soft bg-pale p-3">
            <CircleAlert className="mt-0.5 size-4 shrink-0 text-brand dark:text-accent" />
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-medium text-deep">This link is already in your library</p>
              <div className="mt-2 flex items-center gap-2.5 rounded-lg border border-line bg-surface p-2">
                <Favicon domain={duplicate.domain} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-ink">{duplicate.title}</p>
                  <p className="truncate text-xs text-ink-3">
                    {dupCollection ?? "Unsorted"}, saved {shortDate(duplicate.createdAt).toLowerCase()}
                    {duplicate.isArchived && ", archived"}
                  </p>
                </div>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <Button id="bm-update-existing" size="sm" variant="primary" onClick={() => void updateExisting()}>
                  Update existing bookmark
                </Button>
                <Button size="sm" variant="ghost" onClick={() => set({ url: "" })}>
                  Use a different link
                </Button>
              </div>
            </div>
          </div>
        )}

        <Field label="Title" htmlFor="bm-title" hint={!titleTouched && suggestedTitle ? "Generated from the link. Edit it if you like." : undefined}>
          <Input
            id="bm-title"
            value={titleTouched ? form.title : form.title || suggestedTitle}
            placeholder="Title"
            onChange={(e) => {
              setTitleTouched(true);
              set({ title: e.target.value });
            }}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Collection" htmlFor="bm-collection" optional>
            <Select id="bm-collection" value={form.collectionId} onChange={(e) => set({ collectionId: e.target.value })}>
              <option value="">{editing || !autoClassify ? "Unsorted" : "Automatic"}</option>
              {tree.map(({ collection: c, depth }) => (
                <option key={c.id} value={c.id}>
                  {" ".repeat(depth * 2)}
                  {c.name}
                </option>
              ))}
            </Select>
            {!editing && autoClassify && !form.collectionId && (
              <p className="mt-1.5 text-xs text-ink-3">
                {collectionIdeas[0]
                  ? `Will be filed in ${collectionsById.get(collectionIdeas[0].collectionId)?.name ?? "a collection"} automatically.`
                  : "LinkVault files it for you when it recognizes the topic."}
              </p>
            )}
            {collectionIdeas.length > 0 && (
              <SuggestionRow>
                {collectionIdeas.map((s) => {
                  const c = collectionsById.get(s.collectionId);
                  if (!c) return null;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      title={s.reason}
                      onClick={() => set({ collectionId: c.id })}
                      className="inline-flex h-7 max-w-full items-center gap-1.5 rounded-md border border-dashed border-soft bg-pale/60 pl-1 pr-2 text-xs font-medium text-deep transition-colors hover:border-solid hover:bg-pale"
                    >
                      <CollectionIcon icon={c.icon} color={c.color} size="xs" />
                      <span className="truncate">{c.name}</span>
                    </button>
                  );
                })}
              </SuggestionRow>
            )}
          </Field>
          <Field label="Tags" htmlFor="bm-tags" optional>
            <TagInput id="bm-tags" value={form.tags} onChange={(tags) => set({ tags })} />
            {tagIdeas.length > 0 && (
              <SuggestionRow>
                {tagIdeas.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => set({ tags: [...form.tags, t] })}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-dashed border-soft bg-pale/60 px-2 text-xs font-medium text-deep transition-colors hover:border-solid hover:bg-pale"
                  >
                    <Plus className="size-3" />
                    {t}
                  </button>
                ))}
              </SuggestionRow>
            )}
          </Field>
        </div>

        <Field label="Description" htmlFor="bm-desc" optional>
          <Textarea
            id="bm-desc"
            rows={2}
            value={form.description}
            placeholder="What is this link and why did you save it?"
            onChange={(e) => set({ description: e.target.value })}
          />
        </Field>
        {showNotes ? (
          <Field label="Notes" htmlFor="bm-notes" optional>
            <Textarea
              id="bm-notes"
              rows={2}
              autoFocus={!editing?.notes}
              value={form.notes}
              placeholder="Private notes, quotes, follow-ups…"
              onChange={(e) => set({ notes: e.target.value })}
            />
          </Field>
        ) : (
          <button
            type="button"
            onClick={() => setShowNotes(true)}
            className="-mt-1 inline-flex w-fit items-center gap-1.5 rounded-md text-sm font-medium text-ink-2 hover:text-ink"
          >
            <Plus className="size-4" />
            Add notes
          </button>
        )}

        <div className="flex flex-wrap gap-2" role="group" aria-label="Bookmark options">
          <ToggleChip on={form.isFavorite} onClick={() => set({ isFavorite: !form.isFavorite })} icon={<Star className={cn(form.isFavorite && "fill-current")} />}>
            Favorite
          </ToggleChip>
          <ToggleChip on={form.isPinned} onClick={() => set({ isPinned: !form.isPinned })} icon={<Pin className={cn(form.isPinned && "fill-current")} />}>
            Pin to dashboard
          </ToggleChip>
          <ToggleChip
            on={form.inReadingList}
            onClick={() => {
              setReadingTouched(true);
              set({ inReadingList: !form.inReadingList });
            }}
            icon={<BookOpen />}
          >
            Reading list
          </ToggleChip>
        </div>
        <button type="submit" hidden />
      </form>
    </DialogContent>
  );
}

function SuggestionRow({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label="Suggestions">
      <Sparkles className="size-3.5 text-accent" aria-label="Suggested" />
      {children}
    </div>
  );
}

function ToggleChip({ on, onClick, icon, children }: { on: boolean; onClick: () => void; icon: ReactNode; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-sm font-medium transition-colors duration-150 [&_svg]:size-4",
        on ? "border-soft bg-pale text-deep" : "border-line text-ink-2 hover:border-line-strong hover:text-ink",
      )}
    >
      {icon}
      {children}
    </button>
  );
}

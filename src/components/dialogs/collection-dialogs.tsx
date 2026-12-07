"use client";

import { Command } from "cmdk";
import { Check, Inbox, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useBookmarkActions } from "@/hooks/use-bookmark-actions";
import { useLibrary } from "@/hooks/use-library";
import { addTagsTo, createCollection, deleteCollection, descendantIds, updateCollection } from "@/lib/repo";
import type { Collection, CollectionColor } from "@/lib/types";
import { cn, pluralize } from "@/lib/utils";
import { useUI } from "@/state/ui";
import {
  COLLECTION_COLORS,
  COLLECTION_ICONS,
  CollectionGlyph,
  CollectionIcon,
} from "@/components/collections/collection-icon";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { TagInput } from "@/components/ui/tag-input";

/* Create / edit collection ------------------------------------------------ */

export function CollectionDialog() {
  const { open, editId, parentId } = useUI((s) => s.collectionDialog);
  const close = useUI((s) => s.closeCollectionDialog);
  const { collectionsById } = useLibrary();
  const [session, setSession] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setSession((s) => s + 1);
  }
  const editing = editId ? collectionsById.get(editId) : undefined;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      {open && <CollectionForm key={session} editing={editing} parentId={parentId ?? null} onDone={close} />}
    </Dialog>
  );
}

function CollectionForm({
  editing,
  parentId,
  onDone,
}: {
  editing?: Collection;
  parentId: string | null;
  onDone: () => void;
}) {
  const router = useRouter();
  const { tree, collections } = useLibrary();
  const setDeleteCollection = useUI((s) => s.setDeleteCollection);
  const [name, setName] = useState(editing?.name ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [icon, setIcon] = useState(editing?.icon ?? "folder");
  const [color, setColor] = useState<CollectionColor>(editing?.color ?? "blue");
  const [parent, setParent] = useState(editing?.parentId ?? parentId ?? "");
  const [error, setError] = useState<string | null>(null);

  const blocked = new Set(editing ? [editing.id, ...descendantIds(editing.id, collections)] : []);

  const save = async () => {
    if (!name.trim()) {
      setError("Give the collection a name.");
      return;
    }
    const data = { name, description, icon, color, parentId: parent || null };
    if (editing) {
      await updateCollection(editing.id, data);
      toast.success("Collection updated");
      onDone();
    } else {
      const c = await createCollection(data);
      toast.success(`Created "${c.name}"`);
      onDone();
      router.push(`/collection?id=${c.id}`);
    }
  };

  return (
    <DialogContent
      title={editing ? "Edit collection" : "New collection"}
      size="md"
      footer={
        <>
          {editing && (
            <Button
              variant="danger-ghost"
              className="mr-auto"
              onClick={() => {
                onDone();
                setDeleteCollection(editing.id);
              }}
            >
              Delete
            </Button>
          )}
          <Button variant="ghost" onClick={onDone}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => void save()}>
            {editing ? "Save changes" : "Create collection"}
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
        <div className="flex items-end gap-3">
          <CollectionIcon icon={icon} color={color} size="lg" />
          <Field label="Name" htmlFor="col-name" error={error} className="flex-1">
            <Input
              id="col-name"
              autoFocus
              value={name}
              maxLength={60}
              placeholder="e.g. Climate Tech"
              aria-invalid={!!error}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
            />
          </Field>
        </div>
        <Field label="Description" htmlFor="col-desc" optional>
          <Textarea
            id="col-desc"
            rows={2}
            maxLength={140}
            value={description}
            placeholder="What belongs here?"
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        <Field label="Parent collection" htmlFor="col-parent" optional>
          <Select id="col-parent" value={parent} onChange={(e) => setParent(e.target.value)}>
            <option value="">None (top level)</option>
            {tree
              .filter(({ collection: c }) => !blocked.has(c.id))
              .map(({ collection: c, depth }) => (
                <option key={c.id} value={c.id}>
                  {" ".repeat(depth * 2)}
                  {c.name}
                </option>
              ))}
          </Select>
        </Field>

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-ink">Color</legend>
          <div className="flex flex-wrap gap-2">
            {COLLECTION_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                aria-label={c.label}
                aria-pressed={color === c.value}
                onClick={() => setColor(c.value)}
                className={cn(
                  "grid size-7 place-items-center rounded-full ring-offset-2 ring-offset-surface transition-shadow",
                  c.swatch,
                  color === c.value ? "ring-2 ring-accent" : "hover:ring-2 hover:ring-line-strong",
                )}
              >
                {color === c.value && <Check className="size-3.5 text-white" strokeWidth={3} />}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-ink">Icon</legend>
          <div className="grid grid-cols-8 gap-1 rounded-xl border border-line p-1.5 sm:grid-cols-10">
            {Object.keys(COLLECTION_ICONS).map((key) => (
              <button
                key={key}
                type="button"
                aria-label={key.replace(/-/g, " ")}
                aria-pressed={icon === key}
                onClick={() => setIcon(key)}
                className={cn(
                  "grid aspect-square place-items-center rounded-lg transition-colors [&_svg]:size-4",
                  icon === key ? "bg-pale text-deep ring-1 ring-soft" : "text-ink-2 hover:bg-hover hover:text-ink",
                )}
              >
                <CollectionGlyph icon={key} />
              </button>
            ))}
          </div>
        </fieldset>
        <button type="submit" hidden />
      </form>
    </DialogContent>
  );
}

/* Delete collection ------------------------------------------------------- */

export function DeleteCollectionDialog() {
  const id = useUI((s) => s.deleteCollectionId);
  const setId = useUI((s) => s.setDeleteCollection);
  const { collectionsById, bookmarks, collections } = useLibrary();
  const router = useRouter();
  const c = id ? collectionsById.get(id) : undefined;
  const direct = c ? bookmarks.filter((b) => b.collectionId === c.id).length : 0;
  const children = c ? collections.filter((x) => x.parentId === c.id).length : 0;
  const parentName = c?.parentId ? collectionsById.get(c.parentId)?.name : undefined;

  const run = async (deleteBookmarks: boolean) => {
    if (!c) return;
    await deleteCollection(c.id, { deleteBookmarks });
    setId(null);
    toast.success(`Deleted "${c.name}"`);
    if (window.location.search.includes(c.id)) router.push("/");
  };

  return (
    <Dialog open={!!c} onOpenChange={(o) => !o && setId(null)}>
      {c && (
        <DialogContent
          title={`Delete "${c.name}"?`}
          size="sm"
          description={
            <>
              {direct > 0
                ? `It holds ${pluralize(direct, "bookmark")}. Choose what happens to them.`
                : "This collection is empty."}
              {children > 0 && ` Its ${pluralize(children, "sub-collection")} will move up a level.`}
            </>
          }
          footer={
            direct > 0 ? (
              <>
                <Button variant="ghost" onClick={() => setId(null)}>
                  Cancel
                </Button>
                <Button variant="danger-ghost" onClick={() => void run(true)}>
                  Delete bookmarks too
                </Button>
                <Button variant="primary" onClick={() => void run(false)}>
                  Keep bookmarks
                </Button>
              </>
            ) : (
              <>
                <Button variant="ghost" onClick={() => setId(null)}>
                  Cancel
                </Button>
                <Button variant="danger" onClick={() => void run(false)}>
                  Delete collection
                </Button>
              </>
            )
          }
        >
          {direct > 0 && (
            <p className="text-sm text-ink-2">
              Keeping them moves the bookmarks to {parentName ? `"${parentName}"` : "Unsorted"}. Deleting them cannot be undone.
            </p>
          )}
        </DialogContent>
      )}
    </Dialog>
  );
}

/* Move to collection ------------------------------------------------------ */

export function MoveDialog() {
  const ids = useUI((s) => s.moveIds);
  const setIds = useUI((s) => s.setMoveIds);
  const { tree, counts } = useLibrary();
  const actions = useBookmarkActions();
  const pick = (collectionId: string | null) => {
    if (!ids) return;
    void actions.move(ids, collectionId);
    setIds(null);
  };

  return (
    <Dialog open={!!ids} onOpenChange={(o) => !o && setIds(null)}>
      {ids && (
        <DialogContent title={`Move ${pluralize(ids.length, "bookmark")}`} size="sm" bodyClassName="p-0 sm:p-0 mt-2 border-t border-line">
          <Command className="flex flex-col" loop>
            <div className="flex items-center gap-2 border-b border-line px-5 sm:px-6">
              <Search className="size-4 text-ink-3" aria-hidden />
              <Command.Input autoFocus placeholder="Find a collection…" className="h-11 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-ink-3 sm:text-sm" />
            </div>
            <Command.List className="scrollbar-none max-h-[320px] overflow-y-auto overscroll-contain p-1.5">
              <Command.Empty className="py-8 text-center text-sm text-ink-3">No collections match.</Command.Empty>
              <Command.Item value="Unsorted" onSelect={() => pick(null)} className={CMD_ITEM}>
                <Inbox className="size-4 text-ink-3" />
                Unsorted
              </Command.Item>
              {tree.map(({ collection: c, depth }) => (
                <Command.Item key={c.id} value={`${c.name} ${c.id}`} onSelect={() => pick(c.id)} className={CMD_ITEM} style={{ paddingLeft: 8 + depth * 16 }}>
                  <CollectionIcon icon={c.icon} color={c.color} size="xs" />
                  <span className="flex-1 truncate">{c.name}</span>
                  <span className="tabular text-xs text-ink-3">{counts.get(c.id) ?? 0}</span>
                </Command.Item>
              ))}
            </Command.List>
          </Command>
        </DialogContent>
      )}
    </Dialog>
  );
}

export const CMD_ITEM =
  "flex h-9 cursor-default select-none items-center gap-2.5 rounded-lg px-2 text-sm text-ink outline-none data-[selected=true]:bg-hover";

/* Add tags ---------------------------------------------------------------- */

export function TagsDialog() {
  const ids = useUI((s) => s.tagIds);
  const setIds = useUI((s) => s.setTagIds);
  const [tags, setTags] = useState<string[]>([]);
  const close = () => {
    setIds(null);
    setTags([]);
  };
  const save = async () => {
    if (!ids || !tags.length) return;
    await addTagsTo(ids, tags);
    toast.success(`Added ${pluralize(tags.length, "tag")} to ${pluralize(ids.length, "bookmark")}`);
    close();
  };
  return (
    <Dialog open={!!ids} onOpenChange={(o) => !o && close()}>
      {ids && (
        <DialogContent
          title="Add tags"
          description={`Tags are added to ${pluralize(ids.length, "bookmark")}. Existing tags stay as they are.`}
          size="sm"
          footer={
            <>
              <Button variant="ghost" onClick={close}>
                Cancel
              </Button>
              <Button variant="primary" disabled={!tags.length} onClick={() => void save()}>
                Add tags
              </Button>
            </>
          }
        >
          <TagInput value={tags} onChange={setTags} autoFocus placeholder="Type a tag and press Enter" />
        </DialogContent>
      )}
    </Dialog>
  );
}

/* Confirm ----------------------------------------------------------------- */

export function ConfirmDialog() {
  const req = useUI((s) => s.confirmRequest);
  const settle = useUI((s) => s.settleConfirm);
  const [typed, setTyped] = useState("");
  const blocked = !!req?.typeToConfirm && typed !== req.typeToConfirm;
  const done = (ok: boolean) => {
    settle(ok);
    setTyped("");
  };
  return (
    <Dialog open={!!req} onOpenChange={(o) => !o && done(false)}>
      {req && (
        <DialogContent
          title={req.title}
          description={req.description}
          size="sm"
          footer={
            <>
              <Button variant="ghost" onClick={() => done(false)}>
                Cancel
              </Button>
              <Button variant={req.tone === "danger" ? "danger" : "primary"} disabled={blocked} onClick={() => done(true)} autoFocus={!req.typeToConfirm}>
                {req.confirmLabel}
              </Button>
            </>
          }
        >
          {req.typeToConfirm && (
            <Field label={`Type ${req.typeToConfirm} to confirm`} htmlFor="confirm-text">
              <Input
                id="confirm-text"
                autoFocus
                autoComplete="off"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !blocked && done(true)}
              />
            </Field>
          )}
        </DialogContent>
      )}
    </Dialog>
  );
}

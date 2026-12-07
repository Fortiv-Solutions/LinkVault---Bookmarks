"use client";

import { useMemo } from "react";
import { toast } from "sonner";
import { db } from "@/lib/db";
import {
  deleteBookmarks,
  moveBookmarks,
  recordVisit,
  restoreBookmarks,
  setArchived,
  setFavorite,
  setPinned,
  setRead,
  setReadingList,
} from "@/lib/repo";
import type { Bookmark } from "@/lib/types";
import { pluralize } from "@/lib/utils";
import { usePrefs } from "@/state/prefs";
import { useUI } from "@/state/ui";

const noun = (n: number) => pluralize(n, "bookmark");

export function useBookmarkActions() {
  const openInNewTab = usePrefs((s) => s.openInNewTab);
  const confirm = useUI((s) => s.confirm);
  const openEditBookmark = useUI((s) => s.openEditBookmark);
  const setMoveIds = useUI((s) => s.setMoveIds);
  const setTagIds = useUI((s) => s.setTagIds);

  return useMemo(
    () => ({
      open(b: Bookmark, where: "default" | "new" | "same" = "default") {
        void recordVisit(b.id);
        const newTab = where === "new" || (where === "default" && openInNewTab);
        if (newTab) window.open(b.url, "_blank", "noopener,noreferrer");
        else window.location.assign(b.url);
      },

      async copy(b: Bookmark) {
        try {
          await navigator.clipboard.writeText(b.url);
          toast.success("Link copied");
        } catch {
          toast.error("Couldn't access the clipboard. Copy the link from the edit dialog instead.");
        }
      },

      edit: (b: Bookmark) => openEditBookmark(b.id),
      moveDialog: (ids: string[]) => setMoveIds(ids),
      tagDialog: (ids: string[]) => setTagIds(ids),

      async favorite(ids: string[], value: boolean) {
        await setFavorite(ids, value);
        if (ids.length > 1) toast.success(value ? `Added ${noun(ids.length)} to favorites` : `Removed ${noun(ids.length)} from favorites`);
      },

      async pin(ids: string[], value: boolean) {
        await setPinned(ids, value);
        toast.success(value ? (ids.length > 1 ? `Pinned ${noun(ids.length)}` : "Pinned to dashboard") : "Unpinned");
      },

      async readingList(ids: string[], value: boolean) {
        await setReadingList(ids, value);
        toast.success(value ? "Added to reading list" : "Removed from reading list");
      },

      async markRead(ids: string[], value: boolean) {
        await setRead(ids, value);
        toast.success(value ? "Marked as read" : "Marked as unread");
      },

      async move(ids: string[], collectionId: string | null) {
        const before = await db.bookmarks.bulkGet(ids);
        await moveBookmarks(ids, collectionId);
        const name = collectionId ? (await db.collections.get(collectionId))?.name : "Unsorted";
        toast.success(`Moved ${ids.length > 1 ? noun(ids.length) : "bookmark"} to ${name ?? "collection"}`, {
          action: {
            label: "Undo",
            onClick: () => void restoreBookmarks(before.filter((b): b is Bookmark => !!b)),
          },
        });
      },

      async archive(ids: string[], value = true) {
        await setArchived(ids, value);
        toast.success(value ? `Archived ${ids.length > 1 ? noun(ids.length) : "bookmark"}` : `Restored ${ids.length > 1 ? noun(ids.length) : "bookmark"}`, {
          action: { label: "Undo", onClick: () => void setArchived(ids, !value) },
        });
      },

      async remove(items: Bookmark[]): Promise<boolean> {
        if (!items.length) return false;
        const single = items.length === 1;
        const ok = await confirm({
          title: single ? "Delete this bookmark?" : `Delete ${noun(items.length)}?`,
          description: single
            ? `"${items[0].title}" will be permanently removed from your library. Archive it instead if you might need it later.`
            : "These bookmarks will be permanently removed from your library. Archive them instead if you might need them later.",
          confirmLabel: single ? "Delete bookmark" : `Delete ${noun(items.length)}`,
          tone: "danger",
        });
        if (!ok) return false;
        await deleteBookmarks(items.map((b) => b.id));
        toast.success(single ? "Bookmark deleted" : `Deleted ${noun(items.length)}`, {
          action: { label: "Undo", onClick: () => void restoreBookmarks(items) },
        });
        return true;
      },
    }),
    [openInNewTab, confirm, openEditBookmark, setMoveIds, setTagIds],
  );
}

export type BookmarkActions = ReturnType<typeof useBookmarkActions>;

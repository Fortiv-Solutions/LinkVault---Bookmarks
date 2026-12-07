import { db } from "./db";
import { buildSuggestionIndex, suggestCollections, suggestTags, type SuggestionIndex } from "./suggest";
import type { Bookmark, Collection } from "./types";

/**
 * Automatic classification. Everything here runs in the browser: it reads the
 * library from IndexedDB, scores the link with the rules in `suggest.ts`, and
 * writes the result back. No server and no network request.
 */

/** Below this the match is only a hint, not safe to apply without asking. */
const AUTO_MIN_SCORE = 2;
const AUTO_MAX_TAGS = 3;

export interface Classification {
  collectionId: string | null;
  tags: string[];
  reason?: string;
}

export function classify(
  index: SuggestionIndex,
  input: { url: string; title?: string; description?: string },
  existingTags: string[] = [],
): Classification {
  const top = suggestCollections(index, input, 1)[0];
  const collectionId = top && top.score >= AUTO_MIN_SCORE ? top.collectionId : null;
  const tags = existingTags.length ? [] : suggestTags(index, input, existingTags, AUTO_MAX_TAGS);
  return { collectionId, tags, reason: collectionId ? top?.reason : undefined };
}

export async function loadSuggestionIndex(): Promise<SuggestionIndex> {
  const [bookmarks, collections] = await Promise.all([db.bookmarks.toArray(), db.collections.toArray()]);
  return buildSuggestionIndex(bookmarks, collections);
}

/** Classifies a link that isn't saved yet. */
export async function classifyNew(input: { url: string; title?: string; description?: string }, existingTags: string[] = []) {
  return classify(await loadSuggestionIndex(), input, existingTags);
}

/**
 * Fills in the collection and tags of bookmarks that have none, in place.
 * Returns how many got a collection. Used for imports and for "organize now".
 */
export function classifyInPlace(
  bookmarks: Bookmark[],
  index: SuggestionIndex,
  validCollections: Set<string>,
): { filed: number; tagged: number; changed: Bookmark[] } {
  const changed: Bookmark[] = [];
  let filed = 0;
  let tagged = 0;
  const now = Date.now();
  for (const b of bookmarks) {
    const result = classify(index, b, b.tags);
    let touched = false;
    if ((!b.collectionId || !validCollections.has(b.collectionId)) && result.collectionId) {
      b.collectionId = result.collectionId;
      filed++;
      touched = true;
    }
    if (!b.tags.length && result.tags.length) {
      b.tags = result.tags;
      tagged++;
      touched = true;
    }
    if (touched) {
      b.updatedAt = now;
      changed.push(b);
    }
  }
  return { filed, tagged, changed };
}

/** Files every Unsorted, non-archived bookmark it can. Links it isn't sure about stay Unsorted. */
export async function autoOrganizeUnsorted(): Promise<{ checked: number; filed: number; tagged: number }> {
  const [bookmarks, collections] = await Promise.all([db.bookmarks.toArray(), db.collections.toArray()]);
  const valid = new Set(collections.map((c: Collection) => c.id));
  const index = buildSuggestionIndex(bookmarks, collections);
  const pending = bookmarks.filter((b) => !b.isArchived && (!b.collectionId || !valid.has(b.collectionId)));
  const { filed, tagged, changed } = classifyInPlace(pending, index, valid);
  if (changed.length) {
    await db.transaction("rw", db.bookmarks, db.tags, async () => {
      await db.bookmarks.bulkPut(changed);
      const names = new Set((await db.tags.toArray()).map((t) => t.name.toLowerCase()));
      const fresh = [...new Set(changed.flatMap((b) => b.tags))].filter((t) => !names.has(t.toLowerCase()));
      if (fresh.length) await db.tags.bulkPut(fresh.map((name) => ({ name, createdAt: Date.now() })));
    });
  }
  return { checked: pending.length, filed, tagged };
}

import type { Bookmark, SortKey } from "./types";

const collator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });

export function sortBookmarks(list: Bookmark[], key: SortKey): Bookmark[] {
  const out = [...list];
  switch (key) {
    case "newest":
      return out.sort((a, b) => b.createdAt - a.createdAt);
    case "oldest":
      return out.sort((a, b) => a.createdAt - b.createdAt);
    case "alpha":
      return out.sort((a, b) => collator.compare(a.title, b.title));
    case "updated":
      return out.sort((a, b) => b.updatedAt - a.updatedAt);
    case "visited":
      return out.sort(
        (a, b) => b.visitCount - a.visitCount || (b.lastVisitedAt ?? 0) - (a.lastVisitedAt ?? 0) || b.createdAt - a.createdAt,
      );
  }
}

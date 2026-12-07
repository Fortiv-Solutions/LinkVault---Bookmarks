"use client";

import { useSearchParams } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  FolderInput,
  SearchX,
  Star,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import {
  startTransition,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  ViewTransition,
} from "react";
import { useBookmarkActions } from "@/hooks/use-bookmark-actions";
import { useLibrary } from "@/hooks/use-library";
import { descendantIds } from "@/lib/repo";
import { sortBookmarks } from "@/lib/sort";
import type { Bookmark, SmartRules } from "@/lib/types";
import { UNSORTED_ID } from "@/lib/types";
import { cn, isEditableTarget, pluralize } from "@/lib/utils";
import { usePrefs } from "@/state/prefs";
import { useUI } from "@/state/ui";
import { Button } from "@/components/ui/button";
import { Checkbox, EmptyState } from "@/components/ui/misc";
import { BookmarkCard, BookmarkRow } from "./bookmark-item";
import { LibraryToolbar, type Filters, type SortOption } from "./library-toolbar";

const PAGE = 120;

export interface EmptyConfig {
  icon: ReactNode;
  art?: import("@/components/ui/illustrations").ArtName;
  title: string;
  description: ReactNode;
  actions?: ReactNode;
}

export function BookmarkLibrary({
  base,
  empty,
  showCollectionFilter = true,
  showFavoritesFilter = true,
  showCollection = true,
  archivedMode = false,
  defaultSort,
  baseRules,
}: {
  base: Bookmark[];
  empty: EmptyConfig;
  showCollectionFilter?: boolean;
  showFavoritesFilter?: boolean;
  showCollection?: boolean;
  archivedMode?: boolean;
  defaultSort?: "newest";
  /** What this page already filters by, folded into "Save as smart collection". */
  baseRules?: SmartRules;
}) {
  const setSmartDialog = useUI((s) => s.setSmartDialog);
  const density = usePrefs((s) => s.density);
  const params = useSearchParams();
  const { search, collections, collectionsById, byId } = useLibrary();
  const prefSort = usePrefs((s) => s.sort);
  const view = usePrefs((s) => s.view);
  const setPrefs = usePrefs((s) => s.set);
  const pushSearch = usePrefs((s) => s.pushSearch);
  const actions = useBookmarkActions();

  const [filters, setFiltersState] = useState<Filters>(() => ({
    q: params.get("q") ?? "",
    collectionId: params.get("collection") ?? "",
    tags: params.getAll("tag"),
    favoritesOnly: false,
  }));
  const [searchSort, setSearchSort] = useState<SortOption>("relevance");
  const [localSort, setLocalSort] = useState(defaultSort);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [selectMode, setSelectMode] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const anchor = useRef<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // Follow URL changes (e.g. clicking a tag in the sidebar while on this page).
  const paramKey = params.toString();
  const [seenParams, setSeenParams] = useState(paramKey);
  if (seenParams !== paramKey) {
    setSeenParams(paramKey);
    setFiltersState((f) => ({
      ...f,
      q: params.get("q") ?? "",
      collectionId: params.get("collection") ?? "",
      tags: params.getAll("tag"),
    }));
  }

  // Filter changes run as transitions so cards glide to their new places.
  const setFilters = useCallback((patch: Partial<Filters>) => {
    startTransition(() => {
      setFiltersState((f) => ({ ...f, ...patch }));
      setLimit(PAGE);
    });
  }, []);

  const q = useDeferredValue(filters.q.trim());
  const sort: SortOption = q ? searchSort : (localSort ?? prefSort);

  const filtered = useMemo(() => {
    let list = base;
    if (filters.collectionId === UNSORTED_ID) {
      list = list.filter((b) => !b.collectionId || !collectionsById.has(b.collectionId));
    } else if (filters.collectionId) {
      const ids = new Set([filters.collectionId, ...descendantIds(filters.collectionId, collections)]);
      list = list.filter((b) => b.collectionId && ids.has(b.collectionId));
    }
    if (filters.tags.length) list = list.filter((b) => filters.tags.every((t) => b.tags.includes(t)));
    if (filters.favoritesOnly) list = list.filter((b) => b.isFavorite);
    if (q) {
      const rank = new Map(search.search(q).map((id, i) => [id, i]));
      list = list.filter((b) => rank.has(b.id));
      if (sort === "relevance") return [...list].sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
    }
    return sortBookmarks(list, sort === "relevance" ? "newest" : sort);
  }, [base, filters.collectionId, filters.tags, filters.favoritesOnly, q, sort, search, collections, collectionsById]);

  const visible = filtered.slice(0, limit);
  const selectedItems = useMemo(
    () => [...selected].map((id) => byId.get(id)).filter((b): b is Bookmark => !!b),
    [selected, byId],
  );
  const selectionMode = selectMode || selectedItems.length > 0;
  const allSelected = filtered.length > 0 && filtered.every((b) => selected.has(b.id));
  const someSelected = !allSelected && filtered.some((b) => selected.has(b.id));

  const onSelect = useCallback(
    (id: string, { range }: { range: boolean }) => {
      setSelected((prev) => {
        const next = new Set(prev);
        if (range && anchor.current) {
          const ids = filtered.map((b) => b.id);
          const a = ids.indexOf(anchor.current);
          const z = ids.indexOf(id);
          if (a !== -1 && z !== -1) {
            for (const x of ids.slice(Math.min(a, z), Math.max(a, z) + 1)) next.add(x);
            return next;
          }
        }
        if (next.has(id)) next.delete(id);
        else next.add(id);
        anchor.current = id;
        return next;
      });
    },
    [filtered],
  );

  const selectedRef = useRef(selected);
  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);
  const dragIdsFor = useCallback(
    (id: string) => () => (selectedRef.current.has(id) ? [...selectedRef.current] : [id]),
    [],
  );

  const clearSelection = () => {
    setSelected(new Set());
    setSelectMode(false);
    anchor.current = null;
  };

  // "/" focuses search, Escape clears selection, Ctrl/Cmd+A selects all in view.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (isEditableTarget(e.target) || document.querySelector("[role=dialog]")) return;
      if (e.key === "/" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === "Escape" && selectedRef.current.size) {
        setSelected(new Set());
        setSelectMode(false);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "a" && (e.target as HTMLElement)?.closest?.("[data-bm-list]")) {
        e.preventDefault();
        setSelected(new Set(filtered.map((b) => b.id)));
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [filtered]);

  // Infinite scroll: render in pages so large libraries stay fast.
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => entries[0].isIntersecting && setLimit((l) => l + PAGE),
      { rootMargin: "600px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [filtered.length, limit]);

  const onListKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End", "j", "k"].includes(e.key)) return;
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-bm-item]")];
    const cur = items.indexOf(document.activeElement as HTMLElement);
    if (cur === -1 && !["Home", "End"].includes(e.key)) return;
    e.preventDefault();
    let next = cur;
    const r = items[cur]?.getBoundingClientRect();
    if (e.key === "Home") next = 0;
    else if (e.key === "End") next = items.length - 1;
    else if (e.key === "ArrowRight") next = Math.min(cur + 1, items.length - 1);
    else if (e.key === "ArrowLeft") next = Math.max(cur - 1, 0);
    else if (view === "list" || !r) next = e.key === "ArrowDown" || e.key === "j" ? Math.min(cur + 1, items.length - 1) : Math.max(cur - 1, 0);
    else {
      // Grid: move to the nearest card in the next/previous row.
      const down = e.key === "ArrowDown" || e.key === "j";
      const rows = items
        .map((el, i) => ({ i, rect: el.closest("article")!.getBoundingClientRect() }))
        .filter(({ rect }) => (down ? rect.top > r.top + 8 : rect.top < r.top - 8));
      if (rows.length) {
        const targetTop = down ? Math.min(...rows.map((x) => x.rect.top)) : Math.max(...rows.map((x) => x.rect.top));
        const sameRow = rows.filter((x) => Math.abs(x.rect.top - targetTop) < 8);
        const card = items[cur].closest("article")!.getBoundingClientRect();
        next = sameRow.reduce((best, x) => (Math.abs(x.rect.left - card.left) < Math.abs(best.rect.left - card.left) ? x : best)).i;
      }
    }
    items[next]?.focus();
    items[next]?.scrollIntoView({ block: "nearest" });
  };

  const hasFilters = !!(filters.q || filters.collectionId || filters.tags.length || filters.favoritesOnly);
  const clearFilters = () => setFilters({ q: "", collectionId: "", tags: [], favoritesOnly: false });

  if (base.length === 0) {
    return <EmptyState icon={empty.icon} art={empty.art} title={empty.title} description={empty.description} actions={empty.actions} className="py-20" />;
  }

  const ids = selectedItems.map((b) => b.id);

  return (
    <div className="flex flex-col gap-4">
      <LibraryToolbar
        filters={filters}
        setFilters={setFilters}
        sort={sort}
        setSort={(s) =>
          startTransition(() => {
            if (filters.q.trim()) setSearchSort(s);
            if (s !== "relevance") {
              setLocalSort(undefined);
              setPrefs({ sort: s });
            }
          })
        }
        view={view}
        setView={(v) => startTransition(() => setPrefs({ view: v }))}
        showCollectionFilter={showCollectionFilter}
        showFavoritesFilter={showFavoritesFilter}
        searchRef={searchRef}
        onCommitSearch={() => pushSearch(filters.q)}
      />

      <div className="flex min-h-6 flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        <label className="flex items-center gap-2.5 text-ink-2">
          <Checkbox
            label={allSelected ? "Deselect all" : "Select all in view"}
            checked={allSelected ? true : someSelected ? "indeterminate" : false}
            onCheckedChange={() => (allSelected ? clearSelection() : setSelected(new Set(filtered.map((b) => b.id))))}
          />
          <span className="tabular">
            {selectedItems.length > 0 ? `${selectedItems.length} of ${pluralize(filtered.length, "bookmark")} selected` : pluralize(filtered.length, "bookmark")}
          </span>
        </label>
        {hasFilters && (
          <>
            <button type="button" onClick={clearFilters} className="text-sm font-medium text-brand hover:underline dark:text-accent">
              Clear filters
            </button>
            {!archivedMode && (
              <button
                type="button"
                onClick={() =>
                  setSmartDialog({
                    open: true,
                    rules: {
                      ...baseRules,
                      q: filters.q.trim() || undefined,
                      collectionId: filters.collectionId || baseRules?.collectionId,
                      tags: filters.tags.length ? filters.tags : undefined,
                      favoritesOnly: filters.favoritesOnly || baseRules?.favoritesOnly,
                    },
                  })
                }
                className="text-sm font-medium text-ink-2 hover:text-ink"
              >
                Save as smart collection
              </button>
            )}
          </>
        )}
        <button
          type="button"
          onClick={() => (selectionMode ? clearSelection() : setSelectMode(true))}
          className="ml-auto text-sm font-medium text-ink-2 hover:text-ink [@media(hover:hover)]:hidden"
        >
          {selectionMode ? "Done" : "Select"}
        </button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<SearchX />}
          art="search"
          title="No matching bookmarks found."
          description="Try a different search or remove some filters."
          actions={<Button onClick={clearFilters}>Clear filters</Button>}
        />
      ) : (
        <div data-bm-list onKeyDown={onListKeyDown}>
          {view === "grid" ? (
            <div
              className={cn(
                "grid grid-cols-1 min-[560px]:grid-cols-2",
                density === "compact"
                  ? "gap-2 lg:grid-cols-[repeat(auto-fill,minmax(240px,1fr))]"
                  : "gap-3 lg:grid-cols-[repeat(auto-fill,minmax(280px,1fr))]",
              )}
            >
              {visible.map((b) => (
                <ViewTransition key={b.id}>
                  <div className="min-w-0">
                    <BookmarkCard
                      b={b}
                      selected={selected.has(b.id)}
                      selectionMode={selectionMode}
                      onSelect={onSelect}
                      dragIds={dragIdsFor(b.id)}
                      showCollection={showCollection}
                      compact={density === "compact"}
                    />
                  </div>
                </ViewTransition>
              ))}
            </div>
          ) : (
            <div role="table" aria-label="Bookmarks" className="overflow-hidden rounded-xl border border-line bg-surface">
              <div role="rowgroup">
                {visible.map((b) => (
                  <ViewTransition key={b.id}>
                    <div>
                      <BookmarkRow
                        b={b}
                        selected={selected.has(b.id)}
                        selectionMode={selectionMode}
                        onSelect={onSelect}
                        dragIds={dragIdsFor(b.id)}
                        showCollection={showCollection}
                        compact={density === "compact"}
                      />
                    </div>
                  </ViewTransition>
                ))}
              </div>
            </div>
          )}
          {visible.length < filtered.length && <div ref={sentinel} className="h-10" aria-hidden />}
        </div>
      )}

      {selectedItems.length > 0 && (
        <BulkBar count={selectedItems.length} onClear={clearSelection}>
          <BulkButton icon={<FolderInput />} label="Move" onClick={() => actions.moveDialog(ids)} />
          <BulkButton icon={<Tag />} label="Tag" onClick={() => actions.tagDialog(ids)} />
          <BulkButton
            icon={<Star />}
            label={selectedItems.every((b) => b.isFavorite) ? "Unfavorite" : "Favorite"}
            onClick={() => void actions.favorite(ids, !selectedItems.every((b) => b.isFavorite))}
          />
          {archivedMode ? (
            <BulkButton
              icon={<ArchiveRestore />}
              label="Restore"
              onClick={() => {
                void actions.archive(ids, false);
                clearSelection();
              }}
            />
          ) : (
            <BulkButton
              icon={<Archive />}
              label="Archive"
              onClick={() => {
                void actions.archive(ids, true);
                clearSelection();
              }}
            />
          )}
          <BulkButton
            icon={<Trash2 />}
            label="Delete"
            danger
            onClick={async () => {
              if (await actions.remove(selectedItems)) clearSelection();
            }}
          />
        </BulkBar>
      )}
    </div>
  );
}

function BulkBar({ count, onClear, children }: { count: number; onClear: () => void; children: ReactNode }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(76px+env(safe-area-inset-bottom))] z-40 flex justify-center px-3 md:bottom-6">
      <div
        role="toolbar"
        aria-label="Bulk actions"
        className="pointer-events-auto flex max-w-full animate-in items-center gap-1 overflow-x-auto rounded-xl border border-line bg-surface p-1.5 shadow-pop"
      >
        <span className="tabular whitespace-nowrap px-2.5 text-sm font-medium text-ink">{count} selected</span>
        <span className="mx-0.5 h-5 w-px bg-line" aria-hidden />
        {children}
        <span className="mx-0.5 h-5 w-px bg-line" aria-hidden />
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear selection"
          className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-3 hover:bg-hover hover:text-ink"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}

function BulkButton({
  icon,
  label,
  onClick,
  danger,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition-colors [&_svg]:size-4",
        danger ? "text-danger hover:bg-danger-soft" : "text-ink-2 hover:bg-hover hover:text-ink",
      )}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

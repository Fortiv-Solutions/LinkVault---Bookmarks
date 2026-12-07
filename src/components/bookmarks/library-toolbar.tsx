"use client";

import { Popover } from "radix-ui";
import { ArrowDownUp, Check, ChevronDown, LayoutGrid, List, Search, Star, Tags, X } from "lucide-react";
import { forwardRef, useMemo, useState } from "react";
import { useLibrary } from "@/hooks/use-library";
import type { SortKey, ViewMode } from "@/lib/types";
import { UNSORTED_ID } from "@/lib/types";
import { cn } from "@/lib/utils";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, MenuCheckItem } from "@/components/ui/menu";
import { Kbd, Segmented } from "@/components/ui/misc";
import { MENU_SURFACE } from "@/components/ui/menu";

export type SortOption = SortKey | "relevance";

export const SORT_LABELS: Record<SortOption, string> = {
  relevance: "Best match",
  newest: "Newest first",
  oldest: "Oldest first",
  alpha: "Alphabetical",
  updated: "Recently updated",
  visited: "Most opened",
};

const CHIP =
  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-sm font-medium transition-colors duration-150 [&_svg]:size-4";
const CHIP_IDLE = "border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink";
const CHIP_ACTIVE = "border-soft bg-pale text-deep";

export interface Filters {
  q: string;
  collectionId: string;
  tags: string[];
  favoritesOnly: boolean;
}

export const SearchField = forwardRef<
  HTMLInputElement,
  { value: string; onChange: (v: string) => void; placeholder?: string; className?: string; onCommit?: () => void }
>(function SearchField({ value, onChange, placeholder = "Search this view…", className, onCommit }, ref) {
  return (
    <div className={cn("relative", className)}>
      <Search aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
      <input
        ref={ref}
        type="search"
        value={value}
        aria-label="Search bookmarks"
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onCommit}
        onKeyDown={(e) => {
          if (e.key === "Escape" && value) {
            e.stopPropagation();
            onChange("");
          }
          if (e.key === "Enter") onCommit?.();
        }}
        className="h-8 w-full rounded-lg border border-line bg-surface pl-8 pr-14 text-base text-ink transition-[border-color,box-shadow] duration-150 [&::-webkit-search-cancel-button]:hidden hover:border-line-strong focus:border-accent focus:outline-none focus:ring-[3px] focus:ring-[var(--ring)] sm:text-sm"
      />
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange("")}
          className="absolute right-1.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-ink-3 hover:bg-hover hover:text-ink"
        >
          <X className="size-3.5" />
        </button>
      ) : (
        <Kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 sm:inline-flex">/</Kbd>
      )}
    </div>
  );
});

function TagFilter({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const { tags } = useLibrary();
  const [q, setQ] = useState("");
  const list = useMemo(
    () => tags.filter((t) => t.count > 0 && t.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 60),
    [tags, q],
  );
  const toggle = (name: string) =>
    onChange(value.includes(name) ? value.filter((t) => t !== name) : [...value, name]);

  return (
    <Popover.Root onOpenChange={(o) => !o && setQ("")}>
      <Popover.Trigger className={cn(CHIP, value.length ? CHIP_ACTIVE : CHIP_IDLE)}>
        <Tags />
        {value.length ? `${value.length} ${value.length === 1 ? "tag" : "tags"}` : "Tags"}
        <ChevronDown className="!size-3.5 opacity-60" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={6} className={cn(MENU_SURFACE, "w-64 p-0")}>
          <div className="border-b border-line p-2">
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Filter tags…"
              aria-label="Filter tags"
              className="h-8 w-full rounded-md bg-surface-2 px-2.5 text-base text-ink outline-none placeholder:text-ink-3 focus:ring-2 focus:ring-[var(--ring)] sm:text-sm"
            />
          </div>
          <div role="listbox" aria-multiselectable className="scrollbar-none max-h-72 overflow-y-auto overscroll-contain p-1">
            {list.length === 0 && <p className="px-2 py-6 text-center text-sm text-ink-3">No tags found</p>}
            {list.map((t) => {
              const on = value.includes(t.name);
              return (
                <button
                  key={t.name}
                  type="button"
                  role="option"
                  aria-selected={on}
                  onClick={() => toggle(t.name)}
                  className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-hover"
                >
                  <span
                    className={cn(
                      "grid size-4 place-items-center rounded-[5px] border",
                      on ? "border-brand bg-brand text-white" : "border-line-strong",
                    )}
                  >
                    {on && <Check className="size-3" strokeWidth={3} />}
                  </span>
                  <span className="flex-1 truncate">{t.name}</span>
                  <span className="tabular text-xs text-ink-3">{t.count}</span>
                </button>
              );
            })}
          </div>
          {value.length > 0 && (
            <div className="border-t border-line p-1">
              <button type="button" onClick={() => onChange([])} className="h-8 w-full rounded-md px-2 text-left text-sm text-ink-2 hover:bg-hover">
                Clear tag filter
              </button>
            </div>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function LibraryToolbar({
  filters,
  setFilters,
  sort,
  setSort,
  view,
  setView,
  showCollectionFilter,
  showFavoritesFilter,
  searchRef,
  onCommitSearch,
}: {
  filters: Filters;
  setFilters: (f: Partial<Filters>) => void;
  sort: SortOption;
  setSort: (s: SortOption) => void;
  view: ViewMode;
  setView: (v: ViewMode) => void;
  showCollectionFilter: boolean;
  showFavoritesFilter: boolean;
  searchRef: React.Ref<HTMLInputElement>;
  onCommitSearch: () => void;
}) {
  const { tree, collectionsById, unsortedCount } = useLibrary();
  const selectedCollection =
    filters.collectionId === UNSORTED_ID ? "Unsorted" : collectionsById.get(filters.collectionId)?.name;

  return (
    <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
      <SearchField
        ref={searchRef}
        value={filters.q}
        onChange={(q) => setFilters({ q })}
        onCommit={onCommitSearch}
        className="w-full lg:max-w-[300px] lg:flex-1"
      />
      <div className="scrollbar-none -mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0 lg:flex-1 lg:overflow-visible">
        {showCollectionFilter && (
          <DropdownMenu>
            <DropdownMenuTrigger className={cn(CHIP, filters.collectionId ? CHIP_ACTIVE : CHIP_IDLE, "max-w-[220px]")}>
              <span className="truncate">{selectedCollection ?? "Collection"}</span>
              <ChevronDown className="!size-3.5 opacity-60" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="max-h-80 overflow-y-auto">
              <MenuCheckItem kind="dropdown" checked={!filters.collectionId} onSelect={() => setFilters({ collectionId: "" })}>
                All collections
              </MenuCheckItem>
              {unsortedCount > 0 && (
                <MenuCheckItem
                  kind="dropdown"
                  checked={filters.collectionId === UNSORTED_ID}
                  onSelect={() => setFilters({ collectionId: UNSORTED_ID })}
                >
                  Unsorted
                </MenuCheckItem>
              )}
              {tree.map(({ collection: c, depth }) => (
                <MenuCheckItem
                  key={c.id}
                  kind="dropdown"
                  indent={depth}
                  checked={filters.collectionId === c.id}
                  onSelect={() => setFilters({ collectionId: c.id })}
                >
                  {c.name}
                </MenuCheckItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <TagFilter value={filters.tags} onChange={(tags) => setFilters({ tags })} />
        {showFavoritesFilter && (
          <button
            type="button"
            aria-pressed={filters.favoritesOnly}
            onClick={() => setFilters({ favoritesOnly: !filters.favoritesOnly })}
            className={cn(CHIP, filters.favoritesOnly ? CHIP_ACTIVE : CHIP_IDLE)}
          >
            <Star className={cn(filters.favoritesOnly && "fill-current")} />
            Favorites
          </button>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-2 pl-2">
          <DropdownMenu>
            <DropdownMenuTrigger className={cn(CHIP, CHIP_IDLE)} aria-label={`Sort: ${SORT_LABELS[sort]}`}>
              <ArrowDownUp />
              <span className="hidden md:inline">{SORT_LABELS[sort]}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              {(Object.keys(SORT_LABELS) as SortOption[])
                .filter((k) => k !== "relevance" || filters.q.trim())
                .map((k) => (
                  <MenuCheckItem key={k} kind="dropdown" checked={sort === k} onSelect={() => setSort(k)}>
                    {SORT_LABELS[k]}
                  </MenuCheckItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Segmented
            label="Layout"
            value={view}
            onChange={setView}
            size="sm"
            options={[
              { value: "grid", label: null, icon: <LayoutGrid />, title: "Grid view" },
              { value: "list", label: null, icon: <List />, title: "List view" },
            ]}
          />
        </div>
      </div>
    </div>
  );
}

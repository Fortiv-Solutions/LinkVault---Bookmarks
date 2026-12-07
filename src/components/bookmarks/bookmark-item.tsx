"use client";

import { BookOpen, Pin, Star } from "lucide-react";
import { HoverCard } from "radix-ui";
import { memo, type DragEvent, type KeyboardEvent, type MouseEvent, type ReactElement } from "react";
import { useBookmarkActions } from "@/hooks/use-bookmark-actions";
import { useLibrary } from "@/hooks/use-library";
import { recordVisit } from "@/lib/repo";
import { longDate, shortDate } from "@/lib/time";
import type { Bookmark } from "@/lib/types";
import { cn } from "@/lib/utils";
import { usePrefs } from "@/state/prefs";
import { CollectionIcon } from "@/components/collections/collection-icon";
import { Checkbox, Tooltip } from "@/components/ui/misc";
import { BookmarkContextMenu, BookmarkMenuButton } from "./bookmark-menu";
import { Favicon } from "./favicon";

export const DRAG_MIME = "application/x-linkvault-ids";

export interface ItemProps {
  b: Bookmark;
  selected: boolean;
  selectionMode: boolean;
  onSelect: (id: string, opts: { range: boolean }) => void;
  dragIds: () => string[];
  showCollection?: boolean;
  compact?: boolean;
}

/** Behaviour shared by cards and rows: link click, selection, keys, drag. */
function useItemHandlers({ b, selectionMode, onSelect, dragIds }: ItemProps) {
  const actions = useBookmarkActions();
  const openInNewTab = usePrefs((s) => s.openInNewTab);

  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (selectionMode || e.shiftKey) {
      e.preventDefault();
      onSelect(b.id, { range: e.shiftKey });
      return;
    }
    // The anchor already carries the right target, so the browser navigates natively.
    void recordVisit(b.id);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.key) {
      case " ":
      case "x":
        e.preventDefault();
        onSelect(b.id, { range: e.shiftKey });
        break;
      case "e":
        e.preventDefault();
        actions.edit(b);
        break;
      case "f":
        e.preventDefault();
        void actions.favorite([b.id], !b.isFavorite);
        break;
      case "p":
        if (b.isArchived) return;
        e.preventDefault();
        void actions.pin([b.id], !b.isPinned);
        break;
      case "Delete":
      case "Backspace":
        e.preventDefault();
        void actions.remove([b]);
        break;
    }
  };

  const onDragStart = (e: DragEvent) => {
    const ids = dragIds();
    e.dataTransfer.setData(DRAG_MIME, JSON.stringify(ids));
    e.dataTransfer.effectAllowed = "copyMove";
    document.documentElement.dataset.dragging = "bookmarks";
  };
  const onDragEnd = () => {
    delete document.documentElement.dataset.dragging;
  };

  return {
    actions,
    linkProps: {
      href: b.url,
      target: openInNewTab ? "_blank" : undefined,
      rel: "noopener noreferrer",
      onClick,
      onAuxClick: (e: MouseEvent<HTMLAnchorElement>) => {
        if (e.button === 1) void recordVisit(b.id);
      },
      onKeyDown,
      onDragStart,
      onDragEnd,
      "data-bm-item": b.id,
    },
  };
}

function SelectOrIcon({
  b,
  selected,
  selectionMode,
  onSelect,
  size,
}: Pick<ItemProps, "b" | "selected" | "selectionMode" | "onSelect"> & { size: "sm" | "md" }) {
  return (
    <div className={cn("relative z-10 grid shrink-0 place-items-center", size === "md" ? "size-8" : "size-5")}>
      <Favicon
        domain={b.domain}
        size={size}
        className={cn(
          "transition-opacity duration-150",
          (selected || selectionMode) && "opacity-0",
          !selected && !selectionMode && "[@media(hover:hover)]:group-hover:opacity-0",
        )}
      />
      <Checkbox
        label={`Select ${b.title}`}
        checked={selected}
        onClick={(e) => {
          e.stopPropagation();
          if (e.shiftKey) {
            e.preventDefault();
            onSelect(b.id, { range: true });
          }
        }}
        onCheckedChange={() => onSelect(b.id, { range: false })}
        className={cn(
          "absolute transition-opacity duration-150",
          selected || selectionMode ? "opacity-100" : "opacity-0 focus-visible:opacity-100 [@media(hover:hover)]:group-hover:opacity-100",
        )}
      />
    </div>
  );
}

function QuickActions({ b, className }: { b: Bookmark; className?: string }) {
  const actions = useBookmarkActions();
  const reveal = "[@media(hover:hover)]:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100";
  return (
    <div className={cn("relative z-10 flex shrink-0 items-center gap-0.5", className)}>
      {!b.isArchived && (
        <Tooltip label={b.isPinned ? "Unpin" : "Pin to dashboard"}>
          <button
            type="button"
            aria-label={b.isPinned ? `Unpin ${b.title}` : `Pin ${b.title}`}
            aria-pressed={b.isPinned}
            onClick={() => void actions.pin([b.id], !b.isPinned)}
            className={cn(
              "grid size-7 place-items-center rounded-md transition-[background-color,color,opacity] duration-150 hover:bg-hover",
              b.isPinned ? "text-brand" : cn("text-ink-3 hover:text-ink", reveal),
            )}
          >
            <Pin className={cn("size-[15px]", b.isPinned && "fill-current")} />
          </button>
        </Tooltip>
      )}
      <Tooltip label={b.isFavorite ? "Remove from favorites" : "Add to favorites"}>
        <button
          type="button"
          aria-label={b.isFavorite ? `Remove ${b.title} from favorites` : `Add ${b.title} to favorites`}
          aria-pressed={b.isFavorite}
          onClick={() => void actions.favorite([b.id], !b.isFavorite)}
          className={cn(
            "grid size-7 place-items-center rounded-md transition-[background-color,color,opacity] duration-150 hover:bg-hover",
            b.isFavorite ? "text-brand" : cn("text-ink-3 hover:text-ink", reveal),
          )}
        >
          <Star className={cn("size-[15px]", b.isFavorite && "fill-current")} />
        </button>
      </Tooltip>
      <BookmarkMenuButton b={b} />
    </div>
  );
}

function CollectionLabel({ id }: { id: string | null }) {
  const { collectionsById } = useLibrary();
  const c = id ? collectionsById.get(id) : undefined;
  if (!c) return <span className="truncate text-xs text-ink-3">Unsorted</span>;
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 text-xs text-ink-2">
      <CollectionIcon icon={c.icon} color={c.color} size="xs" />
      <span className="truncate">{c.name}</span>
    </span>
  );
}

function TagList({ tags, max }: { tags: string[]; max: number }) {
  if (!tags.length) return null;
  const shown = tags.slice(0, max);
  return (
    <span className="flex min-w-0 items-center gap-1">
      {shown.map((t) => (
        <span key={t} className="truncate rounded-[5px] bg-surface-2 px-1.5 py-px text-2xs font-medium text-ink-2">
          {t}
        </span>
      ))}
      {tags.length > max && <span className="text-2xs text-ink-3">+{tags.length - max}</span>}
    </span>
  );
}

/* Hover preview ------------------------------------------------------------ */

function HoverPreview({ b, children }: { b: Bookmark; children: ReactElement }) {
  const { collectionsById } = useLibrary();
  const c = b.collectionId ? collectionsById.get(b.collectionId) : undefined;
  return (
    <HoverCard.Root openDelay={650} closeDelay={80}>
      <HoverCard.Trigger asChild>{children}</HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content
          side="right"
          align="start"
          sideOffset={10}
          collisionPadding={16}
          className="z-50 w-[320px] rounded-xl border border-line bg-surface p-4 text-sm shadow-pop outline-none data-[state=open]:animate-pop"
        >
          <div className="flex items-start gap-3">
            <Favicon domain={b.domain} size="md" />
            <div className="min-w-0">
              <p className="font-medium leading-5 text-ink">{b.title}</p>
              <p className="mt-0.5 break-all text-xs text-ink-3">{b.url.replace(/^https?:\/\//, "")}</p>
            </div>
          </div>
          {b.description && <p className="mt-3 text-ink-2">{b.description}</p>}
          {b.notes && (
            <div className="mt-3 rounded-lg bg-surface-2 px-3 py-2">
              <p className="text-xs font-medium text-ink-3">Notes</p>
              <p className="mt-0.5 whitespace-pre-line text-ink-2">{b.notes.length > 280 ? `${b.notes.slice(0, 280)}…` : b.notes}</p>
            </div>
          )}
          {b.tags.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1">
              {b.tags.map((t) => (
                <span key={t} className="rounded-[5px] bg-pale px-1.5 py-px text-2xs font-medium text-deep">
                  {t}
                </span>
              ))}
            </div>
          )}
          <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-line pt-3 text-xs">
            <dt className="text-ink-3">Collection</dt>
            <dd className="truncate text-right text-ink-2">{c?.name ?? "Unsorted"}</dd>
            <dt className="text-ink-3">Added</dt>
            <dd className="text-right text-ink-2" title={longDate(b.createdAt)}>{shortDate(b.createdAt)}</dd>
            <dt className="text-ink-3">Opened</dt>
            <dd className="text-right text-ink-2">
              {b.visitCount ? `${b.visitCount} ${b.visitCount === 1 ? "time" : "times"}` : "Never"}
            </dd>
          </dl>
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}

/* Grid card --------------------------------------------------------------- */

export const BookmarkCard = memo(function BookmarkCard(props: ItemProps) {
  const { b, selected, showCollection = true, compact } = props;
  const { linkProps } = useItemHandlers(props);
  const unread = b.inReadingList && !b.isRead;

  return (
    <BookmarkContextMenu b={b}>
      <article
        className={cn(
          "group relative flex h-full flex-col rounded-xl border bg-surface transition-[border-color,box-shadow,background-color] duration-150",
          compact ? "min-h-[108px] p-3" : "min-h-[156px] p-4",
          selected
            ? "border-accent bg-pale/40 ring-1 ring-accent"
            : "border-line hover:border-line-strong hover:shadow-card",
        )}
      >
        <div className="flex items-start gap-3">
          <SelectOrIcon {...props} size="md" />
          <div className="min-w-0 flex-1">
            <HoverPreview b={b}>
              <a
                {...linkProps}
                className="block truncate text-[14.5px] font-medium leading-5 text-ink outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-accent"
              >
                {b.title}
              </a>
            </HoverPreview>
            <p className="mt-0.5 truncate text-xs text-ink-3">{b.domain}</p>
          </div>
          <QuickActions b={b} className="-mr-1.5 -mt-1" />
        </div>

        {!compact && (
          <p className="mt-3 line-clamp-2 min-h-10 text-sm text-ink-2">
            {b.description || <span className="text-ink-3">{b.url.replace(/^https?:\/\/(www\.)?/, "")}</span>}
          </p>
        )}

        <div className={cn("mt-auto flex min-w-0 items-center gap-3", compact ? "pt-2.5" : "pt-3")}>
          {showCollection && <CollectionLabel id={b.collectionId} />}
          <span className="ml-auto flex min-w-0 items-center gap-2">
            {unread && (
              <Tooltip label="In reading list">
                <span className="relative z-10 text-accent">
                  <BookOpen className="size-3.5" aria-label="In reading list" />
                </span>
              </Tooltip>
            )}
            <TagList tags={b.tags} max={2} />
          </span>
        </div>
      </article>
    </BookmarkContextMenu>
  );
});

/* List row ---------------------------------------------------------------- */

export const BookmarkRow = memo(function BookmarkRow(props: ItemProps) {
  const { b, selected, showCollection = true, compact } = props;
  const { linkProps } = useItemHandlers(props);
  const unread = b.inReadingList && !b.isRead;

  return (
    <BookmarkContextMenu b={b}>
      <div
        role="row"
        className={cn(
          compact ? "h-10" : "h-[52px]",
          "group relative flex items-center gap-3 border-b border-line px-3 transition-colors duration-150 last:border-b-0 sm:px-4",
          selected ? "bg-pale/60" : "hover:bg-hover/60",
        )}
      >
        <SelectOrIcon {...props} size="sm" />
        <div className="flex min-w-0 flex-1 items-baseline gap-2.5">
          <HoverPreview b={b}>
            <a
              {...linkProps}
              className="truncate text-[14px] font-medium text-ink outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent"
            >
              {b.title}
            </a>
          </HoverPreview>
          <span className="hidden shrink-0 truncate text-xs text-ink-3 sm:inline">{b.domain}</span>
          {unread && <BookOpen className="size-3.5 shrink-0 self-center text-accent" aria-label="In reading list" />}
        </div>
        {showCollection && (
          <div className="hidden w-[180px] shrink-0 md:flex">
            <CollectionLabel id={b.collectionId} />
          </div>
        )}
        <div className="hidden w-[170px] shrink-0 lg:flex">
          <TagList tags={b.tags} max={2} />
        </div>
        <time dateTime={new Date(b.createdAt).toISOString()} className="hidden w-[84px] shrink-0 text-right text-xs tabular text-ink-3 sm:block">
          {shortDate(b.createdAt)}
        </time>
        <QuickActions b={b} className="-mr-1.5" />
      </div>
    </BookmarkContextMenu>
  );
});

"use client";

import {
  Archive,
  ArchiveRestore,
  BookmarkCheck,
  BookOpen,
  Copy,
  ExternalLink,
  FolderInput,
  Inbox,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Star,
  StarOff,
  SquareArrowOutUpRight,
  Tag,
  Trash2,
} from "lucide-react";
import type { ReactNode } from "react";
import { useBookmarkActions } from "@/hooks/use-bookmark-actions";
import { useLibrary } from "@/hooks/use-library";
import type { Bookmark } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CollectionGlyph } from "@/components/collections/collection-icon";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  MenuCheckItem,
  MenuItem,
  MenuSeparator,
  MenuSub,
  type MenuKind,
} from "@/components/ui/menu";

function BookmarkMenuItems({ b, kind }: { b: Bookmark; kind: MenuKind }) {
  const a = useBookmarkActions();
  const { tree } = useLibrary();

  return (
    <>
      <MenuItem kind={kind} icon={<SquareArrowOutUpRight />} onSelect={() => a.open(b, "same")}>
        Open link
      </MenuItem>
      <MenuItem kind={kind} icon={<ExternalLink />} onSelect={() => a.open(b, "new")}>
        Open in new tab
      </MenuItem>
      <MenuItem kind={kind} icon={<Copy />} onSelect={() => void a.copy(b)}>
        Copy URL
      </MenuItem>
      <MenuSeparator kind={kind} />
      <MenuItem kind={kind} icon={<Pencil />} onSelect={() => a.edit(b)} shortcut="E">
        Edit
      </MenuItem>
      <MenuSub kind={kind} icon={<FolderInput />} label="Move to collection">
        <MenuCheckItem kind={kind} checked={!b.collectionId} onSelect={() => void a.move([b.id], null)} icon={<Inbox />}>
          Unsorted
        </MenuCheckItem>
        {tree.map(({ collection: c, depth }) => (
          <MenuCheckItem
            key={c.id}
            kind={kind}
            indent={depth}
            checked={b.collectionId === c.id}
            onSelect={() => void a.move([b.id], c.id)}
            icon={<CollectionGlyph icon={c.icon} />}
          >
            {c.name}
          </MenuCheckItem>
        ))}
      </MenuSub>
      <MenuItem kind={kind} icon={<Tag />} onSelect={() => a.tagDialog([b.id])}>
        Add tags
      </MenuItem>
      <MenuSeparator kind={kind} />
      <MenuItem
        kind={kind}
        icon={b.isFavorite ? <StarOff /> : <Star />}
        onSelect={() => void a.favorite([b.id], !b.isFavorite)}
        shortcut="F"
      >
        {b.isFavorite ? "Remove from favorites" : "Add to favorites"}
      </MenuItem>
      {!b.isArchived && (
        <MenuItem kind={kind} icon={b.isPinned ? <PinOff /> : <Pin />} onSelect={() => void a.pin([b.id], !b.isPinned)} shortcut="P">
          {b.isPinned ? "Unpin" : "Pin"}
        </MenuItem>
      )}
      {b.inReadingList ? (
        <>
          <MenuItem kind={kind} icon={<BookmarkCheck />} onSelect={() => void a.markRead([b.id], !b.isRead)}>
            {b.isRead ? "Mark as unread" : "Mark as read"}
          </MenuItem>
          <MenuItem kind={kind} icon={<BookOpen />} onSelect={() => void a.readingList([b.id], false)}>
            Remove from reading list
          </MenuItem>
        </>
      ) : (
        <MenuItem kind={kind} icon={<BookOpen />} onSelect={() => void a.readingList([b.id], true)}>
          Add to reading list
        </MenuItem>
      )}
      <MenuSeparator kind={kind} />
      <MenuItem
        kind={kind}
        icon={b.isArchived ? <ArchiveRestore /> : <Archive />}
        onSelect={() => void a.archive([b.id], !b.isArchived)}
      >
        {b.isArchived ? "Restore from archive" : "Archive"}
      </MenuItem>
      <MenuItem kind={kind} icon={<Trash2 />} tone="danger" onSelect={() => void a.remove([b])} shortcut="Del">
        Delete
      </MenuItem>
    </>
  );
}

export function BookmarkMenuButton({ b, className }: { b: Bookmark; className?: string }) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label={`More actions for ${b.title}`}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "grid size-7 place-items-center rounded-md text-ink-3 transition-colors hover:bg-hover hover:text-ink data-[state=open]:bg-hover data-[state=open]:text-ink",
          className,
        )}
      >
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent onClick={(e) => e.stopPropagation()}>
        <BookmarkMenuItems b={b} kind="dropdown" />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function BookmarkContextMenu({ b, children }: { b: Bookmark; children: ReactNode }) {
  return (
    <ContextMenu modal={false}>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent>
        <BookmarkMenuItems b={b} kind="context" />
      </ContextMenuContent>
    </ContextMenu>
  );
}

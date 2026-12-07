export type BookmarkSource =
  | "manual"
  | "chrome-import"
  | "html-import"
  | "json-import"
  | "sample";

export interface Bookmark {
  id: string;
  title: string;
  url: string;
  /** Normalized key used for duplicate detection. */
  urlKey: string;
  domain: string;
  favicon?: string;
  description: string;
  notes: string;
  collectionId: string | null;
  tags: string[];
  createdAt: number;
  updatedAt: number;
  isFavorite: boolean;
  isPinned: boolean;
  pinnedAt?: number;
  isArchived: boolean;
  inReadingList: boolean;
  isRead: boolean;
  source: BookmarkSource;
  /** Original browser folder path, preserved on import. */
  folderPath?: string;
  visitCount: number;
  lastVisitedAt?: number;
}

export type CollectionColor =
  | "blue"
  | "sky"
  | "navy"
  | "teal"
  | "green"
  | "amber"
  | "slate";

export interface Collection {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: CollectionColor;
  parentId: string | null;
  order: number;
  createdAt: number;
  updatedAt: number;
}

export interface Tag {
  name: string;
  createdAt: number;
}

export interface ImportRecord {
  id: string;
  source: "chrome-html" | "netscape-html" | "json";
  fileName: string;
  createdAt: number;
  added: number;
  duplicates: number;
  skipped: number;
  collectionsCreated: number;
}

export interface MetaEntry {
  key: string;
  value: unknown;
}

/** A saved filter that updates itself as the library changes. */
export interface SmartRules {
  q?: string;
  tags?: string[];
  collectionId?: string;
  favoritesOnly?: boolean;
  unreadOnly?: boolean;
  neverOpened?: boolean;
  addedWithinDays?: number;
  openedWithinDays?: number;
}

export interface SmartCollection {
  id: string;
  name: string;
  icon: string;
  rules: SmartRules;
  order: number;
  createdAt: number;
  updatedAt: number;
}

export type Density = "comfortable" | "compact";

export type SortKey = "newest" | "oldest" | "alpha" | "updated" | "visited";
export type ViewMode = "grid" | "list";
export type ThemePref = "light" | "dark" | "system";

export const UNSORTED_ID = "unsorted";

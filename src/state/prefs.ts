"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Density, SortKey, ThemePref, ViewMode } from "@/lib/types";

/** Small UI preferences. Bookmark data lives in IndexedDB, never here. */
interface Prefs {
  theme: ThemePref;
  sidebarCollapsed: boolean;
  view: ViewMode;
  sort: SortKey;
  openInNewTab: boolean;
  /** File new bookmarks into a collection, with tags, automatically. */
  autoClassify: boolean;
  showFavicons: boolean;
  lastCollectionId: string | null;
  recentSearches: string[];
  expandedCollections: string[];
  tagsOpen: boolean;
  density: Density;
  dockMode: "pinned" | "used";
  cleanupDismissedAt: number;
  smartOpen: boolean;
  set: (patch: Partial<Omit<Prefs, "set" | "pushSearch" | "toggleExpanded">>) => void;
  pushSearch: (q: string) => void;
  toggleExpanded: (id: string, open?: boolean) => void;
}

export const PREFS_KEY = "linkvault-prefs";

export const usePrefs = create<Prefs>()(
  persist(
    (set, get) => ({
      theme: "system",
      sidebarCollapsed: false,
      view: "grid",
      sort: "newest",
      openInNewTab: true,
      autoClassify: true,
      showFavicons: true,
      lastCollectionId: null,
      recentSearches: [],
      expandedCollections: [],
      tagsOpen: false,
      density: "comfortable",
      dockMode: "pinned",
      cleanupDismissedAt: 0,
      smartOpen: true,
      set: (patch) => set(patch),
      pushSearch: (q) => {
        const query = q.trim();
        if (query.length < 2) return;
        const rest = get().recentSearches.filter((s) => s.toLowerCase() !== query.toLowerCase());
        set({ recentSearches: [query, ...rest].slice(0, 6) });
      },
      toggleExpanded: (id, open) => {
        const cur = new Set(get().expandedCollections);
        const shouldOpen = open ?? !cur.has(id);
        if (shouldOpen) cur.add(id);
        else cur.delete(id);
        set({ expandedCollections: [...cur] });
      },
    }),
    {
      name: PREFS_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        theme: s.theme,
        sidebarCollapsed: s.sidebarCollapsed,
        view: s.view,
        sort: s.sort,
        openInNewTab: s.openInNewTab,
        autoClassify: s.autoClassify,
        showFavicons: s.showFavicons,
        lastCollectionId: s.lastCollectionId,
        recentSearches: s.recentSearches,
        expandedCollections: s.expandedCollections,
        tagsOpen: s.tagsOpen,
        density: s.density,
        dockMode: s.dockMode,
        cleanupDismissedAt: s.cleanupDismissedAt,
        smartOpen: s.smartOpen,
      }),
    },
  ),
);

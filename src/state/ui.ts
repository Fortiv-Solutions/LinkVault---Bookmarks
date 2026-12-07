"use client";

import { create } from "zustand";

export interface BookmarkDraft {
  url?: string;
  title?: string;
  description?: string;
  collectionId?: string | null;
  /** Opened from the "Save to LinkVault" button in a small popup window. */
  fromPopup?: boolean;
}

interface ConfirmRequest {
  title: string;
  description?: string;
  confirmLabel: string;
  tone?: "danger" | "default";
  /** If set, the user must type this text to enable the confirm button. */
  typeToConfirm?: string;
  resolve: (ok: boolean) => void;
}

interface UIState {
  bookmarkDialog: { open: boolean; editId?: string; draft?: BookmarkDraft };
  collectionDialog: { open: boolean; editId?: string; parentId?: string | null };
  deleteCollectionId: string | null;
  moveIds: string[] | null;
  tagIds: string[] | null;
  commandOpen: boolean;
  mobileNavOpen: boolean;
  confirmRequest: ConfirmRequest | null;
  smartDialog: { open: boolean; editId?: string; rules?: import("@/lib/types").SmartRules };
  setSmartDialog: (d: { open: boolean; editId?: string; rules?: import("@/lib/types").SmartRules }) => void;
  duplicatesOpen: boolean;
  setDuplicatesOpen: (open: boolean) => void;

  openAddBookmark: (draft?: BookmarkDraft) => void;
  openEditBookmark: (id: string) => void;
  closeBookmarkDialog: () => void;
  openCollectionDialog: (opts?: { editId?: string; parentId?: string | null }) => void;
  closeCollectionDialog: () => void;
  setDeleteCollection: (id: string | null) => void;
  setMoveIds: (ids: string[] | null) => void;
  setTagIds: (ids: string[] | null) => void;
  setCommandOpen: (open: boolean) => void;
  setMobileNavOpen: (open: boolean) => void;
  confirm: (req: Omit<ConfirmRequest, "resolve">) => Promise<boolean>;
  settleConfirm: (ok: boolean) => void;
}

export const useUI = create<UIState>()((set, get) => ({
  bookmarkDialog: { open: false },
  collectionDialog: { open: false },
  deleteCollectionId: null,
  moveIds: null,
  tagIds: null,
  commandOpen: false,
  mobileNavOpen: false,
  confirmRequest: null,
  smartDialog: { open: false },
  setSmartDialog: (d) => set({ smartDialog: d }),
  duplicatesOpen: false,
  setDuplicatesOpen: (open) => set({ duplicatesOpen: open }),

  openAddBookmark: (draft) => set({ bookmarkDialog: { open: true, draft }, commandOpen: false }),
  openEditBookmark: (id) => set({ bookmarkDialog: { open: true, editId: id }, commandOpen: false }),
  closeBookmarkDialog: () => set((s) => ({ bookmarkDialog: { ...s.bookmarkDialog, open: false } })),
  openCollectionDialog: (opts) =>
    set({ collectionDialog: { open: true, editId: opts?.editId, parentId: opts?.parentId ?? null } }),
  closeCollectionDialog: () => set((s) => ({ collectionDialog: { ...s.collectionDialog, open: false } })),
  setDeleteCollection: (id) => set({ deleteCollectionId: id }),
  setMoveIds: (ids) => set({ moveIds: ids }),
  setTagIds: (ids) => set({ tagIds: ids }),
  setCommandOpen: (open) => set({ commandOpen: open }),
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
  confirm: (req) =>
    new Promise<boolean>((resolve) => {
      get().confirmRequest?.resolve(false);
      set({ confirmRequest: { ...req, resolve } });
    }),
  settleConfirm: (ok) => {
    get().confirmRequest?.resolve(ok);
    set({ confirmRequest: null });
  },
}));

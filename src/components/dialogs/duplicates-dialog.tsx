"use client";

import { Trash2 } from "lucide-react";
import { useMemo } from "react";
import { useBookmarkActions } from "@/hooks/use-bookmark-actions";
import { useLibrary } from "@/hooks/use-library";
import { likelyDuplicates } from "@/lib/cleanup";
import { shortDate } from "@/lib/time";
import { pluralize } from "@/lib/utils";
import { useUI } from "@/state/ui";
import { Favicon } from "@/components/bookmarks/favicon";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

export function DuplicatesDialog() {
  const open = useUI((s) => s.duplicatesOpen);
  const setOpen = useUI((s) => s.setDuplicatesOpen);
  const { active, collectionsById } = useLibrary();
  const actions = useBookmarkActions();
  const groups = useMemo(() => (open ? likelyDuplicates(active) : []), [open, active]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {open && (
        <DialogContent
          title="Possible duplicates"
          description={
            groups.length
              ? `${pluralize(groups.length, "group")} of links that look like the same page. Keep one, delete the rest.`
              : "No look-alike links left."
          }
          size="lg"
          footer={<Button onClick={() => setOpen(false)}>Done</Button>}
        >
          <div className="flex flex-col gap-4">
            {groups.map((g) => (
              <ul key={g.map((b) => b.id).join()} className="overflow-hidden rounded-xl border border-line">
                {g.map((b, i) => (
                  <li key={b.id} className="flex items-center gap-3 border-b border-line px-3 py-2.5 last:border-b-0">
                    <Favicon domain={b.domain} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{b.title}</p>
                      <p className="truncate text-xs text-ink-3">
                        {b.url.replace(/^https?:\/\/(www\.)?/, "")}
                      </p>
                    </div>
                    <span className="hidden shrink-0 text-right text-xs text-ink-3 sm:block">
                      {(b.collectionId && collectionsById.get(b.collectionId)?.name) || "Unsorted"}
                      <br />
                      saved {shortDate(b.createdAt).toLowerCase()}
                    </span>
                    {i === 0 ? (
                      <span className="w-[76px] shrink-0 text-center text-xs font-medium text-success">Oldest</span>
                    ) : (
                      <Button size="sm" variant="danger-ghost" className="w-[76px]" onClick={() => void actions.remove([b])}>
                        <Trash2 />
                        Delete
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}

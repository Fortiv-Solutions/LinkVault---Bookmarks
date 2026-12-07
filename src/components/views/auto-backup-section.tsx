"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { FolderSync, TriangleAlert } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { AUTO_KEYS, autoBackupSupported, backupNowToFolder, chooseBackupFolder, turnOffAutoBackup, type AutoBackupStatus } from "@/lib/auto-backup";
import { db } from "@/lib/db";
import { longDate, relativeTime } from "@/lib/time";
import { Button } from "@/components/ui/button";

const noop = () => () => {};

export function AutoBackupSection() {
  const supported = useSyncExternalStore(noop, autoBackupSupported, () => false);
  const state = useLiveQuery(async () => {
    const [dir, at, status] = await Promise.all([
      db.meta.get(AUTO_KEYS.handle),
      db.meta.get(AUTO_KEYS.at),
      db.meta.get(AUTO_KEYS.status),
    ]);
    return {
      folder: (dir?.value as { name?: string } | undefined)?.name ?? null,
      at: (at?.value as number | undefined) ?? null,
      status: (status?.value as AutoBackupStatus | undefined) ?? null,
    };
  }, []);
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<unknown>, success: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(success);
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") toast.error("The backup couldn't be written. Choose the folder again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-line bg-surface p-5">
      <div className="flex gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-pale text-brand dark:text-accent">
          <FolderSync className="size-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-ink">Automatic daily backup</p>
          {!supported ? (
            <p className="mt-1 text-sm text-ink-2">
              Available in Chrome and Edge on a computer. In this browser, download backups manually above.
            </p>
          ) : state?.folder ? (
            <>
              <p className="mt-1 text-sm text-ink-2">
                Saving to the <span className="font-medium text-ink">{state.folder}</span> folder once a day. The last 7 backups are kept.
              </p>
              <p className="mt-1 text-xs text-ink-3">
                {state.at ? (
                  <>
                    Last backup <span title={longDate(state.at)}>{relativeTime(state.at)}</span>.
                  </>
                ) : (
                  "No backup written yet."
                )}
              </p>
              {state.status === "needs-permission" && (
                <p className="mt-3 flex items-start gap-2 rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                  The browser needs your permission again to write to this folder. Click Back up now.
                </p>
              )}
            </>
          ) : (
            <p className="mt-1 text-sm text-ink-2">
              Pick a folder, for example one synced by OneDrive or Google Drive. LinkVault writes a backup there every day while the app is open.
            </p>
          )}
        </div>
      </div>
      {supported && (
        <div className="mt-4 flex flex-wrap gap-2 sm:pl-12">
          {state?.folder ? (
            <>
              <Button size="sm" variant="primary" disabled={busy} onClick={() => void run(backupNowToFolder, "Backup saved to your folder")}>
                Back up now
              </Button>
              <Button size="sm" disabled={busy} onClick={() => void run(chooseBackupFolder, "Backup folder changed")}>
                Change folder
              </Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => void run(turnOffAutoBackup, "Automatic backup turned off")}>
                Turn off
              </Button>
            </>
          ) : (
            <Button size="sm" variant="primary" disabled={busy} onClick={() => void run(chooseBackupFolder, "Automatic backup is on")}>
              Choose backup folder
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

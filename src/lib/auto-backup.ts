"use client";

import { buildBackup } from "./backup";
import { db, getMeta, setMeta } from "./db";
import { DAY, isoDate } from "./time";

/**
 * Daily backups to a folder the user picks (Chrome and Edge only, via the
 * File System Access API). The folder handle is stored in IndexedDB; the
 * browser may ask again for permission after a restart.
 */

type PermissionMode = { mode: "readwrite" };
interface DirHandle {
  name: string;
  queryPermission(o: PermissionMode): Promise<PermissionState>;
  requestPermission(o: PermissionMode): Promise<PermissionState>;
  getFileHandle(name: string, o?: { create?: boolean }): Promise<{ createWritable(): Promise<{ write(d: Blob | string): Promise<void>; close(): Promise<void> }> }>;
  removeEntry(name: string): Promise<void>;
  keys(): AsyncIterable<string>;
}
type PickerWindow = Window & { showDirectoryPicker?: (o?: { id?: string; mode?: string }) => Promise<DirHandle> };

export const AUTO_KEYS = { handle: "autoBackupDir", at: "autoBackupAt", status: "autoBackupStatus" } as const;
export type AutoBackupStatus = "ok" | "needs-permission" | "error";
const KEEP = 7;
const FILE_RE = /^linkvault-auto-\d{4}-\d{2}-\d{2}\.json$/;

export function autoBackupSupported() {
  return typeof window !== "undefined" && typeof (window as PickerWindow).showDirectoryPicker === "function";
}

async function write(dir: DirHandle) {
  const [bookmarks, collections, tags, smart] = await Promise.all([
    db.bookmarks.toArray(),
    db.collections.toArray(),
    db.tags.toArray(),
    db.smart.toArray(),
  ]);
  const json = JSON.stringify(buildBackup({ bookmarks, collections, tags, smart }), null, 2);
  const file = await dir.getFileHandle(`linkvault-auto-${isoDate()}.json`, { create: true });
  const out = await file.createWritable();
  await out.write(new Blob([json], { type: "application/json" }));
  await out.close();

  // Keep the newest few files only.
  const names: string[] = [];
  for await (const name of dir.keys()) if (FILE_RE.test(name)) names.push(name);
  names.sort().reverse();
  for (const old of names.slice(KEEP)) await dir.removeEntry(old).catch(() => {});

  const now = Date.now();
  await Promise.all([setMeta(AUTO_KEYS.at, now), setMeta("lastBackupAt", now), setMeta(AUTO_KEYS.status, "ok")]);
}

/** Must be called from a click: asks for a folder, then writes the first backup. */
export async function chooseBackupFolder(): Promise<string | null> {
  const picker = (window as PickerWindow).showDirectoryPicker;
  if (!picker) return null;
  const dir = await picker({ id: "linkvault-backups", mode: "readwrite" });
  await setMeta(AUTO_KEYS.handle, dir);
  await write(dir);
  return dir.name;
}

/** Must be called from a click when permission was lost. */
export async function backupNowToFolder(): Promise<boolean> {
  const dir = await getMeta<DirHandle>(AUTO_KEYS.handle);
  if (!dir) return false;
  if ((await dir.requestPermission({ mode: "readwrite" })) !== "granted") {
    await setMeta(AUTO_KEYS.status, "needs-permission");
    return false;
  }
  await write(dir);
  return true;
}

export async function turnOffAutoBackup() {
  await db.meta.bulkDelete([AUTO_KEYS.handle, AUTO_KEYS.at, AUTO_KEYS.status]);
}

/** Runs on startup. Never prompts; flags when the browser needs permission again. */
export async function runAutoBackupIfDue() {
  try {
    const dir = await getMeta<DirHandle>(AUTO_KEYS.handle);
    if (!dir) return;
    const last = (await getMeta<number>(AUTO_KEYS.at)) ?? 0;
    if (Date.now() - last < DAY * 0.9) return;
    if ((await dir.queryPermission({ mode: "readwrite" })) !== "granted") {
      await setMeta(AUTO_KEYS.status, "needs-permission");
      return;
    }
    await write(dir);
  } catch {
    await setMeta(AUTO_KEYS.status, "error");
  }
}

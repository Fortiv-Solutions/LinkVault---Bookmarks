import type { Metadata } from "next";
import { BackupView } from "@/components/views/backup-view";

export const metadata: Metadata = { title: "Backup & export" };

export default function Page() {
  return <BackupView />;
}

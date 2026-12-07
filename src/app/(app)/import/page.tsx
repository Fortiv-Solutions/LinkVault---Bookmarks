import type { Metadata } from "next";
import { ImportView } from "@/components/views/import-view";

export const metadata: Metadata = { title: "Import bookmarks" };

export default function Page() {
  return <ImportView />;
}
